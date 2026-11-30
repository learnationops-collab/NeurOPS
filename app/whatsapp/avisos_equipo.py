"""Los WhatsApp internos al equipo (aviso de agenda nueva y recordatorio de seguimiento) por la Cloud API propia,
con plantillas de utilidad (ADR-W289). Sin respaldo: Whatchimp se dio de baja (ADR-W297)."""
from app.automatizaciones.transporte import ErrorDeEnvio
from app.whatsapp.cliente import ClienteWhatsapp, configurado, normalizar

AGENDA = 'aviso_agenda'
# La vieja la aprobó Meta como marketing; la nueva (texto de sistema) va como utilidad. Si la nueva falla, va la vieja.
SEGUIMIENTO = ('aviso_seguimiento', 'recordatorio_seguimiento')
IDIOMA = 'es'

TIPOS_SEGUIMIENTO = {
    'no_tomada': 'Llamada sin tomar',
    'tomada': 'Llamada tomada',
    'cerrada': 'Llamada cerrada',
}


def _limpio(valor):
    # Meta rechaza parámetros vacíos, con saltos de línea o tabulaciones.
    texto = ' '.join(str(valor if valor not in (None, '') else '-').split())
    return texto or '-'


def _mandar(numero, plantilla, valores):
    if not configurado():
        raise ErrorDeEnvio('La API propia de WhatsApp no está configurada')
    telefono = normalizar(numero)
    if not telefono:
        raise ErrorDeEnvio('No hay número de WhatsApp')
    return ClienteWhatsapp().plantilla(telefono, plantilla, IDIOMA, [_limpio(v) for v in valores])


class AvisoDeAgenda:
    """El WhatsApp al closer por cada agenda nueva: closer, lead, teléfono, Instagram, día, hora, grupo y fuente.
    También es el mensaje de prueba con el que el closer confirma su número en Configuración. Lanza si no sale."""

    @staticmethod
    def enviar(numero, closer, lead, telefono, instagram, dia, hora, grupo, fuente):
        return _mandar(numero, AGENDA, [closer, lead, telefono, instagram, dia, hora, grupo, fuente])

    @staticmethod
    def prueba(numero, nombre):
        return AvisoDeAgenda.enviar(numero, nombre, 'PRUEBA de NeurOPS', '-', '-', 'hoy', '-', 'Prueba',
                                    'Confirmación de tu número')


def recordatorio_seguimiento(numero, closer, tipo_key, lead, telefono):
    """Un recordatorio de seguimiento pendiente al WhatsApp del closer. Lanza si no sale."""
    valores = [closer or 'Closer', TIPOS_SEGUIMIENTO.get(tipo_key, tipo_key or ''), lead or 'Sin Nombre',
               normalizar(telefono)]
    nueva, vieja = SEGUIMIENTO
    try:
        return _mandar(numero, nueva, valores)
    except ErrorDeEnvio:
        return _mandar(numero, vieja, valores)
