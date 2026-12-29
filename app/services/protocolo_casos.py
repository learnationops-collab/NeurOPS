"""Los protocolos de recontacto (ADR-W669): Cash Protocol (agendas que no cerraron), Installments Protocol (cuotas
vencidas y señas) y Adelantos y upsells (los que están al día, ADR-W693). Un caso es una persona; su etapa NO se guarda: sale de leer en orden lo que el equipo fue
marcando (`lead_event_logs`, `origen='protocolo_<cual>'`, `origen_id=client_id`). Así no hay tabla nueva, las
tasas históricas (contacto, respuesta, agenda) se cuentan de los mismos renglones y cada paso se ve en el
historial de la ficha.

    bandeja ──contactado──▶ contactado ──respondio──▶ propuesta ──acepto──▶ grupo (Cash) / acepto (Installments)
    y desde cualquiera:  seguimiento (no contestó; marcarlo otra vez suma un intento) · apago (no funcionó) · reabrio

La etapa se elige a mano y cada una es un evento (ADR-W677). «contacto» y «rechazo» son de la primera versión: ya no
se marcan, pero se siguen leyendo (el segundo contacto es un seguimiento; el rechazo, un seguimiento a 30 días).

En Cash Protocol el proceso termina cuando la persona entra al grupo de WhatsApp (ADR-W673): no se agenda una
llamada. «acepto» ahí es «entró al grupo» y cierra el caso. En Installments es «aceptó pagar» y se le sigue.
"""
from datetime import date, datetime, timedelta

from app import db
from app.models import Appointment, FinancialSale, LeadEventLog, User

PROTOCOLOS = ('cash', 'cuotas', 'adelantos')
NOMBRES = {'cash': 'Cash Protocol', 'cuotas': 'Installments Protocol', 'adelantos': 'Adelantos y upsells'}
PREFIJO = 'protocolo_'
ACCIONES = ('contactado', 'contacto', 'seguimiento', 'respondio', 'rechazo', 'acepto', 'agendo', 'apago', 'reabrio')
ETAPAS = ('bandeja', 'contactado', 'propuesta', 'acepto', 'grupo', 'agendada', 'seguimiento', 'apagado', 'ganado')
CERRADAS = ('grupo', 'agendada', 'apagado', 'ganado')
EN_PROCESO = ('contactado', 'seguimiento', 'propuesta', 'acepto')

# Días hasta que vuelve a tocar: después de contactarlo, y después del seguimiento 1, 2, 3… Con `MAX_SEGUIMIENTOS`
# seguimientos sin respuesta la pantalla propone apagarlo.
DIAS_CONTACTADO = 2
CADENCIA = (2, 3, 5)
MAX_SEGUIMIENTOS = 4
DIAS_PROPUESTA = 2
DIAS_RECHAZO = 30
MOTIVOS_APAGADO = {
    'no_responde': 'No responde', 'no_interesa': 'No le interesa', 'sin_dinero': 'No puede pagar',
    'ya_resolvio': 'Ya lo resolvió', 'numero_malo': 'Número equivocado', 'otro': 'Otro',
}
TEXTO = {
    'contactado': 'Contactado', 'contacto': 'Contacto {n}', 'seguimiento': 'Seguimiento', 'respondio': 'Respondió', 'rechazo': 'Rechazó la propuesta',
    'acepto': 'Aceptó', 'agendo': 'Agendó una llamada', 'apago': 'Apagado', 'reabrio': 'Reabierto',
}
TANDA = 500

