"""Las plantillas como las ve y las arma el editor del Workshop (ADR-W688): las de Meta y los borradores, en una forma.

{id, n, cat, idi, enc: no|texto|imagen|video|doc, et, arch, tx, ej, pie, bt: [{t, tipo: resp|link|tel, v}], st: ok|rev|no|bor, mot}

  · Un borrador vive en Work (`WaPlantillaBorrador`) y se borra al mandarlo. Si es el cambio de una que ya está en Meta, `de`
    dice cuál. A Meta van el nombre y el idioma una sola vez: después solo se cambia el contenido, y la categoría mientras
    no esté aprobada.
  · Un encabezado con archivo sale con el archivo cargado acá (`WaPlantillaConfig.encabezado`); si la plantilla se armó en
    Meta, con el ejemplo que tiene allá.
"""
import re
import time

from app import db
from app.models.whatsapp import WaArchivo, WaPlantillaBorrador, WaPlantillaConfig
from app.whatsapp.cliente import ClienteWhatsapp

ESTADOS = {'APPROVED': 'ok', 'PENDING': 'rev', 'IN_APPEAL': 'rev', 'PENDING_DELETION': 'no'}
CATEGORIAS = {'MARKETING': 'Marketing', 'UTILITY': 'Utilidad', 'AUTHENTICATION': 'Autenticación'}
A_META = {'Marketing': 'MARKETING', 'Utilidad': 'UTILITY'}
IDIOMAS = ('es', 'es_MX', 'es_AR', 'en_US')
FORMATOS = {'TEXT': 'texto', 'IMAGE': 'imagen', 'VIDEO': 'video', 'DOCUMENT': 'doc'}
DE_ARCHIVO = {'imagen': ('IMAGE', 'image', ('image/jpeg', 'image/png')), 'video': ('VIDEO', 'video', ('video/mp4',)),
              'doc': ('DOCUMENT', 'document', ('application/pdf',))}
BOTONES = {'QUICK_REPLY': 'resp', 'URL': 'link', 'PHONE_NUMBER': 'tel'}
MOTIVOS = {'INVALID_FORMAT': 'El formato no es válido', 'PROMOTIONAL': 'Es promocional: va como Marketing',
           'TAG_CONTENT_MISMATCH': 'El texto no corresponde a la categoría', 'ABUSIVE_CONTENT': 'Meta la vio como abusiva',
           'SCAM': 'Meta la vio como engañosa', 'INCORRECT_CATEGORY': 'La categoría no corresponde'}
MAX_BOTONES, MAX_LINKS, MAX_TELEFONOS, LARGO_BOTON = 10, 2, 1, 25
SEGUNDOS = 30  # Meta tarda en contestar la lista entera y la página la pide seguido

_cache = {'en': 0.0, 'lista': None, 'fallo': 0.0}


class PlantillaInvalida(ValueError):
    pass


def olvidar():
    _cache.update(en=0.0, lista=None)


def de_meta():
    if _cache['lista'] is None or time.time() - _cache['en'] > SEGUNDOS:
        _cache.update(lista=ClienteWhatsapp().plantillas(), en=time.time())
    return _cache['lista']


def variables(texto):
    return max([int(x) for x in re.findall(r'\{\{(\d+)\}\}', texto or '')] or [0])


