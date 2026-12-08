"""El seguimiento que reporta el closer (la cadencia de la ficha: «¿Qué pasó con este contacto?») no es un reporte
de llamada (Mario, 07/12/2026): la tarjeta dice «Seguimiento hecho», cómo fue el contacto, qué le dijo, cuándo es
el próximo y si lo hizo a tiempo, contra la hora del seguimiento que tenía programado (no contra la llamada).
Lo usa reporte_llamada.datos_del_reporte.
"""
import json
from datetime import date, datetime, time, timedelta, timezone

CONTACTOS = {
    'no_resp': ('No respondió', 'amarillo'),
    'contesto': ('Contestó', 'azul'),
    'agendo': ('Contestó y agendó', 'verde'),
    'cerro': ('Cerró la venta', 'verde'),
    'pago': ('Pagó', 'verde'),
    'no_paga': ('No va a pagar', 'rojo'),
}
PREFIJO_LOG = 'Respuestas del reporte de llamada:'
PLAZO_MIN = 60


def _dic(v):
    return v if isinstance(v, dict) else {}


def contacto_de(datos):
    """El resultado del contacto si lo reportado es un seguimiento; None si es la llamada."""
    if datos.get('resultado'):
        return None
    return (datos.get('contacto_result') or _dic(datos.get('respuestas')).get('contacto_result')
            or _dic(datos.get('deck')).get('contact_result'))


def _programado(appt, antes_de):
    """(fecha, hora 'HH:MM' o None) del seguimiento que estaba programado: el que dejó el reporte anterior."""
    from app.models import LeadEventLog

    logs = (LeadEventLog.query.filter(LeadEventLog.appointment_id == appt.id,
                                      LeadEventLog.description.like(PREFIJO_LOG + '%'),
                                      LeadEventLog.created_at < antes_de - timedelta(seconds=5))
            .order_by(LeadEventLog.created_at.desc()).limit(1).all())
    if not logs:
        return None
    try:
        r = json.loads(logs[0].description.split(':', 1)[1].strip())
        return date.fromisoformat(str(r.get('fecha_seguimiento'))[:10]), (r.get('followup_reminder_time') or None)
    except (ValueError, TypeError):
        return None


def puntualidad(appt, zona, reportado_en):
    """A tiempo si se hizo hasta una hora después de la hora programada (o en el día, si no tenía hora); si no,
    cuánto se pasó. None si no había un seguimiento programado."""
    from app.services.discord_avisos.reporte_llamada import _demora

    prog = _programado(appt, reportado_en)
    if not prog:
        return None
    dia, hora = prog
    local = reportado_en.replace(tzinfo=timezone.utc).astimezone(zona)
    cuando = ('' if dia == local.date() else dia.strftime('%d/%m')) + (f' {hora}' if hora else '')
    sub = f'Tocaba {cuando.strip()}' if cuando.strip() else 'Tocaba hoy'
    if hora:
        try:
            limite = datetime.combine(dia, time.fromisoformat(hora), zona) + timedelta(minutes=PLAZO_MIN)
        except ValueError:
            limite = datetime.combine(dia + timedelta(days=1), time(0), zona)
    else:
        limite = datetime.combine(dia + timedelta(days=1), time(0), zona)
    tarde = (local - limite).total_seconds() / 60
    if tarde <= 0:
        return {'texto': 'A tiempo', 'sub': sub, 'tono': 'verde'}
    return {'texto': f'{_demora(tarde)} tarde', 'sub': sub, 'tono': 'amarillo' if tarde < 180 else 'rojo'}


def datos(appt, datos_rep, contacto, base, closer, zona, reportado_en):
    """Lo que cambia de la tarjeta del reporte cuando es un seguimiento."""
    from app.services.discord_avisos.reporte_llamada import COLOR, _seguimiento

    r = _dic(datos_rep.get('respuestas'))
    deck = _dic(datos_rep.get('deck'))
    texto, tono = CONTACTOS.get(contacto, ('Contacto hecho', 'gris'))
    modos = r.get('modalidad') or []
    modo = ' y '.join(m.lower() for m in modos) if isinstance(modos, list) else str(modos)
    intento = deck.get('seguimiento_intento')
    hecho = (int(intento) - 1) if r.get('sig_action') == 'next' and str(intento or '').isdigit() else None

    prox = _seguimiento(datos_rep, closer)
    if prox:
        prox['rotulo'] = 'Próximo seguimiento'
    filas = []
    nota = str(r.get('notes') or '').strip()
    if nota:
        filas.append({'titulo': 'Qué le dijo y qué respondió', 'texto': nota, 'icono': 'nota', 'tono': 'rosa'})
    if r.get('sig_action') == 'close':
        tono = 'rojo'
        filas.append({'titulo': 'Seguimiento cerrado', 'texto': r.get('cierre_motivo') or 'Lead perdido',
                      'icono': 'x', 'tono': 'rojo'})
    return {
        # Arriba «Seguimiento hecho»; de título, cómo fue el contacto (entra en una línea al lado de las píldoras).
        'titulo': texto,
        'evento': 'Seguimiento hecho',
        'es_seguimiento': True,
        'emoji': '🔁',
        'color': COLOR.get(tono, COLOR['gris']),
        'numero': f'Contacto {hecho} de 3' if hecho else 'Contacto',
        'numero_icono': 'telefono',
        'cuando': f'Por {modo}' if modo else texto,
        'prox': prox,
        'puntual': puntualidad(appt, zona, reportado_en),
        'llamada': {'marcas': [], 'filas': filas},
        'pie': f'Seguimiento · agenda #{appt.id}',
    }
