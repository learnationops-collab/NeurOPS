"""El flujo de una nota: Learnito la lee, se guarda el análisis, se crean las tareas y se avisa en el chat.

`analysis` (meeting_notes):
  {v, estado: ok|error, error?, at, titulo, grupal, presentes: [email], canal, aviso: {mensaje, mensajes?: {email: id}, at}|None,
   resumen, decisiones: [{texto, minuto}], trabas: [...],
   tareas: [{k, titulo, listo, cita, minuto, hace, pide, importancia, fecha, captura, error?, local?, ultimo?}],
   preguntas: [{id, tipo, a, texto, minuto, tarea (k), opciones, estado: abierta|respondida|proxima, respuesta?, recordada?}],
   avisos: [{a, texto, tipo: inmediato|recordatorio, at}], loom?: {url, autor, canal, mensaje}}
`local` en una tarea: propuesta (1:1, sin crear), descartada (en la herramienta) o no_es_mia.
`ultimo`: el último estado que se vio en Leadership (para la herramienta y los recordatorios, sin pedirlo cada vez).
"""
import logging
import re
from datetime import datetime, timedelta

from sqlalchemy.orm.attributes import flag_modified

from app import db
from app.models import MeetingNote
from app.services.notas_meet import parseo
from app.services.reuniones_learnito import chat, config, equipo, leadership, lectura, visibilidad

logger = logging.getLogger(__name__)

POR_VUELTA = 3
# Gemini sigue editando el Doc un rato después de la reunión: se lee cuando quedó quieto.
QUIETA = timedelta(minutes=30)
ANTERIORES = 3
_FECHA = re.compile(r'^\d{4}-\d{2}-\d{2}$')
_MINUTO = re.compile(r'^\d{1,2}:\d{2}(:\d{2})?$')


def _limpio(texto, largo):
    return (texto or '').strip()[:largo]


def guardar(nota, analisis):
    nota.analysis = analisis
    flag_modified(nota, 'analysis')
    db.session.commit()


def es_grupal(nota, presentes):
    return bool(nota.loom_id) or len(presentes) >= 2  # de a dos también va al chat (las tareas se reportan)


def _anteriores(nota):
    """Lo abierto de las últimas reuniones de la serie: tareas (sin las hechas) y preguntas sin responder."""
    if not nota.series or nota.loom_id:
        return [], []
    previas = (MeetingNote.query.filter(MeetingNote.series == nota.series, MeetingNote.id != nota.id,
                                        MeetingNote.analysis.isnot(None), MeetingNote.meeting_at < (nota.meeting_at or datetime.utcnow()))
               .order_by(MeetingNote.meeting_at.desc()).limit(ANTERIORES).all())
    tareas, preguntas = [], []
    for p in previas:
        a = p.analysis or {}
        fecha = f'{p.meeting_at:%d/%m}' if p.meeting_at else ''
        tareas += [{'titulo': t['titulo'], 'hace': t.get('hace'), 'desde': fecha}
                   for t in a.get('tareas', []) if (t.get('ultimo') or {}).get('estado') != 'hecha' and t.get('local') != 'descartada']
        preguntas += [{'id': f"{p.id}:{q['id']}", 'texto': q['texto'], 'a': q.get('a'), 'desde': fecha}
                      for q in a.get('preguntas', []) if q.get('estado') != 'respondida']
    return tareas, preguntas