def ficha(p):
    """Una plantilla de Meta con la forma del editor."""
    partes = {c.get('type'): c for c in p.get('components') or []}
    cuerpo, arriba = partes.get('BODY') or {}, partes.get('HEADER') or {}
    enc = FORMATOS.get(arriba.get('format'), 'no') if arriba else 'no'
    ejemplos = ((cuerpo.get('example') or {}).get('body_text') or [[]])[0]
    motivo = p.get('rejected_reason')
    return {
        'id': str(p.get('id') or f"{p['name']}:{p.get('language')}"), 'n': p['name'], 'idi': p.get('language') or 'es',
        'cat': CATEGORIAS.get(p.get('category'), p.get('category') or ''), 'enc': enc,
        'et': arriba.get('text') or '' if enc == 'texto' else '', 'arch': None,
        'tx': cuerpo.get('text') or '', 'ej': ejemplos if isinstance(ejemplos, list) else [],
        'pie': (partes.get('FOOTER') or {}).get('text') or '',
        'bt': [{'t': b.get('text') or '', 'tipo': BOTONES.get(b.get('type'), 'otro'), 'v': b.get('url') or b.get('phone_number') or ''}
               for b in (partes.get('BUTTONS') or {}).get('buttons') or []],
        'st': ESTADOS.get(p.get('status'), 'no'),
        'mot': '' if motivo in (None, '', 'NONE') else MOTIVOS.get(motivo, motivo.replace('_', ' ').capitalize()),
    }


def por_nombre():
    """{nombre: ficha}. Si está en varios idiomas, la aprobada."""
    salida = {}
    for p in de_meta():
        f = ficha(p)
        if f['n'] not in salida or (f['st'] == 'ok' and salida[f['n']]['st'] != 'ok'):
            salida[f['n']] = f
    return salida


def _archivos():
    """{plantilla: {id, nombre}} de los encabezados cargados acá."""
    return {c.plantilla: {'id': c.encabezado.get('archivo'), 'nombre': c.encabezado.get('nombre') or 'Archivo'}
            for c in WaPlantillaConfig.query.filter(WaPlantillaConfig.encabezado.isnot(None)) if c.encabezado}


def todas():
    """Las de Meta y los borradores. Lanza ErrorDeEnvio si Meta no contesta."""
    archivos = _archivos()
    propios = borradores()
    tapadas = {b.get('de') for b in propios}  # una rechazada con su corrección a medias se ve una sola vez
    return [{**f, 'arch': archivos.get(f['n']) if f['enc'] in DE_ARCHIVO else None} for f in map(ficha, de_meta())
            if f['st'] != 'no' or f['id'] not in tapadas] + propios


def borradores():
    return [{**b.datos, 'id': f'b{b.id}', 'st': 'bor', 'mot': ''} for b in WaPlantillaBorrador.query.order_by(WaPlantillaBorrador.id)]


# --- Guardar y mandar -------------------------------------------------------------------------------

def _limpia(d):
    """La ficha que mandó el editor, recortada. Un borrador puede estar a medias."""
    tx = str(d.get('tx') or '')[:1024]
    enc = d.get('enc') if d.get('enc') in ('texto', *DE_ARCHIVO) else 'no'
    arch = d.get('arch') if enc in DE_ARCHIVO and isinstance(d.get('arch'), dict) else None
    ej = [str(e or '')[:200] for e in d.get('ej') or []]
    n = variables(tx)
    return {
        'de': str(d['de'])[:60] if d.get('de') else None,  # el borrador de un cambio: a qué plantilla de Meta
        'n': re.sub(r'[^a-z0-9_]+', '_', str(d.get('n') or '').lower())[:120], 'cat': d.get('cat') if d.get('cat') in A_META else 'Marketing',
        'idi': str(d.get('idi') or 'es')[:10], 'enc': enc, 'et': str(d.get('et') or '')[:60] if enc == 'texto' else '',
        'arch': {'id': str(arch.get('id')), 'nombre': str(arch.get('nombre') or '')[:120]} if arch and arch.get('id') else None,
        'tx': tx, 'ej': [ej[i] if i < len(ej) else '' for i in range(n)], 'pie': str(d.get('pie') or '')[:60],
        'bt': [{'t': str(b.get('t') or '')[:LARGO_BOTON], 'tipo': b['tipo'], 'v': str(b.get('v') or '').strip()[:2000]}
               for b in d.get('bt') or [] if isinstance(b, dict) and b.get('tipo') in ('resp', 'link', 'tel')][:MAX_BOTONES],
    }


