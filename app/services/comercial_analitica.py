"""Analizar y Comparativas del dashboard comercial.

Vive aparte de `comercial_service.py` (que arma las filas: agendas, ventas y leads) porque son
dos responsabilidades distintas y juntas pasaban las 800 líneas: acá no se consulta nada nuevo,
se agregan las mismas filas que muestra Revisar. Esa es la razón de que los números cierren —
el show up de la tarjeta de arriba y el de "Totales de lo filtrado" salen del mismo conteo.

Los deltas se calculan pidiendo el MISMO bloque para el período comparado, en vez de tener una
segunda fórmula por métrica: si una definición cambia, cambia para los dos lados a la vez.
"""
from datetime import date, timedelta

from app.models import User
from app.services.closer_dashboard_service import CloserDashboardService
from app.services.closer_agendas_service import ARCHIVADA_SIN_REPORTE
from app.services.cierres_reales import cierres_reales
from app.services.closer_service import matriz_de_cierres
from app.services.comercial_service import (
    DIAS_SENA_CAIDA, POST_CALL, ROL_CLOSERS, ROL_SETTERS, TIPOS_PAGO_COBROS, ComercialService,
    chip, pct,
)
from app.services import (comercial_llamadas, descalificados_service, personas_closing, revenue_comercial,
                          setter_analitica)
from app.services.area_venta import cobros_de_closing, de_closing
from app.services.commission_service import CLOSER_RATE, cash_neto
from app.services.procedencia_ingresos_service import agendas_para_atribuir, procedencia_de_ventas
from app.services.senas_conversion import claves_de_fila, conversion_de, pagos_posteriores
from app.services.ticket_service import pago_de_fila, primeras_cuotas, sin_cuotas, ticket_promedio
from app.services.triage_pases import partir_por_canal

# Qué métricas llevan badge de delta y cómo se lee la diferencia: 'pts' para las tasas (la
# diferencia entre dos porcentajes son puntos, no un porcentaje) y 'pct' para montos y conteos.
DELTAS = {
    ROL_CLOSERS: {'show_up': 'pts', 'close_rate': 'pts', 'close_rate_real': 'pts', 'cash': 'pct',
                  'cash_neto': 'pct', 'ventas': 'pct', 'ticket': 'pct', 'agendas': 'pct', 'comision': 'pct'},
    ROL_SETTERS: {'entrantes': 'pct', 'cualificacion': 'pts', 'apertura': 'pts', 'respuesta_aperturas': 'pts',
                  'agendas': 'pct',
                  'conversion': 'pts', 'conv_cualificados': 'pts', 'conv_link': 'pts', 'bienvenidas_respuesta': 'pts',
                  'followups_total': 'pct', 'generadas': 'pct', 'ocurridas': 'pct', 'show_up': 'pts',
                  'ventas_originadas': 'pct'},
}

# Las que cambian con el canal (pestañas General · Anuncios · Inbound del tablero de setters): las
# del reporte que se cargan por canal. Las demás (bienvenidas, follow-ups, el sistema) son una sola.
DELTAS_POR_CANAL = {'entrantes': 'pct', 'cualificacion': 'pts', 'apertura': 'pts', 'respuesta_aperturas': 'pts',
                    'agendas': 'pct',
                    'conversion': 'pts', 'conv_cualificados': 'pts'}

# Las métricas rankeables, en el orden en que las muestra el selector del ranking. `suma`
# distingue las que se totalizan para el equipo (cash, ventas) de las tasas, que no se suman.
# `sobre`: el campo de la fila que es el denominador de una tasa; con él la tabla promedia a las
# personas que se ven pesando a cada una por su volumen (ADR-W469).
METRICAS = {
    # Mario, 08/12/2026 (ADR-W447): la comparativa es UNA tabla y cada quien elige qué columnas ver, así que
    # el catálogo creció. `grupo` arma las secciones del panel «Qué comparar», `corto` es el encabezado de la
    # columna y `base` las que se ven sin haber elegido nada. Las cuatro lecturas del cierre son columnas
    # separadas: se pueden ver todas a la vez.
    ROL_CLOSERS: [
        {'key': 'cash', 'label': 'Cash neto', 'corto': 'Cash', 'formato': 'money', 'suma': True,
         'grupo': 'Dinero', 'base': True,
         'desc': 'Todo lo cobrado en el período, neto de la comisión de la pasarela: ventas nuevas, cuotas y señas.'},
        {'key': 'revenue', 'label': 'Revenue', 'corto': 'Revenue', 'formato': 'money', 'suma': True, 'grupo': 'Dinero',
         'desc': 'El precio acordado de las ventas cerradas en el período, cobrado o no.'},
        {'key': 'ticket', 'sobre': 'ticket_n', 'label': 'Ticket promedio', 'corto': 'Ticket', 'formato': 'money', 'suma': False,
         'grupo': 'Dinero', 'base': True,
         'desc': 'Lo cobrado en las ventas nuevas (pago completo y split pay) dividido por '
                 'cuántas fueron. Las cuotas y las señas no entran.'},
        {'key': 'cash_cuotas', 'label': 'Cuotas cobradas', 'corto': 'Cuotas', 'formato': 'money', 'suma': True,
         'grupo': 'Dinero', 'desc': 'Lo cobrado en cuotas de ventas anteriores, neto.'},
        {'key': 'comision', 'label': 'Comisión', 'corto': 'Comisión', 'formato': 'money', 'suma': True, 'grupo': 'Dinero',
         'desc': '10% del cash neto, ya descontadas las fees de la pasarela.'},
        {'key': 'agendas', 'label': 'Agendas', 'corto': 'Agendas', 'formato': 'num', 'suma': True,
         'grupo': 'Llamadas', 'base': True, 'desc': 'Llamadas agendadas en el período.'},
        {'key': 'asistieron', 'label': 'Se presentaron', 'corto': 'Asistieron', 'formato': 'num', 'suma': True,
         'grupo': 'Llamadas', 'desc': 'Personas que se presentaron a alguna de sus llamadas.'},
        {'key': 'presentaciones', 'label': 'Presentaciones', 'corto': 'Presentó', 'formato': 'num', 'suma': True,
         'grupo': 'Llamadas', 'desc': 'Personas a las que les presentó la oferta.'},
        {'key': 'cierres_ventas', 'label': 'Cierres', 'corto': 'Cierres', 'formato': 'num', 'suma': True,
         'grupo': 'Llamadas', 'base': True,
         'desc': 'Personas de sus llamadas que compraron con pago completo o split pay.'},
        {'key': 'senas_cierre', 'label': 'Señas', 'corto': 'Señas', 'formato': 'num', 'suma': True,
         'grupo': 'Llamadas', 'desc': 'Personas de sus llamadas que dejaron una seña.'},
        {'key': 'show_up', 'sobre': 'base_llamadas', 'label': 'Show up', 'corto': 'Show up', 'formato': 'pct', 'suma': False,
         'grupo': 'Conversión', 'base': True, 'desc': 'De las llamadas con resultado, cuántas asistieron. 1ª y 2ª juntas.'},
        {'key': 'show_up_1', 'sobre': 'base_1', 'label': 'Show up · 1ª llamada', 'corto': 'Show 1ª', 'formato': 'pct', 'suma': False,
         'grupo': 'Conversión', 'desc': 'Show up solo de las primeras llamadas.'},
        {'key': 'show_up_2', 'sobre': 'base_2', 'label': 'Show up · 2ª llamada', 'corto': 'Show 2ª', 'formato': 'pct', 'suma': False,
         'grupo': 'Conversión', 'desc': 'Show up solo de las segundas llamadas.'},
        {'key': 'presentacion_rate', 'sobre': 'asistieron', 'label': 'Tasa de presentación', 'corto': 'Presentación', 'formato': 'pct',
         'suma': False, 'grupo': 'Conversión', 'desc': 'De los que asistieron, a cuántos les presentó la oferta.'},
        {'key': 'senas_conversion', 'sobre': 'senas_total', 'label': 'Conversión de señas', 'corto': 'Señas → venta', 'formato': 'pct',
         'suma': False, 'grupo': 'Conversión', 'desc': 'De las señas del período, cuántas terminaron en una venta.'},
        # La clave `close_rate` sigue siendo la de siempre —por llamada—: la usan las listas de destino.
        {'key': 'close_rate', 'sobre': 'asistieron', 'label': 'Close rate · por llamada', 'corto': 'CR llamada', 'formato': 'pct',
         'suma': False, 'grupo': 'Close rate', 'base': True,
         'desc': 'De los que asistieron, cuántos compraron con pago completo o split pay. Las señas no cuentan.'},
        {'key': 'close_presentacion', 'sobre': 'presentaciones', 'label': 'Close rate · por presentación', 'corto': 'CR present.',
         'formato': 'pct', 'suma': False, 'grupo': 'Close rate',
         'desc': 'De las llamadas donde se presentó la oferta, cuántas terminaron en venta.'},
        {'key': 'close_rate_senas', 'sobre': 'asistieron', 'label': 'Close rate · con señas', 'corto': 'CR con señas', 'formato': 'pct',
         'suma': False, 'grupo': 'Close rate', 'desc': 'Por llamada, pero contando también las señas como cierre.'},
        # `diferida`: rastrea cada cobro hasta su llamada, así que no viaja con el resto. Se pide
        # aparte cuando alguien la prende (ver `reales_por_closer`).
        {'key': 'close_rate_real', 'label': 'Close rate · real (por cobro)', 'corto': 'CR real', 'formato': 'pct',
         'suma': False, 'grupo': 'Close rate', 'diferida': True,
         'desc': 'Cierres por cobro del período, vengan de la llamada que vengan, sobre los que '
                 'asistieron más las llamadas de meses anteriores.'},
        {'key': 'completo_pct', 'sobre': 'ventas', 'label': 'Pago completo', 'corto': 'Pago compl.', 'formato': 'pct', 'suma': False,
         'grupo': 'Mezcla de ventas', 'desc': 'Qué parte de sus ventas se cobró en un solo pago.'},
        {'key': 'residency_pct', 'sobre': 'ventas', 'label': 'Residency', 'corto': 'Residency', 'formato': 'pct', 'suma': False,
         'grupo': 'Mezcla de ventas',
         'desc': 'Qué parte de sus ventas fue Residency Roadmap, el programa de mayor ticket.'},
    ],
    # Las mismas del tablero de setters (10/10/2026): lo de la conversación, del reporte diario; el
    # show up y las ventas, de las agendas generadas (ver `setter_analitica`). Antes leads,
    # respuesta y cualificación salían de ManyChat y daban 98% y 100% a todos.
    ROL_SETTERS: [
        {'key': 'entrantes', 'label': 'Entrantes', 'grupo': 'Conversación', 'base': True, 'formato': 'num', 'suma': True,
         'desc': 'Mensajes nuevos que reportó en el período.'},
        {'key': 'cualificacion', 'sobre': 'entrantes', 'label': 'Cualificación', 'grupo': 'Conversación', 'base': True, 'formato': 'pct', 'suma': False,
         'desc': 'Cualificados sobre entrantes, del reporte.'},
        {'key': 'apertura', 'sobre': 'entrantes', 'label': 'Apertura', 'grupo': 'Conversación', 'base': True, 'formato': 'pct', 'suma': False,
         'desc': 'Aperturas sobre entrantes, del reporte.'},
        {'key': 'respuesta_aperturas', 'sobre': 'ap_con_respuesta', 'label': 'Respuesta a aperturas', 'corto': 'Resp. aperturas', 'grupo': 'Conversación', 'base': True, 'formato': 'pct', 'suma': False,
         'desc': 'De las aperturas que hizo, cuántas le respondieron, del reporte.'},
        {'key': 'agendas', 'label': 'Agendas', 'formato': 'num', 'suma': True, 'grupo': 'Agendas', 'base': True,
         'desc': 'Agendas que reportó en el período.'},
        {'key': 'conversion', 'sobre': 'entrantes', 'label': 'Conversión final', 'corto': 'Conv. final', 'grupo': 'Conversación', 'base': True, 'formato': 'pct', 'suma': False,
         'desc': 'Agendas sobre entrantes, los dos del reporte.'},
        {'key': 'bienvenidas_respuesta', 'sobre': 'bienvenidas_hechas', 'label': 'Bienvenidas respondidas', 'corto': 'Bienvenidas', 'grupo': 'Conversación', 'base': True, 'formato': 'pct', 'suma': False,
         'desc': 'Bienvenidas respondidas sobre las hechas.'},
        {'key': 'show_up', 'sobre': 'base_show_up', 'label': 'Show up', 'formato': 'pct', 'suma': False, 'grupo': 'Agendas', 'base': True,
         'desc': 'De sus agendas generadas con resultado, cuántas asistieron.'},
        {'key': 'ventas_originadas', 'label': 'Ventas originadas', 'corto': 'Ventas', 'grupo': 'Agendas', 'base': True, 'formato': 'num', 'suma': True,
         'desc': 'Ventas salidas de las agendas que generó.'},
        {'key': 'generadas', 'label': 'Agendas generadas', 'corto': 'Generadas', 'formato': 'num', 'suma': True,
         'grupo': 'Agendas', 'base': True, 'desc': 'Agendas que registra el sistema, una por persona.'},
    ],
}

