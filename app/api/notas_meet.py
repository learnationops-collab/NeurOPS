"""Notas de Meet (app/services/notas_meet/): conectar Drives (varias cuentas), su estado y las categorías.

- /api/notas-meet/*: Operaciones › Integraciones (admin u operador).
- /api/notas-meet/sin-agenda y /notas/<id>: Operaciones › Reuniones, las notas que no cuelgan de una agenda.
- /google/notas/conectar/<firma>: el link firmado que abre quien tiene la cuenta (sin sesión de Work).
- Las notas de un lead se leen por la ficha (`GET /api/ficha/notas-meet`, app/api/ficha/lectura.py).
"""
import logging
import os
import threading

from flask import Blueprint, current_app, jsonify, redirect, request, session
from flask_login import current_user, login_required

from app import db
from app.decorators import admin_required
from app.models import Appointment, MeetingNote
from app.services.google_service import GoogleService
from app.services.notas_meet import categorias, conexion, series, sin_agenda, sincronizar

logger = logging.getLogger(__name__)

bp = Blueprint('notas_meet', __name__)


def _pagina(mensaje, codigo=200):
    html = ('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
            '<title>Notas de Meet</title><body style="font-family:sans-serif;text-align:center;padding:48px">'
            f'<p>{mensaje}</p></body>')
    return html, codigo, {'Content-Type': 'text/html; charset=utf-8'}


@bp.route('/api/notas-meet/estado', methods=['GET'])
@admin_required
def estado():
    return jsonify(conexion.estado()), 200


