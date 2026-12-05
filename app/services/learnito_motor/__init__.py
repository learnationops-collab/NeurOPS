"""El motor de Learnito en Work (Learnito 1.1, ADR-W306; docs/plan_learnito_1_1.md §7).

Recibe cada pregunta antes que el cerebro de la Academia. Si la reconoce (por «/» o por las frases del catálogo), la
corre con los servicios de Work y responde sin IA; si duda, ofrece las capacidades más cercanas; si no, devuelve
None y la pregunta sigue al cerebro como siempre. Cada turno queda en `learnito_motor_turnos` para medir cuánto se
resuelve sin modelo, y lo último que mostró el motor viaja como contexto si la siguiente pregunta sube al cerebro.
"""
import logging
from datetime import datetime, timedelta

from app import db
from app.models import LearnitoMotorTurno
from app.services.learnito_motor import catalogo
from app.services.learnito_motor.parametros import plano
from app.services.learnito_motor.reconocer import reconocer

logger = logging.getLogger(__name__)

CONTEXTO_MINUTOS = 15
CONTEXTO_CARACTERES = 1500
ANALIZAR = 'Analizar con IA ✦'


def _registrar(user, pregunta, resultado, cap=None, puntaje=None, texto=None):
    try:
        db.session.add(LearnitoMotorTurno(user_id=user.id, pregunta=(pregunta or '')[:500], resultado=resultado,
                                          capacidad=cap['clave'] if cap else None, puntaje=puntaje, texto=texto))
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        logger.error(f'[LEARNITO MOTOR] no se pudo registrar el turno de {user.id}: {e}')


def _markdown(texto):
    """El texto de la herramienta (una línea por cosa) como titular y lista."""
    lineas = [l for l in (texto or '').split('\n') if l.strip()]
    if not lineas:
        return ''
    resto = '\n'.join(f'- {l}' for l in lineas[1:])
    return f'**{lineas[0]}**' + (f'\n\n{resto}' if resto else '')


def _mensaje(texto, capacidad, resultado, sugeridas):
    return {'text': texto, 'motor': {'capacidad': capacidad, 'resultado': resultado}, 'sugeridas': sugeridas}


def responder(user, pregunta):
    """El mensaje del motor, o None si la pregunta va al cerebro (y en ese caso no registra nada)."""
    t = plano(pregunta)
    if not t:
        return None
    r = reconocer(t)
    cap = r.get('cap')
    if r['tipo'] == 'cerebro' or (cap and cap.get('cerebro')):
        return None
    analizar = {'texto': ANALIZAR, 'pregunta': pregunta, 'ia': True}
    if r['tipo'] == 'cercanas':
        propias = [c for c in r['cercanas'] if catalogo.puede(user, c) and not c.get('cerebro')]
        if not propias:
            return None
        _registrar(user, pregunta, 'cercanas', propias[0], r['puntaje'])
        sugeridas = [{'texto': c['nombre'], 'pregunta': f"/{c['clave']} {pregunta}"} for c in propias]
        return _mensaje('No estoy seguro de qué querés. ¿Es alguna de estas?', None, 'cercanas', sugeridas + [analizar])
    if not catalogo.puede(user, cap):
        texto = f"«{cap['nombre']}» lo ven solo {catalogo.quienes(cap)}."
        _registrar(user, pregunta, 'rol', cap, r['puntaje'], texto)
        return _mensaje(texto, cap['clave'], 'rol', [analizar])
    try:
        crudo = cap['correr'](user, t, pregunta)
    except catalogo.academia.OpcionesAvance as e:
        _registrar(user, pregunta, 'cercanas', cap, r['puntaje'])
        sugeridas = [{'texto': n, 'pregunta': f"/{cap['clave']} @[{n}, id {i}]"} for n, i in e.opciones]
        return _mensaje(str(e), cap['clave'], 'cercanas', sugeridas)
    except (catalogo.hab.HabilidadError, catalogo.herr.HerramientaError) as e:
        crudo = str(e)
    except Exception as e:
        logger.error(f"[LEARNITO MOTOR] {cap['clave']} falló para {user.id}: {e}")
        return None
    if cap.get('propuesta'):
        return _propuesta(user, pregunta, cap, r['puntaje'], crudo)
    _registrar(user, pregunta, 'motor', cap, r['puntaje'], crudo)
    if cap.get('markdown'):
        texto = f"**{cap['titular']}**\n\n{crudo}"
        analizar = {**analizar, 'texto': 'Redactar la respuesta con IA ✦'}
    else:
        texto = _markdown(crudo)
    return _mensaje(texto, cap['clave'], 'motor', [analizar])


def _propuesta(user, pregunta, cap, puntaje, items):
    """Cargar pedidos (ADR-W371): la pantalla dibuja `pedidos` como tarjeta para corregir y confirmar."""
    if not items:
        texto = 'Decime qué querés pedir: un error, un pedido o una mejora. Para varios, uno por renglón o numerados.'
        _registrar(user, pregunta, 'motor', cap, puntaje, texto)
        return _mensaje(texto, cap['clave'], 'motor', [])
    n = len(items)
    texto = (f'Entendí {n} pedidos. Revisalos y confirmá: después los ves en **Pedidos** con su estado.' if n > 1 else
             'Entendí este pedido. Revisalo y confirmá: después lo ves en **Pedidos** con su estado.')
    _registrar(user, pregunta, 'motor', cap, puntaje, '\n'.join(i['texto'] for i in items))
    return {**_mensaje(texto, cap['clave'], 'motor', []), 'pedidos': items}


def al_cerebro(user, pregunta):
    """Registra que la pregunta subió al cerebro y le suma lo último que mostró el motor, si fue hace poco."""
    ultimo = (LearnitoMotorTurno.query.filter_by(user_id=user.id)
              .order_by(LearnitoMotorTurno.id.desc()).first())
    _registrar(user, pregunta, 'cerebro')
    reciente = datetime.utcnow() - timedelta(minutes=CONTEXTO_MINUTOS)
    if not ultimo or ultimo.resultado != 'motor' or not ultimo.texto or ultimo.created_at < reciente:
        return pregunta
    return (f'{pregunta}\n\n(Contexto: lo último que te mostró Work sin IA, ante «{ultimo.pregunta}»:\n'
            f'{ultimo.texto[:CONTEXTO_CARACTERES]})')


def menu(user):
    return catalogo.menu(user)
