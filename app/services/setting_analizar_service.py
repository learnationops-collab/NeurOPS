"""Marketing › Setting › Analizar (ADR-W486): verificar las cifras de Setting contra Meta y contra los setters, y ver
por qué califican o no, de dónde son y si el segmento predice la venta.

Todo sale del mismo código que las cifras de Rendimiento (`anuncios_service.tablero`), y lo de Meta de lo sincronizado
(`meta_gastos_diarios`). Cada comparación trae sus dos lados y las partes de la diferencia, para que la pantalla diga por
qué no coincide; cada cifra tiene su lista (`setting_analizar_listas`).

  · meta: conversaciones (todas las cuentas), las de Setting por clic y por vista, el gasto de Setting y lo que Work no
    reparte (anuncios sin palabra clave, campañas que no traen DMs), por día y por palabra clave.
  · work: las conversaciones nuevas con la regla de 7 días de Meta, con flujo o sin él (`setting_analizar_conversaciones`).
  · setting: el embudo por persona (entrantes → respondieron → cualificados → agendas → ventas) y quién descalificó.
  · setters: el canal anuncios del reporte de los setters (cualificados = leads − no leads).
"""
import re
from collections import Counter, defaultdict
from datetime import datetime, timedelta

from app import db
from app.models import MetaAnuncio, MetaGastoDiario
from app.models.marketing import clave_de_reporte
from app.models.report import SetterDailyStats
from app.services.commission_service import CLOSER_RATE, SETTER_RATE
from app.services import anuncios_service, conteo_agendas_service, paises_lectura, segmentos_marketing_service
from app.services import setting_analizar_conversaciones as conv
from app.services.segmentos_lectura import ETIQUETAS as ETIQUETAS_SEGMENTO

# Para que el cierre por segmento diga algo hace falta un mes y medio de agendas.
DIAS_SEGMENTOS = 45


def _r(x):
    return round(float(x or 0), 2)


def _meta(desde, hasta):
    """Lo sincronizado de Meta en el período: totales, por día, por palabra clave y por campaña."""
    filas = db.session.query(
        MetaAnuncio.meta_ad_id, MetaAnuncio.nombre, MetaAnuncio.campana, MetaAnuncio.clave, MetaAnuncio.embudo,
        MetaGastoDiario.fecha, MetaGastoDiario.gasto, MetaGastoDiario.mensajes, MetaGastoDiario.mensajes_clic,
        MetaGastoDiario.mensajes_vista,
    ).join(MetaAnuncio, MetaAnuncio.meta_ad_id == MetaGastoDiario.meta_ad_id) \
        .filter(MetaGastoDiario.fecha >= desde, MetaGastoDiario.fecha <= hasta).all()
    t = Counter()
    por_dia, con_dato, con_ventanas = Counter(), set(), True
    claves = defaultdict(Counter)
    campanas = defaultdict(lambda: {'gasto': 0.0, 'mensajes': 0, 'anuncios': set()})
    for ad, nombre, campana, clave, embudo, fecha, gasto, mensajes, clic, vista in filas:
        t['conversaciones'] += mensajes or 0
        if mensajes is not None:
            con_dato.add(fecha)
            por_dia[fecha.isoformat()] += mensajes
        if embudo != 'setting':
            t['otros_embudos'] += mensajes or 0
            continue
        t['gasto'] += gasto or 0
        if (mensajes or 0) and clic is None:
            con_ventanas = False
        t['clic'] += clic or 0
        t['vista'] += vista or 0
        k = clave_de_reporte(clave) if clave else None
        if k:
            c = claves[k]
            c['mensajes'] += mensajes or 0
            c['clic'] += clic or 0
            c['vista'] += vista or 0
            c['gasto'] += gasto or 0
        grupo = campanas[(campana or 'Sin campaña', k, None if k else nombre)]
        grupo['gasto'] += gasto or 0
        grupo['mensajes'] += mensajes or 0
        grupo['anuncios'].add(ad)
    dias = [desde + timedelta(days=i) for i in range((hasta - desde).days + 1)]
    return {
        'conversaciones': t['conversaciones'],
        'setting': t['clic'] + t['vista'] if con_ventanas else None,
        'clic': t['clic'] if con_ventanas else None,
        'vista': t['vista'] if con_ventanas else None,
        'otros_embudos': t['otros_embudos'],
        'gasto': _r(t['gasto']),
        'dias_sin_dato': [d.isoformat() for d in dias if d not in con_dato],
        'por_dia': por_dia,
        'claves': {k: {**v, 'gasto': _r(v['gasto'])} for k, v in claves.items()},
        # Lo que explica el gasto: cada campaña con su palabra (None = anuncio sin palabra clave, con su nombre).
        'campanas': sorted(({'campana': c, 'clave': k, 'anuncio': n, 'gasto': _r(v['gasto']), 'mensajes': v['mensajes'],
                             'anuncios': len(v['anuncios'])} for (c, k, n), v in campanas.items() if v['gasto'] or v['mensajes']),
                           key=lambda x: -x['gasto']),
    }


