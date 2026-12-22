"""Eventos especiales (ADR-W299, ADR-W630): lo que pasa fuera del camino y corta el flujo donde esté el lead.

  · **Canceló la llamada** (la agenda queda Cancelada), si estaba en Confirmación: le escribe para reagendar
    (`{link_reagenda}`, por Instagram si la ventana está abierta) y vuelve a la etapa Link. Los recordatorios ya no
    salen (`agenda_auto.CERRADAS`).
  · **Reprogramó** (la llamada nueva de una reagendada): le confirma el día y la hora nuevos. Los recordatorios
    salen de la llamada nueva.
  · **Pagó** (se cargó la venta de su llamada): corta el bot y los seguimientos automáticos. Queda como cliente
    (`_cliente` en sus variables).
  · **Pidió que no le escriban más** (escribió «baja», «no me escriban más»…, las frases de WhatsApp): corta el
    bot y los seguimientos automáticos (`_baja`) y avisa al setter con una nota. Si después escribe una palabra
    clave, la pidió: vuelve a recibir.

La configuración vive en `agenda['eventos']` del embudo Conversión y vale para todos los embudos. Canceló y
Reprogramó mandan mensajes al lead: arrancan apagados. Cada evento de una agenda o venta se anota una vez en
`AutAgendaEnvio` (tipo = el evento) y solo cuentan los posteriores a `desde` (el candado, como Agenda).
"""
import logging
from datetime import datetime

from app import db
from app.automatizaciones import agenda_auto, campanas, embudos, fases
from app.automatizaciones.modelos import AutAgendaEnvio, AutEjecucion, IgContacto, ahora

logger = logging.getLogger(__name__)

TIPOS = ('cancelo', 'reprogramo', 'pago', 'baja')
ARRANQUE = '2026-12-22T17:00:00'  # sin guardar nunca, cuentan las agendas y ventas desde el deploy
INICIAL = {
    'cancelo': {'on': False, 'texto': '{nombre}, vi que cancelaste la llamada. Si querés elegimos otro horario acá 👇\n{link_reagenda}'},
    'reprogramo': {'on': False, 'texto': 'Listo {nombre}! Quedó para el {fecha_llamada} a las {hora_llamada}'},
    'pago': {'on': True},
    'baja': {'on': True},
}
BAJA, CLIENTE = '_baja', '_cliente'
CORTADA = {'pago': 'Pagó: se cortó el flujo', 'baja': 'Pidió que no le escriban más'}


class EventoInvalido(ValueError):
    pass


def config(embudo=None):
    embudo = embudo or embudos.conversion()
    guardada = ((embudo.agenda if embudo else None) or {}).get('eventos') or {}
    c = {k: dict(v, **(guardada.get(k) or {})) for k, v in INICIAL.items()}
    c['desde'] = guardada.get('desde') or ARRANQUE
    return c


def validar(datos, actual):
    """El cuerpo de PUT /embudos/conversion {eventos: …} → lo que se guarda en `agenda['eventos']`."""
    if not isinstance(datos, dict):
        raise EventoInvalido('Formato inválido')
    previa = (actual or {}).get('eventos') or {}
    nueva = {k: dict(v, **(previa.get(k) or {})) for k, v in INICIAL.items()}
    for k in TIPOS:
        d = datos.get(k) or {}
        nueva[k]['on'] = bool(d.get('on', nueva[k]['on']))
        if 'texto' in nueva[k]:
            texto = str(d.get('texto', nueva[k]['texto']) or '').strip()
            if nueva[k]['on'] and not texto:
                raise EventoInvalido('El mensaje no puede quedar vacío')
            nueva[k]['texto'] = texto[:900]
    nueva['desde'] = previa.get('desde') or ARRANQUE
    return {**(actual or {}), 'eventos': nueva}


def resumen():
    """Para Embudos: la configuración y cuántas veces pasó cada uno en los últimos 7 días."""
    from datetime import timedelta
    c = config()
    semana = ahora() - timedelta(days=7)
    filas = dict(db.session.query(AutAgendaEnvio.tipo, db.func.count()).filter(
        AutAgendaEnvio.tipo.in_(TIPOS), AutAgendaEnvio.en >= semana).group_by(AutAgendaEnvio.tipo).all())
    bajas = sum(1 for (v,) in db.session.query(IgContacto.variables).filter(IgContacto.ultimo_entrante_en >= semana)
                if (v or {}).get(BAJA) and v[BAJA] >= semana.isoformat())
    return {**c, 'semana': {**{t: filas.get(t, 0) for t in TIPOS}, 'baja': bajas}}


def cortado(contacto):
    """¿No le sale nada automático? Pidió la baja o ya es cliente."""
    v = contacto.variables or {}
    return bool(v.get(BAJA) or v.get(CLIENTE))


def _marcar(contacto, clave, valor):
    v = dict(contacto.variables or {})
    if valor is None:
        v.pop(clave, None)
    else:
        v[clave] = valor
    contacto.variables = v


def _cortar_flujo(motor, contacto, motivo):
    abierta = (AutEjecucion.query.filter(AutEjecucion.contacto_id == contacto.id,
                                         AutEjecucion.estado.in_(AutEjecucion.ABIERTOS)).first())
    if abierta:
        motor._cerrar(abierta, AutEjecucion.CANCELADA, motivo)


