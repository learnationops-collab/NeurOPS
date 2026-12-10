"""Las conversaciones que llegaron a Work, contadas como las cuenta Meta (Setting › Analizar, ADR-W486).

Meta cuenta una conversación cuando alguien escribe después de 7 días sin escribir. Acá se cuenta igual, sobre los
mensajes entrantes de Instagram (`ig_mensajes`), y cada una se clasifica por lo que pasó con su primer mensaje:

  · con flujo de una palabra de anuncio (campaña paga) o de una historia (campaña orgánica);
  · sin flujo: el botón de una tarjeta que todavía manda ManyChat («Obtener acceso»), solo una foto o un adjunto, u otro
    texto. Ningún setter las ve: es lo que Meta cuenta y Work no.

También lee qué respondieron a la apertura los descalificados (por qué no califican).
"""
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, time, timedelta

from app import db
from app.automatizaciones.modelos import AutCampana, AutEjecucion, IgContacto, IgMensaje
from app.models.marketing import clave_de_reporte
from app.services.entradas_setting_service import a_utc, dia_local

VENTANA = timedelta(days=7)
# Un flujo arranca por ese mensaje si empezó a lo sumo 10 minutos antes o después.
CERCA = timedelta(minutes=10)
BOTON_MANYCHAT = re.compile(r'^(obtener|darme|quiero|dame)( el)? acceso')

SIN_FLUJO = {'manychat': 'Botón de ManyChat', 'adjunto': 'Solo foto o adjunto', 'texto': 'Otro texto'}
CON_FLUJO = {'anuncio': 'Palabra de anuncio', 'historia': 'Palabra de historia'}


def normalizar(texto):
    return ''.join(c for c in unicodedata.normalize('NFD', (texto or '').lower()) if unicodedata.category(c) != 'Mn').strip()


def limites(desde, hasta):
    """[desde, hasta] (fechas, hora de Argentina) en UTC naive, el fin excluido."""
    return a_utc(datetime.combine(desde, time.min)), a_utc(datetime.combine(hasta + timedelta(days=1), time.min))


def _flujos(du, hu):
    """{contacto_id: [(iniciada_en, tipo de campaña, clave)]} de los flujos que arrancaron cerca del período."""
    salida = defaultdict(list)
    for contacto, inicio, tipo, clave in db.session.query(
            AutEjecucion.contacto_id, AutEjecucion.iniciada_en, AutCampana.tipo, AutEjecucion.clave) \
            .outerjoin(AutCampana, AutCampana.id == AutEjecucion.campana_id) \
            .filter(AutEjecucion.iniciada_en >= du - CERCA, AutEjecucion.iniciada_en < hu + CERCA):
        salida[contacto].append((inicio, tipo, clave))
    return salida


def nuevas(desde, hasta):
    """Las conversaciones nuevas del período: [{contacto_id, cuando, dia, texto, anuncio_id, tipo, clave, motivo}].

    `tipo`: 'anuncio' | 'historia' (arrancó un flujo) o 'sin_flujo'; `motivo` (solo sin flujo): manychat | adjunto | texto.
    `clave`: la palabra clave del flujo, como se cuenta en Marketing."""
    du, hu = limites(desde, hasta)
    ultimo = dict(db.session.query(IgMensaje.contacto_id, db.func.max(IgMensaje.enviado_en))
                  .filter(IgMensaje.direccion == 'entrante', IgMensaje.enviado_en < du, IgMensaje.enviado_en >= du - VENTANA)
                  .group_by(IgMensaje.contacto_id).all())
    flujos = _flujos(du, hu)
    salida = []
    for contacto, cuando, texto, contenido in db.session.query(
            IgMensaje.contacto_id, IgMensaje.enviado_en, IgMensaje.texto, IgMensaje.contenido) \
            .filter(IgMensaje.direccion == 'entrante', IgMensaje.enviado_en >= du, IgMensaje.enviado_en < hu) \
            .order_by(IgMensaje.enviado_en):
        previo, ultimo[contacto] = ultimo.get(contacto), cuando
        if previo is not None and cuando - previo <= VENTANA:
            continue
        contenido = contenido or {}
        flujo = next((f for f in flujos.get(contacto, ()) if abs(f[0] - cuando) <= CERCA), None)
        fila = {'contacto_id': contacto, 'cuando': cuando, 'dia': dia_local(cuando), 'texto': texto or '',
                'anuncio_id': contenido.get('anuncio_id'), 'clave': None, 'motivo': None}
        if flujo:
            fila['tipo'] = 'anuncio' if (flujo[1] or 'pago') == 'pago' else 'historia'
            fila['clave'] = clave_de_reporte((flujo[2] or '').upper()) or None
        else:
            fila['tipo'] = 'sin_flujo'
            n = normalizar(texto)
            fila['motivo'] = 'manychat' if BOTON_MANYCHAT.match(n) else ('adjunto' if not n else 'texto')
        salida.append(fila)
    return salida


