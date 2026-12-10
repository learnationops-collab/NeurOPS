"""Por palabra clave (ADR-W372): hasta dónde avanza la conversación y de qué países son los que agendan. Dirección ›
Marketing, pedido de Mario (qué palabra avanza más en la conversación y qué países avanzan o agendan).

  · Avance: de los leads de la palabra con conversación en el Inbox propio (la `Conversation` del motor es
    `ig:<IGSID>`, el mismo `igsid` del contacto), la fase más lejana del setting que alcanzaron: la marcada hoy o
    cualquiera de su historial (`ig_fases`), por el orden del embudo de Conversión. Se cuenta cuántos llegaron a
    Dolor, a la Propuesta de agenda y al Link (cada una incluye a las de más adelante). Los que entraron por
    ManyChat no tienen esa conversación y quedan fuera de la cuenta (`con_conversacion` dice sobre cuántos es).
  · Países: el del teléfono de la persona (el principal o cualquiera de los suyos), con los códigos de Agendas
    (`pais_por_telefono`). De las agendas, porque un lead de Instagram casi nunca tiene teléfono antes de agendar;
    y de los leads que llegaron al Link, cuando se sabe.
"""
from collections import Counter, defaultdict

from app import db
from app.agendas_v2.nucleo.catalogos import pais_por_telefono
from app.automatizaciones import fases
from app.automatizaciones.modelos import IgContacto, IgFase
from app.models import Conversation
from app.models.person import Person, PersonIdentity

PREFIJO = 'ig:'
HITOS = ('dolor', 'propuesta', 'link')
TANDA = 500
TOP_PAISES = 5


def _tandas(xs):
    xs = list(xs)
    for i in range(0, len(xs), TANDA):
        yield xs[i:i + TANDA]


def _fase_mas_lejana(lead_ids):
    """{lead_id: índice en el embudo de la fase más lejana} de los leads con conversación propia."""
    orden = {f: i for i, f in enumerate(fases.orden())}
    igsid_de = {}
    for tanda in _tandas(lead_ids):
        for lid, ext in db.session.query(Conversation.id, Conversation.external_id).filter(
                Conversation.id.in_(tanda), Conversation.external_id.like(f'{PREFIJO}%')):
            igsid_de[lid] = ext[len(PREFIJO):]
    contacto_de = {}
    for tanda in _tandas(set(igsid_de.values())):
        for cid, igsid, fase in db.session.query(IgContacto.id, IgContacto.igsid, IgContacto.fase).filter(IgContacto.igsid.in_(tanda)):
            contacto_de[igsid] = (cid, orden.get(fase, -1))
    mejor = {cid: o for cid, o in contacto_de.values()}
    for tanda in _tandas(mejor):
        for cid, fase in db.session.query(IgFase.contacto_id, IgFase.fase).filter(IgFase.contacto_id.in_(tanda)):
            mejor[cid] = max(mejor[cid], orden.get(fase, -1))
    return {lid: mejor[contacto_de[ig][0]] for lid, ig in igsid_de.items() if ig in contacto_de}


def _paises(uuids):
    """{persona: código del país} por su teléfono."""
    salida = {}
    for tanda in _tandas({u for u in uuids if u}):
        telefonos = defaultdict(list)
        for uuid, tel in db.session.query(Person.uuid, Person.phone).filter(Person.uuid.in_(tanda), Person.phone.isnot(None)):
            telefonos[uuid].append(tel)
        for uuid, tel in db.session.query(PersonIdentity.person_uuid, PersonIdentity.value).filter(
                PersonIdentity.person_uuid.in_(tanda), PersonIdentity.kind == 'phone'):
            telefonos[uuid].append(tel)
        for uuid, tels in telefonos.items():
            pais = next((p for p in map(pais_por_telefono, tels) if p), None)
            if pais:
                salida[uuid] = pais
    return salida


def _top(conteo, nombres):
    return [{'c': c, 'n': nombres[c], 'cantidad': k} for c, k in conteo.most_common(TOP_PAISES)]


def por_clave(filas):
    """Suma a cada fila del tablero (con `detalle`) `avance` y `paises`, y les saca `_leads` y `_agendadas`."""
    leads = {lid for f in filas for lid, _ in f.get('_leads') or []}
    lejana = _fase_mas_lejana(leads)
    indice = {f: i for i, f in enumerate(fases.orden())}
    personas = {p for f in filas for _, p in f.get('_leads') or []} | {p for f in filas for p in f.get('_agendadas') or []}
    pais_de = _paises(personas)
    nombres = {p['c']: p['n'] for p in pais_de.values()}
    for f in filas:
        propios = f.pop('_leads', None) or []
        agendadas = f.pop('_agendadas', None) or []
        f.pop('_agenda_ids', None)
        f.pop('_ventas', None)
        # Si agendó, está en Confirmación aunque la fase marcada haya quedado atrás (la regla de `fases`).
        agendo = set(agendadas)
        confirmo = indice.get('confirmacion', len(indice))
        alcance = {lid: max(lejana[lid], confirmo if p in agendo else -1) for lid, p in propios if lid in lejana}
        con = list(alcance.values())
        llegaron = {h: sum(1 for o in con if o >= indice.get(h, 99)) for h in HITOS}
        f['avance'] = {'con_conversacion': len(con), **llegaron,
                       **{f'pct_{h}': round(100 * llegaron[h] / len(con), 1) if con else None for h in HITOS}}
        en_link = {p for lid, p in propios if lid in alcance and alcance[lid] >= indice.get('link', 99)}
        f['paises'] = {
            'agendas': _top(Counter(pais_de[p]['c'] for p in agendadas if p in pais_de), nombres),
            'agendas_sin_pais': sum(1 for p in agendadas if p not in pais_de),
            'link': _top(Counter(pais_de[p]['c'] for p in en_link if p in pais_de), nombres),
        }
        f['pct_link'] = f['avance']['pct_link']
    return filas
