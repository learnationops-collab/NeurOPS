"""Los flujos de una clase (ADR-W688): crearlos, prenderlos, apagarlos, quitarlos y llevarlos a las clases que siguen.

  · El principal son los recordatorios de siempre (`taller.plan_de`). Los otros los arma el equipo: nacen apagados y sin
    gente, con su propia etiqueta. Quitar uno no borra nada: deja de verse y de salir, y se puede deshacer.
  · «Todos los workshops» (`repite`): lo que se cambia acá pasa al modelo de su `serie` (el plan sin clase) y a las
    clases que siguen, salvo que ahí ya haya salido algo o le hayan apagado la repetición. Cada clase nueva nace con su
    copia, apagada (los recordatorios se programan solos, como siempre: `talleres_auto.preparar`).
  · Prender mira que no falte nada y no manda lo que ya se pasó de hora.
"""
import uuid
from datetime import datetime

from app import db
from app.models import WorkshopEvent
from app.models.whatsapp_taller import WaPasoTaller, WaPlanTaller
from app.whatsapp import audiencia, flujo_fuentes, taller
from app.whatsapp.flujo_doc import falta_en

MAX_FLUJOS = 20


def de(evento):
    """Los flujos de la clase, los recordatorios primero. Trae los que se repiten y le falten."""
    taller.plan_de(evento)
    traer_series(evento)
    return (WaPlanTaller.query.filter(WaPlanTaller.event_id == evento.id, WaPlanTaller.quitado_en.is_(None))
            .order_by(WaPlanTaller.principal.desc(), WaPlanTaller.id).all())


def _iguala(origen, destino):
    """Todo lo que se repite de un flujo: sus pasos, a quién descarta y cómo se reparte. La gente es de cada clase."""
    taller._copiar_pasos(origen, destino)
    destino.nombre, destino.por_dia, destino.descartes = origen.nombre, origen.por_dia, dict(origen.descartes or {})
    destino.actualizado_en = datetime.utcnow()


def crear(evento, nombre=None, copia_de=None):
    """Un flujo nuevo, vacío o con los pasos de otro."""
    if WaPlanTaller.query.filter(WaPlanTaller.event_id == evento.id, WaPlanTaller.quitado_en.is_(None)).count() >= MAX_FLUJOS:
        raise taller.PasoInvalido(f'Van hasta {MAX_FLUJOS} flujos por workshop')
    plan = WaPlanTaller(event_id=evento.id, principal=False, serie=str(uuid.uuid4()), descartes=dict(audiencia.POR_DEFECTO))
    db.session.add(plan)
    db.session.flush()
    if copia_de is not None:
        _iguala(copia_de, plan)
    plan.nombre = (nombre or '').strip()[:80] or 'Flujo nuevo'
    db.session.commit()
    return plan


def quitar(plan):
    if plan.principal:
        raise taller.PasoInvalido('Los recordatorios de la clase no se quitan: apagalos')
    plan.quitado_en = datetime.utcnow()
    db.session.commit()


def volver(plan):
    plan.quitado_en = None
    db.session.commit()


# --- Prender y apagar -------------------------------------------------------------------------------

def prender(plan, evento, fichas, ahora=None):
    """Programa lo que falta. Devuelve (cuántos quedaron programados, cuántos se pasaron de hora y no salen)."""
    ahora = ahora or datetime.utcnow()
    if not plan.principal and not audiencia.miembros(plan.etiqueta):
        raise taller.PasoInvalido('Falta elegir a quién le llega')
    por_salir = [p for p in plan.pasos if p.estado == WaPasoTaller.BORRADOR and not p.apagado]
    pasados, listos, cuerpos = 0, [], {}
    for p in por_salir:
        cuando = p.sigue_en or taller.momento(p, evento, ahora)
        if cuando is not None and cuando < ahora and not p.sigue_en:
            pasados += 1
            continue
        falta = falta_en(p, fichas)
        if falta:
            raise taller.PasoInvalido(f'«{p.nombre or p.plantilla or "Mensaje"}» {falta}')
        taller._listo_para_salir(p, evento, cuerpos)
        listos.append(p)
    ya = [p for p in plan.pasos if p.estado == WaPasoTaller.PROGRAMADO]
    if not listos and not ya:
        raise taller.PasoInvalido('Todos sus mensajes ya se pasaron de hora' if pasados else 'Falta agregar mensajes')
    for p in listos:
        p.estado = WaPasoTaller.PROGRAMADO
    plan.pausado, plan.actualizado_en = False, datetime.utcnow()
    db.session.commit()
    return len(listos), pasados


