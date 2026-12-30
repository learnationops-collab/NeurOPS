"""El resultado de una Momentum, de vuelta a la Academia (POST /api/v1/sessions/momentum-result).

Las Momentum son las llamadas del closer con sus alumnos de la Academia: la de seña (define si el
alumno sigue en el programa) y la del cierre (upsell). La Academia las agenda por la API de agenda
(app/api/external/agenda.py, modo ventas) y quedan como `Appointment` con origen «Momentum» y
`agenda_payload.academia`. El closer las reporta en la ficha como cualquier llamada; acá se traduce
ese reporte a lo que la Academia entiende y se le avisa:

- `asistencia`: asistio | no_asistio | cancelo | reagenda (con `inicio`, ISO UTC);
- `resultado`: pago (declaró la venta) | plan (sigue con plan de pago, hoy no paga) | pensando (no cerró:
  sigue en seguimiento) | no_sigue («No va a pagar», descartado o «No sigue» en el reporte de la Momentum).

El Reporte del día (reporte_dia/resultado.py) también avisa (`traducir('mazo', ...)`).
En la Academia, «no sigue» da de baja el proceso del alumno.

El pago en sí no viaja acá: llega como siempre por /api/v1/payments y convierte la seña.
El HTTP corre en un hilo aparte (el reporte ya está guardado); si falla, queda en el log.
"""
import threading

from flask import current_app

ORIGEN_MOMENTUM = 'Momentum'
DESCARTES = ('Lead Perdido', 'No Lead')
SIGUE_A_ACADEMIA = {'pago': 'pago', 'plan': 'plan', 'pensando': 'pensando', 'no': 'no_sigue'}


def es_sesion_momentum(appt):
    """Toda Momentum, venga de la Academia, del link `momentum-sessions` o cargada a mano (ADR-W276): es un
    alumno, otro funnel. No lleva decisor ni cuenta en show up ni closing."""
    return bool(appt and 'momentum' in (appt.origin or '').lower())


def condicion_no_momentum(modelo=None):
    """Filtro SQL: las agendas que NO son Momentum (para show up y closing, ADR-W276)."""
    import sqlalchemy as sa

    if modelo is None:
        from app.models import Appointment as modelo
    return sa.func.lower(sa.func.coalesce(modelo.origin, '')).notlike('%momentum%')


def es_momentum(appt):
    academia = ((appt.agenda_payload or {}).get('academia') or {}) if appt else {}
    return bool(appt and appt.origin == ORIGEN_MOMENTUM and academia.get('reserva_id'))


def traducir(accion, datos):
    """{asistencia?, resultado?, inicio?} del pedido de la ficha, o None si no dice nada de la llamada."""
    if accion == 'venta':
        return {'asistencia': 'asistio', 'resultado': 'pago'}
    if accion == 'mazo':
        return _traducir_mazo(datos)
    from app.services.ficha_acciones_service import _no_cerro
    from app.services.momentum_reporte import sigue_de

    # El reporte de la Momentum dice si sigue (ADR-W129): eso manda sobre la rama del árbol.
    from app.services.momentum_reporte import motivo_de_corte

    # Desde ADR-W276 «No pagó» sigue en seguimiento: solo cortar el acceso es «no sigue».
    corta = bool(motivo_de_corte(datos))
    sigue = sigue_de(datos)
    if sigue and datos.get('resultado') == 'asistio':
        resultado = 'no_sigue' if corta else 'pensando' if sigue == 'no' else SIGUE_A_ACADEMIA[sigue]
        return {'asistencia': 'asistio', 'resultado': resultado}
    clave = datos.get('resultado')
    if corta and clave in ('no_asistio', 'no_show', 'cancelo'):
        return {'asistencia': 'cancelo' if clave == 'cancelo' else 'no_asistio', 'resultado': 'no_sigue'}
    deck = datos.get('deck') if isinstance(datos.get('deck'), dict) else {}
    proceso = datos.get('process') if isinstance(datos.get('process'), dict) else {}
    if proceso.get('status') in DESCARTES or clave in ('lead_perdido', 'no_lead'):
        asistencia = 'asistio' if clave == 'asistio' else 'no_asistio' if clave in ('no_asistio', 'no_show') else None
        return {'asistencia': asistencia, 'resultado': 'no_sigue'}
    if datos.get('contacto_result') == 'no_paga':
        return {'resultado': 'no_sigue'}
    if clave == 'asistio':
        return {'asistencia': 'asistio', 'resultado': 'pensando' if _no_cerro(datos, deck) else None}
    if clave in ('no_asistio', 'no_show'):
        return {'asistencia': 'no_asistio'}
    if clave == 'cancelo':
        return {'asistencia': 'cancelo'}
    if clave == 'reagenda':
        inicio = (datos.get('reagenda') or {}).get('start_time') if isinstance(datos.get('reagenda'), dict) else None
        return {'asistencia': 'reagenda', 'inicio': inicio}
    return None


def _traducir_mazo(datos):
    """El guardado del mazo viejo: `result` es el resultado de la llamada (`closer_result`) y
    `contact_result` el del seguimiento de cobro."""
    if datos.get('contact_result') == 'no_paga':
        return {'resultado': 'no_sigue'}
    resultado = (datos.get('result') or '').strip()
    if resultado == 'Lead Perdido':
        return {'asistencia': 'asistio', 'resultado': 'no_sigue'}
    if resultado == 'No Lead':
        return {'resultado': 'no_sigue'}
    if resultado in ('Show up', 'Asistió'):
        return {'asistencia': 'asistio', 'resultado': 'pensando' if datos.get('fecha_seguimiento') else None}
    if resultado == 'No Show':
        return {'asistencia': 'no_asistio'}
    return None


def avisar(appt, accion, datos, usuario):
    """Le avisa a la Academia el reporte de una Momentum. Nunca levanta: el reporte ya está guardado."""
    try:
        if not es_momentum(appt):
            return
        cambio = traducir(accion, datos or {})
        if not cambio:
            return
        academia = appt.agenda_payload['academia']
        payload = {
            'reserva_id': academia.get('reserva_id'),
            'appointment_id': appt.id,
            'work_uuid': appt.person_uuid,
            'closer_email': (usuario.email or '').lower() if usuario else None,
            'nota': (datos or {}).get('objecion') or ((datos or {}).get('deck') or {}).get('closer_notes')
                    or (datos or {}).get('closer_notes') or None,
            **{k: v for k, v in cambio.items() if v is not None},
        }
    except Exception as e:  # noqa: BLE001
        current_app.logger.error(f'[MOMENTUM] No se pudo armar el aviso de la agenda #{getattr(appt, "id", None)}: {e}')
        return
    app = current_app._get_current_object()

    def _correr():
        with app.app_context():
            from app.services.learnation_service import LearnationAPIError, LearnationService
            try:
                LearnationService.report_momentum_result(payload)
            except LearnationAPIError as e:
                app.logger.warning(f"[MOMENTUM] Agenda #{payload['appointment_id']}: {e} ({e.status_code})")
            except Exception as e:  # noqa: BLE001
                app.logger.error(f"[MOMENTUM] Agenda #{payload['appointment_id']}: {e}")

    threading.Thread(target=_correr, daemon=True, name='academy-momentum').start()
