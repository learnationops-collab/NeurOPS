"""Habilidad de Learnito: el rendimiento de los anuncios de Setting, con las mismas cuentas del tablero de Marketing
(`anuncios_service.tablero`). El motor de tablas mide una fuente por plan y el costo por resultado cruza dos (gasto de
Meta ÷ entrantes, agendas o ventas), así que el planificador no lo podía armar.
"""
from datetime import date, timedelta

from app.models.user import ROLE_ADMIN, ROLE_DIRECTOR_MARKETING

ORDENES = {
    'costo_agenda': ('costo_agenda', 'costo por agenda'),
    'cpl': ('cpl', 'costo por lead'),
    'cpl_calificado': ('cpl_calificado', 'costo por calificado'),
    'costo_venta': ('costo_venta', 'costo por venta'),
    'roas': ('roas', 'ROAS'),
    'gasto': ('gasto', 'gasto'),
}
MAX_FILAS = 15


def _usd(n):
    return '—' if n is None else 'US$' + f'{float(n):,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')


def _linea(f):
    activos = f['meta']['activos']
    nombres = ', '.join(f['meta']['nombres'][:3])
    return (f"{f['nombre']}{f' ({activos} activos en Meta: {nombres})' if activos else ' (sin anuncios activos)'}: "
            f"gasto {_usd(f['gasto'])} · {f['entrantes']} leads, CPL {_usd(f.get('cpl'))} · "
            f"{f['calificados']} calificados, {_usd(f.get('cpl_calificado'))} c/u · "
            f"{f['agendas']} agendas, {_usd(f.get('costo_agenda'))} c/u · "
            f"{f['ventas']} ventas, {_usd(f.get('costo_venta'))} c/u · ROAS {f.get('roas') if f.get('roas') is not None else '—'}")


def rendimiento_anuncios(user, dias=7, orden='costo_agenda', solo_activos=True):
    """Los anuncios (palabras clave de Setting) con gasto en los últimos `dias`, del mejor al peor según `orden`."""
    from app.services import anuncios_service
    from app.services.habilidades import HabilidadError, _entero
    if getattr(user, 'role', None) not in (ROLE_ADMIN, ROLE_DIRECTOR_MARKETING):
        raise HabilidadError('El rendimiento de los anuncios lo ven solo la dirección y Marketing.')
    dias = _entero(dias, 7, 1, 400, 'dias')
    clave, nombre_orden = ORDENES.get(str(orden or 'costo_agenda'), ORDENES['costo_agenda'])
    hasta = date.today()
    desde = hasta - timedelta(days=dias - 1)
    t = anuncios_service.tablero(desde, hasta)
    filas = [f for f in t['filas'] if f['clave'] and f['gasto'] > 0]
    if solo_activos in (True, 'true', 'si', 1, None):
        filas = [f for f in filas if f['meta']['activos']] or filas
    if not filas:
        return f'Ningún anuncio gastó en los últimos {dias} días ({desde:%d/%m} al {hasta:%d/%m}).'
    mayor_mejor = clave in ('roas', 'gasto')
    con_dato = sorted((f for f in filas if f.get(clave) is not None), key=lambda f: f[clave], reverse=mayor_mejor)
    sin_dato = sorted((f for f in filas if f.get(clave) is None), key=lambda f: -f['gasto'])
    tot = t['totales']
    lineas = [f'Anuncios de Setting del {desde:%d/%m} al {hasta:%d/%m} ({dias} días), del mejor al peor por {nombre_orden}. '
              'Mismas cuentas que el tablero de Marketing; gasto de Meta en USD.',
              f"Total: gasto {_usd(tot['gasto'])} · {tot['entrantes']} leads, CPL {_usd(tot.get('cpl'))} · "
              f"{tot['agendas']} agendas, {_usd(tot.get('costo_agenda'))} c/u · {tot['ventas']} ventas · ROAS {tot.get('roas') or '—'}"]
    lineas += [f'{i}. {_linea(f)}' for i, f in enumerate(con_dato[:MAX_FILAS], 1)]
    if sin_dato:
        lineas.append(f'Gastaron sin conseguir ninguna ({nombre_orden} sin dato):')
        lineas += [f'- {_linea(f)}' for f in sin_dato[:MAX_FILAS]]
    if len(con_dato) > MAX_FILAS:
        lineas.append(f'… y {len(con_dato) - MAX_FILAS} más.')
    if (tot['agendas'] or 0) < 20:
        lineas.append('Aviso: pocas agendas en el período; un par de agendas mueve mucho el costo. Mirá también el CPL.')
    return '\n'.join(lineas)
