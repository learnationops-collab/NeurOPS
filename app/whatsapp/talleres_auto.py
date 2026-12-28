"""Los próximos talleres se cargan solos (ADR-W539): siempre hay dos por delante.

  · Cuando quedan menos de PROXIMOS talleres sin empezar, se crea el siguiente una semana después del último, el
    mismo día de la semana, a la misma hora de Argentina y con el mismo Meet. Nace con la copia del plan estándar
    (Opening y recordatorios, programados si se puede) y de los mensajes estándar del grupo.
  · El link del grupo es lo único que se carga a mano. La fecha y la hora se cambian como siempre; «No hay taller
    esa semana» lo borra y anota la fecha, para no volver a crearlo.
"""
import logging
from datetime import datetime, timedelta

from flask import current_app

from app import db
from app.models import WorkshopAction, WorkshopEvent
from app.models.whatsapp_campana import WaCampanaTanda
from app.models.whatsapp_taller import WaPasoTaller, WaPlanTaller
from app.whatsapp import campana, taller

PROXIMOS = 2
logger = logging.getLogger(__name__)


class TallerInvalido(ValueError):
    pass


def _futuros(ahora):
    return (WorkshopEvent.query.filter(WorkshopEvent.inicio_at > ahora)
            .order_by(WorkshopEvent.inicio_at).all())


def _siguiente_dia(ultimo, sin_taller):
    dia = ultimo.date + timedelta(days=7)
    while dia.isoformat() in sin_taller or WorkshopEvent.query.filter_by(date=dia).first():
        dia += timedelta(days=7)
    return dia


def _crear(base, dia):
    from app.services import workshop_agenda_service
    hora = taller._local(base.inicio_at)
    inicio = datetime(dia.year, dia.month, dia.day, hora.hour, hora.minute, tzinfo=taller.ZONA)
    evento = WorkshopEvent(date=dia, name=workshop_agenda_service.nombre_por_defecto(dia), inicio_at=taller._a_utc(inicio),
                           meet_url=base.meet_url, tipo=base.tipo,
                           # La rueda de grupos: el de nuevos del taller anterior es el de antiguos de este.
                           whatsapp_url_antiguos=base.whatsapp_url)
    db.session.add(evento)
    db.session.commit()
    preparar(evento)
    return evento


def preparar(evento):
    """Un taller sin plan arranca con la copia del estándar, programado si se puede, y los mensajes del grupo."""
    from app.services import workshop_mensajes_service
    if taller.plan_de(evento, crear=False) is not None:
        return
    plan = taller.plan_de(evento)
    try:
        taller.programar(plan, evento)
    except (taller.PasoInvalido, ValueError) as e:  # queda en borrador: se ve en la tarjeta del taller
        db.session.rollback()
        logger.warning(f'[TALLERES] {evento.name}: el plan quedó en borrador ({e})')
    workshop_mensajes_service.mensajes_de(evento)
    from app.whatsapp import planes
    planes.traer_series(evento)  # los otros flujos que se repiten, apagados (ADR-W688)


def asegurar(ahora=None):
    """Una vuelta del reloj: crea los que falten para tener PROXIMOS. Devuelve los creados."""
    ahora = ahora or datetime.utcnow()
    c = campana.WaCampana.query.first()
    if c is None or not c.talleres_auto:
        return []
    futuros = _futuros(ahora)
    for e in futuros[:PROXIMOS]:  # los que ya estaban cargados (a mano o de antes) también se preparan
        preparar(e)
    if len(futuros) >= PROXIMOS:
        return []
    base = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at.isnot(None))
            .order_by(WorkshopEvent.date.desc()).first())
    if base is None:
        return []
    creados = []
    for _ in range(PROXIMOS - len(futuros)):
        base = _crear(base, _siguiente_dia(base, set(c.sin_taller or [])))
        creados.append(base)
    _despues_de_cambiar([e.id for e in creados])
    logger.info(f'[TALLERES] Creados: {", ".join(e.name for e in creados)}')
    return creados


