"""Libro de agendas del closer — pestaña "Agendas" de Mi cartera.

Lista TODAS las citas (`Appointment`) del closer dentro de un rango de días, cada una con un
único estado derivado, para que pueda corroborar cuántas agendas tiene realmente y en qué quedó
cada una. A diferencia del mazo (`/closer/deck`), que solo muestra lo pendiente de cada bandeja,
esto es el registro completo: nada se filtra por "todavía hay algo que hacer".

Los ids de período son los mismos que usa "Ver mis datos" (`CloserDashboardService.
_range_for_period` / PerformanceFilters.jsx) a propósito: "Este mes" tiene que significar lo
mismo en las dos pestañas para que el closer pueda cruzar los números. La única diferencia es
que acá el "hoy" y los límites del día se calculan en la zona horaria del closer
(`user_time_service`), no en la del servidor — la lista se lee fecha por fecha y una agenda de
las 22:00 de Caracas no puede aparecer bajo el día siguiente.
"""
from datetime import date, datetime, timedelta

from sqlalchemy import func
from sqlalchemy.orm import joinedload

from app import db
from app.models import Appointment, FinancialSale, User
from app.services import pagos_copia
from app.services.closer_followup_service import CloserFollowUpService
from app.services.user_time_service import hoy_del_usuario, limites_rango_utc, zona_del_usuario

# El `closer_result` que deja el barrido de mantenimiento (`CloserService.archive_stale_backlog`)
# en la agenda que nadie confirmó ni reportó en 30 días, y la firma que agrega a sus notas. Hasta el
# 10/10/2026 el barrido escribía 'Lead Perdido', el mismo valor con el que un closer descarta un
# lead: de 2589 «Lead perdido» de la base, 2569 eran del barrido, y el dueño no entendía qué quería
# decir el estado. Ahora cada uno tiene el suyo (la migración a3f6c9e2b815 pasó las viejas).
ARCHIVADA_SIN_REPORTE = 'Archivada sin reporte'
NOTA_ARCHIVADA = '[Sistema] Archivado automáticamente'

# Qué quiere decir cada uno de esos dos estados, en una oración: es el tooltip de su chip en todas
# las pantallas (Revisar, la ficha, Mis agendas del setter). Viaja con el vocabulario (`ayuda`), así
# que el frontend no tiene su propia copia salvo la del mazo, que lee el valor crudo (ver
# `frontend/src/utils/estadosAgenda.js`, que un test compara contra estas).
AYUDA_ESTADO = {
    'lead_perdido': 'El closer lo descartó.',
    'archivada_sin_reporte': 'Nadie la reportó en 30 días; el sistema la archivó.',
    'descalificada': 'El closer vio que el lead no calificaba.',
}

# El `closer_result` que deja el botón «Descalificado» de la confirmación (ficha › Confirmación,
# 23/10/2026). Es una cancelación por decisión del closer: la llamada no se hace, pero se marca
# aparte para medir cuántas agendas descalifican los closers. Las que el formulario de Agendas 2.0
# corta solas no llegan a ser una agenda (`SchedIntento`): se cuentan en `descalificados_service`.
#
# «No Lead» es lo mismo con otro nombre (el closer vio que el lead no calificaba): desde el
# 23/10/2026 se deriva como `descalificada` (ver `_DESCALIFICADA`) y el botón «Descartar lead» de la
# confirmación, que lo escribía, se quitó. El valor crudo 'No Lead' no se migra: lo siguen escribiendo
# el árbol de «Resultado» y la hoja, y se lee igual.
DESCALIFICADA = 'Descalificado'

