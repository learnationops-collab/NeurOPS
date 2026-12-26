"""Lo que el Meet del taller deja solo (ADR-W556): la grabación y el show up.

El taller se da en la reunión fija de Mario (`evento.meet_url`). Gemini deja la nota y la grabación en su Drive y
`notas_meet` las trae; la de cada taller es la nota «Clase» que empieza más cerca de `inicio_at`. El show up sale
de la asistencia que guarda Meet (conferenceRecords, 30 días), con la autorización aparte `ASISTENCIA` de la
cuenta dueña de la reunión: con las entradas y salidas de cada uno se arma la curva exacta del vivo, y el pico y los
conteos del pitch (a la hora que marcó Dari) pisan una vez a los del contador de la extensión (ADR-W614). La
grabación no pisa lo cargado a mano. De la misma lectura salen los asistentes (`WorkshopAsistente`, ADR-W651).
"""
import logging
import unicodedata
from datetime import datetime, timedelta

from googleapiclient.discovery import build

from app import db
from app.models import MeetingNote, WorkshopAsistente, WorkshopEvent
from app.services import workshop_dari_service, workshop_grabaciones_service
from app.services.google_aparte import ASISTENCIA, SinConexion
from app.services.meet_config import codigo_de

logger = logging.getLogger(__name__)

ANTES, DESPUES = timedelta(hours=1), timedelta(hours=3)
DIAS_ATRAS = 25  # Meet guarda la asistencia 30 días
# Los del equipo en el Meet (nombre visible, sin tildes ni mayúsculas): no cuentan como asistentes.
EQUIPO = {'mario buhler', 'team learnation', 'dari gonzalez'}


def _nota_clase(evento):
    notas = (MeetingNote.query
             .filter(MeetingNote.meeting_at.between(evento.inicio_at - ANTES, evento.inicio_at + DESPUES),
                     MeetingNote.recording_url.isnot(None))
             .all())
    clases = [n for n in notas if 'clase' in f'{n.kind or ""} {n.title or ""}'.lower()]
    return min(clases, key=lambda n: abs(n.meeting_at - evento.inicio_at)) if clases else None


def grabacion(evento):
    """Carga `grabacion_url` desde la nota del taller. True si la cargó."""
    if evento.grabacion_url or not evento.inicio_at:
        return False
    nota = _nota_clase(evento)
    if not nota:
        return False
    try:
        evento.grabacion_url = workshop_grabaciones_service.normalizar_url(nota.recording_url)
    except workshop_grabaciones_service.UrlInvalida as e:
        logger.warning(f'[WORKSHOP_MEET] Grabación de la nota {nota.id} no sirve: {e}')
        return False
    return True


def _iso(dt):
    return dt.replace(microsecond=0).isoformat() + 'Z'


def _fecha(texto):
    return datetime.fromisoformat(texto.replace('Z', '+00:00')).replace(tzinfo=None) if texto else None


def _todas(pedido, clave):
    """Todas las páginas de un list de la API de Meet."""
    salida, pagina = [], None
    while True:
        resp = pedido(pageToken=pagina).execute()
        salida += resp.get(clave, [])
        pagina = resp.get('nextPageToken')
        if not pagina:
            return salida


def _quien(p):
    q = p.get('signedinUser') or p.get('anonymousUser') or p.get('phoneUser') or {}
    return q.get('user') or (q.get('displayName') or '').strip().lower() or p['name'], (q.get('displayName') or '').strip()


def _normal(nombre):
    return unicodedata.normalize('NFKD', nombre or '').encode('ascii', 'ignore').decode().strip().lower()


def _registros(evento, meet):
    codigo = codigo_de(evento.meet_url)
    if not codigo or not evento.inicio_at:
        return []
    filtro = (f'space.meeting_code = "{codigo}" AND start_time >= "{_iso(evento.inicio_at - ANTES)}" '
              f'AND start_time <= "{_iso(evento.inicio_at + DESPUES)}"')
    return meet.conferenceRecords().list(filter=filtro).execute().get('conferenceRecords', [])


def _intervalos(evento, meet):
    """{persona: [(entró, salió)]} de quienes no son del equipo, los nombres del equipo que se descontaron y
    {persona: nombre}."""
    personas, equipo, nombres = {}, set(), {}
    cps = meet.conferenceRecords().participants()
    for r in _registros(evento, meet):
        fin_registro = _fecha(r.get('endTime')) or datetime.utcnow()
        for p in _todas(lambda pageToken: cps.list(parent=r['name'], pageSize=250, pageToken=pageToken), 'participants'):
            clave, nombre = _quien(p)
            if _normal(nombre) in EQUIPO:
                equipo.add(nombre)
                continue
            nombres[clave] = nombre
            sesiones = _todas(lambda pageToken: cps.participantSessions().list(
                parent=p['name'], pageSize=250, pageToken=pageToken), 'participantSessions')
            for s in sesiones:
                desde = _fecha(s.get('startTime'))
                if desde:
                    personas.setdefault(clave, []).append((desde, _fecha(s.get('endTime')) or fin_registro))
    return personas, sorted(equipo), nombres