def _setters(desde, hasta):
    entrantes, leads, no_lead = db.session.query(
        db.func.sum(SetterDailyStats.ads_entrantes), db.func.sum(SetterDailyStats.ads_leads),
        db.func.sum(SetterDailyStats.ads_no_lead)).filter(SetterDailyStats.date >= desde, SetterDailyStats.date <= hasta).one()
    return {'entrantes': int(entrantes or 0), 'cualificados': int(leads or 0) - int(no_lead or 0)}


def _paises(ids):
    """Las agendas de Setting por país (el código de su WhatsApp), con las que se presentaron, no show y canceladas."""
    if not ids:
        return {}, []
    pais = paises_lectura.de_agendas_del_libro(ids)
    return pais, sorted(Counter(pais.values()).items(), key=lambda kv: -kv[1])


_DEL_GRUPO = ('campana', 'conjunto', 'gasto_por_grupo', 'atribuido_por_grupo', 'entrantes', 'calificados', 'descalificados',
              'en_conversacion', 'agendas', 'ventas', 'clientes_nuevos', 'cobrado', 'new_cash', 'mensajes')


def _anuncios_meta(desde, hasta):
    """{clave: [anuncio de Meta de Setting con su campaña, conjunto, estado, gasto y resultados del período]}, de los que
    están activos o gastaron; primero los activos y, entre ellos, los que más gastaron. `funnel`: 'direct' | 'lead_magnet' | None,
    por el nombre de la campaña (la regla del Inbox, ADR-W287). También {clave: cuántos anuncios de Setting tiene}: lo activo
    de una palabra en Setting se cuenta solo con estos, no con los de Workshop que usan la misma palabra (22/12/2026)."""
    from app.automatizaciones.bandeja import funnel_de_campana
    del_periodo = {k: (g, m) for k, g, m in db.session.query(
        MetaGastoDiario.meta_ad_id, db.func.sum(MetaGastoDiario.gasto), db.func.sum(MetaGastoDiario.mensajes))
        .filter(MetaGastoDiario.fecha >= desde, MetaGastoDiario.fecha <= hasta).group_by(MetaGastoDiario.meta_ad_id)}
    salida, total = defaultdict(list), Counter()
    for a in MetaAnuncio.query.filter(MetaAnuncio.embudo == 'setting', MetaAnuncio.clave.isnot(None)):
        total[clave_de_reporte(a.clave)] += 1
        gasto, resultados = del_periodo.get(a.meta_ad_id, (0, 0))
        if a.estado != 'ACTIVE' and not gasto:
            continue
        salida[clave_de_reporte(a.clave)].append({
            'nombre': a.nombre, 'campana': a.campana or 'Sin campaña', 'conjunto': a.conjunto or 'Sin conjunto',
            'funnel': funnel_de_campana(a.campana),
            'activo': a.estado == 'ACTIVE', 'estado': a.estado, 'gasto': _r(gasto), 'resultados': int(resultados or 0)})
    for lista in salida.values():
        lista.sort(key=lambda x: (not x['activo'], -x['gasto']))
    return salida, total


def _variante(campana):
    """La última parte del nombre de la campaña, si es corta: «… | VTAS | GRAL» → «Gral», «… | US» → «US»."""
    partes = [x.strip() for x in (campana or '').split('|') if x.strip()]
    ultima = partes[-1] if len(partes) > 1 else ''
    if not ultima or len(ultima) > 8 or 'lead' in ultima.lower() or 'direct' in ultima.lower():
        return None
    return 'Gral' if ultima.upper() == 'GRAL' else ultima.upper()


def _edad(conjunto):
    """El rango de edad del nombre del conjunto: «CEREBROS | CO+EC | DM | 25-40» → «25-40». None si no tiene."""
    m = re.search(r'\b(\d{2})\s*-\s*(\d{2})\b', conjunto or '')
    return f'{m.group(1)}-{m.group(2)}' if m else None


