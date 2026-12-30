"""/api/workshop/dari: el espacio de Workshop de Dari (ADR-W460). Workshop y triage, como el broadcast del taller.

  · GET  /dari?taller=<id>                 → la semana del taller (sin id, el de ahora; `talleres_auto` crea los que
                                             falten): cómo viene, la campaña, los grupos que faltan y el siguiente.
  · GET  /dari/landings?revisar=1          → las landings con anuncios activos en Meta y a qué grupo mandan (ADR-W678).
                                             Con `revisar`, las abre de nuevo en el momento.
  · GET  /dari/<id>/historial              → los talleres anteriores con sus números.
  · PUT  /dari/<id>                        → {inicio_at?, zona?, meet_url?, whatsapp_url?, whatsapp_url_antiguos?}
  · POST /dari/<id>/grupos                 → {conjunto_id, whatsapp_url}: el grupo de un conjunto de anuncios.
  · PUT  /dari/<id>/vivo                   → {campo, valor}: un conteo del vivo, con su hora.
  · GET  /dari/<id>/en-vivo                → {vivo}: cuántos hay ahora en el Meet (ADR-W650), o null.
  · GET  /dari/<id>/sala                   → quién está en la clase, la curva, el pitch y las agendas (ADR-W652). Si
                                             falta más de una hora, la última clase guardada.
  · GET  /dari/turnos                      → {dias}: los horarios libres del link de Workshop.
  · POST /dari/<id>/pitch                  → {momento: 'inicio'|'fin'}.
  · POST /dari/<id>/asistente              → {clave, person_uuid} (es esa persona) o {clave, no_es}.
  · PUT  /dari/mensajes/<id>               → {titulo?, texto?, dias?, hora?, grupo?, todas}: un mensaje, solo acá o en
                                             este taller, el estándar y los que siguen.
  · GET  /dari/<id>/mensajes               → los mensajes al grupo (copia del estándar la primera vez) y el broadcast.
  · PUT  /dari/<id>/mensajes               → {mensajes: [...]}: la lista entera.
  · POST /dari/<id>/mensajes               → {titulo, texto, dias, hora, grupo}: uno más, solo en este taller.
  · POST /dari/<id>/mensajes/estandar      → sus mensajes pasan a ser los de cada taller nuevo.
  · POST /dari/mensajes/<id>/enviado       → {enviado}: marcarlo enviado (o no).
  · POST /dari/mensajes/<id>/revisado      → {si}: «Está bien», el aviso de ese mensaje ya se miró (ADR-W688).
  · POST /dari/salteadas/<YYYY-MM-DD>      → vuelve a poner la clase de una fecha salteada (ADR-W688).
"""
import logging
from datetime import date

from flask import current_app, jsonify, request
from flask_login import current_user, login_required

from app import db
from app.agendas_v2 import turnos_lead
from app.api.errores import error_interno
from app.api.workshop import bp
from app.decorators import broadcast_taller_required
from app.models import WorkshopEvent, WorkshopMensajeGrupo
from app.services import leadership_rituales_service, workshop_dari_service as servicio, workshop_meta_service
from app.services import workshop_semana_service as semana
from app.services import workshop_landings_service
from app.services import workshop_meet_service
from app.services import workshop_sala_service as sala
from app.services import workshop_mensajes_service as mensajes
from app.services.workshop_agenda_service import DatoInvalido
from app.whatsapp import talleres_auto

logger = logging.getLogger(__name__)


def _evento(evento_id):
    return WorkshopEvent.query.get_or_404(evento_id)


@bp.route('/dari', methods=['GET'])
@login_required
@broadcast_taller_required
def dari_estado():
    taller_id = request.args.get('taller', type=int)
    evento = _evento(taller_id) if taller_id else servicio.actual()
    if evento is None:
        return jsonify({'taller': None}), 200
    try:
        servicio.asegurar_siguiente()
    except Exception as e:
        # Sin el siguiente igual se muestra el de ahora.
        db.session.rollback()
        logger.error(f'No se pudieron crear los talleres siguientes al {evento.date}: {e}')
    return jsonify(semana.estado(evento, usuario=current_user)), 200


