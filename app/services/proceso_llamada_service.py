"""Resultado > Proceso: el guion de discovery que el closer sigue durante la llamada (ADR-W349).

Lo anotado (frases dichas, respuestas, objeciones) vive en la agenda, en
`agenda_payload['proceso_llamada']`: es de esa llamada y no necesita tabla ni migracion. El frontend
lo manda entero con un autoguardado; aca solo se valida el tamano, se sella la fecha y se deja en la
bitacora la primera vez que se usa y cuando se completa.

`leer` es el lector en vivo con Learnito: recibe lo anotado y devuelve notas (dolores, alegrias,
problemas, intentos, objeciones) con la etapa donde conviene repreguntar.
"""
import json
import logging
from datetime import datetime

from sqlalchemy.orm.attributes import flag_modified

from app.services import lead_log_service

logger = logging.getLogger(__name__)

CLAVE = 'proceso_llamada'
FEATURE = 'proceso_llamada'
MODELO = 'claude-haiku-5-5'
TAMANO_MAX = 200_000          # bytes del estado en JSON: un guion lleno anda por los 20 KB
COMPLETO_DESDE = 90           # % del guion recorrido para darlo por completo en la bitacora
TIPOS = ('dolor', 'alegria', 'problema', 'intento', 'objecion', 'dato')


class ProcesoInvalido(ValueError):
    pass


def estado_de(appt):
    return (appt.agenda_payload or {}).get(CLAVE)


def guardar(appt, estado, usuario):
    """Guarda el estado del proceso de la agenda. Devuelve la fecha de guardado (ISO). No hace commit."""
    if not isinstance(estado, dict) or not isinstance(estado.get('c'), dict) or not isinstance(estado.get('f'), dict):
        raise ProcesoInvalido('El proceso no tiene el formato esperado.')
    if len(json.dumps(estado, ensure_ascii=False).encode('utf-8')) > TAMANO_MAX:
        raise ProcesoInvalido('El proceso es demasiado grande para guardarlo.')

    anterior = estado_de(appt) or {}
    ahora = datetime.utcnow().isoformat() + 'Z'
    pc = estado.get('pc') if isinstance(estado.get('pc'), (int, float)) else 0
    nuevo = {**estado, 'actualizado': ahora,
             'iniciado': anterior.get('iniciado') or ahora,
             'completado': anterior.get('completado') or (ahora if pc >= COMPLETO_DESDE else None)}
    appt.agenda_payload = {**(appt.agenda_payload or {}), CLAVE: nuevo}
    flag_modified(appt, 'agenda_payload')

    if not anterior:
        lead_log_service.evento(appt, 'proceso_llamada', 'Arrancó el proceso de la llamada (guion de discovery).', usuario)
    elif not anterior.get('completado') and nuevo['completado']:
        lead_log_service.evento(appt, 'proceso_llamada', f'Completó el proceso de la llamada ({int(pc)}% del guion).', usuario)
    return ahora


HERRAMIENTA = {
    'name': 'notas_del_lead',
    'description': 'Las notas que salen de lo que el lead dijo, para que el closer repregunte en la etapa justa.',
    'input_schema': {
        'type': 'object',
        'properties': {
            'notas': {
                'type': 'array',
                'maxItems': 8,
                'items': {
                    'type': 'object',
                    'properties': {
                        'tipo': {'type': 'string', 'enum': list(TIPOS)},
                        'titulo': {'type': 'string', 'description': 'Dos o tres palabras.'},
                        'texto': {'type': 'string', 'description': 'Lo que dijo, en sus palabras, corto.'},
                        'etapa': {'type': 'integer', 'description': 'Etapa del guion donde repreguntar (0 a 10).'},
                        'pregunta': {'type': 'string', 'description': 'Una repregunta corta, en voseo rioplatense.'},
                    },
                    'required': ['tipo', 'titulo', 'texto', 'etapa'],
                },
            },
        },
        'required': ['notas'],
    },
}

SISTEMA = (
    'Sos Learnito, el asistente de Learnation. Un closer está en una llamada de diagnóstico con un médico que '
    'prepara un examen de residencia. Leés lo que el closer anotó (y lo que se sabía del lead antes de la llamada) '
    'y sacás lo que importa para el cierre: dolores (lo que le pesa), alegrías (lo que lo mueve), problemas de '
    'estudio, intentos previos y objeciones. Para cada nota, la etapa del guion donde conviene repreguntar '
    '(3 objetivo emocional, 4 problemas, 5 intentos pasados y objeciones, 7 urgencia, 8 placer futuro, '
    '9 consecuencia) y una repregunta corta en voseo. Solo lo que está en el texto: no inventes. Sin repetir.'
)


def leer(examen, fuentes, usuario):
    """[{tipo, titulo, texto, etapa, pregunta}]. Lanza `ClaudeServiceError` si Claude no responde."""
    from app.services.claude_service import ClaudeService

    renglones = []
    for x in (fuentes or [])[:80]:
        if not isinstance(x, dict) or not str(x.get('respuesta') or '').strip():
            continue
        etapa = str(x.get('etapa') or '')[:10]
        titulo = str(x.get('titulo') or '')[:60]
        pregunta = str(x.get('pregunta') or '')[:200]
        renglones.append(f'[{etapa} · {titulo}] {pregunta}\n→ {str(x["respuesta"])[:600]}')
    if not renglones:
        return []
    contenido = f'Examen: {str(examen or "sin dato")[:40]}\n\n' + '\n\n'.join(renglones)
    respuesta = ClaudeService.create_message(
        FEATURE, usuario.id if usuario else None, model=MODELO, max_tokens=1500, system=SISTEMA,
        tools=[HERRAMIENTA], tool_choice={'type': 'tool', 'name': HERRAMIENTA['name']},
        messages=[{'role': 'user', 'content': contenido}])
    datos = next((dict(b.input) for b in respuesta.content if getattr(b, 'type', None) == 'tool_use'), None) or {}
    notas = []
    for n in datos.get('notas') or []:
        if not isinstance(n, dict) or n.get('tipo') not in TIPOS or not str(n.get('texto') or '').strip():
            continue
        try:
            etapa = max(0, min(10, int(n.get('etapa'))))
        except (TypeError, ValueError):
            etapa = 4
        notas.append({'tipo': n['tipo'], 'titulo': str(n.get('titulo') or '')[:40], 'texto': str(n['texto'])[:140],
                      'etapa': etapa, 'pregunta': str(n.get('pregunta') or '')[:200]})
    return notas[:8]
