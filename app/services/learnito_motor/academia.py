"""Lo educativo del motor, pedido a la Academia sin IA (ADR-W315):

- Material: «me siento ansioso por el examen» → el motor traduce la situación a la competencia del programa (la
  taxonomía de la Academia) y corre `buscar_material` por su conector (búsqueda FULLTEXT, sin modelo). Redactar la
  respuesta para el lead queda para «Redactar con IA».
- Avance de un alumno: el cliente nombrado (con el alcance de Work: la dirección, cualquiera; el resto, los suyos)
  → su expediente en `agent/ask` (sin IA) → solo el avance: sesiones, lecciones y Pulso. Lo demás del expediente
  (contacto, notas, formularios) no se muestra.
"""
import re
import time
from datetime import date

from app.services import learnito_material
from app.services.copiloto_herramientas import HerramientaError
from app.services.learnito_motor import parametros as p

VIGENCIA = 600
_cache = {}

# Situación del alumno → competencia de la taxonomía de la Academia (config/knowledge_taxonomy.php de allá).
SITUACIONES = [
    (r'ansie|ansios|nervio|estres|miedo|panico|angusti|perfeccion|bloque|me congelo|emocion', 'regulacion-emocional'),
    (r'procrastin|no arranc|posterg|concentr|distra|foco|organiz|no me da el tiempo|no me alcanza el tiempo',
     'ejecucion-y-foco'),
    (r'motivac|desmotiv|sin ganas|no tengo ganas|abandon|rendirme|frustr|no sirvo', 'motivacion-e-identidad'),
]
FRASES_MATERIAL = ['material sobre', 'material de', 'material para', 'recurso sobre', 'recursos sobre',
                   'leccion sobre', 'que le digo', 'como le respondo', 'como le explico', 'que dice el programa']
FRASES_AVANCE = ['cuantas sesiones', 'sesiones lleva', 'sesiones avanzo', 'sesiones hizo', 'sesiones tiene',
                 'avance de', 'progreso de', 'en que sesion esta', 'cuanto avanzo', 'como va en el programa',
                 'pulso de', 'ficha educativa de']
RELLENO = {'avanzo', 'avanzado', 'hizo', 'hecho', 'lleva', 'tiene', 'de', 'del', 'el', 'la', 'a', 'ha'}
MAX_MATERIAL = 3000
VACIAS = {'material', 'sobre', 'para', 'recurso', 'recursos', 'leccion', 'como', 'respondo', 'explico', 'digo',
          'siento', 'siente', 'sienta', 'tengo', 'tiene', 'esta', 'estoy', 'mucho', 'mucha', 'algo', 'alguien',
          'dice', 'programa', 'quiero', 'puedo', 'cuando', 'porque', 'pero', 'muy', 'lead', 'alumno', 'alumna'}


def es_situacion(t):
    return any(re.search(rx, t) for rx, _ in SITUACIONES)


def _guardado(clave, calcular):
    ahora = time.monotonic()
    if clave in _cache and ahora - _cache[clave][0] < VIGENCIA:
        return _cache[clave][1]
    valor = calcular()
    _cache[clave] = (ahora, valor)
    if len(_cache) > 300:
        _cache.pop(next(iter(_cache)))
    return valor


def material(user, t, original):
    competencias = [c for rx, c in SITUACIONES if re.search(rx, t)]
    palabras = [w for w in t.split() if len(w) >= 4 and w not in VACIAS and not w.startswith('/')][:6]
    entrada = {'pregunta': original[:300], 'palabras_clave': palabras}
    if competencias:
        entrada['competencia'] = competencias[:1]
    if 'examen' in t:
        entrada['contexto'] = ['examen']
    clave = ('material', tuple(palabras), tuple(competencias), 'examen' in t)
    r = _guardado(clave, lambda: learnito_material.correr('buscar_material', entrada))
    texto = (r or {}).get('texto') or ''
    if not texto or texto.startswith('Error') or texto.strip() == 'Sin resultados.':
        raise HerramientaError('No encontré material del programa sobre eso. Probá con otras palabras.')
    return texto if len(texto) <= MAX_MATERIAL else texto[:MAX_MATERIAL].rsplit('\n', 1)[0] + '\n…'


def _quien(user):
    return {'email': user.email, 'rol': user.role}


