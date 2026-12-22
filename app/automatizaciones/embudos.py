"""Los embudos del Inbox (ADR-W204): Conversión (el de siempre) y los que se arman aparte (Lead magnet…).

  · Conversión tiene las fases de `fases.py` más las que se le agregan (ADR-W307: `fases` guarda la lista
    entera; vacío = las de siempre). Las de siempre no se sacan ni se mueven entre sí. Es el único embudo que
    alimenta el reporte del setter: una etapa agregada es una columna nueva ahí.
    Su Guía son las versiones sin `embudo_id` y sus leads, los `IgContacto` sin `embudo_id`.
  · Los demás traen sus fases ([{id, nombre, tramo}]); los ids no pueden repetir los de Conversión, así el
    reporte nunca cuenta una fase ajena. No lead e In-abrible valen en cualquier embudo.
  · Un lead entra a un embudo cuando arranca un flujo de ese embudo (`motor._iniciar`) o cuando el equipo lo
    mueve a una fase de otro embudo (`api_fases.mover_fase`).
"""
import re
import unicodedata

from app import db
from app.automatizaciones import fases
from app.automatizaciones.modelos import AutEmbudo, ahora

TRAMOS = ('auto', 'manual', 'agenda')
MAX_FASES = 12
MAX_FASES_CONVERSION = 14
_TRAMO_CONVERSION = {'apertura': 'auto', 'link': 'agenda', 'confirmacion': 'agenda'}


class EmbudoInvalido(ValueError):  # noqa: N818  (como GuiaInvalida)
    pass


