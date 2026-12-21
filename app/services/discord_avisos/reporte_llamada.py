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

from app.services.discord_avisos import reporte_seguimiento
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


def _origen(appt):
    """«Pasó por triage · quién» o «Directa a closing» (Marlon, 19/12/2026, ADR-W616); None si no se puede saber."""
    from app.services.triage_pases import _pase_de, quien_triage

    try:
        pases = _pase_de([appt])
        if not pases.get(appt.id):
            return {'texto': 'Directa a closing', 'tono': 'suave'}
        quien = quien_triage(pases).get(appt.id)
        return {'texto': f'Pasó por triage · {quien}' if quien else 'Pasó por triage', 'tono': 'azul'}
    except Exception as e:  # noqa: BLE001
        current_app.logger.error(f'[REPORTE] Sin origen de la agenda #{appt.id}: {e}')
        return None


def _marcas(appt):
    marcas = [m for m in (_origen(appt),) if m]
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
    from app.services.objeciones_service import TIPOS as TIPOS_OBJECION

    filas = []
    motivo = _texto(datos, 'objecion', 'motivo_sin_oferta', 'motivo_estado', 'motivo')
    if motivo:
        tipo = TIPOS_OBJECION.get(datos.get('objecion_tipo')) if datos.get('objecion') else None
        titulo = 'Objeción' if estado == 'No cerró' else 'Motivo'
        filas.append({'titulo': f'Objeción {tipo}' if tipo else titulo, 'texto': motivo,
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


def _numero(appt, estado=None):
    """«1ª llamada» o «2ª llamada»: la 2ª lleva la marca en la agenda, o hubo una anterior que terminó en «2da call».
    Si este reporte es el que agenda la 2ª (`estado` «2da call»), la llamada reportada es la de antes: la marca y el
    resultado los acaba de poner él (ADR-W546)."""
    from app.models import Appointment

    recien = (estado or '').strip().lower() in SEGUNDAS
    if not recien and ((appt.agenda_payload or {}).get('llamada') == 'segunda' or (appt.result or '').strip().lower() in SEGUNDAS):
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


def links_de_llamada(appt):
    """{grabacion, transcripcion}: los links fijos de Work a la grabación de la llamada (ADR-W619), solo si la organiza
    team@ (solo esas se graban). Resuelven al abrirlos: la nota de Gemini llega después de la tarjeta."""
    import os

    if not appt or not (appt.agenda_payload or {}).get('organizador'):
        return None
    base = os.environ.get('WORK_PUBLIC_URL', 'https://work.thelearnation.com').rstrip('/')
    return {'grabacion': f'{base}/llamada/{appt.id}/grabacion', 'transcripcion': f'{base}/llamada/{appt.id}/transcripcion'}


PLAZO_MIN = 60  # una hora desde que termina la llamada para reportarla a tiempo


def _demora(minutos):
    h, m = divmod(int(minutos), 60)
    return f'{h} h {m:02d} min' if h else f'{m} min'


def _puntualidad(appt, closer, reportado_en=None):
    """{texto, sub, tono}: a tiempo si se reportó dentro de la hora después del fin de la llamada (Mario, 07/12/2026);
    si no, cuánto se pasó de esa hora. None sin horario."""
    if not appt.start_time:
        return None
    reportado_en = reportado_en or datetime.utcnow()
    fin = appt.start_time + timedelta(minutes=int((appt.agenda_payload or {}).get('duracion_min') or 60))
    tarde = (reportado_en - (fin + timedelta(minutes=PLAZO_MIN))).total_seconds() / 60
    hora = reportado_en.replace(tzinfo=timezone.utc).astimezone(_zona(closer)).strftime('%H:%M')
    if tarde <= 0:
        return {'texto': 'A tiempo', 'sub': f'Reportó a las {hora}', 'tono': 'verde'}
    return {'texto': f'{_demora(tarde)} tarde', 'sub': f'Reportó a las {hora}',
            'tono': 'amarillo' if tarde < 180 else 'rojo'}


def datos_del_reporte(appt, datos, usuario, reportado_en=None):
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
    # Un seguimiento hecho no es un reporte de llamada (Mario, 07/12/2026): cambia título, datos y puntualidad.
    contacto = reporte_seguimiento.contacto_de(datos)
    datos_tarjeta = {
        **d,
        # Más datos (Mario, 07/12/2026): qué llamada fue y cuándo, el tipo de lead, y se etiqueta al closer y al setter.
        'numero': _numero(appt, aviso.estado),
        'puntual': _puntualidad(appt, closer, reportado_en),
        'cuando': f"{horario.get('dia', '')} {horario.get('hora', '')}".strip(),
        'segmento': segmento,
        'fuente': _fuente(appt.agenda_payload or {}, setter),
        'setter_discord': _id_discord(setter),
        # Sólo se etiqueta a quien reporta (Mario, 10/12/2026): ni closer ni setter ni dirección (ADR-W514).
        'menciones': [i for i in (_id_discord(usuario),) if i],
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
        'links_llamada': links_de_llamada(appt),
        # En Ágora se etiqueta por cuenta, tenga o no Discord (ADR-W513); sólo a quien reporta (ADR-W514).
        'correos': [usuario.email] if usuario is not None and getattr(usuario, 'email', None) else [],
        'tono': aviso.tono,
    }
    if contacto:
        datos_tarjeta.update(reporte_seguimiento.datos(appt, datos, contacto, d, closer, _zona(closer),
                                                       reportado_en or datetime.utcnow()))
    return datos_tarjeta


def encabezado(ids, d=None):
    """El texto del mensaje (Mario, 07/12/2026): «📋 Reporte de llamada · @quien reporta» (o «🔁 Seguimiento hecho»);
    todo lo demás va en la tarjeta."""
    titulo = '🔁 Seguimiento hecho' if d and d.get('es_seguimiento') else '📋 Reporte de llamada'
    return titulo + (' · ' + ' '.join(f'<@{i}>' for i in ids) if ids else '')


def _examen_e_inversion(d):
    tiles = d.get('tiles') or []
    de = lambda icono: next((t.get('titulo') for t in tiles if t.get('icono') == icono and t.get('titulo')), None)  # noqa: E731
    return de('meta'), de('billetera')


def para_academia(d):
    """La tarjeta del reporte para Ágora (Academia `x-chat.reporte-card`, ADR-W513): lo mismo que la imagen de Discord,
    con el resultado, la puntualidad, lo que sigue, los datos del lead y lo que escribió el closer."""
    examen, inversion = _examen_e_inversion(d)
    seg = d.get('segmento')
    llamada = d.get('llamada') or {}
    reporte = {
        'tipo': 'seguimiento' if d.get('es_seguimiento') else 'llamada',
        'evento': d.get('evento') or 'Reporte de llamada',
        'titulo': d.get('titulo') or '',
        'tono': d.get('tono') or 'gris',
        'lead': (d.get('lead') or {}).get('nombre') or '',
        'telefono': (d.get('lead') or {}).get('telefono') or '',
        'puntual': d.get('puntual'),
        'segmento': {k: seg.get(k) for k in ('letra', 'rgb', 'puntos', 'anillo')} if seg else None,
        'prox': d.get('prox'),
        'numero': d.get('numero') or '',
        'cuando': d.get('cuando') or '',
        'fuente': d.get('fuente') or '',
        'closer': d.get('closer') if d.get('closer') not in (None, '-') else '',
        'examen': examen or '',
        'inversion': inversion or '',
        'marcas': llamada.get('marcas') or [],
        'filas': llamada.get('filas') or [],
        'reporto': d.get('reporto') or '',
        'llamada': d.get('links_llamada'),
    }
    return {'titulo': reporte['evento'], 'nombre': reporte['lead'], 'estado': reporte['titulo'],
            'pie': d.get('pie') or 'Work', 'reporte': reporte, 'menciones': d.get('correos') or []}


def avisar(appt, datos, usuario, reportado_en=None):
    """Manda el reporte a #📋-reportes. Nunca lanza."""
    try:
        from app.agendas_v2.avisos_discord import embed_de_texto
        from app.services.discord_avisos import envio
        from app.services.report_image_service import ReportImageService

        d = datos_del_reporte(appt, datos or {}, usuario, reportado_en)
        ids = list(dict.fromkeys(d['menciones']))
        texto = encabezado(ids, d)
        cuerpo = {'content': texto, 'allowed_mentions': {'users': ids}}
        try:
            academia = para_academia(d)
        except Exception as e:  # noqa: BLE001  (sin la tarjeta propia, Ágora arma la del embed)
            current_app.logger.error(f'[REPORTE] Sin tarjeta para Ágora: {e}')
            academia = None
        return envio.despachar('reportes', cuerpo, lambda: ReportImageService.generate_agenda_v2_card(d),
                               embed=embed_de_texto(d), color=d['color'], archivo='reporte.png', etiqueta='REPORTE',
                               academia=academia)
    except Exception as e:  # noqa: BLE001
        current_app.logger.error(f'[REPORTE] No se pudo avisar el reporte de la agenda #{getattr(appt, "id", None)}: {e}')
        return False
