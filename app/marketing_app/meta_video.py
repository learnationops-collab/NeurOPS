"""Subir a Meta el video de un anuncio, directo desde Drive (Marketing › Producción, ADR del 21/12/2026).

Antes había que subir cada video a mano al Administrador de anuncios con el mismo nombre que en Drive, porque la
página lo buscaba por título. Ahora Work baja el archivo de Drive (cuenta `drive_marketing`) y lo sube a la cuenta
publicitaria por partes (`advideos`: start → transfer → finish), y espera a que Meta lo procese.

Corre en un hilo aparte (un video tarda más que los 120 s de un pedido) y deja su avance en el almacén de Learnation
Marketing, en `__subidas/<id del anuncio>`: `{estado: subiendo|procesando|listo|error, video_id, mensaje, t}`. Así lo
lee cualquier proceso de Work. Al terminar, el anuncio guarda `videoMeta: {id, archivo}` y no se vuelve a subir.
"""
import io
import logging
import os
import tempfile
import threading
import time
from datetime import datetime

import requests
from flask import current_app
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload

from app import db
from app.marketing_app import almacen
from app.marketing_app import meta_graph as g
from app.services.google_aparte import DRIVE_MARKETING

logger = logging.getLogger(__name__)

SUBIDAS = '__subidas'
ESPERA_PROCESO = 600  # segundos que se espera a que Meta deje el video listo


def _ahora():
    return datetime.utcnow().isoformat() + 'Z'


def _marcar(ad_id, **datos):
    almacen.guardar(f'{SUBIDAS}/{ad_id}', {**datos, 't': _ahora()})


def estado(ad_id):
    d = almacen.leer(f'{SUBIDAS}/{ad_id}')
    return d['data'] if d['exists'] else None


def _bajar_de_drive(archivo_id, destino):
    servicio = build('drive', 'v3', credentials=DRIVE_MARKETING.credenciales(), cache_discovery=False)
    pedido = servicio.files().get_media(fileId=archivo_id, supportsAllDrives=True)
    bajada = MediaIoBaseDownload(destino, pedido, chunksize=16 * 1024 * 1024)
    listo = False
    while not listo:
        _, listo = bajada.next_chunk()


def _url_video(cuenta):
    return g._base().replace('://graph.', '://graph-video.') + f'/{g.cuenta(cuenta)}/advideos'


def _paso(url, data, archivo=None):
    r = requests.post(url, data={**data, 'access_token': g._token()}, files=archivo, timeout=300)
    if r.status_code != 200:
        raise g._error(r)
    return r.json()


def _subir_a_meta(cuenta, ruta, nombre):
    """La subida por partes de Meta: devuelve el id del video."""
    url = _url_video(cuenta)
    tam = os.path.getsize(ruta)
    inicio = _paso(url, {'upload_phase': 'start', 'file_size': tam})
    sesion, video_id = inicio['upload_session_id'], inicio['video_id']
    desde, hasta = int(inicio['start_offset']), int(inicio['end_offset'])
    with open(ruta, 'rb') as f:
        while desde < hasta:
            f.seek(desde)
            parte = f.read(hasta - desde)
            r = _paso(url, {'upload_phase': 'transfer', 'upload_session_id': sesion, 'start_offset': desde},
                      {'video_file_chunk': (nombre, io.BytesIO(parte), 'application/octet-stream')})
            desde, hasta = int(r['start_offset']), int(r['end_offset'])
    _paso(url, {'upload_phase': 'finish', 'upload_session_id': sesion, 'title': nombre})
    return video_id


def _esperar(video_id):
    """Hasta que Meta lo procese (o el tope): un anuncio con un video sin procesar falla."""
    fin = time.time() + ESPERA_PROCESO
    while time.time() < fin:
        st = (g.get(video_id, {'fields': 'status'}).get('status') or {}).get('video_status')
        if st == 'ready':
            return True
        if st == 'error':
            raise g.ErrorDeTool('Meta no pudo procesar el video.')
        time.sleep(8)
    return False


def _trabajo(app, ad_id, archivo_id, nombre, cuenta):
    with app.app_context():
        ruta = None
        try:
            fd, ruta = tempfile.mkstemp(suffix=os.path.splitext(nombre)[1] or '.mp4')
            with os.fdopen(fd, 'wb') as destino:
                _bajar_de_drive(archivo_id, destino)
            video_id = _subir_a_meta(cuenta, ruta, nombre)
            _marcar(ad_id, estado='procesando', video_id=video_id, archivo=archivo_id)
            listo = _esperar(video_id)
            foto = (g.get(video_id, {'fields': 'picture'}) or {}).get('picture') if listo else None
            ad = almacen.leer(f'ads/{ad_id}')
            if ad['exists']:
                almacen.actualizar(f'ads/{ad_id}', {'videoMeta': {'id': video_id, 'archivo': archivo_id, 'foto': foto}})
            _marcar(ad_id, estado='listo' if listo else 'procesando', video_id=video_id, archivo=archivo_id, foto=foto)
        except Exception as e:  # noqa: BLE001  (el error queda para la pantalla; el detalle, en el log)
            db.session.rollback()
            mensaje = getattr(e, 'message', None) or str(e)
            logger.error(f'[PRODUCCION] subida del video de {ad_id} falló: {mensaje}', exc_info=True)
            try:
                _marcar(ad_id, estado='error', mensaje=mensaje[:600], archivo=archivo_id)
            except Exception as e2:  # noqa: BLE001
                logger.error(f'[PRODUCCION] no se pudo guardar el error de {ad_id}: {e2}')
        finally:
            if ruta and os.path.exists(ruta):
                os.remove(ruta)
            db.session.remove()


def iniciar(ad_id, archivo_id, nombre, cuenta):
    """Arranca la subida en un hilo; si ya hay una en curso para el anuncio, no arranca otra."""
    if not ad_id or not archivo_id or not cuenta:
        raise g.ErrorDeTool('Faltan el anuncio, el archivo de Drive o la cuenta publicitaria.', code='invalid_argument')
    previo = estado(ad_id)
    if previo and previo.get('estado') in ('subiendo', 'procesando') and previo.get('archivo') == archivo_id:
        return previo
    _marcar(ad_id, estado='subiendo', archivo=archivo_id)
    app = current_app._get_current_object()
    threading.Thread(target=_trabajo, args=(app, ad_id, archivo_id, nombre or f'{ad_id}.mp4', cuenta), daemon=True).start()
    return estado(ad_id)
