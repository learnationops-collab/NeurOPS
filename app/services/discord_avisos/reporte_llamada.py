"""Cada reporte de llamada del closer, a #📋-reportes de adquisitions (Mario, 07/12/2026).

Sale al reportar en la ficha o en el mazo (los dos pasan por `resultado.avisar_resultado`). La venta no pasa por
acá (va a #wins) ni la llamada de triage. La tarjeta es la de Agendas 2.0 con el armado de la reagenda
(templates/reports/agenda_v2.html, tipo «reporte»): qué pasó de título y el lead abajo; lo que sigue (el
seguimiento con su hora y si avisa por WhatsApp, o la fecha nueva); fuente, closer, examen e inversión; si hubo
decisor y oferta; y los textos enteros que escribió el closer (objeción, ángulo). El mensaje no etiqueta a nadie.
"""
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from flask import current_app

from app.services.discord_avisos.resultado import ZONA_EQUIPO, _texto, armar

DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
# closer_result que `resultado.ESTADOS` no traduce.
TITULOS = {'2da call': '2ª llamada agendada', 'Pendiente': 'Seguimiento', 'Follow Up': 'Seguimiento'}
COLOR = {'verde': 0x2FBF8F, 'azul': 0x4E8BD8, 'amarillo': 0xD9A441, 'rojo': 0xE85C4A, 'gris': 0x7F8CA8}


def _zona(closer):
    try:
        return ZoneInfo(getattr(closer, 'timezone', None) or ZONA_EQUIPO)
    except Exception:  # noqa: BLE001
        return ZoneInfo(ZONA_EQUIPO)


def _dia(d, hoy):
    if d == hoy:
        return 'Hoy'
    if d == hoy + timedelta(days=1):
        return 'Mañana'
    return f"{DIAS[d.weekday()]} {d.strftime('%d/%m')}"


def _seguimiento(datos, closer):
    """{rotulo, dia, hora, sub} del seguimiento que dejó el reporte, o None."""
    r = datos.get('respuestas') if isinstance(datos.get('respuestas'), dict) else {}
    deck = datos.get('deck') if isinstance(datos.get('deck'), dict) else {}
    fecha = deck.get('fecha_seguimiento') or r.get('fecha_seguimiento')
    if not fecha:
        return None
    try:
        d = date.fromisoformat(str(fecha)[:10])
    except ValueError:
        return None
    hora = deck.get('followup_reminder_time') or r.get('followup_reminder_time') or ''
    avisa = bool(deck.get('followup_reminder_enabled') if 'followup_reminder_enabled' in deck
                 else r.get('followup_reminder_enabled'))
    hoy = datetime.now(timezone.utc).astimezone(_zona(closer)).date()
    return {'rotulo': 'Seguimiento', 'dia': _dia(d, hoy), 'hora': hora or 'Sin hora',
            'sub': 'Te avisa por WhatsApp' if avisa and hora else 'Sin aviso'}


def _fecha_nueva(datos, estado, lead):
    """La fecha nueva de una reagenda o una 2ª llamada, como el seguimiento; None si no hay."""
    from app.agendas_v2.avisos_discord import _antes_det

    inicio = (datos.get('reagenda') or {}).get('start_time') if isinstance(datos.get('reagenda'), dict) else None
    det = _antes_det(inicio, lead) if inicio else None
    if not det:
        return None
    segunda = (datos.get('reagenda') or {}).get('modo') == 'segunda_llamada'
    return {'rotulo': '2ª llamada' if segunda else 'Nueva fecha', 'dia': det['dia'], 'hora': det['hora'], 'sub': ''}


def _marcas(appt):
    marcas = []
    if appt.with_decision_maker is False:
        marcas.append({'texto': 'Sin tomador de decisión', 'tono': 'rojo'})
    elif appt.with_decision_maker is True:
        marcas.append({'texto': 'Con el que decide', 'tono': 'verde'})
    if appt.offer_presented is True:
        marcas.append({'texto': 'Oferta presentada', 'tono': 'verde'})
    elif appt.offer_presented is False:
        marcas.append({'texto': 'Sin oferta', 'tono': 'suave'})
    return marcas


def _filas(datos, estado, con_seguimiento):
    from app.services.decisor_contradice import TIPOS

    filas = []
    motivo = _texto(datos, 'objecion', 'motivo_sin_oferta', 'motivo_estado', 'motivo')
    if motivo:
        filas.append({'titulo': 'Objeción' if estado == 'No cerró' else 'Motivo', 'texto': motivo,
                      'icono': 'x', 'tono': 'rojo'})
    contra = datos.get('decisor_contradice') if isinstance(datos.get('decisor_contradice'), dict) else None
    if contra:
        texto = f"En el formulario decía que decide solo · {TIPOS.get(contra.get('tipo'), 'Otro')}"
        if contra.get('comentario'):
            texto += f": {contra['comentario']}"
        filas.append({'titulo': 'Decisor', 'texto': texto, 'icono': 'personas', 'tono': 'rojo'})
    r = datos.get('respuestas') if isinstance(datos.get('respuestas'), dict) else {}
    nota = str(r.get('notes') or '').strip()
    if nota and nota != motivo:
        filas.append({'titulo': 'Ángulo del seguimiento' if con_seguimiento else 'Nota del closer', 'texto': nota,
                      'icono': 'nota', 'tono': 'rosa'})
    return filas


