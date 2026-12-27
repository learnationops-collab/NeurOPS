"""Asignación: qué horarios ve el lead y a qué closer va cada uno. Port de core/asignacion.js.
Orden: respuestas → regla → prioridad → estrategia de la prioridad → closer por horario.
"""

from app.agendas_v2.nucleo.datos import buscar, closers, es_closer, es_triage, horas_semana, ordenados, sesion_de
from app.agendas_v2.nucleo.catalogos import TZ_DEF
from app.agendas_v2.nucleo.disponibilidad import GENERICA, agenda_opt, ahora_ms, slots_persona
from app.agendas_v2.nucleo.formulario import calificar, grupo_por_reglas
from app.agendas_v2.nucleo.util import js_truthy

DIA = 86400000
# "Llenar en orden": un closer está lleno cuando no le queda ningún horario libre en esta ventana.
# Mientras tenga lugar en los próximos 7 días, el lead ve solo su agenda.
VENTANA_LLENAR_DIAS = 7
# Si en los días del evento no queda ningún horario, se suma un día por vez hasta encontrar uno: el lead
# nunca se queda sin agendar porque la ventana se llenó. Tope de días agregados.
DIAS_EXTRA_MAX = 14


def miembros_validos(d, g):
    if not g:
        return []
    ps = [buscar(d, 'personas', i) for i in g['miembros']]
    # El triage atiende las llamadas del grupo donde lo ponen (es_triage), aunque su rol no sea de closer.
    return [p for p in ps if p and (es_closer(d, p) or es_triage(d, p)) and horas_semana(p) > 0]


def _o(*xs):
    """El `a || b || c` de JS entre números: el primero que no da 0 (ni NaN)."""
    for x in xs:
        if x == x and x != 0:
            return x
    return xs[-1]


def peso_de(g, pid, n):
    """El porcentaje de un closer en una estrategia Distribuida; sin cargar, parte pareja."""
    pesos = (g or {}).get('pesos') or {}
    return pesos[pid] if pid in pesos else 100 / n


def _por_estrategia(estrategia, miembros, slots_de, ahora, carga_de, g=None):
    if estrategia == 'llenar':
        limite = ahora + VENTANA_LLENAR_DIAS * DIA
        elegido, idx = None, -1
        for i, p in enumerate(miembros):
            s = slots_de(p)
            if any(t < limite for t in s):
                elegido, idx = p, i
                break
            if not elegido and s:
                elegido, idx = p, i
        if not elegido:
            return {'slots': [], 'regla': ''}
        return {
            'slots': [{'t': t, 'p': elegido['id']} for t in slots_de(elegido)],
            'regla': elegido['nombre'] + (' (los anteriores están llenos)' if idx else ' hasta llenarse'),
        }
    mapa = {}
    if estrategia == 'horario':
        # Máxima disponibilidad: el lead ve todos los horarios del grupo; cada uno va al primero de la
        # lista que esté libre.
        for p in miembros:
            for t in slots_de(p):
                mapa.setdefault(t, p['id'])
    else:
        # Distribuida: cada horario va a quien está más lejos de su porcentaje (agendas por delante
        # / porcentaje); con 0% solo recibe si nadie más está libre. A igual, a quien tiene más lugar
        # libre; después, el orden de la lista. Sin porcentajes es parejo.
        carga, libres, pos, w = {}, {}, {}, {}
        for i, p in enumerate(miembros):
            carga[p['id']], libres[p['id']], pos[p['id']] = carga_de(p['id']), len(slots_de(p)), i
            w[p['id']] = peso_de(g, p['id'], len(miembros))

        def mejor(a, b):
            za, zb = w[a] <= 0, w[b] <= 0
            if za != zb:
                return 1 if za else -1
            c = carga[a] - carga[b] if za else carga[a] * w[b] - carga[b] * w[a]
            return _o(c, libres[b] - libres[a], pos[a] - pos[b])

        for p in miembros:
            for t in slots_de(p):
                x = mapa.get(t)
                if not x or mejor(p['id'], x) < 0:
                    mapa[t] = p['id']
    slots = [{'t': t, 'p': mapa[t]} for t in sorted(mapa)]
    nombres = [p['nombre'] for p in miembros]
    regla = (
        'Máxima disponibilidad: ' + ' → '.join(nombres)
        if estrategia == 'horario'
        else 'Distribuida entre ' + str(len(miembros))
    )
    return {'slots': slots, 'regla': regla}


