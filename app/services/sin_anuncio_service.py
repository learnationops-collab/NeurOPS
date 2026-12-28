"""Conflictos › «Sin anuncio» (ADR-W692): las ventas de los últimos `DIAS` días que Marketing no atribuye a ninguna
palabra clave y que no vinieron de un taller, del VSL ni de Fulfillment. Reemplaza a la pantalla /unattributed-leads.

Usa la regla del tablero (`anuncios_service.claves_de_cobros`), así lo que sale de acá es lo que suma en «Setting sin
palabra clave». El caso no se guarda: se calcula, uno por persona. Se guarda (como `Conflicto` de tipo `anuncio`) recién
al decidir: `resuelto` si se le puso el anuncio, `descartado` si no vino de uno, y con eso no vuelve a salir.
Las agendas sin palabra clave no están acá: las completa cada setter en «Mis agendas» (`palabra_clave_service`).
"""
from datetime import datetime, time, timedelta

from app import db
from app.models import Conflicto, FinancialSale, User
from app.services import conflictos_service, lead_log_service, palabra_clave_service, ventas_palabra_clave_service
from app.services.anuncios_service import claves_de_cobros
from app.services.comercial_service import ComercialService, clientes_de_ventas, venta_completada
from app.services.commission_service import cash_neto
from app.services.conflictos_service import ErrorConflicto

TIPO = 'anuncio'
DIAS = 30
BALDES = ('setting', 'sin_procedencia')


def _cobros(filtro):
    return [c for c in FinancialSale.query.filter(filtro).order_by(FinancialSale.date, FinancialSale.id) if venta_completada(c)]


def _persona(cobro):
    return cobro.person_uuid or f'v{cobro.id}'


def _pendientes(usuario):
    """[(primer cobro, monto neto)] de cada persona sin anuncio que ve este usuario, la más nueva primero."""
    from app.services.procedencia_ingresos_service import procedencia_por_venta

    todos = conflictos_service.ve_todos(usuario)
    if not todos and not usuario.tiene_rol('closer'):
        return []
    cobros = _cobros(FinancialSale.date >= datetime.combine(datetime.utcnow().date() - timedelta(days=DIAS), time.min))
    if not todos:
        _, suyos = ComercialService._atribucion_de_ventas(usuario.id)
        cobros = [c for c in cobros if (c.email_vendedor or '').strip().lower() in suyos]
    if not cobros:
        return []
    claves = claves_de_cobros(cobros)
    sin = [c for c in cobros if not claves.get(c.id)]
    baldes = procedencia_por_venta(sin) if sin else {}
    descartadas = {fila.person_uuid or f'v{fila.financial_sale_id}' for fila in Conflicto.query.filter(
        Conflicto.tipo == TIPO, Conflicto.estado == 'descartado')}
    por_persona = {}
    for c in sin:
        if baldes.get(c.id, ('',))[0] in BALDES and _persona(c) not in descartadas:
            por_persona.setdefault(_persona(c), []).append(c)
    casos = [(suyos[0], round(sum(cash_neto(c) for c in suyos), 2)) for suyos in por_persona.values()]
    return sorted(casos, key=lambda x: x[0].date, reverse=True)


def _casos(pendientes):
    """Los pendientes como `Conflicto` sin guardar: se muestran, se cuentan y se cierran igual que los demás."""
    de_quien, _ = ComercialService._atribucion_de_ventas()
    usuarios = {u.username: u for u in User.query.filter(User.username.in_(set(de_quien.values())))} if pendientes else {}
    contactos = FinancialSale.contactos([c for c, _m in pendientes])
    casos = []
    for cobro, monto in pendientes:
        responsable = usuarios.get(de_quien.get((cobro.email_vendedor or '').strip().lower()))
        caso = Conflicto(tipo=TIPO, titulo='Venta sin anuncio', monto=monto, estado='abierto',
                         detalle='Marketing no sabe de qué palabra clave vino esta persona: su venta no suma a ningún anuncio.',
                         person_uuid=cobro.person_uuid, financial_sale_id=cobro.id, sale_id=cobro.sale_id,
                         origen_fecha=cobro.date, origen_texto=(cobro.tipo_pago or 'Venta')[:255],
                         responsable_id=responsable.id if responsable else None)
        # Un objeto sin guardar no carga sus relaciones solo.
        caso.person, caso.responsable = cobro.person, responsable
        casos.append((caso, contactos[cobro.id]))
    return casos


def _fila(caso, contacto):
    return {**conflictos_service.fila(caso), 'id': f'venta-{caso.financial_sale_id}',
            'persona': contacto['nombre_cliente'] or 'Sin nombre'}


def cuenta(usuario):
    return len(_pendientes(usuario))


def filas(usuario):
    return [_fila(*c) for c in _casos(_pendientes(usuario))]


def _buscar(usuario, cobro_id):
    uno = [p for p in _pendientes(usuario) if p[0].id == cobro_id]
    if not uno:
        raise ErrorConflicto('Este caso ya se resolvió.', 404)
    return _casos(uno)[0]


def detalle(usuario, cobro_id):
    """El caso, su historia, las palabras clave para elegir y si hay que pedir el Instagram: sin ficha de cliente, es con
    lo que Marketing encuentra la conversación."""
    caso, contacto = _buscar(usuario, cobro_id)
    cobro = db.session.get(FinancialSale, cobro_id)
    con_ficha = bool(clientes_de_ventas([cobro]).get(cobro.id))
    return {**_fila(caso, contacto), 'historia': conflictos_service.historia(caso),
            'anuncios': palabra_clave_service.anuncios(None, [], {}),
            'pide_instagram': not con_ficha and not palabra_clave_service.normalizar_ig(contacto['instagram'])}


def _guardar(caso, usuario, estado, resolucion):
    caso.estado, caso.resolucion = estado, resolucion
    caso.resuelto_por_id, caso.resuelto_at = usuario.id, datetime.utcnow()
    db.session.add(caso)
    db.session.flush()
    if caso.person_uuid:
        lead_log_service.registrar(caso.person_uuid, 'conflicto', f'Venta sin anuncio: {resolucion}',
                                   user_id=usuario.id, origen='conflicto', origen_id=caso.id)
    db.session.commit()
    return conflictos_service.detalle(caso)


def asignar(usuario, cobro_id, datos):
    """`{ad_id | palabra_clave, instagram?}`: el anuncio va a todos los pagos de la persona, como en «Mis agendas»."""
    caso, _contacto = _buscar(usuario, cobro_id)
    pagos = _cobros(FinancialSale.person_uuid == caso.person_uuid) if caso.person_uuid \
        else [db.session.get(FinancialSale, cobro_id)]
    try:
        hecho = ventas_palabra_clave_service.asignar_a_pagos(
            usuario, f'v{cobro_id}', pagos, clientes_de_ventas(pagos), datos.get('ad_id'), datos.get('palabra_clave'),
            datos.get('instagram'))
    except palabra_clave_service.ErrorDePalabraClave as error:
        raise ErrorConflicto(str(error), error.estado) from None
    return _guardar(caso, usuario, 'resuelto', f"Vino de la palabra clave {hecho['anuncio']['keyword']}.")


def descartar(usuario, cobro_id):
    caso, _contacto = _buscar(usuario, cobro_id)
    return _guardar(caso, usuario, 'descartado', 'No vino de un anuncio.')
