"""Campañas de marketing: varias palabras clave → un flujo, con vigencia (17/10/2026).

Reemplaza al trigger por palabra de ManyChat: la campaña junta sus palabras clave y las manda a un
flujo; varias campañas pueden compartir flujo. Una palabra se puede REUSAR con otro significado en
otra campaña, pero nunca en dos campañas con vigencias que se pisan: si no, un DM no sabría a qué
flujo ir. La vigencia es de la campaña entera, [desde, hasta).

Vive en paralelo a Marketing: no crea `Ad` ni toca el mapeo de Meta ni el webhook de ManyChat. Usa la
misma normalización que Marketing (`clave_de_palabra`) para poder cruzarse con ella el día del cambio.

Una palabra vigente siempre tiene un flujo que corre (27/10/2026): la campaña vigente o futura con
palabras no se guarda apuntando a un flujo en borrador, pausado o a ninguno, y un flujo no se pausa
mientras lo use una (`que_lo_usan`). El 27/10 QUIERO APLICAR quedó sin flujo una noche y 14 leads no
recibieron nada.

Campaña de historias (02/12/2026, ADR-W323): `solo_historias` atiende solo respuestas a historias. Su
palabra puede estar a la vez en una campaña de DM: la respuesta a una historia va a la de historias.

Campaña por defecto (12/11/2026, ADR-W135): una sola a la vez atiende el primer mensaje de un contacto
nuevo que no es ninguna palabra clave (la escribió mal, o «hola, info»). Entra sin clave, con su reparto.
"""
from app import db
from app.automatizaciones.modelos import (AutCampana, AutCampanaMeta, AutCampanaPalabra, AutCampanaSetter, AutEjecucion,
                                          AutFlujo, IgMensaje, ahora)
from app.automatizaciones.reparto import setters_activos
from app.models.marketing import clave_de_palabra

LARGO_PALABRA = 100
MAX_PESO = 100


class ErrorDeCampana(ValueError):
    pass


def vigente(campana, momento):
    return campana.desde <= momento and (campana.hasta is None or momento < campana.hasta)


def corre(flujo):
    """¿El flujo atiende mensajes? Activo y con una versión publicada (lo mismo que pide el motor)."""
    return flujo is not None and flujo.estado == AutFlujo.ACTIVO and flujo.version_publicada_id is not None


def _sin_terminar(hasta, momento):
    return hasta is None or hasta > momento


def que_lo_usan(flujo, momento=None):
    """Las campañas vigentes o futuras con palabras que llevan a ese flujo."""
    momento = momento or ahora()
    return [c for c in AutCampana.query.filter(AutCampana.flujo_id == flujo.id).order_by(AutCampana.id).all()
            if (c.palabras or c.por_defecto) and _sin_terminar(c.hasta, momento)]


def _exigir_flujo_que_corre(flujo_id, palabras, hasta, por_defecto=False):
    if not (palabras or por_defecto) or not _sin_terminar(hasta, ahora()):
        return
    flujo = db.session.get(AutFlujo, flujo_id) if flujo_id is not None else None
    if flujo is None:
        raise ErrorDeCampana('Una campaña vigente con palabras clave necesita un flujo: si no, quien escriba '
                             'la palabra no recibe nada')
    if not corre(flujo):
        estado = 'en borrador' if flujo.version_publicada_id is None else flujo.estado
        raise ErrorDeCampana(f'El flujo «{flujo.nombre}» no está corriendo ({estado}): publicalo y activalo '
                             'antes de mandarle palabras clave')


def _se_pisan(a_desde, a_hasta, b_desde, b_hasta):
    return (b_hasta is None or a_desde < b_hasta) and (a_hasta is None or b_desde < a_hasta)


