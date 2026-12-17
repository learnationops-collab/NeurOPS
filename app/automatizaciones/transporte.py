"""Cómo salen los mensajes. El motor no sabe si manda de verdad o en simulación.

  · Simulado: no sale a la red; inventa un `mid` y deja registro de lo que habría mandado.
  · Meta: la API de Instagram con el token de la cuenta (`token_ig`: el conectado desde Work, o IG_ACCESS_TOKEN).
    IG_USER_ID es opcional:
    sin él manda por /me, que es la cuenta dueña del token.

Control de la conversación: con varias apps en la cuenta (ManyChat, Kommo...), Meta solo deja escribir
a la dueña de cada conversación, por defecto la app predeterminada. El motor toma el control de la
conversación que atrapa un flujo (requiere «Toma el control de las conversaciones» activado para la app
en Mensajería avanzada de la página) y lo libera al terminar, así vuelve a la app predeterminada.
"""
import itertools
import logging
import os
import time
import uuid

import requests

API = 'https://graph.instagram.com/v24.0'
logger = logging.getLogger(__name__)


class ErrorDeEnvio(Exception):
    """Meta rechazó el mensaje. `ventana_cerrada` si fue por la ventana de 24 h / usuario no disponible."""

    def __init__(self, mensaje, ventana_cerrada=False, sin_control=False, temporal=False):
        super().__init__(mensaje)
        self.ventana_cerrada = ventana_cerrada
        # La conversación es de otra app (p. ej. ManyChat): hay que tomar el control antes de escribir.
        self.sin_control = sin_control
        # Meta o la red fallaron un momento («Service temporarily unavailable»): se reintenta (ADR-W396).
        self.temporal = temporal


class TransporteSimulado:
    def __init__(self):
        self.enviados = []
        self.pausas = []
        self.respuestas_publicas = []
        self.perfiles = {}  # igsid → {'username', 'name'} que devolvería Instagram
        self._contador = itertools.count(1)

    def enviar(self, destinatario, cuerpo, etiqueta=None):
        mid = f'sim-{next(self._contador)}-{uuid.uuid4().hex[:8]}'
        self.enviados.append({'destinatario': destinatario, 'cuerpo': cuerpo, 'mid': mid, 'etiqueta': etiqueta})
        return mid

    def escribiendo(self, igsid, segundos):
        # Sin esperar: en la simulación y en los tests solo queda anotado, antes del mensaje que sigue.
        self.pausas.append({'igsid': igsid, 'segundos': segundos, 'antes_de': len(self.enviados)})

    def perfil(self, igsid):
        return self.perfiles.get(igsid, {})

    def permalink(self, media_id):
        return None

    def responder_comentario(self, comentario_id, texto):
        self.respuestas_publicas.append({'comentario_id': comentario_id, 'texto': texto})
        return True

    def tomar_control(self, igsid):
        return True

    def liberar_control(self, igsid):
        return True

    def cuenta_id_ig(self):
        return None  # sin cuenta no hay nada que recuperar

    def mensajes_recientes(self, **_):
        return []


