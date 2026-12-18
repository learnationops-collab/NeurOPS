"""Las entradas de Setting: cada persona que entró por una palabra clave de un anuncio, una vez por palabra (ADR-W464).

Salió de `anuncios_service` (que lo re-exporta) cuando el cuadre con el reporte de los setters (09/12/2026) mostró dos
diferencias de criterio:

- **El día.** Las entradas se guardan en UTC y el día de Marketing se cortaba en UTC: el «08/12» iba del 07 a las 21:00 al
  08 a las 21:00 de Argentina. Ahora el día es el de Argentina (`ZONA`), como el reporte del setter y la cuenta de Meta.
  `cuando` sigue en UTC (se compara con las agendas y los cortes); `dia` es la fecha local.
- **Lo orgánico.** Una historia con palabra clave (campaña del Inbox de tipo `organico`, p. ej. «Historia GANAS») entraba
  como lead de Setting: 76 entrantes sin gasto el 08/12, que bajaron el % de cualificación. No es Setting: se saca. Se
  reconoce por su ejecución (la fila de entrada se escribe con el instante en que arranca, `registro.entrada`), no por la
  palabra: RETENER está en una campaña paga y en una orgánica.
"""
from datetime import datetime
from zoneinfo import ZoneInfo

from app import db
from app.models import Conversation, LeadAnswer
from app.services import calificacion_service
from app.services.anuncios_claves_service import _en_tandas, _por_persona

ZONA = ZoneInfo('America/Argentina/Buenos_Aires')
UTC = ZoneInfo('UTC')


def a_utc(local):
    """Un instante naive en hora de Argentina, como UTC naive (como se guardan las entradas)."""
    return local.replace(tzinfo=ZONA).astimezone(UTC).replace(tzinfo=None)


def dia_local(utc):
    return utc.replace(tzinfo=UTC).astimezone(ZONA).date()


def organicas(desde_utc, hasta_utc):
    """{(conversation_id, instante)}: las filas de entrada que abrió una campaña orgánica del Inbox en el período."""
    from app.automatizaciones.modelos import AutCampana, AutEjecucion, IgContacto
    from app.automatizaciones.registro import PREFIJO

    filas = db.session.query(IgContacto.igsid, AutEjecucion.iniciada_en) \
        .join(AutEjecucion, AutEjecucion.contacto_id == IgContacto.id) \
        .join(AutCampana, AutCampana.id == AutEjecucion.campana_id) \
        .filter(AutCampana.tipo == 'organico', AutEjecucion.iniciada_en >= desde_utc,
                AutEjecucion.iniciada_en <= hasta_utc).all()
    if not filas:
        return set()
    externos = {f'{PREFIJO}{igsid}' for igsid, _ in filas}
    conversacion = {}
    for tanda in _en_tandas(externos):
        conversacion.update({ext: cid for cid, ext in db.session.query(Conversation.id, Conversation.external_id)
                             .filter(Conversation.external_id.in_(tanda))})
    return {(conversacion[f'{PREFIJO}{igsid}'], en) for igsid, en in filas if f'{PREFIJO}{igsid}' in conversacion}


def entradas_del_periodo(desde_dt, hasta_dt, clave_de_anuncio):
    """Cada persona que entró por una palabra clave en el período, una vez por palabra clave:
    `{'lead_id', 'persona', 'clave', 'cuando' (UTC), 'dia' (fecha en Argentina), 'calificacion' ('true' | 'false' | None),
    'respondio', 'motivo'}`. `desde_dt`/`hasta_dt`: los límites del período en hora de Argentina (`anuncios_service._limites`).

    Es lo que cuenta `_entrantes` y lo que lista «Leads» al abrir la cifra (`fuentes_registros_service`):
    las dos salen de acá, así que la lista suma la cifra. Se calcula una vez por pedido y período (ADR-W606):
    Analizar la pedía 3 veces; cada llamada recibe copias."""
    from app.services.cruce_conversaciones import por_pedido
    cache = por_pedido('_entradas_del_periodo', dict)
    clave = (desde_dt, hasta_dt, id(clave_de_anuncio))
    if clave not in cache:
        cache[clave] = (clave_de_anuncio, list(_entradas(desde_dt, hasta_dt, clave_de_anuncio)))
    return (dict(e) for e in cache[clave][1])


