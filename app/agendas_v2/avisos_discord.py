"""Aviso de Agendas 2.0 al canal de ventas de Discord: cada agenda (nueva o reprogramada), cada lead que
no calificó y cada lead que dejó sus datos y no terminó de agendar (abandonos.py).

El texto lleva solo lo que se busca después en Discord (nombre y WhatsApp del lead) y etiqueta al setter
con su ID (`<@id>`: escribir «@nombre» no notifica a nadie). Todo lo demás va en una imagen
(app/templates/reports/agenda_v2.html). Si la imagen falla, sale un embed de texto.

Sale por el envío único (app/services/discord_avisos/envio.py): canales agendas, no_califica y abandonos.
Los datos se arman en la request y el envío va en un hilo: Chromium tarda segundos y el lead no los
espera. Si falta el canal o Discord falla, queda en el log: nunca frena la agenda.
"""

import re
from datetime import datetime
from zoneinfo import ZoneInfo

from flask import current_app

from app import db
from app.models import User
from app.agendas_v2.nucleo.util import slugify
from app.agendas_v2.operacion import BANDERAS, DIAS, ZONA_EQUIPO, zona_del_lead

TIPOS = {
    'nueva': {'titulo': 'Nueva agenda', 'emoji': '📅', 'color': 0x2ECC71},
    'reprogramada': {'titulo': 'Llamada reagendada', 'emoji': '🔁', 'color': 0x7D8BFF},
    'segunda': {'titulo': '2ª llamada agendada', 'emoji': '📞', 'color': 0x9B59B6},
    'pase': {'titulo': 'De Triage a Closing', 'emoji': '🤝', 'color': 0x3498DB},
    'no_califica': {'titulo': 'No calificó', 'emoji': '🚫', 'color': 0x95A5A6},
    'abandono': {'titulo': 'No terminó de agendar', 'emoji': '⏳', 'color': 0xE67E22},
}
# A quién le interesa cada aviso: el que no califica, al setter (lo sigue); la agenda nueva, a los dos;
# la reprogramada, solo al closer (el setter ya la cerró). En las agendas de closing, además, al triage que las
# confirma (ADR-W207; sin las Momentum ni la suya, ver `_triage_que_confirma`).
ETIQUETA = {'nueva': ('closer', 'setter', 'triage'), 'reprogramada': ('closer', 'triage'), 'segunda': ('closer', 'triage'),
            'pase': ('closer', 'triage'),
            'no_califica': ('setter',), 'abandono': ('triage',)}
FUNNELS = {'setting': 'Setting', 'workshop': 'Workshop', 'vsl': 'VSL', 'otro': '', 'manual': ''}
MOTIVOS = {
    'respuesta': 'Eligió una respuesta que descalifica',
    'segmentacion': 'La segmentación lo manda a «No califica»',
    'redirigido': 'Una regla lo manda a otra página',
}


def _corto(texto, n):
    texto = str(texto or '').strip()
    return texto if len(texto) <= n else texto[: n - 1] + '…'


def _estado(r):
    """El color de la respuesta en la imagen: descalifica o pocos puntos, mal; sin puntos, neutro."""
    p = r.get('puntos')
    if r.get('descalifica'):
        return 'mal'
    if p is None:
        return 'neutro'
    return 'bien' if p >= 7 else 'medio' if p >= 4 else 'mal'


def _filas(payload):
    """Cada respuesta con su nombre y su respuesta cortos (los del formulario o el texto recortado). Si
    la respuesta tiene versión corta, la larga va de detalle."""
    return [
        {
            'pregunta': r.get('pregunta_corta') or _corto(r.get('pregunta'), 60),
            'respuesta': r.get('respuesta_corta') or _corto(r.get('respuesta'), 140),
            'detalle': _corto(r.get('respuesta'), 140) if r.get('respuesta_corta') else '',
            'completa': _corto(r.get('respuesta'), 600),
            'puntos': r.get('puntos'),
            'descalifica': bool(r.get('descalifica')),
            'estado': _estado(r),
        }
        for r in payload.get('respuestas') or []
        if r.get('respuesta')
    ]


