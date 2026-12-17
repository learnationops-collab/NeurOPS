"""Los mensajes del día de un taller (ADR-W460): los que Dari pega en los grupos y los del broadcast.

WhatsApp no deja escribir a grupos desde la API, así que el calendario del grupo es una lista: Work arma el texto
con los datos del taller, Dari lo copia, abre el grupo y lo marca enviado. Un taller sin mensajes arranca con la copia
del estándar (`event_id` vacío); «Guardar como estándar» lo reemplaza, como el flujo del broadcast (ADR-W259).

El broadcast a los leads de talleres anteriores sigue en su herramienta («Broadcast del taller»): acá solo se ve qué
pasos salen cada día y el tope de envíos de hoy.
"""
import re
from datetime import datetime

from app import db
from app.models import WorkshopMensajeGrupo
from app.services.workshop_agenda_service import DatoInvalido

HORA = re.compile(r'^([01]\d|2[0-3]):[0-5]\d$')
MAX_MENSAJES = 40
LARGO_TITULO = 80
LARGO_TEXTO = 4000
DIAS_MIN, DIAS_MAX = -14, 7

# Con lo que arranca el primer taller si todavía no hay estándar: el esqueleto del mockup, sin texto (lo escribe el
# equipo y lo guarda como estándar).
INICIAL = (
    (-5, '09:00', 'nuevos', 'Bienvenida y qué van a aprender'),
    (-4, '13:00', 'ambos', 'Pregunta de calentamiento'),
    (-3, '19:30', 'ambos', 'Recordatorio de fecha y hora'),
    (-1, '19:30', 'ambos', 'Mañana es el taller'),
    (0, '12:30', 'ambos', 'En una hora empezamos'),
    (0, '13:25', 'ambos', 'Link del Meet: entren ahora'),
)


def _de(event_id):
    filtro = (WorkshopMensajeGrupo.event_id.is_(None) if event_id is None
              else WorkshopMensajeGrupo.event_id == event_id)
    return (WorkshopMensajeGrupo.query.filter(filtro)
            .order_by(WorkshopMensajeGrupo.dias, WorkshopMensajeGrupo.hora, WorkshopMensajeGrupo.orden).all())


def _copia(m, event_id):
    return WorkshopMensajeGrupo(event_id=event_id, orden=m.orden, dias=m.dias, hora=m.hora, grupo=m.grupo,
                                titulo=m.titulo, texto=m.texto)


def mensajes_de(evento):
    """Los mensajes al grupo del taller; la primera vez, la copia del estándar (o el esqueleto inicial). Commitea."""
    propios = _de(evento.id)
    if propios:
        return propios
    base = _de(None)
    if base:
        nuevos = [_copia(m, evento.id) for m in base]
    else:
        nuevos = [WorkshopMensajeGrupo(event_id=evento.id, orden=i, dias=d, hora=h, grupo=g, titulo=t, texto='')
                  for i, (d, h, g, t) in enumerate(INICIAL)]
    db.session.add_all(nuevos)
    db.session.commit()
    return _de(evento.id)


def _minutos_locales(utc):
    import pytz
    local = pytz.UTC.localize(utc).astimezone(pytz.timezone('America/Argentina/Buenos_Aires'))
    return local.hour * 60 + local.minute


def correr(mensajes, minutos):
    """Corre la hora de cada mensaje `minutos` (si pasa de medianoche cambia de día). No commitea."""
    for m in mensajes:
        h, mi = (int(x) for x in m.hora.split(':'))
        total = h * 60 + mi + minutos
        m.dias += total // 1440
        m.hora = f'{(total % 1440) // 60:02d}:{total % 60:02d}'
    return len(mensajes)


def seguir_inicio(evento, antes):
    """Los mensajes del día del taller que no salieron siguen a su hora de inicio (ADR-W591): si el vivo pasa de las
    13:30 a las 17:00, el link «15 min antes» pasa de las 13:15 a las 16:45. Los de días anteriores quedan. No commitea."""
    if not antes or not evento.inicio_at or not evento.id:
        return 0
    minutos = _minutos_locales(evento.inicio_at) - _minutos_locales(antes)
    if not minutos:
        return 0
    return correr(WorkshopMensajeGrupo.query.filter_by(event_id=evento.id, dias=0, enviado_at=None).all(), minutos)


