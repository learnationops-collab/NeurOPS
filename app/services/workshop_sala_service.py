"""«En vivo» del tablero de la clase (ADR-W652): quién está en el Meet, quién se quedó al pitch y quién agendó.

Durante la clase la gente sale de Meet; tres horas después del inicio, de `workshop_asistentes`, con las entradas y
salidas exactas. Fuera de la clase (falta más de una hora para la siguiente) se muestra la última guardada.
A quién corresponde cada asistente lo confirma una persona: Meet solo da el nombre, así que por nombre se sugiere.
"""
import logging
import re
import unicodedata
from datetime import datetime, timedelta

from sqlalchemy import and_, func, or_

from app import db
from app.models import Appointment, Person, WorkshopAsistente, WorkshopEvent
from app.services import person_service, workshop_dari_service, workshop_meet_service as meet
from app.services.workshop_agenda_service import DatoInvalido

logger = logging.getLogger(__name__)

NOMBRES_CACHE = timedelta(minutes=10)
# Desde cuándo una agenda del link de Workshop sin taller asignado todavía cuenta como de esta clase.
AGENDAS_HASTA = timedelta(days=3)
COMPARABLES = 6
MOMENTOS = {'inicio': ('pitch_inicio', 'pitch_leads'), 'fin': ('pitch_fin', 'pitch_final_leads')}


# --- La clase que se mira ---

def _guardada(evento):
    return (evento.vivo_curva or {}).get('fuente') == 'meet'


def _la_que_se_mira(evento, ahora):
    if evento.inicio_at and ahora >= evento.inicio_at - meet.ANTES:
        return evento
    previos = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at < ahora).order_by(WorkshopEvent.inicio_at.desc()).limit(4))
    return next((e for e in previos if _guardada(e) and WorkshopAsistente.query.filter_by(event_id=e.id).first()), None)


def _gente(evento, ahora):
    """({clave: {nombre, tramos}}, sala): los tramos en datetime, con None si sigue adentro. `sala` es None si ya se guardó."""
    if _guardada(evento):
        filas = WorkshopAsistente.query.filter_by(event_id=evento.id).all()
        if filas:
            return {a.clave: {'nombre': a.nombre, 'tramos': [(meet._fecha(d), meet._fecha(h)) for d, h in a.tramos]}
                    for a in filas}, None
    sala = meet.leer_sala(evento, ahora) or {}
    return {k[:190]: v for k, v in (sala.get('gente') or {}).items()}, sala


# --- Quién es cada uno ---

def _palabras(nombre):
    plano = unicodedata.normalize('NFKD', nombre or '').encode('ascii', 'ignore').decode().lower()
    return frozenset(p for p in re.sub(r'[^a-z ]', ' ', plano).split() if len(p) > 1)


_nombres = {'hasta': None, 'por_palabra': {}, 'gente': []}


def _indice(ahora):
    """Los nombres de `people` por palabra. Son unas 28 mil: se releen cada diez minutos."""
    if not _nombres['hasta'] or _nombres['hasta'] < ahora:
        gente, por_palabra = [], {}
        for uuid, nombre in db.session.query(Person.uuid, Person.full_name).filter(Person.merged_into_uuid.is_(None)):
            palabras = _palabras(nombre)
            if len(palabras) < 2:
                continue
            for p in palabras:
                por_palabra.setdefault(p, set()).add(len(gente))
            gente.append((uuid, palabras))
        _nombres.update(hasta=ahora + NOMBRES_CACHE, por_palabra=por_palabra, gente=gente)
    return _nombres['por_palabra'], _nombres['gente']


def _sugerida(nombre, descartadas, ahora):
    """El uuid de la única persona que se llama igual; si no hay, de la única a la que solo le sobra o le falta un
    nombre o apellido. Con dos posibles no se sugiere ninguna."""
    palabras = _palabras(nombre)
    if len(palabras) < 2:
        return None
    por_palabra, gente = _indice(ahora)
    cerca = {gente[i] for p in palabras for i in por_palabra.get(p, ())}
    cerca = [(u, otras) for u, otras in cerca if u not in descartadas and (otras <= palabras or palabras <= otras)]
    iguales = [u for u, otras in cerca if otras == palabras]
    elegidas = iguales or [u for u, _ in cerca]
    return elegidas[0] if len(elegidas) == 1 else None