# Un solo catálogo para el backend (clasificación y conteos) y el frontend (chips, colores,
# orden). El orden es el del ciclo de vida de una agenda: antes de la llamada, después, y
# los cierres que la sacan del circuito.
ESTADOS = [
    {'key': 'por_confirmar', 'label': 'Por confirmar', 'color': '#D9A441',
     'desc': 'La llamada todavía no llegó y no está confirmada.'},
    {'key': 'confirmada', 'label': 'Confirmada', 'color': '#4E8BD8',
     'desc': 'Confirmada, esperando la fecha de la llamada.'},
    {'key': 'sin_reportar', 'label': 'Sin reportar', 'color': '#FF3FA4',
     'desc': 'La hora ya pasó y no se reportó qué pasó en la llamada.'},
    {'key': 'reportada_sin_resultado', 'label': 'Reportada · sin resultado', 'color': '#C77DA3',
     'desc': 'El closer la marcó como reportada en el mazo (reagendó, hizo un seguimiento…) pero no '
             'quedó un resultado de llamada (Asistió, No show…). Ábrela para completarlo.'},
    {'key': 'show_up', 'label': 'Asistió', 'color': '#2FBF8F',
     'desc': 'Show up: el lead asistió a la llamada.'},
    {'key': 'segunda_llamada', 'label': '2da llamada', 'color': '#22D3C4',
     'desc': 'Se agendó una segunda llamada (la nueva agenda es otra fila).'},
    {'key': 'no_show', 'label': 'No show', 'color': '#E85C4A',
     'desc': 'El lead no se presentó.'},
    {'key': 'reagendada', 'label': 'Reagendada', 'color': '#8B5CF6',
     'desc': 'Se movió a otra fecha (la nueva agenda es otra fila).'},
    {'key': 'cancelada', 'label': 'Cancelada', 'color': '#94A3B8',
     'desc': 'Cancelada antes de la llamada.'},
    {'key': 'lead_perdido', 'label': 'Lead perdido', 'color': '#F97316',
     'desc': AYUDA_ESTADO['lead_perdido']},
    {'key': 'archivada_sin_reporte', 'label': ARCHIVADA_SIN_REPORTE, 'color': '#A8A29E',
     'desc': AYUDA_ESTADO['archivada_sin_reporte']},
    {'key': 'descalificada', 'label': 'Descalificada', 'color': '#E11D48',
     'desc': AYUDA_ESTADO['descalificada']},
]
ESTADO_LABELS = {e['key']: e['label'] for e in ESTADOS}

# Estados de una agenda que todavía no tiene un resultado real de llamada. Son los únicos sobre
# los que tiene sentido "marcar como duplicada" (nunca se cancela una llamada con resultado real)
# y los que suman al KPI "Todavía sin resultado". El frontend tiene su propia copia
# (CarteraAgendasPane.jsx: ESTADOS_SIN_REPORTAR): si se cambia acá, cambiarla allá.
ESTADOS_SIN_RESULTADO = ('por_confirmar', 'confirmada', 'sin_reportar', 'reportada_sin_resultado')

# Valores crudos de `closer_result` tal como los escriben los distintos orígenes (el closer
# desde el mazo, la sincronización del Registro de Agendas en `BookingService`, cargas
# históricas). Se comparan en minúsculas y sin espacios en los bordes.
_SHOW_UP = {'show up', 'show_up', 'showup', 'cerrada', 'cerrado', 'cerrado/a', 'completada', 'terminada'}
_NO_SHOW = {'no show', 'no_show', 'noshow'}
_SEGUNDA = {'2da call', '2th call', '2da llamada', 'follow up'}
_LEAD_PERDIDO = {'lead perdido', 'perdido'}
_ARCHIVADA = {ARCHIVADA_SIN_REPORTE.lower()}
# 'no lead' incluido: es lo mismo que descalificado (ver `DESCALIFICADA`).
_DESCALIFICADA = {DESCALIFICADA.lower(), 'descalificada', 'no lead'}
_CANCELADA = {'cancelado', 'cancelada'}
_REAGENDADA = {'reagendado', 'reagendada', 'reprogramado', 'reprogramada'}
_PENDIENTE = {'', 'pendiente'}


def no_ocurrio(closer_result, result):
    """Si la cita se movió o se canceló (nunca ocurrió en esa fecha): no dice quién es el dueño del lead. Una cita
    reagendada queda con su fecha vieja, y si era más tarde que la nueva pasaba por «la última» y le daba el cliente a
    su closer (Mario, 17/12/2026: un cliente que cerró Marlon le aparecía a Mario para cobrar)."""
    cr = (closer_result or '').strip().lower()
    res = (result or '').strip().lower()
    return bool({cr, res} & (_CANCELADA | _REAGENDADA))

