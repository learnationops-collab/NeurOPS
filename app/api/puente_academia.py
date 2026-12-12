"""El puente con la Academia (ADR-W517): la tarjeta Academy del Portal y la vuelta desde el Portal de la Academia.

Las dos cuentas son la misma persona por el correo. Ida: `GET /api/academy/entrar` le pide a la Academia (con
ACADEMY_API_TOKEN, `POST /puente/entrada`) una URL firmada de un solo uso y el frontend va ahí. Simulando, va con
`como` = el correo del simulado: la Academia entra con la cuenta real y simula a esa persona, si ahí también puede
(su ImpersonateController: el equipo solo lo simula un admin).

Vuelta: la Academia pide `POST /api/external/academy/puente` (external/puente.py) y recibe /login?pase=…, un token de
60 segundos y un solo uso que la pantalla de login canjea en `POST /api/auth/puente`. Con `como`, la sesión queda
simulando a esa persona, con lo que puede simular la cuenta real (las mismas reglas de /auth/impersonate).
"""
import os
import secrets
import uuid

import sqlalchemy as sa
from flask import jsonify, request, session
from flask_login import current_user, login_required, login_user

from app import db
from app.api import bp
from app.models import IntentoLimitado, User
from app.services.learnation_service import LearnationAPIError, LearnationService

PASE_S = 60


def _por_correo(correos):
    """La cuenta activa con ese correo; `correos` puede ser una lista (los alias de la Academia, su ADR-304)."""
    for correo in (correos if isinstance(correos, list) else [correos])[:5]:
        correo = str(correo or '').strip().lower()
        if '@' not in correo:
            continue
        user = db.session.scalar(sa.select(User).where(sa.func.lower(User.email) == correo, User.is_active.is_(True)))
        if user is not None:
            return user
    return None


def rol_para_simular(real, persona):
    """El rol con el que `real` puede simular a `persona` en Work (el principal si se puede), o None."""
    from app.api.auth import _roles_que_puede_simular
    if real is None or persona is None or real.id == persona.id:
        return None
    permitidos = _roles_que_puede_simular(real)
    if permitidos is None:
        return persona._role
    if not permitidos:
        return None
    if persona._role in permitidos:
        return persona._role
    return next((r for r in persona.roles if r in permitidos), None)


def url_de_pase(real, persona=None):
    """/login?pase=… de Work para `real` (y simulando a `persona`): 60 segundos, un solo uso."""
    claims = {'purpose': 'puente', 'jti': str(uuid.uuid4())}
    if persona is not None:
        claims['como'] = persona.id
    base = (os.environ.get('FRONTEND_URL') or 'https://work.thelearnation.com').rstrip('/')
    return f"{base}/login?pase={real.get_auth_token(expires_in=PASE_S, **claims)}"


def mandar_foto(user):
    """La foto de Work pasa a ser la de la Academia (ADR-W524, Academy ADR-370): así el chat y la lista de conectados
    muestran la misma. Se manda al cambiarla y al entrar por el puente; en segundo plano, y si falla no frena nada. Sin
    foto en Work no se manda (la de la Academia queda)."""
    import threading
    from app.agendas_v2 import servicio

    if not user or not user.email:
        return
    try:
        foto = servicio.foto_de(user)
    except Exception:
        return
    if not foto:
        return
    cuerpo = {'email': user.email, 'foto': foto}

    def correr():
        try:
            LearnationService._request('POST', '/puente/foto', json=cuerpo, timeout=10)
        except Exception:
            pass

    threading.Thread(target=correr, daemon=True, name='foto-a-academy').start()


def _zonas_json(actual):
    """Las zonas de la lista (país y nombre) y, si la de la cuenta no está, también esa (con su ciudad)."""
    from app.agendas_v2.nucleo.catalogos import ZONAS

    zonas = [{'tz': z['tz'], 'c': z['c'], 'n': z['n']} for z in ZONAS]
    if actual and not any(z['tz'] == actual for z in zonas):
        zonas.append({'tz': actual, 'c': None, 'n': actual.split('/')[-1].replace('_', ' ')})
    return zonas


@bp.route('/auth/me/zona', methods=['GET', 'PUT'])
@login_required
def mi_zona():
    """La zona horaria de la cuenta (ADR-W559, Academy ADR-392): la que se muestra en Configuración y se puede cambiar.
    La que manda es la de la Academia (con ella el Ágora pone las horas); sin respuesta de allá, la de Work. Elegirla la
    guarda en los dos lados y la deja fija: el navegador del login (acá) y el del chat (allá) ya no la pisan."""
    import pytz

    if request.method == 'PUT':
        from app.models import get_impersonation_state
        if get_impersonation_state()[0]:
            return jsonify({'message': 'No se puede cambiar la zona mientras simulás a otro usuario'}), 403
        tz = str((request.get_json(silent=True) or {}).get('zona') or '')
        if tz not in pytz.all_timezones_set:
            return jsonify({'message': 'Elegí una zona de la lista.'}), 400
        current_user.timezone = tz
        current_user.timezone_fija = True
        db.session.commit()
        academia = False
        if current_user.email:
            try:
                LearnationService._request('POST', '/puente/zona', json={'email': current_user.email, 'zona': tz}, timeout=8)
                academia = True
            except Exception:
                academia = False
        return jsonify({'zona': tz, 'fija': True, 'academia': academia, 'zonas': _zonas_json(tz)}), 200

    zona, fija = current_user.timezone, bool(current_user.timezone_fija)
    if current_user.email:
        try:
            datos = LearnationService._request('GET', '/puente/zona', params={'email': current_user.email}, timeout=5) or {}
            if datos.get('zona') in pytz.all_timezones_set:
                zona, fija = datos['zona'], bool(datos.get('fija')) or fija
        except Exception:
            pass
    return jsonify({'zona': zona, 'fija': fija, 'zonas': _zonas_json(zona)}), 200


