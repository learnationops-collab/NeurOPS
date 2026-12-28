"""Learnito lee una reunión (o un Loom) y devuelve lo que salió, con la misma forma que guarda `analysis`.

Lee las notas de Gemini completas (Resumen, Decisiones, Próximos pasos y Detalles con sus marcas de tiempo), como
la Academia (ADR-294); de un Loom, la transcripción. Ve al equipo con su puesto, quiénes estuvieron y lo que sigue
abierto de las reuniones anteriores de la serie, para no repetir tareas, avisar lo que se arrastra y cerrar las
preguntas que esta reunión respondió. Sale por una herramienta forzada (JSON validado por el SDK).
"""
import json
import logging

from app.services.claude_service import ClaudeService
from app.services.reuniones_learnito import visibilidad

logger = logging.getLogger(__name__)

FEATURE = 'reuniones_learnito'
MODELO = 'claude-sonnet-5-5'
CONTENIDO_MAX = 60000
IMPORTANCIAS = ['frena', 'clave', 'suma', 'idea']

SISTEMA = """Sos Learnito, el asistente del equipo de Learnation. Leés lo que se habló en una reunión del equipo (o en un video de Loom que alguien grabó para el equipo) y dejás claro qué salió, para que nada quede colgado.

Reglas:
- Tareas: solo compromisos concretos que alguien tiene que hacer después. No cuentan lo ya hecho, ir a una reunión, hábitos ni consultas sueltas. Juntá los pasos de un mismo entregable en una sola tarea. El título es el resultado o un verbo concreto (máx. 90 caracteres). «listo» dice cómo se sabe que terminó, con los detalles que se dijeron (mín. 10 caracteres). «cita» es la frase literal (o casi) de donde sale, y «minuto» la marca de tiempo (mm:ss o h:mm:ss) si la hay.
- Quién la hace («hace») y quién la pidió («pide») son emails del equipo de la lista. Si la charla no deja claro quién la hace, «hace» va vacío y sumás una pregunta tipo «dueno» a quien coordina, de los que estuvieron (si no estuvo ninguno, a quien la pidió). Los cambios en las plataformas (Work, Academia, Leadership) van a quien las desarrolla si no se dijo otro dueño.
- «fecha» (YYYY-MM-DD) solo si se dijo un plazo; «el lunes» se cuenta desde el día de la reunión. «importancia»: frena (frena algo hoy), clave (importante esta semana), suma (sin apuro) o idea.
- Si una tarea ya está abierta en las reuniones anteriores (te paso la lista), no la repitas: ponela en «avisos» para quien la tiene, diciendo que volvió a salir.
- Preguntas, siempre a una persona concreta (email):
  · «dueno»: una tarea sin dueño claro (decí cuál con «tarea» = su índice, desde 0), con «opciones» = los emails de quienes podrían hacerla.
  · «aclarar»: algo dicho que no cierra (un plazo que no da, una tarea que no se entiende si es aparte); con «opciones» cortas si tiene respuestas cerradas.
  · «colgado»: un tema que se habló y quedó sin decisión ni dueño. Va a quien puede decidirlo. Sin opciones.
  No preguntes lo que la reunión ya resolvió.
- Avisos: algo que se arrastra (volvió a salir y sigue abierto), una traba sin ninguna tarea que la resuelva, una fecha que se dijo y ya pasó. Cada uno a una persona.
- Quién lee qué: cada persona recibe en privado solo sus tareas, preguntas y avisos; quienes coordinan (marcados «coordina» en la lista) ven todo. No cuentes en la pregunta o el aviso de alguien lo que tiene que hacer otro, salvo que sea para quien coordina. Lo delicado (reemplazos, contrataciones, desempeño, sueldos) va solo a quien coordina. El resumen lo leen todos los que estuvieron: no nombres ahí tareas sin dueño ni temas delicados sobre una persona.
- «resueltas»: de las preguntas abiertas de antes que te paso, las que esta reunión respondió, con la respuesta.
- Resumen: 2 o 3 oraciones, lo importante. Decisiones y trabas, cortas, con su minuto.
Escribí en español rioplatense, claro y sin relleno.
Respondé siempre llamando a la herramienta `lo_que_salio`, una sola vez, sin texto aparte."""