def _expediente(user, email):
    from app.services.learnation_service import LearnationAPIError, LearnationService
    try:
        return _guardado(('exp', email), lambda: LearnationService.agent_ask(expediente={'email': email},
                                                                             quien=_quien(user)))
    except LearnationAPIError as e:
        if e.status_code == 404:
            return None
        raise HerramientaError('La Academia no respondió. Probá de nuevo en un rato.') from e


def _dia(iso):
    try:
        return date.fromisoformat(str(iso)[:10]).strftime('%d/%m')
    except ValueError:
        return ''


def _cliente_nombrado(user, t, original):
    """(cliente, error, opciones): el cliente nombrado con @ o por nombre, entre los que quien pregunta puede ver."""
    from app.services import learnito_conector as con
    cid = p.mencion_id(original)
    if cid:
        c = con._cliente(user, cid)
        return (c, None, []) if c else (None, 'Ese cliente no existe o no es tuyo.', [])
    nombre = p.nombre_despues(t, sorted(FRASES_AVANCE, key=len, reverse=True))
    palabras_nombre = (nombre or '').split()
    while palabras_nombre and palabras_nombre[0] in RELLENO:
        palabras_nombre.pop(0)
    nombre = ' '.join(palabras_nombre) or None
    if not nombre:
        return None, 'Decime de quién, con @ (por ejemplo «avance de @Ana»).', []
    palabras = [w for w in nombre.split() if len(w) >= 2][:3]
    ids = con.people_named(user, palabras, 4)
    if not ids:
        return None, f'No encontré a «{nombre}» entre tus clientes.', []
    clientes = [con._cliente(user, i) for i in ids]
    clientes = [c for c in clientes if c]
    if len(clientes) == 1:
        return clientes[0], None, []
    return None, f'Hay {len(clientes)} con ese nombre. ¿Cuál?', clientes


def _nombre(c):
    return (c.person and c.person.full_name) or c.full_name or f'cliente {c.id}'


def avance(user, t, original):
    c, error, opciones = _cliente_nombrado(user, t, original)
    if opciones:
        raise OpcionesAvance(error, [(_nombre(x), x.id) for x in opciones])
    if error:
        raise HerramientaError(error)
    email = (c.person and c.person.email) or c.email
    exp = _expediente(user, email) if email else None
    if not exp:
        raise HerramientaError(f'{_nombre(c)} no aparece como alumno en la Academia.')
    rec, uso = exp.get('recorrido') or {}, exp.get('uso') or {}
    lineas = []
    if rec:
        lineas.append(f"{_nombre(c)} · {rec.get('programa')}: {rec.get('hechas')} de {rec.get('total')} sesiones")
        for s in rec.get('sesiones') or []:
            if s.get('hecha'):
                lineas.append(f"✓ {str(s.get('nombre')).strip()} ({_dia(s.get('hecha_el'))}"
                              + (f", con {s['con']})" if s.get('con') else ')'))
            elif s.get('proxima'):
                cuando = f", agendada para el {_dia(s['agendada_para'])}" if s.get('agendada_para') else ''
                lineas.append(f"Próxima: {str(s.get('nombre')).strip()}{cuando}")
        atraso = f", {rec['atraso_dias']} días de atraso" if rec.get('atraso_dias') else ''
        pausa = ' · en pausa' if rec.get('en_pausa') else ''
        lineas.append(f"En proceso hace {rec.get('dias_en_proceso')} días (meta {rec.get('meta_dias')}){atraso}{pausa}")
    else:
        lineas.append(f'{_nombre(c)}: no está en un programa con sesiones')
    if uso.get('lecciones_total'):
        lineas.append(f"Lecciones: {uso.get('lecciones_hechas')} de {uso.get('lecciones_total')}")
    if uso.get('franja'):
        lineas.append(f"Pulso: {uso['franja']}, {uso.get('dias_sin_actividad')} días sin actividad"
                      f" (última el {_dia(uso.get('ultima_actividad'))})")
    return '\n'.join(lineas)


class OpcionesAvance(HerramientaError):
    """Más de un cliente con ese nombre: el motor ofrece elegir."""

    def __init__(self, mensaje, opciones):
        super().__init__(mensaje)
        self.opciones = opciones