def _entradas(desde_dt, hasta_dt, clave_de_anuncio):
    desde_dt, hasta_dt = a_utc(desde_dt), a_utc(hasta_dt)
    lead_ids = {lid for (lid,) in db.session.query(LeadAnswer.conversation_id).filter(
        LeadAnswer.created_at >= desde_dt, LeadAnswer.created_at <= hasta_dt).distinct()}
    cortes, manuales = calificacion_service.descalificados_con_motivo(), calificacion_service.a_mano()
    de_historias = organicas(desde_dt, hasta_dt)
    for persona, grupo in _por_persona(lead_ids, clave_de_anuncio).items():
        filas = grupo['filas']
        corte = max((cortes[lid] for lid in grupo['leads'] if lid in cortes), default=None)
        tope, manual = (corte[0] if corte else None), any(lid in manuales for lid in grupo['leads'])
        primera, calificacion, respondio = {}, {}, set()
        for creada, clave, valor, contesto in filas:
            primera.setdefault(clave, creada)
            if valor in ('true', 'false'):
                calificacion[clave] = valor
            if contesto:
                respondio.add(clave)
        for clave, cuando in primera.items():
            if not (desde_dt <= cuando <= hasta_dt):
                continue
            if any((lid, cuando) in de_historias for lid in grupo['leads']):
                continue
            final = calificacion_service.efectiva(calificacion.get(clave), cuando, tope)
            yield {'lead_id': grupo['leads'][0], 'persona': persona, 'clave': clave, 'cuando': cuando,
                   'dia': dia_local(cuando), 'respondio': clave in respondio, 'calificacion': final,
                   'motivo': calificacion_service.motivo(final, cuando, corte, manual, calificacion.get(clave))}


def limites_utc(desde, hasta):
    """[inicio, fin] en UTC naive de los días `desde`..`hasta` de Argentina (para quien filtra `LeadAnswer` directo)."""
    return a_utc(datetime.combine(desde, datetime.min.time())), a_utc(datetime.combine(hasta, datetime.max.time()))


def calificacion_de_contactos(igsids):
    """{igsid: 'true' | 'false' | None}: la calificación de Marketing de cada contacto del Inbox, la de su última palabra
    clave, con la misma regla que `entradas_del_periodo` (el flujo, y después el closer, el formulario o el «No lead»).

    La usa el reporte del setter para contar sus cualificados igual que Marketing (ADR-W465)."""
    from app.automatizaciones.registro import PREFIJO

    externos = {f'{PREFIJO}{i}': i for i in igsids}
    conversacion = {}
    for tanda in _en_tandas(externos):
        conversacion.update({cid: externos[ext] for cid, ext in db.session.query(Conversation.id, Conversation.external_id)
                             .filter(Conversation.external_id.in_(tanda))})
    salida = dict.fromkeys(igsids)
    if not conversacion:
        return salida
    from app.services.anuncios_claves_service import _clave_de_cada_anuncio
    cortes = calificacion_service.descalificados_con_motivo()
    for grupo in _por_persona(set(conversacion), _clave_de_cada_anuncio()).values():
        filas = grupo['filas']
        if not filas:
            continue
        clave = filas[-1][1]
        entro = next(creada for creada, c, _, _ in filas if c == clave)
        valor = calificacion_service.ultima_calificacion(v for _, c, v, _ in filas if c == clave)
        corte = max((cortes[lid] for lid in grupo['leads'] if lid in cortes), default=None)
        final = calificacion_service.efectiva(valor, entro, corte[0] if corte else None)
        for lid in grupo['leads']:
            if lid in conversacion:
                salida[conversacion[lid]] = final
    return salida