# «Calls» son las llamadas de los últimos 60 días, cada una de quien la tuvo; «Viejos», las de antes (Mario, 29/12/2026,
# ADR-W698).
DIAS_CALLS = 60
COLAS_DE_CALLS = ('calls', 'viejos')  # las secciones que salen de `cash` además de la lista completa (Clase Mario)
# Entre quiénes se reparten las viejas, y las recientes que no son de nadie del equipo (ADR-W700), mientras nadie lo cambie a
# mano (Mario, 27/12/2026, ADR-W675): Dari González y Andrés Aguilar, mitad y mitad. Son ids de `users`; quien se dé de
# baja deja de recibir.
REPARTO = {'cash': (1143, 1147)}
# Lo de la sección «Cash» (cuotas, señas, adelantos y upsells) no se reparte: Marlon Garcia y Andrés Aguilar siguen con
# lo que cerraron, y lo de cualquier otro closer (los que ya no están) es de Dari González (Mario, 29/12/2026, ADR-W697).
HEREDAN = ('cuotas', 'adelantos')
HEREDERO = 1143
# Los cierres de Mario Bühler también siguen siendo suyos; sus llamadas que no cerraron, en cambio, son todas de Dari, sin
# repartir y tengan el tiempo que tengan (Mario, 29/12/2026, ADR-W700).
MARIO = 3
CONSERVAN = (1135, 1147, MARIO)
# El funnel de Thalamus de Cash Protocol y su evento: el link que se manda para agendar. Lo que se agenda ahí es lo
# único que se cuenta como cash del protocolo. El link no dice qué es (app/agendas_v2/operacion.py, FUNNELS_RESERVADOS).
FUNNEL_CASH = 'aceleracion'
EVENTO_CASH = 'aceleracion-sesion'


def origen_de(protocolo):
    return PREFIJO + protocolo


def termina_en_grupo(protocolo):
    """Cash Protocol termina cuando la persona entra al grupo de WhatsApp."""
    return protocolo == 'cash'


def _tandas(ids):
    ids = list(ids)
    return [ids[i:i + TANDA] for i in range(0, len(ids), TANDA)]


def eventos_de(protocolo, client_ids=None):
    """{client_id: [evento]} en orden, cada uno `{id, tipo, t, por, payload}`. Sin `client_ids`, todos."""
    q = (db.session.query(LeadEventLog.id, LeadEventLog.origen_id, LeadEventLog.action_type, LeadEventLog.created_at,
                          LeadEventLog.user_id, LeadEventLog.payload)
         .filter(LeadEventLog.origen == origen_de(protocolo)))
    if client_ids is not None:
        q = q.filter(LeadEventLog.origen_id.in_(list(client_ids)))
    salida = {}
    for eid, cid, tipo, t, uid, payload in q.order_by(LeadEventLog.created_at, LeadEventLog.id):
        salida.setdefault(cid, []).append({
            'id': eid, 'tipo': (tipo or '')[len(PREFIJO):], 't': t, 'por': uid,
            'payload': payload if isinstance(payload, dict) else {}})
    return salida


def _mas(t, dias):
    return (t.date() + timedelta(days=dias)).isoformat()


def estado_de(eventos, hoy=None):
    """La etapa de un caso según sus eventos. `t_*` son la primera vez que pasó cada cosa (para las tasas)."""
    hoy = hoy or date.today()
    e = {'etapa': 'bandeja', 'intentos': 0, 'contactos': 0, 'proxima': None, 'motivo': None, 'agenda': None,
         'responsable_id': None, 't_contacto': None, 't_respuesta': None, 't_acepto': None, 't_agenda': None,
         't_apagado': None, 't_ultimo': None, 'nota': None}
    for ev in eventos:
        tipo, t = ev['tipo'], ev['t']
        if tipo not in ACCIONES:
            continue
        e['t_ultimo'], e['responsable_id'] = t, ev['por'] or e['responsable_id']
        e['nota'] = (ev.get('payload') or {}).get('nota') or e['nota']  # la última nota que dejaron al marcar
        if tipo == 'reabrio':
            e.update(etapa='bandeja', intentos=0, proxima=None, motivo=None, agenda=None)
        elif tipo in ('contactado', 'contacto', 'seguimiento'):
            e['contactos'] += 1
            e['t_contacto'] = e['t_contacto'] or t
            if tipo == 'contacto' and e['etapa'] in ('propuesta', 'acepto'):
                e['proxima'] = _mas(t, DIAS_PROPUESTA)
            elif tipo == 'contactado' or (tipo == 'contacto' and e['etapa'] not in ('contactado', 'seguimiento')):
                e.update(etapa='contactado', intentos=0, motivo=None, agenda=None, proxima=_mas(t, DIAS_CONTACTADO))
            else:
                n = e['intentos'] + 1 if e['etapa'] == 'seguimiento' else 1
                e.update(etapa='seguimiento', intentos=n, motivo=None, agenda=None,
                         proxima=_mas(t, CADENCIA[min(n, len(CADENCIA)) - 1]))
        elif tipo == 'respondio':
            e['t_contacto'], e['t_respuesta'] = e['t_contacto'] or t, e['t_respuesta'] or t
            e.update(etapa='propuesta', intentos=0, motivo=None, proxima=_mas(t, DIAS_PROPUESTA))
        elif tipo == 'rechazo':
            e['t_contacto'], e['t_respuesta'] = e['t_contacto'] or t, e['t_respuesta'] or t
            e.update(etapa='seguimiento', intentos=1, proxima=_mas(t, DIAS_RECHAZO))
        elif tipo == 'acepto':
            e['t_contacto'], e['t_respuesta'] = e['t_contacto'] or t, e['t_respuesta'] or t
            e['t_acepto'] = e['t_acepto'] or t
            e.update(etapa='acepto', intentos=0, proxima=t.date().isoformat())
        elif tipo == 'agendo':
            e['t_agenda'] = e['t_agenda'] or t
            e.update(etapa='agendada', proxima=None, agenda=ev['payload'] or None)
        elif tipo == 'apago':
            e.update(etapa='apagado', proxima=None, motivo=ev['payload'].get('motivo'), t_apagado=t)
    return e


