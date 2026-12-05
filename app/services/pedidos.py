"""Pedidos (ADR-W371): los reportes de «Reportar o pedir algo» (`BugReport`) vistos como lista con estado.

  · Del equipo: lo que pidieron setters, closers, triage y la dirección comercial, para no pedir dos veces lo mismo.
    Sin captura ni datos técnicos (esos los ve quien lo pidió y los devs).
  · Desde Learnito: una lista dictada o escrita se parte en un pedido por renglón, con el tipo adivinado; se cargan
    recién cuando la persona confirma la tarjeta. Quedan con `route = 'learnito'`.
"""
import re
from datetime import datetime, timedelta

from app import db
from app.models import REPORT_TYPES, BugReport, BugReportMessage
from app.models.user import (ROLE_ADMIN, ROLE_CLOSER, ROLE_DIRECTOR_COMERCIAL, ROLE_OPERATOR, ROLE_SETTER,
                             ROLE_TRIAGE)

EQUIPO = (ROLE_SETTER, ROLE_CLOSER, ROLE_TRIAGE, ROLE_DIRECTOR_COMERCIAL)
VEN_EQUIPO = EQUIPO + (ROLE_ADMIN, ROLE_OPERATOR)
DIAS_EQUIPO = 90
TOPE_EQUIPO = 300
DESDE_LEARNITO = 'learnito'
MAX_ITEMS = 15
LARGO_MAX = 1000
ESTADOS = {'open': 'Pendiente', 'reviewed': 'En revisión', 'resolved': 'Resuelto'}
TIPOS = {'bug': 'Error', 'solicitud': 'Pedido', 'mejora': 'Mejora'}


def _ultima_respuesta(ids_autor):
    """{report_id: {quien, texto, en}}: el último mensaje de alguien que no es quien lo pidió."""
    if not ids_autor:
        return {}
    filas = (BugReportMessage.query.join(BugReport, BugReport.id == BugReportMessage.bug_report_id)
             .filter(BugReport.id.in_(list(ids_autor)), BugReportMessage.sender_id != BugReport.user_id)
             .order_by(BugReportMessage.created_at).all())
    salida = {}
    for m in filas:
        salida[m.bug_report_id] = {'quien': m.sender.username if m.sender else 'Devs', 'texto': (m.message or '')[:240],
                                   'en': m.created_at.isoformat() if m.created_at else None}
    return salida


def resumen(r, respuestas):
    return {
        'id': r.id, 'report_type': r.report_type, 'status': r.status, 'problem': r.problem,
        'description': r.description, 'user_id': r.user_id, 'user_name': r.user.username if r.user else None,
        'user_role': r.user_role, 'learnito': r.route == DESDE_LEARNITO, 'message_count': r.messages.count(),
        'ultima_respuesta': respuestas.get(r.id), 'created_at': r.created_at.isoformat() if r.created_at else None,
    }


def del_equipo():
    """Los pedidos del equipo comercial de los últimos 90 días, el más nuevo primero."""
    desde = datetime.utcnow() - timedelta(days=DIAS_EQUIPO)
    reportes = (BugReport.query.filter(BugReport.user_role.in_(EQUIPO), BugReport.created_at >= desde)
                .order_by(BugReport.created_at.desc()).limit(TOPE_EQUIPO).all())
    respuestas = _ultima_respuesta({r.id for r in reportes})
    return [resumen(r, respuestas) for r in reportes]


def ultimas_respuestas(reportes):
    return _ultima_respuesta({r.id for r in reportes})


# --- Desde Learnito -------------------------------------------------------------------------------------------

NUMEROS = r'(?:uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|primero|segundo|tercero|cuarto|quinto)'
# Dónde empieza cada pedido: un renglón, una viñeta, «1.» o «1)», un número dicho («uno,», «dos:») o un «;».
CORTES = re.compile(rf'\n+|;\s*|(?:^|\s)(?:\d{{1,2}}[.)-]|[-•*])\s+|(?:^|[\s,.])(?:{NUMEROS}|y por ultimo|por ultimo)[,.:]\s+',
                    re.IGNORECASE)