def con_minimo(d, g, x, slots_base, en_dia, con_base):
    """Mínimo diario (Santi, 14/11/2026): `g.minimo` = {ps, n}. Los días en que uno de esos closers tiene menos
    de n agendas, sus horarios se suman a los de la estrategia (a igual hora, gana él; entre dos del mínimo, el
    primero de la lista) y se agendan con el evento que abrió el lead (`base`), no con la sesión de la regla.
    Varios closers desde el 21/11/2026 (Mario y Marlon, ADR-W198)."""
    m = g.get('minimo') or {}
    n = m.get('n') or 0
    if n <= 0:
        return x
    mapa = {s['t']: s for s in x['slots']}
    tomados, nombres = set(), []
    for pid in m.get('ps') or []:
        p = buscar(d, 'personas', pid)
        if not p or not (es_closer(d, p) or es_triage(d, p)) or horas_semana(p) <= 0:
            continue
        tz = p.get('tz') or TZ_DEF
        suyos = [t for t in slots_base(p) if t not in tomados and en_dia(p['id'], t, tz) < n]
        if not suyos:
            continue
        nombres.append(p['nombre'])
        for t in suyos:
            mapa[t] = {'t': t, 'p': p['id'], **({'base': True} if con_base else {})}
            tomados.add(t)
    if not nombres:
        return x
    regla = (x['regla'] + ' + ' if x['regla'] else '') + ' y '.join(nombres) + ' hasta ' + str(n) + ' por día'
    return {'slots': [mapa[t] for t in sorted(mapa)], 'regla': regla}


def de_respaldo(d, g):
    """Las personas de respaldo de la estrategia que pueden recibir: atienden llamadas y tienen horario."""
    ps = [buscar(d, 'personas', pid) for pid in ((g or {}).get('respaldo') or {}).get('ps') or []]
    return [p for p in ps if p and (es_closer(d, p) or es_triage(d, p)) and horas_semana(p) > 0]


def con_respaldo(d, g, x, slots_de, mas):
    """«Si ningún horario le sirve» (ADR-W370): `g.respaldo` = {ps}. Los horarios de esas personas que no ofrece
    la estrategia se suman recién cuando el lead toca «Ningún horario me sirve» (`mas`), o si la estrategia no
    tiene ninguno. Van marcados `extra`; si quedaron guardados, `hay_mas` le dice a la página que muestre el link."""
    ps = de_respaldo(d, g)
    if not ps:
        return x
    mapa = {s['t']: s for s in x['slots']}
    extra, nombres = {}, []
    for p in ps:
        suyos = [t for t in slots_de(p) if t not in mapa and t not in extra]
        if suyos:
            nombres.append(p['nombre'])
            extra.update({t: {'t': t, 'p': p['id'], 'extra': True} for t in suyos})
    if not extra:
        return x
    if not mas and x['slots']:
        return {**x, 'hay_mas': True}
    mapa.update(extra)
    regla = (x['regla'] + ' + ' if x['regla'] else '') + ' y '.join(nombres) + ' (ningún horario le sirve)'
    return {'slots': [mapa[t] for t in sorted(mapa)], 'regla': regla}


