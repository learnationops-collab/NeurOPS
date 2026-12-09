"""El espacio de Workshop de Dari (ADR-W460, reunión de Estrategia del 07/12/2026).

Mario: «lo que se pueda cargar solo, que se cargue solo; lo que se cargue a mano, a mano». Acá se arma lo que ve
Dari de un taller:

  · El taller de la semana siguiente se crea solo (misma hora de Argentina, mismo Meet) apenas se mira el actual.
  · Dos grupos de WhatsApp: el de leads nuevos (`whatsapp_url`, el que reciben las landings) y el de antiguos
    (`whatsapp_url_antiguos`, al que lleva el broadcast). Meta cuenta clics en «unirme», no quién entra: si al grupo
    nuevo solo llega gente de Meta, miembros contra clics da el costo por lead real.
  · El control de las landings: a qué grupo manda hoy cada una (las landings leen el grupo de Work).
  · Los conteos del vivo (en el grupo, show up, inicio y fin del pitch), que solo se ven en la clase, con su hora.
"""
from datetime import datetime, timedelta

import pytz
from sqlalchemy.exc import IntegrityError

from app import db
from app.models import WorkshopEvent
from app.services import workshop_meta_service
from app.services.workshop_agenda_service import DatoInvalido, nombre_por_defecto

TZ = pytz.timezone('America/Argentina/Buenos_Aires')
# Hasta cuándo un taller sigue siendo «el de ahora» después de empezar (el vivo dura unas 2 h).
DURACION = timedelta(hours=3)
# Las landings pasan al taller siguiente a los 30 minutos de empezar (ver `workshop_agenda_service`).
CAMBIO_LANDING = timedelta(minutes=30)
CONTEOS_VIVO = ('whatsapp_leads', 'show_up', 'pitch_leads', 'pitch_final_leads')
MAX_CONTEO = 100000
TALLERES_LISTA = 8


def _iso(momento):
    return momento.isoformat() + 'Z' if momento else None


def actual(ahora=None):
    """El taller que Dari está preparando o dando: el primero que no terminó; si no hay, el último."""
    ahora = ahora or datetime.utcnow()
    evento = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at.isnot(None), WorkshopEvent.inicio_at >= ahora - DURACION)
              .order_by(WorkshopEvent.inicio_at).first())
    return evento or WorkshopEvent.query.order_by(WorkshopEvent.date.desc()).first()


def asegurar_siguiente(evento):
    """Crea el taller de la semana siguiente si no hay ninguno después de `evento`: misma hora de reloj en Argentina,
    mismo Meet y mismo tipo; los grupos no (cada taller tiene los suyos). Commitea; None si no hizo falta."""
    if not evento or not evento.inicio_at:
        return None
    if WorkshopEvent.query.filter(WorkshopEvent.date > evento.date).first():
        return None
    local = pytz.UTC.localize(evento.inicio_at).astimezone(TZ).replace(tzinfo=None) + timedelta(days=7)
    nuevo = WorkshopEvent(
        date=local.date(), name=nombre_por_defecto(local.date()),
        inicio_at=TZ.localize(local).astimezone(pytz.UTC).replace(tzinfo=None),
        meet_url=evento.meet_url, tipo=evento.tipo,
    )
    try:
        db.session.add(nuevo)
        db.session.flush()
        # Su inversión de Meta y la del actual, cuya ventana ahora termina en este.
        workshop_meta_service.recalcular()
        db.session.commit()
    except IntegrityError:
        # Otro pedido lo creó en el mismo momento.
        db.session.rollback()
        return None
    return nuevo


def _destino_de_landings(ahora):
    """El taller al que mandan hoy las landings y el grupo efectivo (heredado del anterior si no tiene)."""
    eventos = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at.isnot(None))
               .order_by(WorkshopEvent.inicio_at).all())
    link, de = None, None
    for ev in eventos:
        if ev.whatsapp_url:
            link, de = ev.whatsapp_url, ev
        if ev.inicio_at >= ahora - CAMBIO_LANDING:
            return ev, link, de
    return None, link, de


