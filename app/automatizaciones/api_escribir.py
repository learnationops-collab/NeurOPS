"""Escribirle al lead desde el Inbox (`escribir.py`), colgado del blueprint del Inbox y abierto al setter
(`ACCIONES_DEL_SETTER`). Para mandar un audio, Meta lo baja de una URL pública: `bp_publico` lo sirve con
un link firmado que vence, sin sesión."""
import os

from flask import Blueprint, Response, current_app, jsonify, request
from flask_login import current_user
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from app import db
from app.automatizaciones import acciones, audio_formato, confirma_mensaje, escribir, guia, servicio
from app.automatizaciones.api import bp
from app.automatizaciones.modelos import IgContacto
from app.models.inbox_work import AudioClip

bp_publico = Blueprint('inbox_publico', __name__)
SAL_AUDIO = 'inbox-audio'
VIGENCIA_LINK = 7 * 24 * 3600  # Meta lo baja en el momento; una semana sobra


def audio_para_enviar(audio_id):
    """(AudioClip listo para Instagram, None) o (None, respuesta de error)."""
    audio = db.session.get(AudioClip, int(audio_id))
    if audio is None:
        return None, (jsonify({'message': 'Ese audio ya no está'}), 404)
    try:
        return audio_formato.para_enviar(audio), None
    except audio_formato.AudioInvalido as error:
        return None, (jsonify({'message': str(error)}), 400)


def _firmador():
    return URLSafeTimedSerializer(current_app.config['SECRET_KEY'], salt=SAL_AUDIO)


def url_publica_de(audio_id):
    base = (os.environ.get('FRONTEND_URL') or request.url_root).rstrip('/')
    if base.startswith('http://') and 'localhost' not in base and '127.0.0.1' not in base:
        base = 'https://' + base[len('http://'):]
    return f'{base}/api/inbox-publico/audios/{_firmador().dumps(audio_id)}'


@bp.route('/imagenes', methods=['POST'])
def subir_imagen():
    """Una foto para mandar por el chat (multipart `file`, JPG o PNG de hasta 5 MB) → {id, url}. Meta la baja de su link
    público (`whatsapp/archivos.py`). Sale después, con `imagen_id` en `/escribir` (ADR-W712)."""
    from app.whatsapp import archivos
    try:
        a = archivos.guardar(request.files.get('file'), current_user.id, ('image/jpeg', 'image/png'), 'Va una imagen JPG o PNG')
    except archivos.ArchivoInvalido as e:
        return jsonify({'message': str(e)}), e.codigo
    db.session.commit()
    return jsonify({'id': a.id, 'url': archivos.url_publica(a.id)}), 201


def _url_imagen(imagen_id):
    """El link de una foto subida por el chat, o None si no existe."""
    from app.models.whatsapp import WaArchivo
    from app.whatsapp import archivos
    a = db.session.get(WaArchivo, str(imagen_id))
    return archivos.url_publica(a.id) if a and a.tipo.startswith('image/') else None


