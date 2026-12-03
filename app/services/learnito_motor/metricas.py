"""Las métricas del Dashboard comercial desde Learnito, sin IA (ADR-W330).

Learnito da el MISMO número que la pantalla: llama a `comercial_analitica.resumen` (Analizar › Dashboard) y a
`comparativas` (el ranking), con el alcance de `api/comercial.alcance_de` (un closer o un setter ven lo suyo; la
dirección, el equipo o a quien nombre) y el período con las mismas claves que el header del tablero.
"""
import re
import time
from datetime import date, timedelta

from app.services.copiloto_herramientas import HerramientaError
from app.services.learnito_motor.metricas_dic import METRICAS, RANKING

VIGENCIA = 300
_cache = {}
MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
         'noviembre', 'diciembre']
ETIQUETAS = {'hoy': 'Hoy', 'ayer': 'Ayer', '7d': 'Últimos 7 días', '30d': 'Últimos 30 días', 'mes': 'Este mes',
             'mes_pasado': 'Mes pasado', '90': 'Últimos 90 días'}


def _contiene(t, frase):
    return re.search(rf'(^|\s){re.escape(frase)}(\s|$)', t) is not None


def detectar(t):
    """[(largo, métrica)] que nombra la frase. Si una frase hallada está dentro de otra más larga («close rate»
    dentro de «close rate real»), cuenta solo la larga."""
    halladas = []
    for m in METRICAS:
        frases = [f for f in m[6] if _contiene(t, f)]
        if frases:
            halladas.append((max(frases, key=len), m))
    todas = [f for f, _ in halladas]
    return [(len(f), m) for f, m in halladas if not any(f != g and f in g for g in todas)]


def _periodo(t):
    """(clave del header, inicio, fin, etiqueta). Sin período dicho: este mes, como el tablero."""
    for i, mes in enumerate(MESES):
        if _contiene(t, mes):
            hoy = date.today()
            anio = hoy.year if i + 1 <= hoy.month else hoy.year - 1
            fin = date(anio + (i == 11), (i + 1) % 12 + 1, 1)
            return 'custom', date(anio, i + 1, 1).isoformat(), (fin - timedelta(days=1)).isoformat(), \
                f'{mes.capitalize()} {anio}'
    reglas = [('mes pasado', 'mes_pasado'), ('ultimo mes', '30d'), ('30 dias', '30d'), ('90 dias', '90'),
              ('trimestre', '90'), ('semana', '7d'), ('7 dias', '7d'), ('ayer', 'ayer'), ('hoy', 'hoy')]
    for frase, clave in reglas:
        if frase in t:
            return clave, None, None, ETIQUETAS[clave]
    return 'mes', None, None, ETIQUETAS['mes']


def _guardado(clave, calcular):
    ahora = time.monotonic()
    if clave in _cache and ahora - _cache[clave][0] < VIGENCIA:
        return _cache[clave][1]
    valor = calcular()
    _cache[clave] = (ahora, valor)
    if len(_cache) > 200:
        _cache.pop(next(iter(_cache)))
    return valor


def _valor(datos, ruta):
    v = datos
    for parte in ruta.split('.'):
        v = v.get(parte) if isinstance(v, dict) else None
    return v


def _fmt(v, formato):
    if v is None:
        return 'sin datos'
    if formato == 'pct':
        return f'{float(v):.1f} %'.replace('.', ',')
    if formato == 'plata':
        return 'US$ ' + f'{float(v):,.0f}'.replace(',', '.')
    return f'{int(v):,}'.replace(',', '.')


def _cambio(actual, previo, formato):
    if actual is None or previo is None:
        return ''
    if formato == 'pct':
        d = float(actual) - float(previo)
        return f" ({'+' if d >= 0 else ''}{d:.1f} pts)".replace('.', ',')
    if not previo:
        return ''
    d = (float(actual) - float(previo)) / float(previo) * 100
    return f" ({'+' if d >= 0 else ''}{d:.0f} %)"


def _miembro(user, t, original, rol_pedido):
    """(id, nombre) de la persona del equipo nombrada, solo para quien puede elegir (la dirección)."""
    from app.models import User
    m = re.search(r'@\[([^\],]+),\s*equipo\s*(\d+)\]', original or '')
    if m:
        return int(m.group(2)), m.group(1).strip()
    # «mi show up» de alguien de la dirección que también atiende agendas: el suyo, no el del equipo.
    if re.search(r'\b(mi|mis|yo|tengo|llevo|hice|cerre)\b', t):
        return user.id, user.username
    from app.services.learnito_motor.parametros import plano
    for u in User.query.filter(User.is_active.is_(True), User.role.in_(('closer', 'setter', 'triage'))).all():
        primero = plano(u.username or '').split(' ')[0]
        if len(primero) >= 3 and _contiene(t, primero):
            return u.id, u.username
    return None, None


def _alcance(user, t, original, metricas):
    """(rol, miembro_id, nombre, puede_elegir) con la regla del tablero (`alcance_de`)."""
    from app.api.comercial import alcance_de
    from app.services.comercial_service import ROL_CLOSERS, ROL_SETTERS
    roles = {m[1] for m in metricas}
    pedido = ROL_SETTERS if ('setter' in t or roles == {ROL_SETTERS}) else ROL_CLOSERS
    miembro_id, nombre = _miembro(user, t, original, pedido)
    if miembro_id:
        from app.models import User
        u = User.query.get(miembro_id)
        if u is not None and u.role == 'setter':
            pedido = ROL_SETTERS
    rol, miembro_id, puede = alcance_de(user, pedido, miembro_id or 'all')
    return rol, miembro_id, (nombre if puede else None), puede


