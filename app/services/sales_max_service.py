"""Sales Maximization (ADR-W694): lo que cada persona hace en sus huecos. Un checklist por día (1. Cash collected,
2. las tareas, 3. el reporte) y el Flowmodoro, que mide cuánto tiempo le dedicó a cada cola.

No hay tablas nuevas. Todo va en las genéricas de Work, con su propio `target_type`:
  · tareas: `tasks` (`sales_max`, el id de la persona; `due_at` es el día). Lo que no se hizo pasa al día siguiente.
  · los dos pasos fijos que se tildan a mano: `tasks` (`sales_max_check`, «persona:día»).
  · tiempo: `notes` (`sales_max`, `kind='foco'`), una por tramo. El navegador avisa cada minuto que sigue ahí
    (`latido`): si se cierra la compu, el tramo termina en el último aviso y no sigue sumando.
"""
from datetime import date, datetime, time, timedelta

import pytz

from app import db
from app.models import Appointment, Note, Task, User
from app.services import avisos_service
from app.services.closer_followup_service import META_DIARIA
from app.services.user_time_service import hoy_del_usuario, limites_dia_utc, zona_del_usuario

TIPO = 'sales_max'
TIPO_CHECK = 'sales_max_check'
FOCO = 'foco'
COLAS = {'cuotas': 'Cash', 'calls': 'Calls', 'viejos': 'Viejos', 'cash': 'Clase Mario', 'tareas': 'Tareas',
         'reporte': 'Reporte'}
DE_PERSONAS = ('cuotas', 'calls', 'viejos', 'cash')  # las que se trabajan de a una persona
CHECKS = ('cash', 'reporte')
VIVO_S = 180            # sin aviso del navegador en este tiempo, el tramo terminó en el último
MAX_TRAMO_S = 4 * 3600  # nadie trabaja más de esto sin una pausa: es una pestaña olvidada
MIN_TRAMO_S = 15        # pasar de una sección a otra no deja tramos de segundos
TITULO_MAX = 200


class ErrorDeTarea(ValueError):
    pass


def _iso(t):
    return t.isoformat() + 'Z' if t else None


# --- Tareas ---------------------------------------------------------------------------------------------


def _due(dia):
    return datetime.combine(dia, time(12))


def tarea_a_dict(t, nombres=None):
    return {'id': t.id, 'titulo': t.title, 'fecha': t.due_at.date().isoformat() if t.due_at else None,
            'hecha': t.done_at is not None, 'hecha_en': _iso(t.done_at), 'persona_id': t.assigned_to,
            'por_id': t.created_by, 'por': (nombres or {}).get(t.created_by),
            'propia': t.created_by == t.assigned_to}


def nombres_de(ids):
    ids = {i for i in ids if i}
    return dict(db.session.query(User.id, User.username).filter(User.id.in_(ids))) if ids else {}


def tareas_de(ids, desde_utc, hasta_utc, hasta_dia):
    """Las tareas de esas personas: las abiertas hasta `hasta_dia` (también las que quedaron de antes) y las que se
    hicieron entre desde y hasta."""
    return (Task.query.filter(Task.target_type == TIPO, Task.assigned_to.in_(list(ids)),
                              db.or_(db.and_(Task.done_at.is_(None), Task.due_at <= _due(hasta_dia)),
                                     db.and_(Task.done_at >= desde_utc, Task.done_at <= hasta_utc)))
            .order_by(Task.done_at.isnot(None), Task.due_at, Task.id).all())


def crear_tareas(titulo, personas, usuario, dia):
    """Una tarea por persona (sin commit). A quien se la suma otro le llega un aviso."""
    titulo = ' '.join((titulo or '').split())
    if not titulo:
        raise ErrorDeTarea('Escribí la tarea.')
    if len(titulo) > TITULO_MAX:
        raise ErrorDeTarea(f'La tarea va hasta {TITULO_MAX} caracteres.')
    nuevas = []
    for p in personas:
        t = Task(target_type=TIPO, target_id=str(p.id), title=titulo, due_at=_due(dia), assigned_to=p.id,
                 created_by=usuario.id)
        db.session.add(t)
        nuevas.append(t)
        if p.id != usuario.id:
            avisos_service.avisar('tarea_sales_max', 'user', p.id, f'{usuario.username} te sumó una tarea', titulo,
                                  origen=TIPO)
    db.session.flush()
    return nuevas


def checks_de(user_id, dia):
    filas = Task.query.filter_by(target_type=TIPO_CHECK, target_id=f'{user_id}:{dia.isoformat()}').all()
    return {c: any(t.title == c for t in filas) for c in CHECKS}


