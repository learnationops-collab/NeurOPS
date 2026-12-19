"""Marketing › Stories (ADR-W608): el tablero de las stories de Instagram, por día y por story.

De dónde sale cada cifra:
- **Métricas** (vistas, alcance, navegación): `instagram_stories`, que el motor lee mientras la story está publicada
  (ADR-W604). Antes del 18/12/2026 no hay: Instagram las borra a las 24 h.
- **Respuestas**: los DMs del Inbox que responden a una story (`IgMensaje.contenido.historia` = el id de la story),
  una por persona y story. Es el número real (Meta cuenta menos) y trae la palabra que escribieron. Una respuesta
  cuenta para el día de SU story, no para el día del mensaje: la story vive 24 h y la respuesta puede llegar mañana.
  Una story sin métricas toma el día de su primera respuesta.
- **Keyword** de una respuesta: la primera palabra normalizada (`clave_de_palabra`). Las del día son las que
  respondieron 2 o más; `campana` dice si hoy hay una campaña vigente del Inbox con esa palabra.
- **Ficha** del día (`instagram_story_dias`): el objetivo y la pieza orgánica de Learnation Marketing (`stories_lm`).
  Sin ficha, se sugiere la pieza cuya keyword es la del día.
- **Vistas por story**, **retención** (vistas de la última story del día sobre la primera) y **conversión por keyword**
  (sus respuestas a stories capturadas sobre las vistas de la story que más la juntó ese día): solo con stories
  capturadas (t4 de Ventas, 17/12/2026).
- **Embudo orgánico**: las entradas de las campañas del Inbox de tipo `organico` (sin la por defecto), las que
  ADR-W464 sacó de Setting.
"""
from collections import Counter, defaultdict
from datetime import datetime, time, timedelta

from app import db
from app.automatizaciones.modelos import AutCampana, AutCampanaPalabra, AutEjecucion, IgMensaje
from app.models import InstagramStory, InstagramStoryDia
from app.models.marketing import clave_de_palabra
from app.services import stories_lm
from app.services.entradas_setting_service import a_utc, dia_local

VIDA = timedelta(hours=26)  # lo que una story puede seguir recibiendo respuestas (24 h y un margen)
MINIMO_KEYWORD = 2
OBJETIVOS = ('lead_magnet', 'conversacion')


def _limites(desde, hasta):
    return a_utc(datetime.combine(desde, time.min)), a_utc(datetime.combine(hasta + timedelta(days=1), time.min))


def _palabra(texto):
    clave = clave_de_palabra(texto)
    return clave.split(' ')[0] if clave else None


def _respuestas(ini, fin):
    """{story_id: [(contacto, palabra, cuando)]}: una por persona y story, la primera que mandó."""
    filas = (db.session.query(IgMensaje.contacto_id, IgMensaje.texto, IgMensaje.contenido, IgMensaje.enviado_en)
             .filter(IgMensaje.direccion == 'entrante', IgMensaje.enviado_en >= ini, IgMensaje.enviado_en < fin + VIDA)
             .order_by(IgMensaje.enviado_en).all())
    salida, vistos = defaultdict(list), set()
    for contacto, texto, contenido, cuando in filas:
        historia = (contenido or {}).get('historia') if isinstance(contenido, dict) else None
        if not historia or historia is True:
            continue
        sid = str(historia)
        if (sid, contacto) in vistos:
            continue
        vistos.add((sid, contacto))
        salida[sid].append((contacto, _palabra(texto), cuando))
    return salida


def _con_campana(momento=None):
    """Las claves con una campaña del Inbox vigente ahora."""
    momento = momento or datetime.utcnow()
    filas = (db.session.query(AutCampanaPalabra.clave).join(AutCampana, AutCampana.id == AutCampanaPalabra.campana_id)
             .filter(AutCampana.desde <= momento, db.or_(AutCampana.hasta.is_(None), AutCampana.hasta > momento)).all())
    return {c for (c,) in filas}


