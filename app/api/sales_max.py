"""/api/sales-max: el checklist de los huecos, las tareas, el Flowmodoro, los seguimientos y lo que ve la dirección
comercial (ADR-W694).

  · GET  /bloques?desde&hasta&equipo=1       → {bloques: [{persona_id, inicio, fin}], dias: {«persona:día»: {pendientes, hechas, segundos}}}
  · GET  /hoy?dia                            → el checklist del día (hoy si no viene): huecos, tareas y tiempo.
  · POST /tareas {titulo, fecha?, personas?} → una tarea por persona; para otros, solo la dirección.
  · PATCH · DELETE /tareas/<id>              → {hecha?, titulo?, fecha?}
  · PUT  /check {clave, hecho}               → tilda «cash» o «reporte» de hoy.
  · POST /foco {accion: empezar|latido|parar, foco?, hace_s?} → {foco}
  · GET  /seguimientos?todas=1               → {casos, personas, equipo, yo, puede_todas}
  · POST /seguimientos/<agenda>/accion       → {accion: no_respondio|mas_adelante|no_interesa|agendo|deshacer, …}
  · POST /seguimientos/objecion {ids, tipo}  → logística, miedo o null.
  · GET  /equipo?desde&hasta · /equipo/<id>  → tiempo y productividad (dirección comercial).

Entra cualquiera con sesión y ve lo suyo. Simulando a alguien no se guarda tiempo a su nombre.
"""
from datetime import date, datetime

from flask import Blueprint, jsonify, request
from flask_login import current_user

from app import db
from app.models import Appointment, Task, User
from app.models.user import get_impersonation_state
from app.services import objeciones_service, sales_max_equipo, sales_max_seguimientos
from app.services import sales_max_service as sm
from app.services.triage_seguir_service import MOTIVOS_NO_INTERESA, ErrorDeSeguir
from app.services.user_time_service import hoy_del_usuario, limites_dia_utc

bp = Blueprint('sales_max', __name__)
DIRECCION = {'admin', 'director_comercial'}
MAX_DIAS_CALENDARIO, MAX_DIAS_EQUIPO = 9, 92
MAX_PERSONAS, MAX_LOTE = 60, 300


@bp.before_request
def _con_sesion():
    if not current_user.is_authenticated:
        return jsonify({'error': 'Authentication required'}), 401
    return None


def _dirige():
    """Cualquiera de sus roles, no solo el activo: Marlon trabaja como closer y también dirige."""
    return bool(DIRECCION & set(current_user.roles))


def _error(mensaje, codigo=400):
    return jsonify({'message': mensaje}), codigo


def _rango(maximo):
    """(desde, hasta) de la consulta; hoy si no vienen. None si no es válido."""
    try:
        leer = lambda k: datetime.strptime(request.args[k], '%Y-%m-%d').date() if request.args.get(k) else None  # noqa: E731
        desde = leer('desde') or hoy_del_usuario(current_user)
        hasta = leer('hasta') or desde
    except ValueError:
        return None
    return (desde, hasta) if desde <= hasta and (hasta - desde).days < maximo else None


@bp.route('/bloques', methods=['GET'])
def bloques():
    rango = _rango(MAX_DIAS_CALENDARIO)
    if not rango:
        return _error(f'El rango va de 1 a {MAX_DIAS_CALENDARIO} días.')
    equipo = _dirige() and request.args.get('equipo') == '1'
    ids = [u.id for u in sales_max_equipo.quienes()] if equipo else []
    if current_user.id not in ids:
        ids.append(current_user.id)
    return jsonify(sm.del_calendario(current_user, ids, *rango))


@bp.route('/hoy', methods=['GET'])
def hoy():
    try:
        dia = date.fromisoformat(request.args['dia']) if request.args.get('dia') else None
    except ValueError:
        return _error('Elegí un día válido.')
    return jsonify({**sm.dia_de(current_user, dia), 'yo': current_user.id, 'puede_equipo': _dirige()})


# --- Tareas ---------------------------------------------------------------------------------------------


@bp.route('/tareas', methods=['POST'])
def crear():
    datos = request.get_json(silent=True) or {}
    pedidas = [int(i) for i in (datos.get('personas') or []) if str(i).isdigit()][:MAX_PERSONAS] or [current_user.id]
    if set(pedidas) != {current_user.id} and not _dirige():
        return _error('Solo la dirección comercial le suma tareas a otra persona.', 403)
    personas = User.query.filter(User.id.in_(pedidas), User.is_active.is_(True)).all()
    if not personas:
        return _error('Elegí a quién.')
    try:
        nuevas = sm.crear_tareas(datos.get('titulo'), personas, current_user, sm.dia_valido(datos.get('fecha'), current_user))
    except sm.ErrorDeTarea as e:
        return _error(str(e))
    db.session.commit()
    nombres = sm.nombres_de([current_user.id])
    return jsonify({'tareas': [sm.tarea_a_dict(t, nombres) for t in nuevas]}), 201


def _tarea(tarea_id):
    """La tarea si es suya, si la creó o si dirige; si no, None."""
    t = db.session.get(Task, tarea_id)
    if t is None or t.target_type != sm.TIPO:
        return None
    return t if current_user.id in (t.assigned_to, t.created_by) or _dirige() else None


