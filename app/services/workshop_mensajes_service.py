"""Los mensajes del día de un taller (ADR-W460): los que Dari pega en los grupos y los del broadcast.

WhatsApp no deja escribir a grupos desde la API, así que el calendario del grupo es una lista: Work arma el texto
con los datos del taller, Dari lo copia, abre el grupo y lo marca enviado. Un taller sin mensajes arranca con la copia
del estándar (`event_id` vacío); «Guardar como estándar» lo reemplaza, como el flujo del broadcast (ADR-W259).

El broadcast a los leads de talleres anteriores sigue en su herramienta («Broadcast del taller»): acá solo se ve qué
pasos salen cada día y el tope de envíos de hoy.
"""
import re
from datetime import datetime, timedelta

from app import db
from app.models import WorkshopEvent, WorkshopMensajeGrupo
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
        m.dias, m.hora = _corrido(m.dias, m.hora, minutos)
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


def _poner(m, datos):
    """Cambia un mensaje. Si cambia lo que se había dado por bueno («Está bien»), hay que volver a mirarlo (ADR-W688)."""
    if any(getattr(m, k) != datos[k] for k in ('texto', 'dias', 'hora') if k in datos):
        m.revisado = False
    for k, v in datos.items():
        setattr(m, k, v)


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
        _poner(m, datos)
        m.orden = orden
    for mid, m in actuales.items():
        if mid not in seguidos:
            db.session.delete(m)
    db.session.commit()
    return _de(evento.id)


def sumar(evento, datos):
    """Suma un mensaje a este taller, sin tocar los demás. Devuelve el nuevo. Commitea."""
    limpio = _fila_valida(datos if isinstance(datos, dict) else {}, 0)
    actuales = mensajes_de(evento)
    if len(actuales) >= MAX_MENSAJES:
        raise DatoInvalido(f'Son hasta {MAX_MENSAJES} mensajes por taller')
    nuevo = WorkshopMensajeGrupo(event_id=evento.id, orden=max((m.orden or 0 for m in actuales), default=-1) + 1, **limpio)
    db.session.add(nuevo)
    db.session.commit()
    return nuevo


def _corrido(dias, hora, minutos):
    h, mi = (int(x) for x in hora.split(':'))
    total = h * 60 + mi + minutos
    return dias + total // 1440, f'{(total % 1440) // 60:02d}:{total % 60:02d}'


def _iguales(mensaje):
    """Las copias del mismo mensaje en el estándar y en los talleres que siguen, sin las que ya salieron. Las copias no
    guardan de cuál vienen: es el mismo si se llama igual."""
    de = db.session.get(WorkshopEvent, mensaje.event_id)
    futuros = [i for i, in db.session.query(WorkshopEvent.id).filter(WorkshopEvent.date > de.date)]
    return (WorkshopMensajeGrupo.query
            .filter(WorkshopMensajeGrupo.titulo == mensaje.titulo, WorkshopMensajeGrupo.enviado_at.is_(None),
                    db.or_(WorkshopMensajeGrupo.event_id.is_(None), WorkshopMensajeGrupo.event_id.in_(futuros))).all())


def editar(mensaje, datos, todas=False):
    """Cambia un mensaje en este taller o, con `todas`, también en el estándar y en los talleres que siguen. Ahí la hora
    se corre lo mismo que se corrió acá, porque cada taller puede empezar a otra hora. Devuelve en cuántos otros
    lugares cambió. Commitea."""
    limpio = _fila_valida({**mensaje.to_dict(), **datos}, 0)
    h0, h1 = ([int(x) for x in h.split(':')] for h in (mensaje.hora, limpio['hora']))
    minutos = (limpio['dias'] - mensaje.dias) * 1440 + (h1[0] - h0[0]) * 60 + h1[1] - h0[1]
    otros = _iguales(mensaje) if todas else []
    for m in otros:
        dias, hora = _corrido(m.dias, m.hora, minutos)
        if not DIAS_MIN <= dias <= DIAS_MAX:
            raise DatoInvalido('Con ese cambio el mensaje queda demasiado lejos de otro taller')
        _poner(m, {**limpio, 'dias': dias, 'hora': hora})
    _poner(mensaje, limpio)
    db.session.commit()
    return len(otros)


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


