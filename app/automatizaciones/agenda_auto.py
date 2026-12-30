"""Lo automático de Agenda (ADR-W313): lo que antes hacía el setter a mano cuando el lead agendaba en Thalamus.
- «Agendó»: apenas aparece la agenda, el bot le escribe por Instagram (era /agendo) y pasa la conversación a
  Confirmación.
- Recordatorios 24 h y 1 h antes de la llamada: por Instagram si la ventana de 24 h está abierta y, si no, por WhatsApp
  con plantilla aprobada (Santi, 30/11; Instagram primero desde el 22/12, ADR-W629).
- «No vino»: cuando el closer marca No Show, el bot le manda el link para reagendar (Instagram si la ventana de
  24 h está abierta; si no, la plantilla de WhatsApp si hay una).
Cancelada o reagendada, la llamada deja de recibir recordatorios (la nueva trae los suyos). No hay ganchos en
agendas_v2: el reloj del motor mira las agendas cada vuelta y `AutAgendaEnvio` evita repetir. Apagado no manda
nada, y al prenderlo solo cuentan las agendas creadas desde ese momento (el candado, como los seguimientos).
"""
import logging
import os
import re
from datetime import timedelta
from zoneinfo import ZoneInfo

from app import db
from app.automatizaciones import embudos, escribir, fases
from app.automatizaciones.modelos import AutAgendaEnvio, IgContacto, IgMensaje, ahora
from app.automatizaciones.transporte import ErrorDeEnvio

logger = logging.getLogger(__name__)

TIPOS = ('agendo', 'r24', 'r1', 'novino')
INICIAL = {
    'activo': False, 'desde': None,
    'agendo': {'on': True, 'texto': '{nombre}, ahí vi que agendaste!\nA la brevedad mi equipo ya te va a escribir por WhatsApp '
                                    'para terminar de confirmar tu llamada del {fecha_llamada} a las {hora_llamada}.'},
    'r24': {'on': True, 'texto': '{nombre}, te recuerdo tu llamada del {fecha_llamada} a las {hora_llamada}! Si te surgió '
                                 'algo, avisame por acá y la movemos.', 'plantilla': 'recordatorio_llamada_24h', 'idioma': 'es'},
    'r1': {'on': True, 'texto': '{nombre}, en una hora arranca tu llamada! Te dejo el link para entrar 👇\n{link_llamada}',
           'plantilla': 'recordatorio_llamada_1h', 'idioma': 'es'},
    'novino': {'on': True, 'texto': '{nombre}, te estuvimos esperando en la llamada! Pasó algo? Si querés la reagendamos '
                                    'acá 👇\n{link_reagenda}', 'plantilla': ''},
    # El primer mensaje de Dari: lo manda `confirmacion_auto.py`, con su propio interruptor y candado (ADR-W644).
    'confirma': {'on': False, 'desde': None, 'plantilla': 'confirmacion_dari', 'idioma': 'es'},
    # A quien no terminó de agendar: lo manda `abandono_auto.py`, también con lo suyo (ADR-W682).
    'abandono': {'on': False, 'desde': None, 'plantilla': 'agenda_sin_terminar', 'idioma': 'es'},
}
PROPIOS = ('confirma', 'abandono')  # con interruptor y candado propios, aparte de `activo`
# Qué completa cada plantilla, en orden ({{1}}, {{2}}…). Lo dice el panel, para crearlas igual en Meta.
PARAMETROS = {'abandono': ('nombre',), 'confirma': ('nombre', 'fecha_llamada', 'hora_llamada'), 'r24': ('nombre', 'hora_llamada'), 'r1': ('nombre', 'link_llamada'), 'novino': ('nombre', 'link_reagenda')}
CERRADAS = ('Cancelado', 'Reagendado')
MIRAR_ATRAS = timedelta(days=3)
_VARIABLE = re.compile(r'\{(\w+)\}')
_DIAS = ('lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo')


class AgendaInvalida(ValueError):
    pass


def config(embudo):
    guardada = (embudo.agenda if embudo else None) or {}
    c = {k: (dict(v, **(guardada.get(k) or {})) if isinstance(v, dict) else guardada.get(k, v)) for k, v in INICIAL.items()}
    return c


