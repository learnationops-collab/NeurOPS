"""Los avisos del taller en la campanita (súper plan Fase 4, ADR-W558). Reemplazan las tareas de Leadership de mensajes.

  · A Dari (rol `workshop`), a la hora de cada mensaje del grupo que no tildó: abre «Workshop de la semana», donde
    está «Copiar y abrir» y la tilde.
  · A Dari, una vez por día desde 3 días antes del taller: los grupos que faltan (nuevos, antiguos y los de cada
    conjunto de anuncios activo), si las landings mandan al grupo de un taller anterior y si la campaña está frenada.
  · A los admin, una vez por anuncio: un anuncio activo creado en la última semana que quedó sin embudo.

Cada aviso lleva su `clave` en el payload y no se repite (se mira en los avisos de los últimos días).
"""
import logging
from datetime import datetime, timedelta

from app import db
from app.models import Notification, WorkshopEvent
from app.services import avisos_service

logger = logging.getLogger(__name__)

ORIGEN = 'workshop'
ROL = 'workshop'
DIAS_ANTES_GRUPOS = 3
TARDE_MENSAJE = timedelta(hours=1)  # pasada la hora por más que esto, ya no se avisa
DIAS_ANUNCIO = 7
HORAS_ALERTAS = range(9, 21)  # de Argentina: una alerta no despierta a nadie


def _claves_recientes(ahora):
    filas = (db.session.query(Notification.payload)
             .filter(Notification.origen == ORIGEN, Notification.created_at >= ahora - timedelta(days=DIAS_ANUNCIO + 1))
             .all())
    return {(p or {}).get('clave') for (p,) in filas} - {None}


def _avisar(dadas, clave, tipo, destino, asunto, texto, evento=None):
    if clave in dadas:
        return 0
    avisos_service.avisar(tipo, *destino, asunto, texto, origen=ORIGEN, origen_id=evento.id if evento else None,
                          payload={'clave': clave})
    dadas.add(clave)
    return 1


def _mensajes(evento, ahora, dadas):
    from app.services import workshop_mensajes_service

    n = 0
    for m in workshop_mensajes_service.mensajes_de(evento):
        if m.enviado_at:
            continue
        hh, mm = (int(x) for x in m.hora.split(':'))
        local = datetime.combine(evento.date + timedelta(days=m.dias), datetime.min.time()).replace(hour=hh, minute=mm)
        momento = _a_utc(local)
        if momento <= ahora < momento + TARDE_MENSAJE:
            grupo = {'nuevos': 'al grupo nuevo', 'antiguos': 'al grupo de antiguos'}.get(m.grupo, 'a los dos grupos')
            n += _avisar(dadas, f'msg:{m.id}:{evento.id}', 'taller_mensaje_grupo', avisos_service.destino([ROL]),
                         f'Mensaje al grupo: {m.titulo}'[:100],
                         f'Toca mandarlo {grupo} ({m.hora}). Abrí Workshop de la semana: «Copiar y abrir» y tildalo.',
                         evento)
    return n


def _a_utc(local):
    from app.whatsapp.taller import ZONA
    from zoneinfo import ZoneInfo

    return local.replace(tzinfo=ZONA).astimezone(ZoneInfo('UTC')).replace(tzinfo=None)


def _dia_local(ahora):
    from app.whatsapp.taller import ZONA
    from zoneinfo import ZoneInfo

    return ahora.replace(tzinfo=ZoneInfo('UTC')).astimezone(ZONA).date()


def _hora_local(ahora):
    from app.whatsapp.taller import ZONA
    from zoneinfo import ZoneInfo

    return ahora.replace(tzinfo=ZoneInfo('UTC')).astimezone(ZONA).hour


def _faltantes(evento, ahora, dadas):
    from app.services import workshop_dari_service, workshop_grupos_service
    from app.services.workshop_semana_service import _grupos_que_faltan
    from app.whatsapp import campana

    hoy = _dia_local(ahora)
    if (evento.date - hoy).days > DIAS_ANTES_GRUPOS or _hora_local(ahora) not in HORAS_ALERTAS:
        return 0
    faltan = []
    if not evento.whatsapp_url:
        faltan.append('el grupo nuevo')
    if not evento.whatsapp_url_antiguos:
        faltan.append('el grupo de antiguos')
    conjuntos = _grupos_que_faltan(evento, workshop_grupos_service.conjuntos_disponibles())
    if conjuntos:
        faltan.append(f'{len(conjuntos)} grupo{"s" if len(conjuntos) > 1 else ""} de conjuntos de anuncios')
    alertas = []
    if faltan:
        alertas.append('Faltan ' + ', '.join(faltan[:-1]) + (' y ' if len(faltan) > 1 else '') + faltan[-1] + '.')
    landing = workshop_dari_service.landings(ahora)
    if landing.get('estado') == 'heredado':
        de = landing['heredado_de']
        alertas.append(f'Las landings mandan al grupo del taller del {de[8:10]}/{de[5:7]}.')
    c = campana.config()
    if c.activa:
        motivo = campana.falta_para_salir(c, evento)
        if motivo:
            alertas.append(f'La campaña de invitaciones está frenada: {motivo.lower()}.')
    if not alertas:
        return 0
    return _avisar(dadas, f'alerta:{evento.id}:{hoy.isoformat()}', 'taller_alerta', avisos_service.destino([ROL]),
                   f'Taller del {evento.date:%d/%m}: falta algo', ' '.join(alertas), evento)


def _anuncios(ahora, dadas):
    from app.models.marketing import MetaAnuncio

    nuevos = (MetaAnuncio.query
              .filter(MetaAnuncio.embudo.is_(None), MetaAnuncio.estado == 'ACTIVE',
                      MetaAnuncio.creado_at >= ahora - timedelta(days=DIAS_ANUNCIO))
              .all())
    n = 0
    for a in nuevos:
        n += _avisar(dadas, f'anuncio:{a.meta_ad_id}', 'taller_alerta', avisos_service.destino(['admin']),
                     'Anuncio nuevo sin embudo', f'«{a.nombre}» ({a.campana}) no tiene embudo: no suma a ningún '
                     'taller ni a las métricas. Marcalo en Marketing › Anuncios.')
    return n


def vuelta(ahora=None):
    """Lo que toca avisar ahora. Devuelve cuántos avisos salieron. Commitea."""
    from app.services import workshop_dari_service

    ahora = ahora or datetime.utcnow()
    dadas = _claves_recientes(ahora)
    n = 0
    evento = workshop_dari_service.actual(ahora)
    if evento and evento.inicio_at:
        n += _mensajes(evento, ahora, dadas)
        if evento.inicio_at > ahora:
            n += _faltantes(evento, ahora, dadas)
    siguiente = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at > ahora, WorkshopEvent.id != getattr(evento, 'id', None))
                 .order_by(WorkshopEvent.inicio_at).first())
    if siguiente:  # los mensajes de bienvenida del siguiente arrancan antes de que termine este
        n += _mensajes(siguiente, ahora, dadas)
    if _hora_local(ahora) in HORAS_ALERTAS:
        n += _anuncios(ahora, dadas)
    db.session.commit()
    return n