def _anteriores(evento, claves):
    """({clave: a cuántas clases anteriores vino}, {clave: persona confirmada}, {clave: personas descartadas})."""
    veces, persona, no_es = {}, {}, {}
    con_cuenta = [c for c in claves if c.startswith('users/')]
    if not claves:
        return veces, persona, no_es
    veces = dict(db.session.query(WorkshopAsistente.clave, func.count(WorkshopAsistente.id))
                 .join(WorkshopEvent, WorkshopEvent.id == WorkshopAsistente.event_id)
                 .filter(WorkshopAsistente.clave.in_(con_cuenta), WorkshopEvent.inicio_at < evento.inicio_at)
                 .group_by(WorkshopAsistente.clave).all())
    # Sin cuenta la clave es el nombre escrito: lo confirmado vale solo para esa clase.
    filas = (WorkshopAsistente.query
             .filter(or_(WorkshopAsistente.clave.in_(con_cuenta),
                         and_(WorkshopAsistente.event_id == evento.id, WorkshopAsistente.clave.in_(claves))),
                     or_(WorkshopAsistente.person_uuid.isnot(None), WorkshopAsistente.no_es.isnot(None)))
             .order_by(WorkshopAsistente.id).all())
    for a in filas:
        if a.person_uuid:
            persona[a.clave] = a.person_uuid
        no_es.setdefault(a.clave, set()).update(a.no_es or [])
    return veces, persona, no_es


def _de_la_clase(evento):
    """Qué agendas son de esta clase: las del taller y las del link de Workshop sin taller asignado."""
    return and_(Appointment.created_at >= evento.inicio_at - meet.ANTES,
                or_(Appointment.workshop_event_id == evento.id,
                    and_(Appointment.workshop_event_id.is_(None), Appointment.origin == 'workshop',
                         Appointment.created_at <= evento.inicio_at + AGENDAS_HASTA)))


def _cuantas_agendas(evento):
    """Las mismas de `_agendas`, contadas."""
    filas = db.session.query(Appointment.person_uuid, Appointment.client_id).filter(_de_la_clase(evento)).all()
    return len({uuid or f'c{cliente}' for uuid, cliente in filas})


def _agendas(evento):
    """Las agendas de esta clase, una por persona."""
    filas = Appointment.query.filter(_de_la_clase(evento)).order_by(Appointment.created_at).all()
    salida, vistas = [], set()
    for a in filas:
        quien = a.person_uuid or f'c{a.client_id}'
        if quien in vistas:
            continue
        vistas.add(quien)
        salida.append({'id': a.id, 'person_uuid': a.person_uuid,
                       'nombre': (a.person.full_name if a.person else None) or 'Sin nombre',
                       'closer': a.closer.username if a.closer else None,
                       'agendo_at': meet._iso(a.created_at), 'llamada_at': meet._iso(a.start_time) if a.start_time else None})
    return salida


def _unir_agendas(gente, agendas):
    """Le pone su agenda a cada asistente: por persona confirmada o, si no, por un nombre que coincide con uno solo."""
    por_persona = {p['persona']['uuid']: p for p in gente if p['persona']}
    sueltas = []
    for a in agendas:
        p = por_persona.get(a['person_uuid'])
        if p:
            p['agenda'], a['clave'] = a, p['clave']
        else:
            sueltas.append(a)
    pares = []
    for a in sueltas:
        de_agenda = _palabras(a['nombre'])
        for p in gente:
            propias = _palabras(p['nombre'])
            if not p['agenda'] and not p['persona'] and a['person_uuid'] not in p['descartadas'] \
                    and min(len(de_agenda), len(propias)) >= 2 and (de_agenda <= propias or propias <= de_agenda):
                pares.append((a, p))
    for a, p in pares:
        if sum(x is a for x, _ in pares) == 1 and sum(y is p for _, y in pares) == 1:
            p['agenda'], a['clave'] = a, p['clave']
            if a['person_uuid']:
                p['persona'] = {'uuid': a['person_uuid'], 'nombre': a['nombre']}


