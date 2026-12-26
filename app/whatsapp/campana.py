"""La campaña del taller (ADR-W539): la invitación a la lista sale sola, un poco cada día, hasta cubrirla antes del taller.

  · Los días de campaña son los de `WaCampana.dias` (lunes a sábado) de la semana del taller, después del taller
    anterior; el día del taller cuenta si la hora de la campaña es antes del inicio. A la hora de la campaña (9:00 de Argentina) sale una tanda: lo que falta repartido en los días que
    quedan, hasta `por_dia`. Esa invitación es el Opening: cada persona recibe una sola por semana (ADR-W541).
  · Cada invitado recibe la etiqueta del plan del taller («WS 19/12»): así le llegan, si toca «Darme
    acceso», los recordatorios. Con el taller siguiente la lista arranca de nuevo: el que no contestó se vuelve a invitar.
  · Afuera: los que ya están en el taller (invitados o cargados del grupo), las bajas, a los que WhatsApp no les
    entrega, el equipo, alumnos, clientes, los que agendaron en los últimos 30 días, los que escribieron en los últimos
    7 (están hablando con un setter) y los que no leyeron las últimas 3 invitaciones (descansan un mes).
  · Orden: primero los que alguna vez contestaron, después los más nuevos.
  · Con `WaCampana.unica` (ADR-W655) sale toda junta ese día y ningún otro; una tanda grande va con prueba
    (`campana_prueba`).
  · Sin link del grupo la tanda no sale: la invitación lo lleva.
"""
import logging
import math
import uuid
from datetime import date, datetime, timedelta

from app import db
from app.automatizaciones.modelos import IgContacto, IgMensaje
from app.models import WorkshopEvent
from app.models.tag import TARGET_IG_CONTACT
from app.models.whatsapp import WaEnvio
from app.models.whatsapp_campana import WaCampana, WaCampanaTanda
from app.services import tags_service
from app.whatsapp import audiencia, campana_prueba, taller
from app.whatsapp.cliente import PREFIJO, normalizar, telefono_de

ZONA, UTC = taller.ZONA, taller.UTC
DIAS = [0, 1, 2, 3, 4, 5]  # lunes a sábado (ADR-W542)
PARAMETROS = ['fecha', 'hora', 'grupo']
DIAS_CHARLA = 7  # quien escribió hace menos que esto está hablando con un setter
SIN_LEER, DESCANSO = 3, 30  # tantas invitaciones seguidas sin leer → tantos días sin recibir
MAX_POR_DIA = 2000
CIERRE = 21  # pasada esta hora de Argentina, la tanda del día ya no sale
MOTIVOS = ('ya', 'bajas', 'no_entrega', 'equipo', 'alumnos', 'clientes', 'agendados', 'charla', 'descansan')

logger = logging.getLogger(__name__)
_avisados = set()


class CampanaInvalida(ValueError):
    pass


def config():
    c = WaCampana.query.first()
    if c is None:
        c = WaCampana(etiqueta='Lista antiguos', plantilla='invitacion_clase_antiguos', idioma='es', por_dia=215,
                      hora='09:00', parametros=list(PARAMETROS), dias=list(DIAS), sin_taller=[])
        db.session.add(c)
        db.session.commit()
    return c


def guardar(c, datos):
    """{activa?, talleres_auto?, por_dia?, plantilla?, idioma?, parametros?, etiqueta?}."""
    for clave in ('activa', 'talleres_auto'):
        if clave in datos:
            setattr(c, clave, bool(datos[clave]))
    if 'por_dia' in datos:
        try:
            por_dia = int(datos['por_dia'])
        except (TypeError, ValueError):
            raise CampanaInvalida('«Por día» va con un número')
        if not 1 <= por_dia <= MAX_POR_DIA:
            raise CampanaInvalida(f'«Por día» va de 1 a {MAX_POR_DIA}')
        c.por_dia = por_dia
    if 'unica' in datos:
        try:
            c.unica = date.fromisoformat(datos['unica']) if datos['unica'] else None
        except (TypeError, ValueError):
            raise CampanaInvalida('La fecha no es válida')
    if (datos.get('plantilla') or '').strip():
        c.plantilla, c.idioma = datos['plantilla'].strip()[:120], (datos.get('idioma') or 'es').strip()
        c.variantes = None  # elegir una a mano deja de rotar
    if isinstance(datos.get('variantes'), list):
        c.variantes = [str(v).strip()[:120] for v in datos['variantes'] if str(v).strip()] or None
    if isinstance(datos.get('parametros'), list):
        if any(p not in taller.VARIABLES for p in datos['parametros']):
            raise CampanaInvalida('Cada variable va con nombre, fecha, hora, meet o grupo')
        c.parametros = list(datos['parametros'])
    if (datos.get('etiqueta') or '').strip():
        c.etiqueta = datos['etiqueta'].strip()[:60]
    db.session.commit()
    return c