# Las columnas informativas (pago completo, Residency, generadas) pasaron al catálogo de `METRICAS` (ADR-W447):
# se prenden y se apagan como cualquier otra. Queda vacío para quien todavía lea `columnas_info`.
COLUMNAS_INFO = {ROL_CLOSERS: [], ROL_SETTERS: []}



def _show_up_por_llamada(filas):
    """Show up promedio (`show_up`), de la 1ª llamada (`show_up_1`) y de la 2ª (`show_up_2`), con sus cuentas. Sin Momentum."""
    def de(tipo):
        # El mismo orden que «Destino de las agendas» y «Cierre por llamada» (`llamada`, ADR-W430); sin él, la marca.
        base = [f for f in filas if f.get('base_show_up') and (f.get('llamada') or f.get('tipo_llamada') or 'primera') == tipo]
        asis = sum(1 for f in base if f.get('asistio'))
        return asis, len(base), pct(asis, len(base))
    a1, b1, p1 = de('primera')
    a2, b2, p2 = de('segunda')
    # `show_up`: el promedio de todas las llamadas, 1ª y 2ª juntas (Mario, 08/12/2026, ADR-W422).
    return {'show_up': pct(a1 + a2, b1 + b2), 'asistieron_llamadas': a1 + a2, 'base_llamadas': b1 + b2,
            'show_up_1': p1, 'asistieron_1': a1, 'base_1': b1, 'show_up_2': p2, 'asistieron_2': a2, 'base_2': b2}

def delta(actual, previo, modo):
    """Diferencia contra el período comparado. None cuando no hay contra qué comparar, o cuando
    el valor anterior es cero y el porcentaje sería infinito."""
    if actual is None or previo is None:
        return None
    if modo == 'pts':
        return {'valor': round(actual - previo, 1), 'modo': 'pts'}
    if not previo:
        return None
    return {'valor': round((actual - previo) / previo * 100, 1), 'modo': 'pct'}


# En qué terminó una seña. El panel los cuenta y la tabla Ventas los muestra fila por fila
# (`sena_estado`), para que se pueda cortar por ellos: son los mismos cuatro, resueltos una sola vez
# en `clasificar_senas`.
SENA_PAGO_COMPLETO = 'pago_completo'
SENA_PAGO_PARCIAL = 'pago_parcial'
SENA_EN_ESPERA = 'en_espera'
SENA_CAIDA = 'caida'

# Contador del panel Señas <- estado de cada seña.
_CONTADOR_DE_SENA = {SENA_PAGO_COMPLETO: 'completo', SENA_PAGO_PARCIAL: 'parcial',
                     SENA_EN_ESPERA: 'espera', SENA_CAIDA: 'caida'}


def clasificar_senas(filas_ventas):
    """`{id de fila: {'estado', 'venta'}}` para cada seña de `filas_ventas`.

    Una seña es una reserva, no una venta: lo que importa es si después se completó. No hay ninguna
    columna que lo diga, así que se resuelve buscando, para el mismo contacto, un pago posterior:
    completo, parcial o la cuota que la completó (`senas_conversion.conversion_de`). Las que no aparecen quedan "en espera" mientras sean recientes y
    "caída" pasados `DIAS_SENA_CAIDA` días — es la única señal real de que el lead no va a volver.

    La antigüedad se mide contra HOY, no contra el fin del período: una seña de agosto mirada en
    diciembre lleva cuatro meses sin completarse, sea cual sea el filtro con el que se la mire.

    Vive separada de `senas_de` porque el panel necesita los CONTEOS y la tabla Ventas necesita el
    estado de CADA fila para poder filtrar por él. Con la clasificación duplicada, el panel diría
    "3 caídas" y el filtro de la tabla mostraría otras tres.
    """
    senas = [f for f in filas_ventas if f['tipo_pago']['key'] == 'seña']
    if not senas:
        return {}

    claves = sorted({c for f in senas for c in claves_de_fila(f)})
    if not claves:
        # Sin email ni instagram no hay forma de saber si se convirtió: quedan en espera en vez de
        # darlas por caídas.
        return {f['id']: {'estado': SENA_EN_ESPERA, 'venta': None} for f in senas}
    pagos = pagos_posteriores(claves)

    hoy = date.today()
    salida = {}
    for f in senas:
        venta, tipo = conversion_de(f, pagos)
        if venta:
            estado = SENA_PAGO_COMPLETO if tipo == 'completo' else SENA_PAGO_PARCIAL
        else:
            dias = (hoy - date.fromisoformat(f['fecha'][:10])).days if f['fecha'] else 0
            estado = SENA_CAIDA if dias > DIAS_SENA_CAIDA else SENA_EN_ESPERA
        salida[f['id']] = {'estado': estado, 'venta': venta}
    return salida