# --- Lo que ve la pantalla ---

def _minutos(evento, momento):
    return round((momento - evento.inicio_at).total_seconds() / 60, 1) if momento else None


def _curva_guardada(evento):
    return [[round(_minutos(evento, meet._fecha(h))), n] for h, n in evento.vivo_curva['muestras']]


def _curva_de(gente, hasta):
    """[[minuto, cuántos]] desde los tramos en minutos de la gente."""
    if not gente:
        return []
    desde = int(min(t[0] for p in gente for t in p['tramos']))
    return [[m, sum(any(a <= m and (b is None or m < b) for a, b in p['tramos']) for p in gente)]
            for m in range(desde, int(hasta) + 1)]


def _marca(evento, campo):
    marca = (evento.vivo_curva or {}).get(campo)
    if not marca:
        return None
    return {'minuto': _minutos(evento, meet._fecha(marca.get('hora'))), 'n': marca.get('n')}


def _comparables(evento):
    """Las últimas clases con la curva de Meet guardada, la más nueva primero."""
    previas = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at < evento.inicio_at)
               .order_by(WorkshopEvent.inicio_at.desc()).limit(12))
    return [e for e in previas if _guardada(e) and e.vivo_curva.get('muestras')][:COMPARABLES]


def sala(evento, ahora=None, con=None):
    """Todo «En vivo» de la clase. Los momentos van en minutos desde el inicio (negativos: antes de empezar). `con`: el id de
    la clase con la que se compara; si no está entre las últimas, la anterior."""
    ahora = ahora or datetime.utcnow()
    evento = _la_que_se_mira(evento, ahora)
    if evento is None:
        return {'taller': None}
    crudos, en_meet = _gente(evento, ahora)
    abierta = bool(en_meet and en_meet.get('abierta'))
    veces, confirmadas, no_es = _anteriores(evento, list(crudos))
    gente = []
    for clave, p in crudos.items():
        gente.append({'clave': clave, 'nombre': p['nombre'] or 'Sin nombre', 'cuenta': clave.startswith('users/'),
                      'tramos': [[_minutos(evento, d), _minutos(evento, h)] for d, h in p['tramos'] if d],
                      'veces': veces.get(clave, 0) + 1, 'agenda': None, 'sugerida': None,
                      'descartadas': no_es.get(clave, set()),
                      'persona': {'uuid': confirmadas[clave]} if clave in confirmadas else None})
    gente = [p for p in gente if p['tramos']]
    agendas = _agendas(evento)
    _unir_agendas(gente, agendas)
    tomadas = {p['persona']['uuid'] for p in gente if p['persona']}
    for p in gente:
        if not p['persona']:
            uuid = _sugerida(p['nombre'], p['descartadas'] | tomadas, ahora)
            p['sugerida'] = {'uuid': uuid} if uuid else None
    _completar_personas(gente)
    for p in gente:
        del p['descartadas']
    salidas = [t[1] for p in gente for t in p['tramos'] if t[1] is not None]
    ahora_min = _minutos(evento, ahora) if abierta or ahora < evento.inicio_at else None
    hasta = ahora_min if ahora_min is not None else max(salidas, default=0)
    previas = _comparables(evento)
    comparables = [{'id': e.id, 'fecha': e.date.isoformat(), 'pico': e.vivo_curva.get('pico'), 'agendas': _cuantas_agendas(e)}
                   for e in previas]
    elegida = next((i for i, e in enumerate(previas) if e.id == con), 0)
    anterior = previas[elegida] if previas else None
    return {
        'taller': {'id': evento.id, 'fecha': evento.date.isoformat(), 'inicio_at': meet._iso(evento.inicio_at)},
        'abierta': abierta, 'exacta': en_meet is None, 'sin_meet': en_meet == {}, 'minuto': ahora_min, 'hasta': hasta,
        'curva': _curva_guardada(evento) if en_meet is None else _curva_de(gente, hasta),
        'pico': (evento.vivo_curva or {}).get('pico'), 'comparables': comparables,
        'anterior': anterior and {**comparables[elegida], 'curva': _curva_guardada(anterior),
                                  'pitch': _marca(anterior, 'pitch_inicio'), 'pitch_fin': _marca(anterior, 'pitch_fin')},
        'pitch': {'inicio': _marca(evento, 'pitch_inicio'), 'fin': _marca(evento, 'pitch_fin')},
        'gente': gente, 'agendas': agendas,
    }