ARRANQUE = re.compile(r'^\s*(?:/\w+\s*)?(?:learnito[,:]?\s*)?(?:(?:carg|report|anot|registr|pas)\w*\s+)?'
                      r'(?:est[eoa]s?\s+|un[oa]?s?\s+|mis\s+|los\s+|las\s+)?'
                      r'(?:pedidos?|errore?s?|bugs?|mejoras?|reportes?|problemas?|cosas?)?\s*'
                      r'(?:(?:para|a)\s+(?:los\s+)?devs?\s*)?[:.,-]?\s*', re.IGNORECASE)
ES_BUG = re.compile(r'\b(no (?:me |se |nos |le |les )?(?:funciona|anda|carga|aparece|llega|deja|guarda|abre|sale|ve|'
                    r'muestra|actualiza|manda|envia|envía)\w*|error\w*|falla\w*|fallo|se rompe|roto|bug|se traba|'
                    r'se cuelga|no puedo)\b', re.IGNORECASE)
ES_PEDIDO = re.compile(r'\b(necesito|acceso|exporta\w*|pasame|dame|quiero (?:el|la|los|las)|reporte de|permiso|'
                       r'dar de alta|crear(?:me)? (?:un|una) usuario|cambiar mi)\b', re.IGNORECASE)
ES_MEJORA = re.compile(r'\b(se vea|aparezca|se muestre|que muestre|poder|agregar|sumar|estaria bueno|estaría bueno|'
                       r'mejorar|filtrar|ordenar|que se pueda)\b', re.IGNORECASE)


def tipo_de(texto):
    if ES_BUG.search(texto):
        return 'bug'
    if ES_PEDIDO.search(texto):
        return 'solicitud'
    if ES_MEJORA.search(texto):
        return 'mejora'
    return 'solicitud'


def _limpio(x):
    x = re.sub(r'\s+', ' ', x).strip(' ,.;:-')
    return x[:1].upper() + x[1:] if x else ''


def partir(original):
    """[{tipo, texto}] de lo dictado o escrito: un pedido por renglón, viñeta o número; sin cortes, uno solo."""
    resto = ARRANQUE.sub('', original or '', count=1)
    partes = [_limpio(x) for x in CORTES.split(resto) if x]
    partes = [x for x in partes if len(x) >= 4][:MAX_ITEMS]
    return [{'tipo': tipo_de(x), 'texto': x[:LARGO_MAX]} for x in partes]


def crear(user, items, user_agent=None):
    """Carga los pedidos confirmados. Devuelve los creados como `resumen`."""
    creados = []
    for it in (items or [])[:MAX_ITEMS]:
        texto = str((it or {}).get('texto') or '').strip()[:LARGO_MAX]
        if not texto:
            continue
        tipo = it.get('tipo') if it.get('tipo') in REPORT_TYPES else tipo_de(texto)
        r = BugReport(user_id=user.id, user_role=user.role, report_type=tipo, problem=texto, description=texto,
                      route=DESDE_LEARNITO, user_agent=(user_agent or '')[:500] or None)
        db.session.add(r)
        creados.append(r)
    db.session.commit()
    return [resumen(r, {}) for r in creados]


def estado_de(user, cantidad=10):
    """Texto (una línea por pedido) con el estado de los últimos pedidos de esa persona."""
    reportes = (BugReport.query.filter_by(user_id=user.id).order_by(BugReport.created_at.desc()).limit(cantidad).all())
    if not reportes:
        return 'Todavía no cargaste ningún pedido. Decí «cargá estos pedidos» y la lista.'
    respuestas = _ultima_respuesta({r.id for r in reportes})
    pendientes = sum(r.status != 'resolved' for r in reportes)
    lineas = [f'Tus últimos {len(reportes)} pedidos: {pendientes} sin resolver']
    for r in reportes:
        texto = (r.problem or r.description or '')[:90]
        ult = respuestas.get(r.id)
        cola = f" · {ult['quien']}: «{ult['texto'][:80]}»" if ult else ''
        lineas.append(f"#{r.id} {texto} · **{ESTADOS.get(r.status, r.status)}**{cola}")
    return '\n'.join(lineas)