def cerrar_estado(e, cash=0.0, gano=False, agenda_futura=None, hoy=None, ahora=None, grupo=False):
    """Lo que no sale de los eventos: si pagó (`gano`), si la llamada que se le agendó ya pasó sin pago
    (vuelve a la bandeja) y si hoy le toca a alguien hacer algo (`toca`). `grupo`: el protocolo termina al
    entrar al grupo de WhatsApp (Cash), así que quien aceptó ya está cerrado."""
    hoy, ahora = hoy or date.today(), ahora or datetime.utcnow()
    e['cash'] = round(cash or 0.0, 2)
    if gano:
        e.update(etapa='ganado', proxima=None)
    elif grupo and e['etapa'] == 'acepto':
        e.update(etapa='grupo', proxima=None)
    elif agenda_futura:
        e.update(etapa='agendada', proxima=None, agenda=agenda_futura)
    elif e['etapa'] == 'agendada':
        fecha = (e['agenda'] or {}).get('fecha')
        if not fecha or fecha[:19] < ahora.isoformat()[:19]:
            e.update(etapa='bandeja', intentos=0, proxima=None, vuelta=True)
    e['toca'] = e['etapa'] not in CERRADAS and (e['etapa'] in ('bandeja', 'acepto')
                                                 or bool(e['proxima'] and e['proxima'] <= hoy.isoformat()))
    e['apagar'] = e['etapa'] == 'seguimiento' and e['intentos'] >= MAX_SEGUIMIENTOS
    for k in ('t_contacto', 't_respuesta', 't_acepto', 't_agenda', 't_apagado', 't_ultimo'):
        e[k] = e[k].isoformat() + 'Z' if e[k] else None
    return e


def cash_desde(marcas):
    """{client_id: cash neto} de los cobros de cada persona desde su primer contacto del protocolo.
    `marcas`: {client_id: (person_uuid, primer contacto)}. Es lo que el protocolo generó: lo que ya había
    pagado antes no cuenta."""
    from app.services.comercial_vocabulario import venta_completada
    from app.services.commission_service import cash_neto

    por_persona = {u: cid for cid, (u, _) in marcas.items() if u}
    salida = {}
    vistos = set()

    def sumar(filas):
        for v in filas:
            cid = v.client_id if v.client_id in marcas else por_persona.get(v.person_uuid)
            if cid is None or v.id in vistos:
                continue
            vistos.add(v.id)
            desde = marcas[cid][1]
            cuando = v.date or v.created_at
            if cuando and desde and cuando.date() >= desde.date() and venta_completada(v):
                salida[cid] = salida.get(cid, 0.0) + cash_neto(v)

    for tanda in _tandas(marcas):
        sumar(FinancialSale.query.filter(FinancialSale.client_id.in_(tanda)))
    for tanda in _tandas(por_persona):
        sumar(FinancialSale.query.filter(FinancialSale.person_uuid.in_(tanda)))
    return salida


