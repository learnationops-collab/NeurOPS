"""Cuando el formulario dice que decide solo y en la llamada el closer marca «No, sin decisor».

Pedido de Mario (04/12/2026): hay leads que en el formulario ponen «No, depende 100% de mí» y en la llamada
dicen que lo tienen que hablar con alguien. El closer dice qué fue (Objeción, Situación real u Otro) con un
comentario, y Analizar › Por qué compran lo cuenta.

**Contrato:** una fila de `lead_event_logs` con `action_type='decisor_contradice'`, la agenda y quien
reportó; `payload` = {tipo, comentario, formulario}. La vigente de una agenda es la más nueva. Sin migración.
"""
from datetime import datetime

from app import db
from app.models import LeadEventLog

ACCION = 'decisor_contradice'
TIPOS = {'objecion': 'Objeción', 'real': 'Situación real', 'otro': 'Otro'}
MAXIMO = 2000


class ContradiccionInvalida(ValueError):
    """Lo que llegó no es {tipo, comentario}, o «Otro» vino sin comentario."""


def valida(dato):
    """{tipo, comentario, formulario} listo para guardar, None si no vino, o `ContradiccionInvalida`."""
    if dato is None:
        return None
    if not isinstance(dato, dict) or dato.get('tipo') not in TIPOS:
        raise ContradiccionInvalida('Elegí si fue una objeción, una situación real u otra cosa.')
    comentario = str(dato.get('comentario') or '').strip()
    if dato['tipo'] == 'otro' and not comentario:
        raise ContradiccionInvalida('Contá qué pasó con el decisor.')
    if len(comentario) > MAXIMO:
        raise ContradiccionInvalida(f'El comentario es demasiado largo: el máximo es {MAXIMO} caracteres.')
    return {'tipo': dato['tipo'], 'comentario': comentario or None,
            'formulario': str(dato.get('formulario') or '').strip()[:300] or None}


def registrar(appt, usuario, dato):
    """Guarda lo ya validado (`valida`). NO comitea: va junto con el reporte."""
    texto = f"Formulario: decide solo · Llamada: sin decisor · {TIPOS[dato['tipo']]}"
    if dato['comentario']:
        texto += f" · {dato['comentario']}"
    fila = LeadEventLog(appointment_id=appt.id, user_id=usuario.id, action_type=ACCION,
                        description=texto, payload=dato, created_at=datetime.utcnow())
    db.session.add(fila)
    return fila


def por_agenda(ids):
    """{appointment_id: {tipo, comentario, formulario, autor, fecha}} con la vigente de cada agenda."""
    ids = [i for i in (ids or []) if i is not None]
    if not ids:
        return {}
    filas = (LeadEventLog.query
             .filter(LeadEventLog.action_type == ACCION, LeadEventLog.appointment_id.in_(ids))
             .order_by(LeadEventLog.created_at.asc(), LeadEventLog.id.asc()).all())
    return {e.appointment_id: {**(e.payload or {}),
                               'autor': e.user.username if e.user else 'Sistema',
                               'fecha': e.created_at.isoformat() if e.created_at else None}
            for e in filas}


def resumen(filas):
    """De las agendas con show up (`filas` de `ComercialService.agendas`): cuántas contradicen el formulario
    y en qué se reparten. {total, tipos: [{clave, label, n, pct, textos: [{texto, cliente, closer, fecha}]}]}."""
    asistieron = [f for f in filas if f.get('asistio')]
    vigentes = por_agenda([f['id'] for f in asistieron])
    con = [(f, vigentes[f['id']]) for f in asistieron if f['id'] in vigentes]
    tipos = []
    for clave, label in TIPOS.items():
        de_este = [(f, d) for f, d in con if d.get('tipo') == clave]
        if de_este:
            tipos.append({'clave': clave, 'label': label, 'n': len(de_este),
                          'pct': round(len(de_este) * 100 / len(con), 1),
                          'textos': [{'texto': d.get('comentario') or 'Sin comentario', 'cliente': f.get('cliente'),
                                      'closer': f.get('closer'), 'fecha': f.get('fecha')} for f, d in de_este]})
    return {'total': len(con), 'asistieron': len(asistieron), 'tipos': tipos}
