"""Escribirle a un lead desde el número de ventas (ADR-W333; desde ADR-W402, el principal +54).

Los números son de la empresa, uno por área: ventas (+54, el principal: broadcast, setters y confirmaciones) y
fulfillment (+55, la `WaLinea` que antes era «de Dari»). Desde Confirmar, Seguir o la ficha, triage (Dari), admin y
operador eligen una plantilla aprobada en la cuenta del +54 y sale con los datos de la llamada completos. La
conversación es la del número principal (`wa:<número>`) y queda en el Inbox de quien escribió.

Qué va en cada {{n}} lo dice el ejemplo que Meta guarda de la plantilla (`#lead_name#`, `#dia_call#`, `closer`…).
Una plantilla con variables que Work no sabe completar (teléfono, grupo, fuente: los avisos al equipo) no se ofrece.

Si el lead le escribió a ese número en las últimas 24 h, la ventana de WhatsApp está abierta: se le puede escribir
texto libre, sin plantilla, que además sale más barato (Mario, Ventas 03/12/2026).
"""
import os
import re
from datetime import datetime, timedelta

from app import db
from app.automatizaciones.modelos import IgMensaje
from app.automatizaciones.transporte import ErrorDeEnvio
from app.whatsapp import audiencia
from app.whatsapp.cliente import cliente_de, configurado, igsid_wa, normalizar, variantes

ROLES_VENTAS = ('triage', 'admin', 'operador')  # escriben a los leads desde el número de ventas
SUGERIDA = 'confirmacion_agenda'
CHARLA = 'seguimiento_'  # las cortas para seguir una conversación, las mismas del chat del Inbox (`plantilla_inbox`)
VENTANA = timedelta(hours=24)
LARGO_TEXTO = 4096
# El ejemplo de Meta (sin #, en minúsculas) → el dato de la llamada que lo completa.
EJEMPLOS = {
    'nombre': {'lead_name', 'name', 'nombre', 'lead_user_first_name', 'first_name', 'primer_nombre'},
    'dia': {'dia_call', 'dia', 'fecha', 'fecha_llamada', 'fecha_call'},
    'hora': {'hora_call', 'hora', 'hora_llamada'},
    'closer': {'closer', 'closer_name', 'nombre_closer'},
    'link': {'link', 'link_call', 'link_llamada', 'meet'},
}
_DATO = {ejemplo: dato for dato, ejemplos in EJEMPLOS.items() for ejemplo in ejemplos}


class EscrituraInvalida(ValueError):
    pass


class _LineaVentas:
    """El número principal (WA_PHONE_NUMBER_ID), con la forma de una `WaLinea`: sin clave, su conversación es `wa:<número>`
    y `cliente_de(linea=None)` escribe desde él."""
    clave = None
    nombre = 'Ventas'
    usuario_id = None

    @property
    def telefono(self):
        return os.environ.get('WA_TELEFONO_PRINCIPAL', '5493875472662')

    def to_dict(self):
        return {'clave': None, 'nombre': self.nombre, 'telefono': self.telefono, 'usuario_id': None, 'activa': True}


VENTAS = _LineaVentas()


def linea_de(usuario):
    """El número desde el que le escribe a los leads: el de ventas, si es triage, admin u operador. None si no."""
    if not usuario or not getattr(usuario, 'is_authenticated', False) or not configurado():
        return None
    return VENTAS if any(usuario.tiene_rol(r) for r in ROLES_VENTAS) else None


def _variables(componente):
    """Los datos de cada {{n}} del cuerpo, en orden, o None si alguno no se sabe completar."""
    texto = componente.get('text') or ''
    numeros = sorted({int(n) for n in re.findall(r'\{\{(\d+)\}\}', texto)})
    if not numeros:
        return []
    if numeros != list(range(1, len(numeros) + 1)):
        return None
    ejemplos = ((componente.get('example') or {}).get('body_text') or [[]])[0]
    if not ejemplos:
        return ['nombre'] if numeros == [1] else None  # sin ejemplo, {{1}} es el nombre (como en el chat)
    datos = [_DATO.get(str(e).strip().strip('#').strip().lower()) for e in ejemplos[:len(numeros)]]
    return datos if len(datos) == len(numeros) and all(datos) else None


