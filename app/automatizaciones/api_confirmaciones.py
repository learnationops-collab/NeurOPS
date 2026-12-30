"""Inbox › Confirmaciones (ADR-W623, mockup docs/mockups/inbox-confirmaciones): las llamadas que confirma Dari con su
conversación de WhatsApp del número de ventas al lado. Las llamadas salen del tablero de Confirmar
(`/closer/deck?step=confirmations`, y `pasadas=1` para «Ya pasaron», ADR-W580); acá solo se completa cada una con:

  · GET  /confirmaciones/datos?agendas=1,2,3 → {agendas: {id: {contacto_id, ultimo, ventana_hasta, recordatorios, primero}},
                                               recordatorios_activos}. `primero`: el mensaje de confirmación automático
  · POST /confirmaciones/<agenda>/recordatorio {tipo: r24|r1, on} → apaga o vuelve a prender el recordatorio de esa
         llamada. Apagar deja la fila «saltado» en `aut_agenda_envios`, que es lo que el reloj de Agenda ya saltea
         (`agenda_auto.mandar`); prender borra solo esa fila. Sin columnas nuevas.
  · POST /confirmaciones/<agenda>/confirmada {mensaje_id, on} → confirma la llamada con ese mensaje del lead, o lo
         deshace (ADR-W656). Es la misma confirmación que «Listo · 100% confirmado» de la ficha.
"""
from datetime import timedelta

from flask import jsonify, request
from flask_login import current_user

from app import db
from app.automatizaciones import agenda_auto, confirma_mensaje, embudos
from app.automatizaciones.api import bp
from app.automatizaciones.modelos import AutAgendaEnvio, IgMensaje, ahora as _ahora
from app.models.booking import Appointment
from app.whatsapp import como_se_vio, linea_escribir

RECORDATORIOS = {'r24': timedelta(hours=24), 'r1': timedelta(hours=1)}
MAX_AGENDAS = 200
APAGADO_A_MANO = 'Lo apagó '


def _ids():
    crudo = (request.args.get('agendas') or '').split(',')
    return [int(x) for x in crudo if x.strip().isdigit()][:MAX_AGENDAS]


def _desde(conf):
    from datetime import datetime
    return datetime.fromisoformat(conf['desde']) if conf.get('desde') else None


def _recordatorio(appt, tipo, conf, envio, ahora):
    """Cómo va un recordatorio de esa llamada: lo que ya pasó (la fila de `aut_agenda_envios`) o lo que va a pasar."""
    a = appt.start_time - RECORDATORIOS[tipo] if appt.start_time else None
    base = {'tipo': tipo, 'a': a.isoformat() if a else None}
    if envio is not None:
        apagado = envio.estado == AutAgendaEnvio.SALTADO and (envio.detalle or '').startswith(APAGADO_A_MANO)
        return {**base, 'estado': 'apagado' if apagado else envio.estado, 'detalle': envio.detalle,
                'en': envio.en.isoformat() if envio.en else None}
    if not conf.get('activo') or not conf[tipo].get('on'):
        return {**base, 'estado': 'inactivo'}
    desde = _desde(conf)
    if (appt.result or '') in agenda_auto.CERRADAS or (desde and appt.created_at and appt.created_at < desde):
        return {**base, 'estado': 'no_aplica'}
    if tipo == 'r24' and agenda_auto.agendo_encima(appt):
        return {**base, 'estado': 'pasado'}
    return {**base, 'estado': 'pasado' if a and a < ahora - timedelta(hours=1) else 'programado'}


@bp.route('/confirmaciones/datos', methods=['GET'])
def datos_de_confirmaciones():
    return jsonify(_datos(_ids()))


