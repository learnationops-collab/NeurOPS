"""De dónde salen los casos de cada protocolo (ADR-W669). Las dos fuentes reusan lo que ya define el resto de
Work, para que la bandeja no pueda decir otra cosa que el tablero:

  · `cash`: las agendas que ya pasaron y no terminaron en venta (las filas de `ComercialService.agendas`), una
    por persona: la última. Quien ya pagó algo alguna vez no es un «no cerrado».
  · `cuotas`: los clientes con cuotas vencidas en los últimos `MESES_CUOTAS` meses (`cuotas_por_cobrar`) y los que
    solo dejaron una seña. `lista` dice en cuál de las dos va cada uno (ADR-W693).
  · `adelantos`: los que están al día y podrían adelantar las cuotas que les quedan, y los que ya pagaron todo y
    podrían pasar al programa que sigue (`para`: `adelanto` o `upsell`).

Cada fuente devuelve `{client_id: fila}` con lo propio; `casos()` le suma la etapa del protocolo.

Armar una fuente es lo caro (todas las agendas del período con sus cruces). Como la lista la abre todo el equipo
a la vez, la fuente se recuerda `RECUERDO` segundos en memoria (ADR-W673): la etapa de cada persona se sigue
leyendo de los eventos en cada pedido, así que lo que alguien marca se ve al instante.
"""
import threading
import time
from datetime import date, datetime, timedelta

from flask import current_app

from app import db
from app.models import Appointment, Client, User
from app.services import formulario_respuestas as fr
from app.services import protocolo_casos as pc
from app.services.protocolo_planes import Ventas

MESES_CUOTAS = 4
DIAS_PLAN = 800  # hasta cuándo se leen las cuotas que todavía no vencieron
PERIODOS_CASH = (3, 6, 12, 0)  # meses hacia atrás; 0 = desde siempre
DESDE_SIEMPRE = date(2020, 1, 1)

# Las respuestas del formulario de agenda, en corto. `nivel` ordena la inversión de menos a más.
INVERSION = {
    'oglxqqlugub': ('No puede invertir', 0), 'o8slpjgvje7': ('Con ayuda', 1), 'og-menos-200': ('Menos de $200', 2),
    'oglxqq0u44o': ('$200 a $500', 3), 'ogmdr0s275v': ('$500 o más', 4), 'oa9pmy94tfg': ('$500 o más', 4),
}
ETAPA = {
    'og8xclet205': 'Estudiante', 'og-internado': 'Internado', 'og8xclf4go4': 'Servicio rural',
    'og94zlvu9m2': 'Médico general', 'og9azfspw7e': 'Residente', 'og9ed3qtpzx': 'Especialista',
}
EXAMEN = {
    'og77bdut6ym': 'Colombia', 'og7cr7tiwh9': 'MIR', 'og6raas2nv9': 'Perú', 'og7imnc8sh8': 'ENARM',
    'og6raaoi8vy': 'USMLE', 'og7p4glxgce': 'No busca examen', 'og7nm9cskac': 'Otro',
}
# «¿Necesitás apoyo de alguien para decidir?» → «No, depende 100% de mí».
DECIDE_SOLO = 'ognajtws1ke'

RECUERDO = 120  # segundos que vale una fuente ya armada
_recordado = {}  # clave → (hasta, {client_id: fila})
_candados = {}
_candado = threading.Lock()


