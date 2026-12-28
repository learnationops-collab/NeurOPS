"""Los avisos al equipo: una sola puerta, `avisar` (docs/plan_notas_avisos_settings.md §2.2 y §2.3).

Un aviso es una fila de `notifications` con su destinatario como `target_type` + `target`: 'user' (id),
'rol' (nombre del rol) o 'grupo' (lista de ids). Quién lo leyó va en `leido_por`.

`TIPOS` es el catálogo: el rótulo, los canales por defecto y si es obligatorio. Cada usuario elige sus
canales por tipo en su configuración (`user_settings`, clave 'avisos'); lo obligatorio no se apaga.
Por ahora el único canal es la campanita ('centro'); WhatsApp entra en la etapa 4. Los avisos a los
canales de Discord (agenda nueva, reporte del setter) no son avisos a una persona: siguen aparte.
"""
from datetime import datetime, timedelta

from sqlalchemy.orm import load_only
from sqlalchemy.orm.attributes import flag_modified

from app import db
from app.models import Notification

TIPOS = {
    'nota': {'rotulo': 'Notas sobre tus leads', 'canales': ['centro'], 'obligatorio': False},
    'aviso': {'rotulo': 'Avisos de un compañero', 'canales': ['centro'], 'obligatorio': False},
    'agenda_nueva': {'rotulo': 'Agenda nueva', 'canales': ['centro'], 'obligatorio': True},
    'agenda_reprogramada': {'rotulo': 'Agenda reprogramada', 'canales': ['centro'], 'obligatorio': True},
    'agenda_confirmada': {'rotulo': 'El lead confirmó su agenda', 'canales': ['centro'], 'obligatorio': False},
    'sesion_adicional': {'rotulo': 'Sesión adicional de un lead que ya tenía agenda', 'canales': ['centro'],
                         'obligatorio': True},
    'momentum_nueva': {'rotulo': 'Momentum nueva', 'canales': ['centro'], 'obligatorio': False},
    'agenda_desplazada': {'rotulo': 'Agenda C/D desplazada por un lead A o B', 'canales': ['centro'],
                          'obligatorio': True},
    'agenda_superpuesta': {'rotulo': 'Una agenda movida en Google quedó encima de otra', 'canales': ['centro'],
                           'obligatorio': True},
    'agenda_sin_evento': {'rotulo': 'Agenda sin evento de Google Calendar', 'canales': ['centro'],
                          'obligatorio': True},
    'google_desconectado': {'rotulo': 'Google Calendar desconectado', 'canales': ['centro'], 'obligatorio': True},
    'closer_sin_resolver': {'rotulo': 'Agenda con un closer que no existe', 'canales': ['centro'],
                            'obligatorio': False},
    'chat_mencion': {'rotulo': 'Te etiquetaron en el chat del equipo', 'canales': ['centro'], 'obligatorio': False},
    'chat_directa': {'rotulo': 'Te escribieron directo en el chat del equipo', 'canales': ['centro'], 'obligatorio': False},
    'pedido_actualizacion': {'rotulo': 'Te piden una actualización', 'canales': ['centro'], 'obligatorio': True},
    'tarea_sales_max': {'rotulo': 'Te sumaron una tarea en Sales Maximization', 'canales': ['centro'], 'obligatorio': False},
    'taller_mensaje_grupo': {'rotulo': 'Toca un mensaje al grupo del taller', 'canales': ['centro'],
                             'obligatorio': False},
    'taller_alerta': {'rotulo': 'Al taller le falta algo (grupos, landing, campaña, anuncio sin embudo)',
                      'canales': ['centro'], 'obligatorio': False},
    'taller_respuesta': {'rotulo': 'Un lead contestó la invitación al taller sin pedir acceso',
                         'canales': ['centro'], 'obligatorio': False},
    'respuesta_actualizacion': {'rotulo': 'Respondieron tu pedido de actualización', 'canales': ['centro'],
                                'obligatorio': True},
}
TARGETS = ('user', 'rol', 'grupo')
# Lo que la campanita mira hacia atrás: un aviso de hace más de tres meses ya no se va a leer.
VENTANA = timedelta(days=90)


