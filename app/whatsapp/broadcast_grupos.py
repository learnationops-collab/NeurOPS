"""Los grupos que deja un broadcast (ADR-W539): los que tocaron cada botón, a los que les llegó y no tocaron nada y a los
que WhatsApp no les entrega. A los de un botón se les puede mandar un mensaje común mientras su ventana de 24 h siga
abierta (sin plantilla, ADR-W266): «Mandar la grabación» a los que eligieron verla.
"""
import uuid
from datetime import timedelta

from app import db
from app.automatizaciones.modelos import IgContacto, IgMensaje
from app.models.whatsapp import WaEnvio, WaRespuestaBoton
from app.whatsapp import taller
from app.whatsapp.audiencia import NO_ENTREGA
from app.whatsapp.respuestas import LINK_BOTON

VENTANA = timedelta(hours=24)
MOTIVOS = {'131049': 'exceso de marketing', '131026': 'sin WhatsApp', '130472': 'experimento de Meta'}


class GrupoInvalido(ValueError):
    pass


def _botones(b):
    nombres = [p['nombre'] for p in b.plantillas or []]
    filas = WaRespuestaBoton.query.filter(WaRespuestaBoton.plantilla.in_(nombres), WaRespuestaBoton.boton != LINK_BOTON)
    return list(dict.fromkeys(r.boton for r in filas)) if nombres else []


def _toques(b, ids, botones):
    """{contacto_id: (botón, cuándo)}: el último botón que tocó cada uno desde que salió el broadcast."""
    if not ids or not botones or not b.mandado_en:
        return {}
    por_texto = {x.lower(): x for x in botones}
    salida = {}
    for cid, texto, en in (db.session.query(IgMensaje.contacto_id, IgMensaje.texto, IgMensaje.enviado_en)
                           .filter(IgMensaje.contacto_id.in_(ids), IgMensaje.direccion == IgMensaje.ENTRANTE,
                                   IgMensaje.enviado_en >= b.mandado_en,
                                   db.func.lower(IgMensaje.texto).in_(list(por_texto)))
                           .order_by(IgMensaje.enviado_en)):
        salida[cid] = (por_texto[(texto or '').lower()], en)
    return salida


def grupos(b, ahora):
    filas = WaEnvio.query.filter_by(lote=b.lote).all()
    ids = [f.contacto_id for f in filas if f.contacto_id]
    botones = _botones(b)
    toques = _toques(b, ids, botones)
    contactos = {c.id: c for c in IgContacto.query.filter(IgContacto.id.in_(ids))} if ids else {}
    salida = []
    for boton in botones:
        quienes = [cid for cid, (x, _) in toques.items() if x == boton]
        abiertas = [contactos[c].ultimo_entrante_en + VENTANA for c in quienes
                    if c in contactos and contactos[c].ultimo_entrante_en and contactos[c].ultimo_entrante_en + VENTANA > ahora]
        salida.append({'clave': boton, 'tipo': 'boton', 'n': len(quienes), 'en_ventana': len(abiertas),
                       'cierra': taller._iso(max(abiertas)) if abiertas else None})
    llegaron = [f for f in filas if f.estado in (WaEnvio.ENTREGADO, WaEnvio.LEIDO, WaEnvio.RESPONDIO)]
    salida.append({'clave': 'nada', 'tipo': 'nada', 'n': sum(1 for f in llegaron if f.contacto_id not in toques)})
    motivos = {}
    for f in filas:
        codigo = (f.error or '').split(':')[0]
        if f.estado == WaEnvio.FALLO and codigo in NO_ENTREGA:
            motivos[MOTIVOS[codigo]] = motivos.get(MOTIVOS[codigo], 0) + 1
    salida.append({'clave': 'no_entrega', 'tipo': 'no_entrega', 'n': sum(motivos.values()), 'motivos': motivos})
    return salida


def mandar(b, boton, mensaje, usuario_id, ahora):
    """Un mensaje común a los que tocaron `boton` y siguen con la ventana abierta. Devuelve cuántos quedaron en cola."""
    if boton not in _botones(b):
        raise GrupoInvalido('Ese botón no es de este broadcast')
    m = taller._validar_mensaje(mensaje)
    if not m.get('texto'):
        raise GrupoInvalido('Escribí el mensaje')
    filas = [f for f in WaEnvio.query.filter_by(lote=b.lote) if f.contacto_id]
    toques = _toques(b, [f.contacto_id for f in filas], [boton])
    lote = str(uuid.uuid4())
    n = 0
    for f in filas:
        c = db.session.get(IgContacto, f.contacto_id) if f.contacto_id in toques else None
        if c is None or not c.ultimo_entrante_en or c.ultimo_entrante_en + VENTANA <= ahora:
            continue
        db.session.add(WaEnvio(lote=lote, plantilla=WaEnvio.MENSAJE, idioma='es', con_nombre=False, telefono=f.telefono,
                               nombre=f.nombre, contacto_id=c.id, enviado_por_id=usuario_id, creado_en=ahora,
                               mensaje=m, vence_en=c.ultimo_entrante_en + VENTANA))
        n += 1
    if not n:
        raise GrupoInvalido('A nadie de ese grupo le queda la ventana de 24 h abierta')
    db.session.commit()
    return n