def asignacion(ctx, d, opts=None):
    """Como _asignacion, con la ventana «N días» exacta: se ofrecen solo esos días aunque tengan pocos horarios
    (ADR-W148). Si el grupo del lead no tiene ningún horario en ellos, se abre un día más (y otro, hasta
    DIAS_EXTRA_MAX) antes de pasar a otro grupo; recién si no hay nada en todos esos días, desborda (y si
    tampoco hay nadie, sigue abriendo días). `dias_extra` dice cuántos se abrieron. La reserva recalcula con
    lo mismo, así que puede tomar un horario de un día abierto así.
    Un evento de persona fija no desborda: su ventana es la que eligió esa persona, sin días extra (ADR-W147)."""
    opts = opts or {}
    ag = ctx.get('ag')
    if not ag or (ag.get('reservas') or {}).get('modo') != 'dias' or js_truthy(ctx.get('persona')):
        return _asignacion(ctx, d, opts)
    n = ag['reservas'].get('n') or 0

    def con(extra, **mas):
        c = {**ctx, 'ag': {**ag, 'reservas': {**ag['reservas'], 'n': n + extra}}} if extra else ctx
        r = _asignacion(c, d, {**opts, **mas})
        return {**r, 'dias_extra': extra} if extra else r

    def con_dias_de_respaldo(r, extra, **mas):
        # Quien está de respaldo no tiene nada libre en esos días: se le abre un día más (y otro), como al grupo
        # (ADR-W671). Así «Ningún horario me sirve» llega a esa persona aunque la ventana sea corta.
        if not r['slots'] or r.get('hay_mas') or any(s.get('extra') for s in r['slots']) or not de_respaldo(d, r.get('grupo')):
            return r
        for dias in range(extra + 1, DIAS_EXTRA_MAX + 1):
            x = con(extra, dias_respaldo=dias - extra, **mas)
            if x.get('hay_mas') or any(s.get('extra') for s in x['slots']):
                return x
        return r

    for extra in range(DIAS_EXTRA_MAX + 1):
        r = con(extra, sin_desborde=True)
        if r.get('url') or r.get('no') or r['slots']:
            return con_dias_de_respaldo(r, extra, sin_desborde=True)
    primero = None
    for extra in range(DIAS_EXTRA_MAX + 1):
        r = con(extra)
        if r['slots']:
            return con_dias_de_respaldo(r, extra)
        primero = primero or r
    return primero