def senas_de(filas_ventas):
    """En qué terminó cada seña del período, contado para el panel Señas.

    `desbloqueado` es el cash de las ventas que las señas destrabaron, que es el argumento para
    seguir pidiéndolas.
    """
    senas = [f for f in filas_ventas if f['tipo_pago']['key'] == 'seña']
    vacio = {'total': 0, 'completo': 0, 'parcial': 0, 'espera': 0, 'caida': 0,
             'cobrado': 0.0, 'ticket': None, 'desbloqueado': 0.0, 'conversion': None}
    if not senas:
        return vacio

    clasificadas = clasificar_senas(senas)
    cobrado = sum(f['monto_neto'] for f in senas)  # neto (04/11/2026)
    grupos = {'completo': 0, 'parcial': 0, 'espera': 0, 'caida': 0}
    desbloqueado, ya_contadas = 0.0, set()
    for f in senas:
        dato = clasificadas.get(f['id']) or {'estado': SENA_EN_ESPERA, 'venta': None}
        grupos[_CONTADOR_DE_SENA[dato['estado']]] += 1
        venta = dato['venta']
        if venta and venta.id not in ya_contadas:
            ya_contadas.add(venta.id)
            desbloqueado += cash_neto(venta)

    convertidas = grupos['completo'] + grupos['parcial']
    return {
        'total': len(senas), **grupos,
        'cobrado': round(cobrado, 2),
        'ticket': round(cobrado / len(senas), 2),
        'desbloqueado': round(desbloqueado, 2),
        'conversion': pct(convertidas, len(senas)),
    }


# El panel Estados parte "Pendiente" en dos. En la tabla de Revisar alcanza con un estado —la
# agenda no tiene resultado, punto—, pero en el panel las dos mitades son cosas opuestas: una
# llamada de mañana sin reportar es lo normal, y una de la semana pasada sin reportar es un
# agujero que además ENSUCIA el show up, porque lo deja medido sobre menos llamadas de las que
# hubo. `ya_paso` distingue las dos por la HORA de la llamada, no por el día (ver
# `ComercialService.agendas`).
SIN_REPORTE = {'key': 'sin_reporte', 'label': 'Sin reporte', 'tone': 'warning'}
POR_OCURRIR = {'key': 'por_ocurrir', 'label': 'Aún no ocurrió', 'tone': 'idle'}

# El color de cada estado EN ESTE PANEL, donde el vocabulario no alcanza: la dona pone los estados
# uno al lado del otro, y con los tonos de los chips "Seña" y "Seguimiento" serían dos arcos del
# mismo amarillo (y "Sin reporte" y "No show", dos del mismo rojo). La paleta es la del diseño de
# Kerwin (30/09/2026): la seña en magenta, como en la tarjeta de Cierre; el seguimiento en azul; y
# "Sin reporte" en amarillo, arriba. Los chips de Revisar siguen con el tono del vocabulario.
TONO_EN_PANEL = {
    'sena': 'brand-secondary',
    'seguimiento': 'info',
    # Con los grupos del 23/10 "Canceladas" tiene su barra: en gris se confundía con "Descartadas".
    'cancelo': 'brand-primary',
    # Rojo ya es el no show: la descalificada va en violeta para que no sean dos arcos del mismo color.
    'descalificada': 'cat-6',
}

# El gráfico del panel Estados junta los estados en grupos. La pertenencia vive SOLO acá —el
# frontend suma por `grupo` y no tiene su propia copia—, porque una segunda lista en el cliente se
# desincroniza en silencio el día que se agregue un estado.
#
# Hasta el 23/10/2026 eran tres (sin resultado, en curso, cerradas) y "Sin resultado" mezclaba el
# no show con las canceladas, las reprogramadas, los descartes y las sin reportar: daba ~57% y no
# decía qué pasó. Ahora cada pérdida va por separado y "Show up" junta todo lo que tuvo llamada.
#   · Show up: asistió, con o sin venta (segunda llamada, seguimiento, venta, seña).
#   · Descartadas: el closer o el barrido de los 30 días la dieron por terminada sin llamada.
#   · Descalificadas: el closer vio que el lead no calificaba (23/10/2026), con el botón
#     «Descalificado» o con el «No Lead» de antes (son lo mismo). Va aparte de «Descartadas» porque es
#     lo que la dirección quiere ver: cuántas agendas descalifican los closers.
GRUPO_DE_ESTADO = {
    'asistio': 'show_up',
    'segunda_llamada': 'show_up',
    'seguimiento': 'show_up',
    'venta': 'show_up',
    'sena': 'show_up',
    'no_show': 'no_show',
    'cancelo': 'canceladas',
    'reagendo': 'reprogramadas',
    'sin_reporte': 'sin_reporte',
    'por_ocurrir': 'por_ocurrir',
    'lead_perdido': 'descartadas',
    'archivada_sin_reporte': 'descartadas',
    'descalificada': 'descalificadas',
}


def estados_de(filas_agendas):
    """Desglose de las agendas del período por su resultado, en el orden del vocabulario.

    Cada estado lleva el `filtro` con el que Revisar lo reconoce, que es su PROPIA etiqueta:
    Revisar deriva el mismo estado fila por fila (ver `estadoDeAgenda`), así que las dos mitades
    de "Pendiente" se pueden filtrar por separado. Antes las dos mandaban 'Pendiente' y el clic
    en "Sin reporte · 62" aterrizaba en las 71 pendientes. Y lleva su `grupo`
    (`GRUPO_DE_ESTADO`), que es lo que suma el gráfico.

    Los estados en cero se omiten — una tabla con siete filas vacías esconde las tres que
    importan.
    """
    conteo, descartados = {}, 0
    for f in filas_agendas:
        clave = f['post_call']['key']
        descartados += 1 if clave == 'no_show' and f.get('descartado') else 0
        if clave == 'pendiente':
            clave = SIN_REPORTE['key'] if f['ya_paso'] else POR_OCURRIR['key']
        conteo[clave] = conteo.get(clave, 0) + 1

    orden = []
    for estado in POST_CALL:
        if estado['key'] == 'pendiente':
            orden += [SIN_REPORTE, POR_OCURRIR]
        else:
            orden.append(estado)

    # `ayuda` es el tooltip del estado, en los que lo tienen (ver `POST_CALL`).
    return [{'key': e['key'], 'label': e['label'], 'tone': TONO_EN_PANEL.get(e['key'], e['tone']),
             'n': conteo[e['key']], 'filtro': e['label'], 'grupo': GRUPO_DE_ESTADO[e['key']],
             **({'ayuda': e['ayuda']} if e.get('ayuda') else {}),
             # Los no show que el closer descartó (no respondieron): siguen dentro del No show (ADR-W110).
             **({'descartados': descartados} if e['key'] == 'no_show' else {})}
            for e in orden if conteo.get(e['key'])]


def _cash_por_dia(filas_ventas, start, end):
    """Serie diaria del cash del período, para el mini gráfico de la tarjeta de Cash collected."""
    por_dia = {}
    for f in filas_ventas:
        if f['fecha']:
            por_dia[f['fecha'][:10]] = por_dia.get(f['fecha'][:10], 0.0) + f['monto_neto']
    dias, cursor = [], start
    while cursor <= end:
        clave = cursor.isoformat()
        dias.append({'dia': clave, 'cash': round(por_dia.get(clave, 0.0), 2)})
        cursor += timedelta(days=1)
    mejor = max(dias, key=lambda d: d['cash'], default=None)
    return dias, (mejor if mejor and mejor['cash'] > 0 else None)


def _sin_triage(agendas, closer_id=None):
    """Las agendas de closing: sin las llamadas de triage (las de quien tiene rol triage), que tienen otro
    objetivo y bajaban el close rate del equipo (pedido de Mario, 09/11/2026). Con una persona elegida
    se respeta lo que se eligió."""
    if closer_id:
        return agendas
    from app.services.triage_service import nombres_de_triage
    triage = nombres_de_triage()
    return [f for f in agendas if f['closer'] not in triage]


def _adquisicion(start, end, bloque, filtrado=False):
    """`{gasto, clientes, cac, parte}`: lo que Meta gastó en Setting y Workshop ÷ los clientes nuevos.

    `filtrado` (una persona, segmento o país): el gasto se reparte por las agendas de closing que le tocaron
    (`parte` = sus agendas ÷ las del equipo), porque el anuncio paga el lead y no al closer."""
    from app.services.meta_ads_service import gasto_por_embudo
    gasto = sum(f['gasto'] for f in gasto_por_embudo(start, end) if f['embudo'] in ('setting', 'workshop'))
    parte = 1.0
    if filtrado:
        equipo = len(_sin_triage(ComercialService.agendas(start, end)))
        parte = (bloque.get('agendas', 0) / equipo) if equipo else 0.0
    gasto = round(gasto * parte, 2)
    clientes = bloque.get('clientes_nuevos', 0)
    return {'gasto': gasto, 'clientes': clientes, 'parte': round(parte, 4),
            'cac': round(gasto / clientes, 2) if clientes and gasto else None}


