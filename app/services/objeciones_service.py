"""Las objeciones de las llamadas que se presentaron y no cerraron.

Pedido de Kerwin (09/10/2026): «si se marca como "No cerró" debe haber una entrada de texto
preguntando "¿Por qué no cerró? ¿Cuál es la objeción?" y eso debe quedar registrado en
comunicación», y «una opción en el historial para agregar objeciones [...] a leads que se
reportaron antes de ahora». Desde ese día la objeción es obligatoria al reportar «No cerró».

**Contrato** (lo lee el panel «No cerradas» del dashboard comercial; no cambiarlo sin avisar):

  · una objeción es una fila de `lead_event_logs` (`LeadEventLog`) con `action_type='objecion'`;
  · `appointment_id` es la agenda de la llamada que no cerró y `user_id` quien la escribió;
  · `description` es el texto TAL CUAL se escribió, sin espacios a los costados y nada más: ni un
    prefijo, ni el sufijo de suplantación que agrega `BookingService.log_lead_event` (por eso la
    fila se inserta directo y no por esa función). Quién la escribió ya está en `user_id`;
  · `created_at` es cuándo;
  · la objeción vigente de una agenda es su fila MÁS NUEVA: volver a cargarla no borra la anterior,
    la reemplaza. No hay columna nueva ni migración;
  · su tipo (logística o de miedo) es lo último que se dijo: el del reporte (`payload['tipo']` de la fila) o el
    que se marcó después, sin tocar el texto (`clasificar`: una fila `action_type='objecion_tipo'` con
    `payload['tipo']`; null lo quita). Una llamada puede tener tipo sin tener objeción escrita (ADR-W690). Si lo
    puso la IA leyendo el texto, la fila lleva `payload['ia']` y se lee aparte: `logistica_ia`, `miedo_ia` (ADR-W691).
    La que el triage descalificó porque no tenía dinero es logística sin que nadie lo repita: ya lo marcó al reportar
    (`triage_motivos`). No hay fila; si después se marca otra cosa, manda lo marcado (ADR-W700).

Además queda una nota del equipo en Comunicación (el hilo del cliente), que es donde el equipo la
lee. No avisa a nadie: es un registro, no un pedido.
"""
import pytz

from app import db
from app.models import Appointment, LeadEventLog
from app.services import lead_log_service

ACCION = 'objecion'
ACCION_TIPO = 'objecion_tipo'
# Lo mismo que se le pide a «Qué le dijiste y qué respondió» en la cadencia de seguimiento: una
# objeción de dos palabras («Es caro») no le sirve a quien lo vuelva a llamar.
MINIMO = 10
# El tipo que elige el closer antes de escribirla (Marlon, 19/12/2026, ADR-W617). Va en `payload['tipo']`;
# las de antes y las del historial no lo tienen.
TIPOS = {'logistica': 'logística', 'miedo': 'de miedo'}
IA = '_ia'
CLAVES = {c + s: (c, bool(s)) for c in TIPOS for s in ('', IA)}  # 'miedo_ia' → ('miedo', True)
# Un párrafo largo entra; un pegado de la transcripción entera de la llamada, no.
MAXIMO = 2000

# Los estados del libro de agendas (`derivar_estado`) en los que el lead estuvo en la llamada. El
# perdido entra solo si se le presentó la oferta: es lo que deja «No cerró → Lead perdido» del árbol
# de «Resultado», y los perdidos de un no show o de una cancelación no tuvieron objeción que contar.
_ASISTIO = 'show_up'
_PERDIDO = 'lead_perdido'


class ObjecionInvalida(ValueError):
    """El texto no alcanza para ser una objeción: vacío, muy corto o demasiado largo."""