def _hora(dt, zona):
    local = dt.astimezone(zona)
    return local, f"{DIAS[local.weekday()]} {local.strftime('%d/%m %H:%M')}"


def _zona_de(closer):
    """La zona del closer (su perfil); la del equipo si no tiene una válida."""
    try:
        return ZoneInfo(getattr(closer, 'timezone', None) or ZONA_EQUIPO)
    except Exception:  # noqa: BLE001
        return ZoneInfo(ZONA_EQUIPO)


def _horario(inicio_utc, lead, closer=None):
    """La hora en la zona del lead y, si es otra, la del closer con su nombre («20:00 Jean Carlo»).
    Antes la segunda era siempre la de Bolivia, que ya no es la de nadie del equipo."""
    zona, pais = zona_del_lead(lead)
    dt = inicio_utc.replace(tzinfo=ZoneInfo('UTC'))
    local, texto = _hora(dt, zona)
    equipo = dt.astimezone(_zona_de(closer))
    return {
        'lead': texto,
        'dia': f"{DIAS[local.weekday()][:3].capitalize()} {local.strftime('%d/%m')}",
        'hora': local.strftime('%H:%M'),
        'pais': pais['n'],
        'bandera': BANDERAS.get(pais['c'], '🌍'),
        'equipo': (f"{equipo.strftime('%H:%M')} {closer.username if closer else 'Bolivia'}"
                   if local.utcoffset() != equipo.utcoffset() else None),
    }


def _antes(iso, lead):
    if not iso:
        return None
    try:
        dt = datetime.fromisoformat(str(iso).replace('Z', '+00:00'))
    except ValueError:
        return None
    return _hora(dt if dt.tzinfo else dt.replace(tzinfo=ZoneInfo('UTC')), zona_del_lead(lead)[0])[1]


def _fuente(payload, setter):
    """De dónde vino la agenda, para la tarjeta de una reagenda: «Workshop», «Setting · Ana» o el origen."""
    funnel = FUNNELS.get(payload.get('funnel_tipo'), str(payload.get('funnel_tipo') or '').capitalize())
    quien = setter.username if setter else None
    if funnel and quien:
        return f'{funnel} · {quien}'
    return funnel or quien or payload.get('origen') or payload.get('evento_nombre') or 'Agenda'


def _origen_para_chat(appt, payload, setter):
    """De dónde viene la agenda, para el chat de la Academia. Con setter, su nombre (la tarjeta pone el funnel
    arriba). Sin setter, «Fuente · <la Fuente de la ficha>» (Appointment.origin: «Workshop», «Workshop ·
    grabación», «Diagnóstico /free»), y el ?o= si dice algo más («Fuente · Workshop · instagram»): una agenda de
    Workshop por el link directo no traía ni setter ni origen y la tarjeta quedaba sin fuente (Mario, 12/12/2026)."""
    from app.services.ficha_vocabulario import etiqueta_de_fuente

    if setter:
        return setter.username
    tipo = payload.get('funnel_tipo')
    fuente = etiqueta_de_fuente(appt.origin) or FUNNELS.get(tipo) or ''
    # El código del taller (?o=w41) no le dice nada a quien lee la tarjeta.
    origen = '' if payload.get('taller_id') else str(payload.get('origen') or '').strip()
    # Sin repetir lo que la Fuente ya dice (la grabación y el replay ya son «Workshop · grabación»).
    if origen and tipo != 'setting' and appt.origin != 'workshop_landing' and slugify(origen) not in slugify(fuente):
        fuente = f'{fuente} · {origen}' if fuente else origen
    return f'Fuente · {fuente}' if fuente else None