SEGUNDAS = {'2th call', '2da call', 'segunda llamada', 'segunda agenda'}


def _setter_de(appt):
    """El setter de la agenda o, si no tiene (una 2ª llamada nueva), el de la agenda anterior del mismo lead."""
    from app import db
    from app.models import Appointment, User

    setter_id = appt.setter_id
    if not setter_id and appt.client_id:
        previa = (Appointment.query.filter(Appointment.client_id == appt.client_id, Appointment.id != appt.id,
                                           Appointment.setter_id.isnot(None))
                  .order_by(Appointment.start_time.desc()).first())
        setter_id = previa.setter_id if previa else None
    return db.session.get(User, setter_id) if setter_id else None


def _numero(appt):
    """«1ª llamada» o «2ª llamada»: la 2ª lleva la marca en la agenda, o hubo una anterior que terminó en «2da call»."""
    from app.models import Appointment

    if (appt.agenda_payload or {}).get('llamada') == 'segunda' or (appt.result or '').strip().lower() in SEGUNDAS:
        return '2ª llamada'
    if appt.client_id and Appointment.query.filter(Appointment.client_id == appt.client_id, Appointment.id != appt.id,
                                                   Appointment.start_time < appt.start_time,
                                                   Appointment.closer_result == '2da call').first():
        return '2ª llamada'
    return '1ª llamada'


def _segmento(appt, d):
    """El segmento de la tarjeta (el del payload) o, si la agenda no lo trae, el de la agenda (`appt.segmento`)."""
    from app.agendas_v2.avisos_discord import RGB_SEGMENTO

    if d.get('segmento'):
        return d['segmento']
    letra = (appt.segmento or '').strip().upper()
    return {'letra': letra, 'rgb': RGB_SEGMENTO[letra], 'puntos': None, 'anillo': 100} if letra in RGB_SEGMENTO else None


def datos_del_reporte(appt, datos, usuario):
    """Lo de la tarjeta, con la base de la de Agendas 2.0 (fuente, closer, examen, inversión, segmento)."""
    from app import db
    from app.agendas_v2.avisos_discord import _fuente, _id_discord, datos_de_agenda
    from app.models import User

    aviso = armar(appt, datos, usuario)
    if aviso.estado == '2da call':
        aviso.tono = 'azul'
    d = datos_de_agenda(appt)
    closer = db.session.get(User, appt.closer_id) if appt.closer_id else None
    lead = (appt.agenda_payload or {}).get('lead') or {}
    nombre = (lead.get('nombre') or (appt.client.full_name if appt.client else '') or aviso.nombre or 'Lead')
    prox = _seguimiento(datos, closer) or _fecha_nueva(datos, aviso.estado, lead)
    setter = _setter_de(appt)
    segmento = _segmento(appt, d)
    horario = d.get('horario') or {}
    return {
        **d,
        # Más datos (Mario, 07/12/2026): qué llamada fue y cuándo, el tipo de lead, y se etiqueta al closer y al setter.
        'numero': _numero(appt),
        'cuando': f"{horario.get('dia', '')} {horario.get('hora', '')}".strip(),
        'segmento': segmento,
        'fuente': _fuente(appt.agenda_payload or {}, setter),
        'setter_discord': _id_discord(setter),
        'menciones': [i for i in (d.get('closer_discord'), _id_discord(setter)) if i],
        'tipo': 'reporte',
        'titulo': TITULOS.get(aviso.estado, aviso.estado),
        'emoji': '📋',
        'color': COLOR.get(aviso.tono, COLOR['gris']),
        'evento': 'Reporte de llamada',
        'lead': {**d['lead'], 'nombre': nombre},
        'prox': prox,
        'reporto': usuario.username if usuario and closer and usuario.id != closer.id else None,
        'llamada': {'marcas': _marcas(appt), 'filas': _filas(datos, aviso.estado, bool(prox and prox['rotulo'] == 'Seguimiento'))},
        'pie': f'Reporte · agenda #{appt.id}',
    }


def avisar(appt, datos, usuario):
    """Manda el reporte a #📋-reportes. Nunca lanza."""
    try:
        from app.agendas_v2.avisos_discord import embed_de_texto
        from app.services.discord_avisos import envio
        from app.services.report_image_service import ReportImageService

        d = datos_del_reporte(appt, datos or {}, usuario)
        partes = [f"📋 **Reporte de llamada · {d['titulo']}**", d['lead']['nombre'], d['numero']]
        if d['segmento']:
            partes.append(f"Segmento {d['segmento']['letra']}")
        if d['prox']:
            partes.append(f"{d['prox']['rotulo']}: {d['prox']['dia']} {d['prox']['hora']}")
        ids = list(dict.fromkeys(d['menciones']))
        texto = ' '.join(f'<@{i}>' for i in ids) + (' ' if ids else '') + ' · '.join(partes)
        cuerpo = {'content': texto, 'allowed_mentions': {'users': ids}}
        return envio.despachar('reportes', cuerpo, lambda: ReportImageService.generate_agenda_v2_card(d),
                               embed=embed_de_texto(d), color=d['color'], archivo='reporte.png', etiqueta='REPORTE')
    except Exception as e:  # noqa: BLE001
        current_app.logger.error(f'[REPORTE] No se pudo avisar el reporte de la agenda #{getattr(appt, "id", None)}: {e}')
        return False