@bp.route('/tareas/<int:tarea_id>', methods=['PATCH'])
def editar(tarea_id):
    t = _tarea(tarea_id)
    if t is None:
        return _error('No se encontró la tarea.', 404)
    datos = request.get_json(silent=True) or {}
    if 'hecha' in datos:
        t.done_at = datetime.utcnow() if datos['hecha'] else None
        t.done_by = current_user.id if datos['hecha'] else None
    if 'titulo' in datos:
        titulo = ' '.join(str(datos['titulo'] or '').split())[:sm.TITULO_MAX]
        if not titulo:
            return _error('Escribí la tarea.')
        t.title = titulo
    if datos.get('fecha'):
        try:
            t.due_at = sm._due(sm.dia_valido(datos['fecha'], current_user))
        except sm.ErrorDeTarea as e:
            return _error(str(e))
    db.session.commit()
    return jsonify({'tarea': sm.tarea_a_dict(t, sm.nombres_de([t.created_by]))})


@bp.route('/tareas/<int:tarea_id>', methods=['DELETE'])
def borrar(tarea_id):
    t = _tarea(tarea_id)
    if t is None:
        return _error('No se encontró la tarea.', 404)
    # La que puso la dirección la saca la dirección; quien la recibe la tilda.
    if t.created_by != current_user.id and not _dirige():
        return _error('Esa tarea te la sumaron: tildala cuando esté.', 403)
    db.session.delete(t)
    db.session.commit()
    return jsonify({'ok': True})


@bp.route('/check', methods=['PUT'])
def check():
    datos = request.get_json(silent=True) or {}
    if datos.get('clave') not in sm.CHECKS:
        return _error('Ese paso no existe.')
    dia = hoy_del_usuario(current_user)
    sm.tildar(current_user.id, dia, datos['clave'], bool(datos.get('hecho')))
    db.session.commit()
    return jsonify({'checks': sm.checks_de(current_user.id, dia)})


# --- Flowmodoro -----------------------------------------------------------------------------------------


@bp.route('/foco', methods=['POST'])
def foco():
    datos = request.get_json(silent=True) or {}
    accion = datos.get('accion')
    if accion not in ('empezar', 'latido', 'parar') or (accion == 'empezar' and datos.get('foco') not in sm.COLAS):
        return _error('Falta qué hacer con el tiempo.')
    if get_impersonation_state()[0]:
        return _error('Estás simulando a otra persona: el tiempo no se guarda a su nombre.', 403)
    if accion == 'latido':
        abierto = sm.latir(current_user)
        db.session.commit()
        return jsonify({'abierto': abierto})
    if accion == 'empezar':
        sm.empezar(current_user, datos['foco'])
    else:
        hace = datos.get('hace_s')
        sm.parar(current_user, hace if isinstance(hace, int) else 0)
    db.session.commit()
    desde, hasta = limites_dia_utc(current_user, hoy_del_usuario(current_user))
    return jsonify({'foco': sm.resumen_de_foco(sm.tramos_de([current_user.id], desde, hasta))})


# --- Seguimientos ---------------------------------------------------------------------------------------


@bp.route('/seguimientos', methods=['GET'])
def seguimientos():
    todas = _dirige() and request.args.get('todas') == '1'
    filas = sales_max_seguimientos.casos(current_user, todas=todas)
    personas = sm.nombres_de({f['closer_id'] for f in filas} | {current_user.id})
    return jsonify({'casos': filas, 'personas': personas, 'equipo': sorted(personas, key=lambda i: personas[i].lower()),
                    'yo': current_user.id, 'puede_todas': _dirige(), 'todas': todas,
                    'max_seguimientos': len(sales_max_seguimientos.CADENCIA), 'motivos': MOTIVOS_NO_INTERESA})


@bp.route('/seguimientos/<int:appt_id>/accion', methods=['POST'])
def accion(appt_id):
    a = db.session.get(Appointment, appt_id)
    if a is None:
        return _error('No se encontró la llamada.', 404)
    try:
        return jsonify(sales_max_seguimientos.accion(a, request.get_json(silent=True) or {}, current_user))
    except ErrorDeSeguir as e:
        db.session.rollback()
        return _error(str(e))


@bp.route('/seguimientos/objecion', methods=['POST'])
def objecion():
    datos = request.get_json(silent=True) or {}
    ids = [int(i) for i in (datos.get('ids') or []) if str(i).isdigit()][:MAX_LOTE]
    tipo = datos.get('tipo')
    if not ids or (tipo is not None and tipo not in objeciones_service.CLAVES):
        return _error('Falta a quién o qué objeción marcar.')
    marcadas = sales_max_seguimientos.marcar_objecion(ids, tipo, current_user)
    db.session.commit()
    return jsonify({'casos': [{'id': i, 'objecion_tipo': tipo} for i in marcadas]})


# --- Dirección comercial --------------------------------------------------------------------------------


@bp.route('/equipo', methods=['GET'])
def equipo():
    if not _dirige():
        return _error('Solo para la dirección comercial.', 403)
    rango = _rango(MAX_DIAS_EQUIPO)
    if not rango:
        return _error(f'El período va de 1 a {MAX_DIAS_EQUIPO} días.')
    return jsonify({'personas': sales_max_equipo.equipo(current_user, *rango), 'hoy': hoy_del_usuario(current_user).isoformat()})


@bp.route('/equipo/<int:persona_id>', methods=['GET'])
def persona(persona_id):
    if not _dirige():
        return _error('Solo para la dirección comercial.', 403)
    rango, quien = _rango(MAX_DIAS_EQUIPO), db.session.get(User, persona_id)
    if not rango or quien is None:
        return _error('No se encontró a esa persona.', 404)
    return jsonify(sales_max_equipo.detalle(current_user, quien, *rango))
