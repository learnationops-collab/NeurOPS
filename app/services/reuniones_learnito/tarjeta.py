"""Lo que ve una persona de una reunión: la tarjeta del chat (contrato con la Academia) y la herramienta Reuniones.

El estado de cada tarea se pide a Leadership (`seguimiento?capturas=`) a nombre de quien mira y se guarda en
`ultimo` de la tarea; si Leadership no responde, se usa ese último estado visto.
"""
import logging
import os
from datetime import date, datetime, timedelta

from app.models import MeetingNote
from app.services.reuniones_learnito import equipo, leadership, visibilidad
from app.services.reuniones_learnito.procesar import guardar

logger = logging.getLogger(__name__)

WORK_URL = os.environ.get('WORK_PUBLIC_URL', 'https://work.thelearnation.com').rstrip('/')
ABIERTAS = ('sin_aceptar', 'por_definir', 'abierta', 'vencida')


def refrescar(nota, email):
    """Trae de Leadership el estado de las tareas creadas y lo deja en `ultimo`. Devuelve {k: elemento}."""
    a = nota.analysis or {}
    tareas = [t for t in a.get('tareas', []) if t.get('captura')]
    if not tareas:
        return {}
    candidatos = [email, *a.get('presentes', []), *[t.get('hace') for t in tareas]]
    for quien in dict.fromkeys(filter(None, candidatos)):
        try:
            seg = leadership.seguimiento(quien, [t['captura'] for t in tareas])
        except leadership.LeadershipError as e:
            logger.warning(f'[REUNIONES] seguimiento de la nota {nota.id} como {quien}: {e}')
            continue
        cambio = False
        for t in tareas:
            el = seg.get(int(t['captura']))
            if el:
                ultimo = {k: el.get(k) for k in ('estado', 'fecha', 'tipo', 'id', 'abrir')}
                cambio = cambio or ultimo != t.get('ultimo')
                t['ultimo'] = ultimo
                # Cuándo pasó a hecha, para «Hice» de la Academia (la primera vez que se la ve hecha).
                if ultimo.get('estado') == 'hecha' and not t.get('hecha_at'):
                    t['hecha_at'], cambio = datetime.utcnow().isoformat() + 'Z', True
                elif ultimo.get('estado') != 'hecha' and t.pop('hecha_at', None):
                    cambio = True
        if cambio:
            guardar(nota, a)
        return {t['k']: seg.get(int(t['captura'])) for t in tareas if seg.get(int(t['captura']))}
    return {}


def delegables(a, email):
    """A quién se le puede pasar una tarea de esta reunión: los que estuvieron y los que tienen tareas, menos quien mira."""
    gente = [*a.get('presentes', []), *[t.get('hace') for t in a.get('tareas', [])]]
    return [e for e in dict.fromkeys(filter(None, gente)) if e != email]


def estado(t):
    """sin_aceptar | por_definir | abierta | hecha | vencida | en_espera | no_es_mia | descartada | eliminada | propuesta | sin_crear."""
    if t.get('local') in ('no_es_mia', 'descartada', 'eliminada', 'propuesta'):
        return t['local']
    if not t.get('captura'):
        return 'sin_crear'
    e = (t.get('ultimo') or {}).get('estado')
    if e == 'descartada':
        return 'descartada'
    if e == 'hecha':
        return 'hecha'
    # En espera (ADR-W582): la tarea o el project, como diga Leadership; una captura sin definir, la marca de acá.
    tipo = (t.get('ultimo') or {}).get('tipo')
    if e == 'en_espera' or (t.get('espera') and tipo not in ('task', 'project')):
        return 'en_espera'
    base = {'sin_abrir': 'sin_aceptar', 'por_definir': 'por_definir'}.get(e, 'abierta')
    fecha = (t.get('ultimo') or {}).get('fecha') or t.get('fecha')
    return 'vencida' if fecha and fecha < date.today().isoformat() else base


