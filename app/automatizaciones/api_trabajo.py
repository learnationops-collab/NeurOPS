"""Lo que el setter trabaja sobre una conversación, como en Kommo (27/10/2026): leerla, reasignarla,
moverla de sub-etapa, corregir sus variables, notas internas y tareas. Cada cambio deja un evento en el
historial del chat. Colgado del blueprint del Inbox; el setter llega por `ACCIONES_DEL_SETTER`."""
import logging
from datetime import datetime, timezone

from flask import jsonify, request
from flask_login import current_user

from app import db
from app.automatizaciones import aviso_nota, progreso, reparto, servicio
from app.automatizaciones.api import bp
from app.automatizaciones.modelos import IgContacto
from app.automatizaciones.registro import PREFIJO
from app.models import Conversation, User
from app.models.inbox_work import CITA, EVENT, NOTE, InboxRead, Note, Task
from app.models.tag import TARGET_IG_CONTACT
from app.services import lead_log_service

logger = logging.getLogger(__name__)
LARGO_NOTA = 2000
LARGO_VARIABLE = 200
# En las variables del contacto: quién corrigió cada una a mano ({campo: username}).
EDITADAS = '_editadas'
NOMBRES_ETAPA = {'con_bot': 'Con el bot', 'conversando': 'En conversación', 'link': 'Link enviado', 'agendo': 'Agendó'}


def _cuerpo():
    datos = request.get_json(silent=True)
    return datos if isinstance(datos, dict) else {}


def _iso(fecha):
    return fecha.isoformat() + 'Z' if fecha else None


def _contacto_o_404(contacto_id):
    contacto = db.session.get(IgContacto, contacto_id)
    if contacto is None:
        return None, (jsonify({'message': 'Not found'}), 404)
    return contacto, None


def evento(contacto_id, texto):
    db.session.add(Note(target_type=TARGET_IG_CONTACT, target_id=str(contacto_id), kind=EVENT, body=texto[:LARGO_NOTA],
                        created_by=current_user.id))


def nota_json(n):
    return {'id': n.id, 'tipo': n.kind, 'texto': n.body, 'autor': n.author.username if n.author else None, 'en': _iso(n.created_at),
            'rol': n.author.role if n.author else None, 'tema': (n.payload or {}).get('tema')}


def tarea_json(t, contacto=None):
    salida = {'id': t.id, 'titulo': t.title, 'vence': _iso(t.due_at), 'hecha': t.done_at is not None,
              'asignada': {'id': t.assignee.id, 'username': t.assignee.username} if t.assignee else None,
              'contacto_id': int(t.target_id), 'en': _iso(t.created_at)}
    if contacto is not None:
        salida['contacto'] = {'username': contacto.username, 'nombre': contacto.nombre}
    return salida


def historial(contacto_id):
    """Notas, eventos y tareas de la conversación, para intercalar con los mensajes del chat."""
    # Las citas van aparte (`api_fases.citas`): son para la venta, no parte del chat.
    notas = (Note.query.filter_by(target_type=TARGET_IG_CONTACT, target_id=str(contacto_id))
             .filter(Note.kind != CITA).order_by(Note.created_at).limit(300).all())
    tareas = (Task.query.filter_by(target_type=TARGET_IG_CONTACT, target_id=str(contacto_id))
              .order_by(Task.created_at).limit(100).all())
    return [nota_json(n) for n in notas], [tarea_json(t) for t in tareas]


@bp.route('/conversaciones/<int:contacto_id>/leido', methods=['POST'])
def marcar_leido(contacto_id):
    contacto, error = _contacto_o_404(contacto_id)
    if error:
        return error
    _leer(contacto, servicio.ahora())
    db.session.commit()
    return '', 204


def _leer(contacto, ahora):
    lectura = db.session.get(InboxRead, (current_user.id, contacto.id))
    if lectura is None:
        db.session.add(InboxRead(user_id=current_user.id, contact_id=contacto.id, read_at=ahora))
    else:
        lectura.read_at = ahora


