"""De link a agenda, por cohorte (17/12/2026, pedido de Pau).

Antes era agendas del período ÷ links del período: dos conteos sueltos. Un link de un día agenda otro, y una
agenda que no queda a nombre del setter no sumaba, así que la tasa daba de menos (Pau, 1 al 16/12: 26 / 47 = 55%,
cuando de esas 47 personas agendaron unas 37).

Ahora: de las conversaciones del setter que llegaron a Link por primera vez en el período (la misma marca que
cuenta el reporte, `IgFase`), cuántas agendaron. Agendó = pasó a Confirmación, el Inbox la dio por agendada
(`etapa == 'agendo'`) o hay una agenda de un cliente con su Instagram (`progreso.agendas`). Las del final del
período todavía pueden agendar: la tasa de los últimos días sube sola.
"""
from app import db
from app.automatizaciones import bandeja, progreso
from app.automatizaciones.modelos import IgContacto, IgFase
from app.models import User


def de_periodo(desde, hasta, setter_id=None):
    """{link, agendaron} entre `desde` y `hasta` (UTC naive). Sin `setter_id`, todos los setters."""
    en_rango = (db.session.query(IgFase.contacto_id)
                .filter(IgFase.fase == 'link', IgFase.en >= desde, IgFase.en <= hasta).distinct())
    # La primera vez en Link: una que volvió a Link en el período ya contó antes.
    primeras = dict(db.session.query(IgFase.contacto_id, db.func.min(IgFase.en))
                    .filter(IgFase.fase == 'link', IgFase.contacto_id.in_(en_rango)).group_by(IgFase.contacto_id).all())
    ids = [cid for cid, en in primeras.items() if desde <= en <= hasta]
    if not ids:
        return {'link': 0, 'agendaron': 0}
    asignados = bandeja.asignaciones(ids)
    if setter_id:
        ids = [cid for cid in ids if (asignados.get(cid) or {}).get('id') == setter_id]
    else:
        setters = {u for (u,) in db.session.query(User.id).filter(User.role == 'setter')}
        ids = [cid for cid in ids if (asignados.get(cid) or {}).get('id') in setters]
    if not ids:
        return {'link': 0, 'agendaron': 0}
    contactos = IgContacto.query.filter(IgContacto.id.in_(ids)).all()
    confirmadas = {cid for (cid,) in db.session.query(IgFase.contacto_id).filter(
        IgFase.contacto_id.in_(ids), IgFase.fase == 'confirmacion').distinct()}
    con_cita = progreso.agendas(contactos)
    agendaron = sum(1 for c in contactos
                    if c.id in confirmadas or c.id in con_cita or c.fase == 'confirmacion' or c.etapa == 'agendo')
    return {'link': len(contactos), 'agendaron': agendaron}
