"""Las menciones y directas del chat del equipo, en la campanita de Work (ADR-W374, Academia ADR-280).

El chat vive en la Academia y en Work se usa desde la sección Chats (ADR-W373). La Academia manda acá, juntos y después
de responder, los avisos de quien fue etiquetado (por su nombre, @todos o @Área) o recibió una directa. Quien no tiene
cuenta activa en Work se ignora. Las directas de una misma conversación se juntan en un aviso sin leer: el último mensaje
reemplaza al anterior y suma la cuenta.
"""
import logging
from datetime import datetime

from flask import jsonify, request

from app import db
from app.api.external import bp
from app.decorators import require_academy_token
from app.models import User
from app.models.crm import Notification
from app.services import avisos_service

logger = logging.getLogger(__name__)

TOPE = 200
TIPOS = {'mencion': 'chat_mencion', 'directa': 'chat_directa'}


def _sin_leer_de(usuario_id, tipo, canal_id):
    """El aviso sin leer de esa conversación para esa persona, si hay."""
    recientes = (Notification.query.filter_by(tipo=tipo, target_type='user', origen='chat', origen_id=canal_id)
                 .order_by(Notification.id.desc()).limit(50).all())
    aviso = next((x for x in recientes if str(x.target) == str(usuario_id)), None)
    return aviso if aviso and usuario_id not in (aviso.leido_por or []) else None


def _avisar(usuario, a):
    tipo = TIPOS[a['tipo']]
    canal_id = int(a['canal_id']) if str(a.get('canal_id') or '').isdigit() else None
    quien = str(a.get('quien') or 'Alguien')[:60]
    texto = str(a.get('texto') or '')[:300]
    payload = {'abrir': 'chat', 'canal': canal_id}
    if tipo == 'chat_directa':
        previo = canal_id and _sin_leer_de(usuario.id, tipo, canal_id)
        if previo:
            n = int((previo.payload or {}).get('cuenta') or 1) + 1
            previo.asunto = f'{quien} te escribió ({n} mensajes)'[:100]
            previo.descripcion = texto
            previo.payload = {**payload, 'cuenta': n}
            previo.created_at = datetime.utcnow()
            return
        asunto = f'{quien} te escribió'
    else:
        asunto = f"{quien} te etiquetó en {str(a.get('canal') or 'el chat')[:40]}"
    avisos_service.avisar(tipo, 'user', usuario.id, asunto[:100], texto, origen='chat', origen_id=canal_id,
                          payload=payload)


@bp.route('/chat/avisos', methods=['POST'])
@require_academy_token
def chat_avisos():
    """{avisos: [{email, tipo: mencion|directa, quien, canal_id, canal, texto}]} → {creados}."""
    avisos = [a for a in ((request.get_json(silent=True) or {}).get('avisos') or [])[:TOPE]
              if isinstance(a, dict) and a.get('tipo') in TIPOS and a.get('email')]
    correos = {str(a['email']).strip().lower() for a in avisos}
    usuarios = {u.email.lower(): u for u in User.query.filter(db.func.lower(User.email).in_(correos),
                                                               User.is_active.is_(True)).all()} if correos else {}
    creados = 0
    for a in avisos:
        usuario = usuarios.get(str(a['email']).strip().lower())
        if usuario:
            _avisar(usuario, a)
            creados += 1
    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        logger.error(f'chat avisos: {e}')
        return jsonify({'error': 'No se pudieron guardar los avisos'}), 500
    return jsonify({'creados': creados})


@bp.route('/chat/setters', methods=['GET'])
@require_academy_token
def chat_setters():
    """Los correos de los setters activos, para @Setters en el chat de la Academia (ADR-W485, Academia ADR-312): allá todos
    entran como cuenta solo chat y no saben quién es setter."""
    activos = User.query.filter(User.is_active.is_(True)).all()
    return jsonify({'correos': sorted({u.email.strip().lower() for u in activos if u.email and u.tiene_rol('setter')})})