# --- Cuándo -----------------------------------------------------------------------------------------

def _local(ahora):
    return ahora.replace(tzinfo=UTC).astimezone(ZONA)


def anterior(evento):
    return (WorkshopEvent.query.filter(WorkshopEvent.date < evento.date)
            .order_by(WorkshopEvent.date.desc()).first())


def dias_de(c, evento):
    """Los días de campaña de ese taller: los de `c.dias` de la semana previa, después del taller anterior."""
    previo = anterior(evento)
    hora = _local(evento.inicio_at).strftime('%H:%M') if evento.inicio_at else None
    dias = [evento.date - timedelta(days=k) for k in range(6, -1, -1)]
    return [d for d in dias if (d == c.unica if c.unica else d.weekday() in (c.dias or DIAS)) and (previo is None or d > previo.date)
            and (d < evento.date or (hora and c.hora < hora))]


def proximo(ahora):
    """El taller que viene (el primero que todavía no empezó)."""
    return (WorkshopEvent.query.filter(WorkshopEvent.inicio_at > ahora)
            .order_by(WorkshopEvent.inicio_at).first())


def reparto(faltan, dias, por_dia):
    """Cuántos salen en cada uno de los `dias` días que quedan: parejo, sin pasar `por_dia`."""
    salida = []
    for k in range(dias, 0, -1):
        n = min(por_dia, math.ceil(faltan / k)) if faltan > 0 else 0
        salida.append(n)
        faltan -= n
    return salida


# --- A quién ----------------------------------------------------------------------------------------

def _ochos(contactos):
    return {c.id: (telefono_de(c.igsid) or '')[-8:] for c in contactos}


def charlando(ahora):
    """Últimos 8 dígitos de los que escribieron por WhatsApp en los últimos DIAS_CHARLA días."""
    filas = (db.session.query(IgContacto.igsid).join(IgMensaje, IgMensaje.contacto_id == IgContacto.id)
             .filter(IgContacto.igsid.like(f'{PREFIJO}%'), IgMensaje.direccion == IgMensaje.ENTRANTE,
                     IgMensaje.enviado_en >= ahora - timedelta(days=DIAS_CHARLA)).distinct())
    return {(telefono_de(i) or '')[-8:] for (i,) in filas}


def contestaron(ochos):
    """Los contactos (de {id: últimos 8}) que alguna vez escribieron o contestaron un envío."""
    escribieron = {c for (c,) in db.session.query(IgMensaje.contacto_id).filter(
        IgMensaje.contacto_id.in_(list(ochos)), IgMensaje.direccion == IgMensaje.ENTRANTE).distinct()} if ochos else set()
    respondio = {(t or '')[-8:] for (t,) in db.session.query(WaEnvio.telefono).filter(WaEnvio.estado == WaEnvio.RESPONDIO).distinct()}
    return {cid for cid, ocho in ochos.items() if cid in escribieron or (ocho and ocho in respondio)}


def descansan(ahora):
    """Los contactos que no leyeron sus últimas SIN_LEER invitaciones (una por taller), si la última es de menos de
    DESCANSO días: así Meta no los corta por exceso de marketing."""
    de_lote = dict(db.session.query(WaCampanaTanda.lote, WaCampanaTanda.event_id))
    if not de_lote:
        return set()
    por = {}
    for cid, lote, estado, en in (db.session.query(WaEnvio.contacto_id, WaEnvio.lote, WaEnvio.estado, WaEnvio.enviado_en)
                                  .filter(WaEnvio.lote.in_(list(de_lote)), WaEnvio.contacto_id.isnot(None),
                                          WaEnvio.enviado_en.isnot(None), WaEnvio.estado != WaEnvio.FALLO)):
        leyo = estado in (WaEnvio.LEIDO, WaEnvio.RESPONDIO)
        previo = por.setdefault(cid, {}).get(de_lote[lote])
        por[cid][de_lote[lote]] = (leyo or (previo or (False,))[0], max(en, previo[1]) if previo else en)
    salida = set()
    for cid, talleres in por.items():
        ultimas = sorted(talleres.values(), key=lambda x: x[1])[-SIN_LEER:]
        if len(ultimas) == SIN_LEER and not any(l for l, _ in ultimas) and ultimas[-1][1] >= ahora - timedelta(days=DESCANSO):
            salida.add(cid)
    return salida


