"""La herramienta Reuniones (ventanas/herramientas/reuniones/): auditar lo que salió de cada reunión del equipo y
de cada Loom (ADR-W518). Cada uno ve las reuniones donde estuvo o tiene algo, y de ellas solo lo suyo; quien coordina,
lo de todos en las que estuvo (ADR-W695); admin y operador, todo.

- GET  /api/reuniones-learnito                 lista (filtros en el frontend)
- GET  /api/reuniones-learnito/<id>            detalle con el estado de Leadership
- POST /api/reuniones-learnito/<id>/accion     lo de la tarjeta + crear/descartar propuesta
- POST /api/reuniones-learnito/<id>/reintentar si Learnito no pudo leerla (admin)
"""
import logging
from datetime import datetime, timedelta

from flask import jsonify, request
from flask_login import current_user, login_required

from app import db
from app.api import bp
from app.models import MeetingNote
from app.models.user import ROLE_ADMIN, ROLE_OPERATOR
from app.services.reuniones_learnito import acciones, equipo, procesar, tarjeta, visibilidad

logger = logging.getLogger(__name__)

DIAS = 60


def _admin():
    return bool({ROLE_ADMIN, ROLE_OPERATOR} & set(current_user.roles or []))


def _yo():
    return (current_user.email or '').lower()


def _involucra(a, email):
    return (visibilidad.estuvo(a, email) or visibilidad.misma((a.get('loom') or {}).get('autor'), email)
            or any(visibilidad.misma(t.get('hace'), email) for t in a.get('tareas', []))
            or any(visibilidad.misma(x.get('a'), email) for x in [*a.get('preguntas', []), *a.get('avisos', [])]))


def _visible(nota):
    a = nota.analysis or {}
    return _admin() or _involucra(a, _yo())


def _visto(nota):
    """El análisis, recortado a lo que puede ver quien mira."""
    return visibilidad.para(nota, _yo(), _admin())


def _fila(nota):
    """Lo de la lista, con el último estado visto (sin pedirle a Leadership)."""
    a = _visto(nota)
    estados = [tarjeta.estado(t) for t in a.get('tareas', [])]
    preguntas = a.get('preguntas', [])
    gente = sorted({*a.get('presentes', []), *[t['hace'] for t in a.get('tareas', []) if t.get('hace')],
                    *[q['a'] for q in preguntas]})
    return {
        'id': nota.id, 'origen': 'loom' if nota.loom_id else 'meet', 'titulo': a.get('titulo') or nota.title,
        'serie': nota.series, 'fecha': nota.meeting_at.isoformat() + 'Z' if nota.meeting_at else None,
        'grupal': bool(a.get('grupal')), 'estado': a.get('estado'), 'error': a.get('error'),
        'canal': procesar.canal_de(nota), 'avisada': bool((a.get('aviso') or {}).get('mensaje')),
        'resumen': a.get('resumen'), 'gente': gente,
        'cuentas': {
            'tareas': sum(e not in ('descartada', 'eliminada', 'propuesta') for e in estados),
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
    a = _visto(nota)
    ve_reunion = _admin() or visibilidad.ve_reunion(nota, _yo())
    return {**_fila(nota), 'analisis': {k: a.get(k) for k in ('resumen', 'decisiones', 'trabas', 'tareas', 'preguntas', 'avisos', 'presentes', 'loom', 'aviso')},
            'tarjeta': tarjeta.de(nota, _yo(), todo=_admin()) if a.get('estado') == 'ok' else None,
            'links': {'grabacion': nota.doc_url if nota.loom_id else nota.recording_url,
                      'notas': None if nota.loom_id else nota.doc_url, 'transcripcion': nota.transcript_url} if ve_reunion else {}}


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
        if datos.get('accion') in ('crear_propuesta', 'descartar_propuesta') and not any(
                t['k'] == datos.get('tarea') for t in _visto(nota).get('tareas', [])):
            raise acciones.AccionError('Esa tarea no está en la reunión.', 404)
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