# Resultados de llamada que las cargas viejas de agendas guardaron en `result` en vez de en
# `closer_result` (ver derivar_estado): Show up, No show y 'Follow Up' (2da llamada). NO entra
# '2TH Call': lo escribe el flujo de segunda llamada en la agenda NUEVA, que sigue pendiente — no
# es un resultado.
_RESULTADO_EN_RESULT = _SHOW_UP | _NO_SHOW | {'follow up'}

PERIODOS = ('hoy', 'ayer', '7d', '30d', 'mes', 'mes_pasado', '90', 'custom', 'proximas', 'todo')

# Tamaño de los lotes para las cláusulas IN sobre FinancialSale (SQLite viejo corta en 999
# variables por consulta; con "Todo" un closer puede tener miles de agendas).
_IN_CHUNK = 400


def _parse_iso(value):
    try:
        return date.fromisoformat(value) if value else None
    except (TypeError, ValueError):
        return None


def _rango_de_periodo(period, today, start_date=None, end_date=None):
    """(inicio, fin) como fechas calendario del usuario. `None` en una punta = sin límite.
    Misma tabla que `CloserDashboardService._range_for_period`, más 'proximas' y 'todo'."""
    if period == 'todo':
        return None, None
    if period == 'proximas':
        return today, None
    if period == 'custom':
        start, end = _parse_iso(start_date), _parse_iso(end_date)
        if start and end:
            return (end, start) if start > end else (start, end)
    if period == 'hoy':
        return today, today
    if period == 'ayer':
        ayer = today - timedelta(days=1)
        return ayer, ayer
    if period == '7d':
        return today - timedelta(days=6), today
    if period == '30d':
        return today - timedelta(days=29), today
    if period == '90':
        return today - timedelta(days=89), today
    if period == 'mes_pasado':
        fin_mes_pasado = today.replace(day=1) - timedelta(days=1)
        return fin_mes_pasado.replace(day=1), fin_mes_pasado
    return today.replace(day=1), today


def _clean_email(value):
    v = (value or '').strip().lower()
    return v if v and v != 'n/a' and '@' in v else None


def _clean_ig(value):
    v = (value or '').strip().lstrip('@').lower()
    return v if v and v != 'n/a' else None


def derivar_estado(appt, now_utc):
    """Un solo estado por agenda, a partir de `closer_result` (lo que reportó el closer o
    sincronizó el Registro de Agendas), `result` (etapa de confirmación) y la hora de la cita.

    `is_rescheduled` NO entra acá: se marca en la agenda NUEVA que nace de una reagenda (ver
    `CloserService.process_agenda`), no en la que se movió — la movida queda con
    `closer_result='Reagendado'`. Tratarlo como "reagendada" pondría en ese estado a la cita
    vigente, que en realidad está por confirmar.

    `closer_processed` es lo que el mazo usa para su columna "Reportadas": una llamada ya pasada
    sin resultado pero con `closer_processed=True` la ve el closer como reportada, y llamarla
    "Sin reportar" acá contradecía su propio tablero (en producción, 57 agendas: reagendadas desde
    Confirmación antes del arreglo del 8/sep, cargas históricas y seguimientos que no dejan
    resultado de llamada). Sin inventar un resultado, se muestra aparte como
    'reportada_sin_resultado'."""
    cr = (appt.closer_result or '').strip().lower()
    res = (appt.result or '').strip().lower()

    # Las cargas viejas (mayo-junio 2026) guardaron el resultado de la llamada en `result`
    # ('Show Up', 'No Show', 'Cerrada', 'Follow Up'...) y dejaron `closer_result` vacío: sin esto una
    # llamada ya reportada figuraba como "Sin reportar" (~80 agendas en producción). Solo se mira
    # `result` si el closer no puso ningún resultado — lo que él escribió manda siempre.
    resultado = res if (cr in _PENDIENTE and res in _RESULTADO_EN_RESULT) else cr

    if resultado in _SHOW_UP:
        return 'show_up'
    if resultado in _NO_SHOW:
        return 'no_show'
    if resultado in _SEGUNDA:
        return 'segunda_llamada'
    if cr in _LEAD_PERDIDO:
        return 'lead_perdido'
    if cr in _ARCHIVADA:
        return 'archivada_sin_reporte'
    if cr in _DESCALIFICADA:
        return 'descalificada'
    if cr in _CANCELADA or res in _CANCELADA:
        return 'cancelada'
    if cr in _REAGENDADA or res in _REAGENDADA:
        return 'reagendada'
    # Sin resultado del closer todavía —o con uno que no se reconoce: antes era "Otro estado", un
    # rótulo que no le servía a nadie (02/10/2026)—: depende de si la llamada ya pasó.
    if appt.start_time and appt.start_time > now_utc:
        return 'confirmada' if res == 'confirmado' else 'por_confirmar'
    return 'reportada_sin_resultado' if appt.closer_processed else 'sin_reportar'


