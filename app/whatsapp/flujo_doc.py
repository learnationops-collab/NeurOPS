"""Un flujo de la clase como lo ve y lo guarda el editor del Workshop (ADR-W688), y su vuelta a `WaPlanTaller`.

El documento lleva todo lo que se edita: nombre, etiqueta, descartes y los pasos con sus botones, sus respuestas y su
lugar en el mapa. Se guarda entero a medida que se cambia, así que acá no se rechaza lo que está a medio escribir: lo que
falta lo dice el editor, lo frena `planes.prender` y, si igual llega la hora, no sale (`taller_salida`).
"""
import re
from datetime import datetime

from app import db
from app.models.whatsapp_taller import WaPasoTaller
from app.whatsapp import audiencia, flujo_arbol, flujo_reglas, plantillas_ficha, taller, taller_salida
from app.whatsapp.respuestas import LARGO_BOTON, LARGO_TEXTO, LINK_BOTON

A_DOC = {'todos': 'todos', 'no_respondieron': 'no', 'tocaron': 'tocaron', 'etiqueta': 'etiqueta'}
A_BASE = {v: k for k, v in A_DOC.items()}
MODO_DOC = {'relativo': 'min', 'hora': 'hora', 'ahora': 'ahora'}
MODO_BASE = {v: k for k, v in MODO_DOC.items()}
CLASES = ('plantilla', 'dolor', 'caso', 'link', 'aviso', 'repe', 'otro')
UID = re.compile(r'^[\w-]{1,24}$')
HORA = re.compile(r'^([01]\d|2[0-3]):[0-5]\d$')
POR_DIA = 250
NOMBRE_PRINCIPAL = 'Recordatorios de la clase'


class OtraVersion(ValueError):
    """Alguien lo guardó mientras se editaba."""


def _clase(p):
    if p.clase:
        return p.clase
    if p.tipo != 'mensaje':
        return 'plantilla'
    nombre, url = (p.nombre or '').lower(), (p.mensaje or {}).get('url') or ''
    for clave, clase in (('dolor', 'dolor'), ('caso', 'caso'), ('repet', 'repe'), ('falta', 'aviso'), ('link', 'link')):
        if clave in nombre:
            return clase
    return 'link' if 'meet' in url else 'otro'


def uid_de(p):
    return p.uid or f'p{p.id}'


def _botones(p, ficha, propias, de_plantilla, colgados):
    """Los botones del paso con lo que contesta cada uno. Si Meta no trae la plantilla, los que el flujo ya usa."""
    if p.tipo == 'mensaje':
        m = p.mensaje or {}
        salida = [{'id': b.get('id') or b['titulo'], 't': b['titulo'], 'tipo': 'resp', 'url': '',
                   're': flujo_reglas.a_doc(propias.get(b['titulo']))} for b in m.get('botones') or []]
        if m.get('url') is not None or m.get('titulo'):
            regla = propias.get(LINK_BOTON)
            salida.append({'id': LINK_BOTON, 't': m.get('titulo') or '', 'tipo': 'link', 'url': m.get('url') or '', 're': None,
                           'des': ((regla.botones or [{}])[0] or {}).get('despues') if regla else None})
        return salida
    if ficha:
        botones = ficha['bt']
    else:
        botones = [{'t': t, 'tipo': 'resp', 'v': ''} for t in dict.fromkeys([*colgados, *propias]) if t != LINK_BOTON]
    salida = []
    for b in botones:
        propia = propias.get(b['t'])
        # `pre`: la plantilla tiene una respuesta para ese botón, así que se puede volver a ella.
        salida.append({'id': b['t'], 't': b['t'], 'tipo': b['tipo'], 'url': b['v'], 'pre': b['t'] in de_plantilla,
                       're': None if b['tipo'] != 'resp' else flujo_reglas.a_doc(propia) if propia is not None
                       else flujo_reglas.a_doc(de_plantilla.get(b['t']), heredada=True)})
    return salida