def _revisar(f):
    """Lo que Meta rechazaría de entrada. Lanza PlantillaInvalida con lo primero que falle."""
    tx, botones = f['tx'].strip(), f['bt']
    tipos = [b['tipo'] for b in botones]
    reglas = (
        (re.match(r'^[a-z0-9_]+$', f['n']), 'Falta el nombre, en minúsculas y sin espacios'),
        (tx, 'Falta el texto'),
        (not re.match(r'^\{\{\d+\}\}|.*\{\{\d+\}\}$', tx, re.S), 'El texto no puede empezar ni terminar con un dato'),
        (sorted({int(x) for x in re.findall(r'\{\{(\d+)\}\}', tx)}) == list(range(1, variables(tx) + 1)), 'Los datos van en orden: {{1}}, {{2}}…'),
        (all(e.strip() for e in f['ej']), 'Falta un ejemplo para cada dato'),
        (f['enc'] == 'no' or f['et'].strip() or f['arch'], 'Falta el encabezado'),
        ('{{' not in f['et'] and '{{' not in f['pie'], 'El encabezado y el pie van sin datos'),
        (all(b['t'].strip() for b in botones), 'Hay un botón sin texto'),
        (len({b['t'].strip() for b in botones}) == len(botones), 'Hay dos botones iguales'),
        (tipos.count('link') <= MAX_LINKS and tipos.count('tel') <= MAX_TELEFONOS, f'Van hasta {MAX_LINKS} links y {MAX_TELEFONOS} teléfono'),
        (all(re.match(r'^https?://[^\s{}]+$', b['v']) for b in botones if b['tipo'] == 'link'), 'Hay un botón con un link que no es válido'),
        (all(len(re.sub(r'\D', '', b['v'])) >= 8 for b in botones if b['tipo'] == 'tel'), 'Hay un teléfono que no es válido'),
    )
    falla = next((aviso for bien, aviso in reglas if not bien), None)
    if falla:
        raise PlantillaInvalida(falla)


def _componentes(f, cliente):
    partes = []
    if f['enc'] == 'texto':
        partes.append({'type': 'HEADER', 'format': 'TEXT', 'text': f['et'].strip()})
    elif f['enc'] in DE_ARCHIVO:
        formato, _, tipos = DE_ARCHIVO[f['enc']]
        a = db.session.get(WaArchivo, f['arch']['id'])
        if a is None or a.tipo not in tipos:
            raise PlantillaInvalida('Volvé a subir el archivo del encabezado')
        partes.append({'type': 'HEADER', 'format': formato,
                       'example': {'header_handle': [cliente.ejemplo_de_archivo(a.nombre or 'ejemplo', a.tipo, a.data)]}})
    partes.append({'type': 'BODY', 'text': f['tx'].strip(), **({'example': {'body_text': [f['ej']]}} if f['ej'] else {})})
    if f['pie'].strip():
        partes.append({'type': 'FOOTER', 'text': f['pie'].strip()})
    if f['bt']:
        orden = [b for b in f['bt'] if b['tipo'] == 'resp'] + [b for b in f['bt'] if b['tipo'] != 'resp']
        partes.append({'type': 'BUTTONS', 'buttons': [
            {'type': 'QUICK_REPLY', 'text': b['t'].strip()} if b['tipo'] == 'resp' else
            {'type': 'URL', 'text': b['t'].strip(), 'url': b['v']} if b['tipo'] == 'link' else
            {'type': 'PHONE_NUMBER', 'text': b['t'].strip(), 'phone_number': '+' + re.sub(r'\D', '', b['v'])} for b in orden]})
    return partes


def _borrador(id_):
    fila = db.session.get(WaPlantillaBorrador, int(id_[1:])) if re.match(r'^b\d+$', str(id_ or '')) else None
    return fila


def guardar_borrador(datos, usuario_id):
    f, fila = _limpia(datos), _borrador(datos.get('id'))
    if fila is None:
        fila = WaPlantillaBorrador(autor_id=usuario_id)
        db.session.add(fila)
    fila.nombre, fila.datos = f['n'] or None, f
    db.session.commit()
    return {**f, 'id': f'b{fila.id}', 'st': 'bor', 'mot': ''}