def candidatos(c, evento, ahora):
    """(los que faltan invitar, en orden; {motivo: cuántos quedan afuera}). Cada uno cuenta en su primer motivo."""
    from app.whatsapp.envios import numeros_del_equipo
    plan = taller.plan_de(evento)
    contactos = audiencia.miembros(c.etiqueta)
    ochos = _ochos(contactos)
    ya = {x.id for x in audiencia.miembros(plan.etiqueta)}
    bajas = audiencia.con_etiqueta(list(ochos), [audiencia.ETIQUETA_BAJA, 'de_baja'])
    grupos = audiencia.grupos_descartables(ahora)
    conjuntos = {'no_entrega': audiencia.no_entrega(ahora), 'equipo': numeros_del_equipo(), 'charla': charlando(ahora),
                 **grupos}
    reposo = descansan(ahora)
    quedan, cuenta = [], {k: 0 for k in MOTIVOS}
    for x in contactos:
        ocho = ochos[x.id]
        motivo = ('ya' if x.id in ya else 'bajas' if x.id in bajas else
                  next((k for k in ('no_entrega', 'equipo', 'alumnos', 'clientes', 'agendados', 'charla')
                        if ocho and ocho in conjuntos[k]), None) or ('descansan' if x.id in reposo else None))
        if motivo:
            cuenta[motivo] += 1
        else:
            quedan.append(x)
    hablaron = contestaron({x.id: ochos[x.id] for x in quedan})
    quedan.sort(key=lambda x: (x.id not in hablaron, -x.id))
    return quedan, cuenta


# --- La tanda del día -------------------------------------------------------------------------------

