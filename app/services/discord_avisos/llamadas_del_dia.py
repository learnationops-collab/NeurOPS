"""Cada mañana, en #🔔-new-call, las llamadas del día (triage y aceleración) agrupadas por setter, con el
setter etiquetado, para que le escriba al lead por Instagram antes de la llamada (pedido de Elias, 10/11/2026).
Cada renglón termina con el link de la llamada, si la agenda lo tiene.

La hora va con el formato de Discord `<t:…:t>`: cada persona la ve en su propia zona. Corre una vez por
día desde el scheduler (`reminder_scheduler`, en el proceso líder). Cubre hasta las 06:00 UTC del día
siguiente: la medianoche de México, así entran las llamadas de la noche de todo el equipo.
La Momentum no entra: es con alumnos, no con leads de los setters.
"""
import calendar
import os
from datetime import datetime, timedelta

from flask import current_app

from app import db
from app.models import Appointment, User
from app.services.discord_avisos import envio

CANAL = 'new_call'
HORA_UTC = int(os.environ.get('LLAMADAS_DEL_DIA_HORA_UTC', '12'))  # 8:00 Bolivia, 6:00 México
HASTA_UTC = 6
LARGO_MAX = 1900  # Discord corta a los 2000 caracteres


def de_hoy(ahora):
    """Las agendas vigentes entre `ahora` y las 06:00 UTC del día siguiente, por hora."""
    from app.agendas_v2.manual import ORIGEN_MOMENTUM
    from app.agendas_v2.servicio import _vigente

    fin = (ahora + timedelta(days=1)).replace(hour=HASTA_UTC, minute=0, second=0, microsecond=0)
    q = (Appointment.query.filter(Appointment.start_time >= ahora, Appointment.start_time < fin)
         .order_by(Appointment.start_time))
    return [a for a in q if _vigente(a) and a.origin != ORIGEN_MOMENTUM]


def _linea(appt):
    from app.services.triage_service import es_de_triage

    lead = (appt.agenda_payload or {}).get('lead') or {}
    cliente = appt.client
    nombre = lead.get('nombre') or (cliente.full_name if cliente else '') or 'Lead'
    ig = (lead.get('instagram') or (cliente.instagram if cliente else '') or '').lstrip('@')
    tipo = 'Triage' if es_de_triage(appt) else 'Aceleración'
    closer = appt.closer.username if appt.closer else '-'
    unix = calendar.timegm(appt.start_time.timetuple())  # start_time es UTC sin zona
    # El link de la llamada va al final (reunión de Ventas del 03/12/2026), entre <> para que Discord no
    # arme una vista previa por renglón.
    meet = ((appt.agenda_payload or {}).get('meet') or '').strip()
    return f"• <t:{unix}:t> {tipo} · {nombre}{f' (@{ig})' if ig else ''} con {closer}{f' · <{meet}>' if meet else ''}"


def armar(agendas):
    """Los mensajes (de a menos de 2000 caracteres): un bloque por setter, con su mención."""
    if not agendas:
        return ['📞 **Llamadas de hoy**: no hay ninguna agendada.']
    grupos = {}
    for a in agendas:
        grupos.setdefault(a.setter_id, []).append(a)
    setters = {u.id: u for u in User.query.filter(User.id.in_([k for k in grupos if k])).all()}

    def titulo(setter_id):
        u = setters.get(setter_id)
        if not u:
            return '**Sin setter**'
        return f'<@{u.discord_id}>' if u.discord_id else f'**{u.username}**'

    orden = sorted(grupos, key=lambda k: (k is None, (setters[k].username if k in setters else '').lower()))
    lineas = [f'📞 **Llamadas de hoy** ({len(agendas)}). La hora sale en tu zona; escribile a cada lead antes de su llamada.']
    for k in orden:
        lineas += ['', f'{titulo(k)} · {len(grupos[k])}', *(_linea(a) for a in grupos[k])]

    mensajes, actual = [], ''
    for linea in lineas:
        if actual and len(actual) + len(linea) + 1 > LARGO_MAX:
            mensajes.append(actual)
            actual = ''
        actual = f'{actual}\n{linea}' if actual else linea
    return mensajes + ([actual] if actual else [])


