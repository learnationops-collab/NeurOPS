"""De dónde sale la audiencia de un broadcast (ADR-W522), además de un CSV.

  · Listas viejas: a quién le llegó un broadcast anterior (uno de esta herramienta, el de un taller o uno a mano de
    antes), con todos, solo los que contestaron o los que no. Una lista es la gente a la que le salió algo, no la
    que estaba cargada: el que se descartó no cuenta.
  · La Academia: estudiantes activos (suscripción vigente) e inactivos (tuvieron y venció), por las suscripciones
    de Work, que es la fuente de verdad. Se reconocen por el teléfono de la persona.
"""
from datetime import date, datetime, timedelta

from app import db
from app.models.whatsapp import WaEnvio
from app.models.whatsapp_broadcast import WaBroadcast
from app.models.whatsapp_taller import WaPasoTaller, WaPlanTaller

DIAS_LISTAS = 365
MODOS = ('todos', 'contestaron', 'no')
ACADEMIA = {
    'activos': {'titulo': 'Estudiantes activos', 'filtros': {'todos': 'Todos', 'vence30': 'Les vence en 30 días'}},
    'inactivos': {'titulo': 'Estudiantes inactivos',
                  'filtros': {'todos': 'Todos', 'm3': 'Venció hace menos de 3 meses', 'm12': 'Venció hace 3 a 12 meses',
                              'mas': 'Venció hace más de un año'}},
}


class FuenteInvalida(ValueError):
    pass


# --- Listas viejas ----------------------------------------------------------------------------------

def _grupos(desde):
    """{clave: (nombre, tipo)} y {lote: clave} de lo enviado desde `desde`."""
    broadcasts = {b.lote: b for b in WaBroadcast.query.filter(WaBroadcast.mandado_en.isnot(None))}
    planes = dict(db.session.query(WaPasoTaller.id, WaPasoTaller.plan_id))
    etiquetas = dict(db.session.query(WaPlanTaller.id, WaPlanTaller.etiqueta))
    filas = (db.session.query(WaEnvio.lote, db.func.min(WaEnvio.paso_id), db.func.min(WaEnvio.plantilla))
             .filter(WaEnvio.enviado_en >= desde).group_by(WaEnvio.lote).all())
    nombres, de_lote = {}, {}
    for lote, paso_id, plantilla in filas:
        if lote in broadcasts:
            clave, nombre, tipo = f'b:{broadcasts[lote].id}', broadcasts[lote].nombre, 'Broadcast'
        elif paso_id and planes.get(paso_id):
            plan_id = planes[paso_id]
            clave, nombre, tipo = f't:{plan_id}', etiquetas.get(plan_id) or 'Taller', 'Taller'
        else:
            clave, nombre, tipo = f'l:{lote}', f'A mano · {plantilla}', 'A mano'
        nombres[clave] = (nombre, tipo)
        de_lote[lote] = clave
    return nombres, de_lote


def listas_viejas(ahora=None):
    """[{clave, nombre, tipo, fecha, n, contestaron}] de lo enviado en el último año, lo más nuevo primero."""
    desde = (ahora or datetime.utcnow()) - timedelta(days=DIAS_LISTAS)
    nombres, de_lote = _grupos(desde)
    gente, contestaron, fecha = {}, {}, {}
    filas = (db.session.query(WaEnvio.lote, WaEnvio.telefono, WaEnvio.estado, WaEnvio.enviado_en)
             .filter(WaEnvio.enviado_en >= desde, WaEnvio.estado != WaEnvio.FALLO))
    for lote, telefono, estado, en in filas:
        clave = de_lote.get(lote)
        if clave is None:
            continue
        gente.setdefault(clave, set()).add(telefono)
        if estado == WaEnvio.RESPONDIO:
            contestaron.setdefault(clave, set()).add(telefono)
        fecha[clave] = max(fecha.get(clave) or en, en)
    salida = [{'clave': c, 'nombre': nombres[c][0], 'tipo': nombres[c][1], 'fecha': fecha[c].isoformat() + 'Z',
               'n': len(gente[c]), 'contestaron': len(contestaron.get(c, ()))} for c in gente]
    return sorted(salida, key=lambda x: x['fecha'], reverse=True)