def validar(datos, actual):
    """El cuerpo de PUT /embudos/conversion {agenda: …} → lo que se guarda. Prenderlo pone el candado."""
    if not isinstance(datos, dict):
        raise AgendaInvalida('Formato inválido')
    nueva = config(None)
    previa = actual or {}
    for k in TIPOS:
        d = datos.get(k) or {}
        nueva[k]['on'] = bool(d.get('on', nueva[k]['on']))
        if 'texto' in nueva[k]:
            texto = str(d.get('texto', nueva[k]['texto']) or '').strip()
            if nueva[k]['on'] and not texto:
                raise AgendaInvalida('El mensaje no puede quedar vacío')
            nueva[k]['texto'] = texto[:900]
        if 'plantilla' in nueva[k]:
            nueva[k]['plantilla'] = re.sub(r'[^a-z0-9_]', '', str(d.get('plantilla', nueva[k]['plantilla']) or '').lower())[:80]
            nueva[k]['idioma'] = str(d.get('idioma') or nueva[k].get('idioma') or 'es')[:10]
    for k in PROPIOS:
        nueva[k] = _validar_propio(k, datos.get(k), previa.get(k))
    if previa.get('eventos'):  # los eventos especiales viven acá también (`eventos.py`)
        nueva['eventos'] = previa['eventos']
    nueva['activo'] = bool(datos.get('activo', previa.get('activo', False)))
    nueva['desde'] = previa.get('desde') if previa.get('activo') else None
    if nueva['activo'] and not nueva['desde']:
        nueva['desde'] = ahora().isoformat()
    return nueva


def _validar_propio(tipo, datos, previa):
    """Su interruptor no depende de `activo`. Prenderlo pone su candado; si no viene en el pedido, queda como estaba."""
    previa = {**INICIAL[tipo], **(previa or {})}
    if not isinstance(datos, dict):
        return previa
    plantilla = re.sub(r'[^a-z0-9_]', '', str(datos.get('plantilla', previa['plantilla']) or '').lower())[:80]
    prender = bool(datos.get('on', previa['on']))
    if prender and not plantilla:
        raise AgendaInvalida('Falta la plantilla de WhatsApp')
    desde = (previa['desde'] if previa['on'] else None) or ahora().isoformat()
    return {'on': prender, 'desde': desde if prender else None, 'plantilla': plantilla,
            'idioma': str(datos.get('idioma') or previa['idioma'])[:10]}


def resumen(embudo):
    """Para el lienzo: la configuración y qué salió en los últimos 7 días, por tipo y estado."""
    c = config(embudo)
    filas = (db.session.query(AutAgendaEnvio.tipo, AutAgendaEnvio.estado, db.func.count())
             .filter(AutAgendaEnvio.en >= ahora() - timedelta(days=7))
             .group_by(AutAgendaEnvio.tipo, AutAgendaEnvio.estado).all())
    envios = {}
    for tipo, estado, n in filas:
        envios.setdefault(tipo, {})[estado] = n
    from app.automatizaciones import abandono_auto
    envios['abandono'] = abandono_auto.envios(ahora() - timedelta(days=7))
    return {**c, 'envios': envios, 'parametros': {k: list(v) for k, v in PARAMETROS.items()}}


# --- Datos de la llamada ---------------------------------------------------------------------------

def _zona(appt):
    tz = ((appt.agenda_payload or {}).get('lead') or {}).get('tz')
    try:
        return ZoneInfo(tz) if tz else ZoneInfo('America/Argentina/Buenos_Aires')
    except Exception:  # noqa: BLE001  (zona desconocida: la de la empresa)
        return ZoneInfo('America/Argentina/Buenos_Aires')