def _funnel_del_inbox():
    """{clave: funnel} de las campañas del Inbox vigentes de DM («Lead Magnet | Gral» → lead_magnet), por su nombre."""
    from app.automatizaciones.bandeja import funnel_de_campana
    from app.automatizaciones.modelos import AutCampana, AutCampanaPalabra, ahora
    momento = ahora()
    filas = (db.session.query(AutCampanaPalabra.clave, AutCampana.nombre)
             .join(AutCampana, AutCampana.id == AutCampanaPalabra.campana_id)
             .filter(db.or_(AutCampana.solo_historias.is_(None), AutCampana.solo_historias.is_(False)),
                     db.or_(AutCampana.hasta.is_(None), AutCampana.hasta > momento)).all())
    return {clave: funnel_de_campana(nombre) for clave, nombre in filas if funnel_de_campana(nombre)}


def _funnels():
    """{clave: [{funnel, variante, campana}]}: el funnel de cada palabra (ADR-W501), de las campañas de Setting que lo
    dicen en el nombre («Lead Magnet» / «Direct Sales», ADR-W287). Si tiene activos en una campaña con funnel, valen
    esos; si no, el de su anuncio más nuevo. Un anuncio activo en una campaña que no lo dice (SETTING | ROAS MAX 2 |
    WINNERS) toma el funnel de la campaña del Inbox de su palabra y, de variante, la edad de su conjunto (ADR-W635):
    CEREBROS · CO+EC · 25-40 es «Lead magnet · 25-40», no «Sin funnel»."""
    from app.automatizaciones.bandeja import funnel_de_campana
    inbox = _funnel_del_inbox()
    por = defaultdict(list)
    for a in MetaAnuncio.query.filter(MetaAnuncio.embudo == 'setting', MetaAnuncio.clave.isnot(None)):
        f, v = funnel_de_campana(a.campana), _variante(a.campana)
        if not f and a.estado == 'ACTIVE':
            f, v = inbox.get(a.clave), _edad(a.conjunto) or v
        if f:
            por[clave_de_reporte(a.clave)].append((a.estado == 'ACTIVE', a.creado_at, f, v, a.campana))
    salida = {}
    for clave, lista in por.items():
        activos = [x for x in lista if x[0]]
        elegidos = activos or [max(lista, key=lambda x: x[1] or datetime.min)]
        vistos = {}
        for _act, _cre, f, v, campana in elegidos:
            vistos.setdefault((f, v), campana)
        salida[clave] = [{'funnel': f, 'variante': v, 'campana': c} for (f, v), c in vistos.items()]
    return salida


def _paises_de_ventas(ids):
    """{id del cobro: país} de las ventas de Setting (el de su persona, su cliente o el teléfono del cobro)."""
    from app.models import FinancialSale
    if not ids:
        return {}
    return paises_lectura.de_cobros(FinancialSale.query.filter(FinancialSale.id.in_(set(ids))).all())


def _ventas_por_pais(ventas, pais_de):
    """[[país, ventas, new cash]] de una palabra, de la que más cobró a la que menos."""
    t = defaultdict(lambda: [0, 0.0])
    for i, neto in ventas:
        x = t[pais_de.get(i, paises_lectura.SIN)]
        x[0] += 1
        x[1] += neto
    return sorted(([p, n, _r(c)] for p, (n, c) in t.items()), key=lambda x: (-x[2], -x[1]))


def _estado_de_agendas(desde, hasta, ids):
    por_id = {str(p['agenda_id']): p for p in conteo_agendas_service.personas(desde, hasta, 'alta')}
    salida = {}
    for i in ids:
        p = por_id.get(str(i)) or {}
        estado = (p.get('estado') or '').lower()
        salida[i] = 'presente' if p.get('asistio') else 'cancelada' if 'cancel' in estado \
            else 'no_show' if p.get('con_resultado') else 'pendiente'
    return salida


def _segmentos(hasta):
    desde = hasta - timedelta(days=DIAS_SEGMENTOS)
    vista = segmentos_marketing_service.vista(desde, hasta, corte='ninguno')
    filas = vista['grupos'][0]['filas'] if vista['grupos'] else []
    return {'desde': desde.isoformat(), 'hasta': hasta.isoformat(),
            'filas': [{'segmento': f['segmento'], 'label': ETIQUETAS_SEGMENTO.get(f['segmento'], f['label']),
                       'agendas': f['agendas'], 'show_up': f['show_up'], 'ventas': f['ventas'], 'new_cash': f['new_cash']}
                      for f in filas]}