def _avisar_setter(contacto, texto):
    """Una nota en la conversación y el aviso a su setter (sin autor: la escribe el sistema)."""
    from app.models.inbox_work import NOTE, Note
    from app.models.tag import TARGET_IG_CONTACT
    from app.services import avisos_service
    db.session.add(Note(target_type=TARGET_IG_CONTACT, target_id=str(contacto.id), kind=NOTE, body=texto[:1000]))
    if contacto.setter_id:
        quien = contacto.nombre or (f'@{contacto.username}' if contacto.username else 'un lead')
        avisos_service.avisar('nota', 'grupo', [contacto.setter_id], f'Evento sobre {quien}', texto,
                              origen='inbox', origen_id=contacto.id)


def al_escribir(motor, contacto, evento):
    """Antes de que el flujo responda: si pide la baja, se corta todo (True). Una palabra clave la levanta."""
    from app.whatsapp.audiencia import es_baja
    texto = evento.texto or ''
    if not texto or evento.payload:
        return False
    if (contacto.variables or {}).get(BAJA):
        campana, _ = campanas.campana_de(texto, evento.momento, evento.historia)
        if campana is not None:
            _marcar(contacto, BAJA, None)
        return False
    if not (config()['baja']['on'] and es_baja(texto)):
        return False
    _marcar(contacto, BAJA, motor.ahora.isoformat())
    _cortar_flujo(motor, contacto, CORTADA['baja'])
    _avisar_setter(contacto, 'Pidió que no le escriban más: se cortaron el bot y los seguimientos automáticos. '
                             'Si vuelve a escribir una palabra clave, recibe de nuevo.')
    db.session.flush()
    return True


# --- Los de agendas y ventas (cada vuelta del reloj) ---------------------------------------------------

def _cancelada(appt):
    return (appt.closer_result or '') == 'Cancelado' or (appt.result or '') in ('Cancelada', 'Cancelado')


def _hechos(ids, tipo):
    return {a for (a,) in db.session.query(AutAgendaEnvio.appointment_id)
            .filter(AutAgendaEnvio.appointment_id.in_(ids), AutAgendaEnvio.tipo == tipo).all()}


def _mensaje(motor, appt, tipo, conf):
    """Manda el mensaje del evento por Instagram (lo anota `agenda_auto`); si no puede, anota por qué."""
    contacto = agenda_auto.contacto_de(appt)
    if contacto and cortado(contacto):
        agenda_auto._anotar(appt, tipo, AutAgendaEnvio.SALTADO, contacto=contacto, detalle='Pidió la baja o ya es cliente')
        return contacto, False
    texto = agenda_auto.completar(conf[tipo]['texto'], agenda_auto.variables(appt, contacto, embudos.conversion()))
    motivo = agenda_auto._por_instagram(motor, appt, tipo, contacto, texto)
    if motivo:
        agenda_auto._anotar(appt, tipo, AutAgendaEnvio.SALTADO, contacto=contacto, detalle=motivo)
    return contacto, not motivo


def _cancelaciones(motor, conf, agendas):
    hechos = _hechos([a.id for a in agendas], 'cancelo')
    n = 0
    for appt in agendas:
        if appt.id in hechos or not _cancelada(appt):
            continue
        contacto = agenda_auto.contacto_de(appt)
        if not contacto or contacto.fase != 'confirmacion':
            agenda_auto._anotar(appt, 'cancelo', AutAgendaEnvio.SALTADO, contacto=contacto, detalle='No estaba en Confirmación')
            continue
        _, salio = _mensaje(motor, appt, 'cancelo', conf)
        fases.mover(contacto, 'link', None, desde=contacto.fase)
        n += salio
    return n


def _reprogramadas(motor, conf, agendas):
    nuevas = [a for a in agendas if a.is_rescheduled and a.start_time and a.start_time > motor.ahora and not _cancelada(a)]
    hechos = _hechos([a.id for a in nuevas], 'reprogramo')
    return sum(_mensaje(motor, a, 'reprogramo', conf)[1] for a in nuevas if a.id not in hechos)


def _pagos(motor, desde):
    from app.models import Sale
    from app.models.booking import Appointment
    ventas = Sale.query.filter(Sale.created_at >= desde, Sale.appointment_id.isnot(None)).all()
    hechos = _hechos([v.appointment_id for v in ventas], 'pago')
    for venta in ventas:
        if venta.appointment_id in hechos:
            continue
        appt = db.session.get(Appointment, venta.appointment_id)
        if appt is None:
            continue
        contacto = agenda_auto.contacto_de(appt)
        if contacto:
            _marcar(contacto, CLIENTE, (venta.sold_at or venta.created_at).isoformat())
            _cortar_flujo(motor, contacto, CORTADA['pago'])
        agenda_auto._anotar(appt, 'pago', AutAgendaEnvio.ENVIADO if contacto else AutAgendaEnvio.SALTADO,
                            contacto=contacto, detalle=None if contacto else 'Sin conversación de Instagram')
        hechos.add(venta.appointment_id)
    return 0


def mandar(motor):
    """Una vuelta del reloj: cancelaciones, reprogramaciones y pagos nuevos. Devuelve cuántos mensajes salieron."""
    conf = config()
    desde = datetime.fromisoformat(conf['desde'])
    enviados = 0
    pasos = []
    if conf['cancelo']['on'] or conf['reprogramo']['on']:
        agendas = agenda_auto._candidatas(desde, motor.ahora)
        if conf['cancelo']['on']:
            pasos.append(lambda: _cancelaciones(motor, conf, agendas))
        if conf['reprogramo']['on']:
            pasos.append(lambda: _reprogramadas(motor, conf, agendas))
    if conf['pago']['on']:
        pasos.append(lambda: _pagos(motor, desde))
    for paso in pasos:
        try:
            enviados += paso()
            db.session.commit()
        except Exception:  # un evento roto no frena los demás
            db.session.rollback()
            logger.exception('[EVENTOS] Falló una vuelta')
    return enviados