def _slug(texto, largo):
    t = unicodedata.normalize('NFKD', str(texto or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')[:largo].strip('-')


def conversion():
    e = AutEmbudo.query.filter_by(slug=AutEmbudo.CONVERSION).first()
    if e is None:  # la migración lo crea; esto cubre una base nueva con create_all
        e = AutEmbudo(slug=AutEmbudo.CONVERSION, nombre='Conversión')
        db.session.add(e)
        db.session.flush()
    return e


def es_conversion(embudo):
    return embudo is None or embudo.slug == AutEmbudo.CONVERSION


def por_slug(slug):
    return conversion() if not slug or slug == AutEmbudo.CONVERSION else AutEmbudo.query.filter_by(slug=slug).first()


def todos():
    conversion()
    return AutEmbudo.query.order_by(AutEmbudo.orden, AutEmbudo.id).all()


def fases_de(embudo):
    """[{id, nombre, tramo}] del embudo, sin las salidas."""
    if es_conversion(embudo):
        guardadas = (embudo.fases if embudo is not None else None) or []
        if [f.get('id') for f in guardadas if f.get('id') in fases.EMBUDO] != list(fases.EMBUDO):
            guardadas = []  # mal guardadas: las de siempre
        return [_base(f['id']) if f['id'] in fases.EMBUDO else dict(f) for f in guardadas] or [_base(f) for f in fases.EMBUDO]
    return list(embudo.fases or [])


def _base(fid):
    return {'id': fid, 'nombre': fases.NOMBRES[fid], 'tramo': _TRAMO_CONVERSION.get(fid, 'manual'), 'base': True}


# Las macroetapas de Conversión mientras nadie las cambie (ADR-W299).
GRUPOS_CONVERSION = [
    {'id': 'apertura', 'nombre': 'Apertura', 'fases': ['apertura']},
    {'id': 'dolor', 'nombre': 'Dolor', 'fases': ['conexion', 'dolor', 'consecuencia']},
    {'id': 'preagenda', 'nombre': 'Preagenda', 'fases': ['compromiso', 'propuesta']},
    {'id': 'agenda', 'nombre': 'Agenda', 'fases': ['link', 'confirmacion']},
]
MAX_GRUPOS = 8


def grupos_de(embudo):
    """[{id, nombre, fases}] que cubren todas las fases, en orden. Una fase nueva que no está en ningún grupo
    cae en el grupo de la fase anterior (o en el primero)."""
    ids = [f['id'] for f in fases_de(embudo)]
    guardados = (embudo.grupos if embudo is not None else None) or (
        GRUPOS_CONVERSION if es_conversion(embudo) else [{'id': 'todo', 'nombre': embudo.nombre, 'fases': ids}])
    de = {f: g['id'] for g in guardados for f in g.get('fases') or [] if f in ids}
    salida = [{'id': g['id'], 'nombre': g['nombre'], 'fases': []} for g in guardados]
    por_id = {g['id']: g for g in salida}
    anterior = salida[0]['id']
    for f in ids:
        anterior = de.get(f, anterior)
        por_id[anterior]['fases'].append(f)
    return [g for g in salida if g['fases']]


def _validar_grupos(embudo, lista):
    """Los grupos tienen que cubrir las fases seguidas y en orden: cada uno es un tramo del embudo."""
    if not isinstance(lista, list) or not lista or len(lista) > MAX_GRUPOS:
        raise EmbudoInvalido(f'Las macroetapas tienen que ser entre 1 y {MAX_GRUPOS}')
    ids = [f['id'] for f in fases_de(embudo)]
    salida, en_orden, vistos = [], [], set()
    for g in lista:
        nombre = str((g or {}).get('nombre') or '').strip()[:40]
        if not nombre:
            raise EmbudoInvalido('Hay una macroetapa sin nombre')
        gid = _slug(g.get('id') or nombre, 20) or f'grupo-{len(salida) + 1}'
        if gid in vistos:
            gid = f'{gid[:16]}-{len(salida) + 1}'
        vistos.add(gid)
        fases_g = [f for f in (g.get('fases') or []) if f in ids]
        if not fases_g:
            raise EmbudoInvalido(f'La macroetapa «{nombre}» no tiene etapas')
        en_orden += fases_g
        salida.append({'id': gid, 'nombre': nombre, 'fases': fases_g})
    if en_orden != ids:
        raise EmbudoInvalido('Las macroetapas tienen que tomar todas las etapas, una vez y en orden')
    return salida


def ids_de(embudo):
    """Las fases que valen en el embudo, salidas incluidas."""
    return tuple(f['id'] for f in fases_de(embudo)) + fases.SALIDAS


def de_contacto(contacto):
    """El embudo del lead (Conversión si no tiene)."""
    if contacto.embudo_id:
        e = db.session.get(AutEmbudo, contacto.embudo_id)
        if e is not None:
            return e
    return conversion()


def id_guardado(embudo):
    """Lo que va en `embudo_id` de contactos y guías: None para Conversión."""
    return None if es_conversion(embudo) else embudo.id


def mover_a(contacto, embudo, fase=None):
    """Deja al lead en el embudo. Al cambiar de embudo, la fase vieja no sirve: queda la dada (o ninguna)."""
    nuevo = id_guardado(embudo)
    if contacto.embudo_id != nuevo:
        contacto.embudo_id = nuevo
        contacto.fase = fase
    elif fase:
        contacto.fase = fase


def al_arrancar(contacto, flujo):
    """El lead queda en el embudo del flujo que arrancó (Conversión si el flujo no tiene), en su fase."""
    if flujo is None:
        return
    if not flujo.embudo_id:
        if contacto.embudo_id:
            mover_a(contacto, conversion())
        return
    e = db.session.get(AutEmbudo, flujo.embudo_id)
    if e is not None:
        mover_a(contacto, e, flujo.fase or (fases_de(e) or [{}])[0].get('id'))


def _ajenas(excepto):
    """Los ids de fase que ya usan los otros embudos y las salidas: una etapa nueva de Conversión no repite
    ninguno, así el reporte nunca cuenta una fase ajena."""
    vistos = set(fases.EMBUDO) | set(fases.SALIDAS)
    for e in AutEmbudo.query.all():
        if excepto is None or e.id != excepto.id:
            vistos |= {f['id'] for f in fases_de(e)}
    return vistos


def _validar_fases(lista):
    if not isinstance(lista, list) or not lista:
        raise EmbudoInvalido('El embudo necesita al menos una fase')
    if len(lista) > MAX_FASES:
        raise EmbudoInvalido(f'Un embudo admite hasta {MAX_FASES} fases')
    salida, vistos, cambiados = [], set(fases.todas()), {}
    for f in lista:
        nombre = str((f or {}).get('nombre') or '').strip()[:40]
        if not nombre:
            raise EmbudoInvalido('Hay una fase sin nombre')
        pedido = str(f.get('id') or '').strip()[:20]
        fid = pedido or _slug(nombre, 20)
        if not re.match(r'^[a-z0-9-]{1,20}$', fid) or fid in vistos:
            fid = f'{_slug(nombre, 16) or "fase"}-{len(salida) + 1}'
        if fid in vistos:
            raise EmbudoInvalido(f'La fase «{nombre}» se repite')
        vistos.add(fid)
        if pedido and pedido != fid:
            cambiados[pedido] = fid
        salida.append({'id': fid, 'nombre': nombre, 'tramo': f.get('tramo') if f.get('tramo') in TRAMOS else 'manual'})
    return salida, cambiados


def _validar_fases_conversion(embudo, lista):
    """Las de siempre, todas y en su orden (no se renombran ni cambian de tramo); entre ellas, las agregadas.
    Sacar una agregada con leads adentro no se puede: quedarían en una fase que no existe.
    Devuelve (fases, {id pedido: id dado}): el editor manda las nuevas con un id propio (`c-…`) para ubicarlas en
    las macroetapas del mismo guardado; si choca con uno que ya existe, se le da otro."""
    if not isinstance(lista, list) or len(lista) > MAX_FASES_CONVERSION:
        raise EmbudoInvalido(f'Conversión admite hasta {MAX_FASES_CONVERSION} etapas')
    if [f.get('id') for f in lista if (f or {}).get('id') in fases.EMBUDO] != list(fases.EMBUDO):
        raise EmbudoInvalido('Las etapas de siempre van todas y en su orden: las nuevas se ponen entre ellas')
    antes = {f['id'] for f in fases_de(embudo) if not f.get('base')}
    vistos = _ajenas(embudo) - antes
    salida, cambiados = [], {}
    for f in lista:
        if (f or {}).get('id') in fases.EMBUDO:
            salida.append({k: v for k, v in _base(f['id']).items() if k != 'base'})
            continue
        nombre = str(f.get('nombre') or '').strip()[:40]
        if not nombre:
            raise EmbudoInvalido('Hay una etapa sin nombre')
        fid = str(f.get('id') or '').strip()[:20]
        if fid not in antes:  # nueva: el id pedido o, si no sirve, uno del nombre
            pedido = fid
            fid = fid if re.match(r'^c-[a-z0-9-]{1,18}$', fid) else (_slug(f'c-{nombre}', 20) or 'c-etapa')
            base, n = fid[:17], 1
            while fid in vistos:
                n += 1
                fid = f'{base}-{n}'
            if pedido:
                cambiados[pedido] = fid
        if fid in vistos:
            raise EmbudoInvalido(f'La etapa «{nombre}» se repite')
        vistos.add(fid)
        salida.append({'id': fid, 'nombre': nombre, 'tramo': f.get('tramo') if f.get('tramo') in ('manual', 'agenda') else 'manual'})
    sacadas = antes - {f['id'] for f in salida}
    if sacadas:
        from app.automatizaciones.modelos import IgContacto
        con_leads = IgContacto.query.filter(IgContacto.embudo_id.is_(None), IgContacto.fase.in_(sacadas)).count()
        if con_leads:
            raise EmbudoInvalido(f'Hay {con_leads} lead(s) en una etapa que sacaste: pasalos a otra antes')
    return salida, cambiados


def _variables(v):
    if not isinstance(v, dict):
        raise EmbudoInvalido('Las variables vinieron mal armadas')
    salida = {}
    for k, valor in list(v.items())[:20]:
        clave = _slug(k, 40).replace('-', '_')
        if clave and clave not in ('nombre', 'usuario'):
            salida[clave] = str(valor or '').strip()[:500]
    return salida


def crear(datos):
    nombre = str(datos.get('nombre') or '').strip()[:80]
    if not nombre:
        raise EmbudoInvalido('El embudo necesita un nombre')
    base = _slug(nombre, 34) or 'embudo'
    slug, n = base, 1
    while AutEmbudo.query.filter_by(slug=slug).first():
        n += 1
        slug = f'{base}-{n}'
    orden = (db.session.query(db.func.max(AutEmbudo.orden)).scalar() or 0) + 1
    e = AutEmbudo(slug=slug, nombre=nombre, descripcion=str(datos.get('descripcion') or '').strip()[:400] or None,
                  fases=_validar_fases(datos.get('fases') or [{'nombre': 'Entrega', 'tramo': 'auto'}])[0],
                  variables={}, orden=orden)
    db.session.add(e)
    db.session.flush()
    return e


def actualizar(embudo, datos, puede_activar):
    if 'nombre' in datos:
        nombre = str(datos.get('nombre') or '').strip()[:80]
        if not nombre:
            raise EmbudoInvalido('El embudo necesita un nombre')
        embudo.nombre = nombre
    if 'descripcion' in datos:
        embudo.descripcion = str(datos.get('descripcion') or '').strip()[:400] or None
    if ('fases' in datos or 'grupos' in datos) and not puede_activar:
        raise PermissionError('Las etapas y las macroetapas las cambia la dirección comercial')
    cambiados = {}
    if 'fases' in datos:
        if es_conversion(embudo):
            embudo.fases, cambiados = _validar_fases_conversion(embudo, datos['fases'])
            fases.olvidar()
        else:
            embudo.fases, cambiados = _validar_fases(datos['fases'])
    if 'variables' in datos:
        embudo.variables = _variables(datos['variables'])
    if 'grupos' in datos:
        grupos = [{**g, 'fases': [cambiados.get(f, f) for f in (g or {}).get('fases') or []]}
                  for g in datos['grupos'] or []] if isinstance(datos['grupos'], list) else datos['grupos']
        embudo.grupos = _validar_grupos(embudo, grupos)
    if 'seguimientos_activos' in datos:
        if not puede_activar:
            raise PermissionError('Prender o apagar los seguimientos automáticos lo hace la dirección comercial')
        prender = bool(datos['seguimientos_activos'])
        if prender and not embudo.seguimientos_activos:
            embudo.seguimientos_desde = ahora()  # el candado: solo las conversaciones que empiecen desde ahora
        embudo.seguimientos_activos = prender
    if 'agenda' in datos:
        if not es_conversion(embudo):
            raise EmbudoInvalido('Lo automático de Agenda es del embudo Conversión')
        if not puede_activar:
            raise PermissionError('Lo automático de Agenda lo cambia la dirección comercial')
        from app.automatizaciones import agenda_auto
        try:
            embudo.agenda = agenda_auto.validar(datos['agenda'], embudo.agenda)
        except agenda_auto.AgendaInvalida as error:
            raise EmbudoInvalido(str(error))
    if 'eventos' in datos:
        if not es_conversion(embudo):
            raise EmbudoInvalido('Los eventos especiales se configuran en el embudo Conversión')
        if not puede_activar:
            raise PermissionError('Los eventos especiales los cambia la dirección comercial')
        from app.automatizaciones import eventos
        try:
            embudo.agenda = eventos.validar(datos['eventos'], embudo.agenda)
        except eventos.EventoInvalido as error:
            raise EmbudoInvalido(str(error))


def resumen(embudo, leads=None):
    return {'id': embudo.slug, 'pk': None if es_conversion(embudo) else embudo.id, 'nombre': embudo.nombre, 'descripcion': embudo.descripcion,
            'conversion': es_conversion(embudo), 'fases': fases_de(embudo), 'grupos': grupos_de(embudo),
            'variables': embudo.variables or {},
            'seguimientos_activos': bool(embudo.seguimientos_activos),
            'seguimientos_desde': embudo.seguimientos_desde.isoformat() + 'Z' if embudo.seguimientos_desde else None,
            'leads': leads, 'agenda': _agenda(embudo), 'eventos': _eventos()}


def _eventos():
    """Los eventos especiales valen para todos los embudos (se guardan en Conversión, ADR-W630)."""
    from app.automatizaciones import eventos
    return eventos.resumen()


def _agenda(embudo):
    if not es_conversion(embudo):
        return None
    from app.automatizaciones import agenda_auto
    return agenda_auto.resumen(embudo)
