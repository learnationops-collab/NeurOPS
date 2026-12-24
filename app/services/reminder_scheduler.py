import logging
import os
import sys

logger = logging.getLogger(__name__)

_scheduler = None

# Cada cuánto se revisa si algún aviso llegó a su hora. Es también el atraso máximo con el que
# puede salir un aviso respecto de la hora que eligió el closer.
CHECK_INTERVAL_MINUTES = 5

# Cada cuánto se trae de la Academia el avance de todos los alumnos (`sincronizar_avance`, una o
# dos peticiones). La cartera del closer muestra la etapa y el atraso con, a lo sumo, este retraso.
AVANCE_INTERVAL_MINUTES = 60

# pg_advisory_lock: con varios workers de gunicorn, solo el que lo tiene corre los jobs (candado_pg).
CLAVE_DEL_SCHEDULER = 7_412_032


def _should_start():
    """Evita arrancar el scheduler donde no corresponde: comandos de Flask CLI (`flask db
    migrate`, `flask shell`, `create-admin`, etc. — no son el servidor web) y, con el reloader de
    debug de Werkzeug (`python run.py` en local), el proceso "watcher" que se descarta antes de
    lanzar el proceso real (evita que corra duplicado)."""
    if len(sys.argv) > 1 and sys.argv[1] in ('db', 'shell', 'create-admin', 'routes'):
        return False
    from flask import current_app
    if current_app.config.get('TESTING'):
        return False
    if current_app.debug and os.environ.get('WERKZEUG_RUN_MAIN') != 'true':
        return False
    return True


def _apagado(variable):
    return os.environ.get(variable, '').lower() == 'true'


