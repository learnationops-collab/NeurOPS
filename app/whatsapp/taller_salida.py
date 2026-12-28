"""A quién le llega cada paso del flujo de un taller y cómo sale (ADR-W259). Se importa desde `taller`.

  · La gente de un paso sale de dónde cuelga en el mapa (ADR-W688): «si no responde» mira a quienes recibieron ese
    mensaje, y un botón que está en dos mensajes, desde que salió el suyo. Sin mapa (los flujos de antes), todo el plan.
  · Un flujo que no es el principal solo cuenta los toques de sus propios mensajes: «Darme acceso» también está en otros.
  · Con `por_dia`, la plantilla a todos sale de a tantos por día, a la misma hora, hasta cubrir la lista.
"""
import logging
import uuid
from datetime import datetime, timedelta

from app import db
from app.models import WorkshopEvent
from app.models.whatsapp import WaEnvio
from app.models.whatsapp_taller import WaPasoTaller, WaPlanTaller
from app.services import workshop_link_service
from app.whatsapp import audiencia
from app.whatsapp.cliente import telefono_de, variantes
from app.whatsapp.taller import VENTANA, con_variables, momento, parametros_de, vence

DIAS_DE_TANDAS = 14  # después de la clase, una lista que sale de a poco no sigue para siempre
LINK_OK = ('http://', 'https://')

logger = logging.getLogger(__name__)


def origen(plan, paso):
    """(el paso del que sale su gente, por qué salida: 'no' o el botón). (None, None) si no cuelga de ninguno."""
    por_uid, vistos = {p.uid: p for p in plan.pasos if p.uid}, set()
    actual = paso
    while actual is not None and actual.de and not actual.fijo and actual.uid not in vistos:
        vistos.add(actual.uid)
        padre = por_uid.get(actual.de.get('p'))
        if padre is None or actual.de.get('b') != 'sig':
            return padre, actual.de.get('b') if padre is not None else None
        actual = padre
    return None, None


def base(plan, grupos=None):
    """La audiencia del flujo sin los que no reciben (bajas, sin entrega y los descartes que pida)."""
    return audiencia.filtrar(audiencia.miembros(plan.etiqueta), plan.descartes, grupos)[0]


def _que_recibieron(lote):
    filas = db.session.query(WaEnvio.telefono).filter(
        WaEnvio.lote == lote, WaEnvio.estado.notin_((WaEnvio.PENDIENTE, WaEnvio.FALLO)))
    return {v for (t,) in filas for v in variantes(t)}


def _tocaron(plan, paso, ids):
    padre, _ = origen(plan, paso)
    otros = {o.uid for p in plan.pasos if p.a_quien == 'tocaron' and p.valor == paso.valor
             for o in [origen(plan, p)[0]] if o is not None}
    desde = padre.lanzado_en if padre is not None and padre.lanzado_en and len(otros) > 1 else _desde(plan)
    if plan.principal:
        return audiencia.tocaron(ids, paso.valor, desde)
    return audiencia.tocaron(ids, paso.valor, desde, [p for p in plan.pasos if p.lote])


def destinatarios(plan, paso, grupos=None, contactos=None):
    contactos = base(plan, grupos) if contactos is None else contactos
    if paso.excluir:
        fuera = audiencia.con_etiqueta([c.id for c in contactos], paso.excluir)
        contactos = [c for c in contactos if c.id not in fuera]
    if paso.a_quien == 'etiqueta':
        dentro = audiencia.con_etiqueta([c.id for c in contactos], [paso.valor]) if paso.valor else set()
        contactos = [c for c in contactos if c.id in dentro]
    elif paso.a_quien == 'no_respondieron':
        padre, salida = origen(plan, paso)
        propio = padre.lote if padre is not None and salida == 'no' else None
        ya = audiencia.respondieron([propio] if propio else [p.lote for p in plan.pasos if p.lote])
        recibieron = _que_recibieron(propio) if propio else None
        contactos = [c for c in contactos if telefono_de(c.igsid) not in ya
                     and (recibieron is None or telefono_de(c.igsid) in recibieron)]
    elif paso.a_quien == 'tocaron':
        dentro = _tocaron(plan, paso, [c.id for c in contactos])
        contactos = [c for c in contactos if c.id in dentro]
    return contactos


def _desde(plan):
    """Desde cuándo cuenta un toque para este taller: el primer paso que salió o la primera tanda de la campaña
    (ADR-W544), lo que haya sido antes. Sin nada salido, None (cualquier toque). La campaña es del flujo principal."""
    from app.models.whatsapp_campana import WaCampanaTanda
    momentos = [p.lanzado_en for p in plan.pasos if p.lanzado_en]
    if plan.event_id and plan.principal:
        primera = (db.session.query(db.func.min(WaCampanaTanda.creado_en))
                   .filter(WaCampanaTanda.event_id == plan.event_id).scalar())
        momentos += [primera] if primera else []
    return min(momentos, default=None)


def en_ventana(contactos, ahora):
    """Los que escribieron o tocaron un botón en las últimas 24 h: a ellos les llega un mensaje común."""
    return [c for c in contactos if c.ultimo_entrante_en and c.ultimo_entrante_en >= ahora - VENTANA]


