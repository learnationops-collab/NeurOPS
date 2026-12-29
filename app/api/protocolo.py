"""/api/protocolo/<cual>: Cash Protocol (`cash`), Installments Protocol (`cuotas`: cuotas vencidas y señas) y Adelantos y
upsells (`adelantos`), ADR-W669 y ADR-W693.

  · GET  /casos?meses=12&alcance=todas   → {casos, personas, puede_todas, alcance, motivos, max_seguimientos}
  · GET  /casos/<client_id>              → {historial, notas, formulario}: lo que se ve al abrir a la persona.
  · POST /accion                         → {client_ids, accion, motivo?, nota?, cola?, agendas?: {client_id: appt_id}}
                                           marca un paso en una o varias personas → {casos, eventos}. `cola`: en qué
                                           sección se marcó (`calls` o `viejos`), para medir el trabajo de cada una.
  · POST /asignar                        → {client_ids, persona_id}: pasa personas a la lista de alguien (null las
                                           suelta) → {casos: [{id, asignado_id}]}
  · POST /objecion                       → {client_ids, tipo, agendas?}: si la objeción fue logística o de miedo
                                           (null la deja sin tipo) → {casos: [{id, objecion_tipo}]}
  · POST /deshacer                       → {evento_id}: borra el paso recién marcado → {caso}
  · POST /casos/<client_id>/nota         → {texto, appointment_id?}: una nota en el hilo de la persona.
  · POST /casos/<client_id>/agendar      → {fecha (UTC), closer_id, appointment_id}: otra llamada por Thalamus
                                           (la misma de la ficha) y el paso «agendó» → {caso, agenda}

Entra cualquiera del equipo con cuenta en Work y ve la lista completa (ADR-W672); «Mías» la acota a lo propio.
"""
from flask import Blueprint, jsonify, request
from flask_login import current_user

from app import db
from app.models import Appointment, Client, User
from app.services import protocolo_casos as pc
from app.services import protocolo_fuentes as fuentes

bp = Blueprint('protocolo', __name__)
A_MANO = ('contactado', 'contacto', 'seguimiento', 'respondio', 'rechazo', 'acepto', 'apago', 'reabrio')
TOPE_LOTE = 300


@bp.before_request
def _con_sesion():
    """Todo el equipo entra (ADR-W672): alcanza con tener sesión en Work."""
    if not current_user.is_authenticated:
        return jsonify({'error': 'Authentication required'}), 401
    return None


@bp.url_value_preprocessor
def _cual(_endpoint, valores):
    if valores and valores.get('protocolo') not in pc.PROTOCOLOS:
        valores['protocolo'] = None


def _ve_al_equipo():
    """Cualquiera ve la lista completa (ADR-W672)."""
    return True


def _no_existe():
    return jsonify({'message': 'Ese protocolo no existe.'}), 404


def _estados(protocolo, client_ids):
    """La etapa de cada uno según los eventos, sin releer la fuente y en una sola consulta: lo que la pantalla
    necesita después de marcar un paso (el cash y la llamada futura los conserva ella)."""
    todos = pc.eventos_de(protocolo, client_ids) if client_ids else {}
    salida = []
    for cid in client_ids:
        eventos = todos.get(cid, ())
        e = pc.cerrar_estado(pc.estado_de(eventos), grupo=pc.termina_en_grupo(protocolo))
        e.pop('cash')
        e['id'] = cid
        e['eventos'] = [[ev['tipo'], ev['t'].isoformat() + 'Z', ev['por']] for ev in eventos]
        salida.append(e)
    return salida


def _estado_solo(protocolo, client_id):
    return _estados(protocolo, [client_id])[0]


@bp.route('/<protocolo>/casos', methods=['GET'])
def casos(protocolo):
    if not protocolo:
        return _no_existe()
    try:
        meses = int(request.args.get('meses', 12))
    except ValueError:
        meses = 12
    if meses not in fuentes.PERIODOS_CASH:
        meses = 12
    todas = _ve_al_equipo() and request.args.get('alcance') != 'mias'
    filas = fuentes.casos(protocolo, current_user, meses=meses,
                          closer_id=None if todas else current_user.id, ver_todas=todas,
                          fresco=request.args.get('fresco') == '1')
    equipo = {u.id for u in pc.reparto(protocolo)} | {f['asignado_id'] for f in filas if f['asignado_id']} | {current_user.id}
    ids = equipo | {f.get('closer_id') for f in filas} | {f.get('responsable_id') for f in filas} | {
        ev[2] for f in filas for ev in f['eventos']}
    personas = {u.id: u.username for u in User.query.filter(User.id.in_([i for i in ids if i]))} if ids else {}
    # Cash Protocol mide su cash con las agendas de su propio link de Thalamus (ADR-W677).
    propio = {'link': pc.link_de_agenda(), 'agendas': pc.agendas_del_link()} if protocolo == 'cash' else {}
    return jsonify({'casos': filas, 'personas': personas, 'puede_todas': _ve_al_equipo(), **propio,
                    'equipo': sorted(equipo, key=lambda i: personas.get(i, '').lower()),
                    'alcance': 'todas' if todas else 'mias', 'yo': current_user.id,
                    'motivos': pc.MOTIVOS_APAGADO, 'max_seguimientos': pc.MAX_SEGUIMIENTOS, 'meses': meses})


