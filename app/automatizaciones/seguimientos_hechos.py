"""Los seguimientos que el equipo ya le hizo a una conversación (filtro del Inbox, ADR-W254).

Un seguimiento es un mensaje del equipo (no el bot) que sale después de SEGUIMIENTO_H horas sin que el lead
contestara el mensaje anterior del equipo, o el que el equipo marcó como seguimiento (ADR-W255). Si lo
desmarcó, no cuenta aunque haya pasado ese tiempo. Cuenta en la fase del setting en que estaba la conversación en ese
momento (`ig_fases`, sin las salidas No lead e In-abrible; sin ninguna marca, Conexión: ya le había escrito el
equipo). Es la misma regla del reporte del setter (`reporte_inbox`), así el filtro y el reporte dan lo mismo.
Los de la cadencia automática (`cadencias.py`, nodo «seguimiento») cuentan solos en la conversación, pero no en las
estadísticas del setter (`del_setter`): no los escribió él (Paula, 02/12/2026, ADR-W343). También los recordatorios de
los flujos: el nodo al que un flujo publicado llega por «sin respuesta» (perfil_recordatorio, seguimiento_doc…; Paula,
Ops y Ventas 14/12/2026: «que todos los seguimientos automáticos cuenten»).
"""
import time
from collections import defaultdict
from datetime import timedelta

from app.automatizaciones import fases as fases_mod
from app.automatizaciones.modelos import IgFase, IgMensaje

SEGUIMIENTO_H = 12
SIN_MARCA = 'conexion'
NODO_AUTO = 'seguimiento'


_NODOS = {'en': 0.0, 'ids': frozenset()}
_NODOS_VIDA_S = 300


def nodos_de_seguimiento():
    """Los ids de nodo a los que algún flujo publicado llega por la salida «sin respuesta»: sus mensajes son
    recordatorios automáticos. Se guardan 5 minutos."""
    if time.monotonic() - _NODOS['en'] < _NODOS_VIDA_S:
        return _NODOS['ids']
    from app.automatizaciones.modelos import AutFlujo, AutFlujoVersion
    ids = set()
    for (grafo,) in (AutFlujoVersion.query.join(AutFlujo, AutFlujo.version_publicada_id == AutFlujoVersion.id)
                     .with_entities(AutFlujoVersion.grafo)):
        for c in (grafo or {}).get('conexiones') or []:
            if c.get('salida') == 'sin_respuesta' and c.get('hacia'):
                ids.add(c['hacia'])
    _NODOS.update(en=time.monotonic(), ids=frozenset(ids))
    return _NODOS['ids']


def es_auto(origen, nodo_id):
    """Un seguimiento automático: el de la cadencia o el recordatorio de un flujo cuando el lead no contestó."""
    return origen == IgMensaje.MOTOR and (nodo_id == NODO_AUTO or nodo_id in nodos_de_seguimiento())


def fase_en(cambios, momento):
    """La fase del embudo marcada en `momento` (la última antes; las salidas no la cambian), o None."""
    fase, embudo = None, fases_mod.orden()
    for en, f in cambios:
        if en > momento:
            break
        if f in embudo:
            fase = f
    return fase


def es_seguimiento(en, previo, marca):
    """La marca del equipo manda (ADR-W255); sin marca, la regla de las 12 h sin respuesta."""
    if marca is not None:
        return marca
    return bool(previo and en - previo >= timedelta(hours=SEGUIMIENTO_H))


def de_conversacion(msgs, cambios, cuenta=None, marcas=None):
    """[(en, fase, respondido)] de una conversación.

    `msgs`: [(en, es_lead)] sin los del bot, en orden. `cambios`: [(en, fase)] en orden. `cuenta(en)`: si ese
    mensaje del equipo suma (el reporte saca lo que mandó otro setter desde el Inbox); sin él, todos.
    `marcas`: {en: True/False} de los mensajes que el equipo marcó o desmarcó como seguimiento.
    """
    marcas = marcas or {}
    ultimo_lead = max((en for en, lead in msgs if lead), default=None)
    salida, previo = [], None
    for en, lead in msgs:
        if lead:
            previo = None
            continue
        if cuenta and not cuenta(en):
            continue
        if es_seguimiento(en, previo, marcas.get(en)):
            salida.append((en, fase_en(cambios, en), bool(ultimo_lead and ultimo_lead > en)))
        previo = en
    return salida


