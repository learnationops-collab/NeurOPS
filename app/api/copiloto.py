"""Learnito en Work: el chat de todo el equipo con el cerebro de Learnito, que vive en la Academia (su
VISION/LEARNITO_COMO_SERVICIO.md y ADR-188 y ADR-190 de allá).

`/learnito` le pasa al cerebro la pregunta o el botón que tocó la persona y quién es; la Academia guarda la
conversación, cuenta el gasto con su tope (por sistema y por persona) y le pide los datos a Work por su conector
(app/services/learnito_conector.py), con el alcance de cada rol: la dirección ve todo y el resto, lo suyo y el
ranking (app/services/tablas/alcance.py). `/learnito/confirmar` hace (o descarta) la acción que propuso una
respuesta, `/learnito/calificar` califica la conversación y `/learnito/historial` (con su detalle) devuelve las pasadas.

El "@" del chat y el menú "/" (ADR-194 de la Academia) los resuelve Work con lo suyo: `/learnito/personas` busca
clientes y gente del equipo, y `/learnito/acciones` lista las acciones simples, que el cerebro arma sin IA.

Dos reglas del cerebro (24/10): cada conversación tiene un tope de uso (la respuesta trae `uso.conversacion`; al
llegar, la Academia responde `conversacion_agotada`) y para abrir otra hay que calificar las anteriores
(`calificar_pendientes` con `pendientes`; `/learnito/pendientes` las lista).

Hasta el 24/10/2026 los closers tenían un copiloto propio acá (Claude con tres herramientas); esas herramientas
pasaron al conector (app/services/copiloto_herramientas.py).
"""
from flask import Blueprint, jsonify, request
from flask_login import current_user

from app import db
from app.decorators import copiloto_required
from app.models import LearnitoConversacion
from app.services import learnito_conector, learnito_motor
from app.services.learnation_service import LearnationAPIError, LearnationService

bp = Blueprint('copiloto_api', __name__)

MAX_CARACTERES = 4000


# Nombres viejos de zona que la Academia no acepta (valida con la lista actual de PHP): con
# «America/Buenos_Aires» respondía 422 y Learnito no contestaba (26/11/2026).
ZONAS_ACTUALES = {
    'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
    'America/Cordoba': 'America/Argentina/Cordoba',
    'America/Catamarca': 'America/Argentina/Catamarca',
    'America/Jujuy': 'America/Argentina/Jujuy',
    'America/Mendoza': 'America/Argentina/Mendoza',
}


def _quien(user):
    zona = ZONAS_ACTUALES.get(user.timezone, user.timezone)
    datos = {'id': user.id, 'nombre': user.username or user.email, 'email': user.email, 'rol': user.role,
             'zona': zona}
    return {k: v for k, v in datos.items() if v}


def _a_la_academia(accion, cuerpo):
    """(respuesta, estado) del cerebro; un error suyo vuelve con su mensaje (tope, ocupado, sin clave…)."""
    try:
        return LearnationService.learnito(accion, {'quien': _quien(current_user), **cuerpo}), 200
    except LearnationAPIError as e:
        p = e.payload if isinstance(e.payload, dict) else {}
        # Una acción que no se pudo hacer vuelve en `detalle` como «work no respondió «executeAction»: <motivo>».
        detalle = p.get('detalle') if isinstance(p.get('detalle'), list) else []
        motivo = str(detalle[0]).split('»: ', 1)[-1] if p.get('codigo') == 'pedido_invalido' and detalle else None
        error = {'error': motivo or p.get('mensaje') or 'Learnito no respondió. Probá de nuevo en un rato.',
                 'codigo': p.get('codigo')}
        # Para abrir otra conversación hay que calificar las anteriores: la Academia manda cuáles.
        if isinstance(p.get('pendientes'), list):
            error['pendientes'] = p['pendientes']
        return error, e.status_code or 502