def _paso(p, evento, fichas, reglas, conteos, colgados):
    m, mapa = p.mensaje or {}, p.mapa or {}
    ficha = fichas.get(p.plantilla)
    propias = reglas.get(taller.clave_de(p), {})
    botones = _botones(p, ficha, propias, reglas.get(p.plantilla, {}), colgados.get(uid_de(p), []))
    for b in botones:
        if b['re'] and (mapa.get('r') or {}).get(b['id']):
            b['re']['xy'] = mapa['r'][b['id']]
    cuando = taller.momento(p, evento) if evento else None
    return {
        'id': uid_de(p), 'paso': p.id, 'k': _clase(p), 'n': p.nombre or p.plantilla or 'Mensaje', 'on': not p.apagado,
        'pl': (p.plantilla or '') if p.tipo != 'mensaje' else None, 'par': p.parametros or [], 'tx': m.get('texto') or '',
        'img': m.get('imagen') or '', 'bt': botones, 'modo': MODO_DOC[p.modo], 'min': p.minutos or 0, 'dias': p.dias or 0,
        'hora': p.hora or '10:00', 'de': p.de, 'a': A_DOC[p.a_quien], 'av': p.valor or '', 'fijo': bool(p.fijo),
        'exc': p.excluir or [], 'xy': mapa.get('xy'),
        # Solo se leen: cómo está y cómo le fue.
        'st': p.estado, 'cu': taller._iso(cuando), 'sigue': taller._iso(p.sigue_en), 'ya': taller.ya_salio(p),
        'salio': taller._iso(p.lanzado_en), 'env': conteos.get(p.lote, {}) if p.lote else {},
    }


def _en_orden(pasos):
    """Como salen: por su momento; los que no tienen, al final. El que sale al programar, primero."""
    return sorted(pasos, key=lambda p: (p['cu'] is None and p['modo'] != 'ahora', p['cu'] or ''))


def pasos_doc(plan, evento, fichas, reglas, conteos=None):
    colgados = {}
    for p in plan.pasos:
        if p.de and p.de.get('b') not in (flujo_arbol.SIG, flujo_arbol.NO):
            colgados.setdefault(p.de['p'], []).append(p.de['b'])
    pasos = _en_orden([_paso(p, evento, fichas, reglas, conteos or {}, colgados) for p in plan.pasos])
    if len(pasos) > 1 and not any(p.uid for p in plan.pasos):
        return flujo_arbol.inferir(pasos)
    return flujo_arbol.normalizar(pasos)


def claves(plan):
    """De quién hay que leer las respuestas: cada paso y cada plantilla del flujo."""
    return {taller.clave_de(p) for p in plan.pasos} | {p.plantilla for p in plan.pasos if p.plantilla}


def a_doc(plan, evento, contexto, con_gente=True):
    """El flujo para el editor. `contexto` se arma una vez para todos. Contar la gente es lo que tarda: al guardar un
    texto no hace falta."""
    estados = {p.estado for p in plan.pasos}
    return {
        'id': plan.id, 'n': plan.nombre or (NOMBRE_PRINCIPAL if plan.principal else 'Flujo'), 'principal': plan.principal,
        'on': WaPasoTaller.PROGRAMADO in estados, 'pz': bool(plan.pausado), 'std': bool(plan.repite), 'hecho': bool(
            plan.pasos) and estados <= {WaPasoTaller.LANZADO, WaPasoTaller.VENCIDO},
        'rep': 'lotes' if plan.por_dia else 'todos', 'lote': plan.por_dia or POR_DIA, 'aud': plan.etiqueta or '',
        'desc': {**audiencia.POR_DEFECTO, **(plan.descartes or {})}, 'v': plan.actualizado_en.isoformat(),
        'src': [{'id': f['id'], 'k': f['k'], 't': f['t'], 'c': len(f.get('ids') or []), 'ws': f.get('talleres') or []}
                for f in plan.fuentes or []],
        **({'gente': audiencia.resumen(plan, contexto['grupos'])} if con_gente else {}),
        'pasos': pasos_doc(plan, evento, contexto['fichas'], contexto['reglas'], contexto['conteos']),
    }


def contexto(planes, con_gente=True):
    """{fichas, meta, grupos, reglas, conteos} de unos flujos."""
    from app.automatizaciones.transporte import ErrorDeEnvio
    try:
        fichas, meta = plantillas_ficha.por_nombre(), True
    except ErrorDeEnvio:  # sin Meta el flujo se ve igual; sus botones salen de lo guardado
        fichas, meta = {}, False
    return {'fichas': fichas, 'meta': meta, 'grupos': grupos() if con_gente else None,
            'reglas': flujo_reglas.leer(set().union(*[claves(p) for p in planes]) if planes else set()),
            'conteos': taller._conteos([p.lote for plan in planes for p in plan.pasos if p.lote])}


def grupos():
    """A quiénes se descarta, calculado una sola vez para todos los flujos."""
    return {**audiencia.grupos_descartables(), 'no_entrega': audiencia.no_entrega()}