def _resumen(tareas, preguntas, avisos):
    def n(x, uno, varios):
        return f"{x} {uno if x == 1 else varios}" if x else None
    return ' · '.join(filter(None, [n(len(tareas), 'tarea', 'tareas'), n(len(preguntas), 'pregunta', 'preguntas'),
                                     n(len(avisos), 'aviso', 'avisos')]))


def _pregunta(q, gente, yo):
    if q['tipo'] == 'dueno':
        opciones = [{'valor': e, 'texto': equipo.nombre(e, gente)} for e in q.get('opciones') or []]
    else:
        opciones = [{'valor': o, 'texto': o} for o in q.get('opciones') or []] or None
    r = q.get('respuesta') or {}
    return {
        'id': q['id'], 'tipo': {'aclarar': 'aclarar'}.get(q['tipo'], q['tipo']), 'texto': q['texto'], 'minuto': q.get('minuto'),
        'estado': q.get('estado', 'abierta'), 'opciones': opciones if yo else None,
        'libre': yo and not opciones,
        'respuesta': {'texto': r.get('texto'), 'quien': equipo.nombre(r['quien'], gente) if r.get('quien') else None} if r else None,
        'donde': r.get('donde'),
    }


def de(nota, email, con_estado=True, todo=None):
    """La tarjeta para `email` (contrato con la Academia, docs/MODELO/REUNIONES.md §5): lo suyo y, si coordina y estuvo,
    lo de los demás (visibilidad.para, ADR-W695). `todo`: quien audita desde la herramienta."""
    email = (email or '').strip().lower()
    a = nota.analysis or {}
    elementos = refrescar(nota, email) if con_estado else {}
    gente = equipo.gente(semillas=[email, *a.get('presentes', [])])
    visto = visibilidad.para(nota, email, todo)
    ve_reunion = todo or visibilidad.ve_reunion(nota, email)
    visibles = [t for t in visto.get('tareas', []) if t.get('hace') and estado(t) not in ('descartada', 'eliminada', 'propuesta')]
    otros = delegables(a, email)
    personas = {}

    def persona(e):
        return personas.setdefault(e, {'email': e, 'nombre': equipo.nombre(e, gente), 'yo': e == email,
                                       'tareas': [], 'preguntas': [], 'avisos': []})

    for t in visibles:
        st, el = estado(t), elementos.get(t['k']) or {}
        mia = t['hace'] == email
        acciones = []
        tipo = (t.get('ultimo') or {}).get('tipo')
        if mia and st in ABIERTAS:
            # Se asignan solas (ADR-W533); quien la tiene la gestiona como en Leadership (ADR-W534). Aceptar queda solo si
            # Leadership falló al asignarla.
            if 'completar' in (el.get('puede') or []) or (not el and st != 'sin_aceptar'):
                acciones.append('hecha')
            if st == 'sin_aceptar' and (not el or 'aceptar' in (el.get('puede') or [])):
                acciones.append('aceptar')
            acciones += ['fecha', 'espera', *(['delegar'] if otros else []), 'eliminar']
        elif mia and st == 'en_espera':
            acciones += ['reanudar', 'eliminar']
        elif mia and st == 'hecha':
            acciones += [*(['reabrir'] if tipo == 'task' else []), 'eliminar']
        persona(t['hace'])['tareas'].append({
            'k': t['k'], 'titulo': t['titulo'], 'estado': st, 'fecha': (t.get('ultimo') or {}).get('fecha') or t.get('fecha'),
            'minuto': t.get('minuto'), 'acciones': acciones, 'abrir': (t.get('ultimo') or {}).get('abrir'),
        })
    for q in visto.get('preguntas', []):
        persona(q['a'])['preguntas'].append(_pregunta(q, gente, q['a'] == email))
    for v in visto.get('avisos', []):
        if v.get('tipo', 'inmediato') == 'inmediato':
            persona(v['a'])['avisos'].append({'texto': v['texto']})

    lista = list(personas.values())
    for p in lista:
        p['pendiente'] = (sum(t['estado'] not in ('hecha', 'en_espera') for t in p['tareas'])
                          + sum(q['estado'] == 'abierta' for q in p['preguntas']))
        p['resumen'] = _resumen(p['tareas'], p['preguntas'], p['avisos'])
    lista.sort(key=lambda p: (not p['yo'], -p['pendiente'], p['nombre']))

    estados = [estado(t) for t in visibles]
    abiertas_q = sum(q.get('estado') == 'abierta' for q in visto.get('preguntas', []))
    loom = a.get('loom') or {}
    return {
        'nota': nota.id, 'origen': 'loom' if nota.loom_id else 'meet', 'titulo': a.get('titulo') or nota.title,
        'fecha': nota.meeting_at.isoformat() + 'Z' if nota.meeting_at else None, 'duracion_min': a.get('duracion_min'),
        'autor': {'email': loom['autor'], 'nombre': equipo.nombre(loom['autor'], gente)} if loom.get('autor') else None,
        'gente': [{'email': e, 'nombre': equipo.nombre(e, gente)} for e in a.get('presentes', [])],
        'delegables': [{'email': e, 'nombre': equipo.nombre(e, gente)} for e in otros],
        'links': {'grabacion': nota.doc_url if nota.loom_id else (nota.recording_url if ve_reunion else None),
                  'notas': nota.doc_url if ve_reunion and not nota.loom_id else None, 'work': f'{WORK_URL}/?reuniones={nota.id}'},
        'resumen': visto.get('resumen') or '', 'decisiones': len(visto.get('decisiones', [])),
        'avance': {'hechas': estados.count('hecha'), 'en_curso': sum(e in ('abierta', 'vencida') for e in estados),
                   'total': len(estados)},
        'cerrada': all(e == 'hecha' for e in estados) and not abiertas_q,
        'personas': lista,
    }