def _fuente(appt):
    """La fuente de una agenda sin setter, corta («Workshop · grabación» → «Workshop»); '' si no se sabe."""
    from app.agendas_v2.avisos_discord import FUNNELS
    from app.services.ficha_vocabulario import etiqueta_de_fuente

    texto = etiqueta_de_fuente(appt.origin) or FUNNELS.get((appt.agenda_payload or {}).get('funnel_tipo')) or ''
    # Las históricas («workshop manychat») también son del Workshop.
    return 'Workshop' if 'workshop' in texto.lower() else texto.split(' · ')[0].strip()


def _origen(appt, setter):
    from app.agendas_v2.avisos_discord import _fuente as fuente_de_agenda

    return fuente_de_agenda(appt.agenda_payload or {}, setter) if setter else (
        _fuente_entera(appt) or fuente_de_agenda(appt.agenda_payload or {}, None))


def _fuente_entera(appt):
    from app.services.ficha_vocabulario import etiqueta_de_fuente

    return etiqueta_de_fuente(appt.origin) or ''


def para_academia(agendas):
    """El aviso entero para Ágora (x-chat.llamadas-card, Academia ADR-382): una fila por llamada, con la hora en UTC
    para que cada uno la vea en su zona, y los setters etiquetados por correo. Siempre un solo mensaje."""
    from app.services.triage_service import es_de_triage

    setters = {u.id: u for u in User.query.filter(User.id.in_({a.setter_id for a in agendas if a.setter_id})).all()}
    filas = []
    for a in agendas:
        lead = (a.agenda_payload or {}).get('lead') or {}
        cliente = a.client
        setter = setters.get(a.setter_id)
        filas.append({
            # La agenda, para que Ágora pida su estado en vivo (`/chat/estados-agendas`).
            'id': a.id,
            'inicio': a.start_time.strftime('%Y-%m-%dT%H:%M:%SZ'),
            'tipo': 'Triage' if es_de_triage(a) else 'Aceleración',
            'lead': lead.get('nombre') or (cliente.full_name if cliente else '') or 'Lead',
            'ig': (lead.get('instagram') or (cliente.instagram if cliente else '') or '').lstrip('@'),
            'closer': a.closer.username if a.closer else '',
            'setter': setter.username if setter else '',
            'setter_correo': (setter.email or '').lower() if setter else '',
            # Sin setter, de dónde vino («Workshop», «VSL»…): Ágora la agrupa así y no como «Sin setter» (Mario, 17/12/2026).
            'fuente': '' if setter else _fuente(a),
            # De dónde vino, entera («Setting · Elias», «Workshop · grabación»): se ve al abrir la fila en Ágora.
            'origen': _origen(a, setter),
            'meet': ((a.agenda_payload or {}).get('meet') or '').strip(),
        })
    return {'titulo': 'Llamadas de hoy', 'pie': 'Work', 'llamadas': {'filas': filas},
            'menciones': list(dict.fromkeys(f['setter_correo'] for f in filas if f['setter_correo']))}


def publicar(ahora=None):
    """Publica el resumen. Devuelve cuántas llamadas listó."""
    ahora = ahora or datetime.utcnow()
    agendas = de_hoy(ahora)
    try:
        academia = para_academia(agendas)
    except Exception as e:  # noqa: BLE001  (sin la tarjeta, Ágora recibe el texto)
        current_app.logger.error(f'[LLAMADAS DEL DIA] Sin tarjeta para Ágora: {e}')
        academia = None
    for i, texto in enumerate(armar(agendas)):
        # A Ágora va entero una sola vez; a Discord, partido en mensajes de menos de 2000 caracteres.
        envio.enviar(CANAL, {'content': texto, 'allowed_mentions': {'parse': ['users']}}, etiqueta='LLAMADAS DEL DIA',
                     academia=academia, al_chat=i == 0 or academia is None)
    db.session.rollback()  # solo lectura: no deja la sesión abierta
    return len(agendas)