def _completar_personas(gente):
    """El nombre de cada persona confirmada o sugerida, y un dato suyo para reconocerla."""
    refs = [r for p in gente for r in (p['persona'], p['sugerida']) if r]
    datos = {p.uuid: p for p in Person.query.filter(Person.uuid.in_({r['uuid'] for r in refs}))} if refs else {}
    for r in refs:
        p = datos.get(r['uuid'])
        r['nombre'] = p.full_name if p else r.get('nombre')
        r['dato'] = (f"@{p.instagram.lstrip('@')}" if p.instagram else p.email or p.phone) if p else None


# --- Lo que se anota ---

def marcar_pitch(evento, momento, ahora=None):
    """Marca que empezó o terminó el pitch, con la hora y cuántos hay en la sala. No commitea."""
    ahora = ahora or datetime.utcnow()
    if momento not in MOMENTOS:
        raise DatoInvalido('Ese momento no existe')
    if not evento.inicio_at or not evento.inicio_at <= ahora <= evento.inicio_at + meet.DESPUES or _guardada(evento):
        raise DatoInvalido('El pitch se marca durante la clase')
    curva = dict(evento.vivo_curva or {})
    if momento == 'fin' and not curva.get('pitch_inicio'):
        raise DatoInvalido('Primero marcá que empezó el pitch')
    vivo = meet.en_vivo(evento, ahora)
    muestras = curva.get('muestras') or []
    n = vivo['dentro'] if vivo else (muestras[-1][1] if muestras else 0)
    campo, conteo = MOMENTOS[momento]
    curva[campo] = {'n': n, 'hora': meet._iso(ahora), 'de': 'tablero'}
    if momento == 'inicio':
        curva['pitch_fin'] = None
    evento.vivo_curva = curva
    workshop_dari_service.anotar_conteo(evento, conteo, n, ahora)


def decir_quien_es(evento, clave, person_uuid=None, no_es=None, ahora=None):
    """Guarda quién es un asistente (o que no es la persona sugerida). Si la clase no se guardó todavía, crea su fila con
    lo que dice Meet ahora; al terminar se completan los tramos. No commitea."""
    clave = str(clave or '')[:190]
    a = WorkshopAsistente.query.filter_by(event_id=evento.id, clave=clave).first()
    if a is None:
        p = _gente(evento, ahora or datetime.utcnow())[0].get(clave)
        if not p:
            raise DatoInvalido('Esa persona no figura en la clase')
        corte = ahora or datetime.utcnow()
        meet.guardar_asistentes(evento, {clave: [(d, h or corte) for d, h in p['tramos']]}, {clave: p['nombre']})
        a = WorkshopAsistente.query.filter_by(event_id=evento.id, clave=clave).first()
    persona = person_service.por_uuid(person_uuid or no_es)
    if persona is None:
        raise DatoInvalido('Esa ficha no existe')
    if person_uuid:
        a.person_uuid = persona.uuid
        a.no_es = [u for u in a.no_es or [] if u != persona.uuid] or None
    else:
        a.no_es = sorted(set(a.no_es or []) | {persona.uuid})
        if a.person_uuid == persona.uuid:
            a.person_uuid = None