def resumen(conversaciones):
    """Las cuentas de las conversaciones nuevas: total, por tipo, sin flujo por motivo, por día y por palabra clave."""
    tipos = Counter(c['tipo'] for c in conversaciones)
    motivos = Counter(c['motivo'] for c in conversaciones if c['motivo'])
    historias = Counter(c['clave'] or '—' for c in conversaciones if c['tipo'] == 'historia')
    return {
        'conversaciones': len(conversaciones),
        'historia': tipos['historia'],
        'sin_historia': len(conversaciones) - tipos['historia'],
        'con_palabra': tipos['anuncio'],
        'sin_flujo': tipos['sin_flujo'],
        'sin_flujo_por_motivo': {k: motivos[k] for k in SIN_FLUJO},
        'historias': historias.most_common(6),
        'por_dia': Counter(c['dia'].isoformat() for c in conversaciones),
        'por_clave': Counter(c['clave'] for c in conversaciones if c['tipo'] == 'anuncio' and c['clave']),
    }


# --- Qué respondieron los descalificados a la apertura ---------------------------------------------------------------

RESPUESTAS = ('Estudiante', 'Otra cosa', 'No respondió', 'Médico graduado', 'Repitió la palabra', 'Otra carrera')
_ESTUDIANTE = re.compile(r'estudi|alumn|internado|interno|cursando|\b\d+ ?(ro|do|to|vo|mo|no)?\s*ano|semestre|carrera de medicina')
_OTRA_CARRERA = re.compile(r'enfermer|odont|psicolog|nutri|kinesi|veterin|farmac|bioquim|fisio|obstetr|tecnic|ingenier|abogad|'
                           r'contad|docente|profesor')
_MEDICO = re.compile(r'medic|graduad|recibid|residen')


def clase_de_respuesta(texto, clave):
    n = normalizar(texto)
    if not n:
        return 'Otra cosa'
    if clave and normalizar(clave) in n and len(n) < len(clave) + 6:
        return 'Repitió la palabra'
    if _ESTUDIANTE.search(n):
        return 'Estudiante'
    if _OTRA_CARRERA.search(n):
        return 'Otra carrera'
    if _MEDICO.search(n):
        return 'Médico graduado'
    return 'Otra cosa'


def respuestas(entradas, conversaciones_por_lead):
    """{(lead_id, clave): (clase, texto)} de las entradas descalificadas: lo primero que escribieron después de la palabra
    (dentro de los 2 días). `conversaciones_por_lead`: {lead_id: external_id} ('ig:<igsid>')."""
    desc = [e for e in entradas if e['calificacion'] == 'false']
    if not desc:
        return {}
    igsid = {lid: ext[3:] for lid, ext in conversaciones_por_lead.items() if (ext or '').startswith('ig:')}
    contacto = dict(db.session.query(IgContacto.igsid, IgContacto.id).filter(IgContacto.igsid.in_(set(igsid.values()))))
    inicio = min(e['cuando'] for e in desc)
    fin = max(e['cuando'] for e in desc) + timedelta(days=2)
    mensajes = defaultdict(list)
    ids = {contacto.get(igsid.get(e['lead_id'])) for e in desc} - {None}
    for cid, cuando, texto in db.session.query(IgMensaje.contacto_id, IgMensaje.enviado_en, IgMensaje.texto) \
            .filter(IgMensaje.contacto_id.in_(ids), IgMensaje.direccion == 'entrante',
                    IgMensaje.enviado_en > inicio, IgMensaje.enviado_en < fin).order_by(IgMensaje.enviado_en):
        mensajes[cid].append((cuando, texto))
    salida = {}
    for e in desc:
        cid = contacto.get(igsid.get(e['lead_id']))
        despues = [t for c, t in mensajes.get(cid, ()) if e['cuando'] + timedelta(seconds=2) < c < e['cuando'] + timedelta(days=2)]
        salida[(e['lead_id'], e['clave'])] = (clase_de_respuesta(despues[0], e['clave']), despues[0] or '') if despues \
            else ('No respondió', '')
    return salida


def contactos(ids):
    """{contacto_id: (nombre, @usuario)} para las listas."""
    return {i: (n, u) for i, n, u in db.session.query(IgContacto.id, IgContacto.nombre, IgContacto.username)
            .filter(IgContacto.id.in_(set(ids)))} if ids else {}