def canales_de(user_id, tipo):
    from app.services import user_settings_service

    catalogo = TIPOS[tipo]
    if catalogo['obligatorio']:
        return list(catalogo['canales'])
    elegidos = (user_settings_service.leer(user_id, 'avisos') or {}).get(tipo)
    return list(catalogo['canales'] if elegidos is None else elegidos)


def destino(roles=(), ids=()):
    """(target_type, target) para «estos roles y estas personas»: un solo rol o una sola persona van como
    tales; una mezcla se resuelve a la lista de ids de hoy ('grupo')."""
    from app.models import User

    ids = sorted({int(i) for i in ids if i is not None})
    if not ids and len(roles) == 1:
        return 'rol', roles[0]
    if len(ids) == 1 and not roles:
        return 'user', ids[0]
    if roles:
        ids = sorted(set(ids) | {u.id for u in User.query.filter_by(is_active=True)
                                 if any(u.tiene_rol(r) for r in roles)})
    return 'grupo', ids


def avisar(tipo, target_type, target, asunto, descripcion='', origen=None, origen_id=None,
           person_uuid=None, payload=None):
    """Crea el aviso (sin commit: va en la transacción de quien avisa). Un aviso a una sola persona que
    apagó la campanita para ese tipo no se guarda; a un rol o grupo se filtra al leer."""
    if tipo not in TIPOS:
        raise KeyError(f'Tipo de aviso desconocido: {tipo}')
    if target_type not in TARGETS:
        raise ValueError(f'Destinatario desconocido: {target_type}')
    if target_type == 'user' and 'centro' not in canales_de(int(target), tipo):
        return None
    aviso = Notification(tipo=tipo, target_type=target_type, target=target, asunto=asunto[:100],
                         descripcion=descripcion or '', origen=origen, origen_id=origen_id,
                         person_uuid=person_uuid, payload=payload, leido_por=[])
    db.session.add(aviso)
    return aviso


def _es_para(aviso, usuario):
    if aviso.target_type == 'user':
        return str(aviso.target) == str(usuario.id)
    if aviso.target_type == 'rol':
        return usuario.tiene_rol(aviso.target) and (not usuario.created_at or aviso.created_at >= usuario.created_at)
    if aviso.target_type == 'grupo':
        return usuario.id in [int(x) for x in (aviso.target or [])]
    return False


def de(usuario, tipo=None, desde=None, liviano=False):
    """Los avisos de este usuario (de los tipos que no apagó), del más nuevo al más viejo. Sus preferencias se leen
    una vez por tipo, no una por aviso (ADR-W607). `liviano`: solo lo que hace falta para contarlos."""
    q = Notification.query.filter(Notification.target_type.isnot(None))
    if liviano:
        q = q.options(load_only(Notification.tipo, Notification.target_type, Notification.target,
                                Notification.created_at, Notification.leido_por))
    if tipo:
        q = q.filter(Notification.tipo == tipo)
    q = q.filter(Notification.created_at >= (desde or datetime.utcnow() - VENTANA))
    en_centro = {}

    def al_centro(t):
        if t not in en_centro:
            en_centro[t] = 'centro' in canales_de(usuario.id, t)
        return en_centro[t]
    return [a for a in q.order_by(Notification.created_at.desc()).all()
            if a.tipo in TIPOS and _es_para(a, usuario) and al_centro(a.tipo)]


def leido(aviso, usuario):
    return usuario.id in (aviso.leido_por or [])


def sin_leer(usuario, tipo=None):
    return [a for a in de(usuario, tipo) if not leido(a, usuario)]


def cuantos_sin_leer(usuario):
    """El número de la campanita, sin traer el texto de cada aviso."""
    return sum(1 for a in de(usuario, liviano=True) if not leido(a, usuario))


def marcar(avisos, usuario):
    """Marca como leídos esos avisos para este usuario. Hace commit."""
    cambio = False
    for a in avisos:
        if not leido(a, usuario):
            a.leido_por = [*(a.leido_por or []), usuario.id]
            flag_modified(a, 'leido_por')
            cambio = True
    if cambio:
        db.session.commit()