def tildar(user_id, dia, clave, hecho):
    """Tilda o destilda un paso fijo del día (sin commit)."""
    cual = {'target_type': TIPO_CHECK, 'target_id': f'{user_id}:{dia.isoformat()}', 'title': clave}
    ya = Task.query.filter_by(**cual).all()
    if hecho and not ya:
        db.session.add(Task(**cual, assigned_to=user_id, created_by=user_id, done_by=user_id, done_at=datetime.utcnow()))
    elif not hecho:
        for t in ya:
            db.session.delete(t)


# --- Flowmodoro -----------------------------------------------------------------------------------------


def cuando(texto):
    return datetime.fromisoformat(texto) if texto else None


def leer_tramo(n, ahora=None):
    """{foco, inicio, fin, segundos, abierto} de un tramo. Uno sin aviso reciente se lee terminado en el último."""
    ahora = ahora or datetime.utcnow()
    p = n.payload or {}
    fin, latido = cuando(p.get('fin')), cuando(p.get('latido')) or n.created_at
    abierto = fin is None and (ahora - latido).total_seconds() <= VIVO_S
    hasta = fin or (ahora if abierto else latido)
    segundos = max(0, min(MAX_TRAMO_S, int((hasta - n.created_at).total_seconds())))
    abierto = abierto and segundos < MAX_TRAMO_S
    return {'id': n.id, 'persona_id': int(n.target_id), 'foco': p.get('foco'), 'inicio': _iso(n.created_at),
            'fin': None if abierto else _iso(n.created_at + timedelta(seconds=segundos)), 'segundos': segundos,
            'abierto': abierto}


def tramos_de(ids, desde_utc, hasta_utc):
    """Los tramos de esas personas que empezaron entre desde y hasta, en orden."""
    ahora = datetime.utcnow()
    filas = (Note.query.filter(Note.target_type == TIPO, Note.kind == FOCO, Note.target_id.in_([str(i) for i in ids]),
                               Note.created_at >= desde_utc, Note.created_at <= hasta_utc)
             .order_by(Note.created_at, Note.id).all())
    return [leer_tramo(n, ahora) for n in filas]


def _ultimo(user_id):
    return (Note.query.filter_by(target_type=TIPO, target_id=str(user_id), kind=FOCO)
            .order_by(Note.created_at.desc(), Note.id.desc()).first())


def _abierto(user_id):
    n = _ultimo(user_id)
    return n if n and leer_tramo(n)['abierto'] else None


def _cerrar(n, hasta):
    hasta = max(n.created_at, min(hasta, n.created_at + timedelta(seconds=MAX_TRAMO_S)))
    if (hasta - n.created_at).total_seconds() < MIN_TRAMO_S:
        db.session.delete(n)
    else:
        n.payload = {**(n.payload or {}), 'fin': hasta.isoformat()}


def empezar(usuario, foco):
    """Arranca a contar en esa cola. Si ya contaba en otra, ese tramo se cierra ahí mismo (sin commit)."""
    ahora = datetime.utcnow()
    n = _abierto(usuario.id)
    if n and (n.payload or {}).get('foco') == foco:
        n.payload = {**n.payload, 'latido': ahora.isoformat()}
        return
    if n:
        _cerrar(n, ahora)
    db.session.add(Note(target_type=TIPO, target_id=str(usuario.id), kind=FOCO, body=COLAS[foco], created_by=usuario.id,
                        created_at=ahora, payload={'foco': foco, 'latido': ahora.isoformat(), 'fin': None}))
    db.session.flush()


def latir(usuario):
    """El navegador sigue ahí. Devuelve si el tramo sigue abierto."""
    n = _abierto(usuario.id)
    if n:
        n.payload = {**n.payload, 'latido': datetime.utcnow().isoformat()}
    return n is not None


def parar(usuario, hace_s=0):
    """Termina el tramo. `hace_s`: la persona dejó de estar hace tantos segundos (no se le suma lo que no trabajó)."""
    n = _abierto(usuario.id)
    if n:
        _cerrar(n, datetime.utcnow() - timedelta(seconds=max(0, hace_s)))


def resumen_de_foco(tramos):
    """{abierto, segundos, por_foco, tramos} de los tramos de una persona."""
    por_foco = {}
    for t in tramos:
        por_foco[t['foco']] = por_foco.get(t['foco'], 0) + t['segundos']
    return {'abierto': next((t for t in reversed(tramos) if t['abierto']), None), 'segundos': sum(por_foco.values()),
            'por_foco': por_foco, 'tramos': tramos}


