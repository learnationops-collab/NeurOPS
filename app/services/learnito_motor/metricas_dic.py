"""El diccionario de métricas del Dashboard comercial para el motor de Learnito (ADR-W330).

Cada métrica dice de dónde sale el número en el resultado de `comercial_analitica.resumen` (la misma cuenta que
Analizar › Dashboard, así que Learnito da el mismo número que la pantalla), su clave en `comparativas` (para el
ranking, si la tiene), su formato y las frases con que se pide (texto plano, sin tildes).
Para sumar una: una entrada acá. `rol` es el tablero: closers o setters.
"""
from app.services.comercial_service import ROL_CLOSERS, ROL_SETTERS

# (clave, rol, ruta en el resumen, nombre, formato, clave en comparativas, frases, detalle)
# `detalle` es una función opcional del bloque `actual` que devuelve la cuenta («34 de 74 agendas»).
METRICAS = [
    # Closers
    ('show_up', ROL_CLOSERS, 'actual.show_up', 'Show up', 'pct', 'show_up',
     ['show up', 'showup', 'asistencia', 'tasa de asistencia', 'show rate'],
     lambda a: f"{a.get('asistieron')} de {a.get('base_show_up') or a.get('realizadas')} agendas"),
    ('close_rate_real', ROL_CLOSERS, 'actual.close_rate_real', 'Close rate real', 'pct', None,
     ['close rate real', 'cierre real'], None),
    ('close_presentacion', ROL_CLOSERS, 'actual.close_presentacion', 'Close rate por presentación', 'pct',
     'close_presentacion', ['cierre por presentacion', 'close rate por presentacion'], None),
    ('close_rate', ROL_CLOSERS, 'actual.close_rate', 'Close rate por llamada', 'pct', 'close_rate',
     ['close rate', 'closerate', 'tasa de cierre', 'porcentaje de cierre', 'cierre por llamada', 'mi cierre',
      'cierre del mes', 'cierre de la semana'],
     lambda a: f"{a.get('cerradas')} ventas de {a.get('asistieron')} que asistieron"),
    ('presentacion_rate', ROL_CLOSERS, 'actual.presentacion_rate', 'Tasa de presentación (pitch)', 'pct', None,
     ['pitch', 'tasa de presentacion', 'pitch rate'],
     lambda a: f"{a.get('presentaciones')} presentaciones"),
    ('cash_bruto', ROL_CLOSERS, 'actual.cash', 'Cash collected bruto', 'plata', None,
     ['cash bruto', 'cobrado bruto'], None),
    ('cash_neto', ROL_CLOSERS, 'actual.cash_neto', 'Cash collected', 'plata', 'cash',
     ['cash', 'cash collected', 'cash neto', 'cobrado', 'cuanto cobre', 'facturacion', 'cuanto facture'], None),
    ('ticket', ROL_CLOSERS, 'actual.ticket_neto', 'Ticket promedio', 'plata', 'ticket',
     ['ticket', 'ticket promedio'], None),
    ('ventas_cerradas', ROL_CLOSERS, 'actual.ventas', 'Ventas cerradas', 'num', 'ventas',
     ['ventas cerradas', 'cuantas ventas cerre', 'cuantas ventas hice', 'cuantas ventas tengo'], None),
    ('clientes_nuevos', ROL_CLOSERS, 'actual.clientes_nuevos', 'Clientes nuevos', 'num', None,
     ['clientes nuevos'], None),
    ('senas', ROL_CLOSERS, 'actual.senas.total', 'Señas', 'num', 'senas_cierre',
     ['senas', 'cuantas senas'],
     lambda a: (f"{(a.get('senas') or {}).get('completo')} a pago completo, "
                f"{(a.get('senas') or {}).get('espera')} en espera, {(a.get('senas') or {}).get('caida')} caídas")),
    ('senas_conversion', ROL_CLOSERS, 'actual.senas.conversion', 'Conversión de señas', 'pct', 'senas_conversion',
     ['conversion de senas', 'senas convertidas'], None),
    ('comision_closer', ROL_CLOSERS, 'actual.comision', 'Comisión', 'plata', 'comision',
     ['comision', 'mi comision', 'cuanto gane', 'cuanto llevo ganado'], None),
    ('cac', ROL_CLOSERS, 'adquisicion.actual.cac', 'CAC', 'plata', None,
     ['cac', 'costo de adquisicion'],
     None),
    ('por_cobrar', ROL_CLOSERS, 'por_cobrar.total', 'Por cobrar', 'plata', None,
     ['por cobrar', 'cartera por cobrar', 'cuanto falta cobrar'], None),
    ('no_show', ROL_CLOSERS, None, 'Agendas por estado', 'estados', None,
     ['no show', 'no shows', 'cancelaciones', 'reprogramaciones', 'sin reportar', 'estados de las agendas'], None),
    # Setters
    ('entrantes', ROL_SETTERS, 'actual.entrantes', 'Entrantes', 'num', 'entrantes',
     ['entrantes', 'leads entrantes', 'mensajes nuevos'], None),
    ('cualificados', ROL_SETTERS, 'actual.cualificados', 'Cualificados', 'num', None,
     ['cuantos cualificados', 'cuantos calificados'], None),
    ('cualificacion', ROL_SETTERS, 'actual.cualificacion', 'Cualificación', 'pct', 'cualificacion',
     ['cualificacion', 'calificacion', 'tasa de cualificacion', 'cualificados', 'calificados'],
     lambda a: f"{a.get('cualificados')} de {a.get('entrantes')} entrantes"),
    ('respuesta_aperturas', ROL_SETTERS, 'actual.respuesta_aperturas', 'Respuesta de aperturas', 'pct',
     'respuesta_aperturas', ['respuesta de aperturas', 'respuesta a aperturas', 'resp aperturas'], None),
    ('apertura', ROL_SETTERS, 'actual.apertura', 'Apertura', 'pct', 'apertura',
     ['apertura', 'tasa de apertura', 'aperturas'], lambda a: f"{a.get('aperturas')} aperturas"),
    ('conv_cualificados', ROL_SETTERS, 'actual.conv_cualificados', 'De cualificado a agenda', 'pct', None,
     ['de cualificado a agenda', 'cualificado a agenda', 'cualificados a agenda'], None),
    ('conv_link', ROL_SETTERS, 'actual.conv_link', 'De link a agenda', 'pct', None,
     ['de link a agenda', 'link a agenda'], None),
    ('conversion', ROL_SETTERS, 'actual.conversion', 'Conversión final', 'pct', 'conversion',
     ['conversion final', 'conv final', 'conversion'], lambda a: f"{a.get('agendas')} agendas"),
    ('generadas', ROL_SETTERS, 'actual.generadas', 'Agendas generadas', 'num', 'generadas',
     ['agendas generadas', 'generadas'], None),
    ('bienvenidas', ROL_SETTERS, 'actual.bienvenidas.hechas', 'Bienvenidas', 'num', None,
     ['bienvenidas'], None),
    ('followups', ROL_SETTERS, 'actual.followups_total', 'Follow-ups', 'num', None,
     ['follow ups', 'followups', 'follow up'], None),
    ('show_up_setter', ROL_SETTERS, 'actual.show_up', 'Show up de tus agendas', 'pct', 'show_up',
     ['show up', 'showup', 'asistencia', 'show rate'],
     lambda a: f"{a.get('asistieron')} de {a.get('realizadas')} agendas"),
    ('ventas_originadas', ROL_SETTERS, 'actual.ventas_originadas', 'Ventas originadas', 'num', 'ventas_originadas',
     ['ventas originadas', 'ventas que origine'], None),
    ('comision_setter', ROL_SETTERS, 'comision.commission', 'Comisión', 'plata', None,
     ['comision', 'mi comision', 'cuanto gane', 'cuanto llevo ganado'], None),
]

# Palabras que piden ranking (Comparativas) en vez del número de una persona.
RANKING = ['ranking', 'por closer', 'por setter', 'quien tiene', 'quien es el mejor', 'quien tiene mas',
           'el mejor', 'el peor', 'cada closer', 'cada setter', 'comparativa', 'comparado con el equipo']
