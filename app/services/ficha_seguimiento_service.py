"""Avance, seguimiento del equipo y uso del alumno para la pestaña Fulfillment (ADR-W016).

Sale del expediente de la Academia (`agent/ask` con `expediente`, sin IA), que desde el ADR-202 de la Academia
trae `recorrido` (las sesiones), `seguimiento` (objetivos abiertos con su próximo paso y protocolo, y las últimas
acciones con su respuesta) y `uso` (Pulso y días activos). Acá solo se elige y se ordena: las cuentas son de allá.
"""
import re
from datetime import datetime

from app.services import bitacora_lead_service as bitacora

# La bitácora de uso: lo que hace el alumno. Seguimiento y Cuenta y pagos ya están en otros bloques.
GRUPOS_USO = ('Ingresos', 'Estudio', 'Entregas', 'Sesiones y clases')
BITACORA_USO = 60
REGISTROS = 8


def _victorias(exp):
    """Todas las victorias del alumno (ADR-W180), lo más nuevo primero: qué logró, por qué cuenta, quién y la prueba.

    La captura llega como enlace firmado de la Academia (vive 30 minutos): alcanza para abrirla desde la ficha recién cargada.
    """
    vics = [{'fecha': v.get('fecha'), 'por': v.get('por'), 'texto': v.get('que_logro'), 'detalle': v.get('por_que_cuenta'),
             'link': v.get('link'), 'captura': v.get('captura')}
            for v in exp.get('victorias') or [] if v.get('fecha')]
    vics.sort(key=lambda r: bitacora._utc(r['fecha']) or datetime.min, reverse=True)
    return vics


def _registros(exp):
    """Lo último que anotó el equipo: acciones (con su respuesta) y observaciones, lo más nuevo primero. Las victorias van aparte."""
    seg = exp.get('seguimiento') or {}
    regs = [{'clase': 'accion', 'fecha': a.get('fecha'), 'por': a.get('por'), 'texto': a.get('texto'),
             'protocolo': a.get('protocolo'), 'respuesta': a.get('respuesta'),
             'tipo_respuesta': a.get('tipo_respuesta'), 'dijo': a.get('dijo')}
            for a in seg.get('acciones') or []]
    regs += [{'clase': 'observacion', 'fecha': o.get('fecha'), 'por': o.get('por'), 'texto': o.get('texto'),
              'tipo': o.get('tipo')}
             for o in exp.get('observaciones') or [] if o.get('tipo') not in ('esperando_respuesta', 'sin_respuesta', 'devolucion')]
    regs = [r for r in regs if r['fecha']]
    regs.sort(key=lambda r: bitacora._utc(r['fecha']) or datetime.min, reverse=True)
    return regs


def _es_cobranza(registro):
    # Las observaciones importadas de la planilla de cobros solo traen texto libre.
    campos = ('ambito', 'tipo', 'protocolo', 'para_que', 'texto')
    texto = ' '.join(str(registro.get(k) or '') for k in campos)
    return bool(re.search(r'\b(cobranzas?|cobros?|cuotas?|deuda|saldo pendiente|pago pendiente|plan de pagos)\b',
                          texto, re.IGNORECASE))


def seguimiento(client, quien=None):
    """`{recorrido, seguimiento, uso, registros, victorias, bitacora, aviso}`; sin vínculo o sin respuesta, todo vacío y el aviso."""
    exp, aviso = bitacora.expediente(client, quien)
    if exp is None:
        return {'recorrido': None, 'seguimiento': None, 'uso': None, 'registros': [], 'victorias': [], 'bitacora': [], 'aviso': aviso}
    uso = [b for b in exp.get('bitacora') or [] if b.get('grupo') in GRUPOS_USO and b.get('fecha')]
    uso.sort(key=lambda b: bitacora._utc(b['fecha']) or datetime.min, reverse=True)
    registros = _registros(exp)
    objetivos = (exp.get('seguimiento') or {}).get('objetivos') or []
    return {
        **{k: exp.get(k) for k in ('individuales', 'grupales', 'modulos', 'entregas_recientes', 'pomodoro')},
        'recorrido': exp.get('recorrido'),
        'seguimiento': {'objetivos': [o for o in objetivos if not _es_cobranza(o)]},
        'cobranza': {'objetivos': [o for o in objetivos if _es_cobranza(o)],
                     'registros': [r for r in registros if _es_cobranza(r)]},
        'uso': exp.get('uso'),
        'registros': [r for r in registros if not _es_cobranza(r)][:REGISTROS],
        'victorias': _victorias(exp),
        'bitacora': uso[:BITACORA_USO],
        'aviso': None,
    }
