"""La calificación de un lead, con la descalificación posterior (Marketing, 23/10/2026).

ManyChat marca «calificado» a quien dice ser médico en la apertura, pero muchos de ésos después se
descalifican: el closer ve que no califica, el setter lo corrige a mano o el formulario de agenda lo
corta. Medir la calificación solo con lo que dijo ManyChat inflaba los calificados.

Regla única (la usan el tablero de anuncios y Entrantes, así no se contradicen):

  1. La calificación de base es la última 'true'/'false' que mandó ManyChat para esa persona
     (`ultima_calificacion`); sin ninguna queda sin dato (pendiente).
  2. Un lead pasa a descalificado ('false') si, después de eso, alguna de estas fuentes lo descalifica:
       · el closer lo marcó «Descalificado» o «No Lead» en su agenda (`por_closer`);
       · el formulario de Agendas 2.0 lo cortó por una respuesta que descalifica, p. ej. «no es médico»
         (`por_formulario`: los `SchedIntento` 'descalificada', el mismo corte que cuenta
         `descalificados_service`);
       · el setter (o la dirección) lo corrigió a mano a «Descalificado»: eso ya se guarda como 'false'
         en el último webhook (`entrantes_calificacion.calificar`), no necesita otra fuente.
  3. La descalificación del closer o del formulario vale para las palabras clave en que la persona entró hasta la fecha
     de su llamada; una que entró después es otro recorrido y se mide aparte.

La descalificación solo baja: nunca deja calificado a nadie que ManyChat no calificó.
"""
from datetime import datetime

from sqlalchemy import func

from app import db
from app.models import Appointment, Client
from app.services.cruce_conversaciones import Cruce, por_pedido
from app.services.identity_service import normalize_ig

CON_DATO = ('true', 'false')
FUTURO = datetime.max  # sin fecha de llamada: la descalificación vale para todo


def ultima_calificacion(valores):
    """La última 'true'/'false' de una lista de valores en orden cronológico; None si no hay."""
    return next((v for v in reversed(list(valores)) if v in CON_DATO), None)


def por_closer():
    """{lead_id: instante hasta el que vale} de los leads que un closer descalificó.

    Mira las agendas con `closer_result` 'Descalificado' o 'No Lead' (el mismo criterio que
    `derivar_estado`) y busca la conversación de ManyChat de cada una como el resto de Marketing
    (persona, Instagram, nombre: `cruce_conversaciones`). Si el lead tiene varias, vale la más tardía."""
    from app.services.closer_agendas_service import _DESCALIFICADA

    filas = db.session.query(Appointment.start_time, Appointment.created_at, Appointment.person_uuid,
                             Client.instagram, Client.full_name) \
        .outerjoin(Client, Client.id == Appointment.client_id) \
        .filter(func.lower(func.trim(Appointment.closer_result)).in_(sorted(_DESCALIFICADA))).all()
    if not filas:
        return {}
    cruce = Cruce({normalize_ig(f.instagram) for f in filas}, {f.full_name for f in filas},
                  {f.person_uuid for f in filas})
    vale_hasta = {}
    for f in filas:
        tope = f.start_time or f.created_at or FUTURO
        for lead_ids in cruce.candidatos(f.instagram, f.full_name, f.person_uuid):
            if lead_ids:
                for lead_id in lead_ids:
                    vale_hasta[lead_id] = max(vale_hasta.get(lead_id, tope), tope)
                break
    return vale_hasta


def por_formulario():
    """{lead_id: instante hasta el que vale} de los leads que el formulario de agenda descalificó.

    El intento trae el email y, si lo dio, el nombre y el Instagram: la conversación se busca por la
    persona del email y, de respaldo, como el resto de Marketing (`cruce_conversaciones`). Vale hasta
    el momento en que dejó sus datos en el formulario."""
    # Import local: Agendas 2.0 es un módulo aparte que importa servicios de la operación.
    from app.agendas_v2.modelos import SchedIntento
    from app.services import person_service

    filas = SchedIntento.query.filter(SchedIntento.estado == 'descalificada').all()
    if not filas:
        return {}
    persona_de = {f.id: next(iter(sorted(person_service.duenos('email', (f.email or '').strip().lower()))), None)
                  for f in filas}
    datos = {f.id: f.resp or {} for f in filas}
    cruce = Cruce({normalize_ig(d.get('c-instagram')) for d in datos.values()},
                  {d.get('c-nombre') for d in datos.values()}, set(persona_de.values()))
    vale_hasta = {}
    for f in filas:
        tope = f.creado_en or FUTURO
        d = datos[f.id]
        for lead_ids in cruce.candidatos(d.get('c-instagram'), d.get('c-nombre'), persona_de[f.id]):
            if lead_ids:
                for lead_id in lead_ids:
                    vale_hasta[lead_id] = max(vale_hasta.get(lead_id, tope), tope)
                break
    return vale_hasta


