"""Enviado / visto (bug #28, ADR-W535): hasta cuándo el lead vio lo que le mandamos.

Instagram manda `read` en `messaging` (el lead leyó todo hasta ese momento); WhatsApp manda el estado `read` de
cada mensaje. Las dos cosas mueven `IgContacto.lead_vio_en` hacia adelante, nunca hacia atrás. El motor descarta
las lecturas (`nucleo/eventos.py`): se leen acá, del mismo payload.
"""
from app.automatizaciones.modelos import IgContacto
from app.automatizaciones.nucleo.eventos import _momento


def marcar(contacto, momento):
    if contacto is not None and momento and (contacto.lead_vio_en is None or momento > contacto.lead_vio_en):
        contacto.lead_vio_en = momento
        return True
    return False


def de_instagram(payload):
    """Aplica las lecturas de un payload del webhook de Instagram. Devuelve cuántas movió."""
    lecturas = {}
    for entry in (payload or {}).get('entry') or []:
        cuenta = str(entry.get('id') or '')
        for m in (entry.get('messaging') or []) + (entry.get('standby') or []):
            emisor = str((m.get('sender') or {}).get('id') or '')
            if 'read' in m and emisor and emisor != cuenta:
                momento = _momento(m.get('timestamp'))
                lecturas[emisor] = max(momento, lecturas.get(emisor, momento))
    if not lecturas:
        return 0
    contactos = IgContacto.query.filter(IgContacto.igsid.in_(list(lecturas))).all()
    return sum(marcar(c, lecturas[c.igsid]) for c in contactos)