def _recordada(clave, armar, fresco=False):
    """La fuente de `clave`, armada una sola vez aunque la pidan varios a la vez: mientras uno la rearma, los
    demás reciben la anterior sin esperar. Devuelve copias de las filas (quien la usa les agrega la etapa).
    `fresco`: se arma de nuevo sí o sí (el botón «Actualizar»)."""
    with _candado:
        propio = _candados.setdefault(clave, threading.Lock())
    guardado = _recordado.get(clave)
    if fresco or not guardado or guardado[0] < time.monotonic():
        # Con una anterior a mano no se espera al que la está rearmando.
        if propio.acquire(blocking=not guardado or fresco):
            try:
                guardado = _recordado.get(clave)
                if fresco or not guardado or guardado[0] < time.monotonic():
                    ahora = time.monotonic()
                    for vieja in [k for k, (hasta, _) in list(_recordado.items()) if hasta < ahora and k != clave]:
                        _recordado.pop(vieja, None)
                    try:
                        guardado = (time.monotonic() + RECUERDO, armar())
                        _recordado[clave] = guardado
                    except Exception:
                        # La lista no puede quedar en blanco: si rearmarla falla y hay una anterior, vale esa.
                        if not guardado:
                            raise
                        db.session.rollback()
                        current_app.logger.exception('Protocolos: no se pudo rearmar la lista %s', clave)
            finally:
                propio.release()
    return {cid: dict(f) for cid, f in guardado[1].items()}


def _meses_atras(hoy, meses):
    return hoy - timedelta(days=round(meses * 30.44))


def _formulario(clientes):
    """{client_id: {inversion, inversion_nivel, formacion, examen, decide_solo}} de lo que respondió cada uno al agendar."""
    salida = {}
    for c in clientes:
        resp = fr.de_cliente(c) or {}
        inv = INVERSION.get(resp.get(fr.INVERSION))
        salida[c.id] = {'inversion': inv[0] if inv else None, 'inversion_nivel': inv[1] if inv else None,
                        'formacion': ETAPA.get(resp.get(fr.ETAPA)), 'examen': EXAMEN.get(resp.get(fr.EXAMEN)),
                        'decide_solo': resp.get(fr.DECIDE) == DECIDE_SOLO}
    return salida


def _clientes(ids):
    salida = {}
    for tanda in pc._tandas({i for i in ids if i}):
        salida.update({c.id: c for c in Client.query.filter(Client.id.in_(tanda))})
    return salida


def _con_contexto(filas, formulario):
    """País, segmento y respuestas de cada fila (dicts con `person_uuid`, `client_id` y `telefono`), en lote. «Alfa» son
    las estrategias Alfa y Decide solo de Thalamus juntas: puede invertir (A o B) y decide sin nadie más (ADR-W677)."""
    from app.services import paises_lectura, segmentos_lectura

    paises_lectura.con_pais(filas)
    for f, seg in zip(filas, segmentos_lectura.de_filas(filas)):
        f.update(formulario.get(f['client_id']) or {})
        solo = f.pop('decide_solo', False)
        f['segmento'] = 'Alfa' if solo and seg in ('A', 'B') else seg if seg in ('A', 'B', 'C', 'D') else None
    return filas


