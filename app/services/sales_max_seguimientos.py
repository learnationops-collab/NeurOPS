"""Seguimientos de Sales Maximization (ADR-W694): las llamadas tomadas que no cerraron y las que no se tomaron, con el
mismo formato que Sales calls para mostrarse en la misma tabla. Son los mismos seguimientos que estaban en «Seguir»
(uno por agenda, `CloserFollowUpService._base_query`); los cobros no van: están en Cash.

Para el triage valen sus reglas (`triage_seguir_service`): no entran las llamadas sin reportar ni las que ya calificó, y
los que dijeron «te aviso» esperan fecha sin contar como pendientes.
"""
from datetime import datetime

from sqlalchemy.orm import joinedload

from app import db
from app.models import Appointment, FinancialSale, User
from app.services import objeciones_service, pagos_copia, protocolo_fuentes, triage_seguir_service
from app.services.closer_agendas_service import derivar_estado
from app.services.closer_followup_service import CADENCIA, CloserFollowUpService as Seguimientos
from app.services.comercial_vocabulario import POST_CALL, post_call_de
from app.services.user_time_service import hoy_del_usuario

TIPOS = ('tomada', 'no_tomada')
RESULTADO = {x['key']: {'key': x['key'], 'label': x['label'], 'tone': x['tone']} for x in POST_CALL}


def _fila(a, tipo, es_triage, hoy, ahora):
    fecha = (a.fecha_seguimiento or '')[:10] or None
    espera = es_triage and not fecha and triage_seguir_service._espera(a)
    # En triage, un no show o una cancelación que nunca tuvo seguimiento es de hoy.
    toca = bool(fecha and fecha <= hoy) or (es_triage and not fecha and not espera)
    contactado = bool(a.last_contact_at) or (a.seguimiento_intento or 1) > 1
    c = a.client
    return {
        'id': a.id, 'appointment_id': a.id, 'client_id': a.client_id, 'person_uuid': a.person_uuid or (c.person_uuid if c else None),
        'nombre': (c.full_name or c.email if c else None) or 'Sin nombre', 'telefono': (c.phone if c else '') or '',
        'ig': (c.instagram if c else '') or '', 'email': c.email if c else None,
        'fecha': a.start_time.isoformat() + 'Z' if a.start_time else None,
        'resultado': RESULTADO.get(post_call_de(derivar_estado(a, ahora), False)),
        'closer': a.closer.username if a.closer else None, 'closer_id': a.closer_id, 'asignado_id': a.closer_id,
        'fuente': a.origin or None, 'tipo': tipo, 'etapa': 'espera' if espera else 'seguimiento' if fecha or contactado else 'bandeja',
        'intentos': min(a.seguimiento_intento or 1, len(CADENCIA)), 'proxima': fecha, 'toca': toca, 'apagar': False,
        'triage': es_triage, 'sub': a.seguimiento_sub or None, 'nota': (a.closer_notes or '').strip()[:500] or None,
        'ultimo': a.last_contact_outcome, 't_ultimo': a.last_contact_at.isoformat() + 'Z' if a.last_contact_at else None,
        'objecion_de': a.id, 'eventos': [],
    }


def _con_venta(clientes):
    """Los ids de los clientes que ya pagaron algo, con una sola consulta (es `Seguimientos._client_has_sale` en lote): el pago
    de su persona o atado por id; por email o Instagram, solo los pagos que no tienen persona."""
    if not clientes:
        return set()
    mails, igs, atados, personas = set(), set(), set(), set()
    for mail, ig, client_id, persona in db.session.query(pagos_copia.MAIL, pagos_copia.INSTAGRAM, FinancialSale.client_id,
                                                         FinancialSale.person_uuid):
        if client_id:
            atados.add(client_id)
        if persona:
            personas.add(persona)
            continue
        if mail:
            mails.add(mail.strip().lower())
        if ig:
            igs.add(ig.strip().lstrip('@').lower())
    mails.discard('')  # un pago con solo espacios o «@» no es de quien no tiene el dato
    igs.discard('')
    return {c.id for c in clientes if c.id in atados or (c.person_uuid and c.person_uuid in personas)
            or (c.email or '').strip().lower() in mails or (c.instagram or '').strip().lstrip('@').lower() in igs}


def casos(usuario, todas=False):
    """Las filas de Seguimientos: las propias o, para la dirección, las de todo el equipo."""
    q = Seguimientos._base_query(None if todas else usuario.id).options(joinedload(Appointment.client), joinedload(Appointment.closer))
    if todas:
        q = q.filter(Appointment.closer_id.in_([u.id for u in User.query.filter(User.is_active.is_(True))
                                                if {'closer', 'triage'} & set(u.roles) and (u.es_visible_a_direccion or u.id == usuario.id)]))
    citas = q.all()
    con_venta = _con_venta([a.client for a in citas if a.client])
    hoy, ahora, filas = hoy_del_usuario(usuario).isoformat(), datetime.utcnow(), []
    for a in citas:
        es_triage = bool(a.closer) and a.closer.role == 'triage'
        if es_triage and not triage_seguir_service.es_de_la_bandeja(a):
            continue
        tipo = Seguimientos._effective_tipo(a, has_sale=a.client_id in con_venta)
        if tipo in TIPOS:
            filas.append(_fila(a, tipo, es_triage, hoy, ahora))
    ids = [f['id'] for f in filas]
    objeciones, tipos = objeciones_service.vigentes(ids) if ids else ({}, {})
    for f in filas:
        f.update(objecion=(objeciones.get(f['id']) or {}).get('texto'), objecion_tipo=tipos.get(f['id']))
    clientes = protocolo_fuentes._clientes(f['client_id'] for f in filas).values()
    protocolo_fuentes._con_contexto(filas, protocolo_fuentes._formulario(clientes))
    return filas


def accion(a, datos, usuario):
    """Lo que se resuelve desde la fila (`triage_seguir_service.accion`: no respondió, más adelante, no le interesa,
    agendó y deshacer), también para el closer. Devuelve {antes, texto, caso}: `caso` es null si salió de la lista."""
    # Sin tipo guardado, la acción lo daría por «sin tomar»: se deja el que ya se estaba mostrando.
    if not a.seguimiento_tipo and datos.get('accion') != 'deshacer':
        a.seguimiento_tipo = Seguimientos._effective_tipo(a)
    hecho = triage_seguir_service.accion(a, datos, usuario)
    if a.seguimiento_realizado:
        return {**hecho, 'caso': None}
    es_triage = bool(a.closer) and a.closer.role == 'triage'
    fila = _fila(a, Seguimientos._effective_tipo(a), es_triage, hoy_del_usuario(usuario).isoformat(), datetime.utcnow())
    return {**hecho, 'caso': fila}


def marcar_objecion(ids, tipo, usuario):
    """Marca si la objeción fue logística o de miedo en esas agendas (sin commit). Devuelve las marcadas."""
    q = Appointment.query.filter(Appointment.id.in_(ids))
    marcadas = []
    for a in q:
        objeciones_service.clasificar(a, tipo, usuario)
        marcadas.append(a.id)
    return marcadas