def _copy(desde, hasta):
    """{clave: el texto del anuncio de Setting que más gastó en el período (o el último activo)}."""
    gasto = dict(db.session.query(MetaGastoDiario.meta_ad_id, db.func.sum(MetaGastoDiario.gasto))
                 .filter(MetaGastoDiario.fecha >= desde, MetaGastoDiario.fecha <= hasta).group_by(MetaGastoDiario.meta_ad_id).all())
    mejor = {}
    for a in MetaAnuncio.query.filter(MetaAnuncio.embudo == 'setting', MetaAnuncio.clave.isnot(None), MetaAnuncio.texto.isnot(None)):
        k = clave_de_reporte(a.clave)
        peso = (gasto.get(a.meta_ad_id) or 0, a.estado == 'ACTIVE')
        if k not in mejor or peso > mejor[k][0]:
            mejor[k] = (peso, {'texto': a.texto, 'anuncio': a.nombre})
    return {k: v[1] for k, v in mejor.items()}


def datos_del_periodo(desde, hasta):
    """Lo que comparten la vista y las listas: el tablero con detalle y las entradas del período."""
    tablero = anuncios_service.tablero(desde, hasta, detalle=True)
    desde_dt, hasta_dt = anuncios_service._limites(desde, hasta)
    entradas = list(anuncios_service.entradas_del_periodo(desde_dt, hasta_dt, anuncios_service._clave_de_cada_anuncio()))
    return tablero, entradas


def respuestas_del_periodo(entradas):
    from app.models import Conversation
    ids = {e['lead_id'] for e in entradas if e['calificacion'] == 'false'}
    externos = dict(db.session.query(Conversation.id, Conversation.external_id).filter(Conversation.id.in_(ids))) if ids else {}
    return conv.respuestas(entradas, externos)


# Lo que se ve de cada palabra de «Otras, sin gasto» al abrirla.
_DE_OTRAS = ('clave', 'nombre', 'entrantes', 'cualificados', 'pendientes', 'agendas', 'ventas', 'new_cash')