def plantilla_de(c, evento):
    """La plantilla de ese taller: con variantes, una por semana, rotando (ADR-W543)."""
    variantes = c.variantes or []
    return variantes[(evento.date.toordinal() // 7) % len(variantes)] if variantes else c.plantilla


def _parametros(c, evento):
    v = taller.valores(evento)
    return ['{nombre}' if p == 'nombre' else (v.get(p) or '-') for p in (c.parametros or [])]


def falta_para_salir(c, evento):
    """Por qué la tanda no puede salir, o None."""
    if 'grupo' in (c.parametros or []) and not taller.valores(evento)['grupo']:
        return 'Falta el link del grupo del taller'
    if not evento.inicio_at:
        return 'El taller no tiene hora'
    return None


def lanzar_si_toca(ahora=None):
    """Una vuelta del reloj del motor: si es día y hora de campaña y hoy todavía no salió la tanda, la arma. Devuelve
    cuántas filas dejó pendientes."""
    ahora = ahora or datetime.utcnow()
    c = WaCampana.query.first()
    if c is None or not c.activa:
        return 0
    local = _local(ahora)
    hoy = local.date()
    if local.strftime('%H:%M') < c.hora or local.hour >= CIERRE:
        return 0
    evento = proximo(ahora)
    if evento is None or hoy not in dias_de(c, evento):
        return 0
    if WaCampanaTanda.query.filter_by(event_id=evento.id, dia=hoy).first():
        return 0
    falta = falta_para_salir(c, evento)
    if falta:
        if (evento.id, hoy) not in _avisados:
            _avisados.add((evento.id, hoy))
            logger.warning(f'[CAMPAÑA] La tanda del {hoy} para {evento.name} no sale: {falta}')
        return 0
    return lanzar(c, evento, ahora, hoy)


def lanzar(c, evento, ahora, hoy):
    quedan, _ = candidatos(c, evento, ahora)
    restantes = [d for d in dias_de(c, evento) if d >= hoy]
    n = reparto(len(quedan), len(restantes), c.por_dia)[0] if restantes else 0
    elegidos = quedan[:n]
    tanda = WaCampanaTanda(event_id=evento.id, dia=hoy, lote=str(uuid.uuid4()), cantidad=len(elegidos), creado_en=ahora)
    db.session.add(tanda)
    parametros = _parametros(c, evento)
    cierre = datetime(hoy.year, hoy.month, hoy.day, CIERRE, 0, tzinfo=ZONA).astimezone(UTC).replace(tzinfo=None)
    cierre = min(cierre, evento.inicio_at)  # el día del taller, hasta que empieza
    etiqueta = taller.plan_de(evento).etiqueta
    for x in elegidos:
        db.session.add(WaEnvio(lote=tanda.lote, plantilla=plantilla_de(c, evento), idioma=c.idioma or 'es',
                               con_nombre='{nombre}' in parametros, telefono=telefono_de(x.igsid),
                               nombre=audiencia.nombre_de(x), contacto_id=x.id, creado_en=ahora,
                               parametros=parametros, vence_en=cierre))
        tags_service.poner(TARGET_IG_CONTACT, x.id, None, etiqueta, None)
    db.session.commit()
    logger.info(f'[CAMPAÑA] {evento.name}: {len(elegidos)} invitaciones el {hoy}')
    return len(elegidos)


def sumar_a_la_lista(c, filas, usuario_id, ahora):
    """«Agregar a la lista»: los números pegados o del CSV entran a la lista de la campaña."""
    filas = [f for f in filas if normalizar(f.get('telefono'))]
    if not filas:
        raise CampanaInvalida('No hay ningún número válido')
    return audiencia.sumar(c.etiqueta, filas, usuario_id, ahora)


# --- Lectura ----------------------------------------------------------------------------------------

def config_json(c):
    return {'activa': c.activa, 'talleres_auto': c.talleres_auto, 'etiqueta': c.etiqueta, 'plantilla': c.plantilla,
            'idioma': c.idioma, 'variantes': c.variantes or [], 'parametros': c.parametros or [], 'por_dia': c.por_dia, 'hora': c.hora,
            'dias': c.dias or DIAS, 'unica': c.unica.isoformat() if c.unica else None}


def _conteo(lotes):
    salida = {}
    for estado, n in (db.session.query(WaEnvio.estado, db.func.count(WaEnvio.id))
                      .filter(WaEnvio.lote.in_(lotes)).group_by(WaEnvio.estado)) if lotes else []:
        salida[estado] = n
    return salida


def _sumaron(plan, desde):
    """Los del taller que tocaron el botón con que se anotan (el «tocaron» de sus recordatorios) desde `desde`."""
    boton = next((p.valor for p in plan.pasos if p.a_quien == 'tocaron' and p.valor), None)
    if not boton or desde is None:
        return 0
    return len(audiencia.tocaron([x.id for x in audiencia.miembros(plan.etiqueta)], boton, desde))


def _opening(plan, evento, dia):
    return any(p.modo == 'hora' and p.tipo == 'plantilla' and (p.dias or 0) == (dia - evento.date).days
               for p in plan.pasos)


def resumen(ahora=None):
    """Lo que muestra la vista de la campaña para el próximo taller."""
    ahora = ahora or datetime.utcnow()
    c = config()
    evento = proximo(ahora)
    salida = {'config': config_json(c), 'taller': None}
    if evento is None:
        return salida
    plan = taller.plan_de(evento)
    quedan, afuera = candidatos(c, evento, ahora)
    tandas = {t.dia: t for t in WaCampanaTanda.query.filter_by(event_id=evento.id)}
    conteo = _conteo([t.lote for t in tandas.values()])
    hoy = _local(ahora).date()
    dias = dias_de(c, evento)
    restantes = [d for d in dias if d >= hoy and d not in tandas]
    plan_dias = dict(zip(restantes, reparto(len(quedan), len(restantes), c.por_dia)))
    previo = anterior(evento)
    calendario = []
    for k in range(7, -1, -1):
        d = evento.date - timedelta(days=k)
        tipo = ('taller' if k == 0 else 'anterior' if previo and d == previo.date else 'tanda' if d in dias
                else 'opening' if _opening(plan, evento, d) else 'libre')
        t = tandas.get(d)
        calendario.append({'dia': d.isoformat(), 'tipo': tipo, 'salio': t.cantidad if t else None,
                           'plan': plan_dias.get(d)})
    primera = min((t.creado_en for t in tandas.values()), default=None)
    salida['taller'] = {
        'id': evento.id, 'nombre': evento.name, 'fecha': evento.date.isoformat(),
        'inicio_at': taller._iso(evento.inicio_at), 'etiqueta': plan.etiqueta, 'variables': taller.valores(evento),
        'plantilla': plantilla_de(c, evento),
        'falta': falta_para_salir(c, evento), 'frenada': campana_prueba.frenada(evento.id),
        'en_lista': len(audiencia.miembros(c.etiqueta)), 'faltan': len(quedan),
        'invitados': sum(n for e, n in conteo.items() if e != WaEnvio.FALLO), 'conteo': conteo,
        'sumaron': _sumaron(plan, primera), 'afuera': afuera, 'calendario': calendario,
        'proxima': next(({'dia': d.isoformat(), 'n': n} for d, n in plan_dias.items() if n), None),
        'ultima': max((d.isoformat() for d, n in plan_dias.items() if n), default=None),
    }
    return salida