def _cierres_por_canal(agendas):
    """`{canal: {agendas, asistieron, presentaciones, ventas, senas}}` de las agendas, 'directa' y 'triage'.
    `agendas` (20/11/2026, ADR-W186): todas las del canal, para el close rate por agenda."""
    salida = {c: {'agendas': 0, 'asistieron': 0, 'presentaciones': 0, 'ventas': 0, 'senas': 0} for c in ('directa', 'triage')}
    for f in agendas:
        c = salida.get(f.get('canal'))
        if c is not None:
            c['agendas'] += 1
        if c is None or not f['asistio']:
            continue
        c['asistieron'] += 1
        c['presentaciones'] += 1 if f['presento'] else 0
        c['ventas'] += 1 if f['post_call']['key'] == 'venta' else 0
        c['senas'] += 1 if f['post_call']['key'] == 'sena' else 0
    return salida


def sin_resultado(agendas):
    """Las agendas que ya pasaron y no tienen resultado (sin reporte o archivadas sin reporte), por closer: no
    cuentan como tomadas ni como presentadas, así que mientras falten el close rate es más bajo de lo real
    (ADR-W186). `filtros`: los estados con los que Revisar las lista."""
    por_closer = {}
    for f in agendas:
        clave = f['post_call']['key']
        if (clave == 'pendiente' and f['ya_paso']) or clave == 'archivada_sin_reporte':
            nombre = f.get('closer') or 'Sin closer'
            por_closer[nombre] = por_closer.get(nombre, 0) + 1
    return {'n': sum(por_closer.values()),
            'por_closer': [{'nombre': k, 'n': v} for k, v in sorted(por_closer.items(), key=lambda x: -x[1])],
            'filtros': [SIN_REPORTE['label'], ARCHIVADA_SIN_REPORTE]}


def leads_de(agendas):
    """(personas, clientes) de unas agendas: con qué se reconoce a sus leads en los cobros y las deudas."""
    return ({f['person_uuid'] for f in agendas if f.get('person_uuid')},
            {f['client_id'] for f in agendas if f.get('client_id')})


def de_los_leads(filas, leads):
    """Los cobros (filas o `FinancialSale`) de esos leads (`leads_de`): por su persona o por su cliente."""
    personas, clientes = leads

    def campo(f, k):
        return f.get(k) if isinstance(f, dict) else getattr(f, k, None)
    return [f for f in filas if (campo(f, 'person_uuid') in personas) or (campo(f, 'client_id') in clientes)]