def _antes_det(iso, lead):
    """El horario de antes partido en día y hora, para la tarjeta de una reagenda."""
    if not iso:
        return None
    try:
        dt = datetime.fromisoformat(str(iso).replace('Z', '+00:00'))
    except ValueError:
        return None
    local = (dt if dt.tzinfo else dt.replace(tzinfo=ZoneInfo('UTC'))).astimezone(zona_del_lead(lead)[0])
    return {'dia': f"{DIAS[local.weekday()][:3].capitalize()} {local.strftime('%d/%m')}", 'hora': local.strftime('%H:%M')}


def _segmento(payload):
    """«Segmento B» si la agenda guardó el segmento del lead (segmento_lead); None si no."""
    seg = (payload.get('segmento_lead') or {}).get('segmento')
    return f'Segmento {seg}' if seg else None


# El color de cada segmento en la tarjeta (diseño «Agenda Segmentos», 30/10/2026): A verde, B azul, C amarillo, D rojo.
RGB_SEGMENTO = {'A': '47,191,143', 'B': '78,139,216', 'C': '217,164,65', 'D': '232,92,74'}


def _segmento_visual(payload):
    """Lo que dibuja la tarjeta del segmento: la letra, su color, los puntos y cuánto del anillo se llena (la
    confianza de que el lead esté de verdad ahí). None si la agenda no trae segmento."""
    seg = payload.get('segmento_lead') or {}
    letra = seg.get('segmento')
    if letra not in RGB_SEGMENTO:
        return None
    puntos, confianza = seg.get('puntos'), seg.get('confianza')
    return {'letra': letra, 'rgb': RGB_SEGMENTO[letra], 'puntos': f'{puntos:g}' if isinstance(puntos, (int, float)) else None,
            'anillo': round(float(confianza) * 100) if isinstance(confianza, (int, float)) else 100}


# Las respuestas que más importan, en este orden (por su nombre corto en el formulario), y su ícono.
_CLAVES = (('examen', 'meta'), ('inversion', 'billetera'), ('etapa', 'pin'), ('trabaja', 'maletin'), ('decide', 'personas'))
MAX_TILES = 7


def _plano(texto):
    import unicodedata

    return ''.join(c for c in unicodedata.normalize('NFD', str(texto or '').lower()) if not unicodedata.combining(c))


def _orden_clave(f):
    pregunta = _plano(f['pregunta'])
    return next((i for i, (clave, _) in enumerate(_CLAVES) if clave in pregunta), len(_CLAVES))


def _tiles(payload):
    """Las respuestas del formulario como fichas (ícono, la respuesta corta y su detalle), las clave primero:
    examen, inversión, etapa, trabaja y decide. Las demás, si caben."""
    return _tiles_de(_filas(payload), MAX_TILES)


def _tiles_de(filas, tope):
    """Las fichas de `filas` en el orden de las clave; `tope` None: todas (el chat de la Academia)."""
    def icono(f):
        pregunta = _plano(f['pregunta'])
        return next((icono for clave, icono in _CLAVES if clave in pregunta), 'check')

    def ficha(f):
        # Respuesta corta (la del formulario) con su versión larga debajo; sin corta, una larga baja y arriba va la pregunta.
        if f['detalle']:
            return f['respuesta'], f['detalle']
        if len(f['respuesta']) > 40:
            return f['pregunta'], f['respuesta']
        return f['respuesta'], f['pregunta']

    filas = sorted(filas, key=_orden_clave)[:tope]
    return [{'icono': icono(f), 'titulo': ficha(f)[0], 'sub': ficha(f)[1], 'mal': f['descalifica']} for f in filas]


def _id_discord(usuario):
    """Su ID de Discord; '' si la persona existe pero no lo tiene cargado; None si no hay persona."""
    return None if usuario is None else (usuario.discord_id or '')


def _correo(usuario):
    """Su correo, para etiquetarlo en Ágora por su cuenta (tenga o no Discord); '' si no hay persona o correo."""
    return ((usuario.email or '') if usuario is not None else '').strip().lower()