# Quién descalificó (Setting › Analizar, reunión de estrategia del 07/12/2026): el flujo en la apertura, el setter a mano
# en Entrantes, el formulario de agenda o el closer en la llamada.
MOTIVOS = ('apertura', 'setter', 'formulario', 'closer')


def por_inbox():
    """{lead_id: instante hasta el que vale} de las conversaciones que el setter tiene marcadas «No lead» en el Inbox.

    Es el mismo «no lead» que cuenta su reporte diario (`reporte_inbox`): sin esto Marketing las daba por calificadas o
    pendientes (Mario, 09/12/2026: no lead es descalificado). Vale hasta la última vez que se lo marcó."""
    from app.automatizaciones.modelos import IgContacto, IgFase
    from app.automatizaciones.registro import PREFIJO
    from app.models import Conversation

    marcas = dict(db.session.query(IgContacto.igsid, func.max(IgFase.en))
                  .join(IgFase, IgFase.contacto_id == IgContacto.id)
                  .filter(IgContacto.fase == 'nolead', IgFase.fase == 'nolead')
                  .group_by(IgContacto.igsid).all())
    if not marcas:
        return {}
    externos = {f'{PREFIJO}{igsid}': en for igsid, en in marcas.items()}
    return {cid: externos[ext] for cid, ext in db.session.query(Conversation.id, Conversation.external_id)
            .filter(Conversation.external_id.in_(list(externos)))}


def descalificados_con_motivo():
    """{lead_id: (instante hasta el que vale, 'closer' | 'formulario' | 'setter')}: el corte más tardío y quién lo hizo.
    'setter' es la marca «No lead» del Inbox (`por_inbox`). Se arma una vez por pedido (ADR-W605)."""
    return por_pedido('_descalificados_con_motivo', _descalificados_con_motivo)


def _descalificados_con_motivo():
    resultado = {}
    for motivo, fuente in (('closer', por_closer), ('formulario', por_formulario), ('setter', por_inbox)):
        for lead_id, tope in fuente().items():
            if lead_id not in resultado or tope > resultado[lead_id][0]:
                resultado[lead_id] = (tope, motivo)
    return resultado


def descalificados():
    """{lead_id: instante hasta el que vale} de quien descalificó el closer o el formulario."""
    return {lead_id: tope for lead_id, (tope, _) in descalificados_con_motivo().items()}


def a_mano():
    """Las conversaciones que una persona descalificó a mano en Entrantes (`calificada_a_mano`, desde el 08/12/2026)."""
    from app.models import LeadAnswer
    return {lid for (lid,) in db.session.query(LeadAnswer.conversation_id).filter(
        LeadAnswer.calificada_a_mano.is_(True), LeadAnswer.qualification == 'false').distinct()}


def motivo(final, entro, corte=None, manual=False, base=None):
    """Quién dejó descalificada una entrada: el corte del closer o del formulario si la alcanza, si no el setter (a mano)
    o la apertura del flujo. None si no quedó descalificada. Antes del 08/12/2026 lo manual no se marcaba: cuenta como apertura.
    `base`: lo que dijo el flujo. Si ya la había descalificado, el «No lead» del Inbox no se la lleva: fue la apertura."""
    if final != 'false':
        return None
    if corte and entro is not None and entro <= corte[0]:
        return 'apertura' if corte[1] == 'setter' and base == 'false' else corte[1]
    return 'setter' if manual else 'apertura'


def efectiva(valor, entro, descalificado_hasta=None):
    """La calificación final ('true' | 'false' | None) de una persona en una palabra clave.

    `valor`: lo que dejó `ultima_calificacion`. `entro`: cuándo entró por esa palabra clave.
    `descalificado_hasta`: lo que devolvió `descalificados` para ese lead (None si nadie lo descalificó)."""
    if descalificado_hasta is not None and entro is not None and entro <= descalificado_hasta:
        return 'false'
    return valor if valor in CON_DATO else None
