"""La vuelta del puente con la Academia (ADR-W517): la tarjeta Work de su Portal.

POST /api/external/academy/puente (token ACADEMY_INBOUND_API_TOKEN) {email, como?: correo}
La Academia manda el correo de la persona real (la que simula, si está simulando) y el del simulado. Devuelve
{url: /login?pase=…}, que entra a Work con esa cuenta (60 s, un solo uso: app/api/puente_academia.py). Con `como`,
entra simulando a esa persona si en Work también puede; si no, `aviso` y entra con su cuenta.
404 {codigo: sin_cuenta}: ese correo no tiene cuenta activa en Work.
"""
from flask import jsonify, request

from app.api.external import bp
from app.api.puente_academia import _por_correo, rol_para_simular, url_de_pase
from app.decorators import require_academy_token


@bp.route('/puente', methods=['POST'])
@require_academy_token
def puente():
    d = request.get_json(silent=True) or {}
    real = _por_correo(d.get('email'))
    if real is None:
        return jsonify({'codigo': 'sin_cuenta'}), 404
    persona = _por_correo(d.get('como')) if d.get('como') else None
    if d.get('como') and persona is None:
        return jsonify({'url': url_de_pase(real), 'aviso': 'Esa persona no tiene cuenta en Work: entrás con la tuya.'}), 200
    if persona is not None and rol_para_simular(real, persona) is None:
        if persona.id == real.id:
            return jsonify({'url': url_de_pase(real)}), 200
        return jsonify({'url': url_de_pase(real), 'aviso': 'En Work no podés simular a esa persona: entrás con tu cuenta.'}), 200
    return jsonify({'url': url_de_pase(real, persona)}), 200
