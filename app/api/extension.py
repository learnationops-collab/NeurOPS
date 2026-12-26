"""/api/ext: la API de la extensión «Work» del navegador (súper plan Fase 5, ADR-W553 y ADR-W561).

La extensión no tiene la cookie de Work: usa un token propio, que pide una sola vez desde una pestaña de Work con la
sesión abierta (`GET /token`). El resto de las rutas solo acepta ese token (claim `ext`), por eso el blueprint está
exento de CSRF: un sitio ajeno no puede hacer que el navegador lo mande.

  · GET  /token                 → {token}: con la sesión de Work y el encabezado X-Work-Ext.
  · GET  /config                → versiones y reglas para leer WhatsApp Web y el Meet.
  · GET  /estado                → el taller de la semana como lo usa la extensión.
  · POST /wa/grupo              → {nombre, participantes, total?}: Dari abrió un grupo. Con `total`, la lista completa.
  · POST /wa/vincular           → {nombre, rol, conjunto_id?, url?}: de qué es el grupo y su link.
  · POST /wa/enviado            → {mensaje_id, nombre}: el mensaje salió en ese grupo.
  · POST /meet/<id>             → {muestras, pitch_inicio?, pitch_fin?}: el contador del vivo.
  · GET  /descargar             → la extensión en zip: con la sesión de Work o con el link firmado que da /config
                                  (`?k=`, un día): el popup lo abre en una pestaña, donde no va el token, y en el perfil
                                  de Chrome de la extensión no siempre hay sesión de Work (Dari, 21/12).
"""
import logging
from functools import wraps

from flask import Blueprint, current_app, g, jsonify, redirect, request, send_file
from flask_login import current_user, login_required
from itsdangerous import BadSignature, URLSafeTimedSerializer

from app import db
from app.api.errores import error_interno
from app.decorators import broadcast_taller_required
from app.models import User, WorkshopEvent
from app.services import extension_reglas, extension_service as servicio
from app.services.workshop_agenda_service import DatoInvalido

logger = logging.getLogger(__name__)
bp = Blueprint('extension', __name__)

DURACION_TOKEN = 180 * 24 * 3600


def con_token_de_extension(f):
    @wraps(f)
    def envuelta(*args, **kwargs):
        if not current_user.is_authenticated or not (getattr(g, 'token_claims', None) or {}).get('ext'):
            return jsonify({'error': 'Conectá la extensión desde Work'}), 401
        try:
            servicio.registrar_visto(current_user, request.headers.get('X-Work-Ext-Version'))
        except Exception as e:
            db.session.rollback()
            logger.error(f'[EXT] No se pudo registrar la conexión: {e}')
        return f(*args, **kwargs)
    return envuelta


def _base():
    return request.host_url.rstrip('/')


def _escribir(accion, mensaje):
    try:
        respuesta = accion()
        db.session.commit()
        return respuesta
    except DatoInvalido as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        return error_interno(e, mensaje)


@bp.route('/token', methods=['GET'])
@login_required
@broadcast_taller_required
def token():
    # Un encabezado propio obliga al navegador a preguntar por CORS antes: solo Work (y la extensión) lo mandan.
    if request.headers.get('X-Work-Ext') != '1':
        return jsonify({'error': 'Pedido inválido'}), 400
    return jsonify({'token': current_user.get_auth_token(expires_in=DURACION_TOKEN, ext=True),
                    'nombre': current_user.username}), 200


SAL_DESCARGA = 'ext-descarga'
VIDA_DESCARGA = 24 * 3600


def _firmador():
    return URLSafeTimedSerializer(current_app.config['SECRET_KEY'], salt=SAL_DESCARGA)


@bp.route('/config', methods=['GET'])
@con_token_de_extension
def config():
    datos = extension_reglas.config(_base())
    datos['descarga'] += '?k=' + _firmador().dumps(current_user.id)
    return jsonify(datos), 200


@bp.route('/estado', methods=['GET'])
@con_token_de_extension
@broadcast_taller_required
def estado():
    try:
        return jsonify({**servicio.estado(), 'usuario': current_user.username}), 200
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'No se pudo leer el taller')


@bp.route('/wa/grupo', methods=['POST'])
@con_token_de_extension
@broadcast_taller_required
def wa_grupo():
    datos = request.get_json(silent=True) or {}
    return _escribir(lambda: jsonify(servicio.grupo_visto(datos.get('nombre'), datos.get('participantes'),
                                                          total=datos.get('total'))),
                     'No se pudo leer el grupo')


@bp.route('/wa/vincular', methods=['POST'])
@con_token_de_extension
@broadcast_taller_required
def wa_vincular():
    datos = request.get_json(silent=True) or {}

    def accion():
        servicio.vincular(datos.get('nombre'), datos.get('rol'), datos.get('conjunto_id'), datos.get('url'),
                          current_user)
        db.session.flush()
        return jsonify(servicio.grupo_visto(datos.get('nombre'), None))
    return _escribir(accion, 'No se pudo vincular el grupo')


@bp.route('/wa/enviado', methods=['POST'])
@con_token_de_extension
@broadcast_taller_required
def wa_enviado():
    datos = request.get_json(silent=True) or {}
    return _escribir(lambda: jsonify(servicio.enviado(datos.get('mensaje_id'), datos.get('nombre'),
                                                      current_user.id).to_dict()), 'No se pudo marcar el mensaje')


@bp.route('/meet/<int:evento_id>', methods=['POST'])
@con_token_de_extension
@broadcast_taller_required
def meet(evento_id):
    evento = WorkshopEvent.query.get_or_404(evento_id)
    datos = request.get_json(silent=True) or {}
    return _escribir(lambda: (servicio.meet(evento, datos), jsonify({'ok': True}))[1], 'No se pudo guardar el vivo')


@bp.route('/descargar', methods=['GET'])
def descargar():
    if not current_user.is_authenticated:
        try:
            quien = db.session.get(User, _firmador().loads(request.args.get('k') or '', max_age=VIDA_DESCARGA))
        except BadSignature:
            quien = None
        if not quien or not quien.is_active:
            # Sin sesión ni link firmado vigente: a entrar a Work.
            return redirect('/login')
        return _zip()
    return broadcast_taller_required(lambda: _zip())()


def _zip():
    return send_file(extension_reglas.zip_de_la_extension(), mimetype='application/zip', as_attachment=True,
                     download_name='work-extension.zip')