@bp.route('/conversaciones/<int:contacto_id>/resuelta', methods=['POST', 'DELETE'])
def marcar_resuelta(contacto_id):
    """«No requiere respuesta» (ADR-W235): lo último del lead no pide contestar (ya agendó, dio las gracias).
    Vale hasta que vuelva a escribir: lo compara la bandeja (`colas.esperaMin`). DELETE la saca."""
    contacto, error = _contacto_o_404(contacto_id)
    if error:
        return error
    marcar = request.method == 'POST'
    contacto.resuelta_en = servicio.ahora() if marcar else None
    # Abrir el chat ya no lo marca leído (ADR-W292): «no requiere respuesta» sí.
    if marcar:
        _leer(contacto, contacto.resuelta_en)
    evento(contacto.id, 'Marcada como «no requiere respuesta»' if marcar else 'Volvió a esperar respuesta')
    db.session.commit()
    return jsonify({'resuelta_en': _iso(contacto.resuelta_en)})


TOPE_MASIVO = 500


@bp.route('/conversaciones/masivo', methods=['POST'])
def cerrar_varias():
    """Varias de una vez (ADR-W274): `leido` las marca leídas para quien pregunta; `resuelta`, además, las saca de
    «Esperan respuesta» hasta que el lead vuelva a escribir (como `marcar_resuelta`)."""
    datos = _cuerpo()
    accion = datos.get('accion')
    ids = [i for i in (datos.get('contactos') or []) if isinstance(i, int)][:TOPE_MASIVO]
    if accion not in ('leido', 'resuelta') or not ids:
        return jsonify({'message': 'Faltan las conversaciones o la acción'}), 400
    ahora = servicio.ahora()
    contactos = IgContacto.query.filter(IgContacto.id.in_(ids)).all()
    lecturas = {r.contact_id: r for r in InboxRead.query.filter(InboxRead.user_id == current_user.id,
                                                                 InboxRead.contact_id.in_(ids))}
    for c in contactos:
        if c.id in lecturas:
            lecturas[c.id].read_at = ahora
        else:
            db.session.add(InboxRead(user_id=current_user.id, contact_id=c.id, read_at=ahora))
        if accion == 'resuelta':
            c.resuelta_en = ahora
            evento(c.id, 'Marcada como «no requiere respuesta» (junto con otras)')
    db.session.commit()
    return jsonify({'hechas': len(contactos)})


@bp.route('/conversaciones/<int:contacto_id>/asignar', methods=['POST'])
def asignar_conversacion(contacto_id):
    """`setter_id`: a quién pasa (null: sin asignar). Manda sobre el reparto hasta una entrada nueva."""
    contacto, error = _contacto_o_404(contacto_id)
    if error:
        return error
    setter_id = _cuerpo().get('setter_id')
    setter = None
    if setter_id is not None:
        setter = next((u for u in reparto.asignables() if u.id == setter_id), None)
        if setter is None:
            return jsonify({'message': 'Elegí un setter activo'}), 400
    contacto.setter_id = setter.id if setter else None
    contacto.asignado_en = servicio.ahora()
    lead = Conversation.query.filter_by(external_id=f'{PREFIJO}{contacto.igsid}').first()
    if lead is not None:
        lead.setter = setter.username if setter else None
    evento(contacto.id, f'Reasignada a {setter.username}' if setter else 'Quedó sin asignar')
    db.session.commit()
    return jsonify({'asignado': {'id': setter.id, 'username': setter.username, 'a_mano': True} if setter else None})


@bp.route('/conversaciones/<int:contacto_id>/etapa', methods=['PUT'])
def mover_etapa(contacto_id):
    contacto, error = _contacto_o_404(contacto_id)
    if error:
        return error
    etapa = _cuerpo().get('etapa')
    if etapa not in progreso.ETAPAS:
        return jsonify({'message': 'Etapa desconocida'}), 400
    contacto.etapa = etapa
    evento(contacto.id, f'Sub-etapa: {NOMBRES_ETAPA[etapa]}')
    db.session.commit()
    return jsonify(progreso.uno(contacto, servicio.ahora(), current_user.id))