def estimados(plan, grupos):
    """{estimados: {paso: a cuántos les tocaría ahora}, abiertos: {paso: cuántos de ellos escribieron en las últimas 24 h, los
    únicos que reciben un mensaje común}}, con la audiencia calculada una sola vez."""
    contactos, ahora = taller_salida.base(plan, grupos), datetime.utcnow()
    van = {uid_de(p): taller_salida.destinatarios(plan, p, grupos, contactos) for p in plan.pasos if not p.lote}
    return {'estimados': {uid: len(c) for uid, c in van.items()},
            'abiertos': {uid: len(taller_salida.en_ventana(c, ahora)) for uid, c in van.items()}}


# --- Guardar ----------------------------------------------------------------------------------------

def falta_en(p, fichas):
    """Qué le falta a un paso para salir, o None. Lo mismo que marca el editor, para que no dependa de él."""
    if p.tipo != 'mensaje':
        ficha = fichas.get(p.plantilla)
        if not p.plantilla:
            return 'le falta la plantilla'
        return 'usa una plantilla que Meta no aprobó' if fichas and (ficha is None or ficha['st'] != 'ok') else None
    m = p.mensaje or {}
    if not (m.get('texto') or '').strip():
        return 'le falta el texto'
    if m.get('titulo') is not None and not (m.get('titulo') or '').strip():
        return 'tiene un botón sin texto'
    url = m.get('url') or ''
    if m.get('titulo') and not (url.startswith(taller_salida.LINK_OK) or url in ('{meet}', '{grupo}')):
        return f'«{m["titulo"]}» no tiene un link válido'
    if any(not (b.get('titulo') or '').strip() for b in m.get('botones') or []):
        return 'tiene un botón sin texto'
    return None


def _entero(valor, minimo, maximo):
    try:
        return max(minimo, min(maximo, int(valor or 0)))
    except (TypeError, ValueError):
        return 0


def _parametros(par):
    salida = []
    for p in (par or [])[:10]:
        fijo = str(p.get('fijo') or '')[:200] if isinstance(p, dict) else None
        salida.append({'fijo': fijo} if fijo is not None else p if p in taller.VARIABLES else 'nombre')
    return salida


def _campos(d):
    """Las columnas de un paso desde el editor, recortadas a lo que entra."""
    mensaje, plantilla = None, d.get('pl')
    if plantilla is None:
        link = next((b for b in d.get('bt') or [] if b.get('tipo') == 'link'), None)
        mensaje = {'texto': str(d.get('tx') or '')[:LARGO_TEXTO]}
        if link:
            mensaje.update(titulo=str(link.get('t') or '')[:LARGO_BOTON], url=str(link.get('url') or '').strip()[:500])
        botones = [{'id': str(b.get('id'))[:24], 'titulo': str(b.get('t') or '')[:LARGO_BOTON]} for b in flujo_arbol.respuestas(d)][:3]
        if botones:
            mensaje['botones'] = botones
        if re.match(r'^[0-9a-f]{32}$', str(d.get('img') or '')):
            mensaje['imagen'] = d['img']
    modo = MODO_BASE.get(d.get('modo'), 'relativo')
    clase = d.get('k') if d.get('k') in CLASES else 'otro'
    r = {str(b['id'])[:25]: b['re']['xy'] for b in flujo_arbol.respuestas(d) if isinstance(b.get('re'), dict) and b['re'].get('xy')}
    return {
        'tipo': 'mensaje' if plantilla is None else 'plantilla', 'clase': 'plantilla' if plantilla is not None else clase,
        'nombre': str(d.get('n') or '').strip()[:60] or None, 'modo': modo, 'mensaje': mensaje,
        'minutos': _entero(d.get('min'), -30 * 1440, 30 * 1440) if modo == 'relativo' else None,
        'dias': _entero(d.get('dias'), -14, 14) if modo == 'hora' else None,
        'hora': (d['hora'] if HORA.match(str(d.get('hora') or '')) else '10:00') if modo == 'hora' else None,
        'plantilla': str(plantilla)[:120] or None if plantilla else None, 'parametros': _parametros(d.get('par')) if plantilla else [],
        'a_quien': A_BASE.get(d.get('a'), 'todos'), 'valor': str(d.get('av') or '')[:60] or None, 'fijo': bool(d.get('fijo')),
        'excluir': [str(e).strip()[:60] for e in d.get('exc') or [] if str(e).strip()][:10], 'apagado': not d.get('on', True),
        'mapa': {**({'xy': d['xy']} if d.get('xy') else {}), **({'r': r} if r else {})} or None,
    }


