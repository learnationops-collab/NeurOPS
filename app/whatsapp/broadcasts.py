"""El broadcast de WhatsApp sobre cualquier cosa (ADR-W522): nombre, a quién, a quién no, mensaje, quién contesta y
flujo. Reusa la audiencia del taller (ADR-W259): el nombre es una etiqueta y sumar crea los contactos `wa:` sin setter.

  · Mandar deja una fila pendiente de `WaEnvio` por persona que queda (las que ya tenían fila en el lote no se
    repiten: se puede sumar gente y volver a mandar a los nuevos). El reloj del motor las manda de 9 a 21 h de
    Argentina, respetando el tope de 24 h del número; lo que no entra hoy sale los días siguientes.
  · Con `programado_para`, nada sale antes de esa hora.
  · Descartes: los que agendaron, los clientes, los alumnos vigentes y los que recibieron otra cosa en los últimos
    7 días, cada uno se apaga. Las bajas y los números del equipo quedan afuera siempre.
"""
import random
import uuid
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app import db
from app.automatizaciones.modelos import AutFlujo
from app.models.tag import TARGET_IG_CONTACT, Tag
from app.models.user import User
from app.models.whatsapp import WaEnvio
from app.models.whatsapp_broadcast import WaBroadcast
from app.whatsapp import audiencia, fuentes
from app.whatsapp.cliente import telefono_de, variantes

ZONA = ZoneInfo('America/Argentina/Buenos_Aires')
HORARIO = (9, 21)  # sale de 9 a 21 h de Argentina
DIAS_RECIENTES = 7
DESCARTES = ('agendados', 'clientes', 'alumnos', 'recientes')
POR_DEFECTO = {'agendados': True, 'clientes': False, 'alumnos': True, 'recientes': True}
LISTA = 60


class BroadcastInvalido(ValueError):
    pass


def _iso(momento):
    return momento.isoformat() + 'Z' if momento else None


def descartes_de(b):
    return {**POR_DEFECTO, **{k: bool(v) for k, v in (b.descartes or {}).items() if k in DESCARTES}}


# --- Crear y cambiar --------------------------------------------------------------------------------

def _nombre_valido(nombre, propio=None):
    nombre = (nombre or '').strip()
    if not nombre:
        raise BroadcastInvalido('Ponele un nombre')
    if len(nombre) > 60:
        raise BroadcastInvalido('El nombre va hasta 60 caracteres')
    otro = WaBroadcast.query.filter(db.func.lower(WaBroadcast.nombre) == nombre.lower()).first()
    if otro and otro.id != propio:
        raise BroadcastInvalido('Ya hay un broadcast con ese nombre')
    # El nombre es la etiqueta de la audiencia: una etiqueta que ya tiene gente (p. ej. la de un taller) la mezclaría.
    if propio is None and Tag.query.filter(Tag.target_type == TARGET_IG_CONTACT, Tag.name == nombre).first():
        raise BroadcastInvalido('Ese nombre ya es una etiqueta con gente: elegí otro')
    return nombre


def crear(nombre, usuario_id, ahora, categoria=None):
    """«estudiantes» (ADR-W539): contesta triage (Dari) y no descarta alumnos, clientes ni agendados."""
    estudiantes = categoria == 'estudiantes'
    descartes = {**POR_DEFECTO, 'agendados': False, 'clientes': False, 'alumnos': False} if estudiantes else dict(POR_DEFECTO)
    b = WaBroadcast(nombre=_nombre_valido(nombre), lote=str(uuid.uuid4()),
                    contesta=WaBroadcast.TRIAGE if estudiantes else WaBroadcast.SETTING,
                    descartes=descartes, cargas=[], creado_por_id=usuario_id, creado_en=ahora)
    db.session.add(b)
    db.session.commit()
    return b