@bp.route('/learnito', methods=['POST'])
@copiloto_required
def learnito():
    """Una pregunta (o un botón de una respuesta anterior) al cerebro: {pregunta | boton, conversacion_id?}."""
    cuerpo = request.get_json(silent=True) or {}
    pedido = {k: cuerpo[k] for k in ('pregunta', 'boton', 'conversacion_id') if cuerpo.get(k) not in (None, '')}
    if isinstance(pedido.get('pregunta'), str):
        pedido['pregunta'] = pedido['pregunta'].strip()[:MAX_CARACTERES]
    # Archivos para que los lea (imagen, PDF o texto en base64; ADR-W252, su ADR-248): los valida la Academia.
    adjuntos = [a for a in (cuerpo.get('adjuntos') or [])[:3] if isinstance(a, dict) and a.get('datos')]
    if adjuntos:
        pedido['adjuntos'] = [{'nombre': str(a.get('nombre') or 'archivo')[:200], 'tipo': str(a.get('tipo') or ''),
                               'datos': str(a['datos'])} for a in adjuntos]
    if not pedido.get('pregunta') and not isinstance(pedido.get('boton'), dict) and not adjuntos:
        return jsonify({'error': 'Escribí una pregunta.'}), 400
    # El motor de Work primero (Learnito 1.1, ADR-W306): lo que Work ya sabe sale sin IA y sin ir a la Academia.
    # `ia: true` (el botón «Analizar con IA») lo saltea.
    if pedido.get('pregunta') and not adjuntos and not pedido.get('boton'):
        if not cuerpo.get('ia'):
            mensaje = learnito_motor.responder(current_user, pedido['pregunta'])
            if mensaje:
                return jsonify({'conversacion_id': pedido.get('conversacion_id'), 'mensaje_indice': None,
                                'mensaje': mensaje, 'uso': None}), 200
        pedido['pregunta'] = learnito_motor.al_cerebro(current_user, pedido['pregunta'])[:MAX_CARACTERES * 2]
    data, estado = _a_la_academia('ask', pedido)
    if estado != 200:
        return jsonify(data), estado
    return jsonify({k: data.get(k) for k in ('conversacion_id', 'mensaje_indice', 'mensaje', 'uso')}), 200


@bp.route('/learnito/confirmar', methods=['POST'])
@copiloto_required
def learnito_confirmar():
    """{conversacion_id, mensaje, texto?, descartar?}: hace la acción propuesta (con el texto editado) o la descarta."""
    cuerpo = request.get_json(silent=True) or {}
    if not isinstance(cuerpo.get('conversacion_id'), int) or not isinstance(cuerpo.get('mensaje'), int):
        return jsonify({'error': 'Falta la conversación o el mensaje.'}), 400
    pedido = {'conversacion_id': cuerpo['conversacion_id'], 'mensaje': cuerpo['mensaje']}
    if cuerpo.get('descartar'):
        pedido['descartar'] = True
    elif isinstance(cuerpo.get('texto'), str) and cuerpo['texto'].strip():
        pedido['texto'] = cuerpo['texto'].strip()[:MAX_CARACTERES]
    data, estado = _a_la_academia('confirm', pedido)
    return jsonify(data), estado


@bp.route('/learnito/pedidos', methods=['POST'])
@copiloto_required
def learnito_pedidos():
    """{items: [{tipo, texto}]}: carga los pedidos de la tarjeta que armó el motor, ya corregidos (ADR-W371)."""
    from app.services import pedidos
    items = (request.get_json(silent=True) or {}).get('items')
    if not isinstance(items, list) or not any(isinstance(i, dict) and str(i.get('texto') or '').strip() for i in items):
        return jsonify({'error': 'No hay ningún pedido para cargar.'}), 400
    creados = pedidos.crear(current_user, [i for i in items if isinstance(i, dict)], request.headers.get('User-Agent'))
    return jsonify({'pedidos': creados}), 201


@bp.route('/learnito/personas', methods=['GET'])
@copiloto_required
def learnito_personas():
    """El "@" del chat: {personas: [{id, nombre, detalle, tipo: persona | equipo}]}, con el alcance de quien busca."""
    return jsonify({'personas': learnito_conector.mentions(current_user, request.args.get('q') or '')}), 200