def _pasos_limpios(lista):
    if not isinstance(lista, list) or len(lista) > taller.MAX_PASOS:
        raise taller.PasoInvalido(f'Van hasta {taller.MAX_PASOS} mensajes por flujo')
    vistos, salida = set(), []
    for d in lista:
        if not isinstance(d, dict) or not UID.match(str(d.get('id') or '')) or d['id'] in vistos:
            raise taller.PasoInvalido('Hay un mensaje repetido o sin identificar. Volvé a abrir el flujo')
        vistos.add(d['id'])
        de = d.get('de') if isinstance(d.get('de'), dict) else None
        salida.append({**d, 'bt': [b for b in d.get('bt') or [] if isinstance(b, dict) and b.get('id')],
                       'de': {'p': str(de.get('p')), 'b': str(de.get('b'))[:25]} if de else None})
    return salida


def _guardar_pasos(plan, evento, lista, fichas, asignables):
    pasos = flujo_arbol.normalizar(_pasos_limpios(lista))
    actuales, prendido = {uid_de(p): p for p in plan.pasos}, any(p.estado == WaPasoTaller.PROGRAMADO for p in plan.pasos)
    reglas, nuevos = flujo_reglas.leer({d['pl'] for d in pasos if d.get('pl')}), []
    for d in pasos:
        p = actuales.pop(d['id'], None) or WaPasoTaller(estado=WaPasoTaller.BORRADOR, idioma='es')
        p.uid, p.de = d['id'], d['de']
        nuevos.append((p, d))
        if taller.ya_salio(p):  # lo que ya salió no cambia: solo su lugar en el mapa y si sigue de a tandas
            p.mapa = {**(p.mapa or {}), **({'xy': d['xy']} if d.get('xy') else {})} or None
            p.apagado = not d.get('on', True)
            if p.apagado and p.sigue_en:
                p.estado, p.sigue_en = WaPasoTaller.LANZADO, None
            continue
        volvio = p.apagado and d.get('on', True)
        for clave, valor in _campos(d).items():
            setattr(p, clave, valor)
        if p.plantilla and p.plantilla in fichas:
            p.idioma = fichas[p.plantilla]['idi']
        if p.apagado:
            p.estado = WaPasoTaller.BORRADOR
        elif (volvio and prendido) or (p.id is None and d.get('st') == WaPasoTaller.PROGRAMADO and not plan.pausado):
            # Apagado dentro de un flujo en marcha: al prenderlo, vuelve a salir. O se deshizo haberlo quitado.
            p.estado = WaPasoTaller.BORRADOR if falta_en(p, fichas) else WaPasoTaller.PROGRAMADO
    quedan = [p for p in actuales.values() if taller.ya_salio(p)]  # lo que ya salió queda en el historial
    flujo_reglas.borrar([p for p in actuales.values() if not taller.ya_salio(p)])
    ahora = datetime.utcnow()
    nuevos.sort(key=lambda x: (taller.momento(x[0], evento, ahora) if evento else None) or datetime.max)
    plan.pasos = [p for p, _ in nuevos] + quedan
    for orden, p in enumerate(plan.pasos):
        p.orden = orden
    db.session.flush()  # las reglas van con el id del paso
    for p, d in nuevos:
        if taller.ya_salio(p):
            continue
        flujo_reglas.guardar(p, flujo_arbol.respuestas(d), reglas.get(p.plantilla, {}), asignables)
        flujo_reglas.guardar_link(p, next((b for b in d['bt'] if b.get('tipo') == 'link'), None))


def guardar(plan, evento, datos, fichas, asignables):
    """Guarda lo que llegó del editor. `v` es la versión sobre la que se editó: si ya es otra, no pisa nada."""
    if datos.get('v') and datos['v'] != plan.actualizado_en.isoformat():
        raise OtraVersion('Otra persona cambió este flujo recién. Se cargó su versión')
    if 'n' in datos:
        plan.nombre = str(datos['n'] or '').strip()[:80] or None
    if isinstance(datos.get('desc'), dict):
        plan.descartes = {k: bool(datos['desc'].get(k)) for k in audiencia.DESCARTES}
    if 'rep' in datos:
        plan.por_dia = _entero(datos.get('lote'), 1, 2000) or POR_DIA if datos['rep'] == 'lotes' else None
    if 'pasos' in datos:
        _guardar_pasos(plan, evento, datos['pasos'], fichas, asignables)
    plan.actualizado_en = datetime.utcnow()
    db.session.commit()
