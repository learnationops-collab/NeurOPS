"""Una vez por día, Learnito recuerda en el chat lo que se traba de las reuniones de los últimos 30 días:
- una tarea vencida (una vez por tarea y por fecha);
- una pregunta sin responder a los 3 días; a los 7, la lleva a la próxima reunión de la serie (queda `proxima`).
A cada persona, un mensaje privado con lo suyo, como respuesta a su tarjeta (ADR-W695).
"""
import logging
from collections import defaultdict
from datetime import date, datetime, timedelta

from app.models import MeetingNote
from app.services.reuniones_learnito import chat, config, procesar, tarjeta
from app.services.reuniones_learnito.procesar import guardar

logger = logging.getLogger(__name__)

DIAS = 30
RECORDAR_A = timedelta(days=3)
LLEVAR_A = timedelta(days=7)


def _fecha(iso):
    return datetime.fromisoformat(iso) if iso else None


def _de_una(nota, hoy):
    a = nota.analysis or {}
    tarjeta.refrescar(nota, None)
    lineas = defaultdict(list)
    for t in a.get('tareas', []):
        fecha = (t.get('ultimo') or {}).get('fecha') or t.get('fecha')
        if t.get('hace') and tarjeta.estado(t) == 'vencida' and t.get('recordada') != fecha:
            lineas[t['hace']].append(f"· «{t['titulo']}» venció el {date.fromisoformat(fecha):%d/%m}. "
                                     '¿Le ponemos fecha nueva o ya está?')
            t['recordada'] = fecha
    ahora = datetime.utcnow()
    for q in a.get('preguntas', []):
        if q.get('estado') != 'abierta':
            continue
        desde = _fecha(q.get('desde')) or _fecha(a.get('at')) or ahora
        if ahora - desde >= LLEVAR_A:
            q.update(estado='proxima', respuesta={'texto': None, 'quien': None, 'at': ahora.isoformat(),
                                                  'donde': f"Va a la próxima {nota.series or 'reunión'}: nadie respondió en 7 días"})
        elif ahora - desde >= RECORDAR_A and not q.get('recordada'):
            lineas[q['a']].append(f"· Sigue abierta «{q['texto']}»")
            q['recordada'] = ahora.isoformat()
    guardar(nota, a)
    titulo = a.get('titulo') or nota.title
    for email, suyas in lineas.items():
        chat.publicar_texto(procesar.canal_de(nota), f'Lo tuyo que sigue trabado de «{titulo}»:\n' + '\n'.join(suyas),
                            responde_a=procesar.mensaje_de(a, email), menciones=[email], audiencia=[email])
    return sum(len(suyas) for suyas in lineas.values())


def vuelta():
    """Lo que corre el scheduler una vez por día. Nunca lanza."""
    if config.apagado():
        return 0
    hoy, n = date.today(), 0
    desde = datetime.utcnow() - timedelta(days=DIAS)
    for nota in MeetingNote.query.filter(MeetingNote.analyzed_at >= desde).all():
        a = nota.analysis or {}
        if a.get('estado') != 'ok' or not a.get('grupal') or not (a.get('aviso') or {}).get('mensaje'):
            continue
        try:
            n += _de_una(nota, hoy)
        except Exception as e:  # noqa: BLE001
            logger.error(f'[REUNIONES] Recordatorios de la nota {nota.id}: {e}')
    return n
