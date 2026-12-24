"""La segunda vuelta del cruce de Diferencias (24/12/2026, ADR-W639): lo que quedó suelto de los dos lados.

`conciliacion_service.emparejar` junta por persona dentro de cada plataforma. Conciliar diciembre a mano
mostró tres casos que esa vuelta no ve, y que acá se resuelven solo entre filas sueltas y sin revisar:
  1. la venta se reportó por una plataforma y entró por otra (Stripe en el reporte, Hotmart en
     bancos): misma persona, a 3 días o menos y con hasta 20 % de diferencia;
  2. pagó con otro correo y el export no trae el nombre: mismo monto al
     centavo y a 12 horas o menos, y solo si de los dos lados no hay otro posible ('monto_hora');
  3. un cobro que paga varias ventas ($500 + $500 en un pago de $1.000). Si las reportó el
     mismo closer en la misma hora y suman justo el cobro, se reparte solo entre ellas ('conjunto'); si la
     suma cierra pero no las reportaron juntas, se propone en la fila (`conjuntos`) y se confirma en Accionar.
Un cobro con nombre o ficha de otra persona no se junta por monto: puede ser de ella.
"""
from datetime import timedelta
from itertools import combinations

from app.services.conciliacion_union import rechazados

CERCA = timedelta(hours=12)
JUNTAS = timedelta(hours=1)      # ventas de un mismo pago: el closer las reporta una detrás de la otra
MAX_JUNTAS = 3
MAX_SUELTAS = 40                 # con más ventas sueltas por cobro no se prueban combinaciones
CENTAVO = 0.005
DIFERENCIA = 0.2


def _otra_persona(v, m):
    """Si el cobro trae datos que dicen que es de otra persona (a la que ya no se pudo emparejar)."""
    if v['palabras'] and m['palabras']:
        return True
    return any(m[k] and v[k] and m[k] != v[k] for k in ('cliente_id', 'persona'))


def cruzar(crudas, cerradas, rango, ventana, porcion):
    """(crudas, conjuntos): las filas (plataforma, venta, cobros, identidad) con lo suelto ya emparejado, y
    {id del cobro: [ventas]} de los pagos que cierran con varias ventas. `cerradas(venta, cobros)` dice si la
    fila ya se revisó (no se toca), `rango(venta, cobro)` es (identidad, qué tan firme es) o None y
    `porcion(cobro, parte)` es el cobro con solo esa parte de su monto."""
    fijas, ventas, cobros = [], {}, {}
    for fila in crudas:
        p, v, ms, _ = fila
        if (v and ms) or cerradas(v, ms):
            fijas.append(fila)
        elif v:
            ventas[v['id']] = (p, v)
        else:
            cobros[ms[0]['id']] = (p, ms[0])
    nuevas = []

    def libre(v, m):
        return m['id'] not in rechazados(v['obj'])

    # 1) La misma persona, en otra plataforma. La fila queda en la del cobro, que es por donde entró.
    opciones = []
    for pv, v in ventas.values():
        for pm, m in cobros.values():
            if pv == pm or abs(m['fecha'] - v['fecha']) > ventana or not libre(v, m):
                continue
            firme, diferencia = rango(v, m), abs(m['bruto'] - v['monto'])
            if firme and diferencia <= max(1.0, DIFERENCIA * v['monto']):
                opciones.append((firme[1], diferencia, abs(m['fecha'] - v['fecha']), v['id'], m['id'], firme[0]))
    for _, _, _, vid, mid, identidad in sorted(opciones):
        if vid in ventas and mid in cobros:
            _, v = ventas.pop(vid)
            p, m = cobros.pop(mid)
            nuevas.append((p, v, [m], identidad))

    # 2) El mismo monto a la misma hora, sin otro candidato de ningún lado.
    parejas = [(vid, mid) for vid, (pv, v) in ventas.items() for mid, (pm, m) in cobros.items()
               if pv == pm and abs(m['bruto'] - v['monto']) < CENTAVO and abs(m['fecha'] - v['fecha']) <= CERCA
               and libre(v, m)]
    for vid, mid in parejas:
        if sum(a == vid for a, _ in parejas) > 1 or sum(b == mid for _, b in parejas) > 1:
            continue
        if _otra_persona(ventas[vid][1], cobros[mid][1]):
            continue
        _, v = ventas.pop(vid)
        p, m = cobros.pop(mid)
        nuevas.append((p, v, [m], 'monto_hora'))

    # 3) Un pago para varias ventas: firme, se reparte; si no, se propone.
    conjuntos = {}
    for mid, (p, m) in list(cobros.items()):
        grupo, firme = _varias_ventas(m, [v for pv, v in ventas.values() if pv == p and libre(v, m)])
        if not grupo:
            continue
        if not firme:
            conjuntos[mid] = grupo
            continue
        del cobros[mid]
        for v in grupo:
            del ventas[v['id']]
            nuevas.append((p, v, [porcion(m, v['monto'] / m['bruto'])], 'conjunto'))
    # Una venta que ya se repartió no se propone para otro cobro.
    conjuntos = {mid: grupo for mid, grupo in conjuntos.items() if all(v['id'] in ventas for v in grupo)}
    sueltas = [(p, v, [], None) for p, v in ventas.values()] + [(p, None, [m], None) for p, m in cobros.values()]
    return fijas + nuevas + sueltas, conjuntos


def _varias_ventas(m, ventas):
    """(ventas, firme): las 2 o 3 ventas cerca del cobro que suman justo su monto, y si es firme (las reportó el
    mismo closer en la misma hora). ([], False) si no hay o si hay más de una forma de sumarlo."""
    cerca = [v for v in ventas if abs(m['fecha'] - v['fecha']) <= CERCA and v['monto'] < m['bruto']]
    if len(cerca) > MAX_SUELTAS:
        return [], False
    grupos = [list(grupo) for n in range(2, MAX_JUNTAS + 1) for grupo in combinations(cerca, n)
              if abs(sum(v['monto'] for v in grupo) - m['bruto']) < CENTAVO]
    if len(grupos) != 1:
        return [], False
    fechas = [v['fecha'] for v in grupos[0]]
    firme = max(fechas) - min(fechas) <= JUNTAS and len({v['obj'].email_vendedor for v in grupos[0]}) == 1
    return grupos[0], firme