@bp.route('/conversaciones/<int:contacto_id>/escribir', methods=['POST'])
def escribir_al_lead(contacto_id):
    """`texto`, `audio_id` o `imagen_id` (en WhatsApp, con `texto` de leyenda); `guia`, el paso de la Guía que se mandó (`fase:paso:opción`). Devuelve el mensaje
    como lo muestra el chat. `agenda`: la llamada abierta en Confirmaciones, que queda contactada (ADR-W656)."""
    datos = request.get_json(silent=True) or {}
    audio = None
    if datos.get('audio_id'):
        audio, error = audio_para_enviar(datos['audio_id'])
        if error:
            return error
    url_imagen = _url_imagen(datos['imagen_id']) if datos.get('imagen_id') else None
    if datos.get('imagen_id') and not url_imagen:
        return jsonify({'message': 'Esa imagen ya no está: volvé a elegirla'}), 404
    try:
        with servicio.con_motor() as motor:
            contacto = db.session.get(IgContacto, contacto_id)
            if contacto is None:
                return jsonify({'message': 'Not found'}), 404
            mensaje = escribir.enviar(motor, contacto, current_user.id, texto=datos.get('texto'),
                                      url_audio=url_publica_de(audio.id) if audio else None,
                                      nombre_audio=audio.name if audio else None,
                                      pausar=datos.get('pausar', True) is not False,
                                      guia=guia.clave_valida(datos.get('guia')), url_imagen=url_imagen)
            # La casilla «Seguimiento» del chat (ADR-W255): sin tocarla no viene y decide la regla de las 12 h.
            if isinstance(datos.get('seguimiento'), bool):
                mensaje.seguimiento = datos['seguimiento']
            hasta = contacto.bot_pausado_hasta
            respuesta = {'id': mensaje.id, 'texto': mensaje.texto, 'en': mensaje.enviado_en.isoformat() + 'Z',
                         'bot_pausado_hasta': hasta.isoformat() + 'Z' if hasta else None}
    except acciones.AccionInvalida as e:
        return jsonify({'message': str(e)}), 400
    except servicio.MotorApagado:
        return jsonify({'message': 'El motor está apagado: no se puede escribir'}), 409
    except servicio.MotorOcupado:
        return jsonify({'message': 'El motor está ocupado, probá de nuevo en unos segundos'}), 409
    confirma_mensaje.contactada_desde_chat(contacto_id, datos.get('agenda'), current_user)
    return jsonify(respuesta), 201


@bp.route('/whatsapp/plantillas', methods=['GET'])
def plantillas_para_el_chat():
    """Las plantillas aprobadas que se pueden mandar desde el chat de WhatsApp (ADR-W295). `?contacto=<id>`: las del
    número de esa conversación."""
    from app.whatsapp import plantilla_inbox
    contacto = db.session.get(IgContacto, request.args.get('contacto', type=int)) if request.args.get('contacto') else None
    try:
        return jsonify({'plantillas': plantilla_inbox.disponibles(contacto)})
    except acciones.AccionInvalida as e:
        return jsonify({'message': str(e)}), 502


@bp.route('/conversaciones/<int:contacto_id>/plantilla', methods=['POST'])
def mandar_plantilla(contacto_id):
    """{nombre, idioma, seguimiento?}: pasadas las 24 h, la plantilla es lo único que WhatsApp deja mandar."""
    from app.whatsapp import plantilla_inbox
    datos = request.get_json(silent=True) or {}
    try:
        with servicio.con_motor() as motor:
            contacto = db.session.get(IgContacto, contacto_id)
            if contacto is None:
                return jsonify({'message': 'Not found'}), 404
            mensaje = plantilla_inbox.mandar(contacto, current_user.id, (datos.get('nombre') or '').strip(),
                                             (datos.get('idioma') or 'es').strip(), motor.ahora)
            if isinstance(datos.get('seguimiento'), bool):
                mensaje.seguimiento = datos['seguimiento']
            respuesta = {'id': mensaje.id, 'texto': mensaje.texto, 'en': mensaje.enviado_en.isoformat() + 'Z'}
    except acciones.AccionInvalida as e:
        return jsonify({'message': str(e)}), 400
    except servicio.MotorApagado:
        return jsonify({'message': 'El motor está apagado: no se puede escribir'}), 409
    except servicio.MotorOcupado:
        return jsonify({'message': 'El motor está ocupado, probá de nuevo en unos segundos'}), 409
    confirma_mensaje.contactada_desde_chat(contacto_id, datos.get('agenda'), current_user)
    return jsonify(respuesta), 201


@bp_publico.route('/audios/<token>', methods=['GET'])
def audio_publico(token):
    try:
        audio_id = _firmador().loads(token, max_age=VIGENCIA_LINK)
    except (BadSignature, SignatureExpired):
        return jsonify({'message': 'Link vencido'}), 404
    a = db.session.get(AudioClip, audio_id)
    if a is None:
        return jsonify({'message': 'Not found'}), 404
    if a.mime not in audio_formato.SIRVEN:  # un seguimiento programado con un audio viejo (mp3)
        try:
            audio_formato.para_enviar(a)
            db.session.commit()
        except audio_formato.AudioInvalido:
            db.session.rollback()
    return Response(a.data, mimetype=a.mime, headers={'Cache-Control': 'public, max-age=3600'})