@bp.route('/conversaciones/<int:contacto_id>/variables', methods=['PUT'])
def corregir_variable(contacto_id):
    """Corrige una variable que guardó el flujo (o carga una que falta). El bot usa el valor nuevo."""
    contacto, error = _contacto_o_404(contacto_id)
    if error:
        return error
    datos = _cuerpo()
    campo = str(datos.get('campo') or '').strip()
    valor = str(datos.get('valor') or '').strip()[:LARGO_VARIABLE]
    if not campo or campo.startswith('_') or len(campo) > 60:
        return jsonify({'message': 'Variable inválida'}), 400
    variables = dict(contacto.variables or {})
    if valor:
        variables[campo] = valor
    else:
        variables.pop(campo, None)
    variables[EDITADAS] = {**(variables.get(EDITADAS) or {}), campo: current_user.username}
    contacto.variables = variables
    evento(contacto.id, f'{{{campo}}} = {valor or "—"}')
    db.session.commit()
    return jsonify({'variables': variables})


@bp.route('/conversaciones/<int:contacto_id>/notas', methods=['POST'])
def crear_nota(contacto_id):
    contacto, error = _contacto_o_404(contacto_id)
    if error:
        return error
    datos = _cuerpo()
    texto = str(datos.get('texto') or '').strip()
    if not texto:
        return jsonify({'message': 'La nota está vacía'}), 400
    # En cuál de los dos hilos de la ficha va (Confirmaciones, ADR-W656); sin tema, «Notas para la llamada».
    tema = datos.get('tema') if datos.get('tema') in lead_log_service.TEMAS_NOTA else None
    nota = Note(target_type=TARGET_IG_CONTACT, target_id=str(contacto.id), kind=NOTE, body=texto[:LARGO_NOTA],
                payload={'tema': tema} if tema else None, created_by=current_user.id)
    db.session.add(nota)
    db.session.flush()
    avisados = []
    try:
        avisados = aviso_nota.avisar(contacto, nota, current_user)
    except Exception as e:  # la nota se guarda igual; el aviso es un extra
        logger.error(f'[inbox] aviso de la nota de {contacto.id}: {e}')
    db.session.commit()
    # A quiénes les llegó, para que quien la escribe lo vea al guardarla (Ops y Ventas 21/12, t9).
    return jsonify({**nota_json(nota), 'avisados': avisados}), 201


def _fecha(valor):
    if not valor:
        return None
    try:
        fecha = datetime.fromisoformat(str(valor).replace('Z', '+00:00'))
    except ValueError:
        return False
    return fecha.astimezone(timezone.utc).replace(tzinfo=None) if fecha.tzinfo else fecha


@bp.route('/conversaciones/<int:contacto_id>/tareas', methods=['POST'])
def crear_tarea(contacto_id):
    contacto, error = _contacto_o_404(contacto_id)
    if error:
        return error
    datos = _cuerpo()
    titulo = str(datos.get('titulo') or '').strip()[:200]
    vence = _fecha(datos.get('vence'))
    if not titulo or vence is False:
        return jsonify({'message': 'La tarea necesita un título y una fecha válida'}), 400
    asignada = datos.get('asignada_a') or current_user.id
    if db.session.get(User, asignada) is None:
        return jsonify({'message': 'Elegí a quién se la asignás'}), 400
    tarea = Task(target_type=TARGET_IG_CONTACT, target_id=str(contacto.id), title=titulo, due_at=vence,
                 assigned_to=asignada, created_by=current_user.id)
    db.session.add(tarea)
    db.session.commit()
    return jsonify(tarea_json(tarea)), 201


@bp.route('/tareas/<int:tarea_id>', methods=['PUT'])
def cambiar_tarea(tarea_id):
    tarea = db.session.get(Task, tarea_id)
    if tarea is None:
        return jsonify({'message': 'Not found'}), 404
    hecha = bool(_cuerpo().get('hecha'))
    tarea.done_at = servicio.ahora() if hecha else None
    tarea.done_by = current_user.id if hecha else None
    db.session.commit()
    return jsonify(tarea_json(tarea))


@bp.route('/tareas', methods=['GET'])
def mis_tareas():
    """Las tareas abiertas asignadas a quien pregunta, de la que vence primero a la última."""
    tareas = (Task.query.filter(Task.target_type == TARGET_IG_CONTACT, Task.assigned_to == current_user.id,
                                Task.done_at.is_(None))
              .order_by(Task.due_at.is_(None), Task.due_at).limit(100).all())
    contactos = {c.id: c for c in IgContacto.query.filter(IgContacto.id.in_([int(t.target_id) for t in tareas])).all()} if tareas else {}
    return jsonify({'tareas': [tarea_json(t, contactos.get(int(t.target_id))) for t in tareas]})
