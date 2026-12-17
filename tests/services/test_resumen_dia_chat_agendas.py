"""Las agendas del día del chat de la Academia (calendario de Agendas, «hoy» y «ayer a esta hora») cuentan como los
números de Dirección: sin el marcador de cualificado, sin la reagenda que la sincronización crea sin marca y una vez por
persona por día. Antes contaba cada cita con agenda_payload y un día podía decir 13 con menos personas agendadas."""
from datetime import date, datetime

from app.models import Appointment, Client
from app.services.resumen_dia_chat import agendas_por_dia

DIA = date(2026, 12, 10)


def _hora(dia, h):
    # 15:00 en La Paz (UTC-4) es 19:00 UTC; las fechas se guardan en UTC naive.
    return datetime(dia.year, dia.month, dia.day, h + 4, 0)


def _cita(db, cliente, setter, creada, **extra):
    from app.models import User
    closer = User.query.filter_by(username='Marlon').first()
    payload = extra.pop('payload', {'funnel_tipo': 'setting'})
    a = Appointment(client_id=cliente.id, person_uuid=cliente.person_uuid,
                    closer_id=closer.id, setter_id=setter.id, created_at=creada, start_time=creada, agenda_payload=payload, **extra)
    db.session.add(a)
    db.session.commit()
    return a


def _cliente(db, nombre):
    c = Client(full_name=nombre, email=f'{nombre.lower()}@x.com')
    db.session.add(c)
    db.session.commit()
    return c


def test_el_dia_cuenta_personas_agendadas_de_verdad(db, make_user):
    paula = make_user(role='setter', username='Paula', email='paula@neuro.com')
    make_user(role='closer', username='Marlon', email='marlon@neuro.com')
    ana, beto, caro, dani = (_cliente(db, n) for n in ('Ana', 'Beto', 'Caro', 'Dani'))

    _cita(db, ana, paula, _hora(DIA, 10))                                   # cuenta
    _cita(db, beto, paula, _hora(DIA, 11), result='Cualificado')           # marcador del mazo: no es reserva
    _cita(db, caro, paula, datetime(2026, 12, 1, 15))                      # su primera agenda, otro día
    _cita(db, caro, paula, _hora(DIA, 12))                                 # reagenda sin marca: no suma
    _cita(db, dani, paula, _hora(DIA, 13))                                 # cuenta
    _cita(db, dani, paula, _hora(DIA, 14))                                 # la misma persona otra vez ese día

    dia = agendas_por_dia(DIA, DIA)['dias'][0]

    assert dia['total'] == 2
    assert dia['ranking'] == [{'nombre': 'Paula', 'clase': 'setter', 'v': 2}]


def test_la_primera_agenda_de_una_persona_cuenta_su_dia(db, make_user):
    paula = make_user(role='setter', username='Paula', email='paula@neuro.com')
    make_user(role='closer', username='Marlon', email='marlon@neuro.com')
    caro = _cliente(db, 'Caro')
    _cita(db, caro, paula, _hora(date(2026, 12, 1), 10))

    assert agendas_por_dia(date(2026, 12, 1), date(2026, 12, 1))['dias'][0]['total'] == 1