def _base(tipo, payload, setter, evento_nombre):
    lead = payload.get('lead') or {}
    nota = payload.get('nota')
    return {
        'tipo': tipo,
        **TIPOS[tipo],
        'evento': evento_nombre or 'Llamada',
        'lead': {
            'nombre': lead.get('nombre') or 'Lead',
            'telefono': lead.get('telefono') or '',
            'email': lead.get('email') or '',
            'instagram': ('@' + lead['instagram']) if lead.get('instagram') else '',
        },
        'setter': (setter.username if setter else payload.get('origen')) or '-',
        'setter_discord': _id_discord(setter),
        'setter_correo': _correo(setter),
        'funnel': FUNNELS.get(payload.get('funnel_tipo'), str(payload.get('funnel_tipo') or '').capitalize()),
        'nota': None if nota is None else f'{nota:g}',
        'filas': _filas(payload),
        'segmento': _segmento_visual(payload),
        'tiles': _tiles(payload),
    }


def _pase_de_triage(payload):
    """(agenda del triage, quién la pasó, su nota) si esta agenda de closing sale de una llamada de triage;
    None si no. La llamada del triage es la anterior (`pase_triage`, o la «adicional» de la que nace)."""
    from app.models import Appointment
    from app.services.triage_service import es_de_triage

    pase = payload.get('pase_triage') or {}
    origen_id = pase.get('agenda_id') or (payload.get('sesion_adicional_de') or {}).get('agenda_id')
    origen = db.session.get(Appointment, origen_id) if origen_id else None
    if not es_de_triage(origen):
        return None
    quien = db.session.get(User, (payload.get('manual') or {}).get('por') or 0) or origen.closer
    return origen, pase.get('por') or quien.username, pase.get('nota') or ''


def _lineas_de_nota(nota):
    """La nota sin marcas de formato (`*`, `**`, `#`, `>`), una línea por renglón y sin los vacíos."""
    lineas = []
    for l in str(nota or '').replace('\r', '').split('\n'):
        t = re.sub(r'^[\s>#*•\-–]+', '', l).replace('**', '').strip()
        if t:
            lineas.append(t)
    return lineas


def _es_titulo(linea):
    """«DIRECCIÓN» o «Contexto del estudio:» solos: encabezados que no dicen nada si van sueltos."""
    letras = re.sub(r'[^A-Za-zÁÉÍÓÚÑÜáéíóúñü]', '', linea)
    return len(linea) <= 45 and (linea.endswith(':') or (len(letras) >= 3 and linea == linea.upper()))


def _resumen_de_nota(nota, n=130):
    """Las primeras líneas con contenido, en una sola frase corta (lo que cabe en chico bajo el título)."""
    utiles = [l for l in _lineas_de_nota(nota) if not _es_titulo(l)] or _lineas_de_nota(nota)
    return _corto(' · '.join(utiles[:3]), n)