def guardar(b, datos):
    """{nombre?, contesta?, flujo_id?, plantillas?, descartes?, programado_para?} (lo que llegue)."""
    if 'nombre' in datos and (datos['nombre'] or '').strip() != b.nombre:
        if b.cargas:
            raise BroadcastInvalido('El nombre no se cambia después de sumar gente: es su etiqueta')
        b.nombre = _nombre_valido(datos['nombre'], b.id)
    if 'contesta' in datos:
        if datos['contesta'] not in WaBroadcast.CONTESTA:
            raise BroadcastInvalido('Contesta setting o triage')
        b.contesta = datos['contesta']
    if 'flujo_id' in datos:
        b.flujo_id = _flujo_valido(datos['flujo_id'])
    if 'plantillas' in datos:
        pedidas = [p for p in datos['plantillas'] or [] if isinstance(p, dict) and (p.get('nombre') or '').strip()]
        b.plantillas = [{'nombre': p['nombre'].strip(), 'idioma': (p.get('idioma') or 'es').strip()} for p in pedidas]
    if 'descartes' in datos:
        b.descartes = {**descartes_de(b), **{k: bool(v) for k, v in (datos['descartes'] or {}).items() if k in DESCARTES}}
    if 'programado_para' in datos:
        b.programado_para = _momento(datos['programado_para'])
    db.session.commit()
    return b


def _flujo_valido(flujo_id):
    if flujo_id in (None, '', 0):
        return None
    flujo = db.session.get(AutFlujo, int(flujo_id))
    if flujo is None or flujo.version_publicada_id is None:
        raise BroadcastInvalido('Ese flujo no existe o no está publicado')
    return flujo.id


def _momento(valor):
    if not valor:
        return None
    try:
        momento = datetime.fromisoformat(str(valor).replace('Z', '+00:00'))
    except ValueError:
        raise BroadcastInvalido('Fecha inválida')
    if momento.tzinfo:
        momento = momento.astimezone(ZoneInfo('UTC')).replace(tzinfo=None)
    return momento


def borrar(b):
    """Solo un borrador: le saca la etiqueta a su gente (los contactos quedan) y lo borra."""
    if b.mandado_en:
        raise BroadcastInvalido('Ya salió: no se borra')
    Tag.query.filter(Tag.target_type == TARGET_IG_CONTACT, Tag.name == b.nombre).delete(synchronize_session=False)
    db.session.delete(b)
    db.session.commit()


# --- La audiencia -----------------------------------------------------------------------------------

def filas_de(fuente):
    """(filas [{telefono, nombre}], de dónde) de lo que se pide sumar."""
    if fuente.get('lista'):
        modo = fuente.get('modo') or 'todos'
        nombre = next((l['nombre'] for l in fuentes.listas_viejas() if l['clave'] == fuente['lista']), 'Lista')
        rotulo = {'todos': 'todos', 'contestaron': 'los que contestaron', 'no': 'los que no contestaron'}.get(modo, modo)
        return fuentes.de_lista(fuente['lista'], modo), f'Lista · {nombre} · {rotulo}'
    if fuente.get('academia'):
        grupo, filtro = fuente['academia'], fuente.get('filtro') or 'todos'
        datos = fuentes.ACADEMIA.get(grupo) or {}
        detalle = '' if filtro == 'todos' else f" · {datos.get('filtros', {}).get(filtro, filtro).lower()}"
        franjas, programas = fuente.get('franjas') or [], fuente.get('programas') or []
        detalle += ''.join(f" · {', '.join(x)}" for x in (franjas, programas) if x)
        return (fuentes.academia(grupo, filtro, franjas, programas),
                f"Academia · {datos.get('titulo', grupo)}{detalle}")
    return fuente.get('filas') or [], 'CSV'


def sumar(b, fuente, usuario_id, ahora):
    filas, origen = filas_de(fuente)
    if not filas:
        raise BroadcastInvalido('No hay nadie para sumar ahí')
    r = audiencia.sumar(b.nombre, filas, usuario_id, ahora)
    b.cargas = [*(b.cargas or []), {'origen': origen, **r, 'en': _iso(ahora)}]
    db.session.commit()
    return r


