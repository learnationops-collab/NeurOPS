"""El audio que sube el equipo, en un formato que Instagram y WhatsApp reproduzcan (25/11/2026).

Instagram solo acepta aac/m4a, mp4 y wav: un mp3 lo rechaza («This attachment format is not supported»), y las
notas de voz de WhatsApp (ogg/opus) o lo grabado en el navegador (webm) tampoco salen. Todo lo que no es m4a o
wav se pasa a m4a (AAC) con ffmpeg, que WhatsApp también reproduce (5/12/2026: antes se pasaba a mp3).
"""
import logging
import os
import subprocess
import tempfile

logger = logging.getLogger(__name__)

SIRVEN = ('audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/wav', 'audio/x-wav')
# El navegador a veces no sabe el tipo (un .opus llega como octet-stream): manda la extensión.
POR_EXTENSION = {'.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav',
                 '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.webm': 'audio/webm'}
SEGUNDOS_MAX = 60


class AudioInvalido(ValueError):
    pass


def tipo_de(mimetype, nombre_archivo):
    """El tipo del archivo, o None si no es un audio."""
    tipo = (mimetype or '').split(';')[0].strip().lower()
    if tipo.startswith('audio/') or tipo == 'video/webm':
        return tipo
    return POR_EXTENSION.get(os.path.splitext(nombre_archivo or '')[1].lower())


def reproducible(datos, tipo):
    """(datos, tipo) listos para mandar: si Instagram no lo reproduce, convertido a m4a."""
    if tipo in SIRVEN:
        return datos, 'audio/mp4' if tipo in ('audio/m4a', 'audio/x-m4a') else tipo
    # El mp4 necesita escribir el índice al final: a un archivo, no a un pipe.
    with tempfile.TemporaryDirectory() as carpeta:
        ruta = os.path.join(carpeta, 'audio.m4a')
        try:
            salida = subprocess.run(
                ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-vn', '-ac', '1',
                 '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', '-f', 'ipod', '-y', ruta],
                input=datos, capture_output=True, timeout=SEGUNDOS_MAX, check=False)
        except FileNotFoundError:
            logger.error('[AUDIO] ffmpeg no está instalado')
            raise AudioInvalido('No se pudo convertir el audio: subilo en m4a')
        except subprocess.TimeoutExpired:
            raise AudioInvalido('El audio tardó demasiado en convertirse')
        convertido = b''
        if os.path.exists(ruta):
            with open(ruta, 'rb') as archivo:
                convertido = archivo.read()
    if salida.returncode != 0 or not convertido:
        logger.error(f'[AUDIO] ffmpeg falló ({tipo}): {salida.stderr.decode(errors="ignore")[:300]}')
        raise AudioInvalido('No se pudo leer el audio: probá subirlo en m4a')
    return convertido, 'audio/mp4'


def para_enviar(clip):
    """El `AudioClip` en un formato que Instagram acepte. Los subidos antes (mp3, ogg, webm) se convierten acá
    la primera vez que se mandan y quedan guardados así. Lanza AudioInvalido."""
    if clip.mime in SIRVEN:
        return clip
    clip.data, clip.mime = reproducible(clip.data, clip.mime)
    clip.size = len(clip.data)
    return clip
