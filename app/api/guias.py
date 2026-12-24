"""Guías narradas (ADR-W459): la biblioteca de cada uno, su progreso y el editor (dirección comercial, admin,
operador)."""
import logging
import re
from datetime import datetime, timedelta

from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from app import db
from app.models.guia import Guia, GuiaAsignacion, GuiaProgreso

logger = logging.getLogger(__name__)
bp = Blueprint('guias', __name__)

EDITORES = ('admin', 'operator', 'director_comercial')
CAMPOS_PASO = ('sec', 'titulo', 'voz', 'ruta', 'abrir', 'objetivo')
PLAZO_DIAS = 3


def _edita(u):
    return any(u.tiene_rol(r) for r in EDITORES)


def _es_para(guia, u, asig=None):
    """Lo asignado o quitado a la persona manda (ADR-W641); si no hay nada, sus roles."""
    if asig:
        return asig.asignada
    return not guia.roles or any(u.tiene_rol(r) for r in guia.roles)


def _pendiente(guia, prog):
    return not prog or prog.version != guia.version or prog.pasos_vistos < len(guia.pasos or [])


def _vence(guia, u, asig=None):
    """3 días desde que rige la versión, desde que la persona entró al equipo o desde que se la asignaron: lo último
    (ADR-W569, W641)."""
    desde = max(guia.version_at or guia.created_at or datetime.utcnow(), u.created_at or datetime.min,
                asig.asignada_at if asig and asig.asignada else datetime.min)
    return desde + timedelta(days=PLAZO_DIAS)


@bp.get('/guias')
@login_required
def mis_guias():
    """Todas las guías activas, de cualquier rol; `mia` marca las de mis roles y las asignadas a mí, que son las que cuentan como pendientes."""
    u, edita = current_user, _edita(current_user)
    guias = Guia.query.filter_by(activa=True).order_by(Guia.orden, Guia.id).all()
    progresos = {p.guia_id: p for p in GuiaProgreso.query.filter_by(user_id=u.id)}
    asignaciones = {a.guia_id: a for a in GuiaAsignacion.query.filter_by(user_id=u.id)}
    salida, ahora = [], datetime.utcnow()
    for g in guias:
        p, asig = progresos.get(g.id), asignaciones.get(g.id)
        vistos = p.pasos_vistos if p and p.version == g.version else 0
        mia, pendiente, vence = _es_para(g, u, asig), _pendiente(g, p), _vence(g, u, asig)
        salida.append({**g.a_dict(), 'mia': mia, 'vistos': vistos, 'pendiente': pendiente,
                       'vence': vence.isoformat() + 'Z', 'obligatoria': mia and pendiente and vence <= ahora})
    pendientes = sum(1 for g in salida if g['mia'] and g['pendiente'])
    return jsonify({'guias': salida, 'pendientes': pendientes, 'edita': edita})


@bp.post('/guias/<int:guia_id>/progreso')
@login_required
def progreso(guia_id):
    """Hasta qué paso llegué. Nunca baja dentro de la misma versión."""
    g = db.session.get(Guia, guia_id)
    if not g:
        return jsonify({"message": "No existe esa guía"}), 404
    try:
        vistos = max(0, min(int((request.get_json(silent=True) or {}).get('vistos', 0)), len(g.pasos or [])))
    except (TypeError, ValueError):
        return jsonify({'message': 'vistos inválido'}), 400
    p = GuiaProgreso.query.filter_by(user_id=current_user.id, guia_id=g.id).first()
    if not p:
        p = GuiaProgreso(user_id=current_user.id, guia_id=g.id, version=g.version, pasos_vistos=0)
        db.session.add(p)
    if p.version != g.version:
        p.version, p.pasos_vistos, p.terminada_at = g.version, 0, None
    p.pasos_vistos = max(p.pasos_vistos or 0, vistos)
    if p.pasos_vistos >= len(g.pasos or []) and not p.terminada_at:
        p.terminada_at = datetime.utcnow()
    db.session.commit()
    return jsonify({'vistos': p.pasos_vistos, 'pendiente': _pendiente(g, p)})


def _limpiar_pasos(pasos):
    if not isinstance(pasos, list):
        raise ValueError('pasos tiene que ser una lista')
    limpios = []
    for n, p in enumerate(pasos, 1):
        if not isinstance(p, dict):
            raise ValueError(f'El paso {n} no es válido')
        paso = {k: str(p.get(k) or '').strip() for k in CAMPOS_PASO}
        if not paso['titulo'] or not paso['voz']:
            raise ValueError(f'El paso {n} necesita título y lo que dice la voz')
        limpios.append(paso)
    return limpios


def _slug(texto):
    base = re.sub(r'[^a-z0-9]+', '-', (texto or '').lower()).strip('-')[:60] or 'guia'
    slug, n = base, 2
    while Guia.query.filter_by(slug=slug).first():
        slug, n = f'{base}-{n}', n + 1
    return slug


def _aplicar(g, datos):
    if 'titulo' in datos:
        g.titulo = str(datos['titulo'] or '').strip()[:160]
    if 'descripcion' in datos:
        g.descripcion = str(datos['descripcion'] or '').strip()[:500]
    if 'roles' in datos:
        g.roles = [str(r) for r in (datos['roles'] or []) if r]
    if 'activa' in datos:
        g.activa = bool(datos['activa'])
    if 'orden' in datos:
        g.orden = int(datos['orden'] or 0)
    if 'pasos' in datos:
        pasos = _limpiar_pasos(datos['pasos'])
        if pasos != (g.pasos or []):
            g.pasos = pasos
            g.version = (g.version or 0) + 1
            g.version_at = datetime.utcnow()
    if not g.titulo:
        raise ValueError('La guía necesita un título')
    g.actualizado_por = current_user.id


@bp.post('/guias')
@login_required
def crear():
    if not _edita(current_user):
        return jsonify({'message': 'Solo la dirección comercial, admin u operador editan guías'}), 403
    datos = request.get_json(silent=True) or {}
    g = Guia(slug=_slug(datos.get('titulo')), titulo='', roles=[], pasos=[], version=0)
    try:
        _aplicar(g, {'pasos': [], **datos})
    except ValueError as e:
        return jsonify({'message': str(e)}), 400
    g.version = max(g.version, 1)
    db.session.add(g)
    db.session.commit()
    return jsonify(g.a_dict()), 201


@bp.put('/guias/<int:guia_id>')
@login_required
def editar(guia_id):
    if not _edita(current_user):
        return jsonify({'message': 'Solo la dirección comercial, admin u operador editan guías'}), 403
    g = db.session.get(Guia, guia_id)
    if not g:
        return jsonify({"message": "No existe esa guía"}), 404
    try:
        _aplicar(g, request.get_json(silent=True) or {})
    except ValueError as e:
        db.session.rollback()
        return jsonify({'message': str(e)}), 400
    db.session.commit()
    return jsonify(g.a_dict())


@bp.get('/guias/todas')
@login_required
def todas():
    """Para el editor: también las archivadas."""
    if not _edita(current_user):
        return jsonify({'message': 'Sin acceso'}), 403
    return jsonify([g.a_dict() for g in Guia.query.order_by(Guia.orden, Guia.id)])