def _datos_de_pase(appt, payload, origen, por, nota):
    """La agenda de closing que el triage le pasa al closer: lleva el segmento, las respuestas y la nota de la
    llamada de triage (la de closing nace sin formulario), y dice de dónde viene y quién la pasó."""
    previo = origen.agenda_payload or {}
    lead = payload.get('lead') or previo.get('lead') or {}
    closer = db.session.get(User, appt.closer_id)
    funnel = previo.get('funnel_tipo') or payload.get('funnel_tipo')
    d = {
        **_base('pase', {**previo, 'lead': lead}, None, payload.get('evento_nombre') or previo.get('evento_nombre')),
        'closer': closer.username if closer else '-',
        'closer_discord': _id_discord(closer),
        'closer_correo': _correo(closer),
        'prioridad': _segmento(previo) or '-',
        'horario': _horario(appt.start_time, lead, closer),
        'antes': None,
        'meet': payload.get('meet') or '',
        'triage_discord': _triage_que_confirma(appt),
        'triage_correo': _triage_que_confirma(appt, correos=True),
        'pie': f'Agendas 2.0 · agenda #{appt.id} · viene de la #{origen.id}',
        'setter': f'Triage · {por}',
        'funnel': FUNNELS.get(funnel, str(funnel or '').capitalize()),
        # Tarjeta (Mario, 07/12/2026): De Triage a Closing, el lead, cuándo es la de closing, closer, el
        # presupuesto que confirmó el triage (calificar es poder invertir +500 USD), fuente, examen y la nota
        # entera del triage. Sin teléfono ni las respuestas del formulario.
        'fuente': FUNNELS.get(funnel, str(funnel or '').capitalize()) or previo.get('origen') or 'Agenda',
        'presupuesto': 'Más de 500 USD',
        'triage': por,
        'llamada': {'marcas': [], 'filas': [{'titulo': f'Nota de {por} para el closer', 'texto': '\n'.join(_lineas_de_nota(nota)),
                                             'icono': 'nota', 'tono': 'rosa'}]} if nota else None,
    }
    # El segmento con el que pasa (C→A, D→B: `triage_service._segmento_al_pasar`), no el del formulario.
    d['segmento'] = _segmento_visual(payload) or d['segmento']
    return d


def datos_de_agenda(appt, segunda=False, llamada=None):
    """Todo lo del aviso de una agenda, ya resuelto (el hilo no toca la base). `segunda`: es la 2ª llamada
    aunque la agenda no lo diga (la que se mueve en la misma fila desde la ficha)."""
    payload = appt.agenda_payload or {}
    pase = None if segunda else _pase_de_triage(payload)
    if pase:
        return _datos_de_pase(appt, payload, *pase)
    lead = payload.get('lead') or {}
    closer = db.session.get(User, appt.closer_id)
    setter = db.session.get(User, appt.setter_id) if appt.setter_id else None
    reprogramada = bool(payload.get('reprogramada_desde'))
    tipo = ('segunda' if segunda or payload.get('llamada') == 'segunda'
            else 'reprogramada' if reprogramada else 'nueva')
    # Lo de antes: el horario viejo de una reagenda, o el de la 1ª llamada en una 2ª.
    desde = (llamada or {}).get('primera') if tipo == 'segunda' else None
    desde = desde or (payload.get('reprogramada_desde') if reprogramada else None)
    return {
        **_base(tipo, payload, setter, payload.get('evento_nombre')),
        'closer': closer.username if closer else '-',
        'closer_discord': _id_discord(closer),
        'closer_correo': _correo(closer),
        # El segmento A/B/C/D del lead; el nombre de la prioridad («Grupo 4») solo si el formulario no segmenta.
        'prioridad': _segmento(payload) or payload.get('prioridad_nombre') or '-',
        'horario': _horario(appt.start_time, lead, closer),
        'antes': _antes(desde, lead),
        'antes_det': _antes_det(desde, lead),
        'fuente': _fuente(payload, setter),
        'origen_chat': _origen_para_chat(appt, payload, setter),
        'meet': payload.get('meet') or '',
        'triage_discord': _triage_que_confirma(appt),
        'triage_correo': _triage_que_confirma(appt, correos=True),
        'pie': f'Agendas 2.0 · agenda #{appt.id}',
        # Lo central de la llamada que terminó en esta 2ª (`segunda_llamada_opciones.resumen_para_discord`).
        'llamada': llamada,
    }


def datos_de_no_califica(payload, setter, evento_nombre, motivo):
    return {
        **_base('no_califica', payload, setter, evento_nombre),
        'motivo': MOTIVOS.get(motivo, motivo),
        'horario': None,
        'prioridad': None,
        'pie': 'Agendas 2.0 · no agenda',
    }


def _ids_triage(correos=False):
    """Los IDs de Discord de las triage activas (lista vacía si no hay ninguna); con `correos`, sus correos."""
    from app.services import triage_service

    if correos:
        return [c for c in (_correo(t) for t in triage_service.triages()) if c]
    return [t.discord_id or '' for t in triage_service.triages()]


