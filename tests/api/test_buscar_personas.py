"""El buscador del espacio del closer (`/closer/leads/search`) encuentra a las personas sin importar tildes ni
mayúsculas, por partes del nombre y por el perfil de Instagram de su conversación (el apodo)."""
import pytest


@pytest.fixture()
def buscar(client, make_user, auth_headers):
    cabeceras = auth_headers(make_user(role='closer'))
    return lambda q: [r['username'] for r in client.get(f'/api/closer/leads/search?q={q}', headers=cabeceras).get_json()]


@pytest.fixture()
def personas(db):
    from app.models import Client
    from app.models.person import Conversation

    estefania = Client(full_name='Estefanía García', email='estefi@mail.com')
    otra = Client(full_name='María Pérez', email='maria@mail.com', instagram='mariap')
    db.session.add_all([estefania, otra])
    db.session.flush()
    db.session.add(Conversation(external_id='ig:1', name='Stefy 🩺', ig='stefy.md', person_uuid=estefania.person_uuid))
    db.session.commit()


@pytest.mark.parametrize('q', ['estefania', 'ESTEFANÍA', 'garcia estef', 'stefy', '@stefy.md'])
def test_encuentra_a_la_persona(personas, buscar, q):
    assert buscar(q) == ['Estefanía García']


def test_no_trae_a_quien_no_coincide(personas, buscar):
    assert buscar('perez') == ['María Pérez']
    assert buscar('stefy perez') == []