def _stories(ini, fin):
    """Las stories del período: las capturadas y las que solo se conocen por sus respuestas."""
    capturadas = InstagramStory.query.filter(InstagramStory.publicada_at >= ini - VIDA,
                                             InstagramStory.publicada_at < fin).all()
    respuestas = _respuestas(ini - VIDA, fin)
    salida = {}
    for s in capturadas:
        salida[s.ig_id] = {'story': s, 'momento': s.publicada_at, 'respuestas': respuestas.get(s.ig_id, [])}
    for sid, lista in respuestas.items():
        if sid not in salida:
            salida[sid] = {'story': None, 'momento': lista[0][2], 'respuestas': lista}
    return [x for x in salida.values() if ini <= x['momento'] < fin]


def _keywords(respuestas, con_campana):
    cuenta = Counter(p for _, p, _ in respuestas if p)
    return [{'clave': k, 'respuestas': n, 'campana': k in con_campana}
            for k, n in cuenta.most_common() if n >= MINIMO_KEYWORD]


def _vistas(story):
    return (story.metricas or {}).get('views') or 0


def _medidas(lista, keywords):
    """Del día: vistas promedio por story, retención de la secuencia y, por keyword, (respuestas, vistas)."""
    capturadas = sorted((x for x in lista if x['story'] and _vistas(x['story'])), key=lambda x: x['story'].publicada_at)
    if not capturadas:
        return None, None, {}
    vistas = [_vistas(x['story']) for x in capturadas]
    retencion = round(vistas[-1] / vistas[0], 3) if len(vistas) > 1 else None
    cuentas = [(Counter(p for _, p, _ in x['respuestas'] if p), _vistas(x['story'])) for x in capturadas]
    por_keyword = {}
    for k in (x['clave'] for x in keywords):
        respuestas = sum(c[k] for c, _ in cuentas)
        if respuestas:
            por_keyword[k] = (respuestas, max(cuentas, key=lambda cv: cv[0][k])[1])
    return round(sum(vistas) / len(vistas)), retencion, por_keyword


def _fichas(desde, hasta):
    return {f.fecha: f for f in InstagramStoryDia.query.filter(InstagramStoryDia.fecha >= desde,
                                                                InstagramStoryDia.fecha <= hasta).all()}


def _pieza_de(ficha, keywords, sugeridas, piezas):
    if ficha and ficha.creativo_id:
        p = piezas.get(ficha.creativo_id)
        return {'id': ficha.creativo_id, 'nombre': p['nombre'] if p else 'Ya no está en LM', 'sugerida': False}
    for k in keywords:
        if k['clave'] in sugeridas:
            pid = sugeridas[k['clave']]
            return {'id': pid, 'nombre': piezas[pid]['nombre'], 'sugerida': True}
    return None


def periodo(desde, hasta):
    """Los días con stories de [desde, hasta], el ranking de keywords y el embudo orgánico."""
    ini, fin = _limites(desde, hasta)
    por_dia = defaultdict(list)
    for x in _stories(ini, fin):
        por_dia[dia_local(x['momento'])].append(x)
    con_campana, fichas = _con_campana(), _fichas(desde, hasta)
    piezas = {p['id']: p for p in stories_lm.lista()}
    sugeridas = stories_lm.por_keyword()
    dias, total, medidas = [], Counter(), defaultdict(lambda: [0, 0])
    for fecha in sorted(por_dia):
        lista = por_dia[fecha]
        resp = [r for x in lista for r in x['respuestas']]
        keywords = _keywords(resp, con_campana)
        total.update({k['clave']: k['respuestas'] for k in keywords})
        ficha = fichas.get(fecha)
        capturadas = [x['story'] for x in lista if x['story']]
        vistas_story, retencion, por_keyword = _medidas(lista, keywords)
        for k, (r, v) in por_keyword.items():
            medidas[k][0] += r
            medidas[k][1] += v
        dias.append({'fecha': fecha.isoformat(), 'stories': len(lista), 'con_metricas': len(capturadas),
                     'respuestas': len(resp), 'keywords': keywords,
                     'vistas': sum(_vistas(s) for s in capturadas) or None,
                     'vistas_story': vistas_story, 'retencion': retencion,
                     'objetivo': ficha.objetivo if ficha else None, 'pieza': _pieza_de(ficha, keywords, sugeridas, piezas)})
    ranking = [{'clave': k, 'respuestas': n, 'dias': sum(1 for d in dias if any(x['clave'] == k for x in d['keywords'])),
                'campana': k in con_campana, 'vistas': medidas[k][1] if k in medidas else None,
                'tasa': round(medidas[k][0] / medidas[k][1], 4) if k in medidas and medidas[k][1] else None}
               for k, n in total.most_common()]
    return {'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'dias': dias, 'keywords': ranking,
            'organico': organico(ini, fin)}


