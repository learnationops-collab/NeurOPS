"""El tablero de guías del equipo (ADR-W641): quién vio cada una, asignarla o quitarla por persona y recordarla por
Ágora. Solo quien edita guías (dirección comercial, admin, operador)."""
import logging
import os
from datetime import datetime
from functools import wraps
from urllib.parse import parse_qsl, urlencode, urlsplit

from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from app import db
from app.api.guias import _edita, _es_para, _pendiente, _vence, estado_de
from app.models import User, get_impersonation_state
from app.models.guia import Guia, GuiaAsignacion, GuiaProgreso
from app.models.user import ROLE_HIRING
from app.services import guias_detalle
from app.services.learnation_service import LearnationAPIError, LearnationService

logger = logging.getLogger(__name__)
bp = Blueprint('guias_equipo', __name__)

# Cuentas activas que no son una persona del equipo: la revisión de Meta, una genérica y la segunda de Mario.
FUERA = {'meta_reviewer', 'director de marketing', 'mario buhler'}


def _solo_editores(f):
    @wraps(f)
    @login_required
    def dentro(*args, **kwargs):
        if not _edita(current_user):
            return jsonify({'message': 'Solo la dirección comercial, admin u operador ven el equipo'}), 403
        return f(*args, **kwargs)
    return dentro


def _personas():
    return [u for u in User.query.filter(User.is_active.is_(True)).order_by(User.username)
            if (u.username or '').strip().lower() not in FUERA and set(u.roles) != {ROLE_HIRING}]


def _celda(guia, u, prog, asig):
    """Lo que se ve de una guía para una persona, o None si ni la tiene ni la abrió."""
    asignada = _es_para(guia, u, asig)
    avance = estado_de(guia, prog)
    if not asignada and avance['estado'] == 'sin_abrir':
        return None
    pendiente, vence = avance['pendiente'], _vence(guia, u, asig)
    vista = None if pendiente else (prog.terminada_at or prog.actualizado_at)
    return {'asignada': asignada, **avance,
            'vista_at': vista.isoformat() + 'Z' if vista else None,
            'vence': vence.isoformat() + 'Z', 'vencida': asignada and pendiente and vence <= datetime.utcnow()}


def _tablero():
    guias = Guia.query.filter_by(activa=True).order_by(Guia.orden, Guia.id).all()
    progresos = {(p.user_id, p.guia_id): p for p in GuiaProgreso.query}
    asignaciones = {(a.user_id, a.guia_id): a for a in GuiaAsignacion.query}
    filas = []
    for u in _personas():
        celdas = {g.id: _celda(g, u, progresos.get((u.id, g.id)), asignaciones.get((u.id, g.id))) for g in guias}
        filas.append((u, {k: c for k, c in celdas.items() if c}))
    return guias, filas


def _json():
    guias, filas = _tablero()
    return jsonify({
        'guias': [{'id': g.id, 'titulo': g.titulo, 'total': len(g.pasos or []), 'importancia': g.importancia,
                   'practica': bool(g.practica), 'misiones_total': len(g.misiones()) if g.practica else 0} for g in guias],
        'personas': [{'id': u.id, 'nombre': u.username, 'rol': u.roles[0], 'yo': u.id == current_user.id, 'guias': c}
                     for u, c in filas],
    })


@bp.get('/guias/equipo')
@_solo_editores
def equipo():
    return _json()


@bp.get('/guias/<int:guia_id>/detalle')
@_solo_editores
def detalle(guia_id):
    """Uso, resultado de la evaluación, tiempo por misión e impacto de una guía (ADR-W658)."""
    g = db.session.get(Guia, guia_id)
    if not g or not g.activa:
        return jsonify({'message': 'No existe esa guía'}), 404
    progresos = {p.user_id: p for p in GuiaProgreso.query.filter_by(guia_id=g.id)}
    asignaciones = {a.user_id: a for a in GuiaAsignacion.query.filter_by(guia_id=g.id)}
    personas = [(u, _celda(g, u, progresos.get(u.id), asignaciones.get(u.id)), progresos.get(u.id)) for u in _personas()]
    return jsonify(guias_detalle.de_guia(g, [x for x in personas if x[1]]))