def _forma(p):
    """{nombre, idioma, categoria, texto, botones, variables} o None si no se puede mandar desde acá."""
    if p.get('status') != 'APPROVED':
        return None
    componentes = p.get('components') or []
    cabecera = next((c for c in componentes if c.get('type') == 'HEADER'), None)
    if cabecera and (cabecera.get('format') not in (None, 'TEXT') or '{{' in (cabecera.get('text') or '')):
        return None
    cuerpo = next((c for c in componentes if c.get('type') == 'BODY'), None)
    variables = _variables(cuerpo) if cuerpo else None
    if variables is None:
        return None
    botones = [b for c in componentes if c.get('type') == 'BUTTONS' for b in c.get('buttons') or []]
    if any('{{' in (b.get('url') or '') for b in botones):
        return None
    return {'nombre': p['name'], 'idioma': p.get('language') or 'es', 'categoria': p.get('category'),
            'texto': cuerpo.get('text') or '', 'botones': [b.get('text') for b in botones if b.get('text')],
            'variables': variables}


def valores(appt):
    """Los datos de la llamada con los que se completan las plantillas (día y hora en la zona del lead)."""
    from app.automatizaciones import agenda_auto
    v = agenda_auto.variables(appt, None, None)
    return {'nombre': v['nombre'], 'dia': v['fecha_llamada'], 'hora': v['hora_llamada'],
            'closer': v['closer'], 'link': v['link_llamada']}


def completar(forma, datos):
    return re.sub(r'\{\{(\d+)\}\}', lambda m: datos.get(forma['variables'][int(m.group(1)) - 1]) or '', forma['texto'])


def _aprobadas(linea):
    try:
        return list(filter(None, map(_forma, cliente_de(linea=linea.clave).plantillas())))
    except ErrorDeEnvio as error:
        raise EscrituraInvalida(f'Meta no respondió: {error}')


def plantillas(linea, appt):
    """Las que sirven para hablar de esa llamada, cada una ya completa: las que llevan su día y las de seguir la charla
    (ADR-W685). Si ya se le escribió por esta llamada, primero las de la charla; si no, las de confirmar. `faltan`, los
    datos vacíos."""
    datos = valores(appt)
    contacto = conversacion(linea, appt)
    ya_escrito = contacto is not None and (contacto.variables or {}).get('agenda_id') == appt.id
    salida = []
    for forma in _aprobadas(linea):
        if not (forma['nombre'].startswith(CHARLA) or 'dia' in forma['variables']):
            continue
        faltan = sorted({k for k in forma['variables'] if not datos.get(k)})
        salida.append({**forma, 'vista': completar(forma, datos), 'faltan': faltan})
    salida.sort(key=lambda p: (p['nombre'].startswith(CHARLA) != ya_escrito, p['nombre'] != SUGERIDA, p['nombre']))
    hasta = ventana_hasta(linea, appt, datetime.utcnow())
    return {'linea': linea.to_dict(), 'valores': datos, 'plantillas': salida,
            'sugerida': SUGERIDA if any(p['nombre'] == SUGERIDA for p in salida) else None,
            'ventana_hasta': hasta.isoformat() + 'Z' if hasta else None}


def _contacto_de(linea, telefono):
    """La conversación de ese número con la línea, si ya existe (no crea una)."""
    from app.automatizaciones.modelos import IgContacto

    if not telefono:
        return None
    return IgContacto.query.filter(IgContacto.igsid.in_([igsid_wa(v, linea.clave) for v in variantes(telefono)])).first()


def conversacion(linea, appt):
    """La conversación de la llamada con esa línea (la de su teléfono), si ya existe. La usa Inbox › Confirmaciones."""
    return _contacto_de(linea, _telefono(appt))


