"""Las agendas de Stats y de la sección Agendas de Thalamus (ADR-W667): de cada una, su segmento, con quién
quedó, de dónde vino y en qué está.

- `leads`: las conversiones del link, una por lead (una reagenda es la misma). Es lo que cuenta Stats.
- `otras`: las que carga el equipo (segunda llamada, pase de triage, otra a mano): se ven en la lista, no se cuentan.

Las sesiones Momentum de los alumnos no son leads: no van en ninguna.
"""

from datetime import datetime

from app.agendas_v2 import operacion, servicio
from app.agendas_v2.manual import tipo_de_llamada

# Segmento Alfa (ADR-W056): puede invertir (letra A o B), médico general o rural, rinde Colombia o Perú y decide solo.
# La letra que se guarda sale de los puntos (A–D); Alfa se reconoce por estas respuestas de «Sesión de Aceleración».
ALFA = {
    'qg8xclvqc4c': {'og8xclf4go4', 'og94zlvu9m2'},  # etapa: rural, médico general
    'qg6raaks2pe': {'og77bdut6ym', 'og6raas2nv9'},  # examen: Colombia, Perú
    'qgnajtuxkuz': {'ognajtws1ke'},  # quién decide: solo
}


def segmento_de(appt):
    """'Alfa', 'A', 'B', 'C', 'D' o None si la agenda no trae formulario con segmento."""
    p = appt.agenda_payload or {}
    letra = appt.segmento or (p.get('segmento_lead') or {}).get('segmento')
    if letra not in ('A', 'B'):
        return letra or None
    resp = {r.get('pregunta_id'): r.get('opcion_id') for r in p.get('respuestas') or [] if isinstance(r, dict)}
    return 'Alfa' if all(resp.get(q) in ops for q, ops in ALFA.items()) else letra


def _via(p, appt):
    """Por qué una agenda del equipo no es una conversión del link; None si lo es."""
    if tipo_de_llamada(appt) == 'segunda':
        return 'segunda'
    if p.get('pase_triage'):
        return 'pase'
    if p.get('sesion_adicional_de'):
        return 'adicional'
    return 'manual' if p.get('manual') else None


def _estado(appt, reagendada):
    if (appt.result or '') in operacion.RESULTADOS_NO_VIGENTES:
        return 'cancelada'
    return 'reagendada' if reagendada else 'agendada'


# Cómo terminó una llamada de triage que se hizo.
_TRIAGE = {'calificado': 'paso', 'descalificado': 'descartado', 'seguimiento': 'seguimiento'}


def _resultados(citas):
    """{id: clave} con el resultado de cada llamada, el mismo que muestran Closing (`post_call_de`) y Triage
    (`triage_calificacion`). Las que no tienen quedan en 'confirmada' o 'pendiente': si la hora ya pasó lo sabe la
    pantalla. Venta y seña salen de los pagos: solo se cruzan las que asistieron."""
    from sqlalchemy.orm import joinedload

    from app.models import Appointment
    from app.services.closer_agendas_service import derivar_estado
    from app.services.comercial_service import ComercialService, post_call_de

    ahora = datetime.utcnow()
    estados = {a.id: derivar_estado(a, ahora) for a in citas}
    out = {i: 'confirmada' if e == 'confirmada' else post_call_de(e, False) for i, e in estados.items()}
    asistieron = [i for i, e in estados.items() if e == 'show_up']
    if asistieron:
        filas = Appointment.query.options(
            joinedload(Appointment.client), joinedload(Appointment.closer), joinedload(Appointment.setter),
        ).filter(Appointment.id.in_(asistieron)).all()
        closing = []
        for a in filas:
            if a.triage_calificacion in _TRIAGE:
                out[a.id] = _TRIAGE[a.triage_calificacion]
            elif a.closer and a.closer.tiene_rol('triage'):
                out[a.id] = 'asistio'
            else:
                closing.append(a)
        out.update({f['id']: f['post_call']['key'] for f in ComercialService.filas_de_citas(closing)})
    return out


def de_agendas(desde):
    """(leads, otras) de las agendas creadas desde `desde`."""
    from app.models import Appointment

    filas = [
        a for a in Appointment.query.filter(Appointment.agenda_payload.isnot(None), Appointment.created_at >= desde).all()
        if tipo_de_llamada(a) != 'momentum'
    ]
    # El setter de la agenda (también el que la consiguió en la conversación, ADR-W599) o el del link.
    setter_id = {a.id: a.setter_id or (a.agenda_payload or {}).get('setter_user_id') for a in filas}
    setters = servicio._nombres_de_usuarios(setter_id.values())
    # Una reagenda (del lead por el link o del equipo) es otra fila del MISMO lead: cuenta la original,
    # con el horario y la vigencia de su última reagenda (reagenda.py, closer_service.process_agenda).
    sucesora = {(a.agenda_payload or {}).get('reagenda_de'): a for a in filas if (a.agenda_payload or {}).get('reagenda_de')}
    resultados = _resultados(filas)
    leads, otras = [], []
    for a in filas:
        p = a.agenda_payload or {}
        if p.get('reagenda_de'):
            continue
        ultima, vistas = a, {a.id}
        while ultima.id in sucesora and sucesora[ultima.id].id not in vistas:
            ultima = sucesora[ultima.id]
            vistas.add(ultima.id)
        via = _via(p, a)
        lead = p.get('lead') or {}
        fila = {
            't': servicio.dt_a_ms(a.created_at), 'ev': p.get('evento_id') or '', 'llego': 999, 'desc': False, 'agenda': True,
            'score': p.get('nota'), 'closer': (ultima.agenda_payload or {}).get('closer_id') or p.get('closer_id'),
            'setter': setters.get(setter_id[a.id]), 'origen': p.get('origen') or '', 'grupo': p.get('prioridad_id'),
            'inicio': servicio.dt_a_ms(ultima.start_time), 'cancelada': not servicio._vigente(ultima),
            'id': ultima.id, 'nombre': lead.get('nombre'), 'segmento': segmento_de(a), 'estado': _estado(ultima, ultima is not a),
            'resultado': resultados.get(ultima.id), 'movida': ultima is not a, 'dur': servicio._duracion_min(ultima),
            # Para ubicarla aunque su evento o su funnel ya no existan.
            'evento': p.get('evento_nombre') or '', 'tipo': p.get('funnel_tipo') or '',
        }
        if via:
            otras.append({**fila, 'via': via})
        else:
            leads.append(fila)
    return leads, otras


def para_lectura(datos):
    """Sin los nombres de los leads: son de otros setters."""
    return {k: [{**x, 'nombre': None} if 'nombre' in x else x for x in v] for k, v in datos.items()}