def _triage_que_confirma(appt, correos=False):
    """Los IDs de Discord del triage que confirma esta agenda (ADR-W200): todas las de los closers menos las
    Momentum (las confirma el closer, ADR-W202) y menos la propia, que ya la etiqueta como closer. Solo las que
    tienen ID: una sin cargar no hace saltar el @everyone."""
    from app.services import triage_service

    if 'momentum' in (appt.origin or '').lower():
        return []
    otras = [t for t in triage_service.triages() if t.id != appt.closer_id]
    if correos:
        return [_correo(t) for t in otras if _correo(t)]
    return [t.discord_id for t in otras if t.discord_id]


def _a_quien_abandono(payload, setter):
    """A quién le toca el lead que no terminó de agendar (Marlon, 19/12/2026, ADR-W621): a su setter, para que le escriba
    al toque y lo lleve a la agenda; si vino del workshop, o no tiene setter con cuenta, al triage (Dari)."""
    if payload.get('funnel_tipo') != 'workshop' and setter is not None and (_correo(setter) or _id_discord(setter)):
        return ('setter',)
    return ('triage',)


def datos_de_abandono(payload, setter, evento_nombre, hasta_donde):
    return {
        **_base('abandono', payload, setter, evento_nombre),
        'etiqueta': _a_quien_abandono(payload, setter),
        'triage_discord': _ids_triage(),
        'triage_correo': _ids_triage(correos=True),
        'motivo': hasta_donde,
        'horario': None,
        'prioridad': _segmento(payload),
        'pie': 'Agendas 2.0 · no terminó',
    }


def mensaje(d):
    """El texto del mensaje: etiqueta a los que les toca (ETIQUETA), el nombre y el WhatsApp. Si a alguno
    le falta el ID de Discord, o no hay a quién etiquetar, va @everyone para que nadie se lo pierda. El
    abandono es del triage (todas las que haya): etiqueta a las que tienen ID, y solo si ninguna lo tiene
    va @everyone; sin triage activas no etiqueta a nadie."""
    partes = [f"{d['emoji']} **{d['titulo']}**", d['lead']['nombre'], d['lead']['telefono']]
    # La 2ª llamada (Mario, 04/12/2026) y la reagenda (07/12/2026): el texto solo etiqueta; todo va en la tarjeta.
    texto = '' if d['tipo'] in ('segunda', 'reprogramada', 'pase') else ' · '.join(p for p in partes if p)
    presentes = []
    for q in d.get('etiqueta') or ETIQUETA[d['tipo']]:
        valor = d.get(q + '_discord')
        presentes += valor if isinstance(valor, list) else [] if valor is None else [valor]
    if d['tipo'] == 'abandono':
        if not presentes:
            return {'content': texto, 'allowed_mentions': {'parse': []}}
        con_id = [i for i in presentes if i]
        presentes = con_id or ['']
    if not presentes or '' in presentes:
        return {'content': ('@everyone ' + texto).strip(), 'allowed_mentions': {'parse': ['everyone']}}
    ids = list(dict.fromkeys(presentes))
    return {'content': (' '.join(f'<@{i}>' for i in ids) + ' ' + texto).strip(), 'allowed_mentions': {'users': ids}}


