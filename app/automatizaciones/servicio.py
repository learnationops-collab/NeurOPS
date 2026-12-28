"""Lo que llaman el cron y la API: procesar los eventos guardados, despertar esperas, publicar flujos.

IG_MOTOR_MODO decide qué pasa en producción:
  · apagado (por defecto): no procesa nada.
  · simulado: procesa los eventos reales pero no manda nada (modo sombra). No pausa el bot ante
    ecos ajenos: mientras conviva ManyChat, todos sus mensajes serían «ajenos».
  · real: manda por la API de Instagram.

Quién lo corre: el webhook guarda cada evento y despierta al «reloj» del proceso (un hilo que
procesa al instante y, sin avisos, cada INTERVALO para las esperas vencidas). Los eventos se
procesan de a uno y en orden: un candado de Postgres impide que dos procesos corran a la vez, así
el eco de un mensaje recién mandado nunca se lee antes de que el motor registre que lo mandó.
El reloj toma el candado por tramo (cada evento, cada tarea de la vuelta) y lo suelta entre uno y otro:
si lo tuviera la vuelta entera, el setter que escribe desde el Inbox se quedaría esperando (ADR-W322).
"""
import copy
import logging
import os
import threading
import time
from contextlib import contextmanager, nullcontext
from datetime import timedelta

from sqlalchemy import text

from app import db
from app.automatizaciones import cortadas, recuperacion, visto
from app.automatizaciones.modelos import AutFlujo, AutFlujoVersion, ahora
from app.automatizaciones.motor import Motor
from app.automatizaciones.nucleo import eventos as ev
from app.automatizaciones.nucleo import grafo as g
from app.automatizaciones.transporte import TransporteMeta, TransporteSimulado
from app.models.instagram import InstagramWebhookEvento

logger = logging.getLogger(__name__)

APAGADO, SIMULADO, REAL = 'apagado', 'simulado', 'real'
# Un evento que lleva más que esto sin procesar (p. ej. al encender el motor) no se contesta:
# responderle a alguien que escribió hace horas como si fuera recién es peor que no responder.
ANTIGUEDAD_MAXIMA = timedelta(minutes=60)
LOTE = 200
INTERVALO = 60  # segundos entre vueltas del reloj cuando no llega nada
CLAVE_DEL_CANDADO = 7_412_031  # pg_advisory_lock: una sola corrida del motor a la vez entre procesos
TRAMO_LENTO = 5  # segundos: un tramo que retiene el candado más que esto deja aviso en el log


def modo():
    valor = (os.environ.get('IG_MOTOR_MODO') or APAGADO).strip().lower()
    return valor if valor in (APAGADO, SIMULADO, REAL) else APAGADO


def _motor(transporte, momento):
    actual = modo()
    if transporte is None:
        from app.whatsapp.transporte import TransporteMixto
        # En real, los contactos `wa:` salen por WhatsApp (esperas vencidas, flujos de una difusión).
        transporte = TransporteMixto(TransporteMeta()) if actual == REAL else TransporteSimulado()
    return Motor(transporte, momento, pausar_ante_ecos=(actual == REAL), soltar=soltar_candado)


def procesar_pendientes(momento=None, transporte=None, limite=LOTE, turno=nullcontext):
    """Pasa por el motor los eventos del webhook que todavía no se procesaron, en orden, hasta vaciar la cola.
    `turno`: el candado, tomado de a un evento."""
    if modo() == APAGADO and transporte is None:
        return {'procesados': 0}
    momento = momento or ahora()
    motor = _motor(transporte, momento)
    pendientes = InstagramWebhookEvento.query.filter(InstagramWebhookEvento.procesado_en.is_(None))
    # Lo acumulado de antes (p. ej. mientras el motor estaba apagado) se marca de una vez: no se contesta.
    antiguos = (pendientes.filter(InstagramWebhookEvento.recibido_en < momento - ANTIGUEDAD_MAXIMA)
                .update({'procesado_en': momento, 'resultado': 'antiguo'}, synchronize_session=False))
    db.session.commit()
    resumen = {'procesados': antiguos}
    while True:
        lote = pendientes.order_by(InstagramWebhookEvento.id).limit(limite).all()
        if not lote:
            return resumen
        for fila in lote:
            with turno('evento'):
                db.session.refresh(fila)
                if fila.procesado_en is not None:  # otro proceso lo procesó mientras esperábamos el candado
                    continue
                _procesar_fila(motor, fila)
            resumen['procesados'] += 1


