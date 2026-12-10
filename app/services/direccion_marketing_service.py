"""Dirección comercial › Analizar › Marketing (ADR-W360): el marketing del período para la dirección, en una pantalla.

No cuenta nada nuevo: reordena lo que ya calcula Marketing (`anuncios_service.tablero`, `fuentes_service`) para leerlo de
un vistazo (embudo con costo por paso, palabras clave, talleres frío contra caliente y costo por lead por día). Las
listas de cada cifra son las de `fuentes_registros_service` (las mismas que abre Marketing), así suman exacto.
"""
from collections import defaultdict
from datetime import date, timedelta

from app.models.workshop import WorkshopEvent
from app.services import anuncios_service, claves_avance_service, fuentes_registros_service, verificacion_meta
from app.services.marketing_formulas import dividir

# Lo que la pantalla lee de cada fuente (el resto del tablero no viaja).
_CIFRAS_FUENTE = ('key', 'label', 'leads', 'agendas', 'agendas_alta', 'show_up', 'reportadas', 'ventas', 'ventas_asistieron',
                  'clientes_nuevos', 'new_cash', 'cash_total', 'gasto', 'cpl', 'costo_agenda', 'costo_show', 'costo_venta', 'cac',
                  'roas_new_cash', 'roas_total', 'pct_show_up', 'pct_show_venta')
_CIFRAS_CLAVE = ('clave', 'nombre', 'entrantes', 'calificados', 'pct_calificados', 'agendas', 'ventas', 'new_cash', 'gasto',
                 'cpl', 'cpl_calificado', 'costo_agenda', 'costo_venta', 'roas_new_cash', 'avance', 'paises', 'pct_link')
TIPOS_TALLER = (('frio', 'Frío'), ('caliente', 'Caliente'), (None, 'Sin tipo'))


def _talleres(desde, hasta):
    """Los talleres del período por tipo (frío / caliente / sin tipo): inversión, agendas, show up, ventas, cash y ROAS.
    Son las columnas guardadas de cada taller (las de Workshop › Talleres), sumadas."""
    eventos = WorkshopEvent.query.filter(WorkshopEvent.date >= desde, WorkshopEvent.date <= hasta) \
        .order_by(WorkshopEvent.date).all()
    por_tipo = defaultdict(list)
    for e in eventos:
        por_tipo[e.tipo if e.tipo in ('frio', 'caliente') else None].append(e)
    salida = []
    for tipo, label in TIPOS_TALLER:
        lista = por_tipo.get(tipo, [])
        if tipo is None and not lista:
            continue
        inversion = sum(e.inversion_real or 0.0 for e in lista)
        cash = sum(e.cash_collected or 0.0 for e in lista)
        agendas = sum(e.agendas_exitosas or 0 for e in lista)
        show = sum(e.show_up_sales_call or 0 for e in lista)
        ventas = sum(e.sales or 0 for e in lista)
        salida.append({
            'tipo': tipo or 'sin', 'label': label, 'talleres': len(lista), 'inversion': round(inversion, 2),
            'agendas': agendas, 'show_up': show, 'ventas': ventas, 'cash': round(cash, 2),
            'pct_show_up': dividir(show * 100, agendas, 1), 'roas': dividir(cash, inversion, 2) if inversion else None,
            'filas': [{'id': str(e.id), 'taller': e.name, 'fecha': e.date.isoformat(), 'inversion': round(e.inversion_real or 0.0, 2),
                       'agendas': e.agendas_exitosas or 0, 'show_up': e.show_up_sales_call or 0, 'ventas': e.sales or 0,
                       'cash': round(e.cash_collected or 0.0, 2), 'roas': round(e.roas, 2) if e.inversion_real else None}
                      for e in lista],
        })
    return salida


def _serie(filas, embudos, desde, hasta):
    """Por día: leads y gasto de Setting y su costo por lead (los vacíos en cero: un día sin leads también es un dato)."""
    leads, gasto = defaultdict(int), defaultdict(float)
    for f in filas:
        if f['archivado'] or f['clave'] is None:
            continue
        for dia, valores in f['dias'].items():
            leads[dia] += valores[0]
    for e in embudos:
        if e.get('embudo') == 'setting':
            for dia, monto in (e.get('dias') or {}).items():
                gasto[dia] += monto
    salida, dia = [], desde
    while dia <= hasta:
        k = dia.isoformat()
        salida.append({'dia': k, 'leads': leads[k], 'gasto': round(gasto[k], 2),
                       'cpl': round(gasto[k] / leads[k], 2) if leads[k] and gasto[k] else None})
        dia += timedelta(days=1)
    return salida


def resumen(desde: date, hasta: date):
    tablero = anuncios_service.tablero(desde, hasta, detalle=True)
    # Hasta dónde avanza la conversación y de qué países agendan, por palabra (ADR-W372).
    claves_avance_service.por_clave(tablero['filas'])
    filas = [f for f in tablero['filas'] if not f['archivado']]
    fuentes = {f['key']: {k: f.get(k) for k in _CIFRAS_FUENTE} for f in tablero['fuentes']['fuentes']}
    # Calificados de Setting: los de las palabras clave que cuentan como leads (sin las archivadas), como los leads de la fuente.
    fuentes['setting']['calificados'] = sum(f['calificados'] for f in filas)
    # Cada palabra con su verificación contra Meta (ADR-W489): si no cuadra, sus costos no se leen como ciertos.
    verificacion_meta.anotar(tablero, desde, hasta)
    claves = [{k: f.get(k) for k in _CIFRAS_CLAVE + ('verificacion',)} for f in filas if f['clave'] is not None]
    return {
        'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'moneda': tablero['moneda'],
        'base': tablero['fuentes']['base'],
        'fuentes': fuentes,
        'claves': claves,
        'talleres': _talleres(desde, hasta),
        'serie': _serie(tablero['filas'], tablero['embudos'], desde, hasta),
        'verificacion': tablero.get('verificacion'),
    }


def registros(fuente, metrica, desde, hasta, clave=None):
    """La lista de una cifra (`fuentes_registros_service`), acotada a una palabra clave si viene `clave`."""
    return fuentes_registros_service.registros(fuente, metrica, desde, hasta, clave=clave)
