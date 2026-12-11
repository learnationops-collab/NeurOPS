"""La configuración de Reuniones con Learnito, en la integración `reuniones_learnito` (sin tabla propia).

payload_config = {desde: ISO, canales: {serie: canal}}
- `desde`: solo se analizan las notas de reuniones desde esa fecha. Se fija sola la primera vez que corre, así
  las cientos de notas viejas no llegan de golpe al chat.
- `canales`: a qué canal del chat va el aviso de cada serie; sin elegir, a Equipo.
Interruptor: REUNIONES_LEARNITO_APAGADO=1 deja de analizar y de avisar.
"""
import os
from datetime import datetime

from app import db
from app.models import Integration

CLAVE = 'reuniones_learnito'
# Los canales del equipo de la Academia a los que puede ir el aviso (ChatNoticeApiController::CHANNELS).
CANALES = {'equipo': 'Equipo', 'fulfillment': 'Fulfillment', 'desarrollo': 'Desarrollo', 'ventas': 'Ventas'}
CANAL_POR_DEFECTO = 'equipo'


def apagado():
    return os.environ.get('REUNIONES_LEARNITO_APAGADO', '').strip() in ('1', 'true', 'si')


def _fila(crear=False):
    fila = Integration.query.filter_by(key=CLAVE).first()
    if fila is None and crear:
        fila = Integration(key=CLAVE, name='Reuniones con Learnito', payload_config={})
        db.session.add(fila)
    return fila


def datos():
    fila = _fila()
    return dict((fila.payload_config or {}) if fila else {})


def _guardar(cambios):
    fila = _fila(crear=True)
    fila.payload_config = {**(fila.payload_config or {}), **cambios}
    db.session.commit()


def desde():
    """Desde cuándo se analizan las notas (UTC naive). La primera vez es ahora."""
    valor = datos().get('desde')
    if valor:
        return datetime.fromisoformat(valor)
    ahora = datetime.utcnow().replace(microsecond=0)
    _guardar({'desde': ahora.isoformat()})
    return ahora


def canales():
    return dict(datos().get('canales') or {})


def canal_de(serie):
    return canales().get(serie or '') or CANAL_POR_DEFECTO


def elegir_canal(serie, canal):
    if canal not in CANALES:
        raise ValueError('Ese canal no existe.')
    actuales = canales()
    actuales[serie] = canal
    _guardar({'canales': actuales})