def borrar_borrador(id_):
    fila = _borrador(id_)
    if fila is None:
        return False
    db.session.delete(fila)
    db.session.commit()
    return True


def mandar(datos):
    """La manda a revisión de Meta, nueva o cambiada. Lanza PlantillaInvalida o ErrorDeEnvio."""
    f, cliente = _limpia(datos), ClienteWhatsapp()
    _revisar(f)
    buscada = f.pop('de') or str(datos.get('id'))
    actual = next((x for x in map(ficha, de_meta()) if x['id'] == buscada), None)
    if actual is None:
        if f['idi'] not in IDIOMAS:
            raise PlantillaInvalida('Elegí el idioma')
        if any(x['name'] == f['n'] for x in de_meta()):
            raise PlantillaInvalida('Ya hay una plantilla con ese nombre')
        r = cliente.crear_plantilla(f['n'], f['idi'], A_META[f['cat']], _componentes(f, cliente))
        f['id'], f['st'] = str(r.get('id') or ''), ESTADOS.get(r.get('status'), 'rev')
    else:
        if any(b['tipo'] == 'otro' for b in actual['bt']):
            raise PlantillaInvalida('Esta plantilla tiene un botón que acá no se puede armar: cambiala en Meta')
        if f['enc'] in DE_ARCHIVO and not f['arch']:
            raise PlantillaInvalida('Subí de nuevo el archivo del encabezado')
        cambia = A_META.get(f['cat']) if actual['st'] != 'ok' and f['cat'] != actual['cat'] else None
        cliente.editar_plantilla(actual['id'], _componentes(f, cliente), cambia)
        f.update(id=actual['id'], n=actual['n'], idi=actual['idi'], cat=f['cat'] if cambia else actual['cat'], st='rev')
    _guardar_encabezado(f)
    fila = _borrador(datos.get('id'))
    if fila is not None:
        db.session.delete(fila)
    db.session.commit()
    olvidar()
    return {**f, 'mot': ''}


def _guardar_encabezado(f):
    c = WaPlantillaConfig.query.filter_by(plantilla=f['n']).first()
    nuevo = {'tipo': f['enc'], 'archivo': f['arch']['id'], 'nombre': f['arch']['nombre']} if f['arch'] else None
    if c is None and nuevo:
        c = WaPlantillaConfig(plantilla=f['n'])
        db.session.add(c)
    if c is not None:
        c.encabezado = nuevo


# --- Al enviar --------------------------------------------------------------------------------------

def encabezado_de(nombre):
    """Lo que va arriba de la plantilla si lleva un archivo, para `ClienteWhatsapp.plantilla`. None si no lleva."""
    from app.automatizaciones.transporte import ErrorDeEnvio
    from app.whatsapp.archivos import url_publica
    c = WaPlantillaConfig.query.filter_by(plantilla=nombre).first()
    if c is not None and c.encabezado:
        tipo = DE_ARCHIVO[c.encabezado['tipo']][1]
        return {'type': tipo, 'link': url_publica(c.encabezado['archivo']),
                'filename': c.encabezado.get('nombre') if tipo == 'document' else None}
    if time.time() - _cache['fallo'] < SEGUNDOS:  # Meta no contestó recién: que no frene cada envío
        return None
    try:
        p = next((x for x in de_meta() if x['name'] == nombre), None)
    except ErrorDeEnvio:
        _cache['fallo'] = time.time()
        return None
    arriba = next((x for x in (p or {}).get('components') or [] if x.get('type') == 'HEADER'), None)
    enc = FORMATOS.get((arriba or {}).get('format'))
    link = (((arriba or {}).get('example') or {}).get('header_handle') or [None])[0]
    return {'type': DE_ARCHIVO[enc][1], 'link': link} if enc in DE_ARCHIVO and str(link or '').startswith('http') else None
