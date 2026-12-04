"""Leadership → Work: la disponibilidad del equipo (ADR-W133, app/agendas_v2/leadership.py).

PUT /api/external/leadership/disponibilidad con la foto de una persona: {email, tz, definida, horario
{0..6 (0 = domingo)}, bloqueos [{id, inicio, fin, motivo}], ocupado_rituales [{habit_id, inicio, fin}],
rituales [{habit_id, titulo, tz, hora, duracion, cadencia, dias, dia_mes, desde}], version}. Token:
LEADERSHIP_INBOUND_API_TOKEN (en Leadership, WORK_SYNC_TOKEN).

GET /eventos?email&desde&hasta (ms, hasta 15 días): los eventos de su Google Calendar para el Calendar de
Leadership, sin los que puso Leadership (sus rituals y bloqueos ya los tiene). Con `calendarios` (ids
separados por coma) van los de esos calendarios, que la persona elige en Leadership entre los de
GET /calendarios?email.
"""
from flask import Blueprint, jsonify, request
from sqlalchemy import func

from app.agendas_v2 import leadership
from app.decorators import require_leadership_token

bp = Blueprint('external_leadership_api', __name__)


@bp.route('/disponibilidad', methods=['PUT'])
@require_leadership_token
def disponibilidad():
    cuerpo, codigo = leadership.recibir(request.get_json(silent=True) or {})
    return jsonify(cuerpo), codigo


DIA_MS = 86400000


def _persona(email):
    from app.models import User

    return User.query.filter(func.lower(User.email) == email).first() if email else None


def _calendarios_para_ver(u):
    """(estado, cuenta, [{id, nombre, color, principal, por_defecto}]): los calendarios de su Google que puede
    elegir para ver en Leadership. Con su propia cuenta, todos los que tiene; con la compartida (team@) solo
    los que eligió como suyos, para no ver los de los demás. `por_defecto`: los que ve mientras no elige
    (los de su disponibilidad, si eligió su calendario)."""
    from app.agendas_v2 import organizador
    from app.api.external.agenda import _estado
    from app.services.google_service import GoogleService

    token = GoogleService.token_vigente(u.id)
    if token is None:
        return 'sin_google', None, []
    todos = GoogleService.list_calendars(u.id, todos=True)
    if not todos:
        return 'sin_google', None, []
    cuenta = next((c['id'] for c in todos if c.get('primary')), None)
    if (cuenta or '').lower() == organizador.cuenta():
        if not _estado(u)['calendario_elegido']:
            return 'sin_calendario', cuenta, []
        suyos = set(GoogleService.calendarios_de_conflicto(token)) - {'primary', cuenta}
        todos = [c for c in todos if c['id'] in suyos]
    defecto = set()
    if _estado(u)['calendario_elegido']:
        defecto = {cuenta if c == 'primary' else c for c in GoogleService.calendarios_de_conflicto(token)}
    return 'ok', cuenta, [{'id': c['id'], 'nombre': c['summary'], 'color': c.get('color'), 'principal': bool(c.get('primary')),
                           'por_defecto': c['id'] in defecto, 'escribe': bool(c.get('escribe'))} for c in todos]


@bp.route('/calendarios', methods=['GET'])
@require_leadership_token
def calendarios():
    u = _persona((request.args.get('email') or '').strip().lower())
    if not u:
        return jsonify({'calendarios': [], 'cuenta': None, 'estado': 'no_existe'}), 200
    estado, cuenta, lista = _calendarios_para_ver(u)
    return jsonify({'calendarios': lista, 'cuenta': cuenta, 'estado': estado}), 200


@bp.route('/eventos', methods=['GET'])
@require_leadership_token
def eventos():
    from app.agendas_v2.servicio import ms_a_dt
    from app.services.google_service import GoogleService

    email = (request.args.get('email') or '').strip().lower()
    desde, hasta = request.args.get('desde', type=int), request.args.get('hasta', type=int)
    if not email or desde is None or hasta is None or not 0 < hasta - desde <= 15 * DIA_MS:
        return jsonify({'error': 'Datos inválidos (email, desde, hasta: hasta 15 días)'}), 400
    u = _persona(email)
    if not u:
        return jsonify({'eventos': [], 'estado': 'no_existe'}), 200
    campos = ('id', 'serie', 'titulo', 'inicio', 'fin', 'meet')
    if 'calendarios' in request.args:
        # Los que eligió ver en Leadership: solo entre los que puede elegir.
        estado, _cuenta, puede = _calendarios_para_ver(u)
        if estado != 'ok':
            return jsonify({'eventos': [], 'estado': estado}), 200
        de = {c['id']: c for c in puede}
        pedidos = [c for c in dict.fromkeys(request.args['calendarios'].split(',')) if c in de][:20]
        lista = GoogleService.eventos_de_agenda(u.id, ms_a_dt(desde), ms_a_dt(hasta), calendarios=pedidos, con_libres=True) if pedidos else []
        if lista is None:
            return jsonify({'eventos': [], 'estado': 'sin_google'}), 200
        salida = [{**{k: e.get(k) for k in campos}, 'calendario': e['calendar_id'],
                   'calendario_nombre': de[e['calendar_id']]['nombre'], 'color': de[e['calendar_id']]['color'],
                   'libre': bool(e.get('libre')), 'escribe': bool(e.get('escribe'))}
                  for e in lista if not e.get('leadership')]
        return jsonify({'eventos': salida, 'estado': 'ok'}), 200
    from app.api.external.agenda import _estado
    if not _estado(u)['calendario_elegido']:
        # Sin calendario elegido (o la cuenta compartida team@) vería los de otros: no se muestra nada.
        return jsonify({'eventos': [], 'estado': 'sin_calendario'}), 200
    lista = GoogleService.eventos_de_agenda(u.id, ms_a_dt(desde), ms_a_dt(hasta))
    if lista is None:
        return jsonify({'eventos': [], 'estado': 'sin_google'}), 200
    salida = [{k: e.get(k) for k in campos} for e in lista if not e.get('leadership')]
    return jsonify({'eventos': salida, 'estado': 'ok'}), 200


