"""«Pedir update» de un cobro, también en Ágora (ADR-W572): la tarjeta va al canal Ventas · General de la Academia
(`POST /api/v1/chat/aviso`, canal `ventas`) y etiqueta por correo a quien le cobra al cliente. Nunca lanza: si el
chat no está, el pedido igual queda en Work (campanita y ficha)."""
import os
import threading

from flask import current_app

CANAL = 'ventas'


def armar(lead, para, quien_pide, mensaje, detalle=None):
    """El cuerpo de la tarjeta. `detalle`: {tipo, monto, vence, atrasada} ya escritos por la pantalla."""
    detalle = detalle or {}
    cajas = [{'titulo': t, 'valor': str(detalle[k])[:80]} for t, k in (('Qué', 'tipo'), ('Monto', 'monto'), ('Vence', 'vence'))
             if detalle.get(k)]
    return {
        'canal': CANAL,
        'icono': 'banknotes',
        'titulo': '¿Qué pasó con este cobro?',
        'nombre': (lead or '')[:160],
        'tono': 'rojo' if detalle.get('atrasada') else 'ambar',
        'cajas': cajas,
        'texto': (mensaje or '').strip()[:4000],
        'menciones': [para.email.strip().lower()] if para and para.email else [],
        'pie': f'Pide {quien_pide.username} · Cuotas por cobrar · Work'[:120],
    }


def publicar(lead, para, quien_pide, mensaje, detalle=None):
    try:
        if not os.environ.get('ACADEMY_API_TOKEN'):
            return False
        body = armar(lead, para, quien_pide, mensaje, detalle)
    except Exception as e:  # noqa: BLE001
        current_app.logger.error(f'[COBROS] No se pudo armar el pedido para Ágora: {e}')
        return False
    app = current_app._get_current_object()

    def correr():
        with app.app_context():
            from app.services.learnation_service import LearnationService
            try:
                LearnationService._request('POST', '/chat/aviso', json=body, timeout=10)
            except Exception as e:  # noqa: BLE001
                app.logger.warning(f'[COBROS] El pedido no llegó a Ágora: {e}')

    if app.testing:
        correr()
    else:
        threading.Thread(target=correr, daemon=True, name='cobros-agora').start()
    return True