def _procesar_fila(motor, fila):
    evento_id = fila.id
    try:
        resultados = [motor.procesar(e) for e in ev.leer(fila.payload)]
        if visto.de_instagram(fila.payload):
            resultados.append('visto')
        resultados = resultados or ['sin_eventos']
        fila.resultado = ','.join(resultados)[:200]
    except Exception as error:  # un evento roto no puede trabar a los que vienen detrás
        db.session.rollback()
        logger.exception('[MOTOR IG] Error procesando el evento %s', evento_id)
        fila = db.session.get(InstagramWebhookEvento, evento_id)
        fila.resultado = f'error: {error}'[:200]
    fila.procesado_en = motor.ahora
    db.session.commit()


def despertar(momento=None, transporte=None):
    if modo() == APAGADO and transporte is None:
        return 0
    motor = _motor(transporte, momento or ahora())
    cantidad = cortadas.retomar(motor) + motor.despertar_vencidas()  # cortadas: ADR-W396
    db.session.commit()
    return cantidad


def tick(momento=None, transporte=None, turno=nullcontext):
    """Lo que corre el cron: primero lo nuevo, después los DMs que el webhook no trajo (solo en real) y
    las esperas vencidas. `turno` toma el candado de a un tramo; la recuperación y el token no tocan el motor."""
    momento = momento or ahora()
    resumen = procesar_pendientes(momento, transporte, turno=turno)
    if modo() == REAL and transporte is None:
        try:
            resumen['recuperados'] = recuperacion.recuperar(TransporteMeta(), momento)
        except Exception:  # sin recuperación el motor sigue con lo del webhook; no puede frenar las esperas
            db.session.rollback()
            logger.exception('[MOTOR IG] Falló la recuperación de DMs por la API')
            resumen['recuperados'] = 0
        if resumen['recuperados']:
            resumen['procesados'] += procesar_pendientes(momento, turno=turno)['procesados']
        try:  # el token dura 60 días: se renueva cada 7 (ADR-W286). Si falla, el reloj sigue igual.
            from app.automatizaciones import token_ig
            token_ig.renovar_si_toca(momento)
        except Exception:
            db.session.rollback()
            logger.exception('[IG TOKEN] Falló la renovación')
        try:  # las stories y sus métricas: Instagram las da solo mientras están publicadas (~24 h)
            from app.services import stories_service
            with turno('stories'):
                stories_service.capturar_si_toca(momento)
        except Exception:
            db.session.rollback()
            logger.exception('[STORIES] Falló la captura')
    with turno('despertar'):
        resumen['despertadas'] = despertar(momento, transporte)
    resumen['seguimientos'] = mandar_seguimientos(momento, transporte, turno=turno)
    if transporte is None:
        resumen['whatsapp'] = _whatsapp(momento, turno)
    return resumen


def _whatsapp(momento, turno=nullcontext):
    """Lo de WhatsApp en la misma vuelta: eventos que no se procesaron en el webhook y la tanda del broadcast."""
    from app.whatsapp import entrantes, envios, respuestas, taller
    try:
        motor = _motor(None, momento) if modo() == REAL else None
        with turno('wa_taller'):
            lanzados = taller.lanzar_vencidos(momento)
        try:  # la campaña del taller (ADR-W539): dos talleres por delante y la tanda del día
            from app.whatsapp import campana, talleres_auto
            with turno('wa_campana'):
                talleres_auto.asegurar(momento)
                lanzados += campana.lanzar_si_toca(momento)
        except Exception:
            db.session.rollback()
            logger.exception('[MOTOR IG] Falló la vuelta de la campaña del taller')
        with turno('wa_eventos'):
            eventos = entrantes.procesar_pendientes(motor)
        with turno('wa_broadcast'):
            broadcast = envios.enviar_tanda(momento)
        with turno('wa_respuestas'):
            respondidas = respuestas.mandar_pendientes(momento)
        with turno('wa_seguimiento_taller'):  # quien contestó la invitación sin pedir acceso (ADR-W557)
            from app.services.workshop_agenda_service import variables_del_proximo
            from app.whatsapp import seguimiento_campana
            respondidas += seguimiento_campana.mandar(momento, variables_del_proximo(momento).get('workshop_fecha'))
        with turno('wa_lineas'):  # los leads con agenda de triage pasan a triage (ADR-W334, ADR-W402)
            from app.whatsapp import linea_asignar
            pasadas = linea_asignar.asignar(momento)
        with turno('wa_academia'):  # lo que entró al +55 y los estados de lo que mandó la Academia (ADR-W403)
            from app.whatsapp import academia
            a_la_academia = academia.pasar_pendientes(momento)
        return {'eventos': eventos, 'taller': lanzados, 'broadcast': broadcast, 'respuestas': respondidas,
                'a_su_linea': pasadas, 'a_la_academia': a_la_academia}
    except Exception:  # WhatsApp no puede frenar el reloj de Instagram
        db.session.rollback()
        logger.exception('[MOTOR IG] Falló la vuelta de WhatsApp')
        return None