@bp.route('/eventos/<path:event_id>', methods=['PATCH'])
@require_leadership_token
def mover_evento(event_id):
    """{email, calendario, inicio, fin (ms)}: mover o estirar un evento de su Google desde el Calendar de
    Leadership. Solo en un calendario que eligió ver y donde puede escribir; Google avisa a los invitados.
    Un evento que se repite: cambia solo esa vez (el id es el de esa vez)."""
    from app.agendas_v2.servicio import ms_a_dt
    from app.services.google_service import GoogleService

    datos = request.get_json(silent=True) or {}
    u = _persona((datos.get('email') or '').strip().lower())
    inicio, fin, cal = datos.get('inicio'), datos.get('fin'), datos.get('calendario')
    if not u or not isinstance(inicio, int) or not isinstance(fin, int) or not 0 < fin - inicio <= DIA_MS or not isinstance(cal, str):
        return jsonify({'error': 'Datos inválidos'}), 400
    estado, _cuenta, puede = _calendarios_para_ver(u)
    c = next((x for x in puede if x['id'] == cal), None)
    if estado != 'ok' or not c:
        return jsonify({'error': 'Ese calendario no es tuyo', 'codigo': 'no_es_tuyo'}), 403
    if not c['escribe']:
        return jsonify({'error': 'En ese calendario solo podés ver', 'codigo': 'solo_lectura'}), 403
    try:
        GoogleService.mover_evento(u.id, event_id, ms_a_dt(inicio), ms_a_dt(fin), calendar_id=cal)
    except Exception as e:  # noqa: BLE001
        from flask import current_app
        current_app.logger.info(f'[LEADERSHIP] No se pudo mover {event_id} de #{u.id}: {e}')
        return jsonify({'error': 'Google no dejó cambiarlo', 'codigo': 'google'}), 502
    return jsonify({'ok': True}), 200


# --- Reuniones del equipo (calendario «🎥 Team Meetings», app/agendas_v2/reuniones_equipo.py) ---------


@bp.route('/reuniones', methods=['GET'])
@require_leadership_token
def reuniones():
    """Las series vigentes de Team Meetings: {series: [...], calendario}. 503 si ninguna cuenta la puede leer."""
    from app.agendas_v2 import reuniones_equipo

    lista = reuniones_equipo.series()
    if lista is None:
        return jsonify({'error': 'Ninguna cuenta conectada puede leer Team Meetings'}), 503
    return jsonify({'series': lista, 'calendario': reuniones_equipo.calendario()}), 200


@bp.route('/reuniones/<serie_id>', methods=['PATCH'])
@require_leadership_token
def reunion_editar(serie_id):
    """{hora, duracion, dias [0 = domingo], tz}: reescribe la serie (cambio hecho en Leadership)."""
    from app.agendas_v2 import reuniones_equipo

    d = request.get_json(silent=True) or {}
    ok, error = reuniones_equipo.editar(serie_id, d.get('hora'), d.get('duracion'), d.get('dias'), d.get('tz'))
    return (jsonify({'ok': True}), 200) if ok else (jsonify({'error': error}), 400)


@bp.route('/reuniones/asegurar-notas', methods=['POST'])
@require_leadership_token
def reuniones_asegurar_notas():
    """{dry?}: deja cada serie de Team Meetings con un Meet de team@ y notas, transcripción y grabación
    automáticas. Lo llama Leadership en cada sincronización (las series nuevas quedan bien solas)."""
    from app.agendas_v2 import reuniones_equipo

    d = request.get_json(silent=True) or {}
    r = reuniones_equipo.asegurar_notas(dry=bool(d.get('dry')))
    return jsonify(r), (409 if r.get('falta') else 200)


@bp.route('/reuniones/mudar', methods=['POST'])
@require_leadership_token
def reuniones_mudar():
    """{dry?}: pasa las series vigentes del calendario viejo al «🎥 Team Meetings» de team@ (lo crea si falta)."""
    from app.agendas_v2 import reuniones_equipo

    d = request.get_json(silent=True) or {}
    r = reuniones_equipo.mudar(dry=bool(d.get('dry')))
    return jsonify(r), (409 if r.get('falta') else 200)