def _mensaje_listo(paso, evento):
    """El mensaje con los datos del taller puestos, o None si no se puede mandar (vacío o con un link que falta)."""
    m = dict(paso.mensaje or {})
    m['texto'] = workshop_link_service.con_codigo(con_variables(m.get('texto') or '', evento), evento.id)
    if m.get('url') or m.get('titulo'):
        m['url'] = workshop_link_service.con_codigo(con_variables(m.get('url') or '', evento), evento.id)  # ADR-W683
        if not m['url'].startswith(LINK_OK) or not m.get('titulo'):
            return None
    if not m['texto'].strip():
        return None
    m['paso_id'] = paso.id  # para armar sus botones (`respuestas.partes_de_paso`)
    return m


def _de_a_poco(paso):
    return bool(paso.plan.por_dia and paso.tipo != 'mensaje' and paso.a_quien == 'todos')


def _sigue(paso, evento, cuando):
    """Cuándo sale la tanda que viene: mañana a la misma hora, si todavía tiene sentido. None: no hay más."""
    manana = cuando + timedelta(days=1)
    primera = momento(paso, evento, cuando) or cuando
    if evento.inicio_at and primera < evento.inicio_at:
        return manana if manana < evento.inicio_at else None
    return manana if manana < primera + timedelta(days=DIAS_DE_TANDAS) else None


def lanzar(paso, evento, ahora, grupos=None):
    """Deja en pendiente una fila por destinatario. Devuelve cuántas."""
    cuando = paso.sigue_en or momento(paso, evento, ahora) or ahora
    hasta = vence(cuando, evento)
    mensaje = _mensaje_listo(paso, evento) if paso.tipo == 'mensaje' else None
    if ahora > hasta or (paso.tipo == 'mensaje' and mensaje is None) or (paso.tipo != 'mensaje' and not paso.plantilla):
        if ahora <= hasta:
            logger.error(f'[WHATSAPP] El paso «{paso.nombre}» ({paso.id}) no salió: le falta el mensaje o su link')
        siguiente = _sigue(paso, evento, cuando) if paso.sigue_en else None  # una tanda perdida no corta las que siguen
        paso.estado = WaPasoTaller.PROGRAMADO if siguiente else WaPasoTaller.LANZADO if paso.lote else WaPasoTaller.VENCIDO
        paso.sigue_en, paso.lanzado_en = siguiente, paso.lanzado_en or ahora
        db.session.commit()
        return 0
    contactos, siguiente = destinatarios(paso.plan, paso, grupos), None
    paso.lote = paso.lote or str(uuid.uuid4())
    if _de_a_poco(paso):
        ya = {v for (t,) in db.session.query(WaEnvio.telefono).filter(WaEnvio.lote == paso.lote) for v in variantes(t)}
        faltan = [c for c in contactos if telefono_de(c.igsid) not in ya]
        contactos = faltan[:paso.plan.por_dia]
        siguiente = _sigue(paso, evento, cuando) if len(faltan) > len(contactos) else None
    comunes = {'lote': paso.lote, 'idioma': paso.idioma or 'es', 'creado_en': ahora, 'paso_id': paso.id, 'vence_en': hasta}
    if paso.tipo == 'mensaje':
        # Un mensaje común solo llega dentro de la ventana de 24 h (ADR-W266): al resto no se le intenta.
        contactos = en_ventana(contactos, ahora)
        comunes.update(plantilla=WaEnvio.MENSAJE, con_nombre=False, mensaje=mensaje)
    else:
        parametros = parametros_de(paso, evento)
        comunes.update(plantilla=paso.plantilla, con_nombre='{nombre}' in parametros, parametros=parametros)
    for c in contactos:
        db.session.add(WaEnvio(telefono=telefono_de(c.igsid), nombre=audiencia.nombre_de(c), contacto_id=c.id, **comunes))
    paso.estado = WaPasoTaller.PROGRAMADO if siguiente else WaPasoTaller.LANZADO
    paso.sigue_en, paso.lanzado_en = siguiente, paso.lanzado_en or ahora
    db.session.commit()
    return len(contactos)


def lanzar_vencidos(ahora=None):
    """Una vuelta del reloj: los pasos programados cuyo momento llegó. Devuelve cuántas filas quedaron pendientes."""
    ahora = ahora or datetime.utcnow()
    programados = (WaPasoTaller.query.join(WaPlanTaller).filter(
        WaPasoTaller.estado == WaPasoTaller.PROGRAMADO, WaPlanTaller.event_id.isnot(None),
        WaPlanTaller.quitado_en.is_(None)).all())
    total, grupos = 0, None
    for paso in programados:
        evento = db.session.get(WorkshopEvent, paso.plan.event_id)
        cuando = (paso.sigue_en or momento(paso, evento, ahora)) if evento else None
        if cuando is None or cuando > ahora:
            continue
        grupos = grupos if grupos is not None else audiencia.grupos_descartables()
        total += lanzar(paso, evento, ahora, grupos)
    return total