@bp.route('/dari/landings', methods=['GET'])
@login_required
@broadcast_taller_required
def dari_landings():
    try:
        return jsonify(workshop_landings_service.activas(forzar=request.args.get('revisar') == '1')), 200
    except Exception as e:
        return error_interno(e, 'No se pudieron revisar las landings')


@bp.route('/dari/<int:evento_id>/historial', methods=['GET'])
@login_required
@broadcast_taller_required
def dari_historial(evento_id):
    return jsonify({'talleres': semana.historial(_evento(evento_id))}), 200


@bp.route('/dari/<int:evento_id>/grupos', methods=['POST'])
@login_required
@broadcast_taller_required
def dari_sumar_grupo(evento_id):
    evento = _evento(evento_id)
    datos = request.get_json(silent=True) or {}
    try:
        semana.sumar_grupo(evento, str(datos.get('conjunto_id') or ''), datos.get('whatsapp_url'), current_user)
        db.session.commit()
    except DatoInvalido as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'No se pudo guardar el grupo')
    return jsonify(semana.estado(evento, usuario=current_user)), 200


@bp.route('/dari/<int:evento_id>', methods=['PUT'])
@login_required
@broadcast_taller_required
def dari_guardar(evento_id):
    evento = _evento(evento_id)
    antes = (evento.date, evento.inicio_at, evento.meet_url, evento.whatsapp_url)
    try:
        servicio.guardar_datos(evento, request.get_json(silent=True) or {})
        if antes[:2] != (evento.date, evento.inicio_at):
            db.session.flush()
            workshop_meta_service.recalcular()
        db.session.commit()
    except DatoInvalido as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'No se pudo guardar el taller')
    if antes != (evento.date, evento.inicio_at, evento.meet_url, evento.whatsapp_url):
        leadership_rituales_service.sincronizar_en_segundo_plano(current_app._get_current_object(), [evento.id])
    return jsonify({'taller': evento.to_dict()}), 200


@bp.route('/dari/<int:evento_id>/vivo', methods=['PUT'])
@login_required
@broadcast_taller_required
def dari_vivo(evento_id):
    evento = _evento(evento_id)
    datos = request.get_json(silent=True) or {}
    try:
        servicio.anotar_conteo(evento, datos.get('campo'), datos.get('valor'))
        db.session.commit()
    except DatoInvalido as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'No se pudo anotar el conteo')
    return jsonify({'taller': evento.to_dict()}), 200


@bp.route('/dari/<int:evento_id>/en-vivo', methods=['GET'])
@login_required
@broadcast_taller_required
def dari_en_vivo(evento_id):
    return jsonify({'vivo': workshop_meet_service.en_vivo(_evento(evento_id))}), 200


@bp.route('/dari/<int:evento_id>/sala', methods=['GET'])
@login_required
@broadcast_taller_required
def dari_sala(evento_id):
    return jsonify(sala.sala(_evento(evento_id), con=request.args.get('con', type=int))), 200


@bp.route('/dari/turnos', methods=['GET'])
@login_required
@broadcast_taller_required
def dari_turnos():
    try:
        return jsonify({'dias': turnos_lead.libres('workshop', servicio.TZ.zone)}), 200
    except Exception as e:
        return error_interno(e, 'No se pudieron leer los horarios')


def _anotar_sala(evento_id, accion, error):
    evento = _evento(evento_id)
    try:
        accion(evento, request.get_json(silent=True) or {})
        db.session.commit()
    except DatoInvalido as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        return error_interno(e, error)
    return jsonify(sala.sala(evento, con=request.args.get('con', type=int))), 200


@bp.route('/dari/<int:evento_id>/pitch', methods=['POST'])
@login_required
@broadcast_taller_required
def dari_pitch(evento_id):
    return _anotar_sala(evento_id, lambda e, d: sala.marcar_pitch(e, d.get('momento')), 'No se pudo marcar el pitch')


