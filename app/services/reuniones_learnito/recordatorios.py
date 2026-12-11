"""Una vez por día, Learnito recuerda en el chat lo que se traba de las reuniones de los últimos 30 días:
- una tarea vencida (una vez por tarea y por fecha);
- una pregunta sin responder a los 3 días; a los 7, la lleva a la próxima reunión de la serie (queda `proxima`).
Un solo mensaje por reunión, como respuesta a su tarjeta, etiquetando a cada uno.
"""
import logging
from datetime import date, datetime, timedelta

from app.models import MeetingNote
from app.services.reuniones_learnito import chat, config, equipo, tarjeta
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
    lineas, menciones = [], []
    for t in a.get('tareas', []):
        fecha = (t.get('ultimo') or {}).get('fecha') or t.get('fecha')
        if t.get('hace') and tarjeta.estado(t) == 'vencida' and t.get('recordada') != fecha:
            lineas.append(f"· {equipo.nombre(t['hace'])}: «{t['titulo']}» venció el {date.fromisoformat(fecha):%d/%m}. "
                          '¿Le ponemos fecha nueva o ya está?')
            menciones.append(t['hace'])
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
            lineas.append(f"· {equipo.nombre(q['a'])}: sigue abierta «{q['texto']}»")
            menciones.append(q['a'])
            q['recordada'] = ahora.isoformat()
    guardar(nota, a)
    if lineas:
        titulo = a.get('titulo') or nota.title
        chat.publicar_texto(a.get('canal') or config.CANAL_POR_DEFECTO,
                            f'Lo que sigue trabado de «{titulo}»:\n' + '\n'.join(lineas),
                            responde_a=(a.get('aviso') or {}).get('mensaje'), menciones=menciones)
    return len(lineas)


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