def _asignacion(ctx, d, opts=None):
    """ctx: {preguntas, resp, dur, margen, evento_id, ag, reglas, resto, segmento, persona}. dur y margen son la
    propuesta del evento; cada closer usa lo suyo si lo ajustó (sesion_de).
    opts: {ahora, ocupado(persona_id, t, dur), carga_de(persona_id) → agendas futuras,
           en_semana(persona_id, t, tz) → agendas en la semana de t, en_dia(persona_id, t, tz) → agendas en el
           día de t, prueba, sin_desborde (solo su grupo), mas (tocó «Ningún horario me sirve», ADR-W370),
           dias_respaldo (días que se le suman solo al respaldo, ADR-W671)}
    ctx.base: {evento_id, dur, margen, paso} del evento que abrió el lead si la regla le cambió la sesión.
    Devuelve {nota, grupo, grupo_regla, regla_idx, desborde, slots: [{t, p, base?, extra?}], regla, aviso, hay_mas?}."""
    opts = opts or {}
    ahora = ahora_ms() if opts.get('ahora') is None else opts['ahora']
    ocupado = opts.get('ocupado') or (lambda pid, t, dur: False)
    carga_de = opts.get('carga_de') or (lambda pid: 0)
    en_semana = opts.get('en_semana') or (lambda pid, t, tz: 0)
    en_dia = opts.get('en_dia') or (lambda pid, t, tz: 0)
    resp = ctx.get('resp') or {}
    nota = calificar(ctx.get('preguntas') or [], resp)
    o = agenda_opt(ctx.get('ag'), ctx['dur'])
    memo = {}

    def _slots(p, evento_id, dur0, margen0, oo):
        clave = (p['id'], evento_id, id(oo))
        if clave not in memo:
            dur, margen = sesion_de(p, evento_id, dur0, margen0)
            slots = slots_persona(p, dur, oo, ahora=ahora, ocupado=ocupado, margen=margen)
            # Con tope de llamadas por semana, una semana llena no ofrece horarios (Jean Carlo, 27/10/2026).
            tope = p.get('llamadas_semana') or 0
            if tope:
                tz = p.get('tz') or TZ_DEF
                slots = [t for t in slots if en_semana(p['id'], t, tz) < tope]
            memo[clave] = slots
        return memo[clave]

    def slots_de(p):
        return _slots(p, ctx.get('evento_id'), ctx['dur'], ctx.get('margen'), o)

    # Los días que se le abren solo a quien está de respaldo (con_dias_de_respaldo).
    dr = opts.get('dias_respaldo') or 0
    reservas = (ctx.get('ag') or {}).get('reservas') or {}
    o_resp = agenda_opt({**ctx['ag'], 'reservas': {**reservas, 'n': (reservas.get('n') or 0) + dr}}, ctx['dur']) if dr else o

    def slots_respaldo(p):
        return _slots(p, ctx.get('evento_id'), ctx['dur'], ctx.get('margen'), o_resp)

    # El evento que abrió el lead, cuando la regla le cambió la sesión (C/D → diagnóstica): con ese evento
    # agenda el closer del mínimo diario.
    eb = ctx.get('base')
    o_base = agenda_opt({**ctx['ag'], 'paso': eb['paso']}, eb['dur']) if eb and ctx.get('ag') else o

    def slots_base(p):
        return _slots(p, eb['evento_id'], eb['dur'], eb.get('margen'), o_base) if eb else slots_de(p)

    base = {'nota': nota, 'grupo': None, 'grupo_regla': '', 'regla_idx': None, 'desborde': False, 'aviso': ''}

    if js_truthy(ctx.get('persona')):
        pp = buscar(d, 'personas', ctx['persona'])
        return {**base, 'regla': 'Persona fija', 'slots': [{'t': t, 'p': pp['id']} for t in slots_de(pp)] if pp else []}

    # Ojo: en JS `reglas: []` es verdadero, así que sin reglas igual se va a `resto`.
    if js_truthy(ctx.get('reglas')):
        r = grupo_por_reglas({'reglas': ctx['reglas'], 'resto': ctx.get('resto'), 'preguntas': ctx.get('preguntas') or [],
                              'segmento': ctx.get('segmento')}, resp)
    else:
        r = {'grupo': '', 'regla': None}
    if r.get('url'):
        # La regla manda a otra página: no hay horarios que ofrecer.
        return {**base, 'regla_idx': r['regla'], 'url': r['url'], 'slots': [], 'regla': 'Redirige a ' + r['url']}
    if r.get('no'):
        # La segmentación lo marca como que no califica: no agenda.
        return {**base, 'regla_idx': r['regla'], 'no': True, 'slots': [], 'regla': 'No califica'}
    g0 = buscar(d, 'grupos', r['grupo'])
    res = {**base, 'grupo_regla': g0['id'] if g0 else '', 'regla_idx': r['regla']}

    if g0:
        # Desborde: si la prioridad elegida no tiene closers con lugar, pasa a las siguientes en orden.
        grupos = ordenados(d, 'grupos')
        desde = next(i for i, g in enumerate(grupos) if g['id'] == g0['id'])
        for g in grupos[desde : desde + 1] if opts.get('sin_desborde') else grupos[desde:]:
            miembros = miembros_validos(d, g)
            x = _por_estrategia(g['estrategia'], miembros, slots_de, ahora, carga_de, g) if miembros else {'slots': [], 'regla': ''}
            x = con_minimo(d, g, x, slots_base, en_dia, bool(eb))
            x = con_respaldo(d, g, x, slots_respaldo, opts.get('mas'))
            if x['slots']:
                otro = g['id'] != g0['id']
                return {
                    **res,
                    'grupo': g,
                    'desborde': otro,
                    'slots': x['slots'],
                    'regla': (g0['nombre'] + ' sin lugar → ' if otro else '') + x['regla'],
                    'hay_mas': bool(x.get('hay_mas')),
                }

        if opts.get('sin_desborde'):
            return {**res, 'slots': [], 'regla': 'Sin horarios'}

    todos = [p for p in closers(d) if horas_semana(p) > 0 and not es_triage(d, p)]
    if todos:
        x = _por_estrategia('repartir', todos, slots_de, ahora, carga_de)
        if x['slots']:
            return {
                **res,
                'desborde': bool(g0),
                'slots': x['slots'],
                'regla': (g0['nombre'] + ' sin lugar → ' if g0 else '') + 'Todos los closers',
            }

    if opts.get('prueba'):
        return {
            **res,
            'slots': [{'t': t, 'p': None} for t in slots_persona(GENERICA, ctx['dur'], o, ahora=ahora)],
            'regla': 'Horarios de prueba',
            'aviso': 'Horarios de prueba: cargá horarios en Team.',
        }
    return {**res, 'slots': [], 'regla': 'Sin horarios'}