def apagar(plan):
    n = taller.pausar(plan)
    plan.pausado, plan.actualizado_en = True, datetime.utcnow()
    db.session.commit()
    return n


# --- Todos los workshops ----------------------------------------------------------------------------

def _modelo(plan, crear_=False):
    """El plan sin clase del que salen las copias: el estándar para los recordatorios, el de su serie para los otros."""
    if plan.principal:
        return taller.estandar(crear=crear_)
    base = WaPlanTaller.query.filter(WaPlanTaller.event_id.is_(None), WaPlanTaller.principal.is_(False),
                                     WaPlanTaller.serie == plan.serie).first()
    if base is None and crear_:
        base = WaPlanTaller(event_id=None, principal=False, serie=plan.serie)
        db.session.add(base)
        db.session.flush()
    return base


def _que_siguen(plan, evento):
    """El mismo flujo en las clases posteriores que todavía no mandaron nada."""
    consulta = (WaPlanTaller.query.join(WorkshopEvent, WorkshopEvent.id == WaPlanTaller.event_id)
                .filter(WorkshopEvent.date > evento.date, WaPlanTaller.principal.is_(plan.principal),
                        WaPlanTaller.quitado_en.is_(None)))
    if not plan.principal:
        consulta = consulta.filter(WaPlanTaller.serie == plan.serie)
    return [p for p in consulta if not any(taller.ya_salio(x) for x in p.pasos)]


def _llevar(origen, destino, evento):
    """Iguala la copia de otra clase. Si estaba programada sigue programada, menos los mensajes que acá están sin
    programar todavía o les falta algo."""
    prendida = any(p.estado == WaPasoTaller.PROGRAMADO for p in destino.pasos)
    aca = {p.uid: p.estado for p in origen.pasos}
    en_marcha = any(e != WaPasoTaller.BORRADOR for e in aca.values())
    _iguala(origen, destino)
    if not prendida:
        return
    ahora = datetime.utcnow()
    for p in destino.pasos:
        cuando = taller.momento(p, evento)
        nuevo = en_marcha and aca.get(p.uid) == WaPasoTaller.BORRADOR
        if not p.apagado and not nuevo and cuando is not None and cuando > ahora and not falta_en(p, {}):
            p.estado = WaPasoTaller.PROGRAMADO


def repetir(plan, evento, si):
    """Prende o apaga «Todos los workshops». Al prenderlo, las clases que siguen pasan a tener este mismo flujo."""
    plan.repite = bool(si)
    base = _modelo(plan)
    if base is not None:
        base.repite = plan.repite
    if plan.repite:
        for otro in _que_siguen(plan, evento):
            otro.repite = True
    db.session.commit()
    propagar(plan, evento)


def propagar(plan, evento):
    """Lleva lo que se cambió al modelo de su serie y a las clases que siguen. Devuelve a cuántas."""
    if not plan.repite:
        return 0
    for p in plan.pasos:  # sin nombre no se puede saber cuál es cuál en la copia
        p.uid = p.uid or f'p{p.id}'
    base = _modelo(plan, crear_=True)
    _iguala(plan, base)
    base.repite, base.fuentes = True, plan.fuentes if not plan.principal else None  # de qué etiquetas sale su gente
    siguen = [p for p in _que_siguen(plan, evento) if p.repite]
    for otro in siguen:
        _llevar(plan, otro, db.session.get(WorkshopEvent, otro.event_id))
    db.session.commit()
    if not plan.principal:
        for e in WorkshopEvent.query.filter(WorkshopEvent.date > evento.date).all():
            traer_series(e)
    return len(siguen)


def traer_series(evento):
    """Le da a la clase su copia de cada flujo que se repite y todavía no tuvo (una quitada cuenta: no vuelve sola)."""
    if evento.inicio_at and evento.inicio_at < datetime.utcnow():
        return 0
    modelos = WaPlanTaller.query.filter(WaPlanTaller.event_id.is_(None), WaPlanTaller.principal.is_(False),
                                        WaPlanTaller.repite.is_(True)).all()
    if not modelos:
        return 0
    tiene = {s for (s,) in db.session.query(WaPlanTaller.serie).filter(WaPlanTaller.event_id == evento.id)}
    nuevos = [m for m in modelos if m.serie not in tiene]
    for m in nuevos:
        plan = WaPlanTaller(event_id=evento.id, principal=False, serie=m.serie, repite=True)
        db.session.add(plan)
        db.session.flush()
        _iguala(m, plan)
        flujo_fuentes.traer_etiquetas(m, plan, evento)
    if nuevos:
        db.session.commit()
    return len(nuevos)