def _normalizar(crudo, emails, presentes):
    """El JSON de Learnito, con ids y solo lo válido: emails del equipo, fechas y minutos bien escritos."""
    def email(e):
        e = (e or '').strip().lower()
        return e if e in emails else None

    def minuto(m):
        return m if _MINUTO.match((m or '').strip()) else None

    tareas = []
    for i, t in enumerate(crudo.get('tareas') or []):
        if not _limpio(t.get('titulo'), 255):
            continue
        tareas.append({
            'k': f't{i + 1}', 'titulo': _limpio(t['titulo'], 255), 'listo': _limpio(t.get('listo'), 1000),
            'cita': _limpio(t.get('cita'), 400), 'minuto': minuto(t.get('minuto')),
            'hace': email(t.get('hace')), 'pide': email(t.get('pide')),
            'importancia': t.get('importancia') if t.get('importancia') in lectura.IMPORTANCIAS else 'suma',
            'fecha': t.get('fecha') if _FECHA.match(t.get('fecha') or '') else None, 'captura': None,
        })
    indices = {int(t['k'][1:]) - 1: t['k'] for t in tareas}
    coordina = visibilidad.supervisor_de(presentes)
    preguntas = []
    for i, q in enumerate(crudo.get('preguntas') or []):
        a = email(q.get('a')) or coordina or (presentes[0] if presentes else None)
        if q.get('tipo') == 'dueno' and coordina and not visibilidad.es_supervisor(a):
            a = coordina  # lo que quedó sin dueño lo reparte quien coordina (ADR-W695)
        if not a or not _limpio(q.get('texto'), 600) or q.get('tipo') not in ('dueno', 'aclarar', 'colgado'):
            continue
        opciones = [o for o in (q.get('opciones') or []) if isinstance(o, str) and o.strip()][:6]
        if q['tipo'] == 'dueno':
            opciones = [o.lower() for o in opciones if o.lower() in emails] or presentes[:5]
        preguntas.append({
            'id': f'q{i + 1}', 'tipo': q['tipo'], 'a': a, 'texto': _limpio(q['texto'], 600), 'minuto': minuto(q.get('minuto')),
            'tarea': indices.get(q.get('tarea')) if q['tipo'] == 'dueno' else None,
            'opciones': opciones or None if q['tipo'] != 'colgado' else None, 'estado': 'abierta',
        })
    ahora = datetime.utcnow().isoformat()
    avisos = [{'a': email(v.get('a')), 'texto': _limpio(v.get('texto'), 600), 'tipo': 'inmediato', 'at': ahora}
              for v in crudo.get('avisos') or [] if email(v.get('a')) and _limpio(v.get('texto'), 600)]
    linea = lambda xs: [{'texto': _limpio(x.get('texto'), 400), 'minuto': minuto(x.get('minuto'))}  # noqa: E731
                        for x in xs or [] if _limpio(x.get('texto'), 400)]
    return {
        'resumen': _limpio(crudo.get('resumen'), 1500), 'decisiones': linea(crudo.get('decisiones')),
        'trabas': linea(crudo.get('trabas')), 'tareas': tareas, 'preguntas': preguntas, 'avisos': avisos,
    }


def _cerrar_resueltas(nota, resueltas):
    """Las preguntas de reuniones anteriores que esta respondió: quedan respondidas, diciendo dónde."""
    donde = f"Se resolvió en {nota.series or nota.title}" + (f' del {nota.meeting_at:%d/%m}' if nota.meeting_at else '')
    for r in resueltas or []:
        nota_id, _, qid = str(r.get('id') or '').partition(':')
        previa = MeetingNote.query.get(int(nota_id)) if nota_id.isdigit() else None
        if not previa or not previa.analysis:
            continue
        for q in previa.analysis.get('preguntas', []):
            if q['id'] == qid and q.get('estado') != 'respondida':
                q.update(estado='respondida', respuesta={'texto': _limpio(r.get('respuesta'), 600), 'quien': None,
                                                          'donde': donde, 'at': datetime.utcnow().isoformat()})
                flag_modified(previa, 'analysis')


def reunion_de(nota):
    """Lo que Leadership guarda como origen: el Doc de la nota o el Loom (con su link)."""
    a = nota.analysis or {}
    datos = {'doc': nota.loom_id or nota.drive_file_id, 'titulo': (a.get('titulo') or nota.title)[:200],
             'fecha': f'{nota.meeting_at:%Y-%m-%d}' if nota.meeting_at else None}
    if nota.loom_id:
        datos['url'] = nota.doc_url
    return datos


def crear_tareas(nota):
    """Crea en Leadership las tareas con dueño que todavía no se crearon. Devuelve cuántas creó."""
    a = nota.analysis or {}
    n = 0
    for t in a.get('tareas', []):
        if t.get('captura') or t.get('local') or not t.get('hace'):
            continue
        try:
            t['captura'] = leadership.crear(t, reunion_de(nota))
            t.pop('error', None)
            asignar(t)
            n += 1
        except leadership.LeadershipError as e:
            t['error'] = str(e)[:300]
            logger.error(f"[REUNIONES] No se creó «{t['titulo']}» de la nota {nota.id}: {e}")
    guardar(nota, a)
    return n