def vista(desde, hasta):
    tablero, entradas = datos_del_periodo(desde, hasta)
    meta = _meta(desde, hasta)
    conversaciones = conv.nuevas(desde, hasta)
    work = conv.resumen(conversaciones)
    resp = respuestas_del_periodo(entradas)
    copys = _copy(desde, hasta)

    resp_por_clave = defaultdict(Counter)
    for (_lead, clave), (clase, _texto) in resp.items():
        resp_por_clave[clave][clase] += 1
    todas_agendas = [i for f in tablero['filas'] if f['clave'] for i in f.get('_agenda_ids') or []]
    pais_de, _ = _paises(todas_agendas)
    estado_de = _estado_de_agendas(desde, hasta, todas_agendas)
    anuncios_meta, anuncios_setting = _anuncios_meta(desde, hasta)
    funnels = _funnels()
    pais_de_venta = _paises_de_ventas([i for f in tablero['filas'] if f['clave'] for i, _neto in f.get('_ventas') or []])

    claves, otras, filas_otras = [], Counter(), []
    for f in tablero['filas']:
        if not f['clave']:
            continue
        m = meta['claves'].get(f['clave'], {})
        sin_respuesta = f['entrantes'] - f['calificados'] - f['descalificados'] - f['en_conversacion']
        fila = {'clave': f['clave'], 'nombre': f['nombre'], 'archivada': f['archivado'],
                # Solo los anuncios de Setting (Mario, 22/12/2026): los de Workshop con la misma palabra no la tienen «activa».
                'activos': sum(1 for a in anuncios_meta.get(f['clave'], []) if a['activo']),
                'anuncios': anuncios_setting.get(f['clave'], 0),
                'meta_gasto': _r(m.get('gasto', 0)),
                'meta_clic': m.get('clic', 0) if meta['clic'] is not None else None,
                'meta_vista': m.get('vista', 0) if meta['clic'] is not None else None, 'meta_mensajes': m.get('mensajes', 0),
                'conversaciones': work['por_clave'].get(f['clave'], 0),
                'entrantes': f['entrantes'], 'sin_respuesta': max(sin_respuesta, 0), 'conversando': f['en_conversacion'],
                # Pendientes de calificar (Mario, 14/12/2026): no contestaron o siguen conversando.
                'pendientes': max(sin_respuesta, 0) + f['en_conversacion'],
                'cualificados': f['calificados'], 'descalificados': f['descalificados'],
                'desc_apertura': f.get('desc_apertura', 0), 'desc_setter': f.get('desc_setter', 0),
                'agendas': f['agendas'], 'ventas': f['ventas'], 'new_cash': _r(f['new_cash']), 'gasto': _r(f['gasto']),
                'respuestas': resp_por_clave[f['clave']].most_common(),
                'paises': Counter(pais_de.get(i, paises_lectura.SIN) for i in f.get('_agenda_ids') or []).most_common(),
                'paises_ventas': _ventas_por_pais(f.get('_ventas') or [], pais_de_venta),
                'cobrado': _r(f.get('cobrado')), 'clientes_nuevos': f.get('clientes_nuevos', 0),
                # Lo que necesita la pantalla para repartir la palabra por campaña y conjunto (`agruparFilas`).
                'grupo': {k: f.get(k) for k in _DEL_GRUPO},
                'anuncios_meta': anuncios_meta.get(f['clave'], []),
                'funnels': funnels.get(f['clave'], []),
                'copy': copys.get(f['clave'])}
        if f['gasto']:
            claves.append(fila)
        else:
            otras['claves'] += 1
            for k in ('conversaciones', 'entrantes', 'sin_respuesta', 'conversando', 'pendientes', 'cualificados', 'descalificados',
                      'desc_apertura', 'desc_setter', 'agendas', 'ventas'):
                otras[k] += fila[k]
            otras['new_cash'] += fila['new_cash']
            filas_otras.append({k: fila[k] for k in _DE_OTRAS})
    claves.sort(key=lambda c: -c['gasto'])
    filas_otras.sort(key=lambda c: (-c['ventas'], -c['new_cash'], -c['agendas'], -c['entrantes']))
    nombres_otras = [f['nombre'] for f in tablero['filas'] if f['clave'] and not f['gasto']]

    s = Counter()
    for c in claves + [otras]:
        for k in ('entrantes', 'sin_respuesta', 'conversando', 'pendientes', 'cualificados', 'descalificados', 'desc_apertura',
                  'desc_setter', 'agendas', 'ventas'):
            s[k] += c.get(k, 0)
    paises = defaultdict(Counter)
    for i in todas_agendas:
        p = pais_de.get(i, paises_lectura.SIN)
        paises[p]['agendas'] += 1
        paises[p][estado_de.get(i, 'pendiente')] += 1

    # La plata de Setting por ORIGEN del cliente (Mario, 17/12/2026), la misma de «Ingresos por fuente» pero en neto: el
    # cash collected es todo lo cobrado (también cuotas, upsells y renovaciones de ventas de antes); el new cash, solo señas,
    # pay in full y split de clientes nuevos. Las palabras clave solo ven lo que se atribuye a una palabra, y es menos.
    fuente = next((f for f in (tablero.get('fuentes') or {}).get('fuentes', []) if f.get('key') == 'setting'), {})
    return {
        'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'moneda': tablero['moneda'],
        # Lo que se paga de comisión sobre el cash de Setting (ADR-W507): 10% closing y 8% setting, para el ROI.
        'comisiones': {'closer': CLOSER_RATE, 'setter': SETTER_RATE},
        'meta': {k: v for k, v in meta.items() if k != 'claves'},
        'work': {**{k: v for k, v in work.items() if k not in ('por_dia', 'por_clave')},
                 'sin_flujo_rotulos': conv.SIN_FLUJO},
        'setting': {**s, 'gasto': _r(sum(c['gasto'] for c in claves)),
                    'new_cash_claves': _r(sum(c['new_cash'] for c in claves) + otras['new_cash']),
                    'new_cash': _r(fuente.get('new_cash', 0)), 'cash_total': _r(fuente.get('cash_total', 0)),
                    'cash_anterior': _r(fuente.get('cash_anterior', 0)), 'ventas_fuente': fuente.get('ventas', 0),
                    'senas_monto': _r(fuente.get('senas_monto', 0))},
        'setters': _setters(desde, hasta),
        'dias': [{'fecha': d, 'meta': None if d in meta['dias_sin_dato'] else meta['por_dia'].get(d, 0),
                  'work': work['por_dia'].get(d, 0)}
                 for d in ((desde + timedelta(days=i)).isoformat() for i in range((hasta - desde).days + 1))],
        'claves': claves,
        'otras': {**otras, 'new_cash': _r(otras['new_cash']), 'nombres': nombres_otras[:12], 'filas': filas_otras},
        'respuestas': [[k, n] for k, n in Counter(c for c, _t in resp.values()).most_common()],
        'paises': sorted(({'key': p, 'label': paises_lectura.ETIQUETAS.get(p, p), 'agendas': c['agendas'],
                           'presentes': c['presente'], 'no_show': c['no_show'], 'canceladas': c['cancelada']}
                          for p, c in paises.items()), key=lambda x: -x['agendas']),
        'segmentos': _segmentos(hasta),
        'nombres_pais': {p: paises_lectura.ETIQUETAS.get(p, p) for c in claves for p, *_ in c['paises'] + c['paises_ventas']},
    }
