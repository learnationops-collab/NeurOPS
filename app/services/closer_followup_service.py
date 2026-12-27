import logging
import os
from datetime import date, datetime, time, timedelta
from app import db
from app.models import Appointment, FinancialSale, User
from app.services import baja_service, deuda_service
from app.services.lead_cobro_service import UMBRAL_DEUDA, resolver_etapa
from app.services.cobrador import cobrador, ids_que_cobran_lo_suyo
from sqlalchemy import or_, and_, func

logger = logging.getLogger(__name__)

# Cadencia automática de reintentos (días desde el intento anterior), igual al prototipo v7.
CADENCIA = [0, 3, 7]  # 3 contactos en una semana; despues del tercero, lead perdido (13/11/2026)
META_DIARIA = 50

TIPOS_SEGUIMIENTO = {
    'no_tomada': {'label': 'Llamadas no tomadas', 'desc': 'No shows, cancelaciones y reprogramaciones', 'icon': '📵'},
    'tomada': {'label': 'Llamadas tomadas', 'desc': 'Asistieron y quedó una decisión o una 2ª llamada', 'icon': '🎤'},
    'cerrada': {'label': 'Llamadas cerradas', 'desc': 'Clientes: cobranza, renovación y upsell', 'icon': '💰'},
}

PROGRAM_CODE_NAMES = {'AL': 'Ace Learners', 'RR': 'Residency Roadmap', 'SI': 'Specialist Initiative', 'LT': 'Low Ticket', 'EL': 'Elite Learners'}

# closer_result que implican "no_tomada" aunque el closer nunca haya programado explícitamente
# un seguimiento (ej. reportó la llamada como No Show pero cerró el modal sin asignar fecha).
DERIVABLE_NO_TOMADA = {'no show', 'cancelado', 'cancelada'}


def reminders_enabled():
    """Interruptor global de los recordatorios de seguimiento por WhatsApp.

    Encendido por defecto desde el 16/08/2026. Estuvo apagado entre el 14 y el 16 porque el
    mecanismo de entonces avisaba de todos los seguimientos automáticamente y saturaba; ahora
    cada aviso lo pide el closer explícitamente al programar su seguimiento
    (`followup_reminder_enabled` + `followup_reminder_time`), así que el interruptor global pasa
    a ser solo un freno de emergencia: `FOLLOWUP_REMINDERS_ENABLED=false` corta todo sin tocar
    código. Se lee en cada llamada para que cambiarlo en el hosting surta efecto con reiniciar."""
    return os.environ.get('FOLLOWUP_REMINDERS_ENABLED', 'true').strip().lower() in ('true', '1', 'yes')


def parse_reminder_time(valor):
    """Normaliza la hora del aviso a 'HH:MM', o None si no es una hora válida.

    Llega del `<input type="time">` del navegador, que manda 'HH:MM' o a veces 'HH:MM:SS'."""
    if not valor:
        return None
    texto = str(valor).strip()
    for formato in ('%H:%M', '%H:%M:%S'):
        try:
            return datetime.strptime(texto, formato).strftime('%H:%M')
        except ValueError:
            continue
    return None


# Tope de ids por `IN (...)` en las lecturas en lote. SQLite compilado antes de la 3.32 no acepta
# más de 999 parámetros por sentencia; 900 deja margen y con la cartera actual (~550 clientes)
# sigue siendo una sola tanda.
TANDA_IN = 900

def _en_tandas(ids, tam=TANDA_IN):
    ids = list(ids)
    for i in range(0, len(ids), tam):
        yield ids[i:i + tam]


def _codigo_de_programa(tipo_pago):
    """AL/RR/SI a partir del prefijo de `FinancialSale.tipo_pago`, o None."""
    if not tipo_pago:
        return None
    code = tipo_pago.split('-')[0].strip().upper()
    return code if code in PROGRAM_CODE_NAMES else None


def _sus_ventas(client):
    """El filtro de los pagos del cliente: los de su persona y los atados por id; la copia del pago
    cuenta solo en los que no tienen persona (`sales_consistency_service.filtro_de_pagos`)."""
    from app.services.sales_consistency_service import filtro_de_pagos
    return filtro_de_pagos(client)


