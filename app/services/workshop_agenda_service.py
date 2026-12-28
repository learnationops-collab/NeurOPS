"""Hora, Google Meet y grupo de WhatsApp de cada taller: lo que antes era workshops.csv.

Hasta el 15/10/2026 las landings de institute-site tomaban la fecha, la hora y los dos links
del próximo taller de un CSV que había que editar y subir por FTP, con la hora escrita en
hora de Argentina. Ahora viven en cada `WorkshopEvent` y las landings los leen de
/api/public/workshops/proximos.

La hora se guarda como instante absoluto (`inicio_at`, UTC naive). El equipo la
carga y la ve en la hora de Brasil (`ZONA_TALLER`, ADR-W649), esté donde esté; en las landings
cada visitante la ve en la suya.
"""
from datetime import datetime, timedelta

import pytz

from app import db
from app.models import WorkshopEvent
from app.models.workshop import nombre_de_fecha

LARGO_URL = 300
MAX_SEMANAS = 26

# Cuánto se sigue mostrando un taller en las landings después de empezar. Las landings ya
# pasan solas al siguiente a los 30 minutos (su duración); se mandan también los de la
# última semana para que, sin ninguno por delante, repitan la cadencia del último.
VENTANA_PASADA = timedelta(days=8)
# Las landings pasan al taller siguiente a los 30 minutos de empezar.
CAMBIO_LANDING = timedelta(minutes=30)
# Los talleres se cargan y se leen en la hora de Brasil (la de Mario), esté donde esté quien los carga.
ZONA_TALLER = 'America/Sao_Paulo'


class DatoInvalido(ValueError):
    """Un valor del formulario que no se puede guardar; el mensaje va tal cual al usuario."""


def nombre_por_defecto(dia):
    """El nombre de un taller es su fecha (lo pone el modelo al guardar)."""
    return nombre_de_fecha(dia)


def zona(nombre, respaldo=ZONA_TALLER):
    try:
        return pytz.timezone(nombre or respaldo)
    except Exception:
        return pytz.timezone(respaldo)


def parsear_inicio(valor, tz_respaldo):
    """ISO con zona ('...Z' o '...-03:00') -> UTC naive. Sin zona, se lee en `tz_respaldo`.

    Vacío -> None (el taller se queda sin hora y no sale en las landings).
    """
    if valor in (None, ''):
        return None
    texto = str(valor).strip()
    if texto.endswith('Z'):
        texto = texto[:-1] + '+00:00'
    try:
        instante = datetime.fromisoformat(texto)
    except ValueError:
        raise DatoInvalido('La fecha y hora del taller no es válida')
    if instante.tzinfo is None:
        instante = tz_respaldo.localize(instante)
    return instante.astimezone(pytz.UTC).replace(tzinfo=None)


def limpiar_url(valor, que):
    """'' o None -> None. Tiene que ser un link http(s) completo."""
    if valor in (None, ''):
        return None
    texto = str(valor).strip()
    if not texto:
        return None
    if not texto.lower().startswith(('https://', 'http://')):
        raise DatoInvalido(f'El link {que} tiene que empezar con https://')
    if len(texto) > LARGO_URL:
        raise DatoInvalido(f'El link {que} es demasiado largo')
    return texto


def aplicar_agenda(evento, data, tz_respaldo):
    """Copia al evento los campos de agenda que vengan en `data` (solo los presentes)."""
    if 'inicio_at' in data:
        from app.services import workshop_mensajes_service
        antes = evento.inicio_at
        evento.inicio_at = parsear_inicio(data.get('inicio_at'), tz_respaldo)
        workshop_mensajes_service.seguir_inicio(evento, antes)
    if 'meet_url' in data:
        evento.meet_url = limpiar_url(data.get('meet_url'), 'de Google Meet')
    if 'whatsapp_url' in data:
        antes_url = evento.whatsapp_url
        evento.whatsapp_url = limpiar_url(data.get('whatsapp_url'), 'del grupo de WhatsApp')
        _pasar_a_antiguos(evento, antes_url)
    if 'whatsapp_url_antiguos' in data:
        evento.whatsapp_url_antiguos = limpiar_url(data.get('whatsapp_url_antiguos'), 'del grupo de antiguos')
    if (data.get('titulo_meet') or '').strip():
        # El Meet lo crea Google con el título elegido (ADR-W620), en vez de pegar el link.
        from app.services import workshop_meet_evento
        try:
            workshop_meet_evento.crear(evento, data['titulo_meet'])
        except workshop_meet_evento.MeetNoCreado as e:
            raise DatoInvalido(str(e))


def _pasar_a_antiguos(evento, antes=None):
    """La rueda de grupos: el de nuevos de un taller es el de antiguos del siguiente, si ese no tiene uno o tenía
    el que se cambió (si no, corregir el grupo de un taller dejaba al siguiente con el viejo)."""
    if not (evento.whatsapp_url and evento.date):
        return
    siguiente = (WorkshopEvent.query.filter(WorkshopEvent.date > evento.date)
                 .order_by(WorkshopEvent.date).first())
    if siguiente and (not siguiente.whatsapp_url_antiguos or siguiente.whatsapp_url_antiguos == antes):
        siguiente.whatsapp_url_antiguos = evento.whatsapp_url