def _despues_de_cambiar(ids, borrados=()):
    """Lo mismo que hace Marketing › Workshop al crear o borrar uno: la ventana de Meta y Leadership."""
    from app.services import leadership_rituales_service, workshop_meta_service
    try:
        workshop_meta_service.recalcular()
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        logger.error(f'[TALLERES] Meta al cambiar talleres: {e}')
    leadership_rituales_service.sincronizar_en_segundo_plano(current_app._get_current_object(), ids, borrados)


def saltear(evento, ahora=None):
    """«No hay taller esa semana»: lo borra y anota la fecha. Solo uno que no empezó y del que no salió nada."""
    ahora = ahora or datetime.utcnow()
    if evento.inicio_at and evento.inicio_at <= ahora:
        raise TallerInvalido('Ese taller ya empezó')
    planes = WaPlanTaller.query.filter_by(event_id=evento.id).all()
    if WaCampanaTanda.query.filter(WaCampanaTanda.event_id == evento.id, WaCampanaTanda.cantidad > 0).first() or any(
            taller.ya_salio(p) for plan in planes for p in plan.pasos):
        raise TallerInvalido('De ese taller ya salieron mensajes: cambiale la fecha en vez de sacarlo')
    c = campana.config()
    c.sin_taller = sorted({*(c.sin_taller or []), evento.date.isoformat()})
    evento_id = evento.id
    WorkshopAction.query.filter_by(event_id=evento_id).update({'event_id': None})
    db.session.delete(evento)
    db.session.commit()
    _despues_de_cambiar([], [evento_id])


def salteadas(ahora=None):
    """Las fechas por delante en que se dijo que no hay clase: ['YYYY-MM-DD']."""
    c = campana.WaCampana.query.first()
    hoy = campana._local(ahora or datetime.utcnow()).date().isoformat()
    return [d for d in (c.sin_taller or []) if d >= hoy] if c else []


def volver_a_poner(dia, ahora=None):
    """Vuelve la clase de una fecha salteada (ADR-W688), con la hora y el Meet de la última. Devuelve la clase."""
    c = campana.config()
    if dia.isoformat() not in salteadas(ahora):
        raise TallerInvalido('Esa fecha no estaba salteada')
    base = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at.isnot(None), WorkshopEvent.date < dia)
            .order_by(WorkshopEvent.date.desc()).first())
    if base is None:
        raise TallerInvalido('No hay una clase anterior de la que copiar la hora')
    evento = WorkshopEvent.query.filter_by(date=dia).first() or _crear(base, dia)
    c.sin_taller = [d for d in c.sin_taller if d != dia.isoformat()]
    db.session.commit()
    _despues_de_cambiar([evento.id])
    return evento


def pegar_grupo(evento, url):
    """El link del grupo al que lleva la invitación (el de antiguos, ADR-W460)."""
    from app.services import workshop_agenda_service
    try:
        evento.whatsapp_url_antiguos = workshop_agenda_service.limpiar_url(url, 'del grupo de WhatsApp')
    except workshop_agenda_service.DatoInvalido as e:
        raise TallerInvalido(str(e))
    if not evento.whatsapp_url_antiguos:
        raise TallerInvalido('Pegá el link del grupo')
    db.session.commit()


# --- Lectura ----------------------------------------------------------------------------------------

def tarjeta(evento, c, indice):
    """Lo que muestra la tarjeta de un próximo taller."""
    from app.models.workshop_mensaje import WorkshopMensajeGrupo
    plan = taller.plan_de(evento, crear=False)
    estados = [p.estado for p in plan.pasos] if plan else []
    dias = campana.dias_de(c, evento)
    return {
        'id': evento.id, 'nombre': evento.name, 'fecha': evento.date.isoformat(), 'inicio_at': taller._iso(evento.inicio_at),
        'meet': bool(evento.meet_url), 'grupo': taller.valores(evento)['grupo'] or None,
        'recordatorios': {'pasos': len(estados), 'programados': estados.count(WaPasoTaller.PROGRAMADO)},
        'mensajes_grupo': WorkshopMensajeGrupo.query.filter_by(event_id=evento.id).count(),
        'tentativo': indice > 0, 'desde': dias[0].isoformat() if dias else None,
    }


def proximos(ahora=None):
    ahora = ahora or datetime.utcnow()
    c = campana.config()
    return [tarjeta(e, c, i) for i, e in enumerate(_futuros(ahora)[:PROXIMOS])]