@bp.put('/guias/<int:guia_id>/asignacion/<int:user_id>')
@_solo_editores
def asignar(guia_id, user_id):
    """{asignada: bool}. Asignar corre el plazo desde ahora; si ya la había terminado, la ve de nuevo desde el principio.
    Lo que se decide para una persona manda sobre los roles de la guía."""
    asignada = (request.get_json(silent=True) or {}).get('asignada')
    if not isinstance(asignada, bool):
        return jsonify({'message': 'Falta decir si se asigna o se quita'}), 400
    g, u = db.session.get(Guia, guia_id), db.session.get(User, user_id)
    if not g or not g.activa or not u or not u.is_active:
        return jsonify({'message': 'No existe esa guía o esa persona'}), 404
    a = GuiaAsignacion.query.filter_by(user_id=u.id, guia_id=g.id).first()
    if not a:
        a = GuiaAsignacion(user_id=u.id, guia_id=g.id)
        db.session.add(a)
    a.asignada, a.asignada_at, a.asignada_por = asignada, datetime.utcnow(), current_user.id
    if asignada:
        p = GuiaProgreso.query.filter_by(user_id=u.id, guia_id=g.id).first()
        if p and not _pendiente(g, p):
            p.reiniciar(g.version)
    db.session.commit()
    return _json()


def _enlace(guia):
    """El mismo de «Copiar enlace»: la pantalla del primer paso con ?guia=slug."""
    base = (os.environ.get('FRONTEND_URL') or 'https://work.thelearnation.com').rstrip('/')
    ruta = urlsplit(next((p['ruta'] for p in guia.pasos or [] if p.get('ruta')), '/'))
    query = urlencode([*parse_qsl(ruta.query, keep_blank_values=True), ('guia', guia.slug)])
    return f"{base}/{ruta.path.lstrip('/')}?{query}"


def _texto(guias):
    if len(guias) == 1:
        return f'Te queda una guía de Work por ver: «{guias[0].titulo}».\n{_enlace(guias[0])}'
    lineas = '\n'.join(f'«{g.titulo}»: {_enlace(g)}' for g in guias)
    return f'Te quedan {len(guias)} guías de Work por ver:\n{lineas}'


def _deudas(user_id=None, guia_id=None):
    """[(persona, [guías que debe])]. {user_id, guia_id} acotan."""
    guias, filas = _tablero()
    salida = []
    for u, celdas in filas:
        if user_id and u.id != user_id:
            continue
        debe = [g for g in guias if (not guia_id or g.id == guia_id)
                and g.id in celdas and celdas[g.id]['asignada'] and celdas[g.id]['pendiente']]
        if debe:
            salida.append((u, debe))
    return salida


@bp.post('/guias/recordar')
@_solo_editores
def recordar():
    """Un mensaje directo en Ágora, de quien lo pide, con las guías que cada uno debe. {user_id, guia_id}: solo esa;
    sin nada, a todos los que deben alguna. A uno mismo no se manda."""
    if get_impersonation_state()[0]:
        return jsonify({'message': 'Simulando no se manda: saldría a nombre de la otra persona'}), 403
    datos = request.get_json(silent=True) or {}
    quien = {'email': current_user.email, 'nombre': current_user.username or current_user.email}
    pedidos = [(u.username, u.email, _texto(debe)) for u, debe in _deudas(datos.get('user_id'), datos.get('guia_id'))
               if u.id != current_user.id]
    db.session.rollback()  # suelta la conexión mientras responde la Academia
    enviados, fallaron = [], []
    for nombre, email, texto in pedidos:
        try:
            if not email:
                raise LearnationAPIError('no tiene correo')
            LearnationService.chat('enviar', {'quien': quien, 'con': email.lower(), 'con_nombre': nombre, 'texto': texto})
            enviados.append(nombre)
        except LearnationAPIError as e:
            logger.error(f'guias recordar a {nombre}: {e}')
            fallaron.append(nombre)
    return jsonify({'enviados': enviados, 'fallaron': fallaron})
