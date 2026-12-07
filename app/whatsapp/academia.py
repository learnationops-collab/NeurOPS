"""El número de fulfillment (+55) conectado con la Academia (ADR-W403, Academia ADR-288).

WhatsApp vive en Work (una app de Meta tiene un solo webhook) y la Academia lo usa por API, al revés de como Work
usa el chat de la Academia:
  · Lo que entra al +55 se le pasa a la Academia (`POST /api/v1/whatsapp/entrante`), que lo deja en el hilo del alumno
    (Chats → Estudiantes) o en «Sin identificar». Contesta el destino (`alumno` o `desconocido`), que queda en
    `variables.academia` de la conversación: esas no se ven en el Inbox. Un lead de triage (su conversación tiene
    agenda) no se pasa: sigue en el Inbox. Si la Academia dice que es un lead (`lead`), vuelve al Inbox.
  · Lo que la Academia manda sale por el +55 y queda en la misma conversación (`escribir`).
  · Los estados (entregado, leído, falló) de lo que mandó la Academia también se le pasan.
Lo pendiente de pasar queda marcado en el mensaje (`contenido.academia`) y lo manda cada vuelta del reloj: si la
Academia no responde, se reintenta (pérdida cero).
"""
import logging
import os
from datetime import timedelta

from app import db
from app.automatizaciones.modelos import IgContacto, IgMensaje
from app.models.whatsapp import WaLinea
from app.whatsapp.cliente import SEP_LINEA, telefono_de

logger = logging.getLogger(__name__)

PENDIENTE, PASADO = 'pendiente', 'pasado'
ALUMNO, DESCONOCIDO, LEAD = 'alumno', 'desconocido', 'lead'
FUERA_DEL_INBOX = (ALUMNO, DESCONOCIDO)
REINTENTAR_DIAS = 3
TANDA = 50


def linea():
    """La `WaLinea` de fulfillment (la clave sigue siendo `dari`, ADR-W402)."""
    return WaLinea.query.filter_by(clave=os.environ.get('WA_LINEA_FULFILLMENT', 'dari'), activa=True).first()


def es_de_fulfillment(linea_del_mensaje):
    f = linea()
    return bool(f and linea_del_mensaje and linea_del_mensaje.id == f.id)


def _es_lead(contacto):
    variables = contacto.variables or {}
    return variables.get('academia') == LEAD or bool(variables.get('agenda_de_linea') or variables.get('agenda_id'))


def marcar_entrante(contacto, entrante):
    """Al guardar un mensaje que entró al +55: queda para pasar a la Academia, salvo que sea de un lead."""
    if _es_lead(contacto):
        return
    entrante.contenido = {**(entrante.contenido or {}), 'academia': PENDIENTE}


def marcar_estado(mensaje, estado, error=None):
    """Un estado de un mensaje que mandó la Academia: queda para pasárselo."""
    contenido = mensaje.contenido or {}
    if 'academia_autor' not in contenido:
        return False
    from app.models.whatsapp import WaEnvio  # un estado viejo que llega tarde no pisa a uno posterior
    if WaEnvio.ORDEN.get(estado, 0) <= WaEnvio.ORDEN.get(contenido.get('estado'), 0):
        return True
    mensaje.contenido = {**contenido, 'estado': estado, 'error': error, 'academia_estado': PENDIENTE}
    return True


def _desde(ahora):
    return ahora - timedelta(days=REINTENTAR_DIAS)


def _pendientes(clave, ahora):
    return (IgMensaje.query.join(IgContacto, IgContacto.id == IgMensaje.contacto_id)
            .filter(IgContacto.igsid.contains(SEP_LINEA), IgMensaje.enviado_en >= _desde(ahora),
                    IgMensaje.contenido[clave].as_string() == PENDIENTE)
            .order_by(IgMensaje.id).limit(TANDA).all())


def _post(path, cuerpo):
    from app.services.learnation_service import LearnationService
    return LearnationService._request('POST', path, json=cuerpo, timeout=10)


def _cuerpo_entrante(m):
    contacto = db.session.get(IgContacto, m.contacto_id)
    variables = contacto.variables or {}
    return contacto, {
        'wamid': m.mid, 'telefono': telefono_de(contacto.igsid),
        'nombre': variables.get('nombre_whatsapp') or contacto.nombre, 'texto': m.texto or '',
        'tipo': ((m.contenido or {}).get('whatsapp') or {}).get('type'),
        'momento': m.enviado_en.isoformat() + 'Z',
    }


def pasar_pendientes(ahora):
    """Una vuelta: los entrantes y los estados que faltan pasar. Devuelve cuántos pasaron."""
    if not os.environ.get('ACADEMY_API_TOKEN'):
        return 0
    pasados = 0
    for m in _pendientes('academia', ahora):
        contacto, cuerpo = _cuerpo_entrante(m)
        try:
            r = _post('/whatsapp/entrante', cuerpo)
        except Exception as e:  # noqa: BLE001  se reintenta en la próxima vuelta
            logger.warning(f'[WA ACADEMIA] No pasó el entrante {m.id}: {e}')
            break
        destino = r.get('destino') if isinstance(r, dict) else None
        if destino in (ALUMNO, DESCONOCIDO, LEAD):
            contacto.variables = {**(contacto.variables or {}), 'academia': destino}
        m.contenido = {**(m.contenido or {}), 'academia': PASADO}
        db.session.commit()
        pasados += 1
    for m in _pendientes('academia_estado', ahora):
        c = m.contenido or {}
        try:
            _post('/whatsapp/estado', {'wamid': m.mid, 'estado': c.get('estado'), 'error': c.get('error')})
        except Exception as e:  # noqa: BLE001
            logger.warning(f'[WA ACADEMIA] No pasó el estado de {m.id}: {e}')
            break
        m.contenido = {**c, 'academia_estado': PASADO}
        db.session.commit()
        pasados += 1
    return pasados
