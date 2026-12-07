"""La Academia le escribe a un alumno por el número de fulfillment (ADR-W403).

Plantillas: las aprobadas en la cuenta del +55 que Work sabe completar con lo que manda la Academia (hoy, el nombre).
Texto libre: solo con la ventana de 24 h abierta. Lo que sale queda en la conversación del +55 con el alumno, con
`academia_autor` (quién lo mandó desde la Academia), y la conversación queda marcada como de alumno (fuera del Inbox).
"""
from datetime import timedelta

from app import db
from app.automatizaciones.modelos import IgContacto, IgMensaje
from app.automatizaciones.transporte import ErrorDeEnvio
from app.models import User
from app.whatsapp import academia, audiencia
from app.whatsapp.cliente import cliente_de, igsid_wa, normalizar, variantes
from app.whatsapp.linea_escribir import LARGO_TEXTO, EscrituraInvalida, _forma, completar

VENTANA = timedelta(hours=24)


def _linea():
    linea = academia.linea()
    if linea is None:
        raise EscrituraInvalida('El número de fulfillment no está configurado en Work')
    return linea


def _telefono(valor):
    telefono = normalizar(valor or '')
    if not telefono:
        raise EscrituraInvalida('El teléfono no es válido')
    return telefono


def _contacto(linea, telefono):
    return IgContacto.query.filter(IgContacto.igsid.in_([igsid_wa(v, linea.clave) for v in variantes(telefono)])).first()


def ventana_hasta(linea, telefono, ahora):
    contacto = _contacto(linea, telefono)
    if contacto is None or not contacto.ultimo_entrante_en or contacto.ultimo_entrante_en < ahora - VENTANA:
        return None
    return contacto.ultimo_entrante_en + VENTANA


def _iso(fecha):
    return fecha.isoformat() + 'Z' if fecha else None


def _aprobadas(linea):
    try:
        return list(filter(None, map(_forma, cliente_de(linea=linea.clave).plantillas())))
    except ErrorDeEnvio as error:
        raise EscrituraInvalida(f'Meta no respondió: {error}')


def plantillas(telefono, valores, ahora):
    """Las que se pueden mandar con esos valores ({nombre}), ya completas, y hasta cuándo está abierta la ventana."""
    linea = _linea()
    telefono = normalizar(telefono or '')
    salida = [{'nombre': f['nombre'], 'idioma': f['idioma'], 'categoria': f['categoria'], 'botones': f['botones'],
               'vista': completar(f, valores)}
              for f in _aprobadas(linea) if all(valores.get(k) for k in f['variables'])]
    hasta = ventana_hasta(linea, telefono, ahora) if telefono else None
    return {'linea': {'nombre': linea.nombre, 'telefono': linea.telefono}, 'plantillas': salida,
            'ventana_hasta': _iso(hasta)}


def _guardar(linea, telefono, nombre, mid, texto, autor, ahora, plantilla=None):
    contacto = audiencia.contacto_wa(telefono, nombre, ahora, linea.clave)
    contacto.variables = {**(contacto.variables or {}), 'academia': academia.ALUMNO}
    if contacto.setter_id is None and linea.usuario_id:
        contacto.setter_id, contacto.asignado_en = linea.usuario_id, ahora
    usuario = User.query.filter(db.func.lower(User.email) == (autor.get('email') or '').lower()).first() \
        if autor.get('email') else None
    contenido = {'academia_autor': {'email': autor.get('email'), 'nombre': autor.get('nombre')}, 'estado': 'enviado'}
    if plantilla:
        contenido['plantilla'] = plantilla
    db.session.add(IgMensaje(contacto_id=contacto.id, mid=mid, direccion=IgMensaje.SALIENTE, origen=IgMensaje.OTRO,
                             texto=texto, enviado_en=ahora, autor_id=usuario.id if usuario else None, contenido=contenido))
    db.session.commit()


def mandar(datos, ahora):
    """{telefono, nombre, plantilla?, idioma?, valores?, texto?, autor: {email, nombre}} → {wamid, texto, plantilla}."""
    linea = _linea()
    telefono = _telefono(datos.get('telefono'))
    autor = datos.get('autor') or {}
    nombre = (datos.get('nombre') or '').strip() or None
    if datos.get('texto') is not None:
        texto = (datos.get('texto') or '').strip()
        if not texto:
            raise EscrituraInvalida('Escribí el mensaje')
        if len(texto) > LARGO_TEXTO:
            raise EscrituraInvalida(f'El mensaje pasa de {LARGO_TEXTO} letras')
        if ventana_hasta(linea, telefono, ahora) is None:
            raise EscrituraInvalida('Pasaron más de 24 h desde su último mensaje: hace falta una plantilla')
        try:
            mid = cliente_de(linea=linea.clave).texto(telefono, texto)
        except ErrorDeEnvio as error:
            raise EscrituraInvalida(f'WhatsApp no lo aceptó: {error}')
        _guardar(linea, telefono, nombre, mid, texto, autor, ahora)
        return {'wamid': mid, 'texto': texto, 'plantilla': None}
    nombre_p, idioma = (datos.get('plantilla') or '').strip(), (datos.get('idioma') or 'es').strip()
    forma = next((f for f in _aprobadas(linea) if f['nombre'] == nombre_p and f['idioma'] == idioma), None)
    if forma is None:
        raise EscrituraInvalida('Esa plantilla no está aprobada en el número de fulfillment')
    valores = datos.get('valores') or {}
    faltan = [k for k in forma['variables'] if not valores.get(k)]
    if faltan:
        raise EscrituraInvalida(f"Falta completar: {', '.join(faltan)}")
    try:
        mid = cliente_de(linea=linea.clave).plantilla(telefono, nombre_p, idioma, [valores[k] for k in forma['variables']])
    except ErrorDeEnvio as error:
        raise EscrituraInvalida(f'WhatsApp no la aceptó: {error}')
    texto = completar(forma, valores)
    _guardar(linea, telefono, nombre, mid, texto, autor, ahora, {'nombre': nombre_p, 'idioma': idioma})
    return {'wamid': mid, 'texto': texto, 'plantilla': nombre_p}


def destino(telefono, valor):
    """La Academia dice qué es ese número: `lead` lo devuelve al Inbox; `alumno` o `desconocido` lo saca."""
    if valor not in (academia.ALUMNO, academia.DESCONOCIDO, academia.LEAD):
        raise EscrituraInvalida('Destino desconocido')
    contacto = _contacto(_linea(), _telefono(telefono))
    if contacto is None:
        return False
    contacto.variables = {**(contacto.variables or {}), 'academia': valor}
    db.session.commit()
    return True