def contar_no_show_y_canceladas(start_date=None, desde=None, hasta=None):
    """Cuántas agendas son «No show» y cuántas «Cancelada», como dos cuentas DISTINTAS.

    Antes los KPI de `/deck/stats/kpis` (closer y setter) sumaban las dos en «canceladas». No son
    lo mismo: una cancelada avisó antes y no hubo llamada que perder; un no show faltó a una que sí
    estaba en pie. Mismo criterio que `derivar_estado`, para que el KPI coincida con el libro:

      · No show: `closer_result` o `result` valen «No show» (las cargas viejas lo guardaron en
        `result`). Gana sobre cancelada: si una fila dice las dos cosas, falló a la llamada.
      · Cancelada: `closer_result` o `result` valen «Cancelado/Cancelada» y no es no show.

    Efecto sobre los números de antes: «canceladas» deja de incluir los no show y pasa a incluir
    los «Cancelado» que escribe Confirmación (el KPI solo miraba «Cancelada»). Limitación: no hay
    forma de saber desde los datos actuales si una fila vieja «Cancelada» era en realidad un no
    show mal cargado.

    Filtra por `start_time` (>= `start_date`, o dentro de `desde`/`hasta` si se pasan).
    """
    cr = func.lower(func.trim(func.coalesce(Appointment.closer_result, '')))
    res = func.lower(func.trim(func.coalesce(Appointment.result, '')))
    es_no_show = db.or_(cr.in_(_NO_SHOW), res.in_(_NO_SHOW))
    es_cancelada = db.and_(db.or_(cr.in_(_CANCELADA), res.in_(_CANCELADA)), db.not_(es_no_show))

    def contar(cond):
        q = Appointment.query.filter(cond)
        if start_date:
            q = q.filter(Appointment.start_time >= start_date)
        if desde is not None:
            q = q.filter(Appointment.start_time >= desde)
        if hasta is not None:
            q = q.filter(Appointment.start_time <= hasta)
        return q.count()

    return {'no_show': contar(es_no_show), 'canceladas': contar(es_cancelada)}


# Ventana para considerar dos citas del mismo cliente "la misma agenda cargada dos veces". Seis
# horas: una sincronizacion repetida crea la copia con el mismo horario o a minutos de distancia,
# y dos llamadas REALES al mismo lead el mismo dia se agendan mas separadas que esto.
VENTANA_DUPLICADO = timedelta(hours=6)


def hermana_duplicada(appt):
    """La otra cita del mismo cliente y del mismo closer a menos de `VENTANA_DUPLICADO`, si hay.

    Es la condicion que hace de una agenda una duplicada: sola, una cita sin resultado no dice
    nada, y sin la hermana no habria a donde mover el historial.
    """
    if not appt.client_id or not appt.start_time:
        return None
    return Appointment.query.filter(
        Appointment.client_id == appt.client_id,
        Appointment.closer_id == appt.closer_id,
        Appointment.id != appt.id,
        Appointment.start_time >= appt.start_time - VENTANA_DUPLICADO,
        Appointment.start_time <= appt.start_time + VENTANA_DUPLICADO,
    ).first()