def mandar_seguimientos(momento=None, transporte=None, turno=nullcontext):
    """Los seguimientos condicionales que ya tocan (`seguimientos.py`) y las cadencias por fase (`cadencias.py`)."""
    if modo() == APAGADO and transporte is None:
        return 0
    from app.automatizaciones import cadencias, seguimientos  # usan `escribir`, que importa el motor: acá no es circular
    motor = _motor(transporte, momento or ahora())
    with turno('seguimientos'):
        enviados = seguimientos.mandar_vencidos(motor)
    try:
        with turno('cadencias'):
            enviados += cadencias.mandar(motor)
    except Exception:  # una cadencia rota no puede frenar el resto del reloj
        db.session.rollback()
        logger.exception('[MOTOR IG] Falló la vuelta de las cadencias')
    if transporte is None:  # lo automático de Agenda (ADR-W313) mira agendas reales: no corre en las simulaciones
        try:
            from app.automatizaciones import agenda_auto
            with turno('agenda'):
                enviados += agenda_auto.mandar(motor)
        except Exception:
            db.session.rollback()
            logger.exception('[MOTOR IG] Falló la vuelta de Agenda')
        try:
            from app.automatizaciones import confirmacion_auto  # el primer WhatsApp de Dari (ADR-W644)
            with turno('confirmacion'):
                enviados += confirmacion_auto.mandar(motor)
        except Exception:
            db.session.rollback()
            logger.exception('[MOTOR IG] Falló la vuelta de la confirmación automática')
        try:
            from app.automatizaciones import abandono_auto  # quien no terminó de agendar (ADR-W682)
            with turno('abandonos'):
                enviados += abandono_auto.mandar(motor)
        except Exception:
            db.session.rollback()
            logger.exception('[MOTOR IG] Falló la vuelta de los que no terminaron de agendar')
        try:
            from app.automatizaciones import eventos  # cancelaciones, reprogramaciones y pagos (ADR-W630)
            with turno('eventos'):
                enviados += eventos.mandar(motor)
        except Exception:
            db.session.rollback()
            logger.exception('[MOTOR IG] Falló la vuelta de los eventos')
        try:
            from app.automatizaciones import link_nocturno  # el lead aceptó y el setter ya cerró (ADR-W638)
            casos = link_nocturno.decidir(motor.ahora)  # llama a Claude: sin el candado, para no frenar al setter
            if casos:
                with turno('link_nocturno'):
                    enviados += link_nocturno.mandar(motor, casos)
        except Exception:
            db.session.rollback()
            logger.exception('[MOTOR IG] Falló la vuelta del link nocturno')
    return enviados


# --- El reloj del proceso ------------------------------------------------------------------------

@contextmanager
def candado():
    """True si este proceso puede correr el motor ahora; False si otro ya lo está corriendo."""
    if db.engine.dialect.name != 'postgresql':
        yield True
        return
    with db.engine.connect() as conexion:
        tengo = conexion.execute(text('SELECT pg_try_advisory_lock(:k)'), {'k': CLAVE_DEL_CANDADO}).scalar()
        conexion.commit()
        _hilo.conexion = conexion if tengo else None
        try:
            yield bool(tengo)
        finally:
            _hilo.conexion = None
            if tengo:
                conexion.execute(text('SELECT pg_advisory_unlock(:k)'), {'k': CLAVE_DEL_CANDADO})
                conexion.commit()


_hilo = threading.local()  # la conexión con el candado y si el tramo es del reloj, por hilo


@contextmanager
def soltar_candado():
    """Mientras el bot «escribe…» (una pausa de hasta 10 s por mensaje), el reloj guarda lo hecho y suelta el
    candado para que el setter pueda escribir; después lo vuelve a tomar esperándolo. En el Inbox no suelta nada."""
    conexion = getattr(_hilo, 'conexion', None)
    if conexion is None or not getattr(_hilo, 'del_reloj', False):
        yield
        return
    db.session.commit()  # lo que ya salió queda guardado: el eco que llegue en la pausa lo encuentra
    conexion.execute(text('SELECT pg_advisory_unlock(:k)'), {'k': CLAVE_DEL_CANDADO})
    conexion.commit()
    inicio = time.monotonic()
    try:
        yield
    finally:
        conexion.execute(text('SELECT pg_advisory_lock(:k)'), {'k': CLAVE_DEL_CANDADO})
        _hilo.suelto = getattr(_hilo, 'suelto', 0) + time.monotonic() - inicio
        conexion.commit()
        db.session.expire_all()  # lo que cambió el setter en la pausa se relee