def ventana_hasta(linea, appt, ahora):
    """Hasta cuándo se le puede escribir sin plantilla (24 h desde su último mensaje a esa línea), o None si está cerrada."""
    contacto = _contacto_de(linea, _telefono(appt))
    if contacto is None or not contacto.ultimo_entrante_en or contacto.ultimo_entrante_en < ahora - VENTANA:
        return None
    return contacto.ultimo_entrante_en + VENTANA


def _telefono(appt):
    from app.automatizaciones import agenda_auto
    return normalizar(agenda_auto._telefono(appt) or '')


def mandar(linea, appt, nombre, idioma, autor_id, ahora, automatico=False, duenio_id=None):
    """Manda la plantilla desde la línea y la deja en el chat de esa conversación. Devuelve el `IgContacto`.
    `automatico`: la mandó el reloj (firma el bot) y la conversación queda de `duenio_id` o, sin él, de quien atiende la llamada."""
    telefono = _telefono(appt)
    if not telefono:
        raise EscrituraInvalida('El lead no tiene un teléfono válido')
    forma = next((p for p in _aprobadas(linea) if p['nombre'] == nombre and p['idioma'] == idioma), None)
    if forma is None:
        raise EscrituraInvalida('Esa plantilla no está aprobada en este número')
    datos = valores(appt)
    faltan = [k for k in forma['variables'] if not datos.get(k)]
    if faltan:
        raise EscrituraInvalida(f"Falta completar: {', '.join(faltan)}")
    try:
        mid = cliente_de(linea=linea.clave).plantilla(telefono, nombre, idioma, [datos[k] for k in forma['variables']])
    except ErrorDeEnvio as error:
        raise EscrituraInvalida(f'WhatsApp no la aceptó: {error}')
    contacto = audiencia.contacto_wa(telefono, (appt.client.full_name if appt.client else None) or datos['nombre'],
                                     ahora, linea.clave)
    if contacto.setter_id is None:
        contacto.setter_id, contacto.asignado_en = linea.usuario_id or autor_id or ((duenio_id or appt.closer_id) if automatico else None), ahora
    contacto.variables = {**(contacto.variables or {}), 'agenda_id': appt.id}
    texto = completar(forma, datos)
    db.session.add(IgMensaje(contacto_id=contacto.id, mid=mid, direccion=IgMensaje.SALIENTE,
                             origen=IgMensaje.MOTOR if automatico else IgMensaje.OTRO,
                             nodo_id='agenda:confirma' if automatico else None, texto=texto, enviado_en=ahora, autor_id=autor_id,
                             contenido={'plantilla': {'nombre': nombre, 'idioma': idioma, 'botones': forma['botones']}, 'agenda_id': appt.id}))
    db.session.commit()
    return contacto


def mandar_texto(linea, appt, texto, autor_id, ahora):
    """Texto libre desde la línea, solo con la ventana de 24 h abierta. Devuelve el `IgContacto`."""
    texto = (texto or '').strip()
    if not texto:
        raise EscrituraInvalida('Escribí el mensaje')
    if len(texto) > LARGO_TEXTO:
        raise EscrituraInvalida(f'El mensaje pasa de {LARGO_TEXTO} letras')
    telefono = _telefono(appt)
    if not telefono:
        raise EscrituraInvalida('El lead no tiene un teléfono válido')
    if ventana_hasta(linea, appt, ahora) is None:
        raise EscrituraInvalida('Pasaron más de 24 h desde su último mensaje: hace falta una plantilla')
    try:
        mid = cliente_de(linea=linea.clave).texto(telefono, texto)
    except ErrorDeEnvio as error:
        raise EscrituraInvalida(f'WhatsApp no lo aceptó: {error}')
    contacto = _contacto_de(linea, telefono)
    contacto.variables = {**(contacto.variables or {}), 'agenda_id': appt.id}
    db.session.add(IgMensaje(contacto_id=contacto.id, mid=mid, direccion=IgMensaje.SALIENTE, origen=IgMensaje.OTRO,
                             texto=texto, enviado_en=ahora, autor_id=autor_id, contenido={'agenda_id': appt.id}))
    db.session.commit()
    return contacto