def programar_semanal(inicio_local, nombre_zona, semanas, meet_url, whatsapp_url):
    """Crea un taller por semana desde `inicio_local` ('YYYY-MM-DDTHH:MM' en `nombre_zona`).

    Cada semana se repite la misma hora de reloj en esa zona (si la zona cambia de horario
    de verano, el taller sigue a la misma hora para quien lo cargó). Las fechas que ya tienen
    taller no se tocan: se devuelven en `existentes`. No commitea.
    """
    tz = zona(nombre_zona)
    try:
        primero = datetime.fromisoformat(str(inicio_local).strip())
    except ValueError:
        raise DatoInvalido('La fecha y hora del primer taller no es válida')
    if primero.tzinfo is not None:
        primero = primero.astimezone(tz).replace(tzinfo=None)
    try:
        semanas = int(semanas)
    except (TypeError, ValueError):
        raise DatoInvalido('La cantidad de semanas no es válida')
    if not 1 <= semanas <= MAX_SEMANAS:
        raise DatoInvalido(f'Se pueden programar entre 1 y {MAX_SEMANAS} semanas')
    meet = limpiar_url(meet_url, 'de Google Meet')
    whatsapp = limpiar_url(whatsapp_url, 'del grupo de WhatsApp')

    creados, existentes = [], []
    for i in range(semanas):
        local = primero + timedelta(days=7 * i)
        dia = local.date()
        if WorkshopEvent.query.filter_by(date=dia).first():
            existentes.append(dia.isoformat())
            continue
        evento = WorkshopEvent(
            date=dia,
            name=nombre_por_defecto(dia),
            inicio_at=tz.localize(local).astimezone(pytz.UTC).replace(tzinfo=None),
            meet_url=meet,
            whatsapp_url=whatsapp,
        )
        db.session.add(evento)
        creados.append(evento)
    db.session.flush()
    return creados, existentes


def proximos_publicos(ahora=None, utm=None):
    """Lo que leen las landings: talleres con hora desde hace una semana, en orden.

    Un taller sin link hereda el del anterior que lo tenga (como se hacía en el CSV, donde se
    repetía el mismo Meet semana a semana): mejor el grupo de la semana pasada que ninguno.

    `utm` son los UTM de la visita (`utm_term`, `utm_content`, `utm_campaign`). Con alguno, `whatsapp`
    es el grupo del conjunto de anuncios que la trajo, si ese taller lo tiene (ADR-W152), y se suma
    `grupo` (su código o nombre; None = el general). Sin UTM la respuesta es la de siempre.
    """
    ahora = ahora or datetime.utcnow()
    utm = {k: v for k, v in (utm or {}).items() if v}
    elegir = None
    if utm:
        from app.services import workshop_grupos_service
        elegir = workshop_grupos_service.selector(**utm)
    eventos = (WorkshopEvent.query
               .filter(WorkshopEvent.inicio_at.isnot(None))
               .order_by(WorkshopEvent.inicio_at)
               .all())
    meet = whatsapp = None
    salida = []
    for ev in eventos:
        meet = ev.meet_url or meet
        whatsapp = ev.whatsapp_url or whatsapp
        if ev.inicio_at < ahora - VENTANA_PASADA:
            continue
        fila = {
            'inicio': ev.inicio_at.isoformat() + 'Z',
            'meet': meet,
            'whatsapp': whatsapp,
        }
        if elegir:
            grupo = elegir(ev)
            if grupo:
                fila['whatsapp'] = grupo.whatsapp_url
            fila['grupo'] = (grupo.codigo or grupo.nombre) if grupo else None
        salida.append(fila)
    return salida


def grupo_actual(ahora=None, utm=None):
    """El grupo de WhatsApp de la clase que muestran ahora las landings, o None si no hay ninguno cargado."""
    ahora = ahora or datetime.utcnow()
    eventos = proximos_publicos(ahora, utm)
    corte = (ahora - CAMBIO_LANDING).replace(microsecond=0).isoformat() + 'Z'
    # Sin una clase por delante la landing repite la última: su grupo también.
    vigente = next((e for e in eventos if e['inicio'] >= corte), eventos[-1] if eventos else None)
    return vigente['whatsapp'] if vigente else None


DIAS = ('lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo')


def variables_del_proximo(ahora=None):
    """{workshop_fecha: 'sábado 12/12', workshop_grupo: grupo de WhatsApp} del próximo taller que no empezó.

    Lo usan los seguimientos automáticos del Inbox: cambian solos al pasar el taller. Sin taller por delante, {}.
    `workshop_link` (la landing con UTM) sigue siendo del embudo: la landing ya lleva al grupo del taller.
    """
    ahora = ahora or datetime.utcnow()
    for fila in proximos_publicos(ahora):
        inicio = datetime.fromisoformat(fila['inicio'][:-1])
        if inicio <= ahora:
            continue
        dia = dia_local(inicio, zona(None))
        salida = {'workshop_fecha': f'{DIAS[dia.weekday()]} {dia.day:02d}/{dia.month:02d}'}
        if fila.get('whatsapp'):
            salida['workshop_grupo'] = fila['whatsapp']
        return salida
    return {}


def hoy_taller():
    """El día de hoy en Brasil; `date.today()` del servidor es el de UTC y desde las 21:00 ya es mañana."""
    return datetime.now(pytz.timezone(ZONA_TALLER)).date()


def dia_local(inicio_utc, tz):
    """El día del taller en la zona de quien lo carga (es la `date` del WorkshopEvent)."""
    return pytz.UTC.localize(inicio_utc).astimezone(tz).date()