def landings(ahora=None):
    """Adónde manda cada landing de Meta hoy. `estado`: 'ok' (el taller tiene su grupo nuevo), 'heredado' (usa el
    del taller `heredado_de`: hay que cargar el link) o 'sin_grupo'. Cada conjunto activo dice si va a su grupo propio
    (ADR-W152) o al grupo nuevo."""
    from app.services import workshop_grupos_service

    ahora = ahora or datetime.utcnow()
    destino, link, de = _destino_de_landings(ahora)
    if destino is None:
        return {'taller': None, 'estado': 'sin_taller', 'conjuntos': []}
    if destino.whatsapp_url:
        estado = 'ok'
    else:
        estado = 'heredado' if link else 'sin_grupo'
    propios = {g.conjunto_id: g for g in destino.grupos if g.conjunto_id}
    conjuntos = []
    for c in workshop_grupos_service.conjuntos_disponibles():
        if not c['activo']:
            continue
        grupo = propios.get(c['id'])
        conjuntos.append({'id': c['id'], 'nombre': c['nombre'], 'landing': c['landing'],
                          'grupo': grupo.nombre if grupo else None})
    return {
        'taller': {'id': destino.id, 'fecha': destino.date.isoformat(), 'nombre': destino.name},
        'estado': estado, 'link': link,
        'heredado_de': de.date.isoformat() if de and de.id != destino.id else None,
        'mismo_link': bool(destino.whatsapp_url and destino.whatsapp_url == destino.whatsapp_url_antiguos),
        'conjuntos': conjuntos,
    }


def _vecinos(evento):
    """Los talleres para elegir: los últimos `TALLERES_LISTA` hasta el siguiente al de ahora, el más nuevo primero."""
    filas = (WorkshopEvent.query.filter(WorkshopEvent.date <= evento.date + timedelta(days=7))
             .order_by(WorkshopEvent.date.desc()).limit(TALLERES_LISTA).all())
    return [e.to_dict() for e in filas]


def estado(evento, ahora=None):
    """Todo lo que ve Dari del taller `evento`."""
    ahora = ahora or datetime.utcnow()
    siguiente = (WorkshopEvent.query.filter(WorkshopEvent.date > evento.date)
                 .order_by(WorkshopEvent.date).first())
    aplicaron = evento.aplicaciones_form or 0
    agendaron = evento.agendas_exitosas or 0
    return {
        'taller': evento.to_dict(),
        'siguiente': {'id': siguiente.id, 'fecha': siguiente.date.isoformat()} if siguiente else None,
        'talleres': _vecinos(evento),
        'landings': landings(ahora),
        'agendas': {'aplicaron': aplicaron, 'agendaron': agendaron, 'camino': max(aplicaron - agendaron, 0),
                    'actualizado': _iso(evento.synced_at)},
        'ahora': _iso(ahora),
    }


def guardar_datos(evento, data):
    """Hora, Meet y los dos grupos (lo que Dari carga a mano). No commitea."""
    from app.services import workshop_agenda_service

    permitidos = {k: data[k] for k in ('inicio_at', 'meet_url', 'whatsapp_url', 'whatsapp_url_antiguos') if k in data}
    if not permitidos:
        raise DatoInvalido('No llegó nada para guardar')
    zona = workshop_agenda_service.zona(data.get('zona'), TZ.zone)
    workshop_agenda_service.aplicar_agenda(evento, permitidos, zona)
    if 'inicio_at' in permitidos and evento.inicio_at:
        dia = workshop_agenda_service.dia_local(evento.inicio_at, TZ)
        otro = WorkshopEvent.query.filter(WorkshopEvent.date == dia, WorkshopEvent.id != evento.id).first()
        if otro:
            raise DatoInvalido(f'Ya hay un taller el {dia.strftime("%d/%m")}')
        evento.date = dia


def anotar_conteo(evento, campo, valor, ahora=None):
    """Un conteo del vivo con la hora en que se anotó. No commitea."""
    if campo not in CONTEOS_VIVO:
        raise DatoInvalido('Ese conteo no existe')
    try:
        valor = int(valor)
    except (TypeError, ValueError):
        raise DatoInvalido('El conteo tiene que ser un número')
    if not 0 <= valor <= MAX_CONTEO:
        raise DatoInvalido('El conteo no es válido')
    setattr(evento, campo, valor)
    horas = dict(evento.vivo_horas or {})
    horas[campo] = _iso(ahora or datetime.utcnow())
    evento.vivo_horas = horas