def campana_de(texto, momento, historia=False):
    """(campaña, clave) de un mensaje que es exactamente una palabra clave vigente, o (None, clave).
    Una respuesta a una historia prefiere la campaña de historias; un DM nunca entra por una."""
    clave = clave_de_palabra(texto)
    if not clave:
        return None, None
    candidatas = (AutCampana.query.join(AutCampanaPalabra)
                  .filter(AutCampanaPalabra.clave == clave, AutCampana.desde <= momento,
                          db.or_(AutCampana.hasta.is_(None), AutCampana.hasta > momento))
                  .order_by(AutCampana.id).all())
    if historia:
        candidatas = sorted(candidatas, key=lambda c: not c.solo_historias)
    else:
        candidatas = [c for c in candidatas if not c.solo_historias]
    return (candidatas[0] if candidatas else None), clave


def ya_entro(contacto_id, campana_id):
    """¿El contacto ya entró alguna vez por esa campaña? Responder otra historia con su palabra no repite el flujo."""
    return AutEjecucion.query.filter_by(contacto_id=contacto_id, campana_id=campana_id).first() is not None


def por_defecto(momento):
    """La campaña que atiende el primer mensaje de un contacto nuevo que no es ninguna palabra clave."""
    return (AutCampana.query.filter(AutCampana.por_defecto.is_(True), AutCampana.desde <= momento,
                                    db.or_(AutCampana.hasta.is_(None), AutCampana.hasta > momento))
            .order_by(AutCampana.id).first())


def por_defecto_para(contacto, evento):
    """La campaña por defecto si este es el primer mensaje (con texto) de alguien que nunca habló con
    la cuenta ni pasó por un flujo; si ya hay historia, la conversación es de una persona del equipo."""
    campana = por_defecto(evento.momento) if parece_palabra(evento.texto) else None
    if (campana is None or not corre(campana.flujo)
            or (campana.flujo.activo_desde and evento.momento < campana.flujo.activo_desde)):
        return None
    if AutEjecucion.query.filter_by(contacto_id=contacto.id).first() is not None:
        return None
    return campana if IgMensaje.query.filter_by(contacto_id=contacto.id).count() == 1 else None


def parece_palabra(texto):
    """Si el primer mensaje tiene forma de palabra clave (mal escrita o que no está en ninguna campaña): de 3 a
    30 letras, hasta 3 palabras y sin links. Una presentación («Hola Mario, soy closer…») o un link es para una
    persona, no para el bot (ADR-W342)."""
    clave = clave_de_palabra(texto)
    if not clave or 'HTTP' in clave or '.' in (texto or '') or len(clave.split()) > 3:
        return False
    return 3 <= len(clave.replace(' ', '')) <= 30


def _otra_por_defecto(desde, hasta, excluir_id):
    otras = AutCampana.query.filter(AutCampana.por_defecto.is_(True), AutCampana.id != (excluir_id or 0)).all()
    return next((o for o in otras if _se_pisan(desde, hasta, o.desde, o.hasta)), None)


def _palabras(valores):
    """{clave: texto} sin repetidas; error si alguna no deja nada al normalizarla."""
    if not isinstance(valores, list):
        raise ErrorDeCampana('Las palabras clave tienen que ser una lista')
    salida = {}
    for valor in valores:
        texto = valor.strip()[:LARGO_PALABRA] if isinstance(valor, str) else ''
        clave = clave_de_palabra(texto)
        if not clave:
            raise ErrorDeCampana(f'«{valor}» no es una palabra clave válida')
        salida.setdefault(clave, texto)
    return salida


def _participante(fila, user_id, pesos):
    """La fila del setter en la campaña, con el peso que mandó la API (o el que ya tenía, o 1)."""
    fila = fila or AutCampanaSetter(user_id=user_id, peso=1)
    if pesos and str(user_id) in pesos:
        fila.peso = pesos[str(user_id)]
    return fila


def conflictos(claves, desde, hasta, excluir_id=None, solo_historias=False):
    """[(clave, campaña)] de las palabras que ya están en otra campaña del mismo canal con vigencia que se pisa."""
    if not claves:
        return []
    filas = (db.session.query(AutCampanaPalabra.clave, AutCampana)
             .join(AutCampana, AutCampana.id == AutCampanaPalabra.campana_id)
             .filter(AutCampanaPalabra.clave.in_(list(claves))))
    if excluir_id:
        filas = filas.filter(AutCampana.id != excluir_id)
    return [(clave, otra) for clave, otra in filas.all()
            if bool(otra.solo_historias) == solo_historias and _se_pisan(desde, hasta, otra.desde, otra.hasta)]