def cash(meses=12, closer_id=None, con_eventos=(), hoy=None):
    """Las personas con una agenda que ya pasó y no cerró. `con_eventos`: los clientes que ya están en el
    protocolo; esos se quedan aunque después hayan pagado o vuelto a agendar (son los que ganó el protocolo)."""
    from app.services.closer_service import REAL_SALE_TIPOS
    from app.services.comercial_cruces import _tipos_por_persona
    from app.services.comercial_service import ComercialService
    from app.services.motivos_no_cierre import motivos_por_agenda

    hoy = hoy or date.today()
    desde = DESDE_SIEMPRE if not meses else _meses_atras(hoy, meses)
    # Hasta dentro de dos meses: una llamada futura saca a la persona de la bandeja (ya está agendada).
    filas = ComercialService.agendas(desde, hoy + timedelta(days=60), closer_id=closer_id)
    por_persona = {}
    for f in filas:  # vienen de la más nueva a la más vieja
        if f.get('tipo_llamada') == 'momentum' or not f.get('client_id'):
            continue
        por_persona.setdefault(f.get('person_uuid') or 'c%s' % f['client_id'], []).append(f)

    pagaron = _tipos_por_persona({k for k in por_persona if not k.startswith('c')})
    en_protocolo = set(con_eventos)
    elegidas = []
    for clave, suyas in por_persona.items():
        pasadas = [f for f in suyas if f['ya_paso']]
        if not pasadas:
            continue
        ultima = pasadas[0]
        es_caso = any(f['client_id'] in en_protocolo for f in suyas)
        compro = bool(pagaron.get(clave)) or any(f['con_venta'] or f['con_sena'] for f in suyas)
        futura = next((f for f in reversed(suyas) if not f['ya_paso'] and not f['descartada']), None)
        if (compro or futura) and not es_caso:
            continue
        cid = next((f['client_id'] for f in suyas if f['client_id'] in en_protocolo), ultima['client_id'])
        elegidas.append({
            'id': cid, 'person_uuid': ultima.get('person_uuid'), 'client_id': cid, 'appointment_id': ultima['id'],
            'nombre': ultima['cliente'], 'telefono': ultima['telefono'], 'ig': ultima['ig'], 'email': ultima['email'],
            'fecha': ultima['fecha'] + 'Z' if ultima['fecha'] else None, 'resultado': ultima['post_call'], 'closer': ultima['closer'],
            'closer_id': ultima['closer_id'], 'setter': ultima['setter'] or None, 'fuente': ultima['fuente'],
            'agendas': len(pasadas), 'pasadas': [f['id'] for f in pasadas], 'presento': bool(ultima.get('presento')),
            'futura': {'id': futura['id'], 'fecha': futura['fecha'] + 'Z', 'closer': futura['closer']} if futura else None,
            'compro': compro,
        })

    motivos = motivos_por_agenda([f['appointment_id'] for f in elegidas])
    formulario = _formulario(_clientes(f['client_id'] for f in elegidas).values())
    for f in _con_contexto(elegidas, formulario):
        f['no_cierre'] = (motivos.get(f['appointment_id']) or {}).get('texto')
    return {f['client_id']: f for f in elegidas}


def _cobros(usuario, ver_todas, hoy):
    """{client_id: item} de `cuotas_por_cobrar` con todas las cuotas que le quedan a cada uno, también las que no vencieron."""
    from app.services.closer_followup_service import CloserFollowUpService

    return {i['client_id']: i for i in CloserFollowUpService.cuotas_por_cobrar(usuario, dias=DIAS_PLAN, hoy=hoy, ver_todas=ver_todas)
            if i.get('cobrable') is not False}


def _cobros_recordados(usuario, ver_todas, hoy, fresco):
    return _recordada(('cobros', None if ver_todas else usuario.id, hoy), lambda: _cobros(usuario, ver_todas, hoy), fresco)


def _fila_de_cobro(item):
    """Lo propio de una fila que sale de `cuotas_por_cobrar`."""
    return {'id': item['client_id'], 'person_uuid': item.get('person_uuid'), 'client_id': item['client_id'],
            'appointment_id': item['id'], 'nombre': item['lead_name'], 'telefono': item['phone'], 'ig': item['instagram'],
            'email': None, 'closer': item.get('closer_name'), 'closer_id': item.get('closer_id'),
            'setter': item.get('setter_name'), 'fuente': item.get('fuente'), 'cobra': (item.get('cobra') or {}).get('nombre')}