@bp.route('/learnito/acciones', methods=['GET'])
@copiloto_required
def learnito_acciones():
    """El menú "/" del chat: {acciones: [{clave, nombre, detalle, motor}]}: las capacidades del motor que esta persona
    puede usar (`motor`: salen sin IA) y las acciones simples, que arma el cerebro."""
    return jsonify({'acciones': learnito_motor.menu(current_user)}), 200


@bp.route('/learnito/pendientes', methods=['GET'])
@copiloto_required
def learnito_pendientes():
    """Las conversaciones sin calificar de quien pregunta: {pendientes: [{id, titulo, fecha, porcentaje}]}."""
    data, estado = _a_la_academia('pending', {})
    if estado != 200:
        return jsonify(data), estado
    return jsonify({'pendientes': data.get('pendientes') or []}), 200


@bp.route('/learnito/historial', methods=['GET'])
@copiloto_required
def learnito_historial():
    """Las conversaciones pasadas de quien pregunta: {conversaciones: [{id, titulo, fecha, calificacion, porcentaje}]}."""
    data, estado = _a_la_academia('history', {})
    if estado != 200:
        return jsonify(data), estado
    # Con lo de Work (ADR-W251): el nombre que le puso y si la fijó; las fijadas, arriba.
    prefs = {p.conversacion_id: p for p in LearnitoConversacion.query.filter_by(user_id=current_user.id)}
    lista = []
    for c in data.get('conversaciones') or []:
        p = prefs.get(c.get('id'))
        lista.append({**c, 'titulo': (p and p.titulo) or c.get('titulo'), 'fijada': bool(p and p.fijada)})
    lista.sort(key=lambda c: not c['fijada'])
    return jsonify({'conversaciones': lista}), 200


@bp.route('/learnito/historial/<int:conversacion_id>', methods=['DELETE'])
@copiloto_required
def learnito_borrar(conversacion_id):
    """Borra una conversación de la lista (ADR-W252): la Academia la archiva y deja de pedir que se califique."""
    data, estado = _a_la_academia('archive', {'conversacion_id': conversacion_id})
    if estado == 200:
        LearnitoConversacion.query.filter_by(user_id=current_user.id, conversacion_id=conversacion_id).delete()
        db.session.commit()
    return jsonify(data), estado


@bp.route('/learnito/historial/<int:conversacion_id>', methods=['PATCH'])
@copiloto_required
def learnito_ordenar(conversacion_id):
    """{titulo?, fijada?}: renombra o fija una conversación propia, solo en Work (ADR-W251). Título vacío vuelve al de la Academia."""
    cuerpo = request.get_json(silent=True) or {}
    p = LearnitoConversacion.query.filter_by(user_id=current_user.id, conversacion_id=conversacion_id).first()
    if not p:
        p = LearnitoConversacion(user_id=current_user.id, conversacion_id=conversacion_id)
        db.session.add(p)
    if 'titulo' in cuerpo:
        p.titulo = (str(cuerpo.get('titulo') or '').strip()[:120]) or None
    if 'fijada' in cuerpo:
        p.fijada = bool(cuerpo.get('fijada'))
    db.session.commit()
    return jsonify({'id': conversacion_id, 'titulo': p.titulo, 'fijada': p.fijada}), 200


@bp.route('/learnito/historial/<int:conversacion_id>', methods=['GET'])
@copiloto_required
def learnito_conversacion(conversacion_id):
    """Una conversación pasada con todos sus mensajes, para releerla o seguirla con `/learnito`."""
    data, estado = _a_la_academia('conversation', {'conversacion_id': conversacion_id})
    if estado != 200:
        return jsonify(data), estado
    return jsonify({'conversacion': data.get('conversacion')}), 200


@bp.route('/learnito/calificar', methods=['POST'])
@copiloto_required
def learnito_calificar():
    """{conversacion_id, calificacion: insatisfactoria | regular | satisfactoria | null, nota?}"""
    cuerpo = request.get_json(silent=True) or {}
    data, estado = _a_la_academia('rate', {'conversacion_id': cuerpo.get('conversacion_id'),
                                           'calificacion': cuerpo.get('calificacion') or None,
                                           'nota': (cuerpo.get('nota') or '')[:500] or None})
    return jsonify(data), estado
