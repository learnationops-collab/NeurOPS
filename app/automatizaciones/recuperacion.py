"""Recuperar los DMs que Meta no mandó por el webhook (22/10/2026).

Con varias apps en la cuenta (ManyChat, Kommo), Meta a veces no le avisa a esta app de un DM: ni por
`messaging` ni por `standby`. Visto el 21-22/10: leads que tocaron el anuncio y nunca recibieron la
tarjeta. Cada RECUPERAR_CADA se piden a la API las conversaciones recientes y cada DM de un lead que
no esté en `ig_mensajes` se guarda como un evento más del webhook (`tipos='recuperado'`). El motor lo
procesa igual que a los demás; si el webhook llega tarde, el `mid` repetido se ignora (motor.py).

No trae el anuncio de Meta (`referral`): la API de conversaciones no lo da.
"""
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy.exc import IntegrityError

from app import db
from app.automatizaciones import guia_avance, perfil
from app.automatizaciones.modelos import IgContacto, IgMensaje
from app.automatizaciones.motor import Motor
from app.automatizaciones.nucleo import eventos as ev
from app.models.instagram import InstagramWebhookEvento

logger = logging.getLogger(__name__)

RECUPERAR_CADA = timedelta(seconds=60)
# Solo DMs recientes: más viejos ya no se contestan (ANTIGUEDAD_MAXIMA en servicio.py).
VENTANA = timedelta(minutes=15)
MISMO_MENSAJE = timedelta(seconds=5)
# Tras un corte: hasta dónde se busca lo que no llegó.
HASTA_ATRAS = timedelta(hours=24)
_arranque = datetime.utcnow()  # un deploy no es un corte: el hueco se mide con lo que recibió el servidor

_ultima = None


def _momento(texto):
    """'2026-10-22T13:07:01+0000' → datetime UTC naive. None si no se entiende."""
    try:
        return datetime.strptime(texto, '%Y-%m-%dT%H:%M:%S%z').astimezone(timezone.utc).replace(tzinfo=None)
    except (TypeError, ValueError):
        return None


def _payload(cuenta, igsid, mid, texto, momento):
    """Un evento con la forma del webhook, para que lo lea `nucleo/eventos.leer` sin casos especiales."""
    ms = int(momento.replace(tzinfo=timezone.utc).timestamp() * 1000)
    return {'object': 'instagram', 'recuperado': True, 'entry': [{
        'id': cuenta, 'time': ms,
        'messaging': [{'sender': {'id': igsid}, 'recipient': {'id': cuenta}, 'timestamp': ms,
                       'message': {'mid': mid, 'text': texto}}],
    }]}


def _ya_esta(igsid, texto, enviado):
    """El mismo texto del mismo contacto, a la misma hora: por si el `mid` de la API no es el del webhook."""
    return (db.session.query(IgMensaje.id).join(IgContacto, IgContacto.id == IgMensaje.contacto_id)
            .filter(IgContacto.igsid == igsid, IgMensaje.direccion == IgMensaje.ENTRANTE, IgMensaje.texto == texto,
                    IgMensaje.enviado_en.between(enviado - MISMO_MENSAJE, enviado + MISMO_MENSAJE))
            .first() is not None)


def recuperar(transporte, momento, forzar=False):
    """Guarda los DMs de leads que no llegaron por el webhook. Devuelve cuántos.
    Los de los últimos VENTANA van como eventos pendientes (el motor los contesta). Tras un corte (el
    proceso arrancó con un hueco del webhook, o pasó más de VENTANA desde la última vuelta) se mira desde ahí, con tope HASTA_ATRAS:
    lo más viejo que VENTANA se carga en el Inbox sin flujo, porque contestarlo tarde lo repetiría
    si el equipo ya escribió a mano (corte del 17/12/2026)."""
    global _ultima
    if not forzar and _ultima is not None and momento - _ultima < RECUPERAR_CADA:
        return 0
    desde = min(_ultima or _ultimo_evento_antes_de_arrancar(momento), momento - VENTANA)
    desde = max(desde, momento - HASTA_ATRAS)
    _ultima = momento
    cuenta = transporte.cuenta_id_ig()
    if not cuenta:
        return 0
    profundo = desde < momento - VENTANA
    lista = (transporte.mensajes_recientes(conversaciones=50, por_conversacion=15, desde=desde) if profundo
             else transporte.mensajes_recientes())
    motor = None
    nuevos = 0
    for m in lista:
        mid, emisor, texto = m.get('id'), (m.get('from') or {}).get('id'), m.get('message')
        enviado = _momento(m.get('created_time'))
        # Solo texto del lead: los ecos de la cuenta pausarían el bot como si escribiera el equipo.
        if not (mid and emisor and texto and enviado) or str(emisor) == cuenta or enviado < desde:
            continue
        if IgMensaje.query.filter_by(mid=mid).first() or _ya_esta(str(emisor), texto, enviado):
            continue
        payload = _payload(cuenta, str(emisor), mid, texto, enviado)
        if enviado >= momento - VENTANA:
            db.session.add(InstagramWebhookEvento(tipos='recuperado', payload=payload))
        else:
            motor = motor or Motor(transporte, momento)
            if not cargar_sin_flujo(motor, payload, momento):
                continue
        nuevos += 1
    if nuevos:
        db.session.commit()
        logger.warning(f'[MOTOR IG] {nuevos} DM(s) recuperados por la API: el webhook no los trajo')
    return nuevos


def _ultimo_evento_antes_de_arrancar(momento):
    """Lo último que llegó por el webhook antes de que arrancara este proceso. En un deploy el servidor
    viejo sigue recibiendo hasta el cambio, así que el hueco es de segundos; tras una caída, de horas."""
    ultimo = (db.session.query(db.func.max(InstagramWebhookEvento.recibido_en))
              .filter(InstagramWebhookEvento.tipos != 'recuperado', InstagramWebhookEvento.recibido_en < _arranque)
              .scalar())
    return ultimo or momento - VENTANA


def cargar_sin_flujo(motor, payload, momento):
    """Guarda el DM en el Inbox (pendiente para el equipo) sin pasar por flujos. False si ya estaba."""
    evento = ev.leer(payload)[0]
    try:
        with db.session.begin_nested():  # otro proceso pudo guardar el mismo `mid` (único)
            contacto = motor._contacto(evento)
            if not motor._registrar_entrante(contacto, evento):
                return False
    except IntegrityError:
        return False
    guia_avance.al_responder(contacto, motor._entrante)
    if not contacto.username:
        perfil.si_falta(motor.transporte, contacto, momento)
    db.session.add(InstagramWebhookEvento(tipos='recuperado', payload=payload, procesado_en=momento,
                                          resultado='cargado_sin_flujo'))
    return True