def numerados(mensajes, cambios=()):
    """{mensaje_id: (N, fase)} de los seguimientos de un chat: N cuenta dentro de la etapa y vuelve a 1 cuando el lead
    contesta o la conversación cambia de etapa (Paula: «en cualificación 1, 2, 3; en dolor 1, 2, 3»). `mensajes`:
    IgMensaje en orden; del bot solo cuentan los de la cadencia. `cambios`: [(en, fase)] en orden."""
    salida, previo, n, etapa = {}, None, 0, None
    for m in mensajes:
        auto = es_auto(m.origen, m.nodo_id)
        if m.origen == IgMensaje.MOTOR and not auto:
            continue
        if m.direccion == IgMensaje.ENTRANTE:
            previo, n = None, 0
            continue
        fase = fase_en(cambios, m.enviado_en) or SIN_MARCA
        if fase != etapa:
            etapa, n = fase, 0
        if auto or es_seguimiento(m.enviado_en, previo, m.seguimiento):
            n += 1
            salida[m.id] = (n, fase)
        previo = m.enviado_en
    return salida


def cambios_de(contacto_id):
    """[(en, fase)] en orden, para `numerados`."""
    return [(en, f) for en, f in IgFase.query.with_entities(IgFase.en, IgFase.fase)
            .filter(IgFase.contacto_id == contacto_id).order_by(IgFase.en)]


def racha(msgs, marcas=None, cuenta=None):
    """Lo que le escribió el equipo desde la última respuesta del lead (Mario, 27/11/2026), o None si lo último
    (sin el bot) es del lead o el equipo no le escribió: {n, desde, ultimo}. `n`: seguimientos desde esa respuesta (el
    primer mensaje no lo es: es el que espera respuesta); `desde`: el primero de esos mensajes; `ultimo`: el último.
    `cuenta(en)`: si ese mensaje del equipo es de quien mira (cada setter, los suyos y los sin autor)."""
    marcas = marcas or {}
    del_equipo, previo, n = [], None, 0
    for en, lead in msgs:
        if lead:
            del_equipo, previo, n = [], None, 0
            continue
        if cuenta and not cuenta(en):
            continue
        if es_seguimiento(en, previo, marcas.get(en)):
            n += 1
        del_equipo.append(en)
        previo = en
    if not del_equipo:
        return None
    return {'n': n, 'desde': del_equipo[0].isoformat() + 'Z', 'ultimo': del_equipo[-1].isoformat() + 'Z'}


def por_fase(contacto_ids, setter_id=None):
    """{contacto_id: {fase: {n, en, resp}}}: cuántos por fase, cuándo fue el último y si lo contestó."""
    return resumen(contacto_ids, setter_id)[0]