_TEXTO_MIN = {'type': 'string'}
_MINUTO = {'type': 'string', 'description': 'mm:ss o h:mm:ss; vacío si no hay'}
HERRAMIENTA = {
    'name': 'lo_que_salio',
    'description': 'Lo que salió de la reunión.',
    'input_schema': {
        'type': 'object',
        'properties': {
            'resumen': _TEXTO_MIN,
            'decisiones': {'type': 'array', 'items': {'type': 'object', 'properties': {'texto': _TEXTO_MIN, 'minuto': _MINUTO}, 'required': ['texto']}},
            'trabas': {'type': 'array', 'items': {'type': 'object', 'properties': {'texto': _TEXTO_MIN, 'minuto': _MINUTO}, 'required': ['texto']}},
            'tareas': {'type': 'array', 'items': {'type': 'object', 'properties': {
                'titulo': _TEXTO_MIN, 'listo': _TEXTO_MIN, 'cita': _TEXTO_MIN, 'minuto': _MINUTO,
                'hace': {'type': 'string', 'description': 'email; vacío si no está claro'},
                'pide': {'type': 'string', 'description': 'email; vacío si no se sabe'},
                'importancia': {'type': 'string', 'enum': IMPORTANCIAS},
                'fecha': {'type': 'string', 'description': 'YYYY-MM-DD o vacío'},
            }, 'required': ['titulo', 'listo', 'importancia']}},
            'preguntas': {'type': 'array', 'items': {'type': 'object', 'properties': {
                'tipo': {'type': 'string', 'enum': ['dueno', 'aclarar', 'colgado']},
                'a': {'type': 'string', 'description': 'email de a quién se le pregunta'},
                'texto': _TEXTO_MIN, 'minuto': _MINUTO,
                'tarea': {'type': 'integer', 'description': 'índice de la tarea, solo en dueno'},
                'opciones': {'type': 'array', 'items': {'type': 'string'}},
            }, 'required': ['tipo', 'a', 'texto']}},
            'avisos': {'type': 'array', 'items': {'type': 'object', 'properties': {'a': _TEXTO_MIN, 'texto': _TEXTO_MIN}, 'required': ['a', 'texto']}},
            'resueltas': {'type': 'array', 'items': {'type': 'object', 'properties': {'id': _TEXTO_MIN, 'respuesta': _TEXTO_MIN}, 'required': ['id', 'respuesta']}},
        },
        'required': ['resumen', 'decisiones', 'trabas', 'tareas', 'preguntas', 'avisos'],
    },
}


def _contexto(titulo, fecha, equipo, presentes, anteriores, origen):
    gente = '\n'.join(f"- {p['nombre']} <{p['email']}>" + (f" · {p['puesto']}" if p.get('puesto') else '')
                      + (' · coordina' if visibilidad.es_supervisor(p['email']) else '') for p in equipo)
    return '\n'.join([
        f"{'Loom' if origen == 'loom' else 'Reunión'}: {titulo}",
        f'Fecha: {fecha:%A %d/%m/%Y}' if fecha else '',
        f"Estuvieron: {', '.join(presentes) or 'no se sabe'}",
        f'Equipo:\n{gente}',
        'Abierto de las reuniones anteriores de esta serie (JSON):\n' + json.dumps(anteriores, ensure_ascii=False) if anteriores else '',
    ])


def leer(texto, titulo, fecha, equipo, presentes, anteriores, origen='meet'):
    """El análisis crudo de Claude (dict) o lanza ClaudeServiceError / ValueError."""
    if not (texto or '').strip():
        raise ValueError('La reunión no tiene texto para leer.')
    respuesta = ClaudeService.create_message(
        FEATURE, None, model=MODELO, max_tokens=16000, system=SISTEMA,  # el thinking también gasta de acá
        tools=[HERRAMIENTA], tool_choice={'type': 'auto'},  # Sonnet 5.5 no acepta forzar la herramienta
        messages=[{'role': 'user', 'content': [
            {'type': 'text', 'text': _contexto(titulo, fecha, equipo, presentes, anteriores, origen)},
            {'type': 'text', 'text': ('Transcripción del video:\n' if origen == 'loom' else 'Notas de la reunión:\n') + texto[:CONTENIDO_MAX]},
        ]}])
    datos = next((dict(b.input) for b in respuesta.content if getattr(b, 'type', None) == 'tool_use'), None)
    if not datos:
        raise ValueError('Learnito no devolvió el análisis.')
    return datos
