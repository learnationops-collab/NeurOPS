"""Un Loom pegado en el chat del equipo → tareas (ADR-W518).

La transcripción sale de la consulta GraphQL que usa el reproductor de Loom (sin login, solo videos públicos), la
misma que usa la Academia para las lecciones (`App\\Services\\Knowledge\\LoomTranscripts`). Loom no tiene API pública
de transcripciones: si la cambia, falla con aviso. El título y la duración salen de su oEmbed.
Un Loom es una fila de meeting_notes (`drive_file_id = loom:<id>`, categoría `loom`), así lo ve la herramienta.
"""
import logging
import re
from datetime import datetime

import requests

from app import db
from app.models import MeetingNote
from app.services.reuniones_learnito import chat, config, procesar

logger = logging.getLogger(__name__)

ID = re.compile(r'loom\.com/(?:share|embed)/([a-f0-9]{32})')
_QUERY = ('query FetchVideoTranscript($videoId: ID!, $password: String) { fetchVideoTranscript(videoId: $videoId, '
          'password: $password) { ... on VideoTranscriptDetails { source_url } ... on GenericError { message } __typename } }')
PRIVADO = ('No puedo ver este Loom: es privado o tiene contraseña. Si lo pasás a «Cualquiera con el link», '
           'pegalo de nuevo y lo leo.')
SIN_TEXTO = ('Loom todavía no tiene la transcripción de este video. Suele estar a los pocos minutos de grabarlo: '
             'pegalo de nuevo en un rato.')


def video_id(url):
    m = ID.search(url or '')
    return m.group(1) if m else None


def _reloj(s):
    s = int(s)
    return f'{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}' if s >= 3600 else f'{s // 60:02d}:{s % 60:02d}'


def datos(vid):
    """{titulo, segundos} del oEmbed, o None si el video no es público."""
    try:
        r = requests.get('https://www.loom.com/v1/oembed', params={'url': f'https://www.loom.com/share/{vid}'}, timeout=15)
    except requests.RequestException as e:
        logger.warning(f'[LOOM] oEmbed de {vid}: {e}')
        return None
    if r.status_code != 200:
        return None
    j = r.json()
    return {'titulo': (j.get('title') or 'Loom')[:300], 'segundos': j.get('duration')}


def transcripcion(vid):
    """Párrafos de ~1 minuto con su marca de tiempo, o None si Loom no la tiene."""
    r = requests.post('https://www.loom.com/graphql', timeout=20, json={
        'operationName': 'FetchVideoTranscript', 'variables': {'videoId': vid, 'password': None}, 'query': _QUERY,
    }, headers={'x-loom-request-source': 'loom_web_45a5bd4', 'apollographql-client-name': 'web'})
    fuente = ((r.json().get('data') or {}).get('fetchVideoTranscript') or {}).get('source_url') if r.ok else None
    if not fuente:
        return None
    frases = requests.get(fuente, timeout=30).json().get('phrases') or []
    parrafos, actual, inicio = [], [], None
    for f in frases:
        inicio = f['ts'] if inicio is None else inicio
        actual.append((f.get('value') or '').strip())
        if f['ts'] - inicio >= 55:
            parrafos.append(f'[{_reloj(inicio)}] ' + ' '.join(actual))
            actual, inicio = [], None
    if actual:
        parrafos.append(f'[{_reloj(inicio)}] ' + ' '.join(actual))
    return '\n\n'.join(parrafos) or None


def procesar_link(url, autor, canal, mensaje):
    """Lo que corre en segundo plano cuando la Academia avisa un Loom. Nunca lanza."""
    vid = video_id(url)
    if not vid or config.apagado():
        return
    try:
        nota = MeetingNote.query.filter_by(drive_file_id=f'loom:{vid}').first()
        if nota and (nota.analysis or {}).get('estado') == 'ok':
            chat.publicar_tarjeta(nota, canal, procesar.mencionados(nota.analysis), responde_a=mensaje)
            return
        info = datos(vid)
        if not info:
            chat.publicar_texto(canal, PRIVADO, responde_a=mensaje, menciones=[autor])
            return
        texto = transcripcion(vid)
        if not texto:
            chat.publicar_texto(canal, SIN_TEXTO, responde_a=mensaje, menciones=[autor])
            return
        if nota is None:
            nota = MeetingNote(drive_file_id=f'loom:{vid}', kind='Loom', series='Loom', category='loom',
                               category_manual=True, guests=[])
            db.session.add(nota)
        nota.title, nota.meeting_at, nota.account_email = info['titulo'], datetime.utcnow(), autor
        nota.recording_url, nota.transcript = f'https://www.loom.com/share/{vid}', texto
        db.session.commit()
        extra = {'canal': canal, 'duracion_min': round(info['segundos'] / 60) if info.get('segundos') else None,
                 'loom': {'url': nota.recording_url, 'autor': autor, 'canal': canal, 'mensaje': mensaje}}
        a = procesar.analizar(nota, texto=texto, presentes=[autor], extra=extra)
        if a.get('estado') != 'ok':
            chat.publicar_texto(canal, 'No pude leer este Loom. Probá pegarlo de nuevo en un rato.', responde_a=mensaje)
            return
        procesar.crear_tareas(nota)
        procesar.avisar(nota, responde_a=mensaje)
    except Exception as e:  # noqa: BLE001
        db.session.rollback()
        logger.error(f'[LOOM] Falló el Loom {vid} de {autor}: {e}')
