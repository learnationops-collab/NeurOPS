"""Cómo le fue a cada envío de una clase (ADR-W688): los pasos de todos sus flujos, también de los que se quitaron, y las
tandas de la invitación. Solo lee."""
from app import db
from app.models import WorkshopEvent
from app.models.whatsapp import WaEnvio, WaRespuestaBoton
from app.models.whatsapp_campana import WaCampanaTanda
from app.models.whatsapp_taller import WaPasoTaller, WaPlanTaller
from app.whatsapp import audiencia, flujo_doc, taller

LLEGO = (WaEnvio.ENTREGADO, WaEnvio.LEIDO, WaEnvio.RESPONDIO)
LEYO = (WaEnvio.LEIDO, WaEnvio.RESPONDIO)
POCOS = 20   # con menos personas que esto un porcentaje no dice nada
CAMPOS = ('enviados', 'llegaron', 'leyeron', 'respondieron', 'tocaron', 'bajas', 'fallaron', 'en_cola')


def resultados(lotes, botones):
    """{lote: {enviados, llegaron, …}}. `botones`: {lote: los textos de sus botones, en minúsculas}."""
    salida = {l: dict.fromkeys(CAMPOS, 0) for l in lotes}
    if not lotes:
        return salida
    for lote, estado, respuesta, n in (db.session.query(WaEnvio.lote, WaEnvio.estado, WaEnvio.respuesta, db.func.count(WaEnvio.id))
                                       .filter(WaEnvio.lote.in_(lotes))
                                       .group_by(WaEnvio.lote, WaEnvio.estado, WaEnvio.respuesta)):
        fila, dijo = salida[lote], (respuesta or '').strip().lower()
        if estado == WaEnvio.PENDIENTE:
            fila['en_cola'] += n
            continue
        fila['enviados'] += n
        fila['fallaron'] += n if estado == WaEnvio.FALLO else 0
        fila['llegaron'] += n if estado in LLEGO else 0
        fila['leyeron'] += n if estado in LEYO else 0
        fila['respondieron'] += n if estado == WaEnvio.RESPONDIO else 0
        fila['tocaron'] += n if dijo and dijo in botones.get(lote, ()) else 0
        fila['bajas'] += n if dijo and audiencia.es_baja(dijo) else 0
    return salida


def clave(p):
    """Cómo se reconoce el mismo mensaje en otra clase: al copiarse conserva el nombre."""
    return f"{'m' if p.tipo == 'mensaje' else 'p'}|{(p.nombre or p.plantilla or 'Mensaje').strip().lower()}"


def ultimas(evento):
    """{clave: {f, dice, llegaron, leyeron, respondieron}}: cómo le fue a cada mensaje la última vez que salió en una clase
    anterior. Si esa vez fueron pocos, vale la última con gente suficiente."""
    filas = (db.session.query(WaPasoTaller, WorkshopEvent.date)
             .join(WaPlanTaller, WaPlanTaller.id == WaPasoTaller.plan_id)
             .join(WorkshopEvent, WorkshopEvent.id == WaPlanTaller.event_id)
             .filter(WorkshopEvent.date < evento.date, WaPasoTaller.lote.isnot(None), WaPasoTaller.estado == WaPasoTaller.LANZADO)
             .order_by(WorkshopEvent.date.desc(), WaPasoTaller.id.desc()).limit(300).all())
    cuentas, salida = resultados([p.lote for p, _ in filas], {}), {}
    for p, fecha in filas:
        z, k = cuentas[p.lote], clave(p)
        if not z['llegaron'] or (k in salida and (salida[k]['llegaron'] >= POCOS or z['llegaron'] < POCOS)):
            continue
        dice = (p.mensaje or {}).get('texto') if p.tipo == 'mensaje' else p.plantilla
        salida[k] = {'f': fecha.isoformat(), 'dice': dice or '', **{c: z[c] for c in ('llegaron', 'leyeron', 'respondieron')}}
    return salida


def _botones(fichas, plantilla, reglas, propios=()):
    """Los textos que cuentan como tocar un botón: los de la plantilla en Meta, los que tienen respuesta y los del paso."""
    ficha = fichas.get(plantilla) or {'bt': []}
    return {t.strip().lower() for t in [*(b['t'] for b in ficha['bt'] if b['tipo'] == 'resp'), *reglas.get(plantilla, ()), *propios]}


def _estado(p):
    if p.estado == WaPasoTaller.LANZADO:
        return 'salio'
    if p.estado == WaPasoTaller.VENCIDO:
        return 'no_salio'
    if p.estado == WaPasoTaller.PROGRAMADO:
        return 'saliendo' if p.lote else 'programado'
    return 'pausado' if p.plan.pausado else 'sin_programar'


def de(evento, fichas):
    """Las filas del historial de la clase, en el orden en que salen."""
    planes = WaPlanTaller.query.filter(WaPlanTaller.event_id == evento.id).all()
    pasos = [(plan, p) for plan in planes for p in plan.pasos
             if taller.ya_salio(p) or (plan.quitado_en is None and not p.apagado)]
    tandas = WaCampanaTanda.query.filter_by(event_id=evento.id).order_by(WaCampanaTanda.dia).all()
    de_tanda = dict(db.session.query(WaEnvio.lote, db.func.min(WaEnvio.plantilla))
                    .filter(WaEnvio.lote.in_([t.lote for t in tandas])).group_by(WaEnvio.lote)) if tandas else {}
    reglas = {}
    nombres = {p.plantilla for _, p in pasos if p.plantilla} | set(de_tanda.values())
    if nombres:
        for plantilla, boton in db.session.query(WaRespuestaBoton.plantilla, WaRespuestaBoton.boton).filter(WaRespuestaBoton.plantilla.in_(nombres)):
            reglas.setdefault(plantilla, []).append(boton)
    botones = {p.lote: _botones(fichas, p.plantilla, reglas, [b['titulo'] for b in (p.mensaje or {}).get('botones') or []])
               for _, p in pasos if p.lote}
    botones.update({t.lote: _botones(fichas, de_tanda.get(t.lote), reglas) for t in tandas})
    cuentas = resultados(list(botones), botones)
    filas = [{'id': f'p{p.id}', 'flujo': plan.id if plan.quitado_en is None else None, 'paso': flujo_doc.uid_de(p),
              'f': plan.nombre or (flujo_doc.NOMBRE_PRINCIPAL if plan.principal else 'Flujo'), 'n': p.nombre or p.plantilla or 'Mensaje',
              'k': flujo_doc._clase(p), 'cu': taller._iso(p.lanzado_en or taller.momento(p, evento)), 'st': _estado(p),
              'lote': p.lote, 'z': cuentas.get(p.lote) if p.lote else None} for plan, p in pasos]
    filas += [{'id': f'c{t.id}', 'flujo': 'invitacion', 'paso': None, 'f': 'Invitación', 'n': 'Invitación a la lista', 'k': 'plantilla',
               'cu': taller._iso(t.creado_en), 'st': 'salio', 'lote': t.lote, 'z': cuentas.get(t.lote)} for t in tandas]
    return sorted(filas, key=lambda f: (f['cu'] is None, f['cu'] or ''))
