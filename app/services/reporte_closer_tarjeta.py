"""Geometría del embudo de la tarjeta del closer (ADR-W436): un solo trazo que se angosta de etapa en etapa.

Se calcula acá y no en la plantilla: Jinja no es lugar para aritmética de puntos."""

ANCHO, BLOQUE, PUENTE = 676, 106, 84
ARRIBA, ALTO = 34, 150
MIN_ALTO = 10


def embudo(etapas, caidas):
    """`etapas`: [(rótulo, valor, nota)]; `caidas`: por cada puente, lista de textos de lo que se cayó.
    Devuelve {ancho, alto, path, etapas:[{x, cx, y, l, v, nota}], puentes:[{cx, pct, caidas}]}."""
    tope = max([v for _, v, _ in etapas] + [1])
    cy = ARRIBA + ALTO / 2
    arriba, abajo, salida, puentes = [], [], [], []
    for i, (rotulo, valor, nota) in enumerate(etapas):
        x = i * (BLOQUE + PUENTE)
        h = max(MIN_ALTO, ALTO * valor / tope)
        arriba += [(x, cy - h / 2), (x + BLOQUE, cy - h / 2)]
        abajo += [(x, cy + h / 2), (x + BLOQUE, cy + h / 2)]
        salida.append({'x': x, 'cx': x + BLOQUE / 2, 'y': cy, 'l': rotulo, 'v': valor, 'nota': nota})
        if i:
            antes = etapas[i - 1][1]
            puentes.append({'cx': x - PUENTE / 2, 'pct': round(valor / antes * 100) if antes else None,
                            'caidas': caidas[i - 1] if i - 1 < len(caidas) else []})
    puntos = arriba + abajo[::-1]
    path = 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in puntos) + ' Z'
    return {'ancho': ANCHO, 'alto': ARRIBA + ALTO + 62, 'cy': cy, 'path': path, 'etapas': salida, 'puentes': puentes,
            'pie': ARRIBA + ALTO + 22}