# --- El día -----------------------------------------------------------------------------------------------


def sin_reportar(usuario, hoy):
    """Sus llamadas hasta hoy que todavía no reportó: la misma cuenta que «Reportes» en el mazo (`/closer/deck/counts`)."""
    _, hasta = limites_dia_utc(usuario, hoy)
    return Appointment.query.filter(
        Appointment.closer_id == usuario.id, Appointment.start_time <= hasta, Appointment.closer_processed.is_(False),
        db.or_(Appointment.closer_result.is_(None), Appointment.closer_result.in_(['', 'Pendiente', '2da call'])),
        db.or_(Appointment.result.is_(None),
               Appointment.result.notin_(['Cancelado', 'Cancelada', 'Reagendado', 'Reagendada']))).count()


def dia_de(usuario, dia=None):
    """Todo lo que muestra el checklist de ese día (hoy si no viene). De un día que viene, lo que tiene planeado; de uno
    que pasó, lo que hizo: lo que quedó sin hacer ya se ve hoy."""
    from app.agendas_v2 import servicio
    from app.services import sales_max_bloques, sales_max_equipo

    hoy = hoy_del_usuario(usuario)
    dia = dia or hoy
    desde, hasta = limites_dia_utc(usuario, dia)
    huecos = sales_max_bloques.bloques([usuario.id], servicio.dt_a_ms(desde), servicio.dt_a_ms(hasta))
    tareas = tareas_de([usuario.id], desde, hasta, dia)
    if dia > hoy:
        tareas = [t for t in tareas if t.due_at.date() == dia]
    elif dia < hoy:
        tareas = [t for t in tareas if t.done_at]
    nombres = nombres_de(t.created_by for t in tareas)
    hechos = sales_max_equipo.hechos([usuario.id], desde, hasta).get(usuario.id, [])
    return {
        'hoy': hoy.isoformat(), 'dia': dia.isoformat(), 'bloques': huecos.get(usuario.id, []),
        'checks': checks_de(usuario.id, dia),
        'tareas': [tarea_a_dict(t, nombres) for t in tareas],
        'foco': resumen_de_foco(tramos_de([usuario.id], desde, hasta)),
        'hechos': {c: len({h['quien'] for h in hechos if h['cola'] == c}) for c in DE_PERSONAS},
        'sin_reportar': sin_reportar(usuario, hoy), 'meta': META_DIARIA,
    }


def del_calendario(usuario, ids, desde_dia, hasta_dia):
    """Los huecos de esas personas para el calendario, con las tareas y el tiempo de cada día (del día de quien mira)."""
    from app.agendas_v2 import servicio
    from app.services import sales_max_bloques

    desde, _ = limites_dia_utc(usuario, desde_dia)
    _, hasta = limites_dia_utc(usuario, hasta_dia)
    hoy, zona = hoy_del_usuario(usuario), zona_del_usuario(usuario)

    def dia_de(t):
        return pytz.UTC.localize(t).astimezone(zona).date().isoformat()

    dias = {}  # «persona:día» → lo pendiente, lo hecho y el tiempo

    def del_dia(uid, dia):
        return dias.setdefault(f'{uid}:{dia}', {'pendientes': 0, 'hechas': 0, 'segundos': 0})

    for t in tareas_de(ids, desde, hasta, hasta_dia):
        if t.done_at:
            del_dia(t.assigned_to, dia_de(t.done_at))['hechas'] += 1
        else:  # lo que quedó de antes se ve hoy
            del_dia(t.assigned_to, max(t.due_at.date(), hoy).isoformat())['pendientes'] += 1
    for t in tramos_de(ids, desde, hasta):
        del_dia(t['persona_id'], dia_de(cuando(t['inicio'][:-1])))['segundos'] += t['segundos']
    huecos = sales_max_bloques.bloques(ids, servicio.dt_a_ms(desde), servicio.dt_a_ms(hasta))
    return {'bloques': [{'persona_id': uid, 'inicio': a, 'fin': b} for uid, lista in huecos.items() for a, b in lista],
            'dias': dias}


def dia_valido(texto, usuario):
    """El día de una tarea nueva: hoy si no viene, nunca uno que ya pasó."""
    hoy = hoy_del_usuario(usuario)
    if not texto:
        return hoy
    try:
        return max(hoy, date.fromisoformat(str(texto)[:10]))
    except ValueError:
        raise ErrorDeTarea('Elegí un día válido.') from None