def _rangos(clave, ini, fin):
    from app.services.comercial_service import ComercialService
    start, end = ComercialService.rango(clave, ini, fin)
    prev_start, prev_end = ComercialService.rango_comparado(start, end, 'prev')
    return start, end, prev_start, prev_end


def _estados(datos):
    est = (datos.get('actual') or {}).get('estados') or []
    return [f"{e.get('label')}: {e.get('n')}" for e in est]


def _numeros(user, t, original, halladas):
    from app.services import comercial_analitica as analitica
    metricas = [m for _, m in halladas]
    rol, miembro_id, nombre, puede = _alcance(user, t, original, metricas)
    propias = [m for m in metricas if m[1] == rol]
    if not propias:
        otro = 'closers' if rol != 'closers' else 'setters'
        raise HerramientaError(f"«{metricas[0][3]}» es del tablero de los {otro}; vos ves el de los {rol}.")
    # Si una frase calzó en los dos tableros (show up, comisión), queda la del rol que corresponde.
    vistas, salida = set(), []
    clave, ini, fin, etiqueta = _periodo(t)
    start, end, ps, pe = _rangos(clave, ini, fin)
    datos = _guardado(('res', rol, miembro_id, start, end),
                      lambda: analitica.resumen(rol, start, end, ps, pe, miembro_id))
    quien = nombre or ('Tus números' if not puede else 'Todo el equipo')
    for m in propias:
        if m[0] in vistas:
            continue
        vistas.add(m[0])
        if m[4] == 'estados':
            salida.append(f"{m[3]}: " + ' · '.join(_estados(datos)))
            continue
        actual = _valor(datos, m[2])
        previo = _valor({**datos, 'actual': datos.get('previo') or {}}, m[2]) if m[2].startswith('actual.') else None
        linea = f"{m[3]}: {_fmt(actual, m[4])}{_cambio(actual, previo, m[4])}"
        if m[7] and actual is not None:
            linea += f" · {m[7](datos.get('actual') or {})}"
        salida.append(linea)
    cab = f"{quien} · {etiqueta}" + (f" ({start:%d/%m}–{end:%d/%m})" if clave == 'custom' else '')
    return '\n'.join([cab, *salida, 'Entre paréntesis, el cambio contra el período anterior. Los mismos números que '
                                     'Analizar › Dashboard.'])


def _ranking(user, t, original, halladas):
    from app.api.comercial import ROLES_DIRECCION
    from app.models.user import ROLE_CLOSER, ROLE_SETTER
    from app.services import comercial_analitica as analitica
    if user.role not in ROLES_DIRECCION + (ROLE_CLOSER, ROLE_SETTER):
        raise HerramientaError('Las Comparativas las ven la dirección, los closers y los setters.')
    metricas = [m for _, m in halladas]
    rol, yo, _, _ = _alcance(user, t, original, metricas)
    m = next((x for x in metricas if x[1] == rol and x[5]), None)
    if not m:
        raise HerramientaError(f"«{metricas[0][3]}» no está en las Comparativas de los {rol}.")
    clave, ini, fin, etiqueta = _periodo(t)
    start, end, ps, pe = _rangos(clave, ini, fin)
    datos = _guardado(('comp', rol, start, end), lambda: analitica.comparativas(rol, start, end, ps, pe))
    filas = [f for f in datos.get('filas') or [] if f.get(m[5]) is not None]
    filas.sort(key=lambda f: f[m[5]], reverse=not _contiene(t, 'el peor'))
    lineas = [f"{m[3]} por {'closer' if rol == 'closers' else 'setter'} · {etiqueta}"]
    for i, f in enumerate(filas, 1):
        marca = ' ← vos' if f.get('id') == getattr(user, 'id', None) else ''
        lineas.append(f"{i}. {f.get('nombre')}: {_fmt(f[m[5]], m[4])}{marca}")
    equipo = (datos.get('equipo') or {}).get(m[5])
    if equipo is not None:
        lineas.append(f"Equipo: {_fmt(equipo, m[4])}")
    lineas.append('Los mismos números que Analizar › Comparativas.')
    return '\n'.join(lineas)


def _lista(user):
    from app.api.comercial import alcance_de
    rol, _, _ = alcance_de(user, None, None)
    roles = {rol} if user.role in ('closer', 'setter', 'triage') else {'closers', 'setters'}
    nombres = sorted({m[3] for m in METRICAS if m[1] in roles})
    return '\n'.join(['Métricas del Dashboard comercial que te respondo sin IA', *nombres,
                      'Sumá el período («mes pasado», «semana», «noviembre») o «ranking» para verlas por persona.'])


def responder(user, t, original):
    from app.api.comercial import ROLES_CON_ACCESO
    if user.role not in ROLES_CON_ACCESO:
        raise HerramientaError('Las métricas del Dashboard comercial las ven la dirección, los closers, los setters '
                               'y el triage.')
    halladas = detectar(t)
    if not halladas:
        return _lista(user)
    halladas.sort(key=lambda x: -x[0])
    if any(_contiene(t, r) or r in t for r in RANKING):
        return _ranking(user, t, original, halladas)
    return _numeros(user, t, original, halladas)