_vivo_cache = {}  # {evento_id: (hasta, dato)}: varios mirando no multiplican los pedidos a Google
VIVO_CACHE = timedelta(seconds=20)


def en_vivo(evento, ahora=None):
    """Cuántos hay ahora en el Meet del taller, sin el equipo: {abierta, dentro, entraron, desde, hora, anterior}. Meet informa la
    asistencia mientras la reunión sigue abierta. None fuera del horario del taller o si no se pudo leer."""
    ahora = ahora or datetime.utcnow()
    if not evento.inicio_at or not evento.inicio_at - ANTES <= ahora <= evento.inicio_at + DESPUES:
        return None
    dato = leer_sala(evento, ahora)
    return dato and {k: v for k, v in dato.items() if k != 'gente'}


def leer_sala(evento, ahora=None):
    """Lo de `en_vivo` y `gente`: {clave: {nombre, tramos: [(entró, salió o None si sigue)]}}. La lista de Meet trae la
    primera entrada y la última salida: quien salió y volvió figura de corrido hasta que se guardan los tramos exactos."""
    ahora = ahora or datetime.utcnow()
    guardado = _vivo_cache.get(evento.id)
    if guardado and guardado[0] > ahora:
        return guardado[1]
    try:
        dato = _leer_vivo(evento, build('meet', 'v2', credentials=ASISTENCIA.credenciales(), cache_discovery=False), ahora)
    except SinConexion:
        dato = None
    except Exception as ex:  # noqa: BLE001  (sin el número, el tablero sigue)
        logger.error(f'[WORKSHOP_MEET] En vivo del taller {evento.id}: {ex}')
        dato = None
    _vivo_cache[evento.id] = (ahora + VIVO_CACHE, dato)
    return dato


def previa(evento):
    """La clase anterior con asistencia de Meet, o None."""
    previos = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at < evento.inicio_at)
               .order_by(WorkshopEvent.inicio_at.desc()).limit(4).all())
    for e in previos:
        if (e.vivo_curva or {}).get('fuente') == 'meet' and e.vivo_curva.get('muestras'):
            return e
    return None


def _la_anterior(evento, ahora):
    """{n, pico}: cuántos había en la clase anterior a esta misma altura, y su pico. O None."""
    e = previa(evento)
    if e is None:
        return None
    momento = e.inicio_at + (ahora - evento.inicio_at)
    n = next((m[1] for m in reversed(e.vivo_curva['muestras']) if _fecha(m[0]) <= momento), 0)
    return {'n': n, 'pico': e.vivo_curva.get('pico')}


def _leer_vivo(evento, meet, ahora):
    registros = _registros(evento, meet)
    abiertas = [r for r in registros if not r.get('endTime')]
    dentro, gente = set(), {}
    cps = meet.conferenceRecords().participants()
    for r in registros:
        for p in _todas(lambda pageToken: cps.list(parent=r['name'], pageSize=250, pageToken=pageToken), 'participants'):
            clave, nombre = _quien(p)
            if _normal(nombre) in EQUIPO:
                continue
            desde = _fecha(p.get('earliestStartTime') or r.get('startTime'))
            hasta = _fecha(p.get('latestEndTime') or r.get('endTime'))
            gente.setdefault(clave, {'nombre': nombre, 'tramos': []})['tramos'].append((desde, hasta))
            if hasta is None:
                dentro.add(clave)
    return {'abierta': bool(abiertas), 'dentro': len(dentro), 'entraron': len(gente), 'gente': gente,
            'desde': min((r['startTime'] for r in abiertas), default=None), 'hora': _iso(ahora), 'anterior': _la_anterior(evento, ahora)}


def _presentes(personas, momento):
    return sum(any(a <= momento < b for a, b in tramos) for tramos in personas.values())


