"""API publica de Agendas 2.0 (/api/agendas-v2/publico): la pagina de reserva del lead.

Sin sesion y exenta de CSRF (la usa un visitante anonimo). Solo trabaja con la version PUBLICADA de
un evento activo con su funnel activo, y nunca devuelve emails ni horarios del equipo: los horarios
salen sin decir de que closer son, y el closer lo elige el servidor al reservar. Recien con la agenda
tomada el lead ve el nombre de su consultor (nada de contacto).
Contrato: docs/agendas_v2_api.md.
"""

from flask import Blueprint, Response, jsonify, request

from app.agendas_v2 import lectura_google, servicio, sin_horario, videos
from app.services import limite_intentos

bp = Blueprint('agendas_v2_publico', __name__)

NO_DISPONIBLE = ({'code': 'no_disponible', 'message': 'Este link no está disponible.'}, 404)

# Limite por IP, en la base (compartido entre los workers; ver app/services/limite_intentos.py). Cuenta
# cada pedido, antes de cualquier otra escritura. (pedidos, segundos)
LIMITES = {'horarios': (30, 60), 'reservas': (10, 60), 'conocido': (10, 60), 'avance': (60, 60), 'gracias': (30, 60),
           'sin_horario': (10, 60)}


def _excede(tipo):
    maximo, ventana = LIMITES[tipo]
    clave = f'agendas-{tipo}:ip:{limite_intentos.ip_cliente()}'
    if limite_intentos.excedido(clave, maximo, ventana):
        return True
    limite_intentos.registrar(clave)
    return False


def _demasiados():
    return jsonify({'code': 'demasiados', 'message': 'Demasiados intentos, probá en un minuto.'}), 429


def _cuerpo():
    datos = request.get_json(silent=True)
    return datos if isinstance(datos, dict) else {}


@bp.route('/eventos/<funnel_slug>/<evento_slug>', methods=['GET'])
def evento_de_funnel(funnel_slug, evento_slug):
    return _abrir(funnel_slug, evento_slug)


def _abrir(funnel_slug, evento_slug):
    d = servicio.colecciones()
    x = servicio.evento_disponible(d, funnel_slug, evento_slug)
    if x:
        # Mientras responde el formulario se leen los calendarios: al llegar a los horarios ya están.
        lectura_google.calentar(d)
    return jsonify(servicio.vista_publica(*x)) if x else (jsonify(NO_DISPONIBLE[0]), NO_DISPONIBLE[1])


@bp.route('/eventos/<evento_slug>', methods=['GET'])
def evento_sin_funnel(evento_slug):
    return _abrir(None, evento_slug)


@bp.route('/eventos/<evento_id>/horarios', methods=['POST'])
def horarios(evento_id):
    if _excede('horarios'):
        return _demasiados()
    d = servicio.colecciones()
    x = servicio.evento_publico(d, evento_id)
    if not x:
        return jsonify(NO_DISPONIBLE[0]), NO_DISPONIBLE[1]
    evento, form, _ = x
    cuerpo = _cuerpo()
    # El lead que confirmó sus respuestas guardadas: la segmentación sale de esas.
    resp = servicio.con_guardados(form, cuerpo, cuerpo.get('resp'))
    return jsonify(servicio.horarios(d, evento, form, resp, mas=bool(cuerpo.get('mas'))))


@bp.route('/eventos/<evento_id>/conocido', methods=['POST'])
def conocido(evento_id):
    """{email} o {telefono, pais} → si ya agendó antes: su primer nombre, sus datos tapados, su próxima
    agenda y si ya respondió este formulario."""
    if _excede('conocido'):
        return _demasiados()
    x = servicio.evento_publico(servicio.colecciones(), evento_id)
    if not x:
        return jsonify(NO_DISPONIBLE[0]), NO_DISPONIBLE[1]
    cuerpo = _cuerpo()
    resp = {
        'c-email': str(cuerpo.get('email') or '').strip().lower()[:120],
        'c-telefono': str(cuerpo.get('telefono') or '').strip()[:40],
    }
    r = servicio.conocido(x[0], x[1], resp, cuerpo.get('pais'))
    if r.get('proxima'):
        r['proxima'] = {'inicio': servicio.ms_a_dt(r['proxima']['inicio']).isoformat(timespec='milliseconds') + 'Z'}
    return jsonify(r)