def bloque_closers(start, end, closer_id=None, closer_nombre=None, con_reales=True, segmento=None,
                   sin_excluidos=False, paises=None, ids=None, leads=None):
    """Todos los números de Analizar para closers, de un período. Se llama dos veces (período y
    período comparado) para sacar los deltas sin duplicar ninguna fórmula.

    `con_reales=False` salta el close rate real (`cierres_reales`): el ranking y el mapa del equipo
    corren este bloque por persona y por período y no lo muestran.

    `segmento`: un conjunto de segmentos (A, B, C, D, sin): el bloque se calcula solo con las agendas y los cobros de
    esos leads (`segmentos_comercial`). Lo que no es de un lead (las deudas por cobrar, las fuentes) no se filtra."""
    # Las agendas, con los mismos filtros que las listas de sus cifras (`comercial_llamadas`, ADR-W144).
    agendas = comercial_llamadas.filas_de_closing(start, end, closer_id, segmento, paises, sin_excluidos, con_reales)
    # Sin el low ticket ni lo que cargó el triage (ADR-W188): eso es del tablero de Triage.
    ventas = de_closing(ComercialService.ventas(start, end, closer_nombre=closer_nombre))
    if sin_excluidos:
        ventas = [f for f in ventas if ComercialService.comparable(f['closer'])]
    if segmento:
        from app.services.segmentos_comercial import filtrar
        ventas = filtrar(ventas, segmento)
    if paises:
        # El país del lead (`paises_lectura`): como el segmento, acota agendas y cobros.
        from app.services import paises_lectura
        ventas = paises_lectura.filtrar(ventas, paises)
    if ids is not None:
        # El Filtro completo de Analizar (ADR-W190): las agendas que dejó pasar y los cobros de sus leads.
        agendas = [f for f in agendas if f['id'] in ids]
        ventas = de_los_leads(ventas, leads or leads_de(agendas))
    tot_a = ComercialService.totales_agendas(agendas)
    show_up = _show_up_por_llamada(agendas)
    tot_v = ComercialService.totales_ventas(ventas)
    estados = estados_de(agendas)
    # Las Momentum son alumnos: no cuentan en show up ni en closing (ADR-W276). Sí en estados y agendas.
    from app.services.segmentos_comercial import marcar_fuente
    marcar_fuente(agendas)
    closing = [f for f in agendas if f.get('tipo_llamada') != 'momentum']
    # Por PERSONA (Mario, 08/12/2026, ADR-W421): embudo, oferta y cierre cuentan a cada lead una vez aunque
    # tenga 1ª, 2ª y seguimiento. Lo que es de cada llamada (destinos, show up de 1ª y 2ª) sigue por agenda.
    pt = personas_closing.totales(closing)
    reales = (cierres_reales(start, end, ventas, pt['asistieron'], closer_nombre=closer_nombre,
                             asistieron_canal=partir_por_canal(p for p in pt['filas'] if p['asistio']))
              if con_reales else None)

    # Presentaciones: asistencias en las que se presentó la oferta. Una venta cuenta como
    # presentación aunque nadie haya tildado el campo — sin eso el embudo mostraría más ventas
    # que presentaciones, que es imposible.
    presentaciones = pt['presentaciones']
    descartadas = pt['descartadas']

    por_tipo, programas = {}, {}
    for f in ventas:
        bucket = por_tipo.setdefault(f['tipo_pago']['key'], {'ventas': 0, 'cash': 0.0})
        bucket['ventas'] += 1
        bucket['cash'] += f['monto_neto']  # neto (04/11/2026)

        p = programas.setdefault(f['programa'], {'filas': 0, 'cash': 0.0, 'ventas': 0, 'pagos': [],
                                                 'por_tipo': {}})
        p['filas'] += 1
        p['cash'] += f['monto_neto']
        p['pagos'].append(pago_de_fila(f))
        if f['es_venta']:
            p['ventas'] += 1
        t = p['por_tipo'].setdefault(f['tipo_pago']['key'], {'ventas': 0, 'cash': 0.0})
        t['ventas'] += 1
        t['cash'] += f['monto_neto']

    # La primera cuota de cada venta, una sola consulta para todos los programas (`ticket_service`)
    cuotas = primeras_cuotas(sin_cuotas([pago_de_fila(f) for f in ventas]))

    dias, mejor_dia = _cash_por_dia(ventas, start, end)
    rev = revenue_comercial.revenue(ventas, start, end)

    return {
        'agendas': tot_a['agendas'],
        'personas': pt['personas'],
        'realizadas': tot_a['realizadas'],
        # Personas que se presentaron a alguna llamada; las agendas con show up, aparte.
        'asistieron': pt['asistieron'],
        'agendas_asistidas': tot_a['asistieron'],
        # El tile Show up mide la 1ª llamada y la 2ª va aparte (Mario, 08/12/2026, ADR-W419): con las dos
        # juntas, el no show de una 2ª bajaba el show up de personas que sí se presentaron a la 1ª. Cada
        # una sobre sus cuatro destinos (ADR-W112). `asistieron` y `base_show_up` siguen siendo de todas
        # las agendas: con eso cuentan el embudo y el panel Cierre.
        **show_up,
        'base_show_up': tot_a['base_show_up'],
        # Los estados y el cierre por orden de llamada (1ª / 2ª o más, ADR-W144); None sin el orden.
        'estados_por_llamada': comercial_llamadas.estados_por_llamada(agendas) if con_reales else None,
        'cierres_llamada': comercial_llamadas.cierres_por_llamada(agendas) if con_reales else None,
        # El close rate se mide sobre las AGENDAS, no sobre las filas de venta del período: la
        # pregunta es "de los que asistieron, cuántos compraron", y eso solo lo puede contestar
        # el conjunto de llamadas. Las dos cifras no son la misma — una venta del período puede
        # no tener agenda en él (una cuota vieja, un cliente que volvió), y una llamada de este
        # mes puede haber cerrado en otro. Usar las filas de venta acá daba 20.6% en la tarjeta
        # contra 35.3% en "Totales de lo filtrado", que es exactamente lo que el diseño pide
        # que no pase.
        'cerradas': pt['ventas'],
        'close_rate': pct(pt['ventas'], pt['asistieron']),
        # El mismo close rate por llamada contando las señas (Mario, 08/12/2026, ADR-W422): va debajo en el tile.
        'senas_llamada': pt['senas'],
        'close_rate_senas': pct(pt['ventas'] + pt['senas'], pt['asistieron']),
        # Las presentaciones ya se contaban para el embudo; salen acá también porque el panel
        # Cierre necesita las DOS tasas de cierre para que la diferencia entre ellas se pueda
        # leer: `close_rate` mide sobre todas las llamadas con show up y `close_presentacion`
        # solo sobre las que además llegaron a mostrar la oferta. La brecha entre las dos es
        # cuánto se pierde ANTES de presentar, que es un problema distinto de no cerrar.
        'presentaciones': presentaciones,
        'presentacion_rate': pct(presentaciones, pt['asistieron']),
        'close_presentacion': pct(pt['ventas'], presentaciones),
        # Las cuatro lecturas del cierre —ventas (pago completo + split pay) y señas, cada una por
        # llamada y por presentación— con numerador y denominador de cada una. Es la MISMA forma
        # que el bloque `cierres` del dashboard del closer (`matriz_de_cierres`), así la tarjeta
        # que las dibuja es una sola. Acá cada seña es una agenda en "Seña", que por construcción
        # no tiene venta: no hay nada que descontar para no contarla dos veces. El desglose pago
        # completo / split pay es por agenda (`venta_tipo`), como las ventas. Las «No cerradas» se
        # cuentan por la marca de cada fila (`no_cerrada`), la misma con la que Revisar las filtra:
        # el número y la lista no pueden dar distinto.
        'cierres': matriz_de_cierres(completo=pt['ventas_completo'], split=pt['ventas_split'],
                                     senas=pt['senas'], asistieron=pt['asistieron'],
                                     presentaciones=presentaciones,
                                     no_cerradas=pt['no_cerradas'],
                                     reales=reales),
        # Las mismas cuentas partidas en agendas directas y desde triage (09/11/2026): el panel Cierre
        # muestra el close rate de cada canal con la misma regla que el total.
        'cierres_canal': _cierres_por_canal(pt['filas']),
        'sin_resultado': sin_resultado(agendas),
        # El close rate real, por cobro (ver `cierres_reales`): lo que ve el tile de arriba. El de
        # por llamada (`close_rate`) queda en la matriz de abajo.
        'close_rate_real': reales['pct'] if reales else None,
        'estados': estados,
        # Cuántos leads se descalifican: las agendas que el closer descalificó (ya están en `estados`)
        # y los que el formulario cortó antes de agendar (ver `descalificados_service`).
        'descalificadas': descalificados_service.resumen(estados, start, end, closer_id),

        'cash': tot_v['cash'],
        'cash_neto': tot_v['cash_neto'],
        'ventas': tot_v['ventas'],
        # Lo vendido en el período, no lo cobrado (ADR-W422).
        'revenue': rev['revenue'],
        'ventas_revenue': rev['ventas'],
        # Personas distintas con una venta nueva: el denominador del CAC (`marketing_formulas`).
        'clientes_nuevos': len({f['cliente'] for f in ventas if f['es_venta']}),
        'ticket': tot_v['ticket'],
        'ticket_n': tot_v['ticket_n'],
        'ticket_neto': tot_v['ticket_neto'],
        'comision': round(tot_v['cash_neto'] * CLOSER_RATE, 2),
        'cash_por_dia': dias,
        'mejor_dia': mejor_dia,
        'payment_types': [
            {**chip('tipo_pago', t['key']),
             'ventas': por_tipo.get(t['key'], {}).get('ventas', 0),
             'cash': round(por_tipo.get(t['key'], {}).get('cash', 0.0), 2)}
            for t in TIPOS_PAGO_COBROS
        ],
        'programas': sorted((
            # `ventas` son ventas de verdad (completo/parcial) y `cobros` todas las filas, cuotas
            # y señas incluidas. Antes `ventas` caía a `filas` cuando no había ninguna venta real,
            # y un programa con solo cuotas declaraba más "ventas" que el total del período: en
            # producción eso daba un "Residency 200%" en el mapa del equipo.
            {'programa': nombre,
             'ventas': datos['ventas'],
             'cobros': datos['filas'],
             'cash': round(datos['cash'], 2),
             # Sobre lo cobrado en las ventas nuevas, no sobre todo el cash del programa (ver
             # `totales_ventas`).
             'ticket': ticket_promedio(sin_cuotas(datos['pagos']) + cuotas)[2],
             'por_tipo': [{**chip('tipo_pago', k), 'ventas': v['ventas'], 'cash': round(v['cash'], 2)}
                          for k, v in datos['por_tipo'].items()]}
            for nombre, datos in programas.items()
        ), key=lambda p: p['cash'], reverse=True),
        # Los cuatro pasos cuentan AGENDAS, incluido el último: un embudo cuyo último escalón
        # cambiara de unidad (filas de venta del período) no se puede leer — "de 29
        # presentaciones a 7 ventas" mezclaría llamadas con cobros y daría un porcentaje que no
        # significa nada.
        #
        # Sin "Confirmadas" entre Agendas y Asistieron: el usuario pidió sacarlas del embudo
        # (09/10/2026). La confirmación sigue en el pre call de cada agenda y en su faceta de
        # Revisar; lo que se fue es el escalón, y con él la tasa de asistencia pasa a medirse
        # contra las agendas.
        'funnel': [
            # Por persona (ADR-W421): cada lead una vez. Las descartadas son las personas cuyas agendas fueron
            # todas descartadas (canceló, lead perdido, descalificada, archivada sin reporte).
            {'paso': 'Personas', 'n': pt['personas'], 'vigentes': pt['personas'] - descartadas,
             'descartadas': descartadas, 'por_canal': partir_por_canal(pt['filas']),
             'por_fuente': personas_closing.partir_por_fuente(pt['filas'])},
            # El % de este paso es el show up de la 1ª llamada, el del tile de arriba.
            {'paso': 'Se presentaron', 'n': pt['asistieron'], 'show_up': show_up['show_up_1'],
             'base_show_up': show_up['base_1'],
             'por_canal': partir_por_canal(p for p in pt['filas'] if p['asistio']),
             'por_fuente': personas_closing.partir_por_fuente([p for p in pt['filas'] if p['asistio']])},
            {'paso': 'Presentación', 'n': presentaciones,
             'por_canal': partir_por_canal(p for p in pt['filas'] if p['asistio'] and p['presento']),
             'por_fuente': personas_closing.partir_por_fuente([p for p in pt['filas'] if p['asistio'] and p['presento']])},
            {'paso': 'Ventas', 'n': pt['ventas'], 'presentaciones': presentaciones,
             'por_canal': partir_por_canal(p for p in pt['filas'] if p['post_call']['key'] == 'venta'),
             'por_fuente': personas_closing.partir_por_fuente([p for p in pt['filas'] if p['post_call']['key'] == 'venta'])},
        ],
        'senas': senas_de(ventas),
    }


def bloque_setters(start, end, setter_id=None, pares=None):
    """Lo mismo para setters: la conversación sale del reporte diario y lo que pasa después, de las
    agendas generadas (10/10/2026; antes todo salía de ManyChat). Vive en `setter_analitica`, de
    donde sale también Variabilidad. `pares`: los reportes ya leídos (ver `comparativas`)."""
    return setter_analitica.bloque(start, end, setter_id=setter_id, pares=pares)


# ================================================================================================
# VARIABILIDAD — la serie por día de cada métrica, separada del dato del período
# ================================================================================================
#
# Es la tercera pestaña de Analizar. El dashboard contesta "cuánto dio el período" y esto contesta
# "cómo se movió": con 7 ventas en 17 días, un día bueno mueve el promedio del mes y desde el
# número agregado eso es invisible.
#
# Dos decisiones que atraviesan todas las series:
#
#   · **Los días sin actividad van en cero, no se omiten.** El eje es el calendario del período,
#     así que un fin de semana se ve como un hueco y no desaparece comprimiendo la serie.
#   · **Una tasa de un día sin denominador es 0, no None.** Se marca aparte con `activos` (la
#     cuenta de días con movimiento) y el encabezado de una tasa promedia SOLO esos días: con los
#     ceros adentro, el show up de un equipo que no trabaja el domingo caía sin que nadie hubiera
#     faltado a una llamada. Es el mismo criterio con el que `realizadas` excluye las canceladas.


def _dias_del(start, end):
    """El calendario del período, para que toda serie tenga el mismo eje."""
    dias, cursor = [], start
    while cursor <= end:
        dias.append(cursor.isoformat())
        cursor += timedelta(days=1)
    return dias


