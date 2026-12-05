"""El catálogo del motor: lo que Work ya sabe hacer, con nombre, frases con que se pide, quién lo puede usar y qué lo
corre. Etapa 2 de Learnito 1.1 (docs/plan_learnito_1_1.md §4 y §7): sin capacidades nuevas, se pasan las de hoy
(las herramientas del closer y las habilidades). Las acciones (comentario, aviso) quedan en el catálogo para el menú
«/» y el reconocimiento, pero las sigue armando el cerebro (sin IA, con sus frases) porque se confirman allá.

Cada capacidad: clave, nombre, detalle, frases (en texto plano, sin tildes), roles (None = todos), `por` (los
«por X» que entiende; un «por closer» que no entiende la deja afuera) y `correr(user, t, original)` → texto.
"""
from app.models.user import (ROLE_ADMIN, ROLE_CLOSER, ROLE_DIRECTOR_COMERCIAL, ROLE_DIRECTOR_MARKETING,
                             ROLE_OPERATOR)
from app.services import copiloto_herramientas as herr
from app.services import pedidos
from app.services import habilidades as hab
from app.services.learnito_conector import ACCIONES_SIMPLES
from app.services.learnito_motor import academia, equipo, marketing, metricas
from app.services.learnito_motor import parametros as p

# Quienes atienden agendas como closer (el director comercial también cierra).
CLOSERS = {ROLE_CLOSER, ROLE_DIRECTOR_COMERCIAL, ROLE_ADMIN}
FRASES_DEUDA = ['cuanto debe', 'deuda de', 'saldo de', 'cuanto le falta pagar a']


def _deuda(user, t, original):
    nombre = p.mencion(original) or p.nombre_despues(t, FRASES_DEUDA)
    if not nombre:
        return herr.los_que_mas_deben(user, 5)
    return herr.deuda_de(user, nombre)