def embed_de_texto(d):
    """El aviso sin imagen (si Chromium falla): los mismos datos en campos."""
    campos = [
        {'name': 'Setter / origen', 'value': d['setter'], 'inline': True},
        {'name': 'Nota', 'value': d['nota'] or '-', 'inline': True},
    ]
    if d['tipo'] in ('no_califica', 'abandono'):
        campos.append({'name': 'Motivo', 'value': d['motivo'], 'inline': False})
    else:
        h = d['horario']
        hora = f"{h['lead']} {h['bandera']} {h['pais']}" + (f" ({h['equipo']})" if h['equipo'] else '')
        campos[:0] = [{'name': 'Closer', 'value': d['closer'], 'inline': True},
                      {'name': 'Horario del lead', 'value': hora, 'inline': True}]
        campos.append({'name': 'Segmento', 'value': d['prioridad'], 'inline': True})
        if d.get('antes'):
            campos.append({'name': 'Antes', 'value': d['antes'], 'inline': True})
    if d['filas']:
        texto = '\n'.join(('🚫 ' if f['descalifica'] else '') + f"**{f['pregunta']}**: {f['respuesta']}" for f in d['filas'])
        campos.append({'name': 'Formulario', 'value': _corto(texto, 1024), 'inline': False})
    for f in (d.get('llamada') or {}).get('filas') or []:
        campos.append({'name': f['titulo'], 'value': _corto(f['texto'], 1024), 'inline': False})
    if d.get('meet'):
        campos.append({'name': 'Meet', 'value': d['meet'], 'inline': False})
    return {'title': _corto(f"{d['titulo']}: {d['evento']}", 256), 'color': d['color'], 'fields': campos,
            'footer': {'text': d['pie']}}


_CITA = re.compile(r'(?<=[\w)]\.)\d$')


def _lineas_para_chat(texto):
    """Las líneas de una nota para el chat: los encabezados sueltos aparte ({'h'}), «Clave: valor» partido ({'k', 'v'})
    y el resto como texto ({'v'}). Sin el número de cita que deja pegado el resumen de Gemini («titularse.1»)."""
    lineas = []
    for l in _lineas_de_nota(texto):
        l = _CITA.sub('', l)
        # «Contexto del estudio» solo también es un encabezado: corto, sin puntuación ni dos puntos.
        suelto = len(l) <= 40 and len(l.split()) <= 4 and not re.search(r'[.:;!?,\d]', l)
        if _es_titulo(l) or suelto:
            lineas.append({'h': l.rstrip(':').strip()})
            continue
        clave, dos, valor = l.partition(':')
        if dos and valor.strip() and 2 <= len(clave) <= 40 and not valor.startswith('//'):
            lineas.append({'k': clave.strip(), 'v': valor.strip()})
        else:
            lineas.append({'v': l})
    return lineas[:60]


def para_academia(d):
    """La tarjeta de la agenda para el chat de la Academia (`x-chat.agenda-card`, Academia ADR-332): lo mismo que la
    imagen de Discord, sin recortar. Todas las respuestas del formulario (las clave primero, con su ícono), las
    notas enteras partidas en líneas, el segmento con su color y el horario del lead y del closer."""
    h = d.get('horario') or None
    antes = d.get('antes_det') or ({'dia': d['antes'], 'hora': ''} if d.get('antes') else None)
    llamada = d.get('llamada') or {}
    # El pase no lleva las respuestas (Mario, 07/12/2026): las ve el triage; al closer le pasa la nota.
    enteras = [{**f, **({'detalle': f['completa']} if f['detalle'] else {'respuesta': f['completa']})}
               for f in d['filas'] if f.get('completa')]
    respuestas = [] if d['tipo'] == 'pase' else _tiles_de(enteras, None)
    examen = next((t['titulo'] for t in d.get('tiles') or [] if t['icono'] == 'meta'), None)
    agenda = {
        'tipo': d['tipo'],
        'rotulo': d['titulo'],
        'evento': d.get('evento') or '',
        'lead': {k: v for k, v in d['lead'].items() if v},
        'segmento': d.get('segmento'),
        'cuando': {k: h.get(k) for k in ('dia', 'hora', 'pais', 'bandera', 'equipo')} if h else None,
        'antes': antes,
        'closer': d.get('closer') if d.get('closer') not in (None, '-') else None,
        # «Fuente · Workshop» sin setter (_origen_para_chat); el pase y los avisos sin agenda, como antes.
        'origen': d.get('origen_chat') or (d.get('setter') if d.get('setter') not in (None, '-') else None),
        'funnel': d.get('funnel') or None,
        'fuente': d.get('fuente') if d['tipo'] == 'pase' else None,
        'presupuesto': d.get('presupuesto'),
        'examen': examen if d['tipo'] == 'pase' else None,
        'motivo': d.get('motivo'),
        'respuestas': respuestas,
        'marcas': llamada.get('marcas') or [],
        'notas': [{'titulo': f['titulo'], 'icono': f.get('icono') or 'nota', 'tono': f.get('tono') or 'rosa',
                   'lineas': _lineas_para_chat(f.get('texto'))} for f in llamada.get('filas') or []],
        'meet': d.get('meet') or None,
        'pie': d.get('pie') or '',
    }
    # En Ágora suena solo a los implicados (Mario, 17/12/2026): closer, setter y triage según ETIQUETA, por su cuenta.
    # Nunca a todos: el @everyone de Discord (alguien sin ID de Discord) le sonaba a la dirección comercial y a Mario.
    correos = []
    for q in d.get('etiqueta') or ETIQUETA[d['tipo']]:
        valor = d.get(q + '_correo')
        correos += valor if isinstance(valor, list) else [valor]
    return {
        'titulo': d['titulo'],
        'nombre': d['lead']['nombre'],
        'telefono': d['lead']['telefono'],
        'menciones': list(dict.fromkeys(c for c in correos if c)),
        'todos': False,
        'pie': d.get('pie') or 'Agendas 2.0',
        'agenda': {k: v for k, v in agenda.items() if v not in (None, '', [], {})},
    }