@bp.route('/<protocolo>/casos/<int:client_id>', methods=['GET'])
def caso(protocolo, client_id):
    if not protocolo:
        return _no_existe()
    cliente = db.session.get(Client, client_id)
    if cliente is None:
        return jsonify({'message': 'No se encontró a esa persona.'}), 404
    from app.services import ficha_lead_secciones, lead_log_service

    cita = fuentes.ancla_de(protocolo, cliente, request.args.get('appointment_id'))
    notas = [{'id': n.id, 'texto': n.description, 'por': n.user.username if n.user else 'Sistema',
              't': n.created_at.isoformat() + 'Z' if n.created_at else None}
             for n in reversed(lead_log_service.notas_de(cliente.person_uuid))][:30]
    formulario = ficha_lead_secciones.formulario(cliente, cita)
    return jsonify({'historial': pc.historial(protocolo, client_id), 'notas': notas,
                    'formulario': formulario.get('respuestas') or [], 'appointment_id': cita.id if cita else None})


@bp.route('/<protocolo>/accion', methods=['POST'])
def accion(protocolo):
    if not protocolo:
        return _no_existe()
    datos = request.get_json(silent=True) or {}
    cual = datos.get('accion')
    ids = [int(i) for i in (datos.get('client_ids') or []) if str(i).isdigit()][:TOPE_LOTE]
    if cual not in A_MANO or not ids:
        return jsonify({'message': 'Falta a quién o qué paso marcar.'}), 400
    motivo = datos.get('motivo') if datos.get('motivo') in pc.MOTIVOS_APAGADO else None
    if cual == 'apago' and not motivo:
        return jsonify({'message': 'Elegí por qué se apaga.'}), 400
    nota = (datos.get('nota') or '').strip()[:500] or None
    cola = datos.get('cola') if protocolo == 'cash' and datos.get('cola') in pc.COLAS_DE_CALLS else None
    extra = {k: v for k, v in (('motivo', motivo), ('cola', cola)) if v}
    agendas = datos.get('agendas') or {}
    previos = pc.eventos_de(protocolo, ids)
    clientes = fuentes._clientes(ids)
    entradas = []
    for cid in ids:
        cliente = clientes.get(cid)
        if cliente is None:
            continue
        cita = fuentes.ancla_de(protocolo, cliente, agendas.get(str(cid)))
        n = pc.estado_de(previos.get(cid, ()))['contactos'] + 1
        entradas.append(pc.registrar(protocolo, cliente, cual, current_user, appointment_id=cita.id if cita else None,
                                     nota=nota, payload=extra, n=n))
    db.session.commit()
    return jsonify({'casos': _estados(protocolo, [e.origen_id for e in entradas]),
                    'eventos': [e.id for e in entradas]})


@bp.route('/<protocolo>/asignar', methods=['POST'])
def asignar(protocolo):
    if not protocolo:
        return _no_existe()
    datos = request.get_json(silent=True) or {}
    ids = [int(i) for i in (datos.get('client_ids') or []) if str(i).isdigit()][:TOPE_LOTE]
    persona = None
    if datos.get('persona_id') is not None:
        persona = db.session.get(User, int(datos['persona_id'])) if str(datos['persona_id']).isdigit() else None
        if persona is None or not persona.is_active:
            return jsonify({'message': 'Esa persona no tiene una cuenta activa.'}), 400
    clientes = fuentes._clientes(ids)
    if not clientes:
        return jsonify({'message': 'Falta a quién asignar.'}), 400
    for cliente in clientes.values():
        pc.asignar(protocolo, cliente, persona, current_user)
    db.session.commit()
    return jsonify({'casos': [{'id': cid, 'asignado_id': persona.id if persona else None} for cid in clientes]})


