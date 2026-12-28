"""El mapa de un flujo (ADR-W688): de qué salida cuelga cada mensaje y a quién le llega por eso.

Trabaja sobre los pasos del editor (dicts con `id`, `de`, `bt`, `a`, `av`, `fijo`), sin tocar la base. Una salida es
«sig» (sigue a los mismos), «no» (los que no respondieron) o el id de un botón de respuesta (los que lo tocaron). El
editor (`pages/workshop/broadcasts/arbol.js`) hace la misma cuenta mientras se arrastra: si cambia una, cambia la otra.
"""
SIG, NO = 'sig', 'no'


def respuestas(paso):
    return [b for b in paso.get('bt') or [] if b.get('tipo') == 'resp']


def _cuelga(pasos, id_, salida):
    return next((p for p in pasos if p.get('de') and p['de']['p'] == id_ and p['de']['b'] == salida), None)


def _limpiar(pasos):
    """Las salidas que ya no existen: un botón quitado pasa a «sig»; un mensaje quitado deja suelto al que colgaba."""
    por_id = {p['id']: p for p in pasos}
    for p in pasos:
        de = p.get('de')
        if not de:
            continue
        padre = por_id.get(de.get('p'))
        if padre is None or padre is p:
            p['de'] = None
        elif de.get('b') not in (SIG, NO):
            if not any(b['id'] == de.get('b') for b in respuestas(padre)):
                p['de'] = {'p': padre['id'], 'b': SIG}
        elif de['b'] == NO and not respuestas(padre):
            p['de'] = {'p': padre['id'], 'b': SIG}


def _una_por_salida(pasos):
    """Una salida lleva a un solo mensaje, y hay un solo primero: lo que sobra va al final de esa cadena."""
    toma = {}

    def cola(p):
        while f"{p['id']}|{SIG}" in toma and toma[f"{p['id']}|{SIG}"] is not p:
            p = toma[f"{p['id']}|{SIG}"]
        return p

    for p in pasos:
        clave = f"{p['de']['p']}|{p['de']['b']}" if p.get('de') else 'ini'
        if clave not in toma:
            toma[clave] = p
            continue
        ultimo = cola(toma[clave])
        if ultimo is p:
            continue
        p['de'] = {'p': ultimo['id'], 'b': SIG}
        toma[f"{ultimo['id']}|{SIG}"] = p
    if 'ini' not in toma and pasos:
        pasos[0]['de'] = None
        toma['ini'] = pasos[0]
    return toma.get('ini')


def normalizar(pasos):
    """Deja el mapa sin sueltos ni vueltas, y en cada paso a quién le llega (`a`, `av`). Uno `fijo` conserva lo suyo."""
    _limpiar(pasos)
    primero, vistos = _una_por_salida(pasos), set()

    def bajar(p, a, av):
        while p is not None and p['id'] not in vistos:
            vistos.add(p['id'])
            if p.get('fijo'):
                a, av = p.get('a') or 'todos', p.get('av') or ''
            p['a'], p['av'] = a, av
            for b in respuestas(p):
                bajar(_cuelga(pasos, p['id'], b['id']), 'tocaron', b.get('t') or '')
            bajar(_cuelga(pasos, p['id'], NO), 'no', '')
            p = _cuelga(pasos, p['id'], SIG)

    bajar(primero, 'todos', '')
    for p in pasos:
        if p['id'] in vistos:
            continue
        ultimo = primero
        while (siguiente := _cuelga(pasos, ultimo['id'], SIG)) is not None and siguiente['id'] in vistos and siguiente is not ultimo:
            ultimo = siguiente
        p['de'] = {'p': ultimo['id'], 'b': SIG}
        bajar(p, ultimo['a'], ultimo['av'])
    return pasos


def inferir(pasos):
    """El mapa de un flujo de antes, que solo decía a quién iba cada paso. `pasos` ya viene en el orden en que salen. El
    que no se explica por ningún botón del flujo (p. ej. los que tocaron la invitación de la campaña) queda `fijo`."""
    pedido = {p['id']: (p['a'], p.get('av') or '') for p in pasos}
    ultimos = {}
    for i, p in enumerate(pasos):
        clave = pedido[p['id']]
        if clave in ultimos:
            p['de'] = {'p': ultimos[clave]['id'], 'b': SIG}
        elif not i:
            p['de'] = None
        else:
            antes = reversed(pasos[:i])
            if clave[0] == 'tocaron':
                dueno = next(((q, b) for q in antes for b in respuestas(q) if b['t'] == clave[1]), None)
                p['de'] = {'p': dueno[0]['id'], 'b': dueno[1]['id']} if dueno else {'p': pasos[i - 1]['id'], 'b': SIG}
            elif clave[0] == 'no':
                dueno = next((q for q in antes if respuestas(q)), None)
                p['de'] = {'p': dueno['id'], 'b': NO} if dueno else {'p': pasos[i - 1]['id'], 'b': SIG}
            else:
                p['de'] = {'p': pasos[i - 1]['id'], 'b': SIG}
        ultimos[clave] = p
    normalizar(pasos)
    # Lo que el mapa no explica se fija y se vuelve a bajar, de a uno y en orden: los que lo siguen lo heredan.
    for p in pasos:
        if (p['a'], p['av']) != pedido[p['id']]:
            p['a'], p['av'] = pedido[p['id']]
            p['fijo'] = True
            normalizar(pasos)
    return pasos