@bp.route('/api/notas-meet/link', methods=['POST'])
@admin_required
def link():
    return jsonify({'link': conexion.link_para_conectar(), 'vence_en_horas': conexion.VIGENCIA_LINK_S // 3600}), 200


@bp.route('/api/notas-meet/sincronizar', methods=['POST'])
@admin_required
def sincronizar_ahora():
    # En segundo plano: la primera lectura baja cientos de Docs y no entra en el tiempo de un request.
    completa = bool((request.get_json(silent=True) or {}).get('completa'))
    if not conexion.estado()['conectada']:
        return jsonify({'error': 'No hay ninguna cuenta conectada.'}), 409
    app = current_app._get_current_object()

    def correr():
        with app.app_context():
            try:
                logger.info(f'[NOTAS_MEET] Lectura manual: {sincronizar.sincronizar(completa=completa)}')
            except Exception as e:  # noqa: BLE001  (el detalle queda en ultimo_error y en el log)
                logger.error(f'[NOTAS_MEET] Falló la lectura manual: {e}')

    threading.Thread(target=correr, daemon=True).start()
    return jsonify({'en_curso': True}), 202


@bp.route('/api/notas-meet/desconectar', methods=['POST'])
@admin_required
def desconectar():
    email = (request.get_json(silent=True) or {}).get('email')
    if not email or not conexion.desconectar(email):
        return jsonify({'error': 'Esa cuenta no está conectada.'}), 404
    return jsonify({'ok': True}), 200


@bp.route('/api/notas-meet/series', methods=['GET'])
@admin_required
def listar_series():
    return jsonify({'series': series.listar(), 'categorias': categorias.CATEGORIAS}), 200


@bp.route('/api/notas-meet/series', methods=['PUT'])
@admin_required
def elegir_serie():
    """`{serie, categoria}`; categoria null vuelve a la automática."""
    d = request.get_json(silent=True) or {}
    try:
        cambiadas = series.elegir(d.get('serie'), d.get('categoria'))
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    return jsonify({'ok': True, 'cambiadas': cambiadas}), 200


@bp.route('/api/notas-meet/sin-agenda', methods=['GET'])
@admin_required
def sin_agenda_listar():
    """Operaciones › Reuniones: `grupo` (grupales|alumnos|otras), `q` (título o invitado), `serie`, `offset`.
    Trae la cuenta de cada grupo y las series del grupo para el filtro."""
    grupo = request.args.get('grupo', 'grupales')
    try:
        offset = max(int(request.args.get('offset', 0)), 0)
        datos = sin_agenda.listar(grupo, q=request.args.get('q'), serie=request.args.get('serie'), offset=offset)
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    if not offset:
        datos.update(cuentas=sin_agenda.cuentas(), series=sin_agenda.series_del_grupo(grupo),
                     categorias=categorias.CATEGORIAS)
    return jsonify(datos), 200


@bp.route('/api/notas-meet/notas/<int:nota_id>', methods=['GET'])
@admin_required
def nota_detalle(nota_id):
    nota = db.session.get(MeetingNote, nota_id)
    if not nota:
        return jsonify({'error': 'No existe esa nota.'}), 404
    return jsonify(sin_agenda.detalle(nota)), 200


@bp.route('/api/notas-meet/notas/<int:nota_id>', methods=['PUT'])
@admin_required
def nota_categoria(nota_id):
    """`{categoria, serie}`: con `serie` true vale para toda su serie (y las que vengan); categoria null
    vuelve a la automática."""
    nota = db.session.get(MeetingNote, nota_id)
    if not nota:
        return jsonify({'error': 'No existe esa nota.'}), 404
    d = request.get_json(silent=True) or {}
    try:
        if d.get('serie') and nota.series:
            cambiadas = series.elegir(nota.series, d.get('categoria'))
        else:
            series.elegir_nota(nota, d.get('categoria'))
            cambiadas = 1
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    return jsonify({'ok': True, 'cambiadas': cambiadas, 'nota': sin_agenda.detalle(nota)}), 200


@bp.route('/google/notas/conectar/<firma>', methods=['GET'])
def conectar(firma):
    motivo, datos = conexion.leer_firma(firma)
    if motivo:
        if datos.get('a'):
            return _a_la_academia(datos['a'], 'error')
        return _pagina(motivo, 400)
    redirect_uri = GoogleService.redirect_uri()
    flow = GoogleService.get_flow(redirect_uri, scopes=conexion.SCOPES)
    # select_account: que Google pregunte la cuenta aunque el navegador ya tenga una (para sumar otra).
    auth_url, state = flow.authorization_url(access_type='offline', prompt='consent select_account')
    session['google_oauth_state'] = state
    session['google_redirect_uri'] = redirect_uri
    session.pop('google_oauth_proposito', None)
    session.pop('google_conectar', None)
    session.pop('google_aparte', None)
    # A dónde se vuelve: a la Academia (link de su API), a Integraciones (botón «Conectar con Google», con
    # sesión de Work) o a una página suelta (link para otra cuenta).
    if datos.get('a'):
        session['google_notas'] = {'academia': datos['a']}
    else:
        session['google_notas'] = 'volver' if request.args.get('volver') and current_user.is_authenticated else True
    return redirect(auth_url)


VOLVER = '/ops/dashboard?step=integraciones'


def _a_la_academia(volver, resultado):
    from app.api.google_calendar import ACADEMY_URL_POR_DEFECTO

    base = os.environ.get('ACADEMY_URL', ACADEMY_URL_POR_DEFECTO).rstrip('/')
    return redirect(f'{base}{volver}?notas={resultado}')


def vuelta_de_google(state, redirect_uri, destino=True):
    """La vuelta de /google/callback cuando lo que se conectaba era el Drive. `destino`: lo que dejó
    `conectar` en la sesión ('volver', {'academia': ruta} o True)."""
    academia = destino.get('academia') if isinstance(destino, dict) else None
    if request.args.get('error'):
        if academia:
            return _a_la_academia(academia, 'cancelado')
        return _pagina('Se canceló la conexión. Podés volver a abrir el link para intentarlo de nuevo.')
    if not state or not redirect_uri or request.args.get('state') != state:
        if academia:
            return _a_la_academia(academia, 'error')
        return _pagina('No se pudo conectar: la sesión de Google no coincide. Volvé a abrir el link.', 400)
    try:
        flow = GoogleService.get_flow(redirect_uri, scopes=conexion.SCOPES)
        flow.fetch_token(authorization_response=request.url)
    except Exception as e:  # noqa: BLE001  (código vencido, permiso no otorgado, cliente mal configurado...)
        current_app.logger.warning(f'[NOTAS_MEET] No se pudo conectar el Drive: {e}')
        if academia:
            return _a_la_academia(academia, 'error')
        return _pagina('No se pudo conectar. Revisá que hayas aceptado el permiso de Drive y probá de nuevo.', 400)
    email = conexion.guardar_credenciales(flow.credentials)
    if academia:
        return _a_la_academia(academia, 'ok')
    if destino == 'volver':
        return redirect(VOLVER)
    return _pagina(f'Listo: Work ya lee las notas de Meet de {email or "esa cuenta"}. Podés cerrar esta pestaña.')


# --- La grabación de una llamada, desde las tarjetas de Ágora (Marlon, 19/12/2026, ADR-W619) ---------------------
# La tarjeta sale al reportar y la nota de Gemini llega minutos después: el link es fijo y resuelve al abrirlo.

_SIN_GRABACION = ('Esta llamada todavía no tiene grabación. Gemini la deja unos minutos después de que termina; si pasó más de '
                  'una hora, no se grabó (alguien tiene que entrar con una cuenta de la empresa) ni se cargó el link de Fathom.')


def _enlace_de_llamada(appt_id, que):
    """A dónde lleva el botón: lo de Gemini y, si no hay, el link de Fathom que el closer cargó en la ficha."""
    notas = (MeetingNote.query.filter_by(appointment_id=appt_id)
             .order_by(MeetingNote.meeting_at.desc().nullslast(), MeetingNote.id.desc()).all())
    appt = db.session.get(Appointment, appt_id)
    fathom = (appt.fathom_url or '').strip() if appt else ''
    doc = notas[0].doc_url if notas else None
    if que == 'grabacion':
        return next((n.recording_url for n in notas if n.recording_url), None) or fathom or doc
    return doc or fathom or None


@bp.route('/api/notas-meet/llamada/<int:appt_id>/<any(grabacion, transcripcion):que>', methods=['GET'])
@login_required
def llamada_enlace(appt_id, que):
    return jsonify({'url': _enlace_de_llamada(appt_id, que)}), 200


@bp.route('/llamada/<int:appt_id>/<any(grabacion, transcripcion):que>', methods=['GET'])
def llamada(appt_id, que):
    if not current_user.is_authenticated:
        # La cookie puede faltar con Work abierto (la app entra con el token del navegador): mandar a /login terminaba
        # en el portal y el link se perdía (Marlon, 30/12/2026). La página pide el enlace con ese token.
        return _pagina(_ABRIR.replace('__API__', f'/api/notas-meet/llamada/{appt_id}/{que}').replace('__SIN__', _SIN_GRABACION))
    url = _enlace_de_llamada(appt_id, que)
    return redirect(url) if url else _pagina(_SIN_GRABACION)


_ABRIR = '''<span id="m">Abriendo la llamada…</span></p>
<p id="e" hidden><a href="/login" target="_blank">Entrar a Work</a></p>
<script>
(async () => {
  const decir = (t, entrar) => { document.getElementById('m').textContent = t; document.getElementById('e').hidden = !entrar; };
  const entrar = () => decir('Entrá a Work y volvé a tocar el botón.', true);
  let token = null;
  try { token = sessionStorage.getItem('auth_token') || localStorage.getItem('auth_token'); } catch (e) { /* sin almacenamiento */ }
  if (!token) return entrar();
  try {
    const r = await fetch('__API__', { headers: { Authorization: 'Bearer ' + token } });
    if (r.status === 401) return entrar();
    if (!r.ok) throw new Error(r.status);
    const { url } = await r.json();
    if (url) location.replace(url); else decir('__SIN__');
  } catch (e) { decir('No se pudo abrir la llamada. Recargá la página para probar de nuevo.'); }
})();
</script><p>'''
