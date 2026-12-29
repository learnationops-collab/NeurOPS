"""Lo que la dirección comercial ve de Sales Maximization (ADR-W694): cuántas horas libres tuvo cada persona, cuánto
tiempo les dedicó y qué hizo, en el día de esa persona. Lo que hizo sale de donde ya se guarda, sin contar nada dos veces:

  · Cash, Calls, Viejos y Clase Mario: cada paso marcado (`lead_event_logs`, `origen='protocolo_…'`), en la sección donde se
    marcó (`payload.cola`; sin eso, Clase Mario, que es la lista completa).
  · Los contactos reportados en la ficha (`last_contact_at` de cada agenda, el mismo del Objetivo del día): en Calls o
    Viejos, según cuánto hacía de la llamada; un cobro, en Cash.
"""
from datetime import datetime, timedelta

from app.models import Appointment, Client, LeadEventLog, User
from app.services import protocolo_casos as pc
from app.services import sales_max_service as sm
from app.services.user_time_service import hoy_del_usuario, limites_rango_utc

PASO = {'contactado': 'Contactado', 'contacto': 'Contactado', 'seguimiento': 'Seguimiento', 'respondio': 'Respondió',
        'rechazo': 'Respondió', 'acepto': 'Aceptó', 'agendo': 'Agendó', 'apago': 'Apagado'}
CONTACTO = {'no_resp': 'No respondió', 'contesto': 'Contestó', 'agendo': 'Agendó', 'cerro': 'Cerró la venta',
            'pago': 'Pagó', 'no_paga': 'No va a pagar'}
DE_COBRO = ('pago', 'no_paga')
RESPONDIO = {'Respondió', 'Aceptó', 'Agendó', 'Contestó', 'Cerró la venta', 'Pagó', 'No va a pagar'}
CERRO = {'Aceptó', 'Agendó', 'Cerró la venta', 'Pagó'}
NO_CUENTA = {'Apagado'}  # sacar a alguien de la lista no es contactarlo
ROLES = ('closer', 'triage')
MAX_HECHOS = 200


def hechos(ids, desde, hasta):
    """{user_id: [{t, cola, quien, client_id, que}]} de lo que hizo cada uno, lo más nuevo primero."""
    ids = list(ids)
    salida = {i: [] for i in ids}
    if not ids:
        return salida
    # Los adelantos y upsells se trabajan en «Cash», con las cuotas.
    colas = {pc.origen_de(p): 'cuotas' if p == 'adelantos' else p for p in pc.PROTOCOLOS}
    for e in LeadEventLog.query.filter(LeadEventLog.origen.in_(list(colas)), LeadEventLog.user_id.in_(ids),
                                       LeadEventLog.created_at >= desde, LeadEventLog.created_at <= hasta):
        que = PASO.get((e.action_type or '')[len(pc.PREFIJO):])
        if que:
            marcada = (e.payload or {}).get('cola') if isinstance(e.payload, dict) else None
            salida[e.user_id].append({'t': e.created_at, 'cola': marcada or colas[e.origen], 'client_id': e.origen_id,
                                      'quien': 'c%s' % e.origen_id, 'que': que, 'agenda': e.appointment_id})
    for a in Appointment.query.filter(Appointment.closer_id.in_(ids), Appointment.last_contact_at >= desde,
                                      Appointment.last_contact_at <= hasta, Appointment.last_contact_outcome.isnot(None)):
        vieja = a.start_time and a.last_contact_at - a.start_time > timedelta(days=pc.DIAS_CALLS)
        cola = 'cuotas' if a.last_contact_outcome in DE_COBRO else 'viejos' if vieja else 'calls'
        salida[a.closer_id].append({'t': a.last_contact_at, 'cola': cola, 'client_id': a.client_id,
                                    'quien': 'c%s' % a.client_id if a.client_id else 'a%s' % a.id,
                                    'que': CONTACTO.get(a.last_contact_outcome, 'Contactado'), 'agenda': a.id})
    for lista in salida.values():
        lista.sort(key=lambda h: h['t'], reverse=True)
    return salida


def _cuenta(lista):
    """Personas contactadas, que respondieron y que cerraron o agendaron (cada una se cuenta una vez)."""
    def distintas(filtro):
        return len({h['quien'] for h in lista if filtro(h['que'])})
    return {'contactos': distintas(lambda q: q not in NO_CUENTA), 'respuestas': distintas(lambda q: q in RESPONDIO),
            'cierres': distintas(lambda q: q in CERRO)}