def agendas_del_link():
    """Lo que se agendó con el link de Cash Protocol: [{client_id, t, fecha, asistio, cancelada, cash}], la más vieja
    primero. El cash (neto) es lo que pagó esa persona desde que agendó y va en su primera agenda."""
    from app.services.closer_agendas_service import derivar_estado

    citas = (Appointment.query.filter(Appointment.agenda_payload.isnot(None),
                                      Appointment.agenda_payload['funnel_id'].as_string() == FUNNEL_CASH)
             .order_by(Appointment.created_at, Appointment.id).all())
    primeras = {}
    for a in citas:
        primeras.setdefault(a.client_id, a)
    cash = cash_desde({cid: (a.client.person_uuid if a.client else None, a.created_at) for cid, a in primeras.items() if cid})
    ahora, salida = datetime.utcnow(), []
    for a in citas:
        estado = derivar_estado(a, ahora)
        salida.append({'client_id': a.client_id, 't': a.created_at.isoformat() + 'Z' if a.created_at else None,
                       'fecha': a.start_time.isoformat() + 'Z' if a.start_time else None,
                       'asistio': estado in ('show_up', 'segunda_llamada'), 'cancelada': estado in ('cancelada', 'reagendada'),
                       'cash': round(cash.get(a.client_id, 0.0), 2) if primeras.get(a.client_id) is a else 0.0})
    return salida


def link_de_agenda():
    """La ruta del link para agendar (el evento de Thalamus publicado), o None si no existe o está pausado."""
    from app.agendas_v2 import servicio

    d = servicio.colecciones()
    f = next((x for x in d['funnels'] if x['id'] == FUNNEL_CASH), None)
    e = next((x for x in d['eventos'] if x['id'] == EVENTO_CASH), None)
    if not f or not e or not f.get('activo') or not e.get('activo') or not servicio.version_publicada(e):
        return None
    return '/agendas-v2/agenda/%s/%s' % (f['slug'], e['slug'])


def origen_asignacion(protocolo):
    """Las asignaciones van con su propio origen: no son un paso del protocolo (no mueven la etapa, no cuentan en
    las tasas ni meten a nadie en el proceso)."""
    return origen_de(protocolo) + '_asig'


def asignaciones(protocolo):
    """{client_id: user_id o None} de lo que se asignó a mano: vale lo último. None = la soltaron."""
    q = (db.session.query(LeadEventLog.origen_id, LeadEventLog.payload)
         .filter(LeadEventLog.origen == origen_asignacion(protocolo))
         .order_by(LeadEventLog.created_at, LeadEventLog.id))
    return {cid: (payload or {}).get('asignado_id') for cid, payload in q}


def es_vieja(fecha, estado, ahora=None):
    """¿Hace más de `DIAS_CALLS` días de su última llamada? None si no tiene. A quien se está trabajando se le cuenta hasta el
    día que se lo contactó: no cambia de lista ni de dueño a mitad del proceso. `estado`: el de `cerrar_estado`."""
    if not fecha:
        return None
    hasta = estado['t_contacto'] if estado['etapa'] in EN_PROCESO else None
    hasta = datetime.fromisoformat(hasta.rstrip('Z')) if hasta else ahora or datetime.utcnow()
    return hasta - datetime.fromisoformat(fecha.rstrip('Z')) > timedelta(days=DIAS_CALLS)


def esperar_hasta(e, dia, hoy=None):
    """En la ficha quedaron en hablar ese día (`dia`, ISO): hasta entonces no toca."""
    if e['etapa'] not in CERRADAS and dia > (e['proxima'] or ''):
        e.update(proxima=dia, toca=dia <= (hoy or date.today()).isoformat())


def reparto(protocolo):
    """Las personas activas entre las que se reparte la lista."""
    ids = (HEREDERO, *CONSERVAN) if protocolo in HEREDAN else REPARTO.get(protocolo, ())
    activas = {u.id: u for u in User.query.filter(User.id.in_(ids)) if u.is_active} if ids else {}
    return [activas[i] for i in ids if i in activas]