@bp.route('/dari/<int:evento_id>/asistente', methods=['POST'])
@login_required
@broadcast_taller_required
def dari_asistente(evento_id):
    return _anotar_sala(evento_id, lambda e, d: sala.decir_quien_es(e, d.get('clave'), d.get('person_uuid'), d.get('no_es')),
                        'No se pudo guardar quién es')


@bp.route('/dari/mensajes/<int:mensaje_id>', methods=['PUT'])
@login_required
@broadcast_taller_required
def dari_editar_mensaje(mensaje_id):
    mensaje = WorkshopMensajeGrupo.query.filter(WorkshopMensajeGrupo.id == mensaje_id,
                                                WorkshopMensajeGrupo.event_id.isnot(None)).first_or_404()
    datos = request.get_json(silent=True) or {}
    cambios = {k: datos[k] for k in ('titulo', 'texto', 'dias', 'hora', 'grupo') if k in datos}
    try:
        otros = mensajes.editar(mensaje, cambios, todas=datos.get('todas') is True)
    except DatoInvalido as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'No se pudo guardar el mensaje')
    return jsonify({**mensajes.a_json(_evento(mensaje.event_id)), 'otros': otros}), 200


@bp.route('/dari/<int:evento_id>/mensajes', methods=['GET'])
@login_required
@broadcast_taller_required
def dari_mensajes(evento_id):
    return jsonify(mensajes.a_json(_evento(evento_id))), 200


@bp.route('/dari/<int:evento_id>/mensajes', methods=['PUT'])
@login_required
@broadcast_taller_required
def dari_guardar_mensajes(evento_id):
    evento = _evento(evento_id)
    try:
        mensajes.guardar(evento, (request.get_json(silent=True) or {}).get('mensajes'))
    except DatoInvalido as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'No se pudieron guardar los mensajes')
    return jsonify(mensajes.a_json(evento)), 200


@bp.route('/dari/<int:evento_id>/mensajes', methods=['POST'])
@login_required
@broadcast_taller_required
def dari_sumar_mensaje(evento_id):
    evento = _evento(evento_id)
    try:
        nuevo = mensajes.sumar(evento, request.get_json(silent=True) or {})
    except DatoInvalido as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'No se pudo agregar el mensaje')
    return jsonify({**mensajes.a_json(evento), 'nuevo': nuevo.id}), 201


@bp.route('/dari/<int:evento_id>/mensajes/estandar', methods=['POST'])
@login_required
@broadcast_taller_required
def dari_mensajes_estandar(evento_id):
    try:
        n = mensajes.guardar_como_estandar(_evento(evento_id))
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'No se pudo guardar el estándar')
    return jsonify({'mensajes': n}), 200


@bp.route('/dari/mensajes/<int:mensaje_id>/enviado', methods=['POST'])
@login_required
@broadcast_taller_required
def dari_mensaje_enviado(mensaje_id):
    mensaje = WorkshopMensajeGrupo.query.get_or_404(mensaje_id)
    try:
        mensajes.marcar(mensaje, bool((request.get_json(silent=True) or {}).get('enviado', True)), current_user.id)
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'No se pudo marcar el mensaje')
    return jsonify(mensaje.to_dict()), 200


@bp.route('/dari/mensajes/<int:mensaje_id>/revisado', methods=['POST'])
@login_required
@broadcast_taller_required
def dari_mensaje_revisado(mensaje_id):
    mensaje = WorkshopMensajeGrupo.query.get_or_404(mensaje_id)
    mensajes.dar_por_bueno(mensaje, (request.get_json(silent=True) or {}).get('si', True))
    return jsonify(mensaje.to_dict()), 200


@bp.route('/dari/salteadas/<dia>', methods=['POST'])
@login_required
@broadcast_taller_required
def dari_volver_a_poner(dia):
    try:
        evento = talleres_auto.volver_a_poner(date.fromisoformat(dia))
    except ValueError as e:  # TallerInvalido también lo es
        db.session.rollback()
        return jsonify({'error': str(e) if isinstance(e, talleres_auto.TallerInvalido) else 'La fecha no es válida'}), 400
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'No se pudo volver a poner la clase')
    return jsonify({'taller': evento.to_dict()}), 201