def _lotes_de(clave):
    tipo, _, valor = (clave or '').partition(':')
    if tipo == 'b' and valor.isdigit():
        b = db.session.get(WaBroadcast, int(valor))
        return [b.lote] if b else []
    if tipo == 't' and valor.isdigit():
        pasos = db.session.query(WaPasoTaller.id).filter(WaPasoTaller.plan_id == int(valor))
        return [l for (l,) in db.session.query(WaEnvio.lote).filter(WaEnvio.paso_id.in_(pasos)).distinct()]
    if tipo == 'l' and valor:
        return [valor]
    raise FuenteInvalida('Esa lista no existe')


def de_lista(clave, modo='todos'):
    """[{telefono, nombre}] de una lista vieja: todos, los que contestaron o los que no."""
    if modo not in MODOS:
        raise FuenteInvalida('Elegí todos, los que contestaron o los que no')
    lotes = _lotes_de(clave)
    if not lotes:
        return []
    personas, respondio = {}, set()
    for telefono, nombre, estado in (db.session.query(WaEnvio.telefono, WaEnvio.nombre, WaEnvio.estado)
                                     .filter(WaEnvio.lote.in_(lotes), WaEnvio.estado != WaEnvio.FALLO)
                                     .filter(WaEnvio.enviado_en.isnot(None))):
        personas.setdefault(telefono, nombre)
        if estado == WaEnvio.RESPONDIO:
            respondio.add(telefono)
    if modo == 'contestaron':
        personas = {t: n for t, n in personas.items() if t in respondio}
    elif modo == 'no':
        personas = {t: n for t, n in personas.items() if t not in respondio}
    return [{'telefono': t, 'nombre': n} for t, n in personas.items()]


# --- Academia ---------------------------------------------------------------------------------------

def _estudiantes(hoy):
    """{uuid: (vigente, vence_o_vencio)} de cada persona con alguna suscripción: la fecha es la del vencimiento más
    lejano entre las vigentes (si tiene) o el último vencimiento (si no)."""
    from app.models.subscription import Subscription
    salida = {}
    for uuid, status, expires in db.session.query(Subscription.person_uuid, Subscription.status, Subscription.expires_at) \
            .filter(Subscription.person_uuid.isnot(None)):
        vigente = status == 'active' and expires >= hoy
        antes = salida.get(uuid)
        if antes is None or (vigente and not antes[0]) or (vigente == antes[0] and expires > antes[1]):
            salida[uuid] = (vigente, expires)
    return salida


def _filtro(grupo, filtro, vigente, fecha, hoy):
    if grupo == 'activos':
        return vigente and (filtro == 'todos' or (filtro == 'vence30' and fecha <= hoy + timedelta(days=30)))
    if vigente:
        return False
    dias = (hoy - fecha).days
    return {'todos': True, 'm3': dias < 90, 'm12': 90 <= dias < 365, 'mas': dias >= 365}[filtro]


def _con_telefono(uuids):
    from app.models.person import Person
    if not uuids:
        return []
    return (db.session.query(Person.uuid, Person.phone, Person.full_name)
            .filter(Person.uuid.in_(uuids), Person.phone.isnot(None), Person.phone != '').all())


def academia(grupo, filtro='todos', hoy=None):
    """[{telefono, nombre}] de los estudiantes de ese grupo y filtro que tienen teléfono."""
    if grupo not in ACADEMIA or filtro not in ACADEMIA[grupo]['filtros']:
        raise FuenteInvalida('Elegí un grupo de la Academia')
    hoy = hoy or date.today()
    uuids = [u for u, (vig, fecha) in _estudiantes(hoy).items() if _filtro(grupo, filtro, vig, fecha, hoy)]
    return [{'telefono': tel, 'nombre': nombre} for _, tel, nombre in _con_telefono(uuids)]


def conteos_academia(hoy=None):
    """{grupo: {titulo, filtros: [{clave, titulo, n}]}}: cuántos hay en cada filtro (con teléfono)."""
    hoy = hoy or date.today()
    estudiantes = _estudiantes(hoy)
    con_tel = {u for u, _, _ in _con_telefono(list(estudiantes))}
    salida = {}
    for grupo, datos in ACADEMIA.items():
        salida[grupo] = {'titulo': datos['titulo'], 'filtros': [
            {'clave': f, 'titulo': t, 'n': sum(1 for u, (vig, fecha) in estudiantes.items()
                                                if u in con_tel and _filtro(grupo, f, vig, fecha, hoy))}
            for f, t in datos['filtros'].items()]}
    return salida
