"""La herramienta Reuniones (ventanas/herramientas/reuniones/): auditar lo que salió de cada reunión del equipo y
de cada Loom (ADR-W518). Cada uno ve las reuniones donde estuvo o tiene algo; admin y operador, todas.

- GET  /api/reuniones-learnito                 lista (filtros en el frontend)
- GET  /api/reuniones-learnito/<id>            detalle con el estado de Leadership
- POST /api/reuniones-learnito/<id>/accion     lo de la tarjeta + crear/descartar propuesta
- POST /api/reuniones-learnito/<id>/reintentar si Learnito no pudo leerla (admin)
- GET/PUT /api/reuniones-learnito/canales      a qué canal avisa cada serie (PUT: admin)
"""
import logging
from datetime import datetime, timedelta

from flask import jsonify, request
from flask_login import current_user, login_required
from sqlalchemy import func

from app import db
from app.api import bp
from app.models import MeetingNote
from app.models.user import ROLE_ADMIN, ROLE_OPERATOR
from app.services.reuniones_learnito import acciones, config, equipo, tarjeta

logger = logging.getLogger(__name__)

DIAS = 60


def _admin():
    return bool({ROLE_ADMIN, ROLE_OPERATOR} & set(current_user.roles or []))


def _yo():
    return (current_user.email or '').lower()


def _involucra(a, email):
    return (email in (a.get('presentes') or []) or (a.get('loom') or {}).get('autor') == email
            or any(t.get('hace') == email or t.get('pide') == email for t in a.get('tareas', []))
            or any(q.get('a') == email for q in a.get('preguntas', [])))


def _visible(nota):
    a = nota.analysis or {}
    return _admin() or _involucra(a, _yo())


def _fila(nota):
    """Lo de la lista, con el último estado visto (sin pedirle a Leadership)."""
    a = nota.analysis or {}
    estados = [tarjeta.estado(t) for t in a.get('tareas', [])]
    preguntas = a.get('preguntas', [])
    gente = sorted({*a.get('presentes', []), *[t['hace'] for t in a.get('tareas', []) if t.get('hace')],
                    *[q['a'] for q in preguntas]})
    return {
        'id': nota.id, 'origen': 'loom' if nota.loom_id else 'meet', 'titulo': a.get('titulo') or nota.title,
        'serie': nota.series, 'fecha': nota.meeting_at.isoformat() + 'Z' if nota.meeting_at else None,
        'grupal': bool(a.get('grupal')), 'estado': a.get('estado'), 'error': a.get('error'),
        'canal': a.get('canal'), 'avisada': bool((a.get('aviso') or {}).get('mensaje')),
        'resumen': a.get('resumen'), 'gente': gente,
        'cuentas': {
            'tareas': sum(e not in ('descartada', 'propuesta') for e in estados),
            'abiertas': sum(e in tarjeta.ABIERTAS for e in estados),
            'hechas': estados.count('hecha'), 'vencidas': estados.count('vencida'),
            'propuestas': estados.count('propuesta'),
            'sin_dueno': sum(1 for t in a.get('tareas', []) if not t.get('hace') and t.get('local') != 'descartada'),
            'preguntas': sum(q.get('estado') == 'abierta' for q in preguntas),
            'arrastra': sum('volvió' in (v.get('texto') or '').lower() for v in a.get('avisos', [])),
        },
        # Lo abierto, para la pestaña Pendientes (con el último estado visto).
        'abierto': {
            'tareas': [{'k': t['k'], 'titulo': t['titulo'], 'hace': t.get('hace'), 'estado': e,
                        'fecha': (t.get('ultimo') or {}).get('fecha') or t.get('fecha')}
                       for t, e in zip(a.get('tareas', []), estados) if e in tarjeta.ABIERTAS or (not t.get('hace') and e == 'sin_crear')],
            'preguntas': [{'id': q['id'], 'texto': q['texto'], 'a': q['a'], 'estado': q.get('estado')}
                          for q in preguntas if q.get('estado') in ('abierta', 'proxima')],
        },
    }


@bp.route('/reuniones-learnito', methods=['GET'])
@login_required
def reuniones_lista():
    desde = datetime.utcnow() - timedelta(days=DIAS)
    notas = (MeetingNote.query.filter(MeetingNote.analysis.isnot(None), MeetingNote.meeting_at >= desde)
             .order_by(MeetingNote.meeting_at.desc()).all())
    filas = [_fila(n) for n in notas if _visible(n)]
    return jsonify({'reuniones': filas, 'yo': _yo(), 'admin': _admin(), 'equipo': equipo.gente(semillas=[_yo()])}), 200


