"""Lo que contesta al toque cada botón de un paso del flujo (ADR-W688).

  · Vive donde siempre, en `WaRespuestaBoton`, con la clave `paso:<id>`: la usan también los pasos de mensaje (ADR-W272).
    Un paso con plantilla puede tener la suya; si no la tiene, vale la de la plantilla (`her`), que es la de todos los
    envíos. Una regla propia vacía dice que ese toque queda para el setter aunque la plantilla conteste.
  · En el editor una respuesta es {tx, esp, pon, sac, lk: {t, url, des}, bt: [{t, va}], asi, her}.
  · Se guarda a medida que se escribe: lo incompleto se guarda igual y no sale (`respuestas.mensajes_de`).
"""
from app import db
from app.models.whatsapp import WaRespuestaBoton
from app.whatsapp.respuestas import (LARGO_BOTON, LARGO_TEXTO, LINK_BOTON, MAX_BOTONES, MAX_DEMORA, _lista_de_etiquetas, etiquetas_de,
                                     vacia)
from app.whatsapp.taller import clave_de

CAMPOS = ('texto', 'botones', 'asignar_a', 'etiqueta', 'etiquetas', 'quitar', 'demora_segundos')
MAX_TITULO = 25  # un botón de plantilla; `wa_respuestas_boton.boton`


def copiar(viejo, nuevo):
    """Las reglas de un paso, a su copia en otro taller."""
    for r in WaRespuestaBoton.query.filter_by(plantilla=clave_de(viejo)).all():
        db.session.add(WaRespuestaBoton(plantilla=clave_de(nuevo), boton=r.boton, **{c: getattr(r, c) for c in CAMPOS}))


def borrar(pasos):
    """Las reglas de unos pasos que se van (sin commit)."""
    claves = [clave_de(p) for p in pasos if p.id]
    if claves:
        WaRespuestaBoton.query.filter(WaRespuestaBoton.plantilla.in_(claves)).delete(synchronize_session=False)


def leer(claves):
    """{clave: {botón: regla}} de esas plantillas y pasos, en una consulta."""
    salida = {}
    if claves:
        for r in WaRespuestaBoton.query.filter(WaRespuestaBoton.plantilla.in_(list(claves))):
            salida.setdefault(r.plantilla, {})[r.boton] = r
    return salida


def a_doc(regla, heredada=False):
    """La regla como la muestra el editor, o None si ese botón queda para el setter."""
    if regla is None or vacia(regla):
        return None
    link = next((b for b in regla.botones or [] if b.get('url') is not None), None)
    return {
        'tx': regla.texto or '', 'esp': regla.demora_segundos or 0, 'pon': ', '.join(etiquetas_de(regla)),
        'sac': ', '.join(regla.quitar or []), 'asi': regla.asignar_a, 'her': heredada,
        'lk': {'t': link.get('titulo') or '', 'url': link.get('url') or '', 'des': link.get('despues')} if link else None,
        'bt': [{'t': b.get('titulo') or '', 'va': b.get('va_a')} for b in regla.botones or [] if b.get('url') is None],
    }


def _entero(valor, tope):
    try:
        return max(0, min(tope, int(valor or 0)))
    except (TypeError, ValueError):
        return 0


def _despues(d):
    """El mensaje de «al abrir el link», como lo guarda `respuestas._validar_despues`, sin rechazar lo incompleto."""
    if not isinstance(d, dict) or not str(d.get('texto') or '').strip():
        return None
    salida = {'texto': str(d['texto'])[:LARGO_TEXTO], 'demora_segundos': _entero(d.get('demora_segundos'), MAX_DEMORA)}
    if str(d.get('url') or '').strip() and str(d.get('titulo') or '').strip():
        salida.update(titulo=str(d['titulo']).strip()[:LARGO_BOTON], url=str(d['url']).strip())
    botones = [{'titulo': str(b.get('titulo')).strip()[:LARGO_BOTON], 'va_a': b.get('va_a') or None}
               for b in d.get('botones') or [] if isinstance(b, dict) and str(b.get('titulo') or '').strip()][:MAX_BOTONES]
    return {**salida, **({'botones': botones} if botones else {})}


def _campos(re, asignables):
    """Los campos de la regla desde lo que mandó el editor."""
    botones, lk = [], re.get('lk')
    if isinstance(lk, dict):
        despues = _despues(lk.get('des'))
        botones.append({'titulo': str(lk.get('t') or '')[:LARGO_BOTON], 'url': str(lk.get('url') or '').strip()[:500],
                        **({'despues': despues} if despues else {})})
    botones += [{'titulo': str(b.get('t') or '')[:LARGO_BOTON], 'va_a': (str(b['va'])[:MAX_TITULO] if b.get('va') else None)}
                for b in re.get('bt') or [] if isinstance(b, dict)][:MAX_BOTONES]
    etiquetas, quitar = _lista_de_etiquetas(re.get('pon')), _lista_de_etiquetas(re.get('sac'))
    asi = re.get('asi') if re.get('asi') in asignables else None
    return {'texto': str(re.get('tx') or '')[:LARGO_TEXTO] or None, 'botones': botones or None, 'asignar_a': asi,
            'etiqueta': etiquetas[0] if etiquetas else None, 'etiquetas': etiquetas or None, 'quitar': quitar or None,
            'demora_segundos': _entero(re.get('esp'), MAX_DEMORA)}


def guardar(paso, botones, de_la_plantilla, asignables):
    """Deja las reglas `paso:<id>` como están en el editor. `botones`: los de respuesta, [{t, re}]; `de_la_plantilla`:
    {botón: regla}, para saber si «ninguna respuesta» hay que anotarla (la plantilla contesta) o no hace falta."""
    clave = clave_de(paso)
    propias = {r.boton: r for r in WaRespuestaBoton.query.filter_by(plantilla=clave).all()}
    link = propias.pop(LINK_BOTON, None)  # la lleva `taller._sincronizar_link`
    for b in botones:
        titulo, re = str(b.get('t') or '').strip()[:MAX_TITULO], b.get('re')
        if not titulo:
            continue
        regla, heredable = propias.pop(titulo, None), not vacia(de_la_plantilla.get(titulo))
        if isinstance(re, dict) and not re.get('her'):
            campos = _campos(re, asignables)
        elif re is None and heredable:
            campos = {c: None for c in CAMPOS} | {'demora_segundos': 0}
        else:
            if regla:
                db.session.delete(regla)
            continue
        if regla is None:
            regla = WaRespuestaBoton(plantilla=clave, boton=titulo)
            db.session.add(regla)
        for c, v in campos.items():
            setattr(regla, c, v)
    for vieja in propias.values():
        db.session.delete(vieja)
    return link


def guardar_link(paso, boton):
    """El link de un paso de mensaje: su «al abrir el link» vive en la regla `__link__` del paso."""
    from app.whatsapp.taller import _sincronizar_link
    _sincronizar_link(paso)
    db.session.flush()
    regla = WaRespuestaBoton.query.filter_by(plantilla=clave_de(paso), boton=LINK_BOTON).first()
    if regla is not None:
        despues, actual = _despues((boton or {}).get('des')), dict((regla.botones or [{}])[0])
        actual.pop('despues', None)
        regla.botones = [{**actual, **({'despues': despues} if despues else {})}]