@bp.route('/academy/entrar', methods=['GET'])
@login_required
def entrar_a_academy():
    from app.api.auth import _quien_simula
    from app.models import get_impersonation_state

    simulando = get_impersonation_state()[0]
    real = _quien_simula()
    if real is None or not real.email:
        return jsonify({"message": "Tu cuenta no tiene correo"}), 400
    mandar_foto(real)
    cuerpo = {'quien': {'email': real.email, 'nombre': real.username or real.email}}
    if simulando:
        if not current_user.email:
            return jsonify({"message": f"{current_user.username} no tiene correo en Work"}), 400
        cuerpo['como'] = {'email': current_user.email}
    try:
        datos = LearnationService._request('POST', '/puente/entrada', json={'sistema': 'work', **cuerpo}, timeout=10)
    except LearnationAPIError as e:
        mensajes = {
            'sin_cuenta': 'No tenés una cuenta del equipo en Academy con este correo.',
            'como_sin_cuenta': f'{current_user.username} no tiene cuenta en Academy con su correo de Work.',
            'no_puede_simular': f'En Academy no podés simular a {current_user.username}.',
        }
        codigo = e.payload.get('codigo') if isinstance(e.payload, dict) else None
        # Nunca el 401 de la Academia tal cual: el frontend lo toma como sesión vencida y cierra la de Work.
        return jsonify({"message": mensajes.get(codigo, 'Academy no responde. Probá en un rato.')}), 400 if codigo in mensajes else 502
    if not datos.get('url'):
        return jsonify({"message": 'Academy no devolvió la entrada.'}), 502
    return jsonify({"url": datos['url']}), 200


@bp.route('/auth/puente', methods=['POST'])
def canjear_pase():
    """Canjea el pase de la Academia por la sesión (como el login), simulando si el pase lo pide."""
    from app.api.auth import SESION_RECORDADA_S, _usuario_json, olvidar_simulacion

    pase = (request.get_json(silent=True) or {}).get('pase')
    datos = User.decode_auth_token(pase) if isinstance(pase, str) and pase else None
    if not datos or datos.get('purpose') != 'puente' or not datos.get('jti'):
        return jsonify({"message": "El link venció. Volvé a entrar desde Academy."}), 400
    clave = f"puente:{datos['jti']}"[:200]
    if db.session.scalar(sa.select(IntentoLimitado.id).where(IntentoLimitado.clave == clave).limit(1)):
        return jsonify({"message": "Ese link ya se usó. Volvé a entrar desde Academy."}), 400
    db.session.add(IntentoLimitado(clave=clave))
    db.session.commit()

    real = db.session.get(User, datos.get('id'))
    if real is None or not real.is_active or not secrets.compare_digest(str(datos.get('pw') or ''), real.huella()):
        return jsonify({"message": "El link venció. Volvé a entrar desde Academy."}), 400

    olvidar_simulacion(session)
    session.pop('active_role', None)
    login_user(real, remember=True)
    if not datos.get('como'):
        return jsonify({"token": real.get_auth_token(expires_in=SESION_RECORDADA_S), "user": _usuario_json(real)}), 200

    persona = db.session.get(User, datos['como'])
    rol = rol_para_simular(real, persona) if persona is not None and persona.is_active else None
    if rol is None:
        # Entra igual, con su cuenta: la simulación no se le permite acá.
        return jsonify({"token": real.get_auth_token(expires_in=SESION_RECORDADA_S), "user": _usuario_json(real),
                        "aviso": "En Work no podés simular a esa persona: entraste con tu cuenta."}), 200
    session['original_user_id'] = real.id
    session['original_user_role'] = real.role
    session['is_impersonating'] = True
    login_user(persona)
    principal = rol == persona._role
    if not principal:
        session['active_role'] = rol
    persona.activar_rol(rol)
    token = persona.get_auth_token(is_impersonating=True, original_user_id=real.id, original_user_role=real.role,
                                   **({} if principal else {'active_role': rol}))
    return jsonify({"token": token, "user": {
        "id": persona.id, "username": persona.username, "role": persona.role, "email": persona.email,
        "is_impersonating": True, "original_user_role": real.role,
        "can_view_finance": getattr(persona, 'can_view_finance', False), "mascota": persona.mascota,
        "dock_prefs": persona.dock_prefs or {},
    }}), 200