CONJUNTOS = ('palabras', 'campanas_meta')


def _foto(campana):
    """Lo que se compara entre antes y después de guardar, en JSON."""
    fecha = lambda f: f.isoformat() + 'Z' if f else None
    return {
        'nombre': campana.nombre, 'embudo': campana.embudo, 'tipo': campana.tipo,
        'desde': fecha(campana.desde), 'hasta': fecha(campana.hasta), 'flujo_id': campana.flujo_id,
        'reparto': campana.reparto, 'solo_conectados': bool(campana.solo_conectados),
        'por_defecto': bool(campana.por_defecto), 'solo_historias': bool(campana.solo_historias),
        'palabras': [p.texto for p in campana.palabras],
        'campanas_meta': [m.meta_campana_id for m in campana.campanas_meta],
        'pesos': {str(s.user_id): s.peso or 1 for s in campana.setters},
    }


def registrar_cambio(campana, antes, por=None, motivo=None):
    """Suma al log lo que cambió entre `antes` y ahora. Sin diferencias no anota nada."""
    despues = _foto(campana)
    cambios = {}
    for campo, valor in despues.items():
        previo = antes.get(campo)
        if campo in CONJUNTOS:
            agregadas = [v for v in valor if v not in (previo or [])]
            quitadas = [v for v in (previo or []) if v not in valor]
            if agregadas or quitadas:
                cambios[campo] = {'agregadas': agregadas, 'quitadas': quitadas}
        elif previo != valor:
            cambios[campo] = {'antes': previo, 'despues': valor}
    if not cambios:
        return
    entrada = {'en': ahora().isoformat() + 'Z', 'por': por, 'accion': 'editada' if campana.id else 'creada',
               'cambios': cambios}
    if motivo:
        entrada['motivo'] = motivo
    campana.cambios = list(campana.cambios or []) + [entrada]