def _filas_de_clientes(ids, usuario, ver_todas):
    """{client_id: fila} de clientes que no están en la cola de cobro (una seña sin fechas, un upsell): sus datos y los de
    su última agenda. Fuera, quien se dio de baja y quien no se cobra."""
    from app.services import baja_service
    from app.services.closer_followup_service import CarteraEnLote
    from app.services.origen_service import es_de_workshop

    lote, salida = CarteraEnLote(ids), {}
    setters = {}
    for cid, c in lote.clientes.items():
        cita = lote.ultima_cita.get(cid)
        if baja_service.esta_de_baja(c) or c.cobrable is False or (not ver_todas and (cita is None or cita.closer_id != usuario.id)):
            continue
        closer = lote.closer_de(cita) if cita is not None else None
        setters.setdefault(cita.setter_id if cita is not None else None, []).append(cid)
        salida[cid] = {'id': cid, 'person_uuid': c.person_uuid, 'client_id': cid, 'appointment_id': cita.id if cita is not None else None,
                       'nombre': c.full_name or c.email or 'Sin nombre', 'telefono': c.phone or '', 'ig': c.instagram or '',
                       'email': c.email, 'closer': closer.username if closer else None, 'closer_id': closer.id if closer else None,
                       'setter': None, 'cobra': None,
                       'fuente': None if cita is None else 'Workshop' if cita.atribucion == 'workshop' or es_de_workshop(cita) else 'Setting'}
    for u in User.query.filter(User.id.in_([i for i in setters if i])):
        for cid in setters[u.id]:
            salida[cid]['setter'] = u.username
    return salida


def _con_plan(fila, ventas, cuotas, corte, deuda=0.0):
    """Le suma a la fila su plan de pago y lo que debe: `vencido` son las cuotas vencidas (o de hoy) de los últimos
    `corte` días; con la seña sola, todas."""
    from app.services.closer_followup_service import PROGRAM_CODE_NAMES

    plan = ventas.plan(fila['client_id'], fila.get('person_uuid'), cuotas, deuda)
    fila['programa_code'] = plan.pop('programa')
    fila['programa'] = PROGRAM_CODE_NAMES.get(fila['programa_code']) or fila['programa_code']
    vencidas = [c for c in plan['cuotas'] if c['dias'] <= 0 and (plan['tipo'] == 'sena' or c['dias'] >= -corte)]
    proxima = next((c for c in plan['cuotas'] if c['dias'] > 0), None)
    fila.update(plan=plan, vencido=round(sum(c['monto'] for c in vencidas), 2), cuotas_vencidas=len(vencidas),
                dias_atraso=-vencidas[0]['dias'] if vencidas else None, vence=(vencidas[0] if vencidas else proxima or {}).get('vence'),
                debe=[c['n'] for c in vencidas] or ([proxima['n']] if proxima else []))
    return fila


def _corte(hoy):
    return (hoy - _meses_atras(hoy, MESES_CUOTAS)).days


def _listas(elegidas):
    formulario = _formulario(_clientes(f['client_id'] for f in elegidas).values())
    _con_contexto(elegidas, formulario)
    return {f['client_id']: f for f in elegidas}


def cuotas(usuario, ver_todas=False, hoy=None, fresco=False):
    """Los que deben: con cuotas vencidas en los últimos `MESES_CUOTAS` meses (`lista` = `cuotas`) o con la seña sola
    (`lista` = `senas`, venza cuando venza y aunque no tenga fechas cargadas)."""
    hoy = hoy or date.today()
    corte, ventas, cobros = _corte(hoy), Ventas(), _cobros_recordados(usuario, ver_todas, hoy, fresco)
    elegidas = []
    for item in cobros.values():
        f = _con_plan(_fila_de_cobro(item), ventas, item['cuotas'], corte, item.get('deuda') or 0.0)
        f['lista'] = 'senas' if f['plan']['tipo'] == 'sena' else 'cuotas'
        if f['lista'] == 'senas' or f['cuotas_vencidas']:
            elegidas.append(f)
    ya = {f['client_id'] for f in elegidas} | {f['person_uuid'] for f in elegidas if f['person_uuid']}
    sin_fechas = _filas_de_clientes([cid for cid in ventas.senas() if cid not in cobros], usuario, ver_todas)
    elegidas += [_con_plan(f, ventas, (), corte) | {'lista': 'senas'} for f in sin_fechas.values() if f['person_uuid'] not in ya]
    for f in elegidas:
        f['fecha'] = f['vence']
    return _listas(elegidas)