def variables(appt, contacto, embudo):
    from datetime import timezone
    p = appt.agenda_payload or {}
    lead = p.get('lead') or {}
    local = appt.start_time.replace(tzinfo=timezone.utc).astimezone(_zona(appt)) if appt.start_time else None
    base = (os.environ.get('FRONTEND_URL') or 'https://work.thelearnation.com').rstrip('/')
    reagenda = f"{base}/agendas-v2/agenda/{p['funnel_slug']}/{p['evento_slug']}" if p.get('funnel_slug') and p.get('evento_slug') else ''
    nombre = ((contacto.nombre if contacto else None) or lead.get('nombre') or (appt.client.full_name if appt.client else '') or '')
    return {**((embudo.variables if embudo else None) or {}),
            'nombre': nombre.strip().split(' ')[0] if nombre.strip() else '',
            'usuario': (contacto.username if contacto else '') or '',
            'fecha_llamada': f'{_DIAS[local.weekday()]} {local.day}/{local.month}' if local else '',
            'hora_llamada': local.strftime('%H:%M') if local else '',
            'link_llamada': p.get('meet') or '',
            'link_reagenda': reagenda,
            'closer': (appt.closer.username if getattr(appt, 'closer', None) else '') or ''}


def completar(texto, valores):
    return _VARIABLE.sub(lambda m: str(valores.get(m.group(1), '') or ''), texto or '').strip()


def _usuario_ig(texto):
    t = (texto or '').strip().lower().rstrip('/')
    t = t.split('instagram.com/')[-1].split('?')[0]
    return t.lstrip('@').strip() or None


def contacto_de(appt):
    """La conversación de Instagram del lead: por la conversación que ya tiene la agenda o por su usuario."""
    from app.models.person import Conversation
    if appt.conversation_id:
        conv = db.session.get(Conversation, appt.conversation_id)
        if conv and (conv.external_id or '').startswith('ig:'):
            c = IgContacto.query.filter_by(igsid=conv.external_id[3:]).first()
            if c:
                return c
    lead = (appt.agenda_payload or {}).get('lead') or {}
    for texto in (lead.get('instagram'), appt.client.instagram if appt.client else None):
        usuario = _usuario_ig(texto)
        if usuario:
            c = IgContacto.query.filter(db.func.lower(IgContacto.username) == usuario).order_by(IgContacto.id.desc()).first()
            if c:
                return c
    return None


def _telefono(appt):
    lead = (appt.agenda_payload or {}).get('lead') or {}
    return lead.get('telefono') or (appt.client.phone if appt.client else None)


# --- Envíos ---------------------------------------------------------------------------------------

def _anotar(appt, tipo, estado, canal=None, contacto=None, detalle=None):
    db.session.add(AutAgendaEnvio(appointment_id=appt.id, tipo=tipo, estado=estado, canal=canal,
                                  contacto_id=contacto.id if contacto else None, detalle=(detalle or '')[:300] or None))
    db.session.flush()


def _por_instagram(motor, appt, tipo, contacto, texto):
    if not contacto or contacto.igsid.startswith('wa:'):
        return 'Sin conversación de Instagram'
    if escribir.ventana(contacto, motor.ahora) != 'abierta':
        return 'Ventana de 24 h cerrada'
    if not texto:
        return 'El texto quedó vacío'
    cuerpo = {'text': texto}
    try:
        mid = escribir._mandar(motor, contacto, cuerpo, None)
    except ErrorDeEnvio as error:
        return f'Instagram no lo aceptó: {error}'
    db.session.add(IgMensaje(contacto_id=contacto.id, mid=mid, direccion=IgMensaje.SALIENTE, origen=IgMensaje.MOTOR,
                             texto=texto, contenido=cuerpo, enviado_en=motor.ahora, nodo_id=f'agenda:{tipo}'))
    _anotar(appt, tipo, AutAgendaEnvio.ENVIADO, 'instagram', contacto)
    return None


def _por_whatsapp(appt, tipo, contacto, paso, valores):
    from app.whatsapp.cliente import ClienteWhatsapp, configurado, normalizar
    if not paso.get('plantilla'):
        return 'Sin plantilla de WhatsApp'
    if not configurado():
        return 'WhatsApp sin configurar'
    telefono = normalizar(_telefono(appt) or '')
    if not telefono:
        return 'El lead no dejó teléfono'
    try:
        ClienteWhatsapp().plantilla(telefono, paso['plantilla'], paso.get('idioma') or 'es',
                                    [valores.get(k) or '-' for k in PARAMETROS[tipo]])
    except Exception as error:  # noqa: BLE001  (Meta rechaza: queda anotado, no frena el resto)
        logger.error(f'[AGENDA AUTO] {tipo} agenda #{appt.id}: {error}')
        return f'WhatsApp no lo aceptó: {error}'
    _anotar(appt, tipo, AutAgendaEnvio.ENVIADO, 'whatsapp', contacto)
    return None


