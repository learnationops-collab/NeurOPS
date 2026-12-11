"""La configuración de Reuniones con Learnito, en la integración `reuniones_learnito` (sin tabla propia).

payload_config = {desde: ISO}
- `desde`: solo se analizan las notas de reuniones desde esa fecha. Se fija sola la primera vez que corre, así
  las cientos de notas viejas no llegan de golpe al chat.
Las reuniones de Meet van al canal Reuniones, donde cada uno ve solo las suyas (ADR-W531); el Loom, donde se pegó.
Interruptor: REUNIONES_LEARNITO_APAGADO=1 deja de analizar y de avisar.
"""
import os
from datetime import datetime

from app import db
from app.models import Integration

CLAVE = 'reuniones_learnito'
CANAL_REUNIONES = 'reuniones'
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