def texto_valido(texto):
    """El texto listo para guardar, o `ObjecionInvalida` con el motivo en palabras."""
    if texto is not None and not isinstance(texto, str):
        raise ObjecionInvalida('La objeción tiene que ser texto.')
    limpio = (texto or '').strip()
    if not limpio:
        raise ObjecionInvalida('Falta la objeción: ¿por qué no cerró?')
    if len(limpio) < MINIMO:
        raise ObjecionInvalida(f'La objeción tiene que tener al menos {MINIMO} caracteres '
                               f'(tiene {len(limpio)}): contá por qué no cerró.')
    if len(limpio) > MAXIMO:
        raise ObjecionInvalida(f'La objeción es demasiado larga: el máximo es {MAXIMO} caracteres.')
    return limpio


def admite_objecion(appt, estado, cerro):
    """Si a esta agenda le corresponde una objeción: el lead asistió y no cerró.

    `estado` es el del libro de agendas (`derivar_estado`) y `cerro` dice si el cliente tiene una
    venta (pago completo o split pay) o una seña: es la misma cuenta con la que la ficha deriva su
    post call («Seguimiento», antes «Presentó, no cerró») y su hito de Cierre, que es por cliente
    porque una venta no guarda de qué agenda salió. Una agenda a la que se le dijo que NO se
    presentó la oferta no tiene objeción: el lead no llegó a decir que no.
    """
    if cerro or appt.offer_presented is False:
        return False
    return estado == _ASISTIO or (estado == _PERDIDO and appt.offer_presented is True)


def _sin_dinero(ids=None):
    """Las agendas que el triage descalificó por plata. Las de antes de que hubiera motivos (17/11/2026) también: hasta ahí
    descalificar era eso."""
    from app.services import triage_motivos

    q = db.session.query(Appointment.id, Appointment.triage_calificacion).filter(
        Appointment.triage_calificacion == 'descalificado')
    if ids is not None:
        q = q.filter(Appointment.id.in_(ids))
    agendas = q.all()
    motivos = triage_motivos.de_agendas(agendas)
    return [a.id for a in agendas if motivos.get(a.id, 'sin_dinero') == 'sin_dinero']


def vigentes(ids=None):
    """(objeciones, tipos) de cada agenda: `objeciones_por_agenda` y {appointment_id: clave de `CLAVES`}. Sin `ids`,
    todas."""
    q = LeadEventLog.query.filter(LeadEventLog.action_type.in_((ACCION, ACCION_TIPO)),
                                  LeadEventLog.appointment_id.isnot(None))
    if ids is not None:
        q = q.filter(LeadEventLog.appointment_id.in_(ids))
    objeciones, tipos = {}, dict.fromkeys(_sin_dinero(ids), 'logistica')
    # En orden de antigüedad: cada agenda se queda con lo último que se le escribió y se le marcó.
    for e in q.order_by(LeadEventLog.created_at.asc(), LeadEventLog.id.asc()):
        p = e.payload if isinstance(e.payload, dict) else {}
        tipo = p.get('tipo') and p['tipo'] + (IA if p.get('ia') else '')
        if tipo or e.action_type == ACCION_TIPO:
            tipos[e.appointment_id] = tipo
        if e.action_type == ACCION:
            objeciones[e.appointment_id] = {'texto': e.description,
                                            'autor': e.user.username if e.user else 'Sistema',
                                            'fecha': e.created_at.isoformat() if e.created_at else None}
    for aid, o in objeciones.items():
        o['tipo'], o['ia'] = CLAVES.get(tipos.get(aid), (None, False))
    return objeciones, {aid: t for aid, t in tipos.items() if t}


def objeciones_por_agenda(ids):
    """{appointment_id: {'texto', 'tipo', 'autor', 'fecha'}} con la objeción vigente de cada agenda.

    Solo aparecen las agendas que tienen alguna. `fecha` es ISO (UTC, como el resto de la API) y
    `autor` el nombre de usuario de quien la escribió.
    """
    ids = [i for i in (ids or []) if i is not None]
    return vigentes(ids)[0] if ids else {}