@bp.route('/chat/estados-agendas', methods=['GET'])
@require_academy_token
def chat_estados_agendas():
    """El estado en vivo de las agendas de la tarjeta «Llamadas de hoy» de Ágora (Academia ADR-420): por id, la clave,
    la etiqueta y el tono de `derivar_estado` (los mismos nombres que la ficha y el libro del closer)."""
    from app.models import Appointment
    from app.services.closer_agendas_service import derivar_estado
    from app.services.estado_lead import etiqueta_de_estado

    ids = [int(x) for x in (request.args.get('ids') or '').split(',') if x.strip().isdigit()][:TOPE]
    ahora = datetime.utcnow()
    estados = {}
    for a in Appointment.query.filter(Appointment.id.in_(ids)).all() if ids else []:
        clave = derivar_estado(a, ahora)
        etiqueta, tono = etiqueta_de_estado(clave)
        estados[str(a.id)] = {'clave': clave, 'etiqueta': etiqueta, 'tono': tono}
    return jsonify({'estados': estados})


@bp.route('/chat/resumen-dia', methods=['GET'])
@require_academy_token
def chat_resumen_dia():
    """El resumen del día arriba de Wins y de Agendas en el chat de la Academia (ADR-W570, Academia ADR-397)."""
    from app.services.resumen_dia_chat import resumen
    try:
        return jsonify(resumen())
    except Exception as e:
        logger.error(f'chat resumen del día: {e}')
        return jsonify({'error': 'No se pudo armar el resumen'}), 500


@bp.route('/chat/ventas-por-dia', methods=['GET'])
@require_academy_token
def chat_ventas_por_dia():
    """El cash neto de cada día para el calendario de Ventas en el chat de la Academia (ADR-W633, Academia ADR-447).

    ?desde=YYYY-MM-DD&hasta=YYYY-MM-DD (días del equipo; hasta 62, hoy cuenta hasta ahora)."""
    from datetime import date

    from app.services.resumen_dia_chat import ventas_por_dia
    try:
        desde = date.fromisoformat(request.args.get('desde', ''))
        hasta = date.fromisoformat(request.args.get('hasta', ''))
    except ValueError:
        return jsonify({'error': 'desde y hasta van como YYYY-MM-DD'}), 400
    try:
        return jsonify(ventas_por_dia(desde, hasta))
    except Exception as e:
        logger.error(f'chat ventas por día: {e}')
        return jsonify({'error': 'No se pudieron sumar las ventas'}), 500


@bp.route('/chat/agendas-por-dia', methods=['GET'])
@require_academy_token
def chat_agendas_por_dia():
    """Las agendas de cada día para el calendario de Agendas en el chat de la Academia (ADR-W588, Academia ADR-421).

    ?desde=YYYY-MM-DD&hasta=YYYY-MM-DD (días del equipo; hasta 62, hoy cuenta hasta ahora)."""
    from datetime import date

    from app.services.resumen_dia_chat import agendas_por_dia
    try:
        desde = date.fromisoformat(request.args.get('desde', ''))
        hasta = date.fromisoformat(request.args.get('hasta', ''))
    except ValueError:
        return jsonify({'error': 'desde y hasta van como YYYY-MM-DD'}), 400
    try:
        return jsonify(agendas_por_dia(desde, hasta))
    except Exception as e:
        logger.error(f'chat agendas por día: {e}')
        return jsonify({'error': 'No se pudieron contar las agendas'}), 500


@bp.route('/chat/marketing-por-dia', methods=['GET'])
@require_academy_token
def chat_marketing_por_dia():
    """Las cifras de Marketing de cada día para la columna de Marketing › Reportes (ADR-W592, Academia ADR-425).

    ?desde=YYYY-MM-DD&hasta=YYYY-MM-DD (días del equipo; hasta 62, hoy cuenta hasta ahora)."""
    from datetime import date

    from app.services import reporte_marketing
    try:
        desde = date.fromisoformat(request.args.get('desde', ''))
        hasta = date.fromisoformat(request.args.get('hasta', ''))
    except ValueError:
        return jsonify({'error': 'desde y hasta van como YYYY-MM-DD'}), 400
    if hasta < desde or (hasta - desde).days >= reporte_marketing.MAX_DIAS:
        return jsonify({'error': f'El rango va de 1 a {reporte_marketing.MAX_DIAS} días'}), 400
    try:
        dias = reporte_marketing.por_dia(desde, min(hasta, reporte_marketing.hoy()))
        return jsonify({'hoy': reporte_marketing.hoy().isoformat(),
                        'dias': [{'fecha': f, **v} for f, v in dias.items()]})
    except Exception as e:
        logger.error(f'chat marketing por día: {e}')
        return jsonify({'error': 'No se pudieron contar las cifras de Marketing'}), 500