def asignado_a(protocolo, client_id, a_mano, entre, closer_id=None, vieja=None, equipo=()):
    """De quién es: lo que se eligió a mano o, si nadie tocó nada, el de siempre. En cuotas y adelantos, su closer si
    conserva lo suyo y si no quien hereda. Las llamadas de Mario, de quien hereda. Una de los últimos `DIAS_CALLS` días
    (`vieja` = False) es de quien la tuvo si es del equipo (`equipo`: los ids de closers y triage de hoy). Las viejas, y
    las recientes de cualquier otro, el reparto por partes iguales, que sale del id: no cambia de un día para el otro, ni
    al entrar gente nueva, ni cuando la llamada pasa a ser vieja."""
    if client_id in a_mano:
        return a_mano[client_id]
    activos = {u.id for u in entre}
    if protocolo in HEREDAN:
        dueno = closer_id if closer_id in CONSERVAN else HEREDERO
        return next((i for i in (dueno, HEREDERO) if i in activos), None)
    if closer_id == MARIO and HEREDERO in activos:
        return HEREDERO
    if vieja is False and closer_id in equipo:
        return closer_id
    return entre[client_id % len(entre)].id if entre else None


def asignar(protocolo, cliente, persona, usuario, appointment_id=None):
    """Pasa a alguien a la lista de `persona` (None = queda sin asignar). Sin commit."""
    texto = NOMBRES[protocolo] + ' · ' + ('Asignado a ' + persona.username if persona else 'Sin asignar')
    db.session.add(LeadEventLog(person_uuid=cliente.person_uuid, action_type=PREFIJO + 'asigno', description=texto,
                                user_id=usuario.id, origen=origen_asignacion(protocolo), origen_id=cliente.id,
                                payload={'asignado_id': persona.id if persona else None}, appointment_id=appointment_id))


def registrar(protocolo, cliente, accion, usuario, appointment_id=None, nota=None, payload=None, n=None):
    """Un paso del protocolo (sin commit). El texto es lo que lee el historial de la ficha."""
    texto = NOMBRES[protocolo] + ' · ' + (
        'Entró al grupo de WhatsApp' if accion == 'acepto' and termina_en_grupo(protocolo) else TEXTO[accion].format(n=n or 1))
    datos = dict(payload or {})
    if accion == 'apago' and datos.get('motivo'):
        texto += ': ' + MOTIVOS_APAGADO.get(datos['motivo'], datos['motivo'])
    if nota:
        texto += ' · ' + nota
        datos['nota'] = nota
    entrada = LeadEventLog(person_uuid=cliente.person_uuid, action_type=PREFIJO + accion, description=texto,
                           user_id=usuario.id, origen=origen_de(protocolo), origen_id=cliente.id,
                           payload=datos or None, appointment_id=appointment_id)
    db.session.add(entrada)
    return entrada


def deshacer(protocolo, evento_id, usuario, minutos=15):
    """Borra el último paso que marcó esta persona, si fue hace poco: el «Deshacer» del aviso. Devuelve el
    `client_id` del caso, o None si ya no se puede."""
    ev = db.session.get(LeadEventLog, evento_id)
    if not ev or ev.origen != origen_de(protocolo) or ev.user_id != usuario.id:
        return None
    if ev.created_at and ev.created_at < datetime.utcnow() - timedelta(minutes=minutos):
        return None
    ultimo = (db.session.query(LeadEventLog.id).filter(LeadEventLog.origen == ev.origen,
                                                       LeadEventLog.origen_id == ev.origen_id)
              .order_by(LeadEventLog.created_at.desc(), LeadEventLog.id.desc()).first())
    if not ultimo or ultimo[0] != ev.id:
        return None
    cid = ev.origen_id
    db.session.delete(ev)
    return cid


def historial(protocolo, client_id):
    """Los pasos de un caso con quién los hizo, el más nuevo primero: el panel de la persona."""
    filas = (LeadEventLog.query.filter(LeadEventLog.origen == origen_de(protocolo), LeadEventLog.origen_id == client_id)
             .order_by(LeadEventLog.created_at.desc(), LeadEventLog.id.desc()).all())
    return [{'id': e.id, 'tipo': (e.action_type or '')[len(PREFIJO):], 't': e.created_at.isoformat() + 'Z',
             'por': e.user.username if e.user else 'Sistema',
             'nota': (e.payload or {}).get('nota') if isinstance(e.payload, dict) else None,
             'motivo': MOTIVOS_APAGADO.get((e.payload or {}).get('motivo')) if isinstance(e.payload, dict) else None}
            for e in filas]
