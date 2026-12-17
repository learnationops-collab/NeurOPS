"""El dueño de un cliente para cobrarle sale de su última cita, pero una cita que se reagendó o se canceló no
cuenta (17/12/2026): una reagendada conserva su fecha vieja, y si era más tarde que la nueva pasaba por «la
última» y le daba el cliente a su closer. Caso real: un cliente que cerró Marlon le aparecía a Mario para cobrar."""
from datetime import datetime

import pytest

from app.models import Appointment, Client
from app.services.closer_agendas_service import no_ocurrio
from app.services.closer_followup_service import CarteraEnLote, CloserFollowUpService


@pytest.fixture()
def closers(make_user):
    return (make_user(role='closer', username='Marlon', email='marlon@dueno.test'),
            make_user(role='closer', username='Mario', email='mario@dueno.test'))


def _cita(db, cliente, closer, inicio, **kw):
    a = Appointment(closer_id=closer.id, client_id=cliente.id, start_time=inicio, **kw)
    db.session.add(a)
    db.session.commit()
    return a


def test_no_ocurrio_reconoce_reagendadas_y_canceladas():
    assert no_ocurrio('Reagendado', None)
    assert no_ocurrio(None, 'Reprogramada')
    assert no_ocurrio('Cancelada', '')
    assert not no_ocurrio('Show Up', 'Confirmado')
    assert not no_ocurrio(None, None)


def test_la_cita_movida_mas_tarde_no_le_da_el_cliente_a_su_closer(db, closers):
    marlon, mario = closers
    c = Client(full_name='Cliente', email='cliente@dueno.test')
    db.session.add(c)
    db.session.commit()
    _cita(db, c, mario, datetime(2026, 11, 30, 14, 15), closer_result='Reagendado')
    buena = _cita(db, c, marlon, datetime(2026, 11, 27, 15, 45), closer_result='Seguimiento')

    assert CarteraEnLote([c.id]).ultima_cita[c.id].id == buena.id
    assert CloserFollowUpService._ultima_cita_de(c.id).id == buena.id


def test_si_todas_se_movieron_vale_la_mas_reciente(db, closers):
    marlon, mario = closers
    c = Client(full_name='Otro', email='otro@dueno.test')
    db.session.add(c)
    db.session.commit()
    _cita(db, c, marlon, datetime(2026, 11, 27, 15, 45), closer_result='Cancelada')
    ultima = _cita(db, c, mario, datetime(2026, 11, 30, 14, 15), closer_result='Reagendado')

    assert CarteraEnLote([c.id]).ultima_cita[c.id].id == ultima.id