def recientes(ahora, lote=None):
    """Los teléfonos (en sus dos formas) que recibieron algo en los últimos 7 días, sin contar este lote."""
    filas = db.session.query(WaEnvio.telefono).filter(
        WaEnvio.enviado_en >= ahora - timedelta(days=DIAS_RECIENTES), WaEnvio.estado != WaEnvio.FALLO,
        *([WaEnvio.lote != lote] if lote else [])).distinct()
    return {v for (t,) in filas for v in variantes(t)}


def _filtrar(contactos, descartes, grupos, cerca, equipo):
    """(los que quedan, {motivo: cuántos}). Cada descartado cuenta en el primer motivo que le toca."""
    bajas = audiencia.con_etiqueta([c.id for c in contactos], [audiencia.ETIQUETA_BAJA])
    sin_entrega = audiencia.no_entrega()
    quedan, cuenta = [], {'bajas': 0, 'no_entrega': 0, 'equipo': 0, **{k: 0 for k in DESCARTES}}
    for c in contactos:
        telefono = telefono_de(c.igsid) or ''
        ocho = telefono[-8:]
        if c.id in bajas:
            cuenta['bajas'] += 1
        elif ocho in sin_entrega:
            cuenta['no_entrega'] += 1
        elif ocho in equipo:
            cuenta['equipo'] += 1
        else:
            motivo = next((k for k in DESCARTES if descartes.get(k) and (
                telefono in cerca if k == 'recientes' else ocho in grupos[k])), None)
            if motivo:
                cuenta[motivo] += 1
            else:
                quedan.append(c)
    return quedan, cuenta


def _contexto(b, ahora):
    from app.whatsapp.envios import numeros_del_equipo
    return audiencia.grupos_descartables(), recientes(ahora, b.lote), numeros_del_equipo()


def resumen(b, ahora):
    """{cargados, descartados, posibles, se_puede, ya_mandados, por_mandar}. `posibles`: cuántos caerían en cada
    descarte si estuviera prendido (para mostrarlo apagado)."""
    contactos = audiencia.miembros(b.nombre)
    grupos, cerca, equipo = _contexto(b, ahora)
    quedan, cuenta = _filtrar(contactos, descartes_de(b), grupos, cerca, equipo)
    _, todos = _filtrar(contactos, {k: True for k in DESCARTES}, grupos, cerca, equipo)
    ya = _ya_en_el_lote(b)
    return {'cargados': len(contactos), 'descartados': cuenta, 'posibles': todos, 'se_puede': len(quedan),
            'ya_mandados': len(ya), 'por_mandar': sum(1 for c in quedan if c.id not in ya)}


def _ya_en_el_lote(b):
    return {i for (i,) in db.session.query(WaEnvio.contacto_id).filter(WaEnvio.lote == b.lote,
                                                                       WaEnvio.contacto_id.isnot(None))}


# --- Mandar -----------------------------------------------------------------------------------------

def mandar(b, plantillas, usuario_id, ahora):
    """Una fila pendiente por cada persona que queda y todavía no está en el lote. `plantillas`:
    [(nombre, idioma, con_nombre)], todas aprobadas; con varias se reparten al azar en partes iguales."""
    if not plantillas:
        raise BroadcastInvalido('Elegí una plantilla')
    contactos = audiencia.miembros(b.nombre)
    grupos, cerca, equipo = _contexto(b, ahora)
    quedan, _ = _filtrar(contactos, descartes_de(b), grupos, cerca, equipo)
    ya = _ya_en_el_lote(b)
    nuevos = [c for c in quedan if c.id not in ya]
    if not nuevos:
        raise BroadcastInvalido('No queda nadie nuevo para mandar')
    turnos = [plantillas[i % len(plantillas)] for i in range(len(nuevos))]
    random.shuffle(turnos)
    for c, (plantilla, idioma, con_nombre) in zip(nuevos, turnos):
        db.session.add(WaEnvio(lote=b.lote, plantilla=plantilla, idioma=idioma, con_nombre=con_nombre,
                               telefono=telefono_de(c.igsid), nombre=audiencia.nombre_de(c), contacto_id=c.id,
                               enviado_por_id=usuario_id, creado_en=ahora))
    b.mandado_en = b.mandado_en or ahora
    db.session.commit()
    return len(nuevos)