class CloserFollowUpService:
    @staticmethod
    def next_cadence_date(intento, base_date=None):
        base = base_date or date.today()
        idx = min(len(CADENCIA) - 1, max(0, (intento or 1) - 1))
        return (base + timedelta(days=CADENCIA[idx])).isoformat()

    @staticmethod
    def _client_has_sale(client):
        """True si el cliente ya tiene una venta registrada en FinancialSale (`_sus_ventas`)."""
        if not client:
            return False
        return FinancialSale.query.filter(_sus_ventas(client)).first() is not None

    @staticmethod
    def _resolve_closer_for_email_vendedor(email_vendedor):
        """Inverso de `CloserService._resolve_sale_identifiers`: dado un `email_vendedor` de
        FinancialSale, encuentra qué closer lo vendió. Coincidencia directa por email primero
        (más barata), y si no matchea, recorre los alias conocidos de cada closer."""
        from app.services.closer_service import CloserService
        if not email_vendedor:
            return None
        direct = User.query.filter(func.lower(User.email) == email_vendedor.strip().lower()).first()
        if direct:
            return direct
        email_lower = email_vendedor.strip().lower()
        for closer in User.query.filter_by(role='closer').all():
            identifiers = CloserService._resolve_sale_identifiers(closer)
            if any(email_lower == i.strip().lower() for i in identifiers if i):
                return closer
        return None

    @staticmethod
    def _ensure_appointment_for_client(client):
        """Devuelve la Appointment más reciente de este cliente, creando una "ancla" mínima si no
        tiene ninguna. Todo el módulo de seguimientos (guardar cobro, marcar Pagó, el pool de
        "Llamadas cerradas") cuelga de un `Appointment.id` real — pero hay clientes con venta
        completada en FinancialSale que nunca tuvieron una fila en Appointment (569 ventas
        históricas/importadas resueltas a 549 clientes en la base local, 129 de ellos sin ninguna
        cita). Sin esto, `get_client_lead_stage` devolvía `appointment_id: None` para esos
        clientes, y el frontend terminaba llamando a `POST /closer/deck/null` — el cierre en falso
        que reportó el usuario ("el botón para registrar el cobro no funciona") con Jonathan
        Aparicio (client_id 7232 en la base local), que tiene 6 ventas y cero citas.

        `seguimiento_realizado=True` y `closer_processed=True` desde el arranque: esta ancla no es
        una llamada real, así que no debe aparecer en los pools de "no tomadas"/"tomadas" de
        `_base_query` (que sí la tomaría como agenda vencida sin procesar) — solo existe para que
        el resto del flujo de cobro tenga un id donde guardar."""
        appt = Appointment.query.filter_by(client_id=client.id).order_by(Appointment.start_time.desc()).first()
        if appt:
            return appt

        # Sus pagos (`_sus_ventas`): el ancla sale con la fecha y el closer del primero.
        sale = FinancialSale.query.filter(_sus_ventas(client)).order_by(FinancialSale.date.asc()).first()

        closer = CloserFollowUpService._resolve_closer_for_email_vendedor(sale.email_vendedor) if sale else None
        if not closer:
            # Vendedor no identificable (closer histórico que ya ni existe como User, o un alias
            # que no está en el mapeo de _resolve_sale_identifiers) — cae al mismo placeholder
            # "otro" que ya usa el resto de la base para ventas de vendedor desconocido (210
            # citas históricas con ese patrón), NO a `.first()` sobre closers activos: eso
            # mandaba la cita a quien tuviera el id más bajo (Jean Carlo, id 4) sin importar si
            # de verdad la vendió — reportado por el usuario como "veo seguimientos de leads que
            # le pertenecen a otros closers". Al caer en un closer inactivo queda "huérfana":
            # visible para cualquier closer activo, no metida en la cola personal de uno en
            # particular (mismo criterio que _base_query/_cerrada_pool_items).
            closer = User.query.filter_by(username='otro', role='closer').first() \
                or User.query.filter_by(role='closer', is_active=False).first() \
                or User.query.filter_by(role='closer', is_active=True).first()
        if not closer:
            return None

        appt = Appointment(
            closer_id=closer.id,
            client_id=client.id,
            start_time=(sale.date if sale and sale.date else datetime.utcnow()),
            origin='Venta histórica sin agenda',
            last_stage='Nueva',
            closer_processed=True,
            closer_result='Show up',
            seguimiento_realizado=True,
        )
        db.session.add(appt)
        db.session.flush()
        from app.services import lead_log_service
        lead_log_service.evento(appt, 'cita_creada_automatica', 'Cita creada automáticamente: este cliente tenía '
                                'venta(s) registrada(s) sin ninguna agenda asociada.')
        db.session.commit()
        return appt

    @staticmethod
    def _ultima_cita_de(client_id):
        """La cita más reciente del cliente (por `start_time`) que no se movió ni se canceló; si todas, la más
        reciente igual. None si no tiene."""
        from app.services.closer_agendas_service import no_ocurrio

        citas = Appointment.query.filter_by(client_id=client_id).order_by(Appointment.start_time.desc()).all()
        return next((c for c in citas if not no_ocurrio(c.closer_result, c.result)), citas[0] if citas else None)

    @staticmethod
    def _anclar_clientes_sin_cita(client_ids, sales_by_client):
        """Crea la cita ancla (`_ensure_appointment_for_client`) de los clientes de la lista que
        no tienen ninguna cita, en el mismo orden en que las creaba el recorrido de a un cliente.
        Un id que no es de ningún cliente se saltea, como antes.

        Va ANTES de leer la cartera en lote (`CarteraEnLote`) y no en medio del recorrido:
        `_ensure_appointment_for_client` hace commit, y el commit vence todo lo que la sesión ya
        tenía cargado — si el lote se hubiera leído antes, cada cliente y cada cita se volverían
        a pedir de a uno al tocarlos, que es justo el N+1 que el lote viene a sacar. Lo único
        leído antes son las ventas de `sales_by_client`: si se creó alguna ancla, se releen
        todas juntas acá en vez de una consulta por venta al tocarlas después."""
        from app.models import Client

        ids_ventas = [s.id for cid in client_ids for s in sales_by_client.get(cid, [])]
        con_cita = set()
        for tanda in _en_tandas(client_ids):
            con_cita.update(cid for (cid,) in db.session.query(Appointment.client_id)
                            .filter(Appointment.client_id.in_(tanda)).distinct())
        creadas = 0
        for cid in client_ids:
            if cid in con_cita:
                continue
            client = Client.query.get(cid)
            if client:
                CloserFollowUpService._ensure_appointment_for_client(client)
                creadas += 1
        if creadas:
            for tanda in _en_tandas(ids_ventas):
                FinancialSale.query.filter(FinancialSale.id.in_(tanda)).all()

    @staticmethod
    def _effective_tipo(a, has_sale=None):
        """Categoría del seguimiento: la explícitamente etiquetada, o derivada del resultado
        real de la llamada si el closer nunca llegó a programar un seguimiento para esta cita
        (caso más común: cerró el reporte de "No Show" sin pasar por la pantalla de seguimiento).
        'cerrada' NO se deriva acá: sigue atada exclusivamente al flujo de declarar venta con
        cobro pendiente (fecha_seguimiento_cobro), no a "cualquier cliente que alguna vez compró".

        `has_sale` permite inyectar el "¿este cliente ya compró?" ya resuelto. Sin él, cada cita
        de tipo 'Show up' dispara su propia consulta a FinancialSale (`_client_has_sale`), que
        sobre una lista larga es un N+1. Quien procesa muchas citas de una vez lo precalcula en
        lote y lo pasa acá (ver `CloserPendingService._seguimientos`), para que la regla de
        clasificación siga viviendo en un solo lugar."""
        if a.seguimiento_tipo:
            return a.seguimiento_tipo
        cr = (a.closer_result or '').strip().lower()
        if cr in DERIVABLE_NO_TOMADA:
            return 'no_tomada'
        if cr == 'show up':
            vendio = CloserFollowUpService._client_has_sale(a.client) if has_sale is None else has_sale
            if not vendio:
                return 'tomada'
        # Agenda vencida (la fecha de la cita ya pasó) que el closer nunca llegó a procesar
        # (mismo criterio que CloserService.archive_stale_backlog, sin esperar los 30 días de
        # ese barrido de mantenimiento): cuenta como "no tomada" — nadie la reportó, así que hay
        # que hacer seguimiento igual que a un No Show.
        if cr in ('', 'pendiente') and not a.closer_processed and a.start_time and a.start_time < datetime.utcnow():
            return 'no_tomada'
        return None

    @staticmethod
    def _base_query(closer_id):
        q = Appointment.query.filter(
            or_(Appointment.seguimiento_realizado == False, Appointment.seguimiento_realizado.is_(None)),
            or_(
                Appointment.seguimiento_tipo.isnot(None),
                func.lower(Appointment.closer_result).in_(DERIVABLE_NO_TOMADA | {'show up'}),
                # Agendas vencidas nunca procesadas por el closer (ver _effective_tipo) — mismo
                # criterio de datos que CloserService.archive_stale_backlog, sin el corte de 30
                # días de ese barrido.
                and_(
                    Appointment.start_time < datetime.utcnow(),
                    Appointment.closer_processed == False,
                    or_(Appointment.closer_result == 'Pendiente', Appointment.closer_result == None, Appointment.closer_result == '')
                )
            ),
            # De un cliente dado de baja se cae lo que estaba pendiente de antes de la baja (ver
            # `baja_service.seguimiento_en_pie`): el cobro que tenía agendado ya no es trabajo de
            # nadie. Acá y no en cada lista, porque de esta consulta salen los seguimientos del
            # día, el pool, el contador del dashboard, el bloqueo del reporte y los avisos.
            baja_service.seguimiento_en_pie()
        )
        if closer_id:
            # Estrictamente propias — a diferencia de `_cerrada_pool_items` (que sí reparte las
            # huérfanas de closers dados de baja a cualquier closer activo, por decisión explícita
            # del usuario), "no tomadas"/"tomadas" NO se redistribuyen: solo "Llamadas cerradas"
            # (cobro) debe quedar disponible para que otro closer las tome cuando su dueño se da
            # de baja. Antes esta función también incluía las huérfanas acá, lo que hacía que un
            # closer inactivo con seguimientos pendientes sin resolver (ej. Sebastian, 92 casos
            # reales en producción) apareciera repartido en el "no tomadas"/"tomadas" de CUALQUIER
            # closer activo — reportado por Jean Carlo como "veo seguimientos de leads que le
            # pertenecen a otros closers".
            propias = Appointment.closer_id == closer_id
            # Los cobros (`cerrada`) los hace el cobrador (`cobrador.py`): los de todos, salvo los de las agendas de
            # quienes cobran lo suyo (Andrés), que son solo de ellos.
            quien_cobra, cobran_lo_suyo = cobrador(), ids_que_cobran_lo_suyo()
            if quien_cobra and closer_id not in cobran_lo_suyo:
                es_cobro = func.coalesce(Appointment.seguimiento_tipo, '') == 'cerrada'
                if quien_cobra.id == closer_id:
                    cobros = and_(es_cobro, or_(Appointment.closer_id.is_(None),
                                                ~Appointment.closer_id.in_(cobran_lo_suyo))) if cobran_lo_suyo else es_cobro
                    propias = or_(propias, cobros)
                else:
                    propias = and_(propias, ~es_cobro)
            q = q.filter(propias)
        return q

    @staticmethod
    def _client_debt(client_id, lote=None):
        """Deuda real pendiente del cliente: por venta (`deuda_service`: lo acordado en cada venta
        menos lo cobrado). Sin ventas no debe nada (Etapa 2c: ya no hay respaldo por inscripciones).

        Con `lote` (una `CarteraEnLote` que ya incluye a este cliente) lee de ahí en vez de
        consultar; la cuenta es la misma.

        Un cliente dado de baja (`baja_service`) no debe nada: lo que pagó sigue contando como
        cobrado, pero el saldo deja de existir. Se decide ACÁ para que todo lo que ya pregunta la
        deuda por esta función (la ficha, la cola de cobro, la tabla Clientes, la secuencia de
        pagos) diga lo mismo sin enterarse de la baja."""
        if not client_id:
            return 0.0
        if lote is not None:
            return lote.deuda(client_id)
        from app.models import Client
        client = Client.query.get(client_id)
        if baja_service.esta_de_baja(client):
            return 0.0
        por_venta = deuda_service.deuda_de_cliente(client)
        return por_venta if por_venta is not None else 0.0

    @staticmethod
    def _client_enrollment_date(client_id, lote=None):
        """Fecha de ingreso real del cliente al programa: su primera venta 'new'
        (`sale_service.fecha_de_ingreso`), distinta de la fecha de la cita/agenda. None si nunca compró."""
        if not client_id:
            return None
        if lote is not None:
            return lote.fecha_inscripcion.get(client_id)
        from app.models import Client
        from app.services.sale_service import fecha_de_ingreso
        return fecha_de_ingreso(Client.query.get(client_id))

    @staticmethod
    def _ultima_venta_de(client):
        """La venta más reciente del cliente en FinancialSale (de cualquier estado, `_sus_ventas`).
        None si no hay ninguna."""
        return FinancialSale.query.filter(_sus_ventas(client)).order_by(FinancialSale.date.desc()).first()

    @staticmethod
    def _client_program_code(client_id, lote=None):
        """Codigo de programa (AL/RR/SI) resuelto desde la ultima venta oficial del cliente en FinancialSale."""
        if not client_id:
            return None
        if lote is not None:
            return lote.programa.get(client_id)
        from app.models import Client
        client = Client.query.get(client_id)
        if not client:
            return None
        sale = CloserFollowUpService._ultima_venta_de(client)
        return _codigo_de_programa(sale.tipo_pago if sale else None)

    @staticmethod
    def _dias_retraso(fecha_seguimiento, reference_date=None):
        """Días de retraso de un seguimiento: cuántos días pasaron desde la fecha en que estaba
        agendado. Positivo = atrasado, 0 = toca hoy, negativo = todavía no le toca. None si la
        cita no tiene fecha de seguimiento asignada (todo el pool sin fecha) o si el valor
        guardado no es una fecha ISO válida (`fecha_seguimiento` es texto libre en la base)."""
        if not fecha_seguimiento:
            return None
        try:
            programada = date.fromisoformat(str(fecha_seguimiento)[:10])
        except ValueError:
            return None
        return ((reference_date or date.today()) - programada).days

    @staticmethod
    def _serialize(a, include_debt=False, reference_date=None):
        days_since_call = (date.today() - a.start_time.date()).days if a.start_time else None
        data = {
            'id': a.id,
            'client_id': a.client_id,
            'person_uuid': a.client.person_uuid if a.client else None,
            'lead_name': a.client.full_name or a.client.email if a.client else 'Sin Nombre',
            'instagram': a.client.instagram if a.client else '',
            'phone': a.client.phone if a.client else '',
            'origin': a.origin or '',
            'examen': a.examen or '',
            # Resultado real de la llamada (No Show/Cancelado/Show up/...) — antes no viajaba en
            # este endpoint; el frontend lo necesita para mostrar "qué pasó en la agenda" en cada
            # fila de la pestaña Seguir (pedido del usuario, 29/ago/2026).
            'closer_result': a.closer_result or '',
            'seguimiento_tipo': CloserFollowUpService._effective_tipo(a),
            'seguimiento_sub': a.seguimiento_sub or '',
            'seguimiento_intento': a.seguimiento_intento or 1,
            'fecha_seguimiento': a.fecha_seguimiento or None,
            # Días de retraso respecto de la fecha en que estaba agendado el seguimiento (no de
            # la fecha de la call, que es `days_since_call`): es lo que le dice al closer cuánto
            # hace que debería haber contactado a este lead.
            'dias_retraso': CloserFollowUpService._dias_retraso(a.fecha_seguimiento, reference_date),
            'followup_reminder_enabled': bool(a.followup_reminder_enabled),
            'followup_reminder_time': a.followup_reminder_time or None,
            'call_date': a.start_time.isoformat() if a.start_time else None,
            'days_since_call': days_since_call,
            'closer_notes': a.closer_notes or '',
            # Solo relevante cuando el pool incluyó leads de un closer dado de baja (ver
            # _base_query) — permite mostrar "de {owner_closer_name}" en vez de que parezca
            # propio. None cuando el closer sigue activo (caso normal).
            'owner_closer_name': a.closer.username if (a.closer and a.closer.is_active is False) else None,
            # Closer dueño actual, para el selector de "Reasignar a otro closer" en el modal.
            'closer_id': a.closer_id,
            'closer_name': a.closer.username if a.closer else None
        }
        if include_debt:
            deuda_val = CloserFollowUpService._client_debt(a.client_id)
            data['deuda'] = deuda_val
            data['programa_code'] = CloserFollowUpService._client_program_code(a.client_id)
            data['programa_nombre'] = PROGRAM_CODE_NAMES.get(data['programa_code'])
            enrollment_dt = CloserFollowUpService._client_enrollment_date(a.client_id)
            data['enrollment_date'] = enrollment_dt.isoformat() if enrollment_dt else None
            # La próxima cuota no viajaba en este endpoint aunque sí la deuda, así que la fila de
            # la cola de cobro mostraba a la vez "Debe $500" y "Al día": el chip de cuota caía en
            # su caso por defecto al no encontrar nada que cobrar. Caso real visto en la pantalla
            # del closer (Fabricio Fuentes, 24/sep/2026).
            data['proxima_cuota'] = CloserFollowUpService._proxima_cuota(a.client_id, deuda_val)
            # El único seguimiento de cobro de un cliente de baja que llega acá es el recontacto
            # que se agendó al darlo de baja (ver `_base_query`): la fila tiene que decirlo.
            data['baja'] = baja_service.descriptor(a.client)
            data['etapa_cobro'] = resolver_etapa(deuda_val, data['proxima_cuota'], enrollment_dt,
                                                 baja=data['baja'])
        return data

    @staticmethod
    def _cuota_pendiente_de(client_id):
        """La primera cuota pendiente del cliente por fecha de vencimiento, o None."""
        from app.models import InstallmentPlan

        return InstallmentPlan.query.filter_by(client_id=client_id, estado='pendiente') \
            .order_by(InstallmentPlan.fecha_vencimiento.asc()).first()

    @staticmethod
    def _proxima_cuota(client_id, deuda_val, lote=None):
        """La cuota pendiente más próxima a vencer, o el pseudo-objeto `sin_plan` cuando el
        cliente debe pero nunca se le armó un cronograma (ventas históricas declaradas sin pasar
        por el armador de cuotas). None cuando no hay nada que cobrar.

        Vivía copiada en `_build_cartera_item` y en `get_client_lead_stage`, y faltaba en
        `_serialize` — que es justamente de donde sale la lista que el closer mira todos los días.

        A un cliente dado de baja no se le cobra ninguna cuota: su cronograma queda como estaba
        (por si la baja se revierte), pero ninguna cuota suya es "la próxima"."""
        if not client_id:
            return None
        cliente = lote.clientes.get(client_id) if lote is not None else None
        if cliente is None:
            from app.models import Client
            cliente = db.session.get(Client, client_id)
        if baja_service.esta_de_baja(cliente):
            return None
        if lote is not None:
            cuota = lote.cuota_pendiente.get(client_id)
        else:
            cuota = CloserFollowUpService._cuota_pendiente_de(client_id)
        if cuota:
            return {
                'id': cuota.id,
                'numero_cuota': cuota.numero_cuota,
                'monto': cuota.monto,
                'fecha_vencimiento': cuota.fecha_vencimiento.isoformat(),
                'vencida': cuota.fecha_vencimiento < date.today(),
                'sin_plan': False
            }
        if (deuda_val or 0) > 0.01:
            return {'id': None, 'numero_cuota': None, 'monto': deuda_val,
                    'fecha_vencimiento': None, 'vencida': False, 'sin_plan': True}
        return None

    @staticmethod
    def get_today_grouped(closer_id, selected_date_str):
        q = CloserFollowUpService._base_query(closer_id).filter(
            Appointment.fecha_seguimiento.isnot(None),
            Appointment.fecha_seguimiento != '',
            Appointment.fecha_seguimiento <= selected_date_str
        )
        items = q.order_by(Appointment.fecha_seguimiento.asc()).all()
        # El retraso se mide contra el día que el closer está mirando (no contra hoy): si revisa
        # un día pasado, ve el retraso que había ese día, coherente con la lista que se le muestra.
        try:
            reference_date = date.fromisoformat(selected_date_str[:10])
        except (TypeError, ValueError):
            reference_date = date.today()
        grouped = {'no_tomada': [], 'tomada': [], 'cerrada': []}
        for a in items:
            key = CloserFollowUpService._effective_tipo(a) or 'no_tomada'
            grouped[key].append(CloserFollowUpService._serialize(a, include_debt=(key == 'cerrada'), reference_date=reference_date))
        return grouped

    @staticmethod
    def send_due_reminders(selected_date_str=None):
        """Manda los avisos de seguimiento por WhatsApp que ya llegaron a su hora.

        Cada aviso lo pide el closer al programar el seguimiento: solo entran las citas con
        `followup_reminder_enabled` y una `followup_reminder_time` guardada. Sin las dos cosas no
        se manda nada — reemplaza al goteo automático de 2 por hora que avisaba de todo (ver
        bitácora del 11 y 14 de agosto: saturaba y hubo que apagarlo entero).

        Reglas:
          1. La hora guardada es local del closer (`User.timezone`), así que se compara contra su
             reloj: uno en otro huso recibe el aviso a SU hora, no a la del servidor.
          2. Se manda cuando esa hora ya pasó en el día de hoy. No hay ventana horaria impuesta:
             la hora la eligió el closer, el sistema no la discute.
          3. Una vez por día por cita (`followup_reminder_sent_at`). Un seguimiento vencido vuelve
             a avisar al día siguiente a la misma hora mientras siga sin resolverse, que es
             justamente lo que se le está recordando.

        Pensado para que el scheduler lo llame cada pocos minutos: llamarlo de más es inofensivo,
        el "una vez por día por cita" hace que las corridas extra no manden nada. Si el closer no
        tiene `two_chat_number` configurado (ver Gestión de Equipo), se cuenta como omitido en vez
        de fallar todo el lote."""
        if not reminders_enabled():
            return {
                "disabled": True,
                "sent": 0,
                "already_sent_today": 0,
                "skipped_no_phone": 0,
                "not_due_yet": 0,
                "failed": 0,
                "total_opted_in": 0
            }

        from app.whatsapp import avisos_equipo
        from app.services.user_time_service import zona_del_usuario

        selected_date_str = selected_date_str or date.today().isoformat()

        q = CloserFollowUpService._base_query(None).filter(
            Appointment.fecha_seguimiento.isnot(None),
            Appointment.fecha_seguimiento != '',
            Appointment.fecha_seguimiento <= selected_date_str,
            Appointment.followup_reminder_enabled.is_(True),
            Appointment.followup_reminder_time.isnot(None),
            Appointment.followup_reminder_time != '',
            # Por un cliente dado de baja no sale ningún aviso, ni siquiera por el recontacto que
            # la lista del día sí muestra: el aviso lo había armado alguien para cobrarle, y el
            # WhatsApp no dice que ya no se le cobra. Más estricto que `_base_query` a propósito.
            baja_service.sin_baja()
        )
        items = q.order_by(Appointment.fecha_seguimiento.asc()).all()

        by_closer = {}
        for a in items:
            if a.closer_id:
                by_closer.setdefault(a.closer_id, []).append(a)

        sent, skipped_no_phone, failed, already_sent, not_due_yet = 0, 0, 0, 0, 0
        for closer_appts in by_closer.values():
            closer = closer_appts[0].closer
            if not closer or not closer.is_active or not closer.two_chat_number:
                skipped_no_phone += len(closer_appts)
                continue

            # El reloj del closer, no el del servidor: tanto para saber si ya es la hora como
            # para el "una vez por día" (si no, el corte de día caía a medianoche UTC).
            ahora_local = datetime.now(zona_del_usuario(closer))
            hoy_local = ahora_local.date()

            for a in closer_appts:
                hora = parse_reminder_time(a.followup_reminder_time)
                if not hora:
                    continue

                sent_at = a.followup_reminder_sent_at
                if sent_at and sent_at.date() == hoy_local:
                    already_sent += 1
                    continue

                if ahora_local.strftime('%H:%M') < hora:
                    not_due_yet += 1
                    continue

                tipo_key = CloserFollowUpService._effective_tipo(a) or 'no_tomada'
                lead_name = a.client.full_name or a.client.email if a.client else 'Sin Nombre'
                lead_phone = a.client.phone if a.client else None

                try:
                    avisos_equipo.recordatorio_seguimiento(
                        closer.two_chat_number, closer.username, tipo_key, lead_name, lead_phone)
                    # Naive y en hora local del closer, para que `.date()` de arriba compare
                    # contra su día y no contra el del servidor.
                    a.followup_reminder_sent_at = ahora_local.replace(tzinfo=None)
                    db.session.commit()
                    sent += 1
                except Exception as e:
                    db.session.rollback()
                    failed += 1
                    logger.error(f"[WHATSAPP] Recordatorio: Error enviando a {closer.username} (appt {a.id}): {e}")

        return {
            "sent": sent,
            "already_sent_today": already_sent,
            "skipped_no_phone": skipped_no_phone,
            "not_due_yet": not_due_yet,
            "failed": failed,
            "total_opted_in": len(items)
        }

    @staticmethod
    def _resolve_sales_and_clients():
        """Todas las FinancialSale completadas, con su cliente resuelto y agrupadas por cliente.
        Compartido entre `_cerrada_pool_items` (cola de cobro, scopeada por dueño de la agenda) y
        `_cartera_items` (Mi Cartera, scopeada por quién hizo la venta) — el cruce cliente↔venta
        es el mismo en los dos casos, solo cambia después con qué criterio se filtra por closer.

        El cliente de un pago es el de su id y, si no tiene, el de su persona (docs/plan_personas.md,
        Etapa 2b). El mail o el instagram copiados en el pago cuentan solo si no tiene persona; el
        teléfono, nunca. Solo lectura.

        **Un índice en memoria, no una consulta por venta:** se lee `clients` UNA vez. Ante dos
        clientes con el mismo dato gana el primero que devuelve la base, como el `.first()` de antes.
        """
        from app.models import Client, FinancialSale

        sales = FinancialSale.query.filter(
            or_(FinancialSale.estado == 'Completada', FinancialSale.estado == None, FinancialSale.estado == '')
        ).all()

        existentes, por_email, por_ig, por_persona = set(), {}, {}, {}
        for cid, email_l, ig_l, puuid in db.session.query(
                Client.id, func.lower(Client.email),
                func.lower(func.replace(Client.instagram, '@', '')), Client.person_uuid):
            existentes.add(cid)
            if puuid is not None and (puuid not in por_persona or cid < por_persona[puuid]):
                por_persona[puuid] = cid
            if email_l is not None:
                por_email.setdefault(email_l, cid)
            if ig_l is not None:
                por_ig.setdefault(ig_l, cid)

        def resolve_client(sale):
            if sale.client_id:
                return sale.client_id if sale.client_id in existentes else None
            if sale.person_uuid:
                return por_persona.get(sale.person_uuid)
            email_clean = sale.mail_cliente.strip().lower() if sale.mail_cliente and '@' in sale.mail_cliente else None
            ig_clean = sale.instagram.strip().replace('@', '').lower() if sale.instagram and sale.instagram.lower() not in ('n/a', '') else None
            return (por_email.get(email_clean) if email_clean else None) or (por_ig.get(ig_clean) if ig_clean else None)

        sales_by_client = {}
        for s in sales:
            c = resolve_client(s)
            if c:
                sales_by_client.setdefault(c, []).append(s)
        return sales_by_client

    @staticmethod
    def _build_cartera_item(cid, client, appt, sales_by_client, lote=None):
        """Arma el dict de un cliente ya comprado — deuda, próxima cuota, historial de pagos y
        desglose por tipo — compartido por `_cerrada_pool_items` y `_cartera_items`. `appt` es
        solo para los campos de display (origen, examen, fecha de la última llamada); ninguno de
        los dos casos de uso decide "es mío" a partir de ella acá adentro.

        `lote` es una `CarteraEnLote` con este cliente adentro: quien arma cientos de items de
        una vez la pasa para que nada de esto consulte cliente por cliente. Sin ella, cada pieza
        hace su propia consulta, como siempre."""
        from app.services.sheets_service import SheetsService

        days_since_call = (date.today() - appt.start_time.date()).days if appt.start_time else None

        # El recordatorio de cobro vive acá: la próxima cuota pendiente de este cliente (la
        # más próxima a vencer primero), para que el closer sepa exactamente qué y cuándo
        # cobrar sin tener que abrir el historial completo del cliente.
        deuda_val = CloserFollowUpService._client_debt(cid, lote)
        enrollment_dt = CloserFollowUpService._client_enrollment_date(cid, lote)
        # Incluye el caso "debe pero nunca se le armó el plan de cuotas" (`sin_plan`), muy común
        # en ventas históricas declaradas sin pasar por el armador de cronograma. Reportado por
        # el usuario: "todos los que deben dinero [deberían] tener cuotas pendientes" — sin esto
        # esos clientes se veían como "sin cuotas pendientes" pese a deber.
        proxima_cuota = CloserFollowUpService._proxima_cuota(cid, deuda_val, lote)
        # Una vez: antes se pedía dos veces (código y nombre), con dos consultas idénticas.
        programa_code = CloserFollowUpService._client_program_code(cid, lote)
        closer = lote.closer_de(appt) if lote is not None else appt.closer
        # La baja viaja en el item: la tabla Clientes la muestra en su propio filtro y la cola de
        # cobro la usa para sacar al cliente (ver `_cerrada_pool_items`).
        baja = baja_service.descriptor(client)

        # Historial de pagos del cliente, clasificado con el mismo tipo canónico que usa el
        # resto del sistema (SheetsService.parse_tipo_pago: completo/parcial/seña/cuota/
        # renovacion/upsell) — para "Mi cartera", que necesita mostrar tanto la lista
        # cronológica de ventas como el total pagado por tipo, cliente por cliente.
        pagos = []
        desglose = {'completo': 0.0, 'parcial': 0.0, 'seña': 0.0, 'cuota': 0.0, 'renovacion': 0.0, 'upsell': 0.0}
        for s in sales_by_client.get(cid, []):
            _, tipo_simple = SheetsService.parse_tipo_pago(s.tipo_pago)
            monto = s.monto or 0.0
            pagos.append({
                'tipo': tipo_simple,
                'tipo_raw': s.tipo_pago,
                'monto': monto,
                'metodo_pago': s.metodo_pago,
                'date': (s.date or s.created_at).isoformat() if (s.date or s.created_at) else None
            })
            if tipo_simple in desglose:
                desglose[tipo_simple] += monto
        pagos.sort(key=lambda p: p['date'] or '')

        return {
            'id': appt.id,
            'client_id': cid,
            'person_uuid': client.person_uuid,
            'lead_name': client.full_name or client.email or 'Sin Nombre',
            'instagram': client.instagram or '',
            'phone': client.phone or '',
            'origin': appt.origin or '',
            'examen': appt.examen or '',
            'closer_result': appt.closer_result or '',
            'seguimiento_tipo': 'cerrada',
            'seguimiento_sub': appt.seguimiento_sub or '',
            'seguimiento_intento': appt.seguimiento_intento or 1,
            'fecha_seguimiento': appt.fecha_seguimiento or None,
            'dias_retraso': CloserFollowUpService._dias_retraso(appt.fecha_seguimiento),
            'call_date': appt.start_time.isoformat() if appt.start_time else None,
            'days_since_call': days_since_call,
            'closer_notes': appt.closer_notes or '',
            # Solo relevante cuando el item llegó al pool por ser huérfano de un closer dado
            # de baja (mismo criterio que `_serialize` usa para el resto del módulo) — deja
            # claro que no es un lead propio.
            'owner_closer_name': closer.username if (closer and closer.is_active is False) else None,
            'closer_id': appt.closer_id,
            'closer_name': closer.username if closer else None,
            'enrollment_date': enrollment_dt.isoformat() if enrollment_dt else None,
            'deuda': deuda_val,
            'programa_code': programa_code,
            'programa_nombre': PROGRAM_CODE_NAMES.get(programa_code),
            'proxima_cuota': proxima_cuota,
            'baja': baja,
            # En qué momento del cobro está: el modal del cliente abre el paso correspondiente
            # y la lista pinta el chip con el mismo texto, sin volver a deducirlo cada una por
            # su cuenta (que es como terminaron desalineados el chip de la lista y la pantalla
            # que se abría al tocarlo).
            'etapa_cobro': resolver_etapa(deuda_val, proxima_cuota, enrollment_dt, baja=baja),
            'pagos': pagos,
            'desglose_pagos': desglose
        }

    @staticmethod
    def _sort_by_urgency(items):
        # Cuotas vencidas primero (las más atrasadas primero), luego las próximas a vencer,
        # luego deuda sin plan de cuotas armado, y al final los clientes al día.
        def urgency_key(item):
            pc = item.get('proxima_cuota')
            if not pc:
                return (3, '')
            if pc.get('sin_plan'):
                return (2, '')
            return (0 if pc['vencida'] else 1, pc['fecha_vencimiento'])
        items.sort(key=urgency_key)
        return items

    @staticmethod
    def _cerrada_pool_items(closer_id):
        """"Llamadas cerradas" del pool de Seguimientos: TODO cliente que ya compró algo, con su
        deuda y programa — no solo los que alguna vez se etiquetaron explícitamente como
        `seguimiento_tipo='cerrada'` (que dependía de pasar por el flujo de cobro pendiente al
        declarar la venta, dejando afuera a la enorme mayoría de clientes ya cerrados). Antes de
        ese primer fix la pestaña quedaba casi siempre vacía — el usuario lo reportó: "no hay
        ningún registro para poder agregarle seguimiento".

        El dueño del item es quien HOY tiene la cita más reciente del cliente (`Appointment.closer_id`)
        — mismo criterio de propiedad que `_base_query` usa para el resto del módulo (propias +
        huérfanas de closers dados de baja) — a propósito, NO quien hizo la venta originalmente:
        esto es la cola de "a quién le toca cobrarle hoy", y eso puede cambiar de dueño (reasignación,
        una llamada de seguimiento que tomó otro closer) sin que cambie quién vendió. Antes se
        scopeaba por vendedor acá y esa mezcla producía el problema inverso (un cobro apareciendo
        en la cola de DOS closers a la vez) — reportado como "tengo seguimientos de leads que le
        corresponden a otro closer". Para "de quién es esta venta" (Mi Cartera), ver `_cartera_items`.

        Lee la cartera en lote (`CarteraEnLote`), como la tabla Clientes: eran una docena de
        consultas por cliente comprado. Con `cita_exacta` (el valor por defecto) porque acá la
        cita decide el dueño: si la última cita de un cliente empata en hora con otra, se le
        pregunta a la base lo mismo que antes."""
        if not closer_id:
            return []
        le_toca = CloserFollowUpService._cobros_de(closer_id)
        if le_toca is None:
            return []

        sales_by_client = CloserFollowUpService._resolve_sales_and_clients()

        lote = CarteraEnLote(list(sales_by_client))
        items = []
        for cid in sales_by_client:
            client = lote.clientes.get(cid)
            if not client:
                continue
            # Un cliente dado de baja ya no se cobra: sale de la cola. Se lo sigue viendo en la
            # tabla Clientes, en su propio filtro, y en su ficha.
            if baja_service.esta_de_baja(client):
                continue
            appt = lote.ultima_cita.get(cid)
            if not appt or not le_toca(appt):
                continue
            items.append(CloserFollowUpService._build_cartera_item(cid, client, appt, sales_by_client, lote=lote))

        return CloserFollowUpService._sort_by_urgency(items)

    @staticmethod
    def _cobros_de(closer_id):
        """A quién le toca cobrarle a cada cliente, según la última cita del cliente: devuelve una
        función `le_toca(appt)` para este closer, o None si no cobra nada. Sin closer (admin), todo.

        Con cobrador (`cobrador.py`), la cola es suya, salvo lo de las agendas de quienes cobran lo
        suyo (Andrés). Sin cobrador, cada closer cobra lo de sus agendas y lo de closers dados de baja.
        Compartido por la cola de cobro (`_cerrada_pool_items`) y las cuotas por cobrar."""
        if not closer_id:
            return lambda appt: True
        quien_cobra, propios = cobrador(), ids_que_cobran_lo_suyo()
        if quien_cobra and quien_cobra.id != closer_id and closer_id not in propios:
            return None
        if quien_cobra:
            if closer_id in propios:
                return lambda appt: appt.closer_id == closer_id
            return lambda appt: appt.closer_id not in propios
        inactivos = {
            row[0] for row in db.session.query(User.id).filter(User.role == 'closer', User.is_active == False)
        }
        return lambda appt: appt.closer_id == closer_id or appt.closer_id in inactivos

    @staticmethod
    def cuotas_por_cobrar(user, alcance='mias', dias=7, hoy=None, ver_todas=False):
        """Lo que hay que cobrar ya, una tarjeta por cliente (Mario, 12/12/2026: «lo primero que me
        debería aparecer es las cuotas que tengo pendientes de cobrar… esta persona hizo una seña, le
        toca pagar hoy»): las cuotas del plan (`InstallmentPlan`) vencidas, de hoy y de los próximos
        `dias`, y los cobros agendados (seguimiento de cobro con fecha de hoy o anterior).

        `alcance='mias'` (Mario, 12/12: «me tiene que aparecer las mías; yo podría seleccionar todas»):
        lo que le toca cobrar por la regla del cobrador (`_cobros_de`) MÁS los clientes de sus agendas
        y de sus ventas: la última cita del cliente, la cita de la que salió el plan o el seguimiento, o
        un pago que lo tiene de vendedor. `alcance='todas'`: todo, solo para quien tiene el rol admin.
        `ver_todas`: todo, cuando quien llama ya decidió el permiso (los protocolos, ADR-W669).
        Un cliente dado de baja no aparece."""
        from app.models import InstallmentPlan

        hoy = hoy or date.today()
        tope = hoy + timedelta(days=max(0, int(dias)))
        todas = ver_todas or (alcance == 'todas' and user.tiene_rol('admin'))
        yo, mi_email = user.id, (user.email or '').strip().lower()
        por_regla = (lambda appt: True) if todas else CloserFollowUpService._cobros_de(yo)

        cuotas_de, origen_de = {}, {}
        # Un plan viejo puede no tener cliente propio: vale el de la cita que lo originó.
        for cuota, cid_cita in (db.session.query(InstallmentPlan, Appointment.client_id)
                                .outerjoin(Appointment, Appointment.id == InstallmentPlan.appointment_id)
                                .filter(InstallmentPlan.estado == 'pendiente',
                                        InstallmentPlan.fecha_vencimiento <= tope)
                                .order_by(InstallmentPlan.fecha_vencimiento.asc(), InstallmentPlan.id.asc())):
            cid = cuota.client_id or cid_cita
            if not cid:
                continue
            cuotas_de.setdefault(cid, []).append(cuota)
            origen_de.setdefault(cid, set()).add(cuota.appointment_id)
        # Cobros agendados: el seguimiento de cobro pendiente más viejo de cada cliente.
        agendado_de = {}
        for cita in (Appointment.query
                     .filter(Appointment.seguimiento_tipo == 'cerrada',
                             or_(Appointment.seguimiento_realizado == False, Appointment.seguimiento_realizado.is_(None)),
                             Appointment.client_id.isnot(None),
                             Appointment.fecha_seguimiento.isnot(None), Appointment.fecha_seguimiento != '',
                             Appointment.fecha_seguimiento <= hoy.isoformat(),
                             baja_service.seguimiento_en_pie())
                     .order_by(Appointment.fecha_seguimiento.asc(), Appointment.id.asc())):
            agendado_de.setdefault(cita.client_id, cita)

        ids = list(dict.fromkeys(list(cuotas_de) + list(agendado_de)))
        if not ids:
            return []

        planes = {}
        ventas_plan = set()
        for tanda in _en_tandas(ids):
            filas = (db.session.query(InstallmentPlan.client_id, InstallmentPlan.programa_code, InstallmentPlan.sale_id,
                                      InstallmentPlan.estado, func.count(InstallmentPlan.id))
                     .filter(InstallmentPlan.client_id.in_(tanda))
                     .group_by(InstallmentPlan.client_id, InstallmentPlan.programa_code, InstallmentPlan.sale_id, InstallmentPlan.estado))
            for cid, prog, venta, estado, n in filas:
                if venta:
                    ventas_plan.add(venta)
                plan = planes.setdefault((cid, prog, venta), {'total': 0, 'pagadas': 0})
                plan['total'] += n
                if estado == 'pagado':
                    plan['pagadas'] += n

        from app.services.origen_service import es_de_workshop

        def fuente(cita):
            if cita.atribucion == 'workshop' or (cita.atribucion in (None, '', 'ninguna') and es_de_workshop(cita)):
                return 'Workshop'
            return 'Setting' if cita.atribucion and cita.atribucion != 'ninguna' else 'Sin atribuir'

        citas_origen = set()
        datos_origen = {}
        setters = dict(db.session.query(User.id, User.username).all())
        pedidas = {aid for aids in origen_de.values() for aid in aids if aid}
        for tanda in _en_tandas(list(pedidas)):
            filas = (db.session.query(Appointment, User.username)
                     .outerjoin(User, User.id == Appointment.closer_id)
                     .filter(Appointment.id.in_(tanda)))
            for cita, nombre in filas:
                if cita.closer_id == yo:
                    citas_origen.add(cita.id)
                datos_origen[cita.id] = {'fuente': fuente(cita), 'closer': nombre, 'closer_id': cita.closer_id,
                                         'setter': setters.get(cita.setter_id)}

        sales_by_client = CloserFollowUpService._resolve_sales_and_clients()
        from app.services.plan_cobro import PlanCobro
        clasificar = PlanCobro(ventas_plan, planes, sales_by_client)
        lote = CarteraEnLote(ids)
        responsable = CloserFollowUpService._responsable_de_cobro()
        pedidos = CloserFollowUpService._ultimo_pedido_por_cliente(ids)

        def es_mio(cid, appt, agendado):
            if todas or (por_regla and por_regla(appt)):
                return True
            if appt.closer_id == yo or (agendado is not None and agendado.closer_id == yo):
                return True
            if origen_de.get(cid, set()) & citas_origen:
                return True
            return bool(mi_email) and any((v.email_vendedor or '').strip().lower() == mi_email
                                          for v in sales_by_client.get(cid, ()))

        items = []
        for cid in ids:
            client = lote.clientes.get(cid)
            if not client or baja_service.esta_de_baja(client):
                continue
            agendado = agendado_de.get(cid)
            appt = lote.ultima_cita.get(cid) or agendado
            if not appt or not es_mio(cid, appt, agendado):
                continue
            # Con un cobro agendado, la tarjeta abre ESE seguimiento: resolverlo lo saca de la lista.
            item = CloserFollowUpService._build_cartera_item(cid, client, agendado or appt, sales_by_client, lote=lote)
            # Sin deuda no hay nada que cobrar, aunque quede una cuota sin marcar o un cobro agendado
            # (Mario, 12/12/2026: «si tienen deuda de 0, desaparecen»).
            if (item.get('deuda') or 0) <= UMBRAL_DEUDA:
                continue
            cuotas = [c for c in cuotas_de.get(cid, []) if c.sale_id not in clasificar.saldadas]
            item['fuente'] = fuente(agendado or appt)
            item['setter_name'] = setters.get((agendado or appt).setter_id)
            item['cuotas'] = [{
                **datos_origen.get(c.appointment_id, {}),
                **clasificar.etapa(cid, c, c.programa_code),
                'id': c.id,
                'numero_cuota': c.numero_cuota,
                'monto': c.monto,
                'fecha_vencimiento': c.fecha_vencimiento.isoformat(),
                'dias': (c.fecha_vencimiento - hoy).days,
                'programa_code': c.programa_code,
                'agendado': False,
            } for c in cuotas]
            if agendado is not None:
                fecha = date.fromisoformat(str(agendado.fecha_seguimiento)[:10])
                proxima = lote.cuota_pendiente.get(cid)
                if (not cuotas or fecha < cuotas[0].fecha_vencimiento) and (
                        not proxima or proxima.sale_id not in clasificar.saldadas):
                    pc = item.get('proxima_cuota') or {}
                    item['cuotas'].insert(0, {
                        **clasificar.etapa(cid, proxima, item.get('programa_code')),
                        **(datos_origen.get(proxima.appointment_id, {}) if proxima else {}),
                        'id': pc.get('id'), 'numero_cuota': pc.get('numero_cuota'),
                        'monto': pc.get('monto') or item.get('deuda') or 0,
                        'fecha_vencimiento': fecha.isoformat(), 'dias': (fecha - hoy).days,
                        'programa_code': item.get('programa_code'), 'agendado': True,
                    })
            if not item['cuotas']:
                continue
            for fila in item['cuotas']:
                # La agenda de origen manda. Solo completar un nombre de venta inequívoco.
                setter_venta = fila.pop('setter_venta', None)
                setter = fila.get('setter', item['setter_name']) or setter_venta
                fila['setter'] = setter
                if setter and fila.get('fuente', item['fuente']) == 'Sin atribuir':
                    fila['fuente'] = 'Setting'
            item['cuota'] = item['cuotas'][0]
            for campo in ('cuotas_plan', 'tras_sena', 'ya_pago', 'pagos_anteriores'):
                item[campo] = item['cuota'][campo]
            # Un cobro agendado repite el monto de la próxima cuota: suma solo si no hay cuotas del plan.
            vencido = sum(c.monto for c in cuotas if c.fecha_vencimiento < hoy)
            if not vencido and item['cuota']['agendado'] and item['cuota']['dias'] < 0:
                vencido = item['cuota']['monto'] or 0
            item['vencido'] = round(vencido, 2)
            item['por_cobrar'] = round(sum(c.monto for c in cuotas) or item['cuota']['monto'] or 0, 2)
            item['cobrable'] = client.cobrable
            quien = responsable(appt)
            item['cobra'] = {'id': quien.id, 'nombre': quien.username} if quien else None
            item['pedido'] = pedidos.get(cid)
            items.append(item)

        from app.services.actividad_cobros import completar_actividad
        completar_actividad(items, lote.clientes)
        items.sort(key=lambda i: (i['cuota']['fecha_vencimiento'], -i['por_cobrar']))
        return items

    @staticmethod
    def _responsable_de_cobro():
        """Función `appt -> User` con quien le cobra a un cliente, según su última cita: el closer de esa
        agenda si cobra lo suyo (Andrés); si no, el cobrador (Marlon). Sin cobrador, el closer de la agenda
        si sigue activo. A esa persona va «Pedir update» de Cuotas por cobrar (ADR-W572)."""
        quien_cobra, propios = cobrador(), ids_que_cobran_lo_suyo()
        cache = {}

        def usuario(uid):
            if uid not in cache:
                cache[uid] = db.session.get(User, uid) if uid else None
            return cache[uid]

        def responsable(appt):
            if quien_cobra and appt.closer_id not in propios:
                return quien_cobra
            u = usuario(appt.closer_id)
            return u if u and u.is_active else quien_cobra
        return responsable

    @staticmethod
    def _ultimo_pedido_por_cliente(client_ids):
        """El último «Pedir update» de cada cliente (sobre cualquiera de sus agendas): para quién fue, si
        ya respondió y qué dijo."""
        from sqlalchemy.orm import defer
        from app.models import UpdateRequest

        salida = {}
        for tanda in _en_tandas(list(client_ids)):
            filas = (db.session.query(UpdateRequest, Appointment.client_id)
                     .join(Appointment, Appointment.id == UpdateRequest.appointment_id)
                     .filter(Appointment.client_id.in_(tanda))
                     .options(defer(UpdateRequest.audio), defer(UpdateRequest.reply_audio))
                     .order_by(UpdateRequest.created_at.desc()))
            for pedido, cid in filas:
                if cid in salida:
                    continue
                salida[cid] = {
                    'id': pedido.id,
                    'para': pedido.recipient.username if pedido.recipient else None,
                    'creado': pedido.created_at.isoformat() + 'Z' if pedido.created_at else None,
                    'respondido': pedido.replied_at.isoformat() + 'Z' if pedido.replied_at else None,
                    'respuesta': pedido.reply or ('Respondió con un audio.' if pedido.reply_audio_mime else None),
                }
        return salida

    @staticmethod
    def marcar_cobrable(client_ids, valor, usuario):
        """Marca a mano si a estos clientes se les puede cobrar (True), no (False) o los deja sin marcar
        (None). Devuelve cuántos marcó."""
        from app.models import Client

        ahora = datetime.utcnow()
        n = 0
        for tanda in _en_tandas(list(dict.fromkeys(client_ids))):
            for cliente in Client.query.filter(Client.id.in_(tanda)):
                cliente.cobrable = valor
                cliente.cobrable_por_id = usuario.id if valor is not None else None
                cliente.cobrable_at = ahora if valor is not None else None
                n += 1
        db.session.commit()
        return n

    @staticmethod
    def _cartera_items(closer_id):
        """"Mi Cartera": los clientes que ESTE closer efectivamente vendió, sin importar quién
        tenga hoy la cita más reciente. A diferencia de `_cerrada_pool_items` (la cola de cobro,
        que sigue al dueño ACTUAL de la agenda para saber a quién le toca cobrar), acá lo que
        importa es de quién fue la venta — se determina por `FinancialSale.email_vendedor` al
        momento de reportarla, igual que en el resto del sistema (`CloserService.
        _resolve_sale_identifiers`, usada en el reporte diario y en las estadísticas del closer).

        Corrige un bug real reportado por el usuario (27/ago/2026): closers activos veían en su
        cartera clientes de closers DADOS DE BAJA (huérfanos) — `_cerrada_pool_items` los deja
        pasar a propósito para que alguien siga la cobranza, pero como no filtra a cuál closer
        específico se los asigna, terminaban visibles en la cartera de TODOS los closers activos
        a la vez, no solo del que realmente vendió. Acá no hay ese caso: un huérfano nunca tiene
        ventas con el email de otro closer, así que simplemente no aparece si nadie más lo vendió.

        Lee la cartera en lote (`CarteraEnLote`), como la tabla Clientes. Con `cita_exacta` (el
        valor por defecto) porque el item muestra la cita: en un empate de hora decide la base,
        como antes."""
        from app.services.closer_service import CloserService

        if not closer_id:
            return []

        user = User.query.get(closer_id)
        identifiers = {e.lower() for e in CloserService._resolve_sale_identifiers(user)}
        if not identifiers:
            return []

        sales_by_client = CloserFollowUpService._resolve_sales_and_clients()
        propios = [cid for cid, sales in sales_by_client.items()
                   if any((s.email_vendedor or '').strip().lower() in identifiers for s in sales)]

        # Las anclas antes que el lote: cada una hace commit (ver `_anclar_clientes_sin_cita`).
        CloserFollowUpService._anclar_clientes_sin_cita(propios, sales_by_client)
        lote = CarteraEnLote(propios)
        items = []
        for cid in propios:
            client = lote.clientes.get(cid)
            if not client:
                continue
            # Mismo criterio que la cola de cobro: la baja se ve en la tabla Clientes, no acá.
            if baja_service.esta_de_baja(client):
                continue
            # `appt` es solo para los campos de display (origen, examen, fecha de la última
            # llamada) — cualquier cita del cliente sirve, sea o no de este closer.
            appt = lote.ultima_cita.get(cid)
            if not appt:
                appt = CloserFollowUpService._ensure_appointment_for_client(client)
            items.append(CloserFollowUpService._build_cartera_item(cid, client, appt, sales_by_client, lote=lote))

        return CloserFollowUpService._sort_by_urgency(items)

    @staticmethod
    def get_client_lead_stage(client_id, con_triage=True):
        """Clasifica en qué etapa está un lead para que la búsqueda global del closer abra el
        modal correspondiente (en vez del resumen genérico del cliente): 'cerrada' (ya compró
        algo — seguimiento de cobranza/renovación/upsell), 'confirm' (tiene agenda(s) futura(s)
        sin confirmar), 'call' (la fecha de la cita ya pasó y el closer no reportó qué pasó),
        'seg' (llamada tomada/no tomada con seguimiento pendiente) o 'none' (sin nada accionable
        — cliente sin citas locales). Devuelve None si el client_id no existe."""
        from app.models import Client

        client = Client.query.get(client_id)
        if not client:
            return None

        if CloserFollowUpService._client_has_sale(client):
            # Ancla una Appointment si el cliente compró pero nunca tuvo ninguna cita (ver
            # docstring de _ensure_appointment_for_client) — sin esto `appointment_id` salía None
            # y el frontend terminaba pegándole a POST /closer/deck/null.
            appt = CloserFollowUpService._ensure_appointment_for_client(client)
            enrollment_dt = CloserFollowUpService._client_enrollment_date(client_id)
            deuda_val = CloserFollowUpService._client_debt(client_id)
            proxima_cuota = CloserFollowUpService._proxima_cuota(client_id, deuda_val)
            programa_code = CloserFollowUpService._client_program_code(client_id)
            baja = baja_service.descriptor(client)
            return {
                'stage': 'cerrada',
                'client_id': client_id,
                'appointment_id': appt.id if appt else None,
                'lead_name': client.full_name or client.email or 'Sin Nombre',
                'instagram': client.instagram or '',
                'phone': client.phone or '',
                'origin': appt.origin if appt else '',
                'examen': appt.examen if appt else '',
                'closer_notes': appt.closer_notes if appt else '',
                'seguimiento_intento': (appt.seguimiento_intento if appt else 1) or 1,
                'call_date': appt.start_time.isoformat() if appt and appt.start_time else None,
                'enrollment_date': enrollment_dt.isoformat() if enrollment_dt else None,
                'deuda': deuda_val,
                'programa_code': programa_code,
                'programa_nombre': PROGRAM_CODE_NAMES.get(programa_code),
                'proxima_cuota': proxima_cuota,
                'baja': baja,
                'etapa_cobro': resolver_etapa(deuda_val, proxima_cuota, enrollment_dt, baja=baja)
            }

        appts = Appointment.query.filter_by(client_id=client_id).order_by(Appointment.start_time.desc()).all()
        if not appts:
            return {'stage': 'none', 'client_id': client_id}
        # Quien no es triage no cae en una agenda de triage si hay otra: su «Show up» sin venta contaba
        # como seguimiento sin fecha, salía primero y la ficha abría el reporte de triage (ADR-W105).
        if not con_triage:
            from app.services.triage_service import es_de_triage
            appts = [a for a in appts if not es_de_triage(a)] or appts

        now = datetime.utcnow()
        pending = [a for a in appts if not a.closer_processed and (a.closer_result or '').strip().lower() in ('', 'pendiente', '2da call')]
        confirm_candidates = sorted([a for a in pending if a.start_time and a.start_time > now], key=lambda a: a.start_time)
        call_candidates = [a for a in pending if not (a.start_time and a.start_time > now)]

        if confirm_candidates:
            return {
                'stage': 'confirm',
                'client_id': client_id,
                'appointments': [{
                    'id': a.id,
                    'start_time': a.start_time.isoformat() if a.start_time else None,
                    'result': a.result or '',
                    'lead_name': client.full_name or client.email or 'Sin Nombre'
                } for a in confirm_candidates]
            }

        if call_candidates:
            call_candidates.sort(key=lambda a: a.start_time or datetime.min, reverse=True)
            return {'stage': 'call', 'client_id': client_id, 'appointment_id': call_candidates[0].id}

        seg_candidates = [a for a in appts if not a.seguimiento_realizado and CloserFollowUpService._effective_tipo(a)]
        if seg_candidates:
            seg_candidates.sort(key=lambda a: a.fecha_seguimiento or '')
            chosen = seg_candidates[0]
            return {
                'stage': 'seg',
                'tipo': CloserFollowUpService._effective_tipo(chosen),
                'client_id': client_id,
                'appointment_id': chosen.id
            }

        # Nada pendiente por confirmar/reportar/seguir — el cliente sigue teniendo citas, así
        # que se abre la más reciente en modo reporte de llamada (permite revisar/corregir).
        return {'stage': 'call', 'client_id': client_id, 'appointment_id': appts[0].id}

    @staticmethod
    def get_pool(closer_id, tipo=None, sub=None, days_since=None, programa=None, deuda=None):
        if tipo == 'cerrada':
            serialized = CloserFollowUpService._cerrada_pool_items(closer_id)
            if sub:
                serialized = [s for s in serialized if (s.get('seguimiento_sub') or '') == sub]
            if days_since:
                def matches_days(d):
                    if d is None:
                        return False
                    # Rangos excluyentes (0-14 / 15-30 / 31+), no acumulativos — antes "30"
                    # incluía también lo que ya mostraba "14", así que cambiar de un filtro a
                    # otro nunca sacaba nada de la lista, solo agregaba.
                    if days_since == '14':
                        return d <= 14
                    if days_since == '30':
                        return 14 < d <= 30
                    if days_since == '+30':
                        return d > 30
                    return True
                serialized = [s for s in serialized if matches_days(s['days_since_call'])]
            if programa:
                serialized = [s for s in serialized if s.get('programa_code') == programa]
            if deuda:
                def matches_deuda_c(s):
                    debt = s.get('deuda', 0)
                    if deuda == 'con':
                        return debt > 0
                    if deuda == 'sin':
                        return debt <= 0
                    return True
                serialized = [s for s in serialized if matches_deuda_c(s)]
            return serialized

        q = CloserFollowUpService._base_query(closer_id).filter(
            or_(Appointment.fecha_seguimiento == None, Appointment.fecha_seguimiento == '')
        )
        items = q.order_by(Appointment.start_time.desc()).all()

        # El tipo puede venir etiquetado en la cita o derivado de closer_result (ver _effective_tipo),
        # así que el filtro se aplica en Python sobre el tipo efectivo, no en la query SQL.
        if tipo:
            items = [a for a in items if CloserFollowUpService._effective_tipo(a) == tipo]
        if sub:
            items = [a for a in items if (a.seguimiento_sub or '') == sub]

        include_debt = (tipo == 'cerrada')
        serialized = [CloserFollowUpService._serialize(a, include_debt=include_debt) for a in items]

        if days_since:
            def matches_days(d):
                if d is None:
                    return False
                # Rangos excluyentes (0-14 / 15-30 / 31+), no acumulativos — antes "30" incluía
                # también lo que ya mostraba "14", así que cambiar de un filtro a otro nunca
                # sacaba nada de la lista, solo agregaba.
                if days_since == '14':
                    return d <= 14
                if days_since == '30':
                    return 14 < d <= 30
                if days_since == '+30':
                    return d > 30
                return True
            serialized = [s for s in serialized if matches_days(s['days_since_call'])]

        if programa:
            serialized = [s for s in serialized if s.get('programa_code') == programa]

        if deuda:
            def matches_deuda(s):
                debt = s.get('deuda', 0)
                if deuda == 'con':
                    return debt > 0
                if deuda == 'sin':
                    return debt <= 0
                return True
            serialized = [s for s in serialized if matches_deuda(s)]

        return serialized

    @staticmethod
    def get_pool_counts(closer_id):
        q = CloserFollowUpService._base_query(closer_id).filter(
            or_(Appointment.fecha_seguimiento == None, Appointment.fecha_seguimiento == '')
        )
        counts = {'no_tomada': 0, 'tomada': 0, 'cerrada': 0}
        for a in q.all():
            key = CloserFollowUpService._effective_tipo(a)
            if key in counts and key != 'cerrada':
                counts[key] += 1
        counts['cerrada'] = len(CloserFollowUpService._cerrada_pool_items(closer_id))
        return counts

    @staticmethod
    def get_earnings_stats(closer_id):
        """Estadísticas para estimar la ganancia potencial de cada seguimiento (pestaña Seguir),
        en base a estadísticas reales de ESTE closer — pedido del usuario (29/ago/2026).

        Primera versión ponderaba por una tasa de cierre histórica (tasa × ticket), pero el
        usuario la encontró desproporcionada ("por qué la mayoría dice 4101") — el bug real era
        que `get_comprehensive_stats.div()` devuelve un PORCENTAJE (0-100), no una fracción
        (0-1), así que la tasa se aplicaba ~100x más grande de lo que debía. En vez de arreglar
        el escalado, el usuario pidió un modelo más simple y concreto (mismo mensaje):
        - "tomada" (asistió, sin decisión aún): ticket promedio de una venta real (PIF+Split).
        - "no tomada" (no show/cancelado/reagendado): promedio de lo que se cobra en señas — un
          valor más chico y realista para un lead frío que ni siquiera tomó la llamada.
        - "cerrada" (cobro): NO es un promedio — es la cuota que el cliente debe (o el total
          adeudado si nunca se armó un plan). Si no debe nada, se usa el promedio de
          renovación/upsell (lo que suele generar un cliente ya cerrado que sigue activo).

        `commission_rate`: mismo 10% que ya usa `CloserService.get_stats` como comisión estándar
        del closer sobre el cash cobrado (no existía como constante compartida) — se aplica sobre
        cualquiera de las bases de arriba para llegar a "cuánto ganás vos", no "cuánto entra".

        Fallback a nivel equipo (pedido del usuario, 08/sep/2026): un closer nuevo, o uno que
        simplemente todavía no cerró ningún PIF/Split (o ninguna seña) en su propio historial,
        tenía su promedio propio en 0 — y la fila de seguimiento mostraba "Podrías ganar $0",
        que no cumple el propósito de la estimación ("sale cero, entonces no es la idea"). Si
        cualquiera de los 3 promedios propios queda en 0, se completa con el promedio del mismo
        tipo calculado sobre TODO el equipo (mismo filtro de estado, sin restringir por closer)
        en vez de dejarlo en cero."""
        from app.services.closer_service import CloserService, REAL_SALE_TIPOS
        from app.services.sheets_service import SheetsService
        from app.models import User, FinancialSale

        COMMISSION_RATE = 0.10

        stats = CloserService.get_comprehensive_stats(closer_id=closer_id)
        ticket_promedio = stats['sales']['general_average_ticket']

        user = User.query.get(closer_id) if closer_id else None
        identifiers = CloserService._resolve_sale_identifiers(user) if user else []
        sales = []
        if identifiers:
            sales = FinancialSale.query.filter(
                FinancialSale.email_vendedor.in_(identifiers),
                or_(FinancialSale.estado == 'Completada', FinancialSale.estado == None, FinancialSale.estado == '')
            ).all()

        seña_amounts, ru_amounts = [], []
        for s in sales:
            _, tipo_simple = SheetsService.parse_tipo_pago(s.tipo_pago)
            monto = float(s.monto or 0.0)
            if tipo_simple == 'seña':
                seña_amounts.append(monto)
            elif tipo_simple in ('renovacion', 'upsell'):
                ru_amounts.append(monto)

        avg_seña = round(sum(seña_amounts) / len(seña_amounts), 2) if seña_amounts else 0.0
        avg_renewal_upsell = round(sum(ru_amounts) / len(ru_amounts), 2) if ru_amounts else 0.0

        if ticket_promedio <= 0 or avg_seña <= 0 or avg_renewal_upsell <= 0:
            team_ticket_amounts, team_seña_amounts, team_ru_amounts = [], [], []
            team_sales = FinancialSale.query.filter(
                or_(FinancialSale.estado == 'Completada', FinancialSale.estado == None, FinancialSale.estado == '')
            ).all()
            for s in team_sales:
                _, tipo_simple = SheetsService.parse_tipo_pago(s.tipo_pago)
                monto = float(s.monto or 0.0)
                if tipo_simple in REAL_SALE_TIPOS:
                    team_ticket_amounts.append(monto)
                elif tipo_simple == 'seña':
                    team_seña_amounts.append(monto)
                elif tipo_simple in ('renovacion', 'upsell'):
                    team_ru_amounts.append(monto)

            if ticket_promedio <= 0 and team_ticket_amounts:
                ticket_promedio = round(sum(team_ticket_amounts) / len(team_ticket_amounts), 2)
            if avg_seña <= 0 and team_seña_amounts:
                avg_seña = round(sum(team_seña_amounts) / len(team_seña_amounts), 2)
            if avg_renewal_upsell <= 0 and team_ru_amounts:
                avg_renewal_upsell = round(sum(team_ru_amounts) / len(team_ru_amounts), 2)

        return {
            'commission_rate': COMMISSION_RATE,
            'avg_seña': avg_seña,
            'avg_renewal_upsell': avg_renewal_upsell,
            'ticket_promedio': ticket_promedio
        }

    @staticmethod
    def get_daily_goal_progress(closer_id, selected_date_str):
        try:
            selected_date = datetime.strptime(selected_date_str, '%Y-%m-%d').date()
        except ValueError:
            selected_date = date.today()

        # Ventana del día en UTC, en la zona horaria del propio closer (mismo criterio que
        # CloserService._day_bounds_utc). Antes esta función calculaba start_dt/end_dt pero
        # nunca los usaba para filtrar la query — contaba TODOS los seguimientos marcados como
        # hechos en la historia completa del closer, no solo los del día (bug real: llegó a
        # mostrar "196 de 50" con meta "cumplida" en un día sin ningún seguimiento hecho).
        import pytz
        user = User.query.get(closer_id) if closer_id else None
        try:
            tz = pytz.timezone((user.timezone if user else None) or 'America/La_Paz')
        except Exception:
            tz = pytz.timezone('America/La_Paz')
        start_utc = tz.localize(datetime.combine(selected_date, time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        end_utc = tz.localize(datetime.combine(selected_date, time.max)).astimezone(pytz.UTC).replace(tzinfo=None)

        q = Appointment.query.filter(
            Appointment.last_contact_at >= start_utc,
            Appointment.last_contact_at <= end_utc
        )
        if closer_id:
            q = q.filter(Appointment.closer_id == closer_id)
        hechos = q.filter(Appointment.seguimiento_realizado == True).count()
        # Una persona puede tener varias agendas. Tomamos el resultado más reciente del día.
        contactos = {}
        filas = q.with_entities(Appointment.person_uuid, Appointment.client_id, Appointment.id,
                                Appointment.last_contact_outcome).order_by(Appointment.last_contact_at.desc(),
                                                                           Appointment.id.desc())
        for persona, cliente, agenda, resultado in filas:
            if resultado in ('no_resp', 'contesto', 'agendo', 'cerro', 'pago', 'no_paga'):
                clave = persona or (('cliente', cliente) if cliente else ('agenda', agenda))
                contactos.setdefault(clave, resultado)

        return {
            'hechos': hechos,
            'contactados': len(contactos),
            'respondieron': sum(r != 'no_resp' for r in contactos.values()),
            'meta': META_DIARIA,
            'faltan': max(0, META_DIARIA - hechos),
            'pct': min(100, round(hechos / META_DIARIA * 100, 1)) if META_DIARIA else 0
        }

    @staticmethod
    def schedule_followup(appointment, tipo, sub, fecha_seguimiento, notes=None, intento=None,
                          reminder_enabled=None, reminder_time=None):
        """Crea/actualiza la categorización de un seguimiento sobre una cita existente.

        `reminder_enabled`/`reminder_time` solo se tocan si vienen: así los llamadores que no
        saben del aviso (o una edición parcial) no lo apagan sin querer."""
        appointment.seguimiento_tipo = tipo
        appointment.seguimiento_sub = sub
        appointment.seguimiento_intento = intento or 1
        appointment.fecha_seguimiento = fecha_seguimiento or None
        appointment.seguimiento_realizado = False
        if notes:
            from app.services import lead_log_service
            lead_log_service.guardar_nota_llamada(appointment, notes)
        CloserFollowUpService.apply_reminder_settings(appointment, reminder_enabled, reminder_time)

    @staticmethod
    def apply_reminder_settings(appointment, reminder_enabled=None, reminder_time=None):
        """Guarda el aviso de WhatsApp elegido por el closer, ignorando lo que no venga.

        Un aviso sin hora no se puede mandar (ver `send_due_reminders`), así que si queda
        activado sin hora se guarda como desactivado en vez de dejar un estado que promete un
        mensaje que nunca va a salir."""
        if reminder_time is not None:
            appointment.followup_reminder_time = parse_reminder_time(reminder_time)
        if reminder_enabled is not None:
            appointment.followup_reminder_enabled = bool(reminder_enabled)
        if appointment.followup_reminder_enabled and not appointment.followup_reminder_time:
            appointment.followup_reminder_enabled = False
        # Reprogramar reabre el aviso: si no, la marca de "ya avisé hoy" del seguimiento
        # anterior se comería el primer aviso del nuevo.
        if reminder_enabled is not None or reminder_time is not None:
            appointment.followup_reminder_sent_at = None


class CarteraEnLote:
    """Todo lo que `_build_cartera_item` necesita de N clientes, leído en un puñado de consultas.

    Por qué existe
    --------------
    La tabla Clientes de Revisar arma un item por cliente comprado, y cada item consultaba de a
    uno: el cliente, su última cita, su fecha de ingreso, su deuda, su próxima cuota,
    dos veces su última venta y el closer de la cita. Con 520 clientes eran 5.682 consultas y
    8,3 s en la base local; en Railway, con Postgres del otro lado de la red, bastante más. Es lo
    que reportó el usuario (29/sep/2026): "en clientes se tarda un rato, se queda pegado".

    Acá cada tabla se lee una vez (en tandas de `TANDA_IN` ids), y las piezas de
    `CloserFollowUpService` leen de este objeto cuando se lo pasan. Las cuentas NO se reescriben:
    la deuda es la misma `deuda_service`, la cuota el mismo armado del dict, el programa el mismo
    `_codigo_de_programa`. Lo único que cambia es de dónde salen los datos.

    Qué registro se elige donde el original hacía `.first()`
    --------------------------------------------------------
    Los `ORDER BY` son los mismos de las consultas originales y los resuelve la base, así los
    NULL caen donde los pone cada motor (al final en SQLite, al principio de un DESC en
    Postgres). Lo delicado son los EMPATES, que el `.first()` resolvía como le tocara:
      · Última cita (`start_time DESC`): SQLite recorre al revés el índice de `start_time`, así
        que entre dos citas a la misma hora gana la de id mayor, y ese es el desempate de acá.
        En la base local hay 52 clientes con la última cita empatada. Con `cita_exacta=True` a
        esos se les pregunta a la base lo mismo que antes, de a uno: "Mi cartera" y la cola de
        cobro muestran la cita, y la cola decide el dueño con ella. La tabla Clientes no usa
        ningún dato de la cita, así que ahí no hace falta.
      · Próxima cuota (`fecha_vencimiento ASC`) y última venta (`date DESC`): SQLite ordena con
        un árbol temporal que respeta el orden de lectura, así que gana el id menor. Si la
        primera cuota empata en fecha con otra, o la última venta empata con otra que da un
        programa distinto (2 clientes en la base local), se le pregunta a la base lo mismo que
        antes.
    Lo que no está empatado sale igual por construcción, y lo empatado lo sigue decidiendo la
    base como antes (en Postgres el orden entre empatados depende del plan, así que tampoco
    antes era fijo).
    """

    def __init__(self, client_ids, cita_exacta=True):
        from app.models import Client

        ids = list(dict.fromkeys(client_ids))
        self.clientes = {}
        self.ultima_cita = {}
        self.fecha_inscripcion = {}
        self.cuota_pendiente = {}
        self.programa = {}
        self._closers = {}
        self._por_venta = None
        if not ids:
            return

        for tanda in _en_tandas(ids):
            for cliente in Client.query.filter(Client.id.in_(tanda)):
                self.clientes[cliente.id] = cliente
        self._leer_citas(ids, cita_exacta)
        self._leer_ingresos()
        self._leer_cuotas(ids)
        self._leer_programas()

    def _leer_citas(self, ids, cita_exacta):
        from app.services.closer_agendas_service import no_ocurrio

        # La última cita que ocurrió o está en pie: una reagendada o cancelada no cuenta, salvo que no haya otra
        # (ver `no_ocurrio`).
        validas, todas = {}, {}
        for tanda in _en_tandas(ids):
            filas = (db.session.query(Appointment.client_id, Appointment.id, Appointment.start_time,
                                      Appointment.closer_result, Appointment.result)
                     .filter(Appointment.client_id.in_(tanda))
                     .order_by(Appointment.client_id, Appointment.start_time.desc(), Appointment.id.desc()))
            for cid, aid, inicio, cr, res in filas:
                todas.setdefault(cid, []).append((aid, inicio))
                if not no_ocurrio(cr, res):
                    validas.setdefault(cid, []).append((aid, inicio))
        elegida, empatadas = {}, set()
        for cid, lista in todas.items():
            candidatas = validas.get(cid) or lista
            elegida[cid] = candidatas[0]
            if len(candidatas) > 1 and candidatas[1][1] == candidatas[0][1]:
                empatadas.add(cid)
        if cita_exacta:
            for cid in empatadas:
                del elegida[cid]

        por_id = {}
        for tanda in _en_tandas([aid for aid, _ in elegida.values()]):
            for cita in Appointment.query.filter(Appointment.id.in_(tanda)):
                por_id[cita.id] = cita
        for cid, (aid, _) in elegida.items():
            self.ultima_cita[cid] = por_id.get(aid)
        if cita_exacta:
            for cid in empatadas:
                self.ultima_cita[cid] = CloserFollowUpService._ultima_cita_de(cid)

        closer_ids = {c.closer_id for c in self.ultima_cita.values() if c}
        for tanda in _en_tandas(closer_ids):
            for usuario in User.query.filter(User.id.in_(tanda)):
                self._closers[usuario.id] = usuario

    def _leer_ingresos(self):
        # La fecha de ingreso de cada cliente, de sus ventas 'new' (la de `_client_enrollment_date`).
        from app.services.sale_service import fechas_de_ingreso
        self.fecha_inscripcion = fechas_de_ingreso(self.clientes.values())

    def _leer_cuotas(self, ids):
        from app.models import InstallmentPlan

        empatadas = set()
        for tanda in _en_tandas(ids):
            filas = (InstallmentPlan.query
                     .filter(InstallmentPlan.client_id.in_(tanda), InstallmentPlan.estado == 'pendiente')
                     .order_by(InstallmentPlan.client_id, InstallmentPlan.fecha_vencimiento.asc(),
                               InstallmentPlan.id.asc()))
            for cuota in filas:
                primera = self.cuota_pendiente.get(cuota.client_id)
                if primera is None:
                    self.cuota_pendiente[cuota.client_id] = cuota
                elif primera.fecha_vencimiento == cuota.fecha_vencimiento:
                    empatadas.add(cuota.client_id)
        for cid in empatadas:
            self.cuota_pendiente[cid] = CloserFollowUpService._cuota_pendiente_de(cid)

    def _leer_programas(self):
        """El programa de cada cliente, de su última venta (de cualquier estado, como
        `_client_program_code`): las de su persona y las atadas por id; por email o instagram, solo
        las que no tienen persona (`_sus_ventas`). Se leen todas las ventas una vez, ordenadas como
        la consulta original, y a cada cliente le toca la primera que cruza."""
        por_id, por_email, por_ig, por_persona = {}, {}, {}, {}
        filas = (db.session.query(FinancialSale.date, FinancialSale.tipo_pago,
                                  FinancialSale.client_id,
                                  func.lower(FinancialSale.mail_cliente),
                                  func.lower(func.replace(FinancialSale.instagram, '@', '')),
                                  FinancialSale.person_uuid)
                 .order_by(FinancialSale.date.desc(), FinancialSale.id.asc()))
        for pos, (fecha, tipo_pago, client_id, mail, ig, puuid) in enumerate(filas):
            if client_id is not None:
                por_id.setdefault(client_id, []).append((pos, fecha, tipo_pago))
            if puuid is not None:
                por_persona.setdefault(puuid, []).append((pos, fecha, tipo_pago))
            elif mail is not None or ig is not None:
                if mail is not None:
                    por_email.setdefault(mail.strip(), []).append((pos, fecha, tipo_pago))
                if ig is not None:
                    por_ig.setdefault(ig.strip(), []).append((pos, fecha, tipo_pago))

        for cid, cliente in self.clientes.items():
            # Las mismas claves que `_ultima_venta_de` (`filtro_de_pagos`).
            candidatas = {pos: (fecha, tipo_pago) for pos, fecha, tipo_pago in por_id.get(cid, ())}
            for pos, fecha, tipo_pago in por_persona.get(getattr(cliente, 'person_uuid', None), ()):
                candidatas[pos] = (fecha, tipo_pago)
            if cliente.email:
                for pos, fecha, tipo_pago in por_email.get(cliente.email.strip().lower(), ()):
                    candidatas[pos] = (fecha, tipo_pago)
            if cliente.instagram:
                for pos, fecha, tipo_pago in por_ig.get(cliente.instagram.strip().lstrip('@').lower(), ()):
                    candidatas[pos] = (fecha, tipo_pago)
            if not candidatas:
                self.programa[cid] = None
                continue
            orden = sorted(candidatas)
            fecha_tope = candidatas[orden[0]][0]
            codigos = {_codigo_de_programa(candidatas[p][1]) for p in orden if candidatas[p][0] == fecha_tope}
            if len(codigos) == 1:
                self.programa[cid] = codigos.pop()
            else:
                venta = CloserFollowUpService._ultima_venta_de(cliente)
                self.programa[cid] = _codigo_de_programa(venta.tipo_pago if venta else None)

    def deuda(self, client_id):
        cliente = self.clientes.get(client_id)
        # Misma regla que `_client_debt` sin lote: de baja, no debe nada.
        if baja_service.esta_de_baja(cliente):
            return 0.0
        if self._por_venta is None:
            self._por_venta = deuda_service.deudas(self.clientes.values())
        return self._por_venta.get(client_id, 0.0)

    def closer_de(self, cita):
        """El User de la cita, ya leído. Una cita que no salió del lote (la ancla que crea
        `_ensure_appointment_for_client` a último momento) cae a la relación, como antes."""
        if cita.closer_id in self._closers:
            return self._closers[cita.closer_id]
        return cita.closer