def start_scheduler(app):
    """Arranca (una sola vez por proceso) los jobs de fondo: el que revisa si algún seguimiento
    llegó a la hora que su closer eligió para el aviso por WhatsApp y, cada hora, el que trae de la
    Academia el avance de los alumnos (`academy_snapshot_service.sincronizar_avance`).

    Corre cada CHECK_INTERVAL_MINUTES. El intervalo ES la precisión del aviso: un seguimiento
    configurado a las 09:07 sale en el primer tick posterior, así que 5 minutos es el techo de
    atraso. Correrlo de más es inofensivo — `send_due_reminders` solo manda lo que ya venció y
    una sola vez por día por cita."""
    global _scheduler
    if _scheduler is not None:
        return

    with app.app_context():
        if not _should_start():
            logger.info("[ReminderScheduler] No se arranca en este proceso (desactivado, CLI o proceso watcher del reloader).")
            return
        # Freno de emergencia global (`FOLLOWUP_REMINDERS_ENABLED=false`): sin envíos no tiene
        # sentido tickear los avisos. El corte de verdad vive en el servicio, así que el endpoint
        # de cron externo queda cubierto igual.
        # `DISABLE_REMINDER_SCHEDULER=true` apaga solo los avisos en proceso (en producción los
        # manda el cron externo); el avance tiene su propio interruptor.
        from app.services.closer_followup_service import reminders_enabled
        con_avisos = reminders_enabled() and not _apagado('DISABLE_REMINDER_SCHEDULER')
        con_avance = bool(os.environ.get('ACADEMY_API_TOKEN')) and not _apagado('DISABLE_ACADEMY_PROGRESS_SYNC')
        # Sin avisos ni Academia el resto de los jobs no arranca (como siempre); el cierre del día sí.
        solo_cierre = not (con_avisos or con_avance)
        if solo_cierre:
            logger.info("[ReminderScheduler] Sin recordatorios ni Academia configurada: solo el cierre del día.")

    from apscheduler.schedulers.background import BackgroundScheduler

    from app.services.candado_pg import soy_lider

    def _tick():
        with app.app_context():
            from app.services.closer_followup_service import CloserFollowUpService
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                result = CloserFollowUpService.send_due_reminders()
                if result.get('sent'):
                    logger.info(f"[ReminderScheduler] Recordatorios enviados: {result}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error en el tick: {e}")

    def _avance():
        with app.app_context():
            from app.services import academy_payment_status, academy_snapshot_service
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                academy_snapshot_service.sincronizar_avance()
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error trayendo el avance de la Academia: {e}")
            # Una vez por día: el estado de pago de quienes tienen una cuota que entra en "por vencer" o "vencida".
            academy_payment_status.avisar_cambios_por_fecha()

    def _senas():
        with app.app_context():
            from app.services import sale_service
            try:
                marcadas = sale_service.marcar_senas_sin_seguir()
                if marcadas:
                    logger.info(f"[ReminderScheduler] Señas sin seguir marcadas para revisar: {marcadas}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error marcando señas sin seguir: {e}")

    def _movidas():
        with app.app_context():
            from app.agendas_v2.movidas import sincronizar_movidas
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                n = sincronizar_movidas()
                if n:
                    logger.info(f"[ReminderScheduler] Agendas movidas o canceladas en Google seguidas en Work: {n}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error siguiendo las agendas movidas en Google: {e}")

    def _abandonos():
        with app.app_context():
            from app.agendas_v2.abandonos import avisar_abandonos
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                n = avisar_abandonos()
                if n:
                    logger.info(f"[ReminderScheduler] Leads que no terminaron de agendar avisados en Discord: {n}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error avisando leads que no terminaron de agendar: {e}")

    def _avisos_del_taller():
        with app.app_context():
            from app.services.workshop_avisos_service import vuelta
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error con los avisos del taller: {e}")
                return
            try:
                n = vuelta()
                if n:
                    logger.info(f"[ReminderScheduler] Avisos del taller: {n}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error con los avisos del taller: {e}")
            try:
                # Los del grupo que no agendaron, a la lista de la campaña (ADR-W564).
                from app.services import workshop_antiguos_service
                workshop_antiguos_service.vuelta()
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error pasando el grupo del taller a la lista: {e}")

    def _origenes():
        with app.app_context():
            from app.services import origen_service
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                r = origen_service.fijar_pendientes()
                if r['agendas'] or r['ventas']:
                    logger.info(f"[ReminderScheduler] Origen guardado de agendas y ventas: {r}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error guardando el origen de agendas y ventas: {e}")

    def _notas_meet():
        with app.app_context():
            from app.services.notas_meet.sincronizar import sincronizar
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                r = sincronizar()
                if r and any(isinstance(v, dict) and v.get('guardadas') for v in r.values()):
                    logger.info(f"[ReminderScheduler] Notas de Meet traídas de los Drives conectados: {r}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error trayendo las notas de Meet: {e}")
            # La grabación y el show up de los talleres que terminaron (ADR-W556).
            from app.services import workshop_meet_service
            try:
                if soy_lider(CLAVE_DEL_SCHEDULER):
                    r = workshop_meet_service.completar()
                    if any(r.values()):
                        logger.info(f"[ReminderScheduler] Talleres completados desde el Meet: {r}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error completando los talleres desde el Meet: {e}")
            # Learnito lee las notas nuevas del equipo, crea sus tareas y avisa en el chat (ADR-W518).
            from app.services.reuniones_learnito.procesar import vuelta
            try:
                if soy_lider(CLAVE_DEL_SCHEDULER):
                    n = vuelta()
                    if n:
                        logger.info(f"[ReminderScheduler] Reuniones leídas por Learnito: {n}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error en Reuniones con Learnito: {e}")

    def _recordatorios_reuniones():
        with app.app_context():
            from app.services.reuniones_learnito.recordatorios import vuelta
            try:
                if soy_lider(CLAVE_DEL_SCHEDULER):
                    vuelta()
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error en los recordatorios de reuniones: {e}")

    def _reporte_marketing():
        # 9:00 del equipo: lo de ayer en Marketing › Reportes del Ágora; los lunes, también la semana (ADR-W592).
        with app.app_context():
            from app.services.reporte_marketing import vuelta
            try:
                if soy_lider(CLAVE_DEL_SCHEDULER):
                    logger.info(f"[ReminderScheduler] Reporte de marketing: {vuelta()} tarjeta(s)")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error en el reporte de marketing: {e}")

    def _anuncios_reuniones():
        # Learnito avisa en el canal de su equipo las reuniones grupales que empiezan en 20 minutos.
        with app.app_context():
            from app.services.reuniones_learnito.anuncios import vuelta
            try:
                if soy_lider(CLAVE_DEL_SCHEDULER):
                    vuelta()
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error anunciando las reuniones: {e}")

    def _grabar_llamadas():
        with app.app_context():
            from app.agendas_v2.grabar_llamadas import correr
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                r = correr()
                if r:
                    logger.info(f"[ReminderScheduler] Grabación automática de llamadas de venta: {r}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error prendiendo la grabación de las llamadas: {e}")

    def _meta():
        # El gasto de Meta de la última semana. Antes dependía de un cron externo que dejó de llamar el 10/11.
        with app.app_context():
            from app.services import meta_ads_service
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER) or not meta_ads_service.configurado():
                    return
                r = meta_ads_service.sincronizar()
                logger.info(f"[ReminderScheduler] Gasto de Meta sincronizado: {r}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error sincronizando el gasto de Meta: {e}")

    def _cobros_de_pasarelas():
        # Los cobros nuevos de Stripe y Hotmart, en neto, para Finanzas (ADR-W639).
        with app.app_context():
            from app.services import pasarelas_api_service
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                r = pasarelas_api_service.sincronizar()
                if any(v.get('nuevas') or v.get('devueltas') for v in r.values()):
                    logger.info(f"[ReminderScheduler] Cobros de las pasarelas: {r}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error trayendo los cobros de las pasarelas: {e}")

    def _pagos_a_la_academia():
        # Reintenta los pagos recientes que rebotaron porque el alumno todavía no tenía cuenta.
        with app.app_context():
            from app.services.academy_payment_sync import reenviar_recientes
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                r = reenviar_recientes()
                if r['registrados']:
                    logger.info(f"[ReminderScheduler] Pagos reenviados a la Academia: {r}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error reenviando pagos a la Academia: {e}")

    def _llamadas_del_dia():
        with app.app_context():
            from app.services.discord_avisos.llamadas_del_dia import publicar
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                n = publicar()
                logger.info(f"[ReminderScheduler] Llamadas del día publicadas en #new-call: {n}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error publicando las llamadas del día: {e}")

    def _reportes_faltantes():
        with app.app_context():
            from app.services.discord_avisos.reportes_faltantes import publicar
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                n = publicar()
                logger.info(f"[ReminderScheduler] Reportes faltantes avisados en #reportes: {n} personas")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error avisando los reportes faltantes: {e}")

    def _reporte_cierre():
        # El reporte único cierra solo a las 10:00 locales del día siguiente (ADR-W203).
        with app.app_context():
            from app.reporte_dia.cierre import correr
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                n = correr()
                if n:
                    logger.info(f"[ReminderScheduler] Días cerrados del reporte único: {n}")
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error cerrando los días del reporte: {e}")

    def _reloj_del_motor():
        # El reloj del motor (Instagram, WhatsApp y los pasos programados del broadcast de un taller) arrancaba
        # recién con el primer webhook después de un deploy: de noche, un recordatorio podía quedar esperando
        # hasta vencer. `avisar` lo arranca si no corre y lo despierta; la vuelta usa su propio candado.
        with app.app_context():
            from app.automatizaciones import servicio
            try:
                if not soy_lider(CLAVE_DEL_SCHEDULER):
                    return
                servicio.avisar(app)
            except Exception as e:
                logger.error(f"[ReminderScheduler] Error arrancando el reloj del motor: {e}")

    from datetime import datetime, timedelta

    _scheduler = BackgroundScheduler(daemon=True)
    _scheduler.add_job(_reporte_cierre, 'interval', minutes=15,
                       id='reporte_cierre', next_run_time=datetime.now() + timedelta(minutes=8))
    if solo_cierre:
        _scheduler.start()
        logger.info("[ReminderScheduler] Scheduler arrancado solo con el cierre del día.")
        return

    from app.agendas_v2.movidas import MINUTOS as MOVIDAS_MINUTOS
    from app.services.discord_avisos.reportes_faltantes import HORA_UTC as REPORTES_HORA_UTC
    from app.services.discord_avisos.llamadas_del_dia import HORA_UTC as LLAMADAS_HORA_UTC
    from app.services.origen_service import MINUTOS as ORIGENES_MINUTOS
    from app.services.notas_meet.sincronizar import MINUTOS as NOTAS_MEET_MINUTOS
    from app.services.pasarelas_api_service import MINUTOS as PASARELAS_MINUTOS
    _scheduler.add_job(_origenes, 'interval', minutes=ORIGENES_MINUTOS,
                       id='origenes', next_run_time=datetime.now() + timedelta(minutes=6))
    _scheduler.add_job(_movidas, 'interval', minutes=MOVIDAS_MINUTOS,
                       id='agendas_movidas_en_google', next_run_time=datetime.now() + timedelta(minutes=4))
    _scheduler.add_job(_avisos_del_taller, 'interval', minutes=5,
                       id='avisos_del_taller', next_run_time=datetime.now() + timedelta(minutes=3))
    _scheduler.add_job(_abandonos, 'interval', minutes=1,
                       id='agendas_abandonos', next_run_time=datetime.now() + timedelta(minutes=2))
    _scheduler.add_job(_notas_meet, 'interval', minutes=NOTAS_MEET_MINUTOS,
                       id='notas_meet', next_run_time=datetime.now() + timedelta(minutes=5))
    _scheduler.add_job(_anuncios_reuniones, 'interval', minutes=5,
                       id='anuncios_reuniones', next_run_time=datetime.now() + timedelta(minutes=2))
    _scheduler.add_job(_grabar_llamadas, 'interval', minutes=15,
                       id='grabar_llamadas', next_run_time=datetime.now() + timedelta(minutes=7))
    _scheduler.add_job(_meta, 'interval', hours=6,
                       id='meta_gasto', next_run_time=datetime.now() + timedelta(minutes=9))
    _scheduler.add_job(_cobros_de_pasarelas, 'interval', minutes=PASARELAS_MINUTOS,
                       id='cobros_de_pasarelas', next_run_time=datetime.now() + timedelta(minutes=2))
    _scheduler.add_job(_pagos_a_la_academia, 'interval', hours=3,
                       id='pagos_a_la_academia', next_run_time=datetime.now() + timedelta(minutes=11))
    _scheduler.add_job(_reloj_del_motor, 'interval', minutes=5,
                       id='reloj_del_motor', next_run_time=datetime.now() + timedelta(minutes=1))
    _scheduler.add_job(_senas, 'interval', minutes=AVANCE_INTERVAL_MINUTES,
                       id='senas_sin_seguir', next_run_time=datetime.now() + timedelta(minutes=3))
    # Una vez por día; si el proceso arranca hasta 30 min tarde (un deploy), sale igual.
    _scheduler.add_job(_llamadas_del_dia, 'cron', hour=LLAMADAS_HORA_UTC, minute=0, timezone='UTC',
                       id='llamadas_del_dia', misfire_grace_time=1800)
    _scheduler.add_job(_reportes_faltantes, 'cron', hour=REPORTES_HORA_UTC, minute=0, timezone='UTC',
                       id='reportes_faltantes', misfire_grace_time=1800)
    # 9:00 de Argentina: lo vencido y lo sin responder de las reuniones (ADR-W518).
    _scheduler.add_job(_recordatorios_reuniones, 'cron', hour=12, minute=0, timezone='UTC',
                       id='recordatorios_reuniones', misfire_grace_time=1800)
    _scheduler.add_job(_reporte_marketing, 'cron', hour=9, minute=0, timezone='America/La_Paz',
                       id='reporte_marketing', misfire_grace_time=1800)
    if con_avisos:
        # next_run_time=ahora: corre una vez apenas arranca el proceso (inofensivo —
        # send_due_reminders solo manda lo que ya llegó a su hora y no repite en el día) para no
        # dejar pasar un intervalo entero sin revisar tras un deploy o reinicio.
        _scheduler.add_job(_tick, 'interval', minutes=CHECK_INTERVAL_MINUTES,
                           id='followup_reminders', next_run_time=datetime.now())
    if con_avance:
        # El primero a los 2 minutos: no compite con el arranque del deploy.
        _scheduler.add_job(_avance, 'interval', minutes=AVANCE_INTERVAL_MINUTES,
                           id='academy_progress', next_run_time=datetime.now() + timedelta(minutes=2))
    _scheduler.start()
    logger.info(f"[ReminderScheduler] Scheduler arrancado (avisos: {con_avisos}, avance de la Academia cada {AVANCE_INTERVAL_MINUTES} min: {con_avance}).")