def _fila_valida(fila, i):
    titulo = str(fila.get('titulo') or '').strip()
    if not titulo:
        raise DatoInvalido(f'Al mensaje {i + 1} le falta el título')
    hora = str(fila.get('hora') or '').strip()
    if not HORA.match(hora):
        raise DatoInvalido(f'La hora del mensaje «{titulo}» no es válida (HH:MM)')
    try:
        dias = int(fila.get('dias', 0))
    except (TypeError, ValueError):
        raise DatoInvalido(f'El día del mensaje «{titulo}» no es válido')
    if not DIAS_MIN <= dias <= DIAS_MAX:
        raise DatoInvalido(f'El mensaje «{titulo}» va entre {-DIAS_MIN} días antes y {DIAS_MAX} después del taller')
    grupo = fila.get('grupo') or 'ambos'
    if grupo not in WorkshopMensajeGrupo.GRUPOS:
        raise DatoInvalido(f'El grupo del mensaje «{titulo}» no es válido')
    texto = str(fila.get('texto') or '')
    if len(texto) > LARGO_TEXTO:
        raise DatoInvalido(f'El texto de «{titulo}» es demasiado largo')
    return {'titulo': titulo[:LARGO_TITULO], 'hora': hora, 'dias': dias, 'grupo': grupo, 'texto': texto}


def guardar(evento, filas):
    """Reemplaza la lista del taller por `filas` ([{id?, titulo, dias, hora, grupo, texto}]); lo ya enviado de un
    mensaje que sigue queda enviado. Commitea."""
    if not isinstance(filas, list):
        raise DatoInvalido('Llegó una lista de mensajes inválida')
    if len(filas) > MAX_MENSAJES:
        raise DatoInvalido(f'Son hasta {MAX_MENSAJES} mensajes por taller')
    limpias = [(f.get('id'), _fila_valida(f, i)) for i, f in enumerate(filas)]
    actuales = {m.id: m for m in _de(evento.id)}
    seguidos = set()
    for orden, (mid, datos) in enumerate(limpias):
        m = actuales.get(mid) if mid else None
        if m is None:
            m = WorkshopMensajeGrupo(event_id=evento.id)
            db.session.add(m)
        else:
            seguidos.add(m.id)
        for k, v in datos.items():
            setattr(m, k, v)
        m.orden = orden
    for mid, m in actuales.items():
        if mid not in seguidos:
            db.session.delete(m)
    db.session.commit()
    return _de(evento.id)


def guardar_como_estandar(evento):
    """Los mensajes del taller pasan a ser con los que arranca cada taller nuevo. Commitea."""
    for m in _de(None):
        db.session.delete(m)
    db.session.flush()
    propios = _de(evento.id)
    db.session.add_all([_copia(m, None) for m in propios])
    db.session.commit()
    return len(propios)


def marcar(mensaje, enviado, usuario_id):
    mensaje.enviado_at = datetime.utcnow() if enviado else None
    mensaje.enviado_por_id = usuario_id if enviado else None
    db.session.commit()


def broadcast_de(evento):
    """Los pasos del broadcast del taller con su momento, y el tope de envíos de hoy. Sin plan, pasos vacíos."""
    from app.whatsapp import envios, taller

    plan = taller.plan_de(evento, crear=False)
    pasos = []
    if plan:
        for p in plan.pasos:
            cuando = taller.momento(p, evento)
            pasos.append({'id': p.id, 'nombre': p.nombre or p.plantilla or 'Mensaje', 'estado': p.estado,
                          'tipo': p.tipo, 'a_quien': p.a_quien, 'momento': taller._iso(cuando)})
    return {
        'pasos': pasos,
        'etiqueta': plan.etiqueta if plan else taller.etiqueta_de(evento),
        'hoy': {'usados': envios.usados_hoy(datetime.utcnow()), 'tope': envios.TOPE_DIARIO},
    }


def a_json(evento):
    from app.whatsapp import taller

    v = taller.valores(evento)
    return {
        'mensajes': [m.to_dict() for m in mensajes_de(evento)],
        # Lo que reemplaza {fecha}, {hora}, {meet} y {grupo} al copiar (el grupo, el de cada mensaje).
        'variables': {'fecha': v['fecha'], 'hora': v['hora'], 'meet': v['meet'],
                      'nuevos': evento.whatsapp_url or '', 'antiguos': evento.whatsapp_url_antiguos or ''},
        'broadcast': broadcast_de(evento),
        'fecha': evento.date.isoformat(),
    }