def asignar(t):
    """La tarea queda de quien la hace sin que la acepte (ADR-W533): un pedido de otro se acepta a su nombre. Si
    Leadership falla, queda sin aceptar y la tarjeta ofrece Aceptar."""
    if not t.get('captura') or not t.get('pide') or t.get('pide') == t.get('hace'):
        return
    try:
        r = leadership.aceptar(t['hace'], t['captura'])
    except leadership.LeadershipError as e:
        logger.warning(f"[REUNIONES] No se aceptó sola «{t['titulo']}»: {e}")
        return
    el = r.get('elemento') or {}
    t['ultimo'] = {**(t.get('ultimo') or {}), 'estado': el.get('estado') or 'por_definir',
                   **{c: el[c] for c in ('fecha', 'tipo', 'id', 'abrir') if el.get(c)}}


def asignar_pendientes():
    """Una vez, al pasar a la asignación sola (ADR-W533): los pedidos de antes que siguen sin aceptar quedan aceptados.
    Devuelve cuántas reuniones cambiaron. Lo ya aceptado o definido, Leadership lo deja igual."""
    n = 0
    for nota in MeetingNote.query.filter(MeetingNote.analysis.isnot(None)).all():
        a = nota.analysis or {}
        if a.get('estado') != 'ok':
            continue
        cambio = False
        for t in a.get('tareas', []):
            if t.get('captura') and not t.get('local') and (t.get('ultimo') or {}).get('estado') in (None, 'sin_abrir'):
                antes = t.get('ultimo')
                asignar(t)
                cambio = cambio or t.get('ultimo') != antes
        if cambio:
            guardar(nota, a)
            n += 1
    return n


def canal_de(nota):
    """Una reunión de Meet va a Reuniones (ADR-W531, también las de antes); un Loom, donde se pegó."""
    a = nota.analysis or {}
    return a.get('canal') if nota.loom_id else config.CANAL_REUNIONES


def mencionados(a):
    return [*{t['hace'] for t in a.get('tareas', []) if t.get('hace')},
            *{q['a'] for q in a.get('preguntas', [])}, *{v['a'] for v in a.get('avisos', [])}]


def destinatarios(a):
    """A quién le llega su tarjeta: los que estuvieron y quien se llevó algo sin haber estado, una vez cada uno."""
    lista = []
    for e in [*(a.get('presentes') or []), *mencionados(a)]:
        if e and not any(visibilidad.misma(e, x) for x in lista):
            lista.append(e)
    return lista


def mensaje_de(a, email):
    """El mensaje del chat con la tarjeta de esa persona; en un Loom y en las reuniones de antes de ADR-W695, el de
    todos."""
    aviso = a.get('aviso') or {}
    if 'mensajes' not in aviso:
        return aviso.get('mensaje')
    return next((m for e, m in aviso['mensajes'].items() if visibilidad.misma(e, email)), None)


def avisar(nota, responde_a=None):
    """Publica en el chat lo que falte. Un Loom: una tarjeta donde se pegó. Una reunión: una por persona, privada
    (ADR-W695). Devuelve el id del primer mensaje o None."""
    a = nota.analysis or {}
    aviso = a.get('aviso') or {}
    if not a.get('grupal') or (aviso.get('mensaje') and 'mensajes' not in aviso):
        return None
    if nota.loom_id:
        mensaje = chat.publicar_tarjeta(nota, canal_de(nota), mencionados(a), responde_a=responde_a)
        if mensaje:
            a['aviso'] = {'mensaje': mensaje, 'at': datetime.utcnow().isoformat()}
            guardar(nota, a)
        return mensaje
    mensajes, con_algo = dict(aviso.get('mensajes') or {}), mencionados(a)
    for email in destinatarios(a):
        if any(visibilidad.misma(email, e) for e in mensajes):
            continue
        etiqueta = [email] if any(visibilidad.misma(email, e) for e in con_algo) else []
        mensaje = chat.publicar_tarjeta(nota, canal_de(nota), etiqueta, audiencia=[email])
        if mensaje is None:
            continue
        mensajes[email] = mensaje
        a['aviso'] = {'mensaje': next((m for m in mensajes.values() if m), None), 'mensajes': dict(mensajes),
                      'at': datetime.utcnow().isoformat()}
        guardar(nota, a)  # de a una: si se corta, no se repite a quien ya le llegó
    return (a.get('aviso') or {}).get('mensaje')