def mias(emails, dias=45):
    """Las tareas abiertas que hace alguno de `emails` en las reuniones de estos días, para «Me piden» de la Academia
    (ADR-W538). Con el último estado visto, sin pedirle a Leadership: la tarjeta lo trae al día cuando se abre."""
    emails = {e for e in emails if e}
    desde = datetime.utcnow() - timedelta(days=dias)
    out = []
    for nota in MeetingNote.query.filter(MeetingNote.analysis.isnot(None), MeetingNote.meeting_at >= desde).all():
        a = nota.analysis or {}
        if a.get('estado') != 'ok':
            continue
        for t in a.get('tareas', []):
            st = estado(t)
            if t.get('hace') not in emails or st not in ABIERTAS:
                continue
            out.append({
                'nota': nota.id, 'reunion': a.get('titulo') or nota.title, 'k': t['k'], 'titulo': t['titulo'], 'estado': st,
                'fecha': (t.get('ultimo') or {}).get('fecha') or t.get('fecha'),
            })
    return out


def hechas(emails, dias=14):
    """Las tareas de reunión que alguno de `emails` dio por hechas en los últimos `dias`, con cuándo: para «Hice» de la
    Academia. Las hechas antes de que se guardara la hora (19/12/2026) no tienen `hecha_at` y no salen."""
    emails = {e for e in emails if e}
    corte = (datetime.utcnow() - timedelta(days=dias)).isoformat()
    out = []
    for nota in MeetingNote.query.filter(MeetingNote.analysis.isnot(None),
                                         MeetingNote.meeting_at >= datetime.utcnow() - timedelta(days=dias + 60)).all():
        a = nota.analysis or {}
        for t in a.get('tareas', []):
            if t.get('hace') in emails and estado(t) == 'hecha' and (t.get('hecha_at') or '') >= corte:
                out.append({'nota': nota.id, 'reunion': a.get('titulo') or nota.title, 'k': t['k'], 'titulo': t['titulo'],
                            'hecha_at': t['hecha_at']})
    return sorted(out, key=lambda x: x['hecha_at'], reverse=True)