def _serie(dias, filas, fecha_de, valor_de=None, filtro=None):
    """Una serie diaria: suma `valor_de` (o cuenta filas) por día, sobre el eje de `dias`."""
    por_dia = {}
    for f in filas:
        if filtro and not filtro(f):
            continue
        clave = fecha_de(f)
        if not clave:
            continue
        por_dia[clave] = por_dia.get(clave, 0.0) + (valor_de(f) if valor_de else 1)
    return [round(por_dia.get(d, 0), 2) for d in dias]


def _tasa_diaria(dias, filas, fecha_de, numerador, denominador):
    """Serie de una tasa, día por día. Un día sin denominador da 0 y se cuenta como día sin
    movimiento (ver el encabezado del módulo): no es un 0% de rendimiento, es un día sin llamadas."""
    num = _serie(dias, filas, fecha_de, filtro=numerador)
    den = _serie(dias, filas, fecha_de, filtro=denominador)
    return [round(n / d * 100, 1) if d else 0 for n, d in zip(num, den)]


def _dia_de_agenda(fila):
    return fila['fecha'][:10] if fila['fecha'] else None


def _dia_de_venta(fila):
    return fila['fecha'][:10] if fila['fecha'] else None


def _sub(label, tone, vals):
    return {'label': label, 'tone': tone, 'vals': vals}


def _por_categoria(dias, filas, fecha_de, categoria_de, valor_de=None, tonos=(), maximo=4, fijas=None):
    """Sub-series de una serie abierta por categoría (forma de pago, programa, fuente).

    Las categorías salen de los DATOS y no de una lista fija: el prototipo traía "Ads IG /
    Orgánico / Workshop / DM directo" de sus mocks, y una lista fija esconde cualquier fuente
    nueva y muestra vacías las que no existen. Se ordenan por volumen y se quedan las primeras
    `maximo`, porque una tira de quince pestañas no se lee.

    `fijas` impone las categorías (y su orden): es lo que usa el desglose por persona para repartir
    las sub-series DEL EQUIPO, aunque una persona sola tenga una categoría o ninguna.
    """
    if fijas is not None:
        return [_sub(cat, tonos[i % len(tonos)] if tonos else 'info',
                     _serie(dias, filas, fecha_de, valor_de, lambda f, c=cat: categoria_de(f) == c))
                for i, cat in enumerate(fijas)]
    totales = {}
    for f in filas:
        cat = categoria_de(f)
        if cat:
            totales[cat] = totales.get(cat, 0.0) + (valor_de(f) if valor_de else 1)
    # Con una sola categoría no hay nada que aislar: una tira de una pestaña sola es ruido.
    if len(totales) < 2:
        return []
    top = [c for c, _ in sorted(totales.items(), key=lambda kv: kv[1], reverse=True)[:maximo]]
    return [_sub(cat, tonos[i % len(tonos)] if tonos else 'info',
                 _serie(dias, filas, fecha_de, valor_de, lambda f, c=cat: categoria_de(f) == c))
            for i, cat in enumerate(top)]


CAT_TONOS = ('cat-1', 'cat-2', 'cat-3', 'cat-4')


def variabilidad(rol, start, end, miembro_id=None, prev_start=None, prev_end=None):
    """Las series por día de la pestaña Variabilidad, para el rol pedido.

    Se arma sobre las MISMAS filas que el dashboard y la tabla (`ComercialService.agendas` /
    `.ventas` / `.leads`), no con otra consulta: el total de una serie tiene que dar el número que
    muestra el tile de arriba, y con dos fuentes eso no se sostiene.

    `dias` y `series` son la forma de siempre. Lo que ayuda a ver los CAMBIOS (el período anterior,
    la semana anterior y el desglose por persona) lo agrega `comercial_variabilidad.completar` como
    claves nuevas, sin tocar las existentes.
    """
    from app.services import comercial_variabilidad

    dias = _dias_del(start, end)
    nombre = ComercialService.nombre_de(miembro_id)

    filas = None
    if rol == ROL_SETTERS:
        series = _series_setters(dias, start, end, miembro_id)
    else:
        filas = _filas_closers(start, end, miembro_id, nombre)
        series = _series_closers_de_filas(dias, *filas)
    salida = {'dias': dias, 'series': series}
    comercial_variabilidad.completar(salida, rol, start, end, miembro_id, prev_start, prev_end, filas)
    return salida


def _filas_closers(start, end, closer_id, closer_nombre):
    """(agendas, ventas) del período: las filas de las que salen todas las series del closer."""
    return (_sin_triage(ComercialService.agendas(start, end, closer_id=closer_id), closer_id),
            de_closing(ComercialService.ventas(start, end, closer_nombre=closer_nombre)))


def _series_closers(dias, start, end, closer_id, closer_nombre):
    return _series_closers_de_filas(dias, *_filas_closers(start, end, closer_id, closer_nombre))


def _series_closers_de_filas(dias, agendas, ventas, fijas=None):
    """Las series del closer sobre filas ya leídas: así el desglose por persona reparte las mismas
    filas sin volver a consultar. `fijas`: `{'ventas': [...], 'programas': [...]}`, las categorías del
    equipo (ver `_por_categoria`)."""
    monto = lambda f: f['monto_neto']  # noqa: E731  (neto desde el 04/11/2026)

    es_venta = lambda f: f['es_venta']  # noqa: E731
    es_cuota = lambda f: f['tipo_pago']['key'] == 'cuota'  # noqa: E731
    es_sena = lambda f: f['tipo_pago']['key'] == 'seña'  # noqa: E731
    # Todo lo que no es venta nueva, cuota ni seña. Existe para que las partes SUMEN el total:
    # el vocabulario tiene cuatro tipos canónicos, pero en la base hay filas con otros (medido:
    # $300 de "renovacion" en septiembre), y sin este cajon "Ventas nuevas + Cuotas + Señas"
    # daba menos que "Todo" — un panel donde las partes no cierran con el total.
    es_otro = lambda f: not (es_venta(f) or es_cuota(f) or es_sena(f))  # noqa: E731
    otros = _serie(dias, ventas, _dia_de_venta, monto, es_otro)

    return [
        {'key': 'cash', 'label': 'Cash cobrado neto', 'unidad': '$', 'tone': 'brand-secondary',
         'help': 'Lo cobrado cada día, neto de la comisión de la pasarela. Los días en cero son días sin cobranza, no días sin '
                 'trabajo. Aislá por tipo para ver de dónde viene cada pico.',
         'series': [
             _sub('Todo', 'brand-secondary', _serie(dias, ventas, _dia_de_venta, monto)),
             _sub('Ventas nuevas', 'cat-1', _serie(dias, ventas, _dia_de_venta, monto, es_venta)),
             _sub('Cuotas', 'cat-3', _serie(dias, ventas, _dia_de_venta, monto, es_cuota)),
             _sub('Señas', 'cat-4', _serie(dias, ventas, _dia_de_venta, monto, es_sena)),
         ] + ([_sub('Otros', 'idle', otros)] if sum(otros) else [])},
        {'key': 'agendas', 'label': 'Agendas', 'unidad': '', 'tone': 'info',
         'help': 'Llamadas agendadas cada día, por la fecha de la reunión.',
         'vals': _serie(dias, agendas, _dia_de_agenda)},
        {'key': 'ventas', 'label': 'Ventas', 'unidad': '', 'tone': 'success',
         'help': 'Cierres por día. Con pocas ventas en el mes, un día bueno se nota mucho en el '
                 'promedio — que es justamente lo que esta pestaña deja ver.',
         'series': [_sub('Todas', 'success', _serie(dias, ventas, _dia_de_venta, None, es_venta))]
                   + _por_categoria(dias, [f for f in ventas if f['es_venta']], _dia_de_venta,
                                    lambda f: f['tipo_pago']['label'], None, CAT_TONOS,
                                    fijas=(fijas or {}).get('ventas'))},
        {'key': 'showup', 'label': 'Show up', 'unidad': '%', 'tone': 'success', 'tipo': 'tasa',
         'help': 'Qué porcentaje se presentó cada día, sobre las agendas que se presentaron, cancelaron, '
                 'reprogramaron o no se presentaron. Los días en cero son días sin agendas.',
         'vals': _tasa_diaria(dias, agendas, _dia_de_agenda,
                              lambda f: f['asistio'], lambda f: f['base_show_up'])},
        {'key': 'senas', 'label': 'Señas', 'unidad': '', 'tone': 'warning',
         'help': 'Reservas tomadas cada día. Una seña bloquea un cupo hasta que se completa el pago.',
         'vals': _serie(dias, ventas, _dia_de_venta, None, es_sena)},
        {'key': 'programas', 'label': 'Programas', 'unidad': '$', 'tone': 'cat-2',
         'help': 'Cash cobrado por día, abierto por programa. Aislá uno para ver su ritmo propio.',
         'series': [_sub('Todos', 'brand-secondary', _serie(dias, ventas, _dia_de_venta, monto))]
                   + _por_categoria(dias, ventas, _dia_de_venta, lambda f: f['programa'],
                                    monto, CAT_TONOS, fijas=(fijas or {}).get('programas'))},
    ]


