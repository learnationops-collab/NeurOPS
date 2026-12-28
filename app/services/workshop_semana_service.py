"""«Workshop de la semana» (súper plan de workshops, Fase 1; mockup `docs/mockups/workshop-semana/`).

La herramienta de Dari es una sola pantalla: el taller de esta semana. Acá se arma lo que no son los mensajes del grupo
(esos siguen en `workshop_mensajes_service.a_json`, que también trae los recordatorios privados):

  · cómo viene el taller: landing, anuncios de Meta, campaña a antiguos, grupos, Meet y recordatorios;
  · los grupos de conjuntos de anuncios activos que todavía no tienen grupo (una tarea de «Hoy te toca»);
  · el siguiente taller (lo crea `talleres_auto`; a Dari solo le falta pegar su grupo);
  · el historial de talleres que ya pasaron, con sus números.
"""
from datetime import datetime

from app.models import WorkshopEvent
from app.services import workshop_dari_service, workshop_grupos_service, workshop_link_service
from app.services.workshop_agenda_service import DatoInvalido
from app.whatsapp import campana, taller, talleres_auto

HISTORIAL = 16


def _campana(evento, ahora):
    """La campaña a antiguos si apunta a este taller (si no, todavía no arrancó para él)."""
    resumen = campana.resumen(ahora)
    datos = resumen.get('taller')
    activa = resumen['config']['activa']
    if not datos or datos['id'] != evento.id:
        return {'activa': activa, 'de_este': False}
    hoy = taller._local(ahora).date().isoformat()
    de_hoy = next((d for d in datos['calendario'] if d['dia'] == hoy), None)
    return {
        'activa': activa, 'de_este': True, 'falta': datos['falta'], 'plantilla': datos['plantilla'],
        'invitados': datos['invitados'], 'faltan': datos['faltan'], 'sumaron': datos['sumaron'],
        'hoy': de_hoy, 'proxima': datos['proxima'], 'ultima': datos['ultima'], 'calendario': datos['calendario'],
    }


def _recordatorios(evento):
    plan = taller.plan_de(evento, crear=False)
    estados = [p.estado for p in plan.pasos] if plan else []
    return {'total': len(estados), 'programados': estados.count('programado'), 'salieron': estados.count('lanzado')}


def _grupos_que_faltan(evento, conjuntos):
    """Los conjuntos de anuncios activos sin grupo propio en este taller."""
    propios = {g.conjunto_id for g in evento.grupos if g.conjunto_id}
    return [{'id': c['id'], 'nombre': c['nombre']} for c in conjuntos if c['activo'] and c['id'] not in propios]


def _siguiente(evento):
    sig = WorkshopEvent.query.filter(WorkshopEvent.date > evento.date).order_by(WorkshopEvent.date).first()
    if sig is None:
        return None
    return {'id': sig.id, 'fecha': sig.date.isoformat(), 'inicio_at': taller._iso(sig.inicio_at),
            'whatsapp_url': sig.whatsapp_url, 'whatsapp_url_antiguos': sig.whatsapp_url_antiguos,
            'listo': bool(sig.whatsapp_url and sig.inicio_at), 'meet': bool(sig.meet_url)}


def historial(evento):
    filas = (WorkshopEvent.query.filter(WorkshopEvent.date < evento.date)
             .order_by(WorkshopEvent.date.desc()).limit(HISTORIAL).all())
    # Entero: el análisis de cada uno (embudo, costos y ROAS) sale de estos mismos datos.
    return [e.to_dict() for e in filas]


def estado(evento, ahora=None, usuario=None):
    """Todo lo que ve Dari de la semana del taller `evento`."""
    from app.services import extension_reglas, extension_service
    ahora = ahora or datetime.utcnow()
    conjuntos = workshop_grupos_service.conjuntos_disponibles()
    activos = [c for c in conjuntos if c['activo']]
    return {
        'taller': evento.to_dict(),
        'landings': workshop_dari_service.landings(ahora),
        'links_agenda': workshop_link_service.links(evento),
        'meta': {'conjuntos': len(activos), 'inversion': round(evento.inversion_real, 2)},
        'campana': _campana(evento, ahora),
        'recordatorios': _recordatorios(evento),
        'grupos_faltan': _grupos_que_faltan(evento, conjuntos),
        'siguiente': _siguiente(evento),
        'salteadas': talleres_auto.salteadas(ahora),  # «No hay clase»: se pueden volver a poner (ADR-W688)
        # Si la extensión de quien mira está conectada (ADR-W595).
        'extension': extension_service.visto_de(usuario),
        'extension_ultima': extension_reglas.version_actual(),
        'grupos_revisar': extension_service.grupos_por_revisar(evento, ahora),
        'ahora': taller._iso(ahora),
    }


def sumar_grupo(evento, conjunto_id, url, usuario=None):
    """El grupo de un conjunto de anuncios, sin tocar los que ya tiene el taller. No commitea."""
    conjunto = next((c for c in workshop_grupos_service.conjuntos_disponibles() if c['id'] == conjunto_id), None)
    if conjunto is None:
        raise DatoInvalido('Ese conjunto de anuncios no está en Meta')
    filas = [g.to_dict() for g in evento.grupos]
    nombre = f"{(conjunto['nombre'] or 'Conjunto')[:60]} {evento.date.strftime('%d/%m')}"
    filas.append({'nombre': nombre, 'whatsapp_url': url, 'conjunto_id': conjunto_id})
    workshop_grupos_service.guardar(evento, {'grupos': filas}, usuario)