def a_dict(aviso, usuario):
    return {'id': aviso.id, 'tipo': aviso.tipo, 'rotulo': TIPOS[aviso.tipo]['rotulo'], 'asunto': aviso.asunto,
            'descripcion': aviso.descripcion, 'origen': aviso.origen, 'origen_id': aviso.origen_id,
            'person_uuid': aviso.person_uuid, 'payload': aviso.payload, 'leido': leido(aviso, usuario),
            'created_at': aviso.created_at.isoformat() + 'Z' if aviso.created_at else None}


def marcar_leidos(usuario, person_uuid, tipo='nota'):
    """Marca como leídos los avisos de ese tipo sobre esa persona (al abrir su ficha). Hace commit."""
    if person_uuid:
        marcar([a for a in sin_leer(usuario, tipo) if a.person_uuid == person_uuid], usuario)


def personas_con_notas_sin_leer(usuario):
    """Los `person_uuid` con notas sin leer: el punto del mazo."""
    return {a.person_uuid for a in sin_leer(usuario, 'nota') if a.person_uuid}


def clientes_con_notas_sin_leer(usuario):
    """Los ids de cliente con notas sin leer, para las pantallas que todavía marcan por cliente."""
    from app.models import Client

    personas = personas_con_notas_sin_leer(usuario)
    if not personas:
        return set()
    return {c.id for c in Client.query.filter(Client.person_uuid.in_(personas)).with_entities(Client.id)}


def compartidos(usuario):
    """Los leads sobre los que alguien nombró a este usuario con «@» en una nota (un aviso `nota` a un grupo),
    una fila por lead, del más nuevo al más viejo. Sean o no suyos: el lead se comparte para que conteste."""
    from app.models import Client, LeadEventLog

    avisos = [a for a in de(usuario, 'nota') if a.target_type == 'grupo' and a.person_uuid]
    por_lead = {}
    for a in avisos:
        fila = por_lead.setdefault(a.person_uuid, {'aviso': a, 'sin_leer': False})
        fila['sin_leer'] = fila['sin_leer'] or not leido(a, usuario)
    if not por_lead:
        return []
    entradas = {e.id: e for e in LeadEventLog.query.filter(
        LeadEventLog.id.in_([f['aviso'].origen_id for f in por_lead.values() if f['aviso'].origen == 'log'] or [0]))}
    clientes = {c.person_uuid: c for c in Client.query.filter(Client.person_uuid.in_(list(por_lead)))}
    salida = []
    for uuid, f in por_lead.items():
        a = f['aviso']
        entrada = entradas.get(a.origen_id) if a.origen == 'log' else None
        cliente = clientes.get(uuid)
        salida.append({'person_uuid': uuid, 'client_id': cliente.id if cliente else None,
                       'nombre': cliente.full_name if cliente else None,
                       'de': entrada.user.username if entrada and entrada.user else None,
                       'texto': (entrada.description if entrada else a.descripcion or '')[:200],
                       'cuando': a.created_at.isoformat() + 'Z' if a.created_at else None, 'sin_leer': f['sin_leer']})
    return salida


def destinatarios_de_log(log_ids):
    """{id de la entrada del log: [nombres de a quién se le avisó]}, para el «notificados» del hilo."""
    from app.models import User

    if not log_ids:
        return {}
    avisos = Notification.query.filter(Notification.origen == 'log', Notification.origen_id.in_(log_ids)).all()
    ids = set()
    for a in avisos:
        if a.target_type == 'user':
            ids.add(int(a.target))
        elif a.target_type == 'grupo':
            ids |= {int(x) for x in a.target or []}
    nombres = {u.id: u.username for u in User.query.filter(User.id.in_(ids))} if ids else {}
    salida = {}
    for a in avisos:
        if a.target_type == 'rol':
            quienes = [f'{a.target}s']
        else:
            quienes = [nombres[int(i)] for i in ([int(a.target)] if a.target_type == 'user' else a.target or [])
                       if int(i) in nombres]
        salida.setdefault(a.origen_id, []).extend(quienes)
    return salida