CAPACIDADES = [
    {'clave': 'mis_agendas', 'nombre': 'Mis agendas', 'detalle': 'Tus agendas de un día: hoy, mañana, ayer o el 3/12',
     'roles': CLOSERS,
     'frases': ['mis agendas', 'mis agendas de hoy', 'cuantas agendas tengo', 'que agendas tengo', 'agendas de hoy',
                'mis llamadas', 'mis llamadas de hoy', 'agendas de manana', 'a quien tengo hoy'],
     'correr': lambda user, t, o: herr.mis_agendas(user, p.fecha(user, t))},
    {'clave': 'quien_me_debe', 'nombre': 'Quién me debe', 'detalle': 'Tus clientes que más deben, con el total',
     'roles': CLOSERS,
     'frases': ['quien me debe', 'quien me debe mas', 'quienes me deben', 'los que mas deben', 'mis deudores',
                'cuanto me deben'],
     'correr': lambda user, t, o: herr.los_que_mas_deben(user, min(10, max(1, p.cantidad(t, 5))))},
    {'clave': 'deuda_de', 'nombre': 'Deuda de un cliente', 'detalle': 'Saldo y próxima cuota de @cliente',
     'roles': CLOSERS, 'frases': FRASES_DEUDA, 'correr': _deuda},
    {'clave': 'cuotas_que_vencen', 'nombre': 'Cuotas que vencen',
     'detalle': 'Las que vencen pronto, con quién está en Rescate o Perdido en la Academia', 'roles': None,
     'frases': ['cuotas que vencen', 'que cuotas vencen', 'cuotas por vencer', 'vencimientos de cuotas',
                'cobranza en riesgo'],
     'correr': lambda user, t, o: hab.cobranza_en_riesgo(user, p.dias(t, 14))},
    {'clave': 'estado_de_pagos', 'nombre': 'Estado de pagos', 'detalle': 'Los clientes por estado de pago',
     'roles': None, 'por': {'estado'},
     'frases': ['estado de pagos', 'estado de los pagos', 'clientes por estado de pago', 'como estan los pagos'],
     'correr': lambda user, t, o: hab.estado_de_pagos(user)},
    {'clave': 'ventas', 'nombre': 'Ventas por período', 'detalle': 'Por día, semana, mes, trimestre o año; AL, RR o SI',
     'roles': None, 'por': {'dia', 'semana', 'mes', 'trimestre', 'ano', 'periodo'},
     'frases': ['ventas por mes', 'ventas por semana', 'ventas por dia', 'ventas del mes', 'cuantas ventas',
                'ventas por periodo', 'ventas de este mes'],
     'correr': lambda user, t, o: hab.ventas_por_periodo(user, p.periodo(t) or 'month', p.dias(t, 365),
                                                          p.programa(o))},
    {'clave': 'agendas_por_estado', 'nombre': 'Agendas por estado', 'detalle': 'Show up, no show, reagendadas…',
     'roles': None, 'por': {'estado', 'resultado'},
     'frases': ['agendas por estado', 'agendas por resultado', 'show up', 'no show', 'cuantos no show'],
     'correr': lambda user, t, o: hab.agendas_por_estado(user, p.dias(t, 30))},
    {'clave': 'anuncios', 'nombre': 'Rendimiento de los anuncios', 'detalle': 'Los de Setting, del mejor al peor',
     'roles': {ROLE_ADMIN, ROLE_DIRECTOR_MARKETING},
     'frases': ['rendimiento de los anuncios', 'mejores anuncios', 'que anuncio rinde', 'costo por agenda',
                'costo por resultado', 'como van los anuncios'],
     'correr': lambda user, t, o: hab.rendimiento_anuncios(user, p.dias(t, 7))},
    # Los números del Dashboard comercial, con la misma cuenta que la pantalla (ADR-W330).
    {'clave': 'metricas', 'nombre': 'Métricas del dashboard',
     'detalle': 'Show up, close rate, cash, ticket, cualificación… del período que digas, o su ranking',
     'roles': None, 'frases': ['metricas del dashboard', 'dashboard comercial', 'mis metricas', 'mis numeros'],
     'correr': metricas.responder},
    # Lo de cada uno (ADR-W331): Mi sueldo, el reporte del día y las métricas de Triage.
    {'clave': 'sueldo', 'nombre': 'Mi sueldo', 'detalle': 'Base, comisión, bonos y total de un mes', 'roles': None,
     'frases': equipo.FRASES_SUELDO, 'correr': equipo.sueldo},
    {'clave': 'reporte', 'nombre': 'Mi reporte', 'detalle': 'Tu reporte de hoy o de ayer, qué falta, o tu semana',
     'roles': None, 'frases': equipo.FRASES_REPORTE, 'correr': equipo.reporte},
    {'clave': 'triage', 'nombre': 'Métricas de Triage', 'detalle': 'Asistencia, calificados, low ticket y pases al closer',
     'roles': None, 'frases': equipo.FRASES_TRIAGE, 'correr': equipo.triage},
    # Marketing, Programas y cada Workshop (ADR-W332), con la cuenta de su pantalla.
    {'clave': 'marketing', 'nombre': 'Números de Marketing',
     'detalle': 'Setting, Workshop y Otras: leads, gasto, CPL, agendas, ventas, CAC y ROAS; o las palabras clave',
     'roles': {ROLE_ADMIN, ROLE_OPERATOR, ROLE_DIRECTOR_MARKETING}, 'por': {'segmento', 'fuente'},
     'frases': marketing.FRASES_MARKETING, 'correr': marketing.marketing},
    {'clave': 'programas', 'nombre': 'Por programa', 'detalle': 'AL, RR y SI: ventas, New Cash, ticket, CAC, ROAS y LTV',
     'roles': {ROLE_ADMIN, ROLE_OPERATOR, ROLE_DIRECTOR_MARKETING, ROLE_DIRECTOR_COMERCIAL}, 'por': {'programa'},
     'frases': marketing.FRASES_PROGRAMAS, 'correr': marketing.programas},
    {'clave': 'workshop', 'nombre': 'Workshop', 'detalle': 'El embudo del último taller (o del 25/11), o los últimos 5',
     'roles': {ROLE_ADMIN, ROLE_OPERATOR, ROLE_DIRECTOR_MARKETING},
     'frases': marketing.FRASES_WORKSHOP, 'correr': marketing.workshop},
    # Lo educativo, pedido a la Academia sin IA (ADR-W315). El material ya viene en markdown con sus links.
    {'clave': 'material', 'nombre': 'Material del programa',
     'detalle': 'Qué enseña el programa sobre una situación («ansioso por el examen», «no arranca»)', 'roles': None,
     'frases': academia.FRASES_MATERIAL, 'markdown': True,
     'titular': 'Lo que enseña el programa sobre esto', 'correr': academia.material},
    {'clave': 'avance', 'nombre': 'Avance de un alumno', 'detalle': 'Sesiones, lecciones y Pulso de @cliente',
     'roles': None, 'frases': academia.FRASES_AVANCE, 'correr': academia.avance},
    # Pedidos a los devs (ADR-W371): una lista dictada o escrita se vuelve una tarjeta para confirmar, y su estado.
    {'clave': 'cargar_pedidos', 'nombre': 'Cargar pedidos',
     'detalle': 'Un error, un pedido o una mejora para los devs; también una lista dictada', 'roles': None,
     'frases': ['cargar pedidos', 'carga estos pedidos', 'cargame un pedido', 'reportar un error', 'cargar un pedido',
                'anota estos pedidos'],
     'propuesta': True, 'correr': lambda user, t, o: pedidos.partir(o)},
    {'clave': 'mis_pedidos', 'nombre': 'Mis pedidos', 'detalle': 'En qué estado están tus pedidos y qué respondieron',
     'roles': None, 'frases': ['mis pedidos', 'como van mis pedidos', 'estado de mis pedidos', 'mis reportes',
                               'que paso con mis pedidos', 'como va mi pedido'],
     'correr': lambda user, t, o: pedidos.estado_de(user)},
]

# Las acciones simples: las reconoce el motor para no confundirlas, pero van al cerebro.
for a in ACCIONES_SIMPLES:
    CAPACIDADES.append({'clave': a['tipo'], 'nombre': a['nombre'], 'detalle': a['descripcion'], 'roles': None,
                        'frases': [p.plano(f) for f in a['frases']], 'cerebro': True})

POR_CLAVE = {c['clave']: c for c in CAPACIDADES}
ROL_LEGIBLE = {ROLE_CLOSER: 'los closers', ROLE_ADMIN: 'la dirección', ROLE_DIRECTOR_COMERCIAL: 'la dirección comercial',
               ROLE_DIRECTOR_MARKETING: 'Marketing', ROLE_OPERATOR: 'operación'}


def puede(user, cap):
    return cap['roles'] is None or getattr(user, 'role', None) in cap['roles']


def quienes(cap):
    return ', '.join(sorted({ROL_LEGIBLE.get(r, r) for r in cap['roles'] or ()}))


def menu(user):
    """El menú «/»: lo que esta persona puede pedir. `motor` dice si sale sin IA."""
    return [{'clave': c['clave'], 'nombre': c['nombre'], 'detalle': c['detalle'], 'motor': not c.get('cerebro')}
            for c in CAPACIDADES if puede(user, c)]