def _uno(motor, appt, tipo, conf, embudo):
    from app.automatizaciones import eventos
    contacto = contacto_de(appt)
    if contacto and eventos.cortado(contacto):
        _anotar(appt, tipo, AutAgendaEnvio.SALTADO, contacto=contacto, detalle='Pidió la baja o ya es cliente')
        return False
    paso = conf[tipo]
    valores = variables(appt, contacto, embudo)
    # Instagram si la ventana de 24 h está abierta; si no, la plantilla de WhatsApp (recordatorios y «No vino»).
    motivo = _por_instagram(motor, appt, tipo, contacto, completar(paso.get('texto'), valores))
    if motivo and tipo != 'agendo' and paso.get('plantilla'):
        motivo = _por_whatsapp(appt, tipo, contacto, paso, valores)
    if motivo:
        _anotar(appt, tipo, AutAgendaEnvio.ERROR if 'no lo aceptó' in motivo else AutAgendaEnvio.SALTADO,
                contacto=contacto, detalle=motivo)
        return False
    if tipo == 'agendo' and contacto and contacto.fase != 'confirmacion' and not (contacto.embudo_id or None):
        fases.mover(contacto, 'confirmacion', None, desde=contacto.fase)
    return True


def _candidatas(desde, momento):
    from app.models.booking import Appointment
    return (Appointment.query
            .filter(Appointment.created_at >= desde, Appointment.start_time >= momento - MIRAR_ATRAS)
            .order_by(Appointment.start_time).all())


def agendo_encima(appt):
    """Agendó con menos de 24 h: el recordatorio de 24 h le llegaría pegado al primer mensaje (ADR-W712)."""
    return bool(appt.created_at and appt.start_time and appt.created_at > appt.start_time - timedelta(hours=24))


def _toca(appt, tipo, momento):
    inicio = appt.start_time
    # Cancelada o reagendada: la marca Confirmación en `closer_result`; `result` casi nunca la trae (ADR-W630).
    if not inicio or (appt.result or '') in CERRADAS or (appt.closer_result or '') in CERRADAS or (appt.result or '') == 'Cancelada':
        return False
    if tipo == 'agendo':
        return not appt.is_rescheduled and inicio > momento
    if tipo == 'r24':
        if agendo_encima(appt):
            return False
        return inicio - timedelta(hours=24) <= momento < inicio - timedelta(hours=2)
    if tipo == 'r1':
        return inicio - timedelta(hours=1) <= momento < inicio
    return (appt.closer_result or '') == 'No Show' and momento - inicio < timedelta(days=2)


def mandar(motor):
    """Una vuelta del reloj: lo que toca de cada agenda creada desde que se prendió. Devuelve cuántos salieron."""
    embudo = embudos.conversion()
    conf = config(embudo)
    if not conf['activo'] or not conf['desde']:
        return 0
    from datetime import datetime
    desde = datetime.fromisoformat(conf['desde'])
    momento = motor.ahora
    agendas = _candidatas(desde, momento)
    if not agendas:
        return 0
    hechos = {(a, t) for a, t in db.session.query(AutAgendaEnvio.appointment_id, AutAgendaEnvio.tipo)
              .filter(AutAgendaEnvio.appointment_id.in_([a.id for a in agendas])).all()}
    enviados = 0
    for appt in agendas:
        for tipo in TIPOS:
            if not conf[tipo]['on'] or (appt.id, tipo) in hechos or not _toca(appt, tipo, momento):
                continue
            try:
                enviados += 1 if _uno(motor, appt, tipo, conf, embudo) else 0
                db.session.commit()
            except Exception:  # una agenda rota no frena las demás
                db.session.rollback()
                logger.exception(f'[AGENDA AUTO] Falló {tipo} de la agenda #{appt.id}')
    return enviados