def marcar_duplicada(appt):
    """Cancela una agenda por ser una copia de otra. Devuelve (ok, mensaje, id_conservado).

    Nacio como caso real (Nerina con la lead "Mia Sky", 10/sep/2026): dos citas identicas —mismo
    cliente, mismo horario— de una sincronizacion procesada dos veces; una quedo "Show up" con la
    llamada real y la otra huerfana sin reportar, inflando el total de agendas.

    Dos guardas que son la razon de que esta accion sea segura:

      · **Solo cancela la copia todavia SIN resultado.** Nunca la que ya tiene uno real, asi que
        no puede borrar el historial de una llamada que si ocurrio.
      · **Exige una hermana cercana.** Sin otra cita del mismo cliente a menos de seis horas no
        es una duplicada, es una agenda sin reportar — y esas se resuelven reportandolas.

    Reusa `CloserService.process_agenda` (el mismo camino que "Cancelo" desde el mazo) para que
    quede el mismo rastro de auditoria: el comentario en el cliente y el borrado del evento de
    Google Calendar.

    Vive en el servicio y no en la vista porque la piden dos pantallas — el modal del lead del
    dashboard comercial y, mientras exista, la ruta del mazo — y las dos tienen que aplicar las
    mismas dos guardas. Quien puede hacerlo lo decide cada ruta, que es lo unico que cambia entre
    las dos (un closer solo sobre sus agendas; la direccion comercial sobre cualquiera).
    """
    from app.services.closer_service import CloserService

    if not appt.client_id or not appt.start_time:
        return False, 'Esta agenda no tiene cliente u hora validos', None

    estado = derivar_estado(appt, datetime.utcnow())
    if estado not in ESTADOS_SIN_RESULTADO:
        return False, 'Esta agenda ya tiene un resultado reportado — no se puede marcar como duplicada.', None

    hermana = hermana_duplicada(appt)
    if not hermana:
        return False, 'No se encontro otra agenda cercana de este cliente — no parece una duplicada.', None

    CloserService.process_agenda(
        closer_id=appt.closer_id,
        appt_id=appt.id,
        data={
            'status': 'Cancelado',
            'role': 'closer',
            'note': f'Agenda duplicada — se conserva la cita #{hermana.id} del mismo cliente.',
        },
        is_admin=True,
    )
    db.session.commit()
    return True, 'Agenda marcada como duplicada y cancelada', hermana.id


