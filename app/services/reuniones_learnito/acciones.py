"""Los clics en la tarjeta del chat y en la herramienta: hecha, aceptar, delegar, eliminar, no es mía, responder, a la
próxima reunión, crear o descartar una propuesta. Las tareas se asignan solas (ADR-W533): quien la tiene la delega o
la elimina. Cada uno valida quién lo hace y devuelve el análisis actualizado.
Errores: AccionError(mensaje, status).
"""
import logging
from datetime import datetime

from app.services.reuniones_learnito import equipo, leadership, tarjeta
from app.services.reuniones_learnito.procesar import asignar, crear_tareas, guardar, reunion_de

logger = logging.getLogger(__name__)


class AccionError(Exception):
    def __init__(self, mensaje, status=422):
        super().__init__(mensaje)
        self.mensaje, self.status = mensaje, status


def _tarea(a, k):
    t = next((t for t in a.get('tareas', []) if t['k'] == k), None)
    if not t:
        raise AccionError('Esa tarea no está en la reunión.', 404)
    return t


def _pregunta(a, qid):
    q = next((q for q in a.get('preguntas', []) if q['id'] == qid), None)
    if not q:
        raise AccionError('Esa pregunta no está en la reunión.', 404)
    return q


def hecha(nota, email, k):
    a = nota.analysis or {}
    t = _tarea(a, k)
    if t.get('hace') != email:
        raise AccionError('Solo la puede dar por hecha quien la hace.', 403)
    if not t.get('captura'):
        raise AccionError('Esta tarea todavía no está en Leadership.')
    el = tarjeta.refrescar(nota, email).get(k)
    if not el:
        raise AccionError('Leadership no responde. Probá en un rato.', 502)
    try:
        leadership.completar(email, el)
    except leadership.LeadershipError as e:
        raise AccionError(str(e)) from e
    t['ultimo'] = {**(t.get('ultimo') or {}), 'estado': 'hecha'}
    guardar(nota, a)


def aceptar(nota, email, k):
    """Quien recibió el pedido lo toma: en Leadership sale definido si el borrador está completo; si no, por definir."""
    a = nota.analysis or {}
    t = _tarea(a, k)
    if t.get('hace') != email:
        raise AccionError('Solo la puede aceptar quien la recibió.', 403)
    if not t.get('captura'):
        raise AccionError('Esta tarea todavía no está en Leadership.')
    try:
        r = leadership.aceptar(email, t['captura'])
    except leadership.LeadershipError as e:
        raise AccionError(str(e)) from e
    el = r.get('elemento') or {}
    t['ultimo'] = {**(t.get('ultimo') or {}), 'estado': el.get('estado') or 'por_definir',
                   **{c: el[c] for c in ('fecha', 'tipo', 'id', 'abrir') if el.get(c)}}
    guardar(nota, a)


def _definida(t):
    """Ya salió del Inbox de Leadership (es tarea o project): se maneja desde Leadership."""
    return (t.get('ultimo') or {}).get('tipo') in ('task', 'project')


def delegar(nota, email, k, a_quien):
    """Quien la tiene se la pasa a otro de la reunión. Sin definir: se descarta la suya y se crea el pedido para el
    otro, que queda asignado solo. Ya definida como tarea: Leadership la reasigna."""
    a = nota.analysis or {}
    t = _tarea(a, k)
    if t.get('hace') != email:
        raise AccionError('Solo la puede delegar quien la tiene.', 403)
    a_quien = (a_quien or '').strip().lower()
    if a_quien not in tarjeta.delegables(a, email):
        raise AccionError('Elegí a alguien de la reunión.')
    ultimo = t.get('ultimo') or {}
    delegada = {'por': email, 'a': a_quien, 'at': datetime.utcnow().isoformat()}
    if _definida(t):
        if ultimo.get('tipo') != 'task' or not ultimo.get('id'):
            raise AccionError('Un project se delega desde Leadership.')
        try:
            leadership.ajustar_tarea(email, ultimo['id'], {'para': a_quien})
        except leadership.LeadershipError as e:
            raise AccionError(str(e)) from e
        t.update(hace=a_quien, delegada=delegada)
        guardar(nota, a)
        return
    if t.get('captura'):
        try:
            leadership.descartar(email, t['captura'], f'Delegada a {equipo.nombre(a_quien)} desde la reunión')
        except leadership.LeadershipError as e:
            raise AccionError(str(e)) from e
    t.update(hace=a_quien, pide=email, captura=None, ultimo=None, local=None, delegada=delegada)
    try:
        t['captura'] = leadership.crear(t, reunion_de(nota))
        t.pop('error', None)
    except leadership.LeadershipError as e:
        t['error'] = str(e)[:300]
        guardar(nota, a)
        raise AccionError(f'Se quitó de tu Leadership pero no se pudo crear para {equipo.nombre(a_quien)}: {e}') from e
    asignar(t)
    guardar(nota, a)


def eliminar(nota, email, k):
    """Quien la tiene la saca: se descarta en Leadership y deja de verse en la reunión."""
    a = nota.analysis or {}
    t = _tarea(a, k)
    if t.get('hace') != email:
        raise AccionError('Solo la puede eliminar quien la tiene.', 403)
    if _definida(t):
        raise AccionError('Ya la definiste en Leadership: eliminala desde ahí.')
    if t.get('captura'):
        try:
            leadership.descartar(email, t['captura'], 'Eliminada desde la reunión')
        except leadership.LeadershipError as e:
            raise AccionError(str(e)) from e
    t.update(local='eliminada', eliminada={'por': email, 'at': datetime.utcnow().isoformat()})
    guardar(nota, a)


