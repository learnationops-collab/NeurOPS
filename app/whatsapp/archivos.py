"""Las imágenes, los videos y los PDF que salen por WhatsApp (ADR-W688). Meta los baja de un link público, así que la
ruta que los sirve no pide sesión: el id es al azar y no se puede adivinar.

  · POST /api/whatsapp/archivos       → {id, url, tipo, nombre} (multipart `file`; hasta 16 MB, imágenes hasta 5).
  · GET  /api/whatsapp/archivos/<id>  → el archivo, sin sesión.
"""
import os
import secrets

from flask import Response, jsonify, request
from flask_login import current_user, login_required

from app import db
from app.decorators import broadcast_taller_required
from app.models.whatsapp import WaArchivo
from app.whatsapp.api import bp

MB = 1024 * 1024
TIPOS = {'image/jpeg': 5 * MB, 'image/png': 5 * MB, 'video/mp4': 16 * MB, 'application/pdf': 16 * MB}  # los topes de Meta
FIRMAS = {'image/jpeg': b'\xff\xd8\xff', 'image/png': b'\x89PNG', 'application/pdf': b'%PDF'}


def url_publica(archivo_id):
    if not archivo_id:
        return None
    base = (os.environ.get('FRONTEND_URL') or 'https://work.thelearnation.com').rstrip('/')
    return f'{base}/api/whatsapp/archivos/{archivo_id}'


def _es_lo_que_dice(tipo, datos):
    return datos[4:8] == b'ftyp' if tipo == 'video/mp4' else datos.startswith(FIRMAS[tipo])


class ArchivoInvalido(ValueError):
    def __init__(self, mensaje, codigo=400):
        super().__init__(mensaje)
        self.codigo = codigo


def guardar(f, autor_id, tipos=tuple(TIPOS), pide='Va una imagen JPG o PNG, un video MP4 o un PDF'):
    """Valida el archivo subido y lo deja en la sesión (sin commit). Devuelve el `WaArchivo`."""
    tipo = (f.mimetype or '').lower() if f else ''
    if tipo not in tipos:
        raise ArchivoInvalido(pide)
    datos = f.read(TIPOS[tipo] + 1)
    if len(datos) > TIPOS[tipo]:
        raise ArchivoInvalido(f'El archivo pasa los {TIPOS[tipo] // MB} MB que acepta WhatsApp', 413)
    if not datos or not _es_lo_que_dice(tipo, datos):
        raise ArchivoInvalido('El archivo está dañado o no es lo que dice ser')
    a = WaArchivo(id=secrets.token_hex(16), tipo=tipo, nombre=(f.filename or '')[:200] or None, size=len(datos), data=datos,
                  autor_id=autor_id)
    db.session.add(a)
    return a


@bp.route('/archivos', methods=['POST'])
@login_required
@broadcast_taller_required
def subir_archivo():
    try:
        a = guardar(request.files.get('file'), current_user.id)
    except ArchivoInvalido as e:
        return jsonify({'message': str(e)}), e.codigo
    db.session.commit()
    return jsonify({'id': a.id, 'url': f'/api/whatsapp/archivos/{a.id}', 'tipo': a.tipo, 'nombre': a.nombre}), 201


@bp.route('/archivos/<archivo_id>', methods=['GET'])
def ver_archivo(archivo_id):
    a = db.session.get(WaArchivo, archivo_id)
    if a is None:
        return jsonify({'message': 'No existe'}), 404
    return Response(a.data, mimetype=a.tipo, headers={
        'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox"})