class TransporteMeta:
    # Códigos de la Send API que significan «a esta persona ya no se le puede escribir».
    VENTANA_CERRADA = {10, 551}

    def __init__(self, token=None, cuenta_id=None, sesion=None):
        if not token:
            from app.automatizaciones.token_ig import token_actual  # el conectado, renovado solo (ADR-W286)
            token = token_actual()
        self.token = token
        self.cuenta_id = cuenta_id or (os.environ.get('IG_USER_ID') or '').strip() or 'me'
        self.sesion = sesion or requests
        self._cuenta_ig = None

    def enviar(self, destinatario, cuerpo, etiqueta=None):
        """`etiqueta`: 'HUMAN_AGENT' para que una persona del equipo conteste hasta 7 días después del
        último mensaje del contacto (fuera de las 24 h)."""
        datos = {'recipient': destinatario, 'message': cuerpo}
        if etiqueta:
            datos.update(messaging_type='MESSAGE_TAG', tag=etiqueta)
        return self._post('messages', datos).get('message_id')

    def escribiendo(self, igsid, segundos):
        """Muestra «escribiendo…» y espera, como una persona que tipea. Si Meta no muestra el indicador
        (p. ej. la conversación todavía es de otra app), la pausa se hace igual."""
        try:
            self._post('messages', {'recipient': {'id': igsid}, 'sender_action': 'typing_on'})
        except ErrorDeEnvio:
            pass
        time.sleep(segundos)

    def perfil(self, igsid):
        """{'username', 'name', 'is_user_follow_business'} del contacto (los DMs no los traen); {} si
        Instagram no los da."""
        return self._get(igsid, {'fields': 'name,username,is_user_follow_business'})

    def permalink(self, media_id):
        """El link público de una publicación de la cuenta; None si Meta no lo da."""
        return self._get(media_id, {'fields': 'permalink'}).get('permalink')

    def responder_comentario(self, comentario_id, texto):
        """Respuesta pública debajo del comentario (le llega la notificación al lead). True si salió."""
        return bool(self._post(f'{comentario_id}/replies', {'message': texto}, en_cuenta=False).get('id'))

    def tomar_control(self, igsid):
        """True si la conversación quedó bajo el control de esta app."""
        return bool(self._post('take_thread_control', {'recipient': {'id': igsid}}).get('success'))

    def liberar_control(self, igsid):
        return bool(self._post('release_thread_control', {'recipient': {'id': igsid}}).get('success'))

    def cuenta_id_ig(self):
        """El id de la cuenta como aparece en los mensajes (`entry.id` del webhook). Se pide una vez."""
        if self._cuenta_ig is None:
            self._cuenta_ig = str(self._get('me', {'fields': 'user_id'}).get('user_id') or '')
        return self._cuenta_ig or None

    def mensajes_recientes(self, conversaciones=25, por_conversacion=5, desde=None, paginas=10):
        """Los últimos mensajes de las conversaciones más recientes ({id, created_time, from, message}).
        Para recuperar los DMs que el webhook no trajo (`recuperacion.py`). [] si la API falla.
        Con `desde` (datetime UTC naive) pasa de página hasta llegar a conversaciones más viejas que eso."""
        campos = f'updated_time,messages.limit({por_conversacion}){{id,created_time,from,message}}'
        params = {'platform': 'instagram', 'fields': campos, 'limit': conversaciones}
        mensajes = []
        for _ in range(paginas if desde else 1):
            datos = self._get(f'{self.cuenta_id}/conversations', params)
            filas = datos.get('data') or []
            mensajes += [m for c in filas for m in (c.get('messages') or {}).get('data') or []]
            siguiente = ((datos.get('paging') or {}).get('cursors') or {}).get('after')
            actualizadas = [c.get('updated_time') or '' for c in filas]
            # ISO con el mismo huso: el orden de texto es el de fecha
            if not (desde and filas and siguiente) or min(actualizadas) < desde.strftime('%Y-%m-%dT%H:%M:%S'):
                break
            params = {**params, 'after': siguiente}
        return mensajes

    def _get(self, ruta, params):
        if not self.token:
            return {}
        try:
            respuesta = self.sesion.get(f'{API}/{ruta}', params=params,
                                        headers={'Authorization': f'Bearer {self.token}'}, timeout=15)
            datos = respuesta.json() if respuesta.content else {}
        except (requests.RequestException, ValueError) as error:
            logger.error(f'[MOTOR IG] GET {ruta}: {error}')
            return {}
        if respuesta.status_code >= 400 or 'error' in datos:
            logger.error(f'[MOTOR IG] GET {ruta}: {(datos.get("error") or {}).get("message")}')
            return {}
        return datos

    def _post(self, ruta, cuerpo, en_cuenta=True):
        if not self.token or not self.cuenta_id:
            raise ErrorDeEnvio('Falta IG_ACCESS_TOKEN')
        url = f'{API}/{self.cuenta_id}/{ruta}' if en_cuenta else f'{API}/{ruta}'
        try:
            respuesta = self.sesion.post(url, json=cuerpo,
                                         headers={'Authorization': f'Bearer {self.token}'}, timeout=15)
            datos = respuesta.json() if respuesta.content else {}
        except (requests.RequestException, ValueError) as error:
            raise ErrorDeEnvio(f'Sin respuesta de Meta: {error}', temporal=True) from error
        if respuesta.status_code >= 400 or 'error' in datos:
            error = datos.get('error') or {}
            mensaje = error.get('message') or f'HTTP {respuesta.status_code}'
            temporal = respuesta.status_code >= 500 or bool(error.get('is_transient')) or error.get('code') in (1, 2)
            raise ErrorDeEnvio(mensaje, ventana_cerrada=error.get('code') in self.VENTANA_CERRADA,
                               sin_control='thread owner' in mensaje.lower(), temporal=temporal)
        return datos