def curva(evento, personas, equipo):
    """La curva exacta del vivo con la asistencia de Meet: cuántos había minuto a minuto (sin el equipo), el pico y
    cuántos había cuando Dari marcó el pitch."""
    desde = min(a for t in personas.values() for a, _ in t).replace(second=0, microsecond=0)
    hasta = max(b for t in personas.values() for _, b in t)
    muestras, momento = [], desde
    while momento <= hasta:
        muestras.append([_iso(momento), _presentes(personas, momento)])
        momento += timedelta(minutes=1)
    # El pico exacto: en algún momento en que alguien entra.
    pico_n, pico_t = max(((_presentes(personas, a), a) for t in personas.values() for a, _ in t),
                         key=lambda x: (x[0], -x[1].timestamp()))
    anterior = evento.vivo_curva or {}
    marcas = {}
    for campo in ('pitch_inicio', 'pitch_fin'):
        hora = _fecha((anterior.get(campo) or {}).get('hora'))
        marcas[campo] = {'n': _presentes(personas, hora), 'hora': _iso(hora)} if hora else None
    return {'muestras': muestras, 'pico': pico_n, 'pico_hora': _iso(pico_t), **marcas,
            'distintos': len(personas), 'equipo': equipo, 'fuente': 'meet',
            'contador': {k: anterior.get(k) for k in ('pico', 'pitch_inicio', 'pitch_fin')},
            'actualizado': _iso(datetime.utcnow())}


def _unir(tramos):
    """Los tramos en orden y sin superponer: dos aparatos a la vez no suman el doble."""
    unidos = []
    for desde, hasta in sorted(tramos):
        if unidos and desde <= unidos[-1][1]:
            unidos[-1][1] = max(unidos[-1][1], hasta)
        else:
            unidos.append([desde, hasta])
    return unidos


def guardar_asistentes(evento, personas, nombres):
    """Deja en `workshop_asistentes` a cada persona con sus entradas y salidas. Devuelve cuántas. No commitea."""
    with db.session.begin_nested():  # si falla, no arrastra lo de los otros talleres
        previos = {a.clave: a for a in WorkshopAsistente.query.filter_by(event_id=evento.id)}
        for clave, tramos in personas.items():
            unidos = _unir(tramos)
            corta = clave[:190]
            a = previos.get(corta)
            if a is None:
                a = previos[corta] = WorkshopAsistente(event_id=evento.id, clave=corta)
                db.session.add(a)
            a.nombre = (nombres.get(clave) or 'Sin nombre')[:160]
            a.con_cuenta = clave.startswith('users/')
            a.entro_at, a.salio_at = unidos[0][0], unidos[-1][1]
            a.minutos = round(sum((b - d).total_seconds() for d, b in unidos) / 60)
            a.tramos = [[_iso(d), _iso(b)] for d, b in unidos]
    return len(personas)


def recalcular(evento, meet=None):
    """Pasa show up y los conteos del pitch a los de Meet y guarda los asistentes. True si Meet tenía la reunión.
    No commitea."""
    meet = meet or build('meet', 'v2', credentials=ASISTENCIA.credenciales(), cache_discovery=False)
    personas, equipo, nombres = _intervalos(evento, meet)
    if not personas:
        return False
    guardar_asistentes(evento, personas, nombres)
    c = curva(evento, personas, equipo)
    evento.vivo_curva = c
    workshop_dari_service.anotar_conteo(evento, 'show_up', c['pico'])
    for marca, campo in (('pitch_inicio', 'pitch_leads'), ('pitch_fin', 'pitch_final_leads')):
        if c[marca]:
            workshop_dari_service.anotar_conteo(evento, campo, c[marca]['n'])
    return True


def completar(ahora=None):
    """Grabación, show up y asistentes de los talleres de los últimos DIAS_ATRAS días que ya terminaron. Nunca lanza."""
    ahora = ahora or datetime.utcnow()
    eventos = (WorkshopEvent.query
               .filter(WorkshopEvent.inicio_at.between(ahora - timedelta(days=DIAS_ATRAS), ahora - DESPUES))
               .all())
    salida = {'grabaciones': 0, 'show_up': 0, 'asistentes': 0}
    meet = None
    for e in eventos:
        salida['grabaciones'] += grabacion(e)
        ya = (e.vivo_curva or {}).get('fuente') == 'meet'
        if ya and WorkshopAsistente.query.filter_by(event_id=e.id).first():
            continue
        try:
            meet = meet or build('meet', 'v2', credentials=ASISTENCIA.credenciales(), cache_discovery=False)
            if ya:  # el show up ya se pasó una vez: lo que se corrija a mano después queda
                personas, _, nombres = _intervalos(e, meet)
                salida['asistentes'] += guardar_asistentes(e, personas, nombres)
            else:
                salida['show_up'] += recalcular(e, meet)
        except SinConexion:
            continue
        except Exception as ex:  # noqa: BLE001  (un taller sin datos no frena a los otros)
            logger.error(f'[WORKSHOP_MEET] Asistencia del taller {e.id}: {ex}')
    db.session.commit()
    return salida