def resumen(contacto_ids, setter_id=None):
    """({contacto_id: {fase: {n, en, resp}}}, {contacto_id: racha}) con una sola lectura de los mensajes.

    Con `setter_id` (Mario, 27/11/2026: «cada quien gestiona sus propios seguimientos») cuentan solo sus mensajes y los
    sin autor (Kommo, la app de Instagram), la misma regla del reporte del setter; los de otro setter no existen acá.
    """
    if not contacto_ids:
        return {}, {}
    msgs = defaultdict(list)
    marcas = defaultdict(dict)
    ajenos = defaultdict(set)
    for cid, en, direccion, origen, marca, autor, nodo in (IgMensaje.query.with_entities(
            IgMensaje.contacto_id, IgMensaje.enviado_en, IgMensaje.direccion, IgMensaje.origen, IgMensaje.seguimiento,
            IgMensaje.autor_id, IgMensaje.nodo_id).filter(IgMensaje.contacto_id.in_(contacto_ids)).order_by(IgMensaje.enviado_en)):
        if origen != IgMensaje.MOTOR or es_auto(origen, nodo):
            msgs[cid].append((en, direccion == IgMensaje.ENTRANTE))
            if es_auto(origen, nodo):
                marcas[cid][en] = True
            elif marca is not None:
                marcas[cid][en] = marca
            if setter_id is not None and direccion != IgMensaje.ENTRANTE and autor not in (None, setter_id):
                ajenos[cid].add(en)
    cambios = defaultdict(list)
    for cid, en, fase in (IgFase.query.with_entities(IgFase.contacto_id, IgFase.en, IgFase.fase)
                          .filter(IgFase.contacto_id.in_(contacto_ids)).order_by(IgFase.en)):
        cambios[cid].append((en, fase))
    salida, rachas = {}, {}
    for cid, lista in msgs.items():
        otros = ajenos.get(cid)
        cuenta = (lambda en, otros=otros: en not in otros) if otros else None
        r = racha(lista, marcas.get(cid), cuenta)
        if r:
            rachas[cid] = r
        hechos = de_conversacion(lista, cambios.get(cid, []), cuenta, marcas.get(cid))
        if not hechos:
            continue
        del_contacto = {}
        for en, fase, resp in hechos:  # en orden: el último de cada fase pisa al anterior
            previo = del_contacto.get(fase or SIN_MARCA, {'n': 0})
            del_contacto[fase or SIN_MARCA] = {'n': previo['n'] + 1, 'en': en.isoformat() + 'Z', 'resp': resp}
        salida[cid] = del_contacto
    return salida, rachas


_CACHE = {}


def del_setter(setter_id, inicio_hoy, dias=30):
    """Los seguimientos de un setter (Mario, 27/11/2026, Estadísticas del Inbox): {hoy, por_dia, por_lead}.

    Sus conversaciones son las asignadas a él con movimiento en el período (la misma base que el reporte,
    `reporte_inbox._suyas`), y cuentan sus mensajes y los sin autor. `hoy`: desde `inicio_hoy` (UTC, el día en su zona).
    `por_dia`: promedio de los `dias` anteriores a hoy. `por_lead`: seguimientos de esos días sobre las conversaciones con
    al menos uno. Se guarda 5 minutos por setter (la columna lo pide cada minuto).
    """
    from datetime import datetime, timedelta

    from app.automatizaciones.reporte_inbox import _suyas

    clave = (setter_id, inicio_hoy)
    guardado = _CACHE.get(clave)
    if guardado and datetime.utcnow() - guardado[0] < timedelta(minutes=5):
        return guardado[1]
    desde = inicio_hoy - timedelta(days=dias)
    suyas, _ = _suyas(setter_id, desde - timedelta(days=7))
    ids = list(suyas)
    msgs, marcas, propios = defaultdict(list), defaultdict(dict), defaultdict(set)
    if ids:
        for cid, en, direccion, marca, autor in (IgMensaje.query.with_entities(
                IgMensaje.contacto_id, IgMensaje.enviado_en, IgMensaje.direccion, IgMensaje.seguimiento, IgMensaje.autor_id)
                .filter(IgMensaje.contacto_id.in_(ids), IgMensaje.origen != IgMensaje.MOTOR,
                        IgMensaje.enviado_en >= desde - timedelta(days=7)).order_by(IgMensaje.enviado_en)):
            msgs[cid].append((en, direccion == IgMensaje.ENTRANTE))
            if marca is not None:
                marcas[cid][en] = marca
            if direccion != IgMensaje.ENTRANTE and autor in (None, setter_id):
                propios[cid].add(en)
    hoy, antes, leads = 0, 0, set()
    for cid, lista in msgs.items():
        mios = propios.get(cid, set())
        for en, _fase, _resp in de_conversacion(lista, [], mios.__contains__, marcas.get(cid)):
            if en >= inicio_hoy:
                hoy += 1
            elif en >= desde:
                antes += 1
                leads.add(cid)
    salida = {'hoy': hoy, 'por_dia': round(antes / dias, 1), 'por_lead': round(antes / len(leads), 1) if leads else None,
              'leads': len(leads), 'dias': dias}
    _CACHE.clear() if len(_CACHE) > 200 else None
    _CACHE[clave] = (datetime.utcnow(), salida)
    return salida