def dar_por_bueno(mensaje, si):
    """«Está bien»: el aviso de ese mensaje (la hora no coincide, le falta algo) ya se miró. Commitea."""
    mensaje.revisado = bool(si)
    db.session.commit()


def _botones(lotes):
    """{lote: {se_anotaron, bajas}}: qué tocó o escribió primero cada uno que respondió (ADR-W657)."""
    from app.models.whatsapp import WaEnvio
    from app.whatsapp import audiencia
    salida = {}
    if not lotes:
        return salida
    for lote, texto, n in (db.session.query(WaEnvio.lote, WaEnvio.respuesta, db.func.count(WaEnvio.id))
                           .filter(WaEnvio.lote.in_(lotes), WaEnvio.respuesta.isnot(None))
                           .group_by(WaEnvio.lote, WaEnvio.respuesta)):
        clave = 'se_anotaron' if texto in audiencia.ANOTARSE else 'bajas' if audiencia.es_baja(texto) else None
        if clave:
            fila = salida.setdefault(lote, {'se_anotaron': 0, 'bajas': 0})
            fila[clave] += n
    return salida


def _invitaciones(evento):
    """La invitación de la campaña como filas de la misma tabla: las tandas que salieron y los días que faltan."""
    from app.models.whatsapp_campana import WaCampana, WaCampanaTanda
    from app.whatsapp import campana, taller
    tandas = WaCampanaTanda.query.filter_by(event_id=evento.id).order_by(WaCampanaTanda.dia).all()
    lotes = [t.lote for t in tandas]
    conteos, botones = taller._conteos(lotes), _botones(lotes)
    filas = [{'id': f'c{t.id}', 'nombre': 'Invitación a la lista', 'estado': 'lanzado', 'tipo': 'plantilla',
              'a_quien': 'lista', 'momento': taller._iso(t.creado_en), 'por_estado': conteos.get(t.lote, {}),
              **botones.get(t.lote, {})} for t in tandas]
    c = WaCampana.query.first()
    if c is None or not c.activa or not evento.inicio_at:
        return filas
    ahora, hechos = datetime.utcnow(), {t.dia for t in tandas}
    for dia in campana.dias_de(c, evento):
        hora, minuto = (int(x) for x in c.hora.split(':'))
        cuando = (datetime(dia.year, dia.month, dia.day, hora, minuto, tzinfo=campana.ZONA)
                  .astimezone(campana.UTC).replace(tzinfo=None))
        if dia not in hechos and cuando > ahora:
            filas.append({'id': f'd{dia.isoformat()}', 'nombre': 'Invitación a la lista', 'estado': 'programado',
                          'tipo': 'plantilla', 'a_quien': 'lista', 'momento': taller._iso(cuando), 'por_estado': {}})
    return filas


def broadcast_de(evento):
    """Los pasos del broadcast del taller y la invitación de la campaña, con su momento y sus resultados, y el tope de
    envíos de hoy. Sin plan, solo la invitación."""
    from app.whatsapp import envios, taller

    plan = taller.plan_de(evento, crear=False)
    pasos = _invitaciones(evento)
    if plan:
        lotes = [p.lote for p in plan.pasos if p.lote]
        conteos, botones = taller._conteos(lotes), _botones(lotes)
        for p in plan.pasos:
            cuando = taller.momento(p, evento)
            pasos.append({'id': p.id, 'nombre': p.nombre or p.plantilla or 'Mensaje', 'estado': p.estado,
                          'tipo': p.tipo, 'a_quien': p.a_quien, 'momento': taller._iso(cuando),
                          'por_estado': conteos.get(p.lote, {}) if p.lote else {},
                          **botones.get(p.lote, {})})
    return {
        'pasos': pasos,
        'etiqueta': plan.etiqueta if plan else taller.etiqueta_de(evento),
        'hoy': {'usados': envios.usados_hoy(datetime.utcnow()), 'tope': envios.TOPE_DIARIO},
    }