def _mandar(canal, d, en_hilo=True):
    """Por el envío único (app/services/discord_avisos/envio.py), con la tarjeta de agenda o, si falla, el embed."""
    from app.services.discord_avisos import envio
    from app.services.report_image_service import ReportImageService

    kw = {'embed': embed_de_texto(d), 'color': d['color'], 'archivo': 'agenda.png', 'etiqueta': 'AGENDAS 2.0'}
    try:
        kw['academia'] = para_academia(d)
    except Exception as e:  # noqa: BLE001  (sin la tarjeta propia, el chat arma la del embed)
        current_app.logger.error(f'[AGENDAS 2.0] Sin tarjeta para el chat de la Academia: {e}')
    armar = lambda: ReportImageService.generate_agenda_v2_card(d)  # noqa: E731
    if en_hilo:
        return envio.despachar(canal, mensaje(d), armar, **kw)
    return envio.enviar(canal, mensaje(d), armar, **kw)


def avisar_agenda(appt, segunda=False, llamada=None):
    """Avisa una agenda nueva, reprogramada o una 2ª llamada (`llamada`: lo central de la anterior). Nunca lanza."""
    try:
        return _mandar('agendas', datos_de_agenda(appt, segunda=segunda, llamada=llamada))
    except Exception as e:  # noqa: BLE001
        current_app.logger.error(f'[AGENDAS 2.0] No se pudo armar el aviso de la agenda #{appt.id}: {e}')
        return False


def avisar_no_califica(payload, setter, evento_nombre, motivo):
    """Avisa un lead que no calificó (motivo: una clave de MOTIVOS). Nunca lanza."""
    try:
        return _mandar('no_califica', datos_de_no_califica(payload, setter, evento_nombre, motivo))
    except Exception as e:  # noqa: BLE001
        current_app.logger.error(f'[AGENDAS 2.0] No se pudo armar el aviso de un lead que no calificó: {e}')
        return False


def avisar_abandono(payload, setter, evento_nombre, hasta_donde):
    """Avisa un lead que dejó sus datos y no terminó de agendar. Corre en el scheduler: manda sin hilo.
    True si Discord lo aceptó. Nunca lanza."""
    try:
        return _mandar('abandonos', datos_de_abandono(payload, setter, evento_nombre, hasta_donde), en_hilo=False)
    except Exception as e:  # noqa: BLE001
        current_app.logger.error(f'[AGENDAS 2.0] No se pudo avisar un lead que no terminó: {e}')
        return False
