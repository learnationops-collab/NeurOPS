"""Quién puede abrir la grabación y la nota de Gemini de una reunión (ADR-W602).

Meet deja los archivos solo para la cuenta dueña (team@, santiago@, mario@): ni el equipo ni el alumno los podían
abrir. La regla:
- **Todas, desde DESDE:** la grabación y la nota, de lectura para el equipo (los usuarios activos de Work, cada
  uno por su email: varios usan Gmail). Se hace al leer la nota (sincronizar.py), sin mandar aviso por email.
- **Las clases grupales:** además, la grabación para cualquiera con el link, para que la vea el alumno en
  Sesiones grupales. Lo pide la Academia, que es la que sabe qué es una clase (POST /notas/<id>/compartir-publico).

Solo con una cuenta reconectada con permiso de escritura (conexion.puede_compartir); si no, no hace nada.
"""
import logging
import re
from datetime import datetime

from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

from app.models import User
from app.services.notas_meet import conexion

logger = logging.getLogger(__name__)

# «De acá en adelante» (18/12/2026): lo anterior se queda como está, salvo las clases que pide la Academia.
DESDE = datetime(2026, 12, 18)
DOMINIOS = ('gmail.com', 'thelearnation.com', 'neurocogniciones.com')
# Cuentas de servicio y de prueba que no son personas del equipo.
FUERA = {'meta_reviewer'}


def equipo():
    """Emails del equipo: usuarios activos de Work con un email real."""
    emails = set()
    for u in User.query.filter(User.is_active.is_(True), User.email.isnot(None)).all():
        email = (u.email or '').strip().lower()
        if u.username not in FUERA and email.split('@')[-1] in DOMINIOS:
            emails.add(email)
    return emails


def _id(url):
    m = re.search(r'/d/([^/?#]+)', url or '') or re.search(r'[?&]id=([^&#]+)', url or '')
    return m.group(1) if m else None


def _drive(nota):
    email = nota.account_email
    if not email or not conexion.puede_compartir(email):
        return None
    creds = conexion.credenciales(email)
    return build('drive', 'v3', credentials=creds, cache_discovery=False) if creds else None


def _archivos(nota):
    """La grabación y el Doc de Gemini."""
    return [f for f in (_id(nota.recording_url), nota.drive_file_id) if f]


def _permisos(drive, file_id):
    r = drive.permissions().list(fileId=file_id, fields='permissions(type,role,emailAddress)', supportsAllDrives=True).execute()
    return r.get('permissions', [])


def con_el_equipo(nota, emails=None):
    """Comparte la grabación y la nota con el equipo. Devuelve cuántos permisos sumó; None si no se pudo."""
    if not nota.meeting_at or nota.meeting_at < DESDE:
        return 0
    drive = _drive(nota)
    if not drive:
        return None
    emails = (emails if emails is not None else equipo()) - {nota.account_email}
    sumados = 0
    for file_id in _archivos(nota):
        try:
            ya = {(p.get('emailAddress') or '').lower() for p in _permisos(drive, file_id)}
            for email in sorted(emails - ya):
                drive.permissions().create(fileId=file_id, sendNotificationEmail=False, supportsAllDrives=True,
                                           body={'type': 'user', 'role': 'reader', 'emailAddress': email}).execute()
                sumados += 1
        except HttpError as e:
            logger.error(f'[NOTAS_MEET] No se pudo compartir {file_id} de la nota {nota.id} con el equipo: {e}')
    return sumados


def con_el_link(nota):
    """La grabación de una clase para cualquiera con el link. (ok, motivo)."""
    file_id = _id(nota.recording_url)
    if not file_id:
        return False, 'sin_grabacion'
    drive = _drive(nota)
    if not drive:
        return False, 'sin_permiso'
    try:
        if not any(p['type'] == 'anyone' for p in _permisos(drive, file_id)):
            drive.permissions().create(fileId=file_id, supportsAllDrives=True,
                                       body={'type': 'anyone', 'role': 'reader'}).execute()
    except HttpError as e:
        logger.error(f'[NOTAS_MEET] No se pudo compartir con el link la grabación de la nota {nota.id}: {e}')
        return False, 'error_google'
    return True, None
