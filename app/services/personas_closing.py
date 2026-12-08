"""Las agendas de closing contadas por PERSONA (Mario, 08/12/2026, ADR-W421).

La 1ª llamada, la 2ª y el seguimiento de un mismo lead son varias agendas pero una sola persona. El
dashboard de closers (todos: el de cada closer y el de la dirección) cuenta el embudo, la oferta y el
cierre por persona: se presentó si asistió a alguna llamada, se le presentó la oferta si fue en alguna,
compró si alguna terminó en venta. Lo que es de cada llamada (sus destinos, el show up de 1ª y de 2ª,
el cierre por orden de llamada) sigue contándose por agenda en `comercial_llamadas`.

Cada persona sale como una fila con las mismas claves que leen `_cierres_por_canal` y
`partir_por_canal` (`canal`, `asistio`, `presento`, `post_call`, `no_cerrada`, `descartada`,
`venta_tipo`), así esas cuentas no cambian de fórmula.
"""

CERRO = ('venta', 'sena')


def clave_de(f):
    if f.get('person_uuid'):
        return 'p:' + f['person_uuid']
    if f.get('client_id'):
        return 'c:{}'.format(f['client_id'])
    return 'a:{}'.format(f['id'])


def personas(filas):
    """Una fila por persona, en el orden de su primera agenda."""
    grupos = {}
    for f in sorted(filas, key=lambda f: f.get('fecha') or ''):
        grupos.setdefault(clave_de(f), []).append(f)
    salida = []
    for clave, g in grupos.items():
        venta = next((f for f in g if f['post_call']['key'] == 'venta'), None)
        sena = any(f['post_call']['key'] == 'sena' for f in g)
        asistio = any(f['asistio'] for f in g)
        post = 'venta' if venta else 'sena' if sena else (g[-1]['post_call']['key'])
        salida.append({
            'clave': clave, 'agendas': len(g), 'canal': g[0].get('canal') or 'directa',
            # La fuente de su primera agenda (ADR-W430): el embudo se mira también por fuente.
            'fuente': g[0].get('fuente_tipo'),
            'asistio': asistio,
            'presento': any(f['asistio'] and f['presento'] for f in g),
            'post_call': {'key': post},
            'venta_tipo': venta.get('venta_tipo') if venta else None,
            'no_cerrada': asistio and post not in CERRO,
            'descartada': all(f['descartada'] for f in g),
        })
    return salida


def totales(filas):
    """Las cuentas por persona del bloque: agendadas, se presentaron, presentación, ventas, señas."""
    ps = personas(filas)
    asistieron = [p for p in ps if p['asistio']]
    ventas = [p for p in ps if p['post_call']['key'] == 'venta']
    return {
        'filas': ps,
        'personas': len(ps),
        'asistieron': len(asistieron),
        'presentaciones': sum(1 for p in asistieron if p['presento']),
        'ventas': len(ventas),
        'ventas_completo': sum(1 for p in ventas if p['venta_tipo'] == 'completo'),
        'ventas_split': sum(1 for p in ventas if p['venta_tipo'] != 'completo'),
        'senas': sum(1 for p in ps if p['post_call']['key'] == 'sena'),
        'no_cerradas': sum(1 for p in ps if p['no_cerrada']),
        'descartadas': sum(1 for p in ps if p['descartada']),
    }


def partir_por_fuente(filas):
    """`{fuente: n}` de esas personas. Suman `len(filas)`; sin la marca de fuente, vacío."""
    cuenta = {}
    for p in filas:
        if p.get('fuente'):
            cuenta[p['fuente']] = cuenta.get(p['fuente'], 0) + 1
    return cuenta