def _nota(nota_id):
    nota = MeetingNote.query.get(nota_id)
    if not nota or not nota.analysis or not _visible(nota):
        return None
    return nota


def _detalle(nota):
    a = nota.analysis or {}
    return {**_fila(nota), 'analisis': {k: a.get(k) for k in ('resumen', 'decisiones', 'trabas', 'tareas', 'preguntas', 'avisos', 'presentes', 'loom', 'aviso')},
            'tarjeta': tarjeta.de(nota, _yo()) if a.get('estado') == 'ok' else None,
            'links': {'grabacion': nota.doc_url if nota.loom_id else nota.recording_url,
                      'notas': None if nota.loom_id else nota.doc_url, 'transcripcion': nota.transcript_url}}


@bp.route('/reuniones-learnito/<int:nota_id>', methods=['GET'])
@login_required
def reuniones_detalle(nota_id):
    nota = _nota(nota_id)
    if not nota:
        return jsonify({'error': 'no_esta', 'mensaje': 'Esa reunión no está o no es tuya.'}), 404
    return jsonify(_detalle(nota)), 200


@bp.route('/reuniones-learnito/<int:nota_id>/accion', methods=['POST'])
@login_required
def reuniones_accion(nota_id):
    nota = _nota(nota_id)
    if not nota:
        return jsonify({'error': 'no_esta', 'mensaje': 'Esa reunión no está o no es tuya.'}), 404
    datos = request.get_json(silent=True) or {}
    try:
        if datos.get('accion') == 'crear_propuesta':
            acciones.crear_propuesta(nota, _yo(), datos.get('tarea'), datos.get('cambios') or {})
        elif datos.get('accion') == 'descartar_propuesta':
            acciones.descartar_propuesta(nota, datos.get('tarea'))
        else:
            acciones.ejecutar(nota, _yo(), datos)
    except acciones.AccionError as e:
        return jsonify({'error': 'accion', 'mensaje': e.mensaje}), e.status
    return jsonify(_detalle(nota)), 200


@bp.route('/reuniones-learnito/<int:nota_id>/reintentar', methods=['POST'])
@login_required
def reuniones_reintentar(nota_id):
    nota = MeetingNote.query.get(nota_id)
    if not _admin() or not nota or (nota.analysis or {}).get('estado') != 'error':
        return jsonify({'error': 'no_esta', 'mensaje': 'Solo se reintenta una que falló.'}), 404
    nota.analysis, nota.analyzed_at = None, None
    db.session.commit()
    return jsonify({'ok': True, 'mensaje': 'Learnito la vuelve a leer en la próxima vuelta (15 min).'}), 200


@bp.route('/reuniones-learnito/canales', methods=['GET'])
@login_required
def reuniones_canales():
    filas = (db.session.query(MeetingNote.series, func.count(), func.max(MeetingNote.meeting_at))
             .filter(MeetingNote.de_drive(), MeetingNote.category == 'team', MeetingNote.series.isnot(None),
                     MeetingNote.meeting_at >= datetime.utcnow() - timedelta(days=DIAS))
             .group_by(MeetingNote.series).order_by(func.count().desc()).all())
    elegidos = config.canales()
    return jsonify({
        'opciones': [{'valor': k, 'texto': v} for k, v in config.CANALES.items()], 'por_defecto': config.CANAL_POR_DEFECTO,
        'series': [{'serie': s, 'notas': n, 'ultima': u.isoformat() + 'Z' if u else None,
                    'canal': elegidos.get(s) or config.CANAL_POR_DEFECTO} for s, n, u in filas],
    }), 200


@bp.route('/reuniones-learnito/canales', methods=['PUT'])
@login_required
def reuniones_canal_elegir():
    if not _admin():
        return jsonify({'error': 'permiso', 'mensaje': 'Solo admin u operador.'}), 403
    datos = request.get_json(silent=True) or {}
    try:
        config.elegir_canal((datos.get('serie') or '').strip(), datos.get('canal'))
    except ValueError as e:
        return jsonify({'error': 'canal', 'mensaje': str(e)}), 422
    return jsonify({'ok': True}), 200