def adelantos(usuario, ver_todas=False, hoy=None, fresco=False):
    """Los que están al día: con cuotas por venir (`para` = `adelanto`) o con todo pagado y un programa más arriba al
    que pasar (`para` = `upsell`, `hacia` = el programa)."""
    from app.services.closer_followup_service import PROGRAM_CODE_NAMES

    hoy = hoy or date.today()
    corte, ventas, cobros = _corte(hoy), Ventas(), _cobros_recordados(usuario, ver_todas, hoy, fresco)
    elegidas = []
    for item in cobros.values():
        f = _con_plan(_fila_de_cobro(item), ventas, item['cuotas'], corte, item.get('deuda') or 0.0)
        if f['plan']['tipo'] != 'sena' and f['plan']['cuotas'] and all(c['dias'] > 0 for c in f['plan']['cuotas']):
            elegidas.append({**f, 'para': 'adelanto', 'fecha': f['vence']})
    hacia = ventas.upsells(hoy)
    for f in _filas_de_clientes(list(hacia), usuario, ver_todas).values():
        f = _con_plan(f, ventas, (), corte)
        code = hacia[f['client_id']]
        elegidas.append({**f, 'para': 'upsell', 'hacia': code, 'hacia_nombre': PROGRAM_CODE_NAMES.get(code) or code, 'fecha': None})
    return _listas(elegidas)


def _con_objecion(filas):
    """La objeción de cada persona y su tipo (logística o miedo; con `_ia` si lo puso la IA): los de su última llamada que tenga alguno.
    `objecion_de` es la agenda a la que se le marca. Se lee en cada pedido: lo que alguien marca se ve al instante."""
    from app.services import objeciones_service

    objeciones, tipos = objeciones_service.vigentes()
    for f in filas:
        suyas = f.pop('pasadas', None) or [f.get('appointment_id')]
        cual = next((a for a in suyas if a in objeciones or a in tipos), suyas[0])
        f.update(objecion=(objeciones.get(cual) or {}).get('texto'), objecion_tipo=tipos.get(cual), objecion_de=cual)


def _con_fecha(filas, hoy):
    """`seguir_el`: el día que quedaron en hablar, cargado en la ficha de alguna de sus llamadas, si es hoy o más adelante."""
    fechas = {}
    for aid, dia in (db.session.query(Appointment.id, Appointment.fecha_seguimiento)
                     .filter(Appointment.fecha_seguimiento >= hoy.isoformat(), Appointment.seguimiento_realizado.isnot(True))):
        fechas[aid] = dia[:10]
    for f in filas:
        f['seguir_el'] = min((fechas[a] for a in f.get('pasadas') or () if a in fechas), default=None)


def _fuera_de_la_fuente(ids, protocolo='cash', eventos=None):
    """Los casos que ya no están en la fuente (pagó todo, se dio de baja, quedó fuera del período): lo mínimo
    para seguir contándolos en las estadísticas, y en los de cobro su plan y la lista en la que estaba."""
    salida = {}
    clientes = _clientes(ids)
    for c in clientes.values():
        salida[c.id] = {'id': c.id, 'person_uuid': c.person_uuid, 'client_id': c.id, 'appointment_id': None,
                        'nombre': c.full_name or c.email or 'Sin nombre', 'telefono': c.phone or '',
                        'ig': c.instagram or '', 'email': c.email, 'fecha': None, 'fuera': True}
    if protocolo != 'cash' and salida:
        from app.services.closer_followup_service import CarteraEnLote

        ventas, lote = Ventas(), CarteraEnLote(list(salida))
        for cid, f in salida.items():
            # El closer también acá: al pagar todo, el caso no cambia de dueño en las estadísticas.
            cita = lote.ultima_cita.get(cid)
            closer = lote.closer_de(cita) if cita is not None else None
            f.update(closer=closer.username if closer else None, closer_id=closer.id if closer else None)
            _con_plan(f, ventas, (), 0)
            primero = next(iter((eventos or {}).get(cid, ())), None)
            antes = [t for t, _, dia in f['plan']['pagos'] if primero and dia and dia < primero['t'].date().isoformat()]
            f['lista'] = 'senas' if antes and all(t == 'seña' for t in antes) else 'cuotas'
            if protocolo == 'adelantos':
                f['para'] = 'adelanto' if f['plan']['tipo'] == 'split' else 'upsell'
    return salida


