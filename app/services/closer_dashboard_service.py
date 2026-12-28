from datetime import date, datetime, timedelta
from sqlalchemy import func
from app import db
from app.models import User, Appointment, InstallmentPlan, Client


class CloserDashboardService:
    """Los períodos y lo que falta cobrar, que usa el dashboard comercial. El tablero propio del closer se
    retiró el 28/12/2026 (ADR-W692)."""

    @staticmethod
    def _parse_iso(value):
        """Fecha ISO ('YYYY-MM-DD') o None. Nunca levanta: un valor invalido se ignora y el
        periodo cae al preset por defecto."""
        if not value:
            return None
        try:
            return date.fromisoformat(str(value)[:10])
        except (TypeError, ValueError):
            return None

    @staticmethod
    def _range_for_period(period, start_date=None, end_date=None):
        """Rango del periodo. `custom` usa las fechas que mando el usuario (rango libre); si
        alguna falta o no parsea, cae al mes en curso como cualquier otro periodo desconocido.
        Las fechas invertidas se dan vuelta en vez de devolver un rango vacio."""
        from app.services.user_time_service import hoy_de_quien_mira
        today = hoy_de_quien_mira()
        if period == 'custom':
            start = CloserDashboardService._parse_iso(start_date)
            end = CloserDashboardService._parse_iso(end_date)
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
            last_month_end = today.replace(day=1) - timedelta(days=1)
            return last_month_end.replace(day=1), last_month_end
        return today.replace(day=1), today

    @staticmethod
    def _shift_year(d, years=1):
        """Misma fecha del anio anterior. El 29 de febrero cae al 28 en anios no bisiestos."""
        try:
            return d.replace(year=d.year - years)
        except ValueError:
            return d.replace(year=d.year - years, day=28)

    @staticmethod
    def _comparison_range(start, end, compare, compare_start=None, compare_end=None):
        """Rango contra el que se compara:

        - `prev`: el periodo inmediatamente anterior, del mismo largo. Si se filtra una semana
          compara contra la semana anterior; si se filtran 3 dias, contra los 3 dias previos.
        - `month`: el mismo rango corrido un mes atras (acotado al largo real de ese mes).
        - `year`: el mismo rango corrido un anio atras.
        - `custom`: dos fechas libres, elegidas a mano. No tiene por que medir lo mismo que el
          periodo filtrado (comparar un mes contra una semana es una lectura valida: "cuanto de
          todo el mes se hizo en esa semana"), asi que no se recorta ni se ajusta el largo.
        - `none`: sin comparacion.
        """
        if compare == 'none':
            return None, None
        if compare == 'custom':
            c_start = CloserDashboardService._parse_iso(compare_start)
            c_end = CloserDashboardService._parse_iso(compare_end)
            if not (c_start and c_end):
                # Sin las dos puntas no hay contra que comparar. Se devuelve "sin comparacion"
                # en vez de caer a `prev`: mostrar el periodo anterior bajo la etiqueta "rango
                # personalizado" seria mentirle al usuario sobre que esta viendo.
                return None, None
            return (c_end, c_start) if c_start > c_end else (c_start, c_end)
        span_days = (end - start).days + 1
        if compare == 'month':
            prev_month_end = start.replace(day=1) - timedelta(days=1)
            prev_start = prev_month_end.replace(day=1)
            prev_end = min(prev_month_end, prev_start + timedelta(days=span_days - 1))
            return prev_start, prev_end
        if compare == 'year':
            return CloserDashboardService._shift_year(start), CloserDashboardService._shift_year(end)
        prev_end = start - timedelta(days=1)
        prev_start = prev_end - timedelta(days=span_days - 1)
        return prev_start, prev_end

    @staticmethod
    def _pending_collections(closer_id, limit=15, solo_clientes=None):
        """Deuda por cobrar, **por cliente**: lo que cada cliente todavía debe de sus ventas
        (`deuda_service`: lo acordado menos lo cobrado), la misma definición que usa
        `CloserFollowUpService._client_debt` en el pool de "Llamadas cerradas" desde donde el closer
        efectivamente cobra.

        Antes esto leía **solo** `InstallmentPlan` (el cronograma de cuotas), y en todo el sistema
        existen 22 planes: 196 de los 204 clientes con saldo nunca tuvieron uno armado, así que
        eran invisibles acá. El resultado era que el dashboard y la propia lista de trabajo del
        closer mostraban dos números distintos para lo mismo — a Marlon el dashboard le decía $0
        por cobrar mientras su pool listaba 75 clientes debiendo $47.256. Lo reportó el usuario
        ("creo que la deuda no es correcta") y era exactamente eso.

        El total se descompone en tres, que es lo que hace accionable el número:
          - **vencido**: cuotas con fecha de vencimiento ya pasada y sin pagar. Plata que había
            que cobrar y no se cobró.
          - **por vencer**: cuotas con fecha futura. Cronograma normal, no es un problema.
          - **sin plan**: saldo que no tiene ninguna cuota programada. No está vencido ni por
            vencer: directamente nadie le armó un cronograma de cobro, que es el agujero
            operativo real (la enorme mayoría de la deuda del sistema hoy).

        Atribución: al **dueño actual de la agenda** del cliente (decisión del usuario), no a quien
        firmó la venta."""
        from app.models import Sale
        from app.services import deuda_service
        from app.services.baja_service import ids_de_baja
        from app.services.closer_followup_service import PROGRAM_CODE_NAMES
        from app.services.cobrador import cobrador, ids_que_cobran_lo_suyo

        hoy = date.today()
        empty = {'total': 0.0, 'vencido': 0.0, 'por_vencer': 0.0, 'sin_plan': 0.0,
                 'count': 0, 'count_vencido': 0, 'count_sin_plan': 0, 'senas': 0.0, 'count_senas': 0}

        # 1. Deuda por cliente, la misma que la ficha y la cola de cobro: por venta (`deuda_service`:
        # lo acordado en cada venta menos lo cobrado). Una persona con varios clientes cuenta una vez
        # (su cliente más viejo, como `person_service.cliente_de`). Un cliente dado de baja no debe
        # nada (`baja_service`), igual que en `_client_debt`.
        de_baja = ids_de_baja()
        ventas = Sale.query.filter(Sale.status == 'active').all()
        personas = {v.person_uuid for v in ventas if v.person_uuid}
        sueltos = {v.client_id for v in ventas if not v.person_uuid and v.client_id}
        cliente_de_persona, persona_de_cliente = {}, {}
        if personas:
            for cid, puuid in (db.session.query(Client.id, Client.person_uuid)
                               .filter(Client.person_uuid.in_(personas)).order_by(Client.id)):
                cliente_de_persona.setdefault(puuid, cid)
                persona_de_cliente[cid] = puuid
        con_ventas = (set(cliente_de_persona.values()) | sueltos) - de_baja
        por_venta = deuda_service.deudas(Client.query.filter(Client.id.in_(con_ventas)).all()) if con_ventas else {}
        programas_de_venta = {}
        for v in ventas:
            cid = cliente_de_persona.get(v.person_uuid) if v.person_uuid else v.client_id
            if cid and v.program_code:
                programas_de_venta.setdefault(cid, []).append(PROGRAM_CODE_NAMES.get(v.program_code, v.program_code))

        deuda_por_cliente = {cid: d for cid, d in por_venta.items() if d > 0.01}
        # Solo seña: el cliente reservó y no pagó nada más. Su saldo es una promesa, no una cuota que se
        # debe (reunión de Ventas del 03/12/2026): va aparte y no entra en el total ni en vencido.
        solo_sena = CloserDashboardService._clientes_solo_sena(ventas, cliente_de_persona)
        programas_por_cliente = {cid: programas_de_venta.get(cid, []) for cid in deuda_por_cliente}

        if not deuda_por_cliente:
            return [], empty

        # 2. Atribución: el closer de la agenda más reciente de cada cliente. Las agendas y las cuotas pueden
        # colgar de otro cliente de la misma persona: cuentan para el que la representa (ADR-W432; antes la
        # deuda quedaba sin dueño y no le aparecía a nadie en «Por cobrar»).
        rep_de = {cid: cliente_de_persona[puuid] for cid, puuid in persona_de_cliente.items()
                  if cliente_de_persona.get(puuid) in deuda_por_cliente}
        for cid in deuda_por_cliente:
            rep_de.setdefault(cid, cid)
        # Una cita reagendada o cancelada no cuenta, salvo que no haya otra (`no_ocurrio`, 17/12/2026).
        from app.services.closer_agendas_service import no_ocurrio

        dueño, dueño_de_movidas = {}, {}
        filas = db.session.query(Appointment.client_id, Appointment.closer_id, Appointment.start_time,
                                 Appointment.closer_result, Appointment.result) \
            .filter(Appointment.client_id.in_(rep_de.keys())) \
            .order_by(Appointment.start_time.asc()).all()
        for client_id, owner_id, _, cr, res in filas:
            # El orden ascendente deja el más reciente al final.
            (dueño_de_movidas if no_ocurrio(cr, res) else dueño)[rep_de[client_id]] = owner_id
        for cid, owner_id in dueño_de_movidas.items():
            dueño.setdefault(cid, owner_id)

        # 3. Cronograma de cobro, donde exista: cuotas pendientes por cliente.
        cuotas_por_cliente = {}
        for p in InstallmentPlan.query.filter(InstallmentPlan.estado != 'pagado').all():
            cid = rep_de.get(p.client_id, p.client_id)
            if not cid or not p.monto or p.monto <= 1:
                continue
            cuotas_por_cliente.setdefault(cid, []).append(p)

        clientes = {c.id: c for c in Client.query.filter(Client.id.in_(deuda_por_cliente.keys())).all()}
        vendedor = CloserDashboardService._vendedor_de_sena(ventas, cliente_de_persona, solo_sena)

        rows, totals = [], dict(empty)
        # Con cobrador (`cobrador.py`), la deuda en cuotas es suya y de nadie más. La seña no: es una venta que el
        # closer todavía tiene que cerrar, y la ve quien la tomó (o, si no se sabe, el dueño de la agenda) (ADR-W435).
        # Los de `COBRAN_LO_SUYO` (Andrés) cobran lo de sus agendas.
        quien_cobra, propios = cobrador(), ids_que_cobran_lo_suyo()
        for client_id, deuda in deuda_por_cliente.items():
            if client_id in solo_sena:
                dueño_de_la_deuda = vendedor.get(client_id) or dueño.get(client_id)
            elif quien_cobra and dueño.get(client_id) not in propios:
                dueño_de_la_deuda = quien_cobra.id
            else:
                dueño_de_la_deuda = dueño.get(client_id)
            if closer_id and dueño_de_la_deuda != closer_id:
                continue
            # El Filtro completo de Analizar: solo las deudas de los leads filtrados (ADR-W190).
            if solo_clientes is not None and client_id not in solo_clientes:
                continue

            cuotas = cuotas_por_cliente.get(client_id, [])
            if client_id in solo_sena:
                cliente = clientes.get(client_id)
                rows.append({
                    'client_id': client_id,
                    'person_uuid': cliente.person_uuid if cliente else None,
                    'client_name': (cliente.full_name or cliente.email) if cliente else 'Sin nombre',
                    'program': ' · '.join(dict.fromkeys(programas_por_cliente.get(client_id, []))) or 'Sin programa',
                    'pending_amount': round(deuda, 2), 'due_date': None, 'is_overdue': False,
                    'days_overdue': 0, 'sin_plan': False, 'solo_sena': True,
                })
                totals['senas'] += deuda
                totals['count_senas'] += 1
                continue
            vencido = sum(c.monto for c in cuotas if c.fecha_vencimiento and c.fecha_vencimiento < hoy)
            por_vencer = sum(c.monto for c in cuotas if not c.fecha_vencimiento or c.fecha_vencimiento >= hoy)
            # El cronograma puede sumar MÁS que la deuda real (cuotas armadas sobre un precio que
            # después cambió, o pagos aplicados sin marcar la cuota como pagada). Se acota contra
            # la deuda, priorizando lo vencido —que es la plata que importa— para que los tres
            # estados sumen exactamente el total y la tarjeta no se contradiga sola.
            vencido = min(vencido, deuda)
            por_vencer = min(por_vencer, deuda - vencido)
            sin_plan = round(deuda - vencido - por_vencer, 2)

            cliente = clientes.get(client_id)
            proxima = min(
                (c for c in cuotas if c.fecha_vencimiento),
                key=lambda c: c.fecha_vencimiento, default=None
            )
            esta_vencida = bool(proxima and proxima.fecha_vencimiento < hoy)
            programas = programas_por_cliente.get(client_id, [])

            rows.append({
                # `client_id` va en la fila para que desde el dashboard se pueda abrir la ficha de
                # ese cliente. Sin él esta era la única lista del sistema que dice a quién hay que
                # cobrarle sin dar forma de llegar a su cobro: lo único que viajaba era el nombre,
                # y cruzar por nombre es exactamente lo que el resto del código evita.
                'client_id': client_id,
                'person_uuid': cliente.person_uuid if cliente else None,
                'client_name': (cliente.full_name or cliente.email) if cliente else 'Sin nombre',
                'program': ' · '.join(dict.fromkeys(programas)) or 'Sin programa',
                'pending_amount': round(deuda, 2),
                'due_date': proxima.fecha_vencimiento.isoformat() if proxima else None,
                'is_overdue': esta_vencida,
                'days_overdue': (hoy - proxima.fecha_vencimiento).days if esta_vencida else 0,
                # Sin cronograma armado: no está atrasado, pero nadie lo va a cobrar solo.
                'sin_plan': not cuotas,
                'solo_sena': False,
            })
            totals['total'] += deuda
            totals['count'] += 1
            totals['vencido'] += vencido
            totals['por_vencer'] += por_vencer
            totals['sin_plan'] += sin_plan
            if esta_vencida:
                totals['count_vencido'] += 1
            if not cuotas:
                totals['count_sin_plan'] += 1

        # Lo vencido primero (y lo más atrasado antes), después lo más grande: es el orden en que
        # conviene ponerse a cobrar.
        rows.sort(key=lambda r: (r['solo_sena'], not r['is_overdue'], -r['days_overdue'], -r['pending_amount']))
        for k in ('total', 'vencido', 'por_vencer', 'sin_plan', 'senas'):
            totals[k] = round(totals[k], 2)
        return rows[:limit], totals

    @staticmethod
    def _vendedor_de_sena(ventas, cliente_de_persona, solo_sena):
        """{client_id: user_id} del closer que tomó la seña más reciente de cada cliente que solo dejó seña."""
        email_de = {}
        for v in sorted(ventas, key=lambda v: v.sold_at or datetime.min):
            cid = cliente_de_persona.get(v.person_uuid) if v.person_uuid else v.client_id
            if cid in solo_sena and v.closer_email:
                email_de[cid] = v.closer_email.strip().lower()
        if not email_de:
            return {}
        ids = {e.lower(): uid for uid, e in db.session.query(User.id, User.email)
               .filter(func.lower(User.email).in_(set(email_de.values()))) if e}
        return {cid: ids[e] for cid, e in email_de.items() if e in ids}

    @staticmethod
    def _clientes_solo_sena(ventas, cliente_de_persona):
        """Los clientes cuyos pagos de ventas vivas son todos señas (al menos uno)."""
        from app.models import FinancialSale
        from app.services.sheets_service import SheetsService

        cliente_de_venta = {v.id: (cliente_de_persona.get(v.person_uuid) if v.person_uuid else v.client_id)
                            for v in ventas}
        tipos = {}
        if cliente_de_venta:
            for sale_id, tipo_pago in (db.session.query(FinancialSale.sale_id, FinancialSale.tipo_pago)
                                       .filter(FinancialSale.sale_id.in_(cliente_de_venta.keys()))):
                cid = cliente_de_venta.get(sale_id)
                if cid:
                    tipos.setdefault(cid, set()).add(SheetsService.parse_tipo_pago(tipo_pago)[1])
        return {cid for cid, t in tipos.items() if t == {'seña'}}
