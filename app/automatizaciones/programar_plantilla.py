"""Una plantilla de WhatsApp para un día y una hora (ADR-W712): los recordatorios que Dari dejaba programados.

  · Sale aunque hayan pasado las 24 h desde el último mensaje del lead: para eso es una plantilla aprobada.
  · Desde Confirmar (`agenda`) lleva los datos de la llamada, y se completan al salir: si cambió la hora, va la nueva.
    La que habla del día de la llamada no sale si la llamada se canceló, se reagendó o ya empezó.
  · Vive en `aut_seguimientos` y la manda el mismo reloj (`seguimientos.mandar_vencidos`).
"""
from datetime import datetime, timedelta, timezone

from app import db
from app.automatizaciones.acciones import AccionInvalida
from app.automatizaciones.modelos import AutSeguimiento
from app.whatsapp import linea_escribir, plantilla_inbox
from app.whatsapp.cliente import es_whatsapp

DIAS_MAXIMOS = 30


def _momento(valor, ahora):
    try:
        momento = datetime.fromisoformat(str(valor).replace('Z', '+00:00'))
    except ValueError:
        raise AccionInvalida('Elegí el día y la hora')
    if momento.tzinfo:
        momento = momento.astimezone(timezone.utc).replace(tzinfo=None)
    if momento <= ahora:
        raise AccionInvalida('Esa hora ya pasó')
    if momento > ahora + timedelta(days=DIAS_MAXIMOS):
        raise AccionInvalida(f'Se programa hasta {DIAS_MAXIMOS} días adelante')
    return momento


def _agenda(agenda_id):
    from app.models.booking import Appointment
    return db.session.get(Appointment, agenda_id) if isinstance(agenda_id, int) else None


def programar(contacto, usuario, pedido, enviar_en, ahora, aunque_responda=False):
    if not es_whatsapp(contacto.igsid):
        raise AccionInvalida('Las plantillas son solo para WhatsApp')
    if not isinstance(pedido, dict):
        raise AccionInvalida('Elegí una plantilla')
    momento = _momento(enviar_en, ahora)
    clave = ((pedido.get('nombre') or '').strip(), (pedido.get('idioma') or 'es').strip())
    guardada = {'nombre': clave[0], 'idioma': clave[1]}
    if pedido.get('agenda'):
        linea, appt = linea_escribir.linea_de(usuario), _agenda(pedido['agenda'])
        de_la_llamada = linea_escribir.conversacion(linea, appt) if linea and appt else None
        if de_la_llamada is None or de_la_llamada.id != contacto.id:
            raise AccionInvalida('Esa llamada no es de esta conversación')
        try:
            opciones = linea_escribir.plantillas(linea, appt)['plantillas']
        except linea_escribir.EscrituraInvalida as e:
            raise AccionInvalida(str(e))
        forma = next((p for p in opciones if (p['nombre'], p['idioma']) == clave), None)
        if forma and forma['faltan']:
            raise AccionInvalida(f"Falta completar: {', '.join(forma['faltan'])}")
        if forma:
            guardada.update(agenda_id=appt.id, fecha=bool({'dia', 'hora'} & set(forma['variables'])))
            if guardada['fecha'] and appt.start_time and momento >= appt.start_time:
                raise AccionInvalida('Esa plantilla habla del día de la llamada: tiene que salir antes de que empiece')
        vista = forma['vista'] if forma else None
    else:
        forma = next((p for p in plantilla_inbox.disponibles(contacto) if (p['nombre'], p['idioma']) == clave), None)
        vista = plantilla_inbox.completa(forma, contacto) if forma else None
    if forma is None:
        raise AccionInvalida('Esa plantilla no está aprobada')
    s = AutSeguimiento(contacto_id=contacto.id, autor_id=usuario.id, texto=vista, pausar=False, enviar_en=momento,
                       plantilla=guardada, aunque_responda=aunque_responda)
    db.session.add(s)
    db.session.flush()
    return s


def _ya_no_va(appt, ahora):
    from app.automatizaciones.agenda_auto import CERRADAS
    if (appt.result or '') in (*CERRADAS, 'Cancelada') or (appt.closer_result or '') in CERRADAS:
        return 'La llamada se canceló o se reagendó'
    return 'La llamada ya había empezado' if appt.start_time and appt.start_time <= ahora else None


def mandar(s, contacto, ahora):
    """Manda la plantilla. Devuelve None si salió o por qué ya no hacía falta."""
    p = s.plantilla
    if not p.get('agenda_id'):
        mensaje = plantilla_inbox.mandar(contacto, s.autor_id, p['nombre'], p['idioma'], ahora)
        s.texto, mensaje.seguimiento = mensaje.texto, True
        return None
    appt = _agenda(p['agenda_id'])
    if appt is None:
        return 'La llamada ya no existe'
    motivo = _ya_no_va(appt, ahora) if p.get('fecha') else None
    if motivo:
        return motivo
    try:
        linea_escribir.mandar(linea_escribir.VENTAS, appt, p['nombre'], p['idioma'], s.autor_id, ahora)
    except linea_escribir.EscrituraInvalida as e:
        raise AccionInvalida(str(e))
    if s.autor:
        from app.automatizaciones import confirma_mensaje
        confirma_mensaje.contactada(appt, s.autor)
    return None