def no_es_mia(nota, email, k):
    """Se descarta en Leadership y Learnito le pregunta de quién es a quien la pidió (o a alguien que estuvo)."""
    a = nota.analysis or {}
    t = _tarea(a, k)
    if t.get('hace') != email:
        raise AccionError('Solo puede decir que no es suya quien la tiene.', 403)
    if t.get('captura'):
        try:
            leadership.descartar(email, t['captura'], 'No es mía (desde la reunión)')
        except leadership.LeadershipError as e:
            raise AccionError(f'{e} Si ya la definiste, devolvela desde Leadership.') from e
    t.update(local=None, hace=None, captura=None, ultimo=None, antes=email)
    otros = [p for p in a.get('presentes', []) if p != email]
    a_quien = t.get('pide') if t.get('pide') and t['pide'] != email else (otros[0] if otros else None)
    if a_quien:
        a.setdefault('preguntas', []).append({
            'id': f"q{len(a['preguntas']) + 1}", 'tipo': 'dueno', 'a': a_quien, 'tarea': k, 'minuto': t.get('minuto'),
            'texto': f"{equipo.nombre(email)} dice que «{t['titulo']}» no es suya. ¿De quién es?",
            'opciones': otros[:5] or None, 'estado': 'abierta', 'desde': datetime.utcnow().isoformat(),
        })
    guardar(nota, a)


def _responder_dueno(nota, a, q, valor):
    if valor not in (q.get('opciones') or []):
        raise AccionError('Elegí a alguien de la lista.')
    t = next((t for t in a.get('tareas', []) if t['k'] == q.get('tarea')), None)
    if t:
        t.update(hace=valor, captura=None, ultimo=None)
        if t.get('local') == 'no_es_mia':
            t['local'] = None
    return equipo.nombre(valor)


def responder(nota, email, qid, valor=None, texto=None):
    a = nota.analysis or {}
    q = _pregunta(a, qid)
    if q['a'] != email:
        raise AccionError('Esta pregunta es para otra persona.', 403)
    if q.get('estado') == 'respondida':
        raise AccionError('Ya está respondida.', 409)
    valor, texto = (valor or '').strip(), (texto or '').strip()[:600]
    if q['tipo'] == 'dueno':
        respuesta = _responder_dueno(nota, a, q, valor.lower())
    elif valor:
        if valor not in (q.get('opciones') or []):
            raise AccionError('Esa opción no está.')
        respuesta = valor
    elif texto:
        respuesta = texto
    else:
        raise AccionError('Escribí la respuesta.')
    q.update(estado='respondida', respuesta={'texto': respuesta, 'quien': email, 'donde': 'Respondió en el chat',
                                             'at': datetime.utcnow().isoformat()})
    guardar(nota, a)
    if q['tipo'] == 'dueno' and a.get('grupal'):
        crear_tareas(nota)


def proxima(nota, email, qid):
    a = nota.analysis or {}
    q = _pregunta(a, qid)
    if q['a'] != email:
        raise AccionError('Esta pregunta es para otra persona.', 403)
    q.update(estado='proxima', respuesta={'texto': None, 'quien': email, 'at': datetime.utcnow().isoformat(),
                                          'donde': f"Va a la próxima {nota.series or 'reunión'}"})
    guardar(nota, a)


def crear_propuesta(nota, email, k, cambios):
    """1:1 (o lo que se edita en la herramienta): la crea en Leadership a nombre de quien confirma."""
    a = nota.analysis or {}
    t = _tarea(a, k)
    if t.get('captura'):
        raise AccionError('Ya está en Leadership.', 409)
    for campo in ('titulo', 'listo', 'hace', 'fecha', 'importancia'):
        if cambios.get(campo) is not None:
            t[campo] = str(cambios[campo]).strip() or None
    if not t.get('titulo') or not t.get('hace'):
        raise AccionError('Falta el título o quién la hace.')
    t['pide'] = email
    try:
        t['captura'] = leadership.crear(t, reunion_de(nota))
    except leadership.LeadershipError as e:
        raise AccionError(str(e)) from e
    t['local'] = None
    asignar(t)
    guardar(nota, a)


def descartar_propuesta(nota, k):
    a = nota.analysis or {}
    t = _tarea(a, k)
    if t.get('captura'):
        raise AccionError('Ya está en Leadership: descartala desde ahí.', 409)
    t['local'] = 'descartada'
    guardar(nota, a)


def ejecutar(nota, email, datos):
    """Lo que manda la tarjeta del chat: {accion, tarea?, pregunta?, valor?, texto?}."""
    if not nota.analysis or nota.analysis.get('estado') != 'ok':
        raise AccionError('Esta reunión no tiene análisis.', 404)
    accion = datos.get('accion')
    if accion == 'hecha':
        hecha(nota, email, datos.get('tarea'))
    elif accion == 'aceptar':
        aceptar(nota, email, datos.get('tarea'))
    elif accion == 'delegar':
        delegar(nota, email, datos.get('tarea'), datos.get('valor'))
    elif accion == 'eliminar':
        eliminar(nota, email, datos.get('tarea'))
    elif accion == 'no_es_mia':
        no_es_mia(nota, email, datos.get('tarea'))
    elif accion == 'responder':
        responder(nota, email, datos.get('pregunta'), datos.get('valor'), datos.get('texto'))
    elif accion == 'proxima':
        proxima(nota, email, datos.get('pregunta'))
    else:
        raise AccionError('Esa acción no existe.', 400)