def frenar(b):
    borrados = WaEnvio.query.filter_by(lote=b.lote, estado=WaEnvio.PENDIENTE).delete()
    db.session.commit()
    return borrados


def en_horario(ahora):
    local = ahora.replace(tzinfo=ZoneInfo('UTC')).astimezone(ZONA)
    return HORARIO[0] <= local.hour < HORARIO[1]


def lotes_que_esperan(ahora):
    """Los lotes de broadcasts con pendientes que no pueden salir ahora: programados para más tarde y, fuera de
    horario, todos."""
    con_pendientes = (db.session.query(WaBroadcast.lote, WaBroadcast.programado_para)
                      .join(WaEnvio, WaEnvio.lote == WaBroadcast.lote)
                      .filter(WaEnvio.estado == WaEnvio.PENDIENTE).distinct().all())
    fuera = not en_horario(ahora)
    return {lote for lote, cuando in con_pendientes if fuera or (cuando and cuando > ahora)}


def lotes_de_broadcasts():
    return db.session.query(WaBroadcast.lote)


# --- Para el resto del sistema ----------------------------------------------------------------------

def de_lote(lote):
    return WaBroadcast.query.filter_by(lote=lote).first() if lote else None


def flujos_publicados():
    filas = (AutFlujo.query.filter(AutFlujo.version_publicada_id.isnot(None)).order_by(AutFlujo.nombre).all())
    return [{'id': f.id, 'nombre': f.nombre, 'estado': f.estado} for f in filas]


# --- Lectura ----------------------------------------------------------------------------------------

def _conteos(lotes):
    salida = {}
    for lote, estado, n in (db.session.query(WaEnvio.lote, WaEnvio.estado, db.func.count(WaEnvio.id))
                            .filter(WaEnvio.lote.in_(lotes)).group_by(WaEnvio.lote, WaEnvio.estado)):
        salida.setdefault(lote, {})[estado] = n
    return salida


def estado_de(b, conteo, ahora):
    if not b.mandado_en:
        return 'borrador'
    if conteo.get(WaEnvio.PENDIENTE):
        return 'programado' if b.programado_para and b.programado_para > ahora else 'saliendo'
    return 'terminado'


def a_json(b, ahora, conteo=None, con_resumen=False, usuarios=None):
    conteo = conteo if conteo is not None else _conteos([b.lote]).get(b.lote, {})
    if usuarios is None:
        autor = db.session.get(User, b.creado_por_id) if b.creado_por_id else None
        por = autor.username if autor else None
    else:
        por = usuarios.get(b.creado_por_id)
    salida = {
        'id': b.id, 'nombre': b.nombre, 'lote': b.lote, 'contesta': b.contesta,
        'flujo': {'id': b.flujo.id, 'nombre': b.flujo.nombre} if b.flujo else None,
        'plantillas': b.plantillas or [], 'descartes': descartes_de(b), 'cargas': b.cargas or [],
        'programado_para': _iso(b.programado_para), 'mandado_en': _iso(b.mandado_en), 'creado_en': _iso(b.creado_en),
        'por': por, 'conteo': conteo, 'total': sum(conteo.values()), 'estado': estado_de(b, conteo, ahora),
    }
    if con_resumen:
        salida['audiencia'] = resumen(b, ahora)
    return salida


def lista(ahora):
    todos = WaBroadcast.query.order_by(WaBroadcast.creado_en.desc()).limit(LISTA).all()
    conteos = _conteos([b.lote for b in todos])
    usuarios = {u.id: u.username for u in User.query.filter(User.id.in_({b.creado_por_id for b in todos if b.creado_por_id}))}
    return [a_json(b, ahora, conteos.get(b.lote, {}), usuarios=usuarios) for b in todos]