def _series_setters(dias, start, end, setter_id):
    """Las del reporte diario (abiertas por canal) y las agendas generadas, día por día: las mismas
    fuentes que el tablero (ver `setter_analitica.series`). Hasta el 10/10/2026 eran los leads de
    ManyChat, con su respuesta y su cualificación de casi 100%."""
    return setter_analitica.series(dias, start, end, setter_id)


def _leads_por_ids(ids):
    """(personas, clientes) de las agendas con esos ids, para acotar las deudas y las fuentes al filtro."""
    from app import db
    from app.models import Appointment, Client
    personas, clientes = set(), set()
    ids = list(ids or [])
    for i in range(0, len(ids), 500):
        for puuid, cid in db.session.query(Appointment.person_uuid, Appointment.client_id).filter(
                Appointment.id.in_(ids[i:i + 500])):
            if puuid:
                personas.add(puuid)
            if cid:
                clientes.add(cid)
    lista = list(personas)
    for i in range(0, len(lista), 500):
        clientes.update(c for (c,) in db.session.query(Client.id).filter(Client.person_uuid.in_(lista[i:i + 500])))
    return personas, clientes


def por_cobrar_de(closer_id=None, clientes=None):
    """Lo que falta cobrar, A HOY. Reusa `CloserDashboardService._pending_collections`, que es de
    donde sale la misma cifra en el dashboard del closer y en su pool de llamadas cerradas: tener
    dos definiciones de la deuda ya pasó una vez y la pantalla mostraba $0 mientras el pool del
    mismo closer listaba 75 clientes debiendo $47.256.

    NO está acotado al período y no puede estarlo sin cambiar de pregunta. La deuda es un SALDO:
    sale de las inscripciones vivas menos lo pagado, sin fecha de corte. "Cuánto se debe hoy" y
    "cuánto se firmó del 1 al 30" son dos cosas distintas, y la segunda no es derivable —
    `FinancialSale` guarda el monto de cada cobro, no el total del contrato. Por eso el panel
    Cash muestra esta cifra rotulada "a hoy" en vez de un revenue del período que habría que
    inventar, y por eso `por_cobrar` no lleva delta: comparar el mismo saldo contra sí mismo
    daría 0% en todos los períodos.

    Se llama desde `resumen` y no desde `bloque_closers`: el bloque se ejecuta una vez por persona
    y por período comparado cuando lo pide `comparativas`, y esta consulta recorre todas las
    inscripciones del sistema.
    """
    _, totales = CloserDashboardService._pending_collections(closer_id, limit=0, solo_clientes=clientes)
    return {'total': totales['total'], 'vencido': totales['vencido'],
            'por_vencer': totales['por_vencer'], 'sin_plan': totales['sin_plan'],
            'clientes': totales['count'], 'clientes_vencido': totales['count_vencido'],
            'senas': totales['senas'], 'clientes_senas': totales['count_senas']}


def ingresos_por_fuente(start, end, closer_nombre=None, agendas=None, leads=None):
    """El Cash collected del período abierto por la fuente que trajo cada cobro: workshop,
    setting, VSL, Fulfillment o sin procedencia (pedido del usuario, 09/10/2026).

    No hay una clasificación propia: es la de Finanzas › Procedencia
    (`procedencia_ingresos_service`), la misma de la columna Fuente de las ventas y de la nómina. Lo
    que cambia es qué se reparte, para que la tarjeta cierre con «Cash collected» del mismo filtro:

      · las ventas son las del cash, con el mismo período, los mismos estados y el mismo filtro por
        closer (`ComercialService.ventas_de`, que comparte `vendio` con la tabla Ventas);
      · la base es el cash NETO (04/11/2026: todas las pantallas van en neto), la misma de Finanzas.

    La atribución se calcula sobre las ventas de TODO el período aunque se mire a un closer (ver
    `procedencia_de_ventas`): así un cobro cae en el mismo balde en «Mis datos» y en el equipo."""
    del_periodo, propias = ComercialService.ventas_de(start, end, closer_nombre)
    if leads is not None:
        # El Filtro completo de Analizar: solo los cobros de los leads de las agendas filtradas.
        propias = de_los_leads(propias, leads)
    return procedencia_de_ventas(cobros_de_closing(propias), contexto=del_periodo, base='neto', agendas=agendas)


def fuentes_de(start, end, prev_start=None, prev_end=None, closer_nombre=None, leads=None, leads_previo=None):
    """Analizar › «Ingresos por fuente»: `ingresos_por_fuente` del período y, si se compara, el
    monto del período comparado y el delta de cada fuente, con el mismo `delta` que los KPIs.

    Va fuera de `bloque_closers`, como `por_cobrar_de`: el bloque se corre por persona y por período
    en Comparativas y la atribución recorre todas las agendas. Acá se leen una sola vez para los
    dos períodos."""
    agendas = agendas_para_atribuir()
    actual = ingresos_por_fuente(start, end, closer_nombre, agendas, leads)
    # Las claves van siempre, en None sin comparación: el frontend no tiene que preguntar si están.
    actual['previo'] = actual['delta'] = None
    for p in actual['procedencias']:
        p['previo'] = p['delta'] = None
    if prev_start:
        previo = ingresos_por_fuente(prev_start, prev_end, closer_nombre, agendas, leads_previo)
        antes = {p['key']: p['monto'] for p in previo['procedencias']}
        for p in actual['procedencias']:
            p['previo'] = antes[p['key']]
            p['delta'] = delta(p['monto'], p['previo'], 'pct')
        actual['previo'] = previo['total']
        actual['delta'] = delta(actual['total'], previo['total'], 'pct')
    return actual


def _bloque_de(rol):
    return bloque_setters if rol == ROL_SETTERS else bloque_closers


def _kwargs_de(rol, miembro_id, nombre):
    if rol == ROL_SETTERS:
        return {'setter_id': miembro_id}
    return {'closer_id': miembro_id, 'closer_nombre': nombre}


def _deltas(actual, previo, modos):
    """`{clave: delta}` de las que tienen contra qué compararse (ver `delta`)."""
    salida = {}
    for clave, modo in modos.items():
        d = delta(actual.get(clave), previo.get(clave), modo)
        if d:
            salida[clave] = d
    return salida


def _deltas_etapas(actual, previo):
    """`{key: delta}` de cada etapa del embudo del setter: cuántas hubo contra el período comparado."""
    antes = {e['key']: e['n'] for e in previo}
    return {e['key']: d for e in actual if (d := delta(e['n'], antes.get(e['key']), 'pct'))}


def resumen(rol, start, end, prev_start=None, prev_end=None, miembro_id=None, segmento=None, paises=None,
            ids=None, ids_previo=None):
    """Todo lo que muestra la pestaña Analizar → Dashboard, con sus deltas.

    `ids` / `ids_previo` (ADR-W190): las agendas que dejó pasar el Filtro completo en cada período (Revisar
    filtra las filas y manda sus ids). Todo sale de ellas y de sus leads: cobros, deudas, fuentes y CAC."""
    con_ids = rol == ROL_CLOSERS and ids is not None
    miembro = User.query.get(miembro_id) if miembro_id else None
    nombre = miembro.username if miembro else None
    bloque = _bloque_de(rol)
    kwargs = _kwargs_de(rol, miembro_id, nombre)
    # El reporte diario del setter (ManyChat) no tiene segmento: el filtro es del closer.
    if segmento and rol == ROL_CLOSERS:
        kwargs['segmento'] = segmento
    if paises and rol == ROL_CLOSERS:
        kwargs['paises'] = paises

    # Los cobros del período son de los leads con una agenda filtrada en él o en el comparado: así entra la
    # venta de una llamada del mes anterior (el close rate real la cuenta) y no solo la de este mes.
    leads = _leads_por_ids(set(ids) | set(ids_previo or [])) if con_ids else None
    leads_previo = _leads_por_ids(ids_previo or []) if con_ids and prev_start else None
    actual = bloque(start, end, **kwargs, **({'ids': set(ids), 'leads': leads} if con_ids else {}))
    previo = (bloque(prev_start, prev_end, **kwargs,
                     **({'ids': set(ids_previo or []), 'leads': leads_previo} if con_ids else {}))
              if prev_start else None)

    deltas = _deltas(actual, previo, DELTAS[rol]) if previo else {}

    datos = {'rol': rol, 'actual': actual, 'previo': previo, 'deltas': deltas,
             'miembro': {'id': miembro.id, 'nombre': miembro.username} if miembro else None}
    # Fuera de `actual` a propósito: no es una cifra del período (ver `por_cobrar_de`).
    if rol == ROL_CLOSERS:
        datos['por_cobrar'] = por_cobrar_de(miembro_id, leads[1] if leads else None)
        # La tasa con la que se calcula `comision`: el tile Comisiones la usa para «Hoy» y «Posibles» (ADR-W434).
        datos['comision_tasa'] = CLOSER_RATE
        # Solo con closers, que es donde está el Cash collected con el que cierra.
        datos['fuentes'] = fuentes_de(start, end, prev_start, prev_end, nombre, leads, leads_previo)
        # CAC (09/11/2026): el gasto de Meta en los embudos que traen ventas ÷ clientes nuevos.
        # Con un filtro, la parte del gasto que le toca por sus agendas (ver `_adquisicion`). Una persona de
        # triage no cierra: sin CAC.
        filtrado = bool(miembro_id or segmento or paises or con_ids)
        if not (miembro and miembro.tiene_rol('triage')):
            datos['adquisicion'] = {
                'actual': _adquisicion(start, end, actual, filtrado),
                'previo': _adquisicion(prev_start, prev_end, previo, filtrado) if previo else None}
    else:
        # Los deltas de cada pestaña de canal (los de General son `deltas`) y la comisión del mes
        # en curso, que se mudó de «Mis agendas» a este tablero (pedido del 10/10/2026). Como
        # `por_cobrar`, la comisión no es una cifra del período: no va en `actual`.
        datos['deltas_canales'] = {canal: _deltas(actual['canales'][canal], previo['canales'][canal],
                                                  DELTAS_POR_CANAL)
                                   for canal in setter_analitica.CANALES} if previo else {}
        if previo:
            # Las flechas del embudo de punta a punta: por etapa en General y, en cada pestaña de
            # canal, las tres etapas que el reporte separa por canal.
            deltas['etapas'] = _deltas_etapas(actual['funnel'], previo['funnel'])
            for canal in setter_analitica.CANALES:
                datos['deltas_canales'][canal]['etapas'] = _deltas(
                    actual['canales'][canal], previo['canales'][canal],
                    {'entrantes': 'pct', 'cualificados': 'pct', 'agendas': 'pct'})
        datos['comision'] = setter_analitica.comision_de(miembro)
    return datos