def organico(ini, fin):
    """Entrantes y calificados de las campañas orgánicas del Inbox (sin la por defecto)."""
    filas = (db.session.query(AutCampana.id, AutCampana.nombre, AutEjecucion.califica, db.func.count(AutEjecucion.id))
             .join(AutEjecucion, AutEjecucion.campana_id == AutCampana.id)
             .filter(AutCampana.tipo == 'organico', AutCampana.por_defecto.is_(False),
                     AutEjecucion.iniciada_en >= ini, AutEjecucion.iniciada_en < fin)
             .group_by(AutCampana.id, AutCampana.nombre, AutEjecucion.califica).all())
    campanas = {}
    for cid, nombre, califica, n in filas:
        c = campanas.setdefault(cid, {'id': cid, 'nombre': nombre, 'entrantes': 0, 'calificados': 0})
        c['entrantes'] += n
        c['calificados'] += n if califica else 0
    lista = sorted(campanas.values(), key=lambda c: -c['entrantes'])
    return {'entrantes': sum(c['entrantes'] for c in lista), 'calificados': sum(c['calificados'] for c in lista),
            'campanas': lista}


def _story(x, con_campana):
    s, resp = x['story'], x['respuestas']
    palabras = Counter(p or '(sin texto)' for _, p, _ in resp)
    m = (s.metricas if s else None) or {}
    return {'id': s.ig_id if s else None, 'momento': x['momento'].isoformat() + 'Z',
            'media_type': s.media_type if s else None, 'permalink': s.permalink if s else None,
            'imagen': bool(s and s.imagen), 'metricas': m or None, 'leida_at': s.leida_at.isoformat() + 'Z' if s and s.leida_at else None,
            'respuestas': len(resp), 'meta_respuestas': m.get('replies'),
            'palabras': [{'clave': k, 'respuestas': n, 'campana': k in con_campana} for k, n in palabras.most_common()]}


def dia(fecha):
    """Un día: cada story en orden, con sus métricas y sus respuestas, la ficha y la pieza de LM."""
    ini, fin = _limites(fecha, fecha)
    lista = sorted(_stories(ini, fin), key=lambda x: x['momento'])
    con_campana = _con_campana()
    resp = [r for x in lista for r in x['respuestas']]
    keywords = _keywords(resp, con_campana)
    ficha = InstagramStoryDia.query.get(fecha)
    piezas = {p['id']: p for p in stories_lm.lista()}
    pieza = _pieza_de(ficha, keywords, stories_lm.por_keyword(), piezas)
    return {'fecha': fecha.isoformat(), 'stories': [_story(x, con_campana) for x in lista], 'keywords': keywords,
            'objetivo': ficha.objetivo if ficha else None, 'pieza': pieza,
            'detalle_pieza': stories_lm.detalle(pieza['id']) if pieza else None, 'piezas': list(piezas.values())}


def guardar_ficha(fecha, cambios, usuario_id):
    """Fija el objetivo y la pieza de LM de un día. `None` en un campo lo borra."""
    if 'objetivo' in cambios and cambios['objetivo'] not in (None, *OBJETIVOS):
        raise ValueError('El objetivo tiene que ser lead_magnet o conversacion')
    ficha = InstagramStoryDia.query.get(fecha) or InstagramStoryDia(fecha=fecha)
    if 'objetivo' in cambios:
        ficha.objetivo = cambios['objetivo']
    if 'creativo_id' in cambios:
        cid = cambios['creativo_id'] or None
        if cid and not stories_lm.detalle(cid):
            raise ValueError('Esa pieza no está en Learnation Marketing')
        ficha.creativo_id = cid
    ficha.updated_by = usuario_id
    db.session.add(ficha)
    db.session.commit()
    return dia(fecha)


def imagen(ig_id):
    s = InstagramStory.query.filter_by(ig_id=ig_id).first()
    return (s.imagen, s.imagen_tipo or 'image/jpeg') if s and s.imagen else (None, None)