class CloserAgendasService:

    @staticmethod
    def _contactos_y_ventas(appts, *extra):
        """(emails, igs, ids, filas): los contactos de los clientes de `appts` y las filas de
        `FinancialSale` que son suyas, leídas en lotes: las de su persona y las atadas por id; por
        email o instagram, solo las que no tienen persona (`filtro_de_pagos`).

        Cada fila trae `mail_cliente, instagram, client_id` seguidas de las columnas de `extra`.
        Es la mitad de consulta de `_ventas_por_contacto` y de `_tipos_por_contacto`: las dos
        cruzan con el MISMO criterio y solo cambian qué miran de cada venta."""
        emails = {e for e in (_clean_email(a.client.email) for a in appts if a.client) if e}
        igs = {i for i in (_clean_ig(a.client.instagram) for a in appts if a.client) if i}
        ids = {a.client_id for a in appts if a.client_id}
        if not emails and not igs and not ids:
            return emails, igs, ids, []

        def _chunks(values):
            values = sorted(values)
            for i in range(0, len(values), _IN_CHUNK):
                yield values[i:i + _IN_CHUNK]

        columnas = (pagos_copia.MAIL, pagos_copia.INSTAGRAM, FinancialSale.client_id) + extra
        rows = []
        for lote in _chunks(emails):
            rows += db.session.query(*columnas).filter(
                FinancialSale.person_uuid.is_(None), pagos_copia.MAIL_NORMALIZADO.in_(lote)).all()
        for lote in _chunks(igs):
            rows += db.session.query(*columnas).filter(
                FinancialSale.person_uuid.is_(None),
                pagos_copia.IG_NORMALIZADO.in_(lote)).all()
        # En las que tienen persona la copia no cuenta: viajan sin mail ni instagram, así no cruzan
        # con el contacto de otro cliente de la lista.
        for lote in _chunks(ids):
            rows += [(None, None, *fila[2:-1]) if fila[-1] else tuple(fila[:-1])
                     for fila in db.session.query(*columnas, FinancialSale.person_uuid)
                     .filter(FinancialSale.client_id.in_(lote)).all()]
        # Los pagos de la persona de cada cliente cuentan como atados a ese cliente: se devuelven
        # con su client_id, así los que llaman no cambian.
        cliente_de_persona = {a.client.person_uuid: a.client_id for a in appts if a.client and a.client.person_uuid}
        for lote in _chunks(cliente_de_persona):
            rows += [(None, None, cliente_de_persona[fila[-1]], *fila[3:-1])
                     for fila in db.session.query(*columnas, FinancialSale.person_uuid)
                     .filter(FinancialSale.person_uuid.in_(lote)).all()]
        return emails, igs, ids, rows

    @staticmethod
    def _tipos_por_contacto(appts):
        """Qué tipos de pago tiene cada contacto: {email → set}, {instagram → set} y
        {client_id → set} con el tipo canónico de `SheetsService.parse_tipo_pago` ('completo',
        'parcial', 'seña', 'cuota'...; 'otro' si no se reconoce).

        Existe porque "tiene una venta cruzada" no alcanza para el close rate: una seña es una
        reserva y no un cierre, y el cruce de `_ventas_por_contacto` no mira el tipo. Solo cuentan
        las ventas vigentes, con el mismo criterio que la tabla Ventas del dashboard comercial
        (`estado` vacío, 'Completada' o 'Confirmada'): una venta anulada no cerró nada."""
        from app.services.sheets_service import SheetsService

        emails, igs, ids, rows = CloserAgendasService._contactos_y_ventas(
            appts, FinancialSale.tipo_pago, FinancialSale.estado)
        por_email, por_ig, por_id = {}, {}, {}
        for mail, ig, client_id, tipo_pago, estado in rows:
            if (estado or '').strip().lower() not in ('', 'completada', 'confirmada'):
                continue
            tipo = SheetsService.parse_tipo_pago(tipo_pago)[1] or 'otro'
            mail_c, ig_c = _clean_email(mail), _clean_ig(ig)
            if mail_c in emails:
                por_email.setdefault(mail_c, set()).add(tipo)
            if ig_c in igs:
                por_ig.setdefault(ig_c, set()).add(tipo)
            if client_id in ids:
                por_id.setdefault(client_id, set()).add(tipo)
        return por_email, por_ig, por_id

    @staticmethod
    def _ventas_por_contacto(appts, identifiers):
        """Cruce en lote cita→venta con el mismo criterio que `CloserFollowUpService.
        _client_has_sale` (`_contactos_y_ventas`), pero en una sola pasada para toda la lista en vez
        de una consulta por fila. Devuelve tres diccionarios {email → es_propia}, {instagram → es_propia}
        y {client_id → es_propia}; "propia" = `email_vendedor` es de este closer (mismo mapeo que
        usan Mi cartera y las estadísticas)."""
        emails, igs, ids, rows = CloserAgendasService._contactos_y_ventas(
            appts, FinancialSale.email_vendedor)
        por_email, por_ig, por_id = {}, {}, {}

        for mail, ig, client_id, vendedor in rows:
            propia = (vendedor or '').strip().lower() in identifiers
            mail_c, ig_c = _clean_email(mail), _clean_ig(ig)
            if mail_c in emails:
                por_email[mail_c] = por_email.get(mail_c, False) or propia
            if ig_c in igs:
                por_ig[ig_c] = por_ig.get(ig_c, False) or propia
            if client_id in ids:
                por_id[client_id] = por_id.get(client_id, False) or propia
        return por_email, por_ig, por_id

    @staticmethod
    def _fase_modal(appt, estado, venta):
        """Con qué flujo abrir el modal del lead al hacer clic en la fila (mismo criterio que
        `CloserFollowUpService.get_client_lead_stage`, pero para ESTA cita puntual)."""
        if estado in ('por_confirmar', 'confirmada'):
            return 'confirm', None
        # Sin resultado (nunca reportada, o marcada reportada sin resultado): lo que falta es el
        # reporte de la llamada, no un seguimiento.
        if estado in ('sin_reportar', 'reportada_sin_resultado'):
            return 'call', None
        if not appt.seguimiento_realizado:
            tipo = CloserFollowUpService._effective_tipo(appt, has_sale=venta)
            if tipo in ('tomada', 'no_tomada'):
                return 'seg', tipo
        # Ya reportada y sin seguimiento pendiente: se abre en modo reporte para revisar/corregir.
        return 'call', None

    @staticmethod
    def _serialize(appt, estado, venta, venta_propia):
        client = appt.client
        fase, tipo = CloserAgendasService._fase_modal(appt, estado, venta)
        return {
            'id': appt.id,
            'client_id': appt.client_id,
            'person_uuid': appt.client.person_uuid if appt.client else None,
            'lead_name': (client.full_name or client.email or 'Sin Nombre') if client else 'Sin Cliente',
            'instagram': (client.instagram or '') if client else '',
            'phone': (client.phone or '') if client else '',
            'email': (client.email or '') if client else '',
            'grupo': (client.grupo if client else None) or None,
            'start_time': appt.start_time.isoformat() if appt.start_time else None,
            'created_at': appt.created_at.isoformat() if appt.created_at else None,
            'updated_at': appt.updated_at.isoformat() if appt.updated_at else None,
            'origin': appt.origin or '',
            'setter_name': appt.setter.username if appt.setter else '',
            'examen': appt.examen or '',
            'result': appt.result or '',
            'closer_result': appt.closer_result or '',
            'closer_processed': bool(appt.closer_processed),
            'is_rescheduled': bool(appt.is_rescheduled),
            'estado': estado,
            'estado_label': ESTADO_LABELS[estado],
            'seguimiento_tipo': appt.seguimiento_tipo or tipo,
            'fecha_seguimiento': appt.fecha_seguimiento or None,
            'seguimiento_realizado': bool(appt.seguimiento_realizado),
            'closer_notes': appt.closer_notes or '',
            'venta': venta,
            'venta_propia': venta_propia,
            'fase': fase,
            'tipo': tipo,
        }

    @staticmethod
    def get_ledger(closer_id, period='mes', start_date=None, end_date=None):
        from app.services.closer_service import CloserService

        user = User.query.get(closer_id) if closer_id else None
        if period not in PERIODOS:
            period = 'mes'
        vacio = {
            'items': [], 'estados': ESTADOS,
            'counts': {'total': 0, 'por_estado': {e['key']: 0 for e in ESTADOS}, 'con_venta': 0, 'venta_propia': 0},
            'rango': {'period': period, 'start': None, 'end': None, 'timezone': None, 'hoy': None},
        }
        if not user:
            return vacio

        today = hoy_del_usuario(user)
        start, end = _rango_de_periodo(period, today, start_date, end_date)

        query = Appointment.query.options(joinedload(Appointment.client), joinedload(Appointment.setter)) \
            .filter(Appointment.closer_id == user.id)
        if start and end:
            inicio_utc, fin_utc = limites_rango_utc(user, start, end)
            query = query.filter(Appointment.start_time >= inicio_utc, Appointment.start_time <= fin_utc)
        elif start:
            inicio_utc, _ = limites_rango_utc(user, start, start)
            query = query.filter(Appointment.start_time >= inicio_utc)

        appts = query.order_by(Appointment.start_time.desc(), Appointment.id.desc()).all()

        identifiers = {e.lower() for e in CloserService._resolve_sale_identifiers(user)}
        ventas_email, ventas_ig, ventas_id = CloserAgendasService._ventas_por_contacto(appts, identifiers)

        now_utc = datetime.utcnow()
        items = []
        counts = {'total': 0, 'por_estado': {e['key']: 0 for e in ESTADOS}, 'con_venta': 0, 'venta_propia': 0}
        for a in appts:
            estado = derivar_estado(a, now_utc)
            mail_c = _clean_email(a.client.email) if a.client else None
            ig_c = _clean_ig(a.client.instagram) if a.client else None
            venta = (mail_c in ventas_email) or (ig_c in ventas_ig) or (a.client_id in ventas_id)
            venta_propia = bool(ventas_email.get(mail_c) or ventas_ig.get(ig_c)
                                or ventas_id.get(a.client_id))
            items.append(CloserAgendasService._serialize(a, estado, venta, venta_propia))
            counts['total'] += 1
            counts['por_estado'][estado] += 1
            counts['con_venta'] += 1 if venta else 0
            counts['venta_propia'] += 1 if venta_propia else 0

        return {
            'items': items,
            'estados': ESTADOS,
            'counts': counts,
            'rango': {
                'period': period,
                'start': start.isoformat() if start else None,
                'end': end.isoformat() if end else None,
                'timezone': zona_del_usuario(user).zone,
                'hoy': today.isoformat(),
            },
        }

