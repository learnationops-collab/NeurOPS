"""Lo que se guarda al practicar una guía (ADR-W658): el uso (`eventos`) y el resultado de la evaluación.

La práctica corre entera en el navegador con leads de ejemplo; de ahí solo sale esto. Simulando a otra persona no se
guarda nada."""
from datetime import datetime, timedelta

from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from app import db
from app.api.guias import estado_de, progreso_de
from app.models import get_impersonation_state
from app.models.guia import Guia, GuiaEvento

bp = Blueprint('guias_practica', __name__)

TIPOS = ('abierta', 'mision', 'pista', 'ya_se', 'seguir_despues')
MAX_EVENTOS = 50
MAX_SEGUNDOS = 1800  # dejarla abierta en otra pestaña no cuenta como tiempo de práctica
POSPONER = timedelta(hours=24)


def _entero(valor, tope):
    return max(0, min(valor, tope)) if isinstance(valor, int) and not isinstance(valor, bool) else None


def _guia_o_error(guia_id):
    g = db.session.get(Guia, guia_id)
    if not g or not g.activa:
        return None, (jsonify({'message': 'No existe esa guía'}), 404)
    if get_impersonation_state()[0]:
        return None, (jsonify({'message': 'Simulando no se guarda el avance'}), 403)
    return g, None


@bp.post('/guias/<int:guia_id>/eventos')
@login_required
def eventos(guia_id):
    """{eventos: [{tipo, mision?, paso?, segundos?}]}. `mision`: la terminó; `pista`: pidió ayuda en la evaluación;
    `seguir_despues`: la salida de emergencia, no se le vuelve a abrir sola por 24 h."""
    g, error = _guia_o_error(guia_id)
    if error:
        return error
    lista = (request.get_json(silent=True) or {}).get('eventos')
    if not isinstance(lista, list) or not lista:
        return jsonify({'message': 'Faltan los eventos'}), 400
    misiones = g.misiones()
    p = progreso_de(g, current_user)
    for e in lista[:MAX_EVENTOS]:
        if not isinstance(e, dict) or e.get('tipo') not in TIPOS:
            return jsonify({'message': 'Evento desconocido'}), 400
        mision = e.get('mision') if e.get('mision') in misiones else None
        db.session.add(GuiaEvento(user_id=current_user.id, guia_id=g.id, version=g.version, tipo=e['tipo'], mision=mision,
                                  paso=_entero(e.get('paso'), len(g.pasos or [])),
                                  segundos=_entero(e.get('segundos'), MAX_SEGUNDOS)))
        if e['tipo'] == 'mision' and mision and mision not in (p.misiones or []):
            p.misiones = [*(p.misiones or []), mision]
        elif e['tipo'] == 'pista' and not p.aprobada_at:
            p.con_ayuda = True
        elif e['tipo'] == 'seguir_despues':
            p.pospuesta_hasta = datetime.utcnow() + POSPONER
    db.session.commit()
    return jsonify(estado_de(g, p))


@bp.post('/guias/<int:guia_id>/evaluacion')
@login_required
def evaluacion(guia_id):
    """{fallos: [texto], segundos?}: cómo quedó la evaluación. Sin fallos, aprobada."""
    g, error = _guia_o_error(guia_id)
    if error:
        return error
    if not g.practica:
        return jsonify({'message': 'Esta guía no se evalúa'}), 400
    datos = request.get_json(silent=True) or {}
    fallos = datos.get('fallos')
    if not isinstance(fallos, list):
        return jsonify({'message': 'Falta el resultado'}), 400
    fallos = [str(f)[:160] for f in fallos[:20]]
    p = progreso_de(g, current_user)
    db.session.add(GuiaEvento(user_id=current_user.id, guia_id=g.id, version=g.version, tipo='evaluacion',
                              segundos=_entero(datos.get('segundos'), MAX_SEGUNDOS), detalle={'fallos': fallos}))
    if not p.aprobada_at:  # repetirla ya aprobada queda en los eventos, no cambia cómo la aprobó
        p.intentos = (p.intentos or 0) + 1
        if not fallos:
            p.aprobada_at = p.terminada_at = datetime.utcnow()
            p.pospuesta_hasta = None
    db.session.commit()
    return jsonify(estado_de(g, p))
