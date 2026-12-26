"""¿Lo que enseñó la guía se usa en el trabajo? (ADR-W658). Cada medida cuenta, para una persona y un período, cuántas
veces lo hizo sobre cuántas pudo: (hechas, posibles). La guía elige la suya por clave (`guias.impacto`)."""
from collections import defaultdict
from datetime import datetime, timedelta

from app import db

VENTANA = timedelta(days=14)
SIN_CONTAR = ('cancelada', 'cancelado', 'reagendada', 'reagendado')


def _whatsapp_desde_work(user, desde, hasta):
    """De las llamadas del período (de todos los closers: triage las confirma todas), en cuántas esa persona le escribió
    al lead por WhatsApp desde Work entre que agendó y la hora de la llamada."""
    from sqlalchemy.orm import joinedload

    from app.automatizaciones.agenda_auto import _telefono
    from app.automatizaciones.modelos import IgContacto, IgMensaje
    from app.models.booking import Appointment
    from app.whatsapp.cliente import igsid_wa, normalizar, variantes

    agendas = [a for a in Appointment.query.options(joinedload(Appointment.client))
               .filter(Appointment.start_time >= desde, Appointment.start_time < hasta)
               if (a.result or '').strip().lower() not in SIN_CONTAR]
    claves = {a.id: [igsid_wa(v) for v in variantes(normalizar(_telefono(a) or ''))] for a in agendas}
    escritos = defaultdict(list)
    todas = {c for lista in claves.values() for c in lista}
    if todas:
        filas = (db.session.query(IgContacto.igsid, IgMensaje.enviado_en)
                 .join(IgMensaje, IgMensaje.contacto_id == IgContacto.id)
                 .filter(IgContacto.igsid.in_(todas), IgMensaje.autor_id == user.id,
                         IgMensaje.direccion == IgMensaje.SALIENTE, IgMensaje.origen == IgMensaje.OTRO,
                         IgMensaje.enviado_en < hasta))
        for igsid, en in filas:
            escritos[igsid].append(en)
    hechas = sum(1 for a in agendas
                 if any((a.created_at or desde) <= en <= a.start_time for c in claves[a.id] for en in escritos[c]))
    return hechas, len(agendas)


MEDIDAS = {
    'whatsapp_desde_work': {'titulo': 'Llamadas en las que se le escribió al lead desde Work', 'meta': 70,
                            'contar': _whatsapp_desde_work},
}


def opciones():
    return [{'clave': k, 'titulo': m['titulo'], 'meta': m['meta']} for k, m in MEDIDAS.items()]


def _periodo(contar, user, desde, hasta):
    hechas, posibles = contar(user, desde, hasta)
    return {'desde': desde.isoformat() + 'Z', 'hasta': hasta.isoformat() + 'Z', 'hechas': hechas, 'posibles': posibles,
            'pct': round(hechas * 100 / posibles) if posibles else None}  # sin casos no es cero


def de_persona(clave, user, aprobada_at):
    """14 días antes y 14 después de aprobarla. Sin aprobar, el «antes» son los últimos 14 días."""
    contar, ahora = MEDIDAS[clave]['contar'], datetime.utcnow()
    corte = aprobada_at or ahora
    return {'antes': _periodo(contar, user, corte - VENTANA, corte),
            'despues': _periodo(contar, user, corte, min(corte + VENTANA, ahora)) if aprobada_at else None,
            'cerrado': bool(aprobada_at) and ahora >= corte + VENTANA}
