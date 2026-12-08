"""2ª llamada de presentación o de seguimiento (Mario, 08/12/2026, ADR-W420).

No toda 2ª llamada es igual: en una se presenta la oferta que en la 1ª no llegó a presentarse (Mark), y en
otra la oferta ya se presentó y la llamada es para ver si decide (Claudia, Manuela). Se deduce sola, sin
marca nueva: una 2ª es «de seguimiento» si en alguna llamada anterior del mismo lead, en los 90 días de
antes (la ventana de `cierres_reales`), se presentó la oferta (`offer_presented`); si no, «de presentación».
"""
from datetime import datetime, timedelta

from app.models import Appointment
from app.services.cierres_reales import _lotes

PRESENTACION, SEGUIMIENTO = 'presentacion', 'seguimiento'
ROTULO = {PRESENTACION: '2ª de presentación', SEGUIMIENTO: '2ª de seguimiento'}
_VENTANA = timedelta(days=90)


def _instante(valor):
    if not valor:
        return None
    return valor if isinstance(valor, datetime) else datetime.fromisoformat(valor)


def marcar(filas, es_segunda=lambda f: f.get('tipo_llamada') == 'segunda'):
    """Suma `segunda_de` ('presentacion' | 'seguimiento') a las filas que `es_segunda`. Cada fila lleva
    `fecha` (instante o ISO) y `person_uuid` y/o `client_id`. Una sola consulta por lote."""
    elegidas = [f for f in filas if es_segunda(f) and _instante(f.get('fecha'))]
    if not elegidas:
        return filas
    instantes = [_instante(f['fecha']) for f in elegidas]
    desde, hasta = min(instantes) - _VENTANA, max(instantes)
    por_persona, por_cliente, vistas = {}, {}, set()
    pedidos = ((Appointment.person_uuid, {f['person_uuid'] for f in elegidas if f.get('person_uuid')}),
               (Appointment.client_id, {f['client_id'] for f in elegidas if f.get('client_id')}))
    for columna, valores in pedidos:
        for lote in _lotes(valores):
            for a in Appointment.query.filter(Appointment.offer_presented.is_(True), Appointment.start_time >= desde,
                                              Appointment.start_time < hasta, columna.in_(lote)):
                if a.id in vistas:
                    continue
                vistas.add(a.id)
                if a.person_uuid:
                    por_persona.setdefault(a.person_uuid, []).append(a.start_time)
                if a.client_id:
                    por_cliente.setdefault(a.client_id, []).append(a.start_time)
    for f, t in zip(elegidas, instantes):
        antes = por_persona.get(f.get('person_uuid'), []) + por_cliente.get(f.get('client_id'), [])
        f['segunda_de'] = SEGUIMIENTO if any(t - _VENTANA <= m < t for m in antes) else PRESENTACION
    return filas