# Los países de los grupos, con el mismo orden que ya usaba el recordatorio escrito a mano.
PAISES_HORAS = (
    ('America/Argentina/Buenos_Aires', '🇦🇷'), ('America/Santiago', '🇨🇱'), ('America/Montevideo', '🇺🇾'),
    ('America/Caracas', '🇻🇪'), ('America/La_Paz', '🇧🇴'), ('America/Bogota', '🇨🇴'), ('America/Lima', '🇵🇪'),
    ('America/Guayaquil', '🇪🇨'), ('America/Panama', '🇵🇦'), ('America/Mexico_City', '🇲🇽'),
    ('America/Guatemala', '🇬🇹'), ('America/Costa_Rica', '🇨🇷'),
)


def link_de_la_clase(evento):
    """Cuántas veces se abrió /crear-evento/ y se tocó el botón del calendario para esta clase: desde la anterior hasta 3 h
    después de empezar (ADR-W663). Son veces, no personas: la página no sabe quién la abre."""
    from app.api.metrics import EVENTO_CLIC_CALENDARIO, EVENTO_VISITA
    from app.models import LandingTracking, WorkshopEvent

    if not evento.inicio_at:
        return None
    margen = timedelta(hours=3)
    anterior = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at < evento.inicio_at)
                .order_by(WorkshopEvent.inicio_at.desc()).first())
    desde = anterior.inicio_at + margen if anterior else evento.inicio_at - timedelta(days=7)
    visitas, calendario = db.session.query(
        db.func.count(db.case((LandingTracking.evento == EVENTO_VISITA, 1))),
        db.func.count(db.case((LandingTracking.evento == EVENTO_CLIC_CALENDARIO, 1))),
    ).filter(
        LandingTracking.page_path.like('/crear-evento%'),
        LandingTracking.created_at >= desde, LandingTracking.created_at < evento.inicio_at + margen,
    ).one()
    return {'visitas': visitas, 'calendario': calendario}


def horas_por_pais(evento):
    """{horas}: «14:30 🇦🇷 🇨🇱 🇺🇾 · 13:30 🇻🇪 🇧🇴 · …», para no escribir las horas a mano (ADR-W650)."""
    import pytz
    if not evento.inicio_at:
        return ''
    utc = pytz.UTC.localize(evento.inicio_at)
    por_hora = {}
    for zona, bandera in PAISES_HORAS:
        por_hora.setdefault(utc.astimezone(pytz.timezone(zona)).strftime('%H:%M'), []).append(bandera)
    return ' · '.join(f"{hora} {' '.join(banderas)}" for hora, banderas in por_hora.items())


def a_json(evento):
    from app.services.workshop_link_service import codigo
    from app.whatsapp import taller

    v = taller.valores(evento)
    return {
        'mensajes': [m.to_dict() for m in mensajes_de(evento)],
        # Lo que reemplaza {fecha}, {hora}, {meet} y {grupo} al copiar (el grupo, el de cada mensaje).
        'variables': {'fecha': v['fecha'], 'hora': v['hora'], 'horas': horas_por_pais(evento), 'meet': v['meet'],
                      'nuevos': evento.whatsapp_url or '', 'antiguos': evento.whatsapp_url_antiguos or '',
                      # El link de agenda sale con el código de este taller (ADR-W683).
                      'codigo': codigo(evento.id)},
        'broadcast': broadcast_de(evento),
        'link_clase': link_de_la_clase(evento),
        'fecha': evento.date.isoformat(),
    }