def quienes():
    """Closers y triage activos que la dirección ve."""
    return [u for u in User.query.filter(User.is_active.is_(True)).order_by(User.username).all()
            if set(ROLES) & set(u.roles) and u.es_visible_a_direccion]


def equipo(usuario, desde_dia, hasta_dia):
    """Una fila por persona del período, con el tiempo de cada cola y lo que tiene pendiente."""
    from app.agendas_v2 import servicio
    from app.services import sales_max_bloques

    gente = quienes()
    if not gente:
        return []
    ids = [u.id for u in gente]
    # Cada quien en su día: lo que hizo a las 23 en Caracas es de hoy aunque en San Pablo ya sea mañana.
    rangos = {u.id: limites_rango_utc(u, desde_dia, hasta_dia) for u in gente}
    desde, hasta = min(r[0] for r in rangos.values()), max(r[1] for r in rangos.values())

    def suyo(uid, t):
        return rangos[uid][0] <= t <= rangos[uid][1]

    # Las horas libres cuentan hasta ahora: lo que todavía no pasó no es tiempo sin usar.
    ahora = servicio.dt_a_ms(datetime.utcnow())
    personas = sales_max_bloques.personas_por_usuario()
    todos_libres = sales_max_bloques.bloques(ids, servicio.dt_a_ms(desde), servicio.dt_a_ms(hasta), personas)

    def libre_ms(uid):
        a, b = servicio.dt_a_ms(rangos[uid][0]), min(ahora, servicio.dt_a_ms(rangos[uid][1]))
        return sum(max(0, min(y, b) - max(x, a)) for x, y in todos_libres.get(uid, []))

    hizo = {uid: [h for h in lista if suyo(uid, h['t'])] for uid, lista in hechos(ids, desde, hasta).items()}
    tramos, tareas = {}, {}
    for t in sm.tramos_de(ids, desde, hasta):
        if suyo(t['persona_id'], sm.cuando(t['inicio'][:-1])):
            tramos.setdefault(t['persona_id'], []).append(t)
    for t in sm.tareas_de(ids, desde, hasta, max(hasta_dia, hoy_del_usuario(usuario))):
        if not t.done_at or suyo(t.assigned_to, t.done_at):
            tareas.setdefault(t.assigned_to, []).append(t)
    filas = []
    for u in gente:
        foco = sm.resumen_de_foco(tramos.get(u.id, []))
        suyas = tareas.get(u.id, [])
        filas.append({
            'id': u.id, 'nombre': u.username, 'rol': 'closer' if 'closer' in u.roles else 'triage',
            'con_horario': u.id in personas, 'libre_s': libre_ms(u.id) // 1000,
            'dedicado_s': foco['segundos'], 'por_foco': foco['por_foco'], 'ahora': foco['abierto'],
            'tareas_hechas': sum(1 for t in suyas if t.done_at), 'tareas_pendientes': sum(1 for t in suyas if not t.done_at),
            **_cuenta(hizo.get(u.id, [])),
        })
    return filas


def detalle(usuario, persona, desde_dia, hasta_dia):
    """Lo de una persona: sus tramos, lo que hizo con cada lead y sus tareas."""
    desde, hasta = limites_rango_utc(persona, desde_dia, hasta_dia)
    lista = hechos([persona.id], desde, hasta)[persona.id][:MAX_HECHOS]
    cids = {h['client_id'] for h in lista if h['client_id']}
    nombres = {c.id: c.full_name or c.email or 'Sin nombre' for c in Client.query.filter(Client.id.in_(cids))} if cids else {}
    tareas = sm.tareas_de([persona.id], desde, hasta, max(hasta_dia, hoy_del_usuario(usuario)))
    autores = sm.nombres_de(t.created_by for t in tareas)
    return {
        'foco': sm.resumen_de_foco(sm.tramos_de([persona.id], desde, hasta)),
        'hechos': [{'t': h['t'].isoformat() + 'Z', 'cola': h['cola'], 'que': h['que'], 'agenda': h['agenda'],
                    'nombre': nombres.get(h['client_id'], 'Sin nombre')} for h in lista],
        'tareas': [sm.tarea_a_dict(t, autores) for t in tareas],
    }
