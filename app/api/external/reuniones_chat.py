"""Reuniones con Learnito para la Academia (ADR-W518): la tarjeta viva del chat, sus clics y los Looms del chat.
Mismo token que el resto de la API de la Academia (ACADEMY_INBOUND_API_TOKEN). Contrato en docs/MODELO/REUNIONES.md §4.

- GET  /reuniones/<id>/tarjeta?email=   lo que ve esa persona
- POST /reuniones/<id>/accion           {email, accion: hecha|no_es_mia|responder|proxima, tarea?, pregunta?, valor?, texto?}
- GET  /reuniones/mias?email=         sus tareas abiertas de reuniones, para «Me piden» (ADR-W538)
- GET  /reuniones/hechas?email=&dias=  las que dio por hechas, con cuándo, para «Hice» (ADR-W611)
- POST /chat/loom                       {url, email, canal, mensaje} → 202; la tarjeta llega después como respuesta
"""
import logging
import threading

from flask import current_app, jsonify, request

from app.api.external import bp
from app.decorators import require_academy_token
from app.models import MeetingNote
from app.services.reuniones_learnito import acciones, loom, tarjeta

logger = logging.getLogger(__name__)


def _nota(nota_id):
    nota = MeetingNote.query.get(nota_id)
    return nota if nota and (nota.analysis or {}).get('estado') == 'ok' else None


def _email(nota=None):
    """Quién mira: el email de la Academia o uno de sus alias (`alias`, separados por coma; Mario usa otro correo en
    Work y Leadership). Gana el que aparece en la reunión."""
    datos = request.args if request.method == 'GET' else (request.get_json(silent=True) or {})
    emails = [e.strip().lower() for e in [datos.get('email') or '', *str(datos.get('alias') or '').split(',')] if e.strip()]
    if nota and emails:
        a = nota.analysis or {}
        de_la_reunion = {*a.get('presentes', []), *[t.get('hace') for t in a.get('tareas', [])],
                         *[q.get('a') for q in a.get('preguntas', [])], *[v.get('a') for v in a.get('avisos', [])],
                         (a.get('loom') or {}).get('autor')}
        return next((e for e in emails if e in de_la_reunion), emails[0])
    return emails[0] if emails else ''


@bp.route('/reuniones/<int:nota_id>/tarjeta', methods=['GET'])
@require_academy_token
def reunion_tarjeta(nota_id):
    nota = _nota(nota_id)
    if not nota:
        return jsonify({'error': 'no_esta', 'mensaje': 'Esa reunión no tiene análisis.'}), 404
    return jsonify(tarjeta.de(nota, _email(nota))), 200


@bp.route('/reuniones/mias', methods=['GET'])
@require_academy_token
def reuniones_mias():
    emails = [e.strip().lower() for e in [request.args.get('email') or '', *str(request.args.get('alias') or '').split(',')]]
    if not any(emails):
        return jsonify({'error': 'email', 'mensaje': 'Falta quién mira.'}), 400
    return jsonify({'tareas': tarjeta.mias(emails)}), 200


@bp.route('/reuniones/hechas', methods=['GET'])
@require_academy_token
def reuniones_hechas():
    emails = [e.strip().lower() for e in [request.args.get('email') or '', *str(request.args.get('alias') or '').split(',')]]
    if not any(emails):
        return jsonify({'error': 'email', 'mensaje': 'Falta quién mira.'}), 400
    dias = min(max(request.args.get('dias', 14, type=int), 1), 60)
    return jsonify({'tareas': tarjeta.hechas(emails, dias)}), 200


@bp.route('/reuniones/<int:nota_id>/accion', methods=['POST'])
@require_academy_token
def reunion_accion(nota_id):
    nota = _nota(nota_id)
    email = _email(nota)
    if not nota:
        return jsonify({'error': 'no_esta', 'mensaje': 'Esa reunión no tiene análisis.'}), 404
    if not email:
        return jsonify({'error': 'email', 'mensaje': 'Falta quién lo hace.'}), 400
    try:
        acciones.ejecutar(nota, email, request.get_json(silent=True) or {})
    except acciones.AccionError as e:
        return jsonify({'error': 'accion', 'mensaje': e.mensaje}), e.status
    return jsonify(tarjeta.de(nota, email)), 200


@bp.route('/chat/loom', methods=['POST'])
@require_academy_token
def chat_loom():
    datos = request.get_json(silent=True) or {}
    url, email = (datos.get('url') or '').strip(), (datos.get('email') or '').strip().lower()
    if not loom.video_id(url) or not email:
        return jsonify({'error': 'datos', 'mensaje': 'Falta un link de Loom o quién lo pegó.'}), 400
    app = current_app._get_current_object()
    canal, mensaje = datos.get('canal'), datos.get('mensaje')

    def correr():
        with app.app_context():
            loom.procesar_link(url, email, canal, mensaje)

    if app.testing:
        correr()
    else:
        threading.Thread(target=correr, daemon=True).start()
    return jsonify({'ok': True}), 202