def casos(protocolo, usuario, meses=12, closer_id=None, ver_todas=False, fresco=False):
    """La lista completa: cada persona de la fuente con su etapa del protocolo y lo que generó."""
    hoy, ahora = date.today(), datetime.utcnow()
    eventos = pc.eventos_de(protocolo)
    if protocolo == 'cash':
        filas = _recordada(('cash', meses, closer_id, hoy),
                           lambda: cash(meses, closer_id=closer_id, con_eventos=eventos, hoy=hoy), fresco)
    else:
        armar = {'cuotas': cuotas, 'adelantos': adelantos}[protocolo]
        filas = _recordada((protocolo, None if ver_todas else usuario.id, hoy),
                           lambda: armar(usuario, ver_todas=ver_todas, hoy=hoy, fresco=fresco), fresco)
    # Con alcance propio (un closer), lo que quedó fuera de su fuente no es suyo: no se suma.
    if ver_todas:
        filas.update(_fuera_de_la_fuente(set(eventos) - set(filas), protocolo, eventos))

    equipo = ()
    if protocolo == 'cash':
        from app.services import sales_max_equipo

        _con_fecha(filas.values(), hoy)
        _con_objecion(filas.values())
        equipo = {u.id for u in sales_max_equipo.quienes()}
    estados = {cid: pc.estado_de(eventos.get(cid, ()), hoy) for cid in filas}
    marcas = {cid: (filas[cid].get('person_uuid'), e['t_contacto']) for cid, e in estados.items() if e['t_contacto']}
    cash_de = pc.cash_desde(marcas)
    a_mano, entre = pc.asignaciones(protocolo), pc.reparto(protocolo)
    salida = []
    for cid, f in filas.items():
        e, generado = estados[cid], cash_de.get(cid, 0.0)
        gano = generado > 0 and (protocolo != 'cuotas' or f.get('fuera'))
        futura = f.pop('futura', None) if protocolo == 'cash' else None
        pc.cerrar_estado(e, cash=generado, gano=gano, agenda_futura=futura, hoy=hoy, ahora=ahora,
                         grupo=pc.termina_en_grupo(protocolo))
        seguir_el = f.pop('seguir_el', None)
        if seguir_el:
            pc.esperar_hasta(e, seguir_el, hoy)
        if f.get('fuera') and e['etapa'] not in ('ganado', 'apagado'):
            e['etapa'] = 'salio'
            e['toca'] = False
        f.pop('compro', None)
        f.update(e)
        if protocolo == 'cash':
            f['vieja'] = pc.es_vieja(f.get('fecha'), e, ahora)
        f['asignado_id'] = pc.asignado_a(protocolo, cid, a_mano, entre, f.get('closer_id'), f.get('vieja'), equipo)
        f['eventos'] = [[ev['tipo'], ev['t'].isoformat() + 'Z', ev['por']] for ev in eventos.get(cid, ())]
        salida.append(f)
    return salida


def ancla_de(protocolo, cliente, appointment_id=None):
    """La agenda de la que cuelga un paso del protocolo (para que se vea en el historial de la ficha): la que
    manda la pantalla si es de este cliente, o su última."""
    if appointment_id:
        cita = db.session.get(Appointment, int(appointment_id))
        if cita is not None and cita.client_id == cliente.id:
            return cita
    return (Appointment.query.filter(Appointment.client_id == cliente.id)
            .order_by(Appointment.start_time.desc(), Appointment.id.desc()).first())
