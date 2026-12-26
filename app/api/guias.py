"""Guías narradas (ADR-W459): la biblioteca de cada uno, su progreso y el editor (dirección comercial, admin,
operador)."""
import logging
import re
from datetime import datetime, timedelta

from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from app import db
from app.models import get_impersonation_state
from app.models.guia import CRITICA, NORMAL, Guia, GuiaAsignacion, GuiaProgreso
from app.services import guias_impacto

logger = logging.getLogger(__name__)
bp = Blueprint('guias', __name__)

EDITORES = ('admin', 'operator', 'director_comercial')
CAMPOS_PASO = ('sec', 'titulo', 'voz', 'ruta', 'abrir', 'objetivo')
PLAZO_DIAS = {CRITICA: 3, NORMAL: 7}


def _edita(u):
    return any(u.tiene_rol(r) for r in EDITORES)


def _es_para(guia, u, asig=None):
    """Lo asignado o quitado a la persona manda (ADR-W641); si no hay nada, sus roles."""
    if asig:
        return asig.asignada
    return not guia.roles or any(u.tiene_rol(r) for r in guia.roles)


def _pendiente(guia, prog):
    if not prog or prog.version != guia.version:
        return True
    if guia.practica:
        return not prog.aprobada_at
    # Lo terminado sigue terminado aunque después se sume un paso sin volver a pedirla.
    return not prog.terminada_at and prog.pasos_vistos < len(guia.pasos or [])


def progreso_de(guia, u):
    """El avance de esa persona en la versión vigente; si no había o era de otra versión, desde cero."""
    p = GuiaProgreso.query.filter_by(user_id=u.id, guia_id=guia.id).first()
    if not p:
        p = GuiaProgreso(user_id=u.id, guia_id=guia.id)
        p.reiniciar(guia.version)
        db.session.add(p)
    elif p.version != guia.version:
        p.reiniciar(guia.version)
    return p


def estado_de(guia, prog):
    """Cómo va una persona: sin_abrir, viendo y vista (narrada); practicando, aprobada y aprobada_ayuda (práctica)."""
    p = prog if prog and prog.version == guia.version else None
    misiones = [m for m in guia.misiones() if m in (p.misiones or [])] if p and guia.practica else []
    pendiente = _pendiente(guia, prog)
    if not pendiente:
        estado = 'vista' if not guia.practica else 'aprobada_ayuda' if p.con_ayuda or p.intentos > 1 else 'aprobada'
    elif p and (p.pasos_vistos or misiones or p.intentos):
        estado = 'practicando' if guia.practica else 'viendo'
    else:
        estado = 'sin_abrir'
    return {'estado': estado, 'vistos': p.pasos_vistos if p else 0, 'pendiente': pendiente, 'misiones': misiones,
            'intentos': p.intentos if p else 0,
            'pospuesta_hasta': p.pospuesta_hasta.isoformat() + 'Z' if p and p.pospuesta_hasta else None}


def _vence(guia, u, asig=None):
    """3 días (crítica) o 7 (normal) desde que rige la versión, desde que la persona entró al equipo o desde que se la asignaron: lo último
    (ADR-W569, W641)."""
    desde = max(guia.version_at or guia.created_at or datetime.utcnow(), u.created_at or datetime.min,
                asig.asignada_at if asig and asig.asignada else datetime.min)
    return desde + timedelta(days=PLAZO_DIAS.get(guia.importancia, PLAZO_DIAS[NORMAL]))


def _obligatoria(guia, prog, vence, ahora):
    """Se abre sola: crítica, vencida y sin un «Seguir después» de las últimas 24 h."""
    pospuesta = prog and prog.version == guia.version and prog.pospuesta_hasta and prog.pospuesta_hasta > ahora
    return guia.importancia == CRITICA and vence <= ahora and not pospuesta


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
        mia, avance, vence = _es_para(g, u, asig), estado_de(g, p), _vence(g, u, asig)
        debe = mia and avance['pendiente']
        salida.append({**g.a_dict(), 'mia': mia, **avance, 'misiones_total': len(g.misiones()) if g.practica else 0,
                       'vence': vence.isoformat() + 'Z', 'vencida': debe and vence <= ahora,
                       'obligatoria': debe and _obligatoria(g, p, vence, ahora)})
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
    if get_impersonation_state()[0]:  # verla simulando no la da por vista a la persona
        return jsonify({'message': 'Simulando no se guarda el avance'}), 403
    p = progreso_de(g, current_user)
    p.pasos_vistos = max(p.pasos_vistos or 0, vistos)
    # Con práctica, llegar al último paso no la termina: la termina aprobar la evaluación.
    if not g.practica and p.pasos_vistos >= len(g.pasos or []) and not p.terminada_at:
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
        espera = str(p.get('espera') or '').strip()[:60]  # qué acción lo hace avanzar; vacío, al terminar la voz
        if espera:
            paso['espera'] = espera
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
    if 'importancia' in datos:
        if datos['importancia'] not in PLAZO_DIAS:
            raise ValueError('La importancia es crítica o normal')
        if datos['importancia'] == CRITICA and g.importancia == NORMAL:
            g.version_at = datetime.utcnow()  # los 3 días corren desde ahora: si no, se le abriría de golpe a todos
        g.importancia = datos['importancia']
    if 'practica' in datos:
        g.practica = str(datos['practica'] or '').strip()[:60] or None
    if 'impacto' in datos:
        if datos['impacto'] and datos['impacto'] not in guias_impacto.MEDIDAS:
            raise ValueError('Esa medida no existe')
        g.impacto = datos['impacto'] or None
    # Un retoque puede no volver a pedirse (`volver_a_pedir: false`); sin decirlo, se pide si cambiaron los pasos.
    pedir = datos.get('volver_a_pedir') is True
    if 'pasos' in datos:
        pasos = _limpiar_pasos(datos['pasos'])
        if pasos != (g.pasos or []):
            g.pasos = pasos
            pedir = pedir or datos.get('volver_a_pedir') is not False or not g.version
    if pedir:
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


@bp.get('/guias/medidas')
@login_required
def medidas():
    """Para el editor: qué se puede medir después de aprobar una guía."""
    if not _edita(current_user):
        return jsonify({'message': 'Sin acceso'}), 403
    return jsonify(guias_impacto.opciones())


@bp.get('/guias/todas')
@login_required
def todas():
    """Para el editor: también las archivadas."""
    if not _edita(current_user):
        return jsonify({'message': 'Sin acceso'}), 403
    return jsonify([g.a_dict() for g in Guia.query.order_by(Guia.orden, Guia.id)])