@bp.route('/<protocolo>/objecion', methods=['POST'])
def objecion(protocolo):
    if protocolo != 'cash':
        return _no_existe()
    from app.services import objeciones_service

    datos = request.get_json(silent=True) or {}
    ids = [int(i) for i in (datos.get('client_ids') or []) if str(i).isdigit()][:TOPE_LOTE]
    tipo = datos.get('tipo')
    if not ids or (tipo is not None and tipo not in objeciones_service.CLAVES):
        return jsonify({'message': 'Falta a quién o qué objeción marcar.'}), 400
    agendas = datos.get('agendas') or {}
    pedidas = {cid: int(agendas[str(cid)]) for cid in ids if str(agendas.get(str(cid)) or '').isdigit()}
    citas = {a.id: a for a in Appointment.query.filter(Appointment.id.in_(pedidas.values()))} if pedidas else {}
    marcadas = []
    for cid, cliente in fuentes._clientes(ids).items():
        # La agenda puede colgar de otra ficha de la misma persona.
        cita = citas.get(pedidas.get(cid))
        if cita is None or not (cita.client_id == cid or (cliente.person_uuid and cita.person_uuid == cliente.person_uuid)):
            cita = fuentes.ancla_de(protocolo, cliente)
        if cita is None:
            continue
        objeciones_service.clasificar(cita, tipo, current_user)
        marcadas.append(cid)
    if not marcadas:
        return jsonify({'message': 'Esa persona no tiene una llamada a la que marcarle la objeción.'}), 400
    db.session.commit()
    return jsonify({'casos': [{'id': cid, 'objecion_tipo': tipo} for cid in marcadas]})


@bp.route('/<protocolo>/deshacer', methods=['POST'])
def deshacer(protocolo):
    if not protocolo:
        return _no_existe()
    ids = (request.get_json(silent=True) or {}).get('eventos') or []
    vueltos = [cid for cid in (pc.deshacer(protocolo, int(i), current_user) for i in ids[:TOPE_LOTE]) if cid]
    db.session.commit()
    if not vueltos:
        return jsonify({'message': 'Ya no se puede deshacer: alguien marcó otro paso después.'}), 409
    return jsonify({'casos': _estados(protocolo, vueltos)})


@bp.route('/<protocolo>/casos/<int:client_id>/nota', methods=['POST'])
def nota(protocolo, client_id):
    if not protocolo:
        return _no_existe()
    datos = request.get_json(silent=True) or {}
    texto = (datos.get('texto') or '').strip()
    cliente = db.session.get(Client, client_id)
    if cliente is None or not texto:
        return jsonify({'message': 'Escribí la nota.'}), 400
    from app.services import lead_log_service

    cita = fuentes.ancla_de(protocolo, cliente, datos.get('appointment_id'))
    entrada = lead_log_service.nota(texto[:2000], current_user, appt=cita, cliente=cliente,
                                    payload={'protocolo': protocolo})
    db.session.commit()
    return jsonify({'nota': {'id': entrada.id, 'texto': entrada.description, 'por': current_user.username,
                             't': entrada.created_at.isoformat() + 'Z'}}), 201


@bp.route('/<protocolo>/casos/<int:client_id>/agendar', methods=['POST'])
def agendar(protocolo, client_id):
    if not protocolo:
        return _no_existe()
    datos = request.get_json(silent=True) or {}
    cliente = db.session.get(Client, client_id)
    cita = fuentes.ancla_de(protocolo, cliente, datos.get('appointment_id')) if cliente else None
    if cita is None:
        return jsonify({'message': 'Esta persona no tiene una agenda desde la que agendarle.'}), 400
    from app.agendas_v2 import a_triage
    from app.services import ficha_acciones_service as acciones
    from app.services.ficha_lead_service import permisos_de

    if not permisos_de(current_user, cita)['confirmar']:
        return jsonify({'message': 'Tu rol no puede agendar llamadas.'}), 403
    closer = db.session.get(User, int(datos['closer_id'])) if str(datos.get('closer_id') or '').isdigit() else None
    try:
        # La sesión de quien la toma: los horarios libres se calcularon con ella, no con la de la agenda vieja.
        nueva = acciones.crear_agenda(cita, {
            'fecha': datos.get('fecha'), 'closer_id': closer.id if closer else None,
            'fuente': cita.origin or pc.NOMBRES[protocolo],
            'sesion': a_triage.sesion_propia_de(closer) if closer else None}, current_user)
    except acciones.ErrorDeAccion as e:
        return jsonify({'message': str(e)}), 400
    pc.registrar(protocolo, cliente, 'agendo', current_user, appointment_id=cita.id,
                 payload={'id': nueva['id'], 'fecha': nueva['fecha'], 'closer': closer.username if closer else None})
    db.session.commit()
    return jsonify({'caso': _estado_solo(protocolo, client_id), 'agenda': nueva}), 201