def guardar(campana, datos, por=None, motivo=None):
    """Crea o edita la campaña con lo que manda la API. Valida todo antes de tocar la fila; no hace commit.
    `por` (quién) y `motivo` van al log de cambios."""
    antes = _foto(campana) if campana.id else {}
    nombre = (datos.get('nombre', campana.nombre) or '').strip()[:150]
    if not nombre:
        raise ErrorDeCampana('La campaña necesita un nombre')
    embudo = datos.get('embudo', campana.embudo or 'setting')
    if embudo not in AutCampana.EMBUDOS:
        raise ErrorDeCampana('El embudo tiene que ser setting, workshop, vsl u otro')
    tipo = datos.get('tipo', campana.tipo or 'pago')
    if tipo not in AutCampana.TIPOS:
        raise ErrorDeCampana('El tipo tiene que ser pago u organico')
    desde, hasta = datos.get('desde', campana.desde), datos.get('hasta', campana.hasta)
    if desde is None:
        raise ErrorDeCampana('La campaña necesita una fecha de inicio')
    if hasta is not None and hasta <= desde:
        raise ErrorDeCampana('La campaña tiene que terminar después de empezar')
    flujo_id = datos.get('flujo_id', campana.flujo_id)
    if flujo_id is not None and (isinstance(flujo_id, bool) or not isinstance(flujo_id, int)
                                 or db.session.get(AutFlujo, flujo_id) is None):
        raise ErrorDeCampana('Ese flujo no existe')
    elegido = db.session.get(AutFlujo, flujo_id) if flujo_id is not None else None
    if elegido is not None and elegido.inactividad_de_id is not None:
        raise ErrorDeCampana(f'«{elegido.nombre}» son los mensajes de inactividad de otro flujo: elegí ese flujo')

    palabras = _palabras(datos['palabras']) if 'palabras' in datos \
        else {p.clave: p.texto for p in campana.palabras}
    historias = bool(datos.get('solo_historias', campana.solo_historias or False))
    choques = conflictos(palabras, desde, hasta, excluir_id=campana.id, solo_historias=historias)
    if choques:
        detalle = ', '.join(sorted(f'{clave} ({otra.nombre})' for clave, otra in choques))
        raise ErrorDeCampana(f'Estas palabras ya están en otra campaña vigente en esas fechas: {detalle}')
    defecto = bool(datos.get('por_defecto', campana.por_defecto or False))
    if defecto and historias:
        raise ErrorDeCampana('La campaña por defecto atiende mensajes sin palabra: no puede ser solo de historias')
    otra = _otra_por_defecto(desde, hasta, campana.id) if defecto else None
    if otra:
        raise ErrorDeCampana(f'«{otra.nombre}» ya atiende los mensajes sin palabra clave en esas fechas')
    _exigir_flujo_que_corre(flujo_id, palabras, hasta, defecto)

    meta = datos.get('campanas_meta')
    if meta is not None and (not isinstance(meta, list) or not all(isinstance(m, str) and m.strip() for m in meta)):
        raise ErrorDeCampana('Las campañas de Meta tienen que ser una lista de ids')
    reparto = datos.get('reparto', campana.reparto or 'distribuido')
    if reparto not in AutCampana.REPARTOS:
        raise ErrorDeCampana('El reparto tiene que ser distribuido o sin_reparto')
    setters = datos.get('setters')
    if setters is not None:
        validos = {u.id for u in setters_activos()}
        if not isinstance(setters, list) or not all(isinstance(s, int) and s in validos for s in setters):
            raise ErrorDeCampana('Los setters del reparto tienen que ser setters activos')
    pesos = datos.get('pesos')
    if pesos is not None and not (isinstance(pesos, dict) and all(
            isinstance(v, int) and not isinstance(v, bool) and 1 <= v <= MAX_PESO for v in pesos.values())):
        raise ErrorDeCampana(f'El peso de cada setter tiene que ser un número entero entre 1 y {MAX_PESO}')

    campana.nombre, campana.embudo, campana.tipo = nombre, embudo, tipo
    campana.desde, campana.hasta, campana.flujo_id = desde, hasta, flujo_id
    campana.reparto, campana.por_defecto, campana.solo_historias = reparto, defecto, historias
    campana.solo_conectados = bool(datos.get('solo_conectados', campana.solo_conectados or False))
    if setters is not None or pesos is not None:
        actuales = {s.user_id: s for s in campana.setters}
        campana.setters = [_participante(actuales.get(i), i, pesos)
                           for i in dict.fromkeys(setters if setters is not None else actuales)]
    if 'palabras' in datos:
        actuales = {p.clave: p for p in campana.palabras}
        campana.palabras = [actuales.get(clave) or AutCampanaPalabra(clave=clave, texto=texto)
                            for clave, texto in palabras.items()]
    if meta is not None:
        actuales = {m.meta_campana_id: m for m in campana.campanas_meta}
        ids = list(dict.fromkeys(m.strip()[:40] for m in meta))
        campana.campanas_meta = [actuales.get(i) or AutCampanaMeta(meta_campana_id=i) for i in ids]
    registrar_cambio(campana, antes, por=por, motivo=motivo)
    return campana


def resumen(campana, momento):
    return {
        'id': campana.id,
        'nombre': campana.nombre,
        'embudo': campana.embudo,
        'tipo': campana.tipo,
        'flujo_id': campana.flujo_id,
        'flujo': campana.flujo.nombre if campana.flujo else None,
        'desde': campana.desde.isoformat() + 'Z',
        'hasta': campana.hasta.isoformat() + 'Z' if campana.hasta else None,
        'vigente': vigente(campana, momento),
        'palabras': [p.texto for p in campana.palabras],
        'campanas_meta': [m.meta_campana_id for m in campana.campanas_meta],
        'reparto': campana.reparto,
        'solo_conectados': bool(campana.solo_conectados),
        'por_defecto': bool(campana.por_defecto),
        'solo_historias': bool(campana.solo_historias),
        'setters': [s.user_id for s in campana.setters],
        'pesos': {str(s.user_id): s.peso or 1 for s in campana.setters},
    }