def _datos(ids):
    conf = agenda_auto.config(embudos.conversion())
    if not ids:
        return {'agendas': {}, 'recordatorios_activos': bool(conf.get('activo'))}
    ahora = _ahora()
    linea = linea_escribir.linea_de(current_user)
    envios = {(e.appointment_id, e.tipo): e for e in AutAgendaEnvio.query.filter(
        AutAgendaEnvio.appointment_id.in_(ids), AutAgendaEnvio.tipo.in_((*RECORDATORIOS, 'confirma'))).all()}
    salida = {}
    for appt in Appointment.query.filter(Appointment.id.in_(ids)).all():
        contacto = linea_escribir.conversacion(linea, appt) if linea else None
        ultimo = None
        if contacto is not None:
            m = IgMensaje.query.filter_by(contacto_id=contacto.id).order_by(IgMensaje.enviado_en.desc()).first()
            if m is not None:
                visto = como_se_vio.en_linea(como_se_vio.texto(m, como_se_vio.de([m])))
                ultimo = {'texto': visto[:140], 'del_lead': m.direccion == IgMensaje.ENTRANTE,
                          'en': m.enviado_en.isoformat()}
        ventana = linea_escribir.ventana_hasta(linea, appt, ahora) if linea else None
        primero = envios.get((appt.id, 'confirma'))
        salida[appt.id] = {
            'primero': {'estado': primero.estado, 'detalle': primero.detalle, 'en': primero.en.isoformat()} if primero else None,
            'contacto_id': contacto.id if contacto else None,
            'ultimo': ultimo,
            'ventana_hasta': ventana.isoformat() if ventana else None,
            'recordatorios': [_recordatorio(appt, t, conf, envios.get((appt.id, t)), ahora) for t in RECORDATORIOS],
        }
    return {'agendas': salida, 'recordatorios_activos': bool(conf.get('activo'))}


@bp.route('/confirmaciones/<int:agenda_id>/recordatorio', methods=['POST'])
def recordatorio_de_agenda(agenda_id):
    # Los mismos que le escriben al lead desde el número de ventas: triage, admin y operador.
    if linea_escribir.linea_de(current_user) is None:
        return jsonify({'message': 'Forbidden'}), 403
    datos = request.get_json(silent=True) or {}
    tipo = datos.get('tipo')
    if tipo not in RECORDATORIOS:
        return jsonify({'message': 'Recordatorio desconocido'}), 400
    appt = db.session.get(Appointment, agenda_id)
    if appt is None:
        return jsonify({'message': 'No encontré esa agenda'}), 404
    fila = AutAgendaEnvio.query.filter_by(appointment_id=agenda_id, tipo=tipo).first()
    if datos.get('on'):
        if fila is not None:
            if not (fila.estado == AutAgendaEnvio.SALTADO and (fila.detalle or '').startswith(APAGADO_A_MANO)):
                return jsonify({'message': 'Ese recordatorio ya salió: no se puede volver a prender'}), 409
            db.session.delete(fila)
    elif fila is None:
        db.session.add(AutAgendaEnvio(appointment_id=agenda_id, tipo=tipo, canal='whatsapp', estado=AutAgendaEnvio.SALTADO,
                                      detalle=f'{APAGADO_A_MANO}{current_user.username}'[:300]))
    db.session.commit()
    return jsonify(_datos([agenda_id]))


@bp.route('/confirmaciones/<int:agenda_id>/confirmada', methods=['POST'])
def confirmar_con_mensaje(agenda_id):
    from app.services import ficha_acciones_service
    from app.services.ficha_lead_service import permisos_de

    linea = linea_escribir.linea_de(current_user)
    appt = db.session.get(Appointment, agenda_id)
    if appt is None:
        return jsonify({'message': 'No encontré esa agenda'}), 404
    if linea is None or not permisos_de(current_user, appt)['confirmar']:
        return jsonify({'message': 'Forbidden'}), 403
    datos = request.get_json(silent=True) or {}
    mensaje_id = datos.get('mensaje_id')
    mensaje = db.session.get(IgMensaje, mensaje_id) if isinstance(mensaje_id, int) else None
    contacto = linea_escribir.conversacion(linea, appt)
    if mensaje is None or contacto is None or mensaje.contacto_id != contacto.id \
            or mensaje.direccion != IgMensaje.ENTRANTE:
        return jsonify({'message': 'Elegí un mensaje del lead de esta llamada'}), 400
    on = datos.get('on') is not False
    if on:
        confirma_mensaje.marcar(appt, mensaje)
    try:
        if on and (appt.result or '').strip().lower() == 'confirmado':
            db.session.commit()  # ya estaba confirmada: solo cambia el mensaje marcado
        else:
            ficha_acciones_service.confirmacion(appt, {'cerrada': on}, current_user)
    except ficha_acciones_service.ErrorDeAccion as e:
        db.session.rollback()
        return jsonify({'message': str(e)}), 400
    return jsonify(_datos([agenda_id]))