@bp.route('/eventos/<evento_id>/avance', methods=['POST'])
def avance(evento_id):
    """{resp, origen, en_calendario, datos_guardados}: el lead avanzó un paso. Solo para Stats (dónde se
    caen los que dejaron sus datos): no devuelve nada."""
    if _excede('avance'):
        return _demasiados()
    d = servicio.colecciones()
    x = servicio.evento_publico(d, evento_id)
    if not x:
        return jsonify(NO_DISPONIBLE[0]), NO_DISPONIBLE[1]
    servicio.registrar_avance(d, *x, _cuerpo())
    lectura_google.calentar(d)
    return '', 204


@bp.route('/eventos/<evento_id>/sin-horario', methods=['POST'])
def sin_horario_antes(evento_id):
    """{texto, resp, pais, origen, datos_guardados?, respuestas_guardadas?}: ningún horario le sirve y nadie de
    respaldo tiene otro. Queda en su intento con lo que escribió, para que el equipo le escriba."""
    if _excede('sin_horario'):
        return _demasiados()
    d = servicio.colecciones()
    x = servicio.evento_publico(d, evento_id)
    if not x:
        return jsonify(NO_DISPONIBLE[0]), NO_DISPONIBLE[1]
    error = sin_horario.guardar_sin_agendar(d, *x, _cuerpo())
    return (jsonify({'code': error}), 400) if error else ('', 204)


@bp.route('/reservas', methods=['POST'])
def reservar():
    if _excede('reservas'):
        return _demasiados()
    cuerpo = _cuerpo()
    d = servicio.colecciones()
    x = servicio.evento_publico(d, str(cuerpo.get('evento_id') or ''))
    if not x:
        return jsonify(NO_DISPONIBLE[0]), NO_DISPONIBLE[1]
    try:
        r, _ = servicio.reservar(d, *x, cuerpo)
    except servicio.ReservaRechazadaError as e:
        if e.code == 'ocupado':
            return jsonify({'code': 'ocupado', 'message': 'Ese horario se acaba de ocupar.'}), 409
        if e.code == 'ya_tiene':
            # Solo el horario (nunca el closer): el lead decide si la cambia o suma otra sesión.
            inicio = servicio.ms_a_dt(e.errores['inicio']).isoformat(timespec='milliseconds') + 'Z'
            return jsonify({'code': 'ya_tiene', 'agenda': {'inicio': inicio}}), 409
        return jsonify({'code': 'invalido', 'errores': e.errores}), 400
    if r.get('descalificada'):
        return jsonify({'descalificada': True, **({'redirigir': r['redirigir']} if r.get('redirigir') else {})}), 201

    def _iso(ms):
        return servicio.ms_a_dt(ms).isoformat(timespec='milliseconds') + 'Z'

    return jsonify(
        {'reserva': {'id': r['id'], 'inicio': _iso(r['inicio']), 'fin': _iso(r['fin']), 'duracion': r['duracion'],
                     'consultor': r.get('consultor'), 'invitacion': r.get('invitacion'),
                     'token': sin_horario.token_de(r['id'])}}
    ), 201


@bp.route('/reservas/sin-horario', methods=['POST'])
def ningun_horario():
    """El lead ya agendó y avisa que ningún horario le sirve: la agenda sigue y el triage la reagenda."""
    if _excede('sin_horario'):
        return _demasiados()
    cuerpo = _cuerpo()
    error = sin_horario.guardar(cuerpo.get('token'), cuerpo.get('texto'))
    if error:
        return jsonify({'code': error}), 400
    return '', 204

@bp.route('/gracias/<gracias_id>', methods=['GET'])
def gracias(gracias_id):
    """La página de gracias: sus videos y los casos de éxito de la Academia."""
    if _excede('gracias'):
        return _demasiados()
    g = servicio.gracias_publica(servicio.colecciones(), gracias_id)
    return jsonify({'gracias': g}) if g else (jsonify(NO_DISPONIBLE[0]), NO_DISPONIBLE[1])


@bp.route('/videos/<video_id>', methods=['GET'])
def video(video_id):
    """El video subido, de a un pedazo por pedido (206 con Content-Range): ver videos.py."""
    try:
        datos, inicio, fin, total, tipo = videos.parte_para_servir(video_id, request.headers.get('Range'))
    except videos.VideoError as e:
        if e.code == 'invalido':
            return Response(status=416, headers={'Content-Range': 'bytes */*'})
        return jsonify(NO_DISPONIBLE[0]), NO_DISPONIBLE[1]
    return Response(datos, status=206, mimetype=tipo, headers={
        'Content-Range': f'bytes {inicio}-{fin}/{total}',
        'Accept-Ranges': 'bytes',
        # El id es único por archivo: lo que se subió no cambia nunca.
        'Cache-Control': 'public, max-age=31536000, immutable',
    })