def analizar(nota, texto=None, presentes=None, extra=None):
    """Lee la nota y guarda el análisis (sin crear ni avisar). Devuelve el análisis."""
    semillas = presentes or []
    gente = equipo.gente(semillas=[*semillas, *parseo.invitados(nota.content or '')])
    presentes = presentes if presentes is not None else equipo.participantes(nota, gente)
    tareas_ant, preguntas_ant = _anteriores(nota)
    grupal = es_grupal(nota, presentes)
    base = {'v': 1, 'at': datetime.utcnow().isoformat(), 'titulo': nota.title, 'grupal': grupal, 'presentes': presentes,
            'canal': (extra or {}).get('canal') or config.CANAL_REUNIONES, 'aviso': None, **(extra or {})}
    try:
        crudo = lectura.leer(texto if texto is not None else nota.content, nota.title, nota.meeting_at, gente, presentes,
                             {'tareas': tareas_ant, 'preguntas': preguntas_ant} if tareas_ant or preguntas_ant else None,
                             origen='loom' if nota.loom_id else 'meet')
    except Exception as e:  # noqa: BLE001  (queda el error en la nota; no se reintenta solo)
        logger.error(f'[REUNIONES] Learnito no pudo leer la nota {nota.id}: {e}')
        analisis = {**base, 'estado': 'error', 'error': str(e)[:300]}
        nota.analyzed_at = datetime.utcnow()
        guardar(nota, analisis)
        return analisis
    analisis = {**base, 'estado': 'ok', **_normalizar(crudo, {p['email'] for p in gente}, presentes)}
    if not grupal:
        for t in analisis['tareas']:
            t['local'] = 'propuesta'
    _cerrar_resueltas(nota, crudo.get('resueltas'))
    nota.analyzed_at = datetime.utcnow()
    guardar(nota, analisis)
    return analisis


def procesar(nota):
    """Todo de una nota: leer, crear (si es grupal) y avisar."""
    a = analizar(nota)
    if a.get('estado') == 'ok' and a.get('grupal'):
        crear_tareas(nota)
        avisar(nota)
    if a.get('estado') == 'ok' and not parseo.invitados(nota.content or ''):
        from app.services.notas_meet import compartir
        compartir.con_el_equipo(nota)  # sin invitados, recién ahora se sabe quién estuvo (ADR-W696)


def pendientes():
    """Las notas del equipo que todavía no leyó Learnito, desde `config.desde()`."""
    desde = config.desde()
    return (MeetingNote.query.filter(MeetingNote.de_drive(), MeetingNote.category == 'team',
                                     MeetingNote.analyzed_at.is_(None), MeetingNote.meeting_at >= desde,
                                     MeetingNote.content.isnot(None),
                                     MeetingNote.drive_modified_at <= datetime.utcnow() - QUIETA)
            .order_by(MeetingNote.meeting_at).limit(POR_VUELTA).all())


def vuelta():
    """Lo que corre el scheduler: lee las pendientes y reintenta los avisos que no llegaron. Nunca lanza."""
    if config.apagado() or not leadership.configurado():
        return 0
    n = 0
    for nota in pendientes():
        try:
            procesar(nota)
            n += 1
        except Exception as e:  # noqa: BLE001
            db.session.rollback()
            logger.error(f'[REUNIONES] Falló la nota {nota.id}: {e}')
    ayer = datetime.utcnow() - timedelta(days=1)
    for nota in MeetingNote.query.filter(MeetingNote.analyzed_at >= ayer).all():
        a = nota.analysis or {}
        if a.get('estado') == 'ok' and a.get('grupal'):  # avisar manda solo lo que falte
            avisar(nota, responde_a=(a.get('loom') or {}).get('mensaje'))
    return n
