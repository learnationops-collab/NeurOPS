"""De dónde salen los casos de cada protocolo (ADR-W669). Las dos fuentes reusan lo que ya define el resto de
Work, para que la bandeja no pueda decir otra cosa que el tablero:

  · `cash`: las agendas que ya pasaron y no terminaron en venta (las filas de `ComercialService.agendas`), una
    por persona: la última. Quien ya pagó algo alguna vez no es un «no cerrado».
  · `cuotas`: los clientes con cuotas vencidas en los últimos `MESES_CUOTAS` meses (`cuotas_por_cobrar`).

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
from app.models import Appointment, Client
from app.services import formulario_respuestas as fr
from app.services import protocolo_casos as pc

MESES_CUOTAS = 4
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


def cuotas(usuario, ver_todas=False, hoy=None):
    """Los clientes con cuotas vencidas en los últimos `MESES_CUOTAS` meses, con cuánto deben de esas cuotas."""
    from app.services.closer_followup_service import CloserFollowUpService

    hoy = hoy or date.today()
    corte = (hoy - _meses_atras(hoy, MESES_CUOTAS)).days
    elegidas = []
    for item in CloserFollowUpService.cuotas_por_cobrar(usuario, dias=0, hoy=hoy, ver_todas=ver_todas):
        if item.get('cobrable') is False:
            continue
        vencidas = [c for c in item['cuotas'] if -corte <= c['dias'] < 0]
        if not vencidas:
            continue
        vencido = round(sum(c['monto'] or 0 for c in vencidas), 2)
        elegidas.append({
            'id': item['client_id'], 'person_uuid': item.get('person_uuid'), 'client_id': item['client_id'],
            'appointment_id': item['id'], 'nombre': item['lead_name'], 'telefono': item['phone'],
            'ig': item['instagram'], 'email': None, 'fecha': vencidas[0]['fecha_vencimiento'],
            'closer': item.get('closer_name'), 'closer_id': item.get('closer_id'),
            'setter': item.get('setter_name'), 'fuente': item.get('fuente'),
            'programa': item.get('programa_nombre') or item.get('programa_code'),
            'deuda': round(item.get('deuda') or 0, 2), 'vencido': vencido, 'cuotas_vencidas': len(vencidas),
            'dias_atraso': -min(c['dias'] for c in vencidas), 'tras_sena': bool(item.get('tras_sena')),
            'cobra': (item.get('cobra') or {}).get('nombre'),
        })
    formulario = _formulario(_clientes(f['client_id'] for f in elegidas).values())
    _con_contexto(elegidas, formulario)
    return {f['client_id']: f for f in elegidas}


def _con_objecion(filas):
    """La objeción de cada persona y su tipo (logística o miedo; con `_ia` si lo puso la IA): los de su última llamada que tenga alguno.
    `objecion_de` es la agenda a la que se le marca. Se lee en cada pedido: lo que alguien marca se ve al instante."""
    from app.services import objeciones_service

    objeciones, tipos = objeciones_service.vigentes()
    for f in filas:
        suyas = f.pop('pasadas', None) or [f.get('appointment_id')]
        cual = next((a for a in suyas if a in objeciones or a in tipos), suyas[0])
        f.update(objecion=(objeciones.get(cual) or {}).get('texto'), objecion_tipo=tipos.get(cual), objecion_de=cual)


def _fuera_de_la_fuente(ids):
    """Los casos que ya no están en la fuente (pagó todo, se dio de baja, quedó fuera del período): lo mínimo
    para seguir contándolos en las estadísticas."""
    salida = {}
    for c in _clientes(ids).values():
        salida[c.id] = {'id': c.id, 'person_uuid': c.person_uuid, 'client_id': c.id, 'appointment_id': None,
                        'nombre': c.full_name or c.email or 'Sin nombre', 'telefono': c.phone or '',
                        'ig': c.instagram or '', 'email': c.email, 'fecha': None, 'fuera': True}
    return salida


def casos(protocolo, usuario, meses=12, closer_id=None, ver_todas=False, fresco=False):
    """La lista completa: cada persona de la fuente con su etapa del protocolo y lo que generó."""
    hoy, ahora = date.today(), datetime.utcnow()
    eventos = pc.eventos_de(protocolo)
    if protocolo == 'cash':
        filas = _recordada(('cash', meses, closer_id, hoy),
                           lambda: cash(meses, closer_id=closer_id, con_eventos=eventos, hoy=hoy), fresco)
    else:
        filas = _recordada(('cuotas', None if ver_todas else usuario.id, hoy),
                           lambda: cuotas(usuario, ver_todas=ver_todas, hoy=hoy), fresco)
    # Con alcance propio (un closer), lo que quedó fuera de su fuente no es suyo: no se suma.
    if ver_todas:
        filas.update(_fuera_de_la_fuente(set(eventos) - set(filas)))

    if protocolo == 'cash':
        _con_objecion(filas.values())
    estados = {cid: pc.estado_de(eventos.get(cid, ()), hoy) for cid in filas}
    marcas = {cid: (filas[cid].get('person_uuid'), e['t_contacto']) for cid, e in estados.items() if e['t_contacto']}
    cash_de = pc.cash_desde(marcas)
    a_mano, entre = pc.asignaciones(protocolo), pc.reparto(protocolo)
    salida = []
    for cid, f in filas.items():
        e, generado = estados[cid], cash_de.get(cid, 0.0)
        gano = generado > 0 and (protocolo == 'cash' or f.get('fuera'))
        futura = f.pop('futura', None) if protocolo == 'cash' else None
        pc.cerrar_estado(e, cash=generado, gano=gano, agenda_futura=futura, hoy=hoy, ahora=ahora,
                         grupo=pc.termina_en_grupo(protocolo))
        if f.get('fuera') and e['etapa'] not in ('ganado', 'apagado'):
            e['etapa'] = 'salio'
            e['toca'] = False
        f.pop('compro', None)
        f.update(e)
        f['asignado_id'] = pc.asignado_a(cid, a_mano, entre)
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
