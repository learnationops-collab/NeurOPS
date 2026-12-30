"""Programar y cancelar seguimientos condicionales (`seguimientos.py`) desde el chat, colgado del blueprint
del Inbox y abierto al setter (`ACCIONES_DEL_SETTER`)."""
from flask import jsonify, request
from flask_login import current_user

from app import db
from app.automatizaciones import programar_plantilla, seguimientos, servicio
from app.automatizaciones.acciones import AccionInvalida
from app.automatizaciones.api import bp
from app.automatizaciones.api_escribir import audio_para_enviar, url_publica_de
from app.automatizaciones.modelos import AutSeguimiento, IgContacto


@bp.route('/conversaciones/<int:contacto_id>/seguimientos', methods=['POST'])
def programar_seguimiento(contacto_id):
    """`horas` y `texto` o `audio_id`; `pausar` como al escribir a mano. Con `plantilla` ({nombre, idioma, agenda?}) y
    `enviar_en` (ISO), una plantilla de WhatsApp para ese momento. `aunque_responda`: sale igual si el lead escribe antes."""
    contacto = db.session.get(IgContacto, contacto_id)
    if contacto is None:
        return jsonify({'message': 'Not found'}), 404
    datos = request.get_json(silent=True) or {}
    aunque_responda = datos.get('aunque_responda') is True
    if datos.get('plantilla'):
        try:
            s = programar_plantilla.programar(contacto, current_user, datos['plantilla'], datos.get('enviar_en'),
                                              servicio.ahora(), aunque_responda)
        except AccionInvalida as e:
            return jsonify({'message': str(e)}), 400
        db.session.commit()
        return jsonify(seguimientos.resumen(s)), 201
    audio = None
    if datos.get('audio_id'):
        audio, error = audio_para_enviar(datos['audio_id'])
        if error:
            return error
    try:
        s = seguimientos.programar(contacto, current_user.id, datos.get('horas'), servicio.ahora(),
                                   texto=datos.get('texto'), audio=audio,
                                   url_audio=url_publica_de(audio.id) if audio else None,
                                   pausar=datos.get('pausar', True) is not False, aunque_responda=aunque_responda)
    except AccionInvalida as e:
        return jsonify({'message': str(e)}), 400
    db.session.commit()
    return jsonify(seguimientos.resumen(s)), 201


@bp.route('/seguimientos/<int:seguimiento_id>', methods=['DELETE'])
def cancelar_seguimiento(seguimiento_id):
    s = db.session.get(AutSeguimiento, seguimiento_id)
    if s is None:
        return jsonify({'message': 'Not found'}), 404
    try:
        seguimientos.cancelar(s, servicio.ahora(), f'Lo canceló {current_user.username}')
    except AccionInvalida as e:
        return jsonify({'message': str(e)}), 409
    db.session.commit()
    return jsonify(seguimientos.resumen(s))


@bp.route('/seguimientos/<int:seguimiento_id>/mandar', methods=['POST'])
def mandar_seguimiento(seguimiento_id):
    """Manda ahora, como persona, el programado que pasó las 24 h y quedó como «Toca seguimiento» (ADR-W283)."""
    s = db.session.get(AutSeguimiento, seguimiento_id)
    if s is None:
        return jsonify({'message': 'Not found'}), 404
    try:
        with servicio.con_motor() as motor:
            mensaje = seguimientos.mandar_aviso(motor, s, current_user.id)
            respuesta = {'id': mensaje.id, 'texto': mensaje.texto, 'en': mensaje.enviado_en.isoformat() + 'Z'}
    except AccionInvalida as e:
        return jsonify({'message': str(e)}), 400
    except servicio.MotorApagado:
        return jsonify({'message': 'El motor está apagado: no se puede escribir'}), 409
    except servicio.MotorOcupado:
        return jsonify({'message': 'El motor está ocupado, probá de nuevo en unos segundos'}), 409
    return jsonify(respuesta), 201


@bp.route('/conversaciones/<int:contacto_id>/por-instagram', methods=['POST'])
def abrir_en_instagram(contacto_id):
    """Se abrió el chat en la app de Instagram para mandar el seguimiento desde ahí (ADR-W286): `{texto}`."""
    contacto = db.session.get(IgContacto, contacto_id)
    if contacto is None:
        return jsonify({'message': 'Not found'}), 404
    seguimientos.abrir_en_instagram(contacto, current_user.id, servicio.ahora(), (request.get_json(silent=True) or {}).get('texto'))
    db.session.commit()
    return jsonify({'ok': True}), 201


@bp.route('/mensajes/<int:mensaje_id>/seguimiento', methods=['POST'])
def marcar_seguimiento(mensaje_id):
    """Marca o desmarca un mensaje del equipo como seguimiento (ADR-W255): `{marca: true|false}`."""
    from app.automatizaciones.modelos import IgMensaje
    marca = (request.get_json(silent=True) or {}).get('marca')
    if not isinstance(marca, bool):
        return jsonify({'message': 'Falta si es seguimiento o no'}), 400
    m = db.session.get(IgMensaje, mensaje_id)
    if m is None:
        return jsonify({'message': 'Not found'}), 404
    if m.direccion != IgMensaje.SALIENTE or m.origen != IgMensaje.OTRO:
        return jsonify({'message': 'Solo un mensaje del equipo puede ser seguimiento'}), 400
    m.seguimiento = marca
    db.session.commit()
    return jsonify({'id': m.id, 'seguimiento': m.seguimiento})