class MotorOcupado(Exception):
    """El reloj tiene el candado y no lo soltó a tiempo: la acción se puede volver a intentar."""


class MotorApagado(Exception):
    """Con el motor apagado no se mueve a nadie: el recorrido no avanzaría."""


@contextmanager
def turno(nombre='inbox', intentos=40, espera=0.5):
    """El candado, esperándolo hasta intentos × espera segundos; si no se suelta, MotorOcupado. Un tramo que
    lo retiene más de TRAMO_LENTO deja aviso: es lo que hace esperar al setter."""
    for _ in range(intentos):
        with candado() as tengo:
            if tengo:
                inicio, _hilo.suelto = time.monotonic(), 0
                try:
                    yield
                finally:
                    duro = time.monotonic() - inicio - _hilo.suelto  # sin las pausas en que lo soltó
                    if duro > TRAMO_LENTO:
                        logger.warning(f'[MOTOR IG] El tramo «{nombre}» retuvo el candado {duro:.1f} s')
                return
        time.sleep(espera)
    raise MotorOcupado()


@contextmanager
def _turno_del_reloj(nombre):
    with turno(nombre, intentos=240):  # el reloj espera hasta 2 min: nadie lo está mirando
        _hilo.del_reloj = True
        try:
            yield
            db.session.commit()  # lo del tramo queda guardado antes de soltar el candado
        finally:
            _hilo.del_reloj = False


@contextmanager
def con_motor(momento=None):
    """El motor para una acción de la bandeja (`acciones.py`), con el candado tomado para no pisarse
    con el reloj. Guarda al salir; si algo falla, no guarda nada."""
    if modo() == APAGADO:
        raise MotorApagado()
    with turno():
        try:
            yield _motor(None, momento or ahora())
            db.session.commit()
        except Exception:
            db.session.rollback()
            raise


def correr_una_vuelta():
    """Una vuelta del reloj: lo nuevo y las esperas vencidas, tomando el candado de a un tramo."""
    if modo() == APAGADO:
        return None
    return tick(turno=_turno_del_reloj)


_aviso = threading.Event()
_reloj = None
_reloj_lock = threading.Lock()


def avisar(app):
    """Lo llama el webhook al guardar un evento: arranca el reloj del proceso si hace falta y lo despierta."""
    global _reloj
    if modo() == APAGADO:
        return
    with _reloj_lock:
        if _reloj is None or not _reloj.is_alive():
            _reloj = threading.Thread(target=_bucle, args=(app,), daemon=True, name='motor-instagram')
            _reloj.start()
    _aviso.set()


def _bucle(app):
    while True:
        _aviso.wait(timeout=INTERVALO)
        _aviso.clear()
        with app.app_context():
            try:
                correr_una_vuelta()
            except Exception:
                logger.exception('[MOTOR IG] Falló una vuelta del reloj')
            finally:
                db.session.remove()


# --- Flujos -------------------------------------------------------------------------------------

def publicar(flujo, momento=None, grafo=None, activar=True):
    """Congela el borrador como una versión nueva y la deja activa. Devuelve los errores si no se puede.
    `grafo`: publicar ese en lugar del borrador (el setter que cambia textos parte de lo publicado, no del
    borrador a medio hacer). `activar=False`: no toca el estado (un flujo pausado sigue pausado). Un gemelo de
    inactividad tampoco se activa al publicarlo: lo prende el interruptor (`inactividad.py`)."""
    grafo = flujo.grafo if grafo is None else grafo
    errores = g.validar(grafo)
    if errores:
        return errores
    momento = momento or ahora()
    ultimo = (db.session.query(db.func.max(AutFlujoVersion.numero)).filter_by(flujo_id=flujo.id).scalar() or 0)
    version = AutFlujoVersion(flujo_id=flujo.id, numero=ultimo + 1, grafo=copy.deepcopy(grafo), publicada_en=momento)
    db.session.add(version)
    db.session.flush()
    flujo.version_publicada_id = version.id
    if flujo.inactividad_de_id is not None:
        if flujo.estado == AutFlujo.BORRADOR:
            flujo.estado = AutFlujo.PAUSADO
    elif activar:
        _activar(flujo, momento)
    db.session.commit()
    return []


def activar(flujo, momento=None):
    _activar(flujo, momento or ahora())
    db.session.commit()


def _activar(flujo, momento):
    """Republicar un flujo que ya estaba activo no le cambia el inicio; reactivarlo sí (hacia adelante)."""
    if flujo.estado != AutFlujo.ACTIVO:
        flujo.activo_desde = momento
    flujo.estado = AutFlujo.ACTIVO