def _fila_comparativa(rol, bloque):
    """Los números de una persona (o del equipo) para el ranking y el mapa."""
    if rol == ROL_SETTERS:
        # Las del ranking y el mapa, más lo que dice la bajada de cada una («494 entrantes»).
        return {**{k: bloque.get(k) for k in
                   ('entrantes', 'cualificacion', 'apertura', 'respuesta_aperturas', 'agendas', 'conversion',
                    'bienvenidas_respuesta',
                    'show_up', 'ventas_originadas', 'generadas', 'realizadas')},
                'bienvenidas_hechas': bloque['bienvenidas']['hechas'],
                'bienvenidas_respondidas': bloque['bienvenidas']['respondidas'],
                # Los denominadores de sus tasas: el peso de cada persona en el promedio del pie (`sobre`).
                'ap_con_respuesta': bloque.get('ap_con_respuesta'), 'base_show_up': bloque.get('base_show_up')}
    senas = bloque['senas']
    completo = next((p for p in bloque['payment_types'] if p['key'] == 'completo'), None)
    residency = next((p for p in bloque['programas'] if p['programa'] == 'Residency Roadmap'), None)
    cuotas = next((p for p in bloque['payment_types'] if p['key'] == 'cuota'), None)
    return {
        'cash': bloque['cash_neto'], 'show_up': bloque['show_up'], 'close_rate': bloque['close_rate'],
        'ticket': bloque['ticket'], 'comision': bloque['comision'], 'agendas': bloque['agendas'],
        'ventas': bloque['ventas'],
        'close_presentacion': bloque['close_presentacion'],
        'close_rate_senas': pct(bloque['cierres']['ventas'] + bloque['cierres']['senas'], bloque['asistieron']),
        'asistieron': bloque['asistieron'], 'presentaciones': bloque['presentaciones'],
        'senas_cierre': bloque['cierres']['senas'], 'cierres_ventas': bloque['cierres']['ventas'],
        'senas_conversion': senas['conversion'],
        'senas_detalle': '{} de {} señas'.format(senas['completo'] + senas['parcial'], senas['total']),
        'completo_pct': pct(completo['ventas'] if completo else 0, bloque['ventas']),
        'residency_pct': pct(residency['ventas'] if residency else 0, bloque['ventas']),
        'revenue': bloque['revenue'],
        'cash_cuotas': cuotas['cash'] if cuotas else 0.0,
        'show_up_1': bloque['show_up_1'], 'show_up_2': bloque['show_up_2'],
        'presentacion_rate': bloque['presentacion_rate'],
        # Los denominadores de sus tasas: el peso de cada persona en el promedio del pie (`sobre`, ADR-W469).
        'ticket_n': bloque.get('ticket_n'), 'base_llamadas': bloque.get('base_llamadas'),
        'base_1': bloque.get('base_1'), 'base_2': bloque.get('base_2'), 'senas_total': senas['total'],
    }


def _con_actividad(rol, datos):
    """Si la persona tuvo algo que contar en el período: agendas, ventas o (setters) entrantes."""
    claves = ('entrantes', 'agendas', 'ventas_originadas') if rol == ROL_SETTERS else ('agendas', 'ventas', 'cash')
    return any(datos.get(k) for k in claves)


def comparativas(rol, start, end, prev_start=None, prev_end=None, yo=None):
    """Ranking por métrica + mapa del equipo, con el delta de cada persona en cada métrica.

    Con Setters trae además `embudos` (pedido del usuario, 10/10/2026): el embudo de punta a punta de
    cada setter y el del equipo, del reporte diario a las ventas. Son el `funnel` de los MISMOS
    bloques del ranking, así que las dos mitades no pueden contar distinto. Los reportes de todo el
    equipo se leen una sola vez por período y se reparten (`setter_analitica.lecturas_por_setter`):
    el bloque de cada persona ya recorre sus agendas.
    """
    # Con los inactivos: quien ya no está sigue en los períodos en que trabajó (caso Giancarlo, 21/12/2026).
    miembros = ComercialService.miembros_comparativas(rol, yo, con_inactivos=True)
    bloque = _bloque_de(rol)
    de_setters = rol == ROL_SETTERS
    reportes = {}
    if de_setters:
        reportes['actual'] = setter_analitica.lecturas_por_setter(start, end)
        if prev_start:
            reportes['previo'] = setter_analitica.lecturas_por_setter(prev_start, prev_end)

    def kwargs(miembro, periodo='actual'):
        base = _kwargs_de(rol, miembro['id'] if miembro else None, miembro['nombre'] if miembro else None)
        if not de_setters:
            base['con_reales'] = False
        if de_setters:
            de_cada_uno = reportes[periodo]
            # El equipo: los reportes de todos los setters, también los de alguien que ya no está
            # activo (como cuenta el sistema sus agendas).
            base['pares'] = (de_cada_uno.get(miembro['id'], []) if miembro
                             else [p for pares in de_cada_uno.values() for p in pares])
        return base

    filas, bloques = [], {}
    for m in list(miembros):
        bloques[m['id']] = bloque(start, end, **kwargs(m))
        datos = _fila_comparativa(rol, bloques[m['id']])
        if m.get('inactivo') and not _con_actividad(rol, datos):
            miembros.remove(m)  # un inactivo sin nada en el período no ocupa fila
            continue
        deltas = {}
        if prev_start:
            anterior = _fila_comparativa(rol, bloque(prev_start, prev_end, **kwargs(m, 'previo')))
            for metrica in METRICAS[rol]:
                modo = 'pts' if metrica['formato'] == 'pct' else 'pct'
                d = delta(datos.get(metrica['key']), anterior.get(metrica['key']), modo)
                if d:
                    deltas[metrica['key']] = d
        # `fuera`: quien mira y no suma a la fila Equipo (ADR-W445); la tabla lo marca.
        filas.append({'id': m['id'], 'nombre': m['nombre'], 'fuera': bool(m.get('fuera')),
                      'inactivo': bool(m.get('inactivo')), **datos, 'deltas': deltas})

    # El bloque del equipo entero. La tabla ya no lo muestra en su pie (ADR-W469: el pie suma y promedia
    # las filas que se ven); lo siguen usando los embudos de los setters y el close rate real.
    bloque_equipo = bloque(start, end, **kwargs(None), **({} if de_setters else {'sin_excluidos': True}))
    equipo = _fila_comparativa(rol, bloque_equipo)

    salida = {'rol': rol, 'metricas': METRICAS[rol], 'columnas_info': COLUMNAS_INFO[rol],
              'filas': filas, 'equipo': equipo}
    if de_setters:
        salida['embudos'] = {
            'filas': [{'id': m['id'], 'nombre': m['nombre'], 'etapas': bloques[m['id']]['funnel']}
                      for m in miembros],
            'equipo': {'id': 'equipo', 'nombre': 'Equipo', 'etapas': bloque_equipo['funnel']},
        }
    return salida