def clasificar(appt, clave, usuario):
    """Marca de qué tipo fue la objeción de esta agenda (`clave` de `CLAVES`; None lo quita), sin tocar lo escrito.
    NO comitea."""
    tipo, ia = CLAVES.get(clave, (None, False))
    texto = f"Objeción {TIPOS[tipo]}{' (la clasificó la IA)' if ia else ''}" if tipo else 'Objeción sin tipo'
    return lead_log_service.evento(appt, ACCION_TIPO, texto, usuario,
                                   payload={'tipo': tipo, **({'ia': True} if ia else {})})


def _dia_de_la_llamada(appt, usuario):
    """El día de la llamada en el reloj de quien escribe: `start_time` está en UTC, y una llamada de
    las 21 h en La Paz ya es el día siguiente en UTC."""
    if not appt.start_time:
        return None
    try:
        zona = pytz.timezone(getattr(usuario, 'timezone', None) or 'America/La_Paz')
    except pytz.UnknownTimeZoneError:
        zona = pytz.timezone('America/La_Paz')
    return pytz.utc.localize(appt.start_time).astimezone(zona).strftime('%d/%m/%Y')


def registrar_objecion(appt, usuario, texto, tipo=None):
    """Guarda la objeción de esta agenda y la deja anotada en Comunicación. Devuelve la fila.

    `texto` se valida con `texto_valido` (levanta `ObjecionInvalida`). NO comitea: quien la llama
    la guarda junto con el resto de lo suyo (el reporte de la llamada, o la acción del historial).
    """
    texto = texto_valido(texto)
    habia = (db.session.query(LeadEventLog.id)
             .filter_by(appointment_id=appt.id, action_type=ACCION).first() is not None)

    tipo = tipo if tipo in TIPOS else None
    fila = lead_log_service.evento(appt, ACCION, texto, usuario, payload={'tipo': tipo} if tipo else None)

    # La nota que la deja a la vista en Comunicación, que muestra todas las notas de la persona (también
    # la objeción de una llamada vieja).
    dia = _dia_de_la_llamada(appt, usuario)
    lead_log_service.nota(f"{'Objeción actualizada' if habia else 'Objeción'}{f' {TIPOS[tipo]}' if tipo else ''}"
                          f"{f' de la llamada del {dia}' if dia else ''} (no cerró): {texto}", usuario, appt=appt)
    db.session.flush()
    return fila


def _cliente_cerro(appt):
    """La misma cuenta que hace la ficha al leerse (`ficha_lead_service.ficha`): ¿el cliente de
    esta agenda tiene una venta de verdad o una seña?"""
    from app.services.ficha_lead_service import _que_compro, _ventas_del_cliente
    from app.services.sheets_service import SheetsService

    tipos = {SheetsService.parse_tipo_pago(v.tipo_pago)[1] for v in _ventas_del_cliente(appt.client)}
    con_venta, _ = _que_compro(tipos)
    return con_venta or 'seña' in tipos


def guardar_desde_el_historial(appt, datos, usuario):
    """«Agregar objeción» de una agenda del historial, para las que se reportaron antes de que la
    objeción fuera obligatoria. Reemplaza la que hubiera (la vigente es la más nueva).

    Solo en una agenda en la que el lead asistió y no cerró, o que ya tiene una objeción (una
    renovación que no cerró de alguien que ya compró la deja el reporte de la llamada, y tiene que
    poder corregirse aunque el cliente ya haya comprado antes).
    """
    from app.services.estado_lead import estado_de_agenda
    from app.services.ficha_acciones_service import ErrorDeAccion

    try:
        texto = texto_valido(datos.get('texto'))
    except ObjecionInvalida as e:
        raise ErrorDeAccion(str(e), 'texto') from None

    ya_tiene = appt.id in objeciones_por_agenda([appt.id])
    if not ya_tiene and not admite_objecion(appt, estado_de_agenda(appt), _cliente_cerro(appt)):
        raise ErrorDeAccion('Solo lleva objeción una llamada a la que el lead asistió y en la que '
                            'no cerró.')

    registrar_objecion(appt, usuario, texto)
    db.session.commit()
    return {'id': appt.id, 'objecion': objeciones_por_agenda([appt.id])[appt.id]}
