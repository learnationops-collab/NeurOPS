"""El aviso de cada venta o cobro registrado (ADR-W121): a #wins siempre y a #onboardings (su tarjeta, onboarding.py) si entra un alumno
nuevo (pago completo, primer pago o seña).

Reemplaza al flujo «New Sales» de n8n (sus avisos a Discord, el WhatsApp interno y la página de Notion). Sale de
SheetsService.post_to_sheets, con el mismo interruptor que el webhook de n8n (`enviar_webhook`): una
corrección que no reenvía no avisa.

Se arma en un hilo cuando termina la request: el plan de cuotas se guarda ahí mismo, después del pago y de la hoja
de Google, que puede tardar 30 s. Con una espera fija la tarjeta salía con el plan anterior (ADR-W710).
"""
import threading
import time

from flask import after_this_request, current_app, has_request_context

from app import db
from app.services.discord_avisos import onboarding
from app.services.discord_avisos.tarjeta import Aviso, avisar, corto
from app.services.discord_avisos.venta_tarjeta import (SELLO, agenda, cuentas, fuente, linea_de_pagos, persona, plata,
                                                        segmento, titulo_del_plan, triage_de)

ESPERA = 4  # segundos; solo fuera de una request, donde no hay un final que esperar

# (emoji, título, tono) por tipo canónico de pago (SheetsService.parse_tipo_pago).
TIPOS = {
    'completo': ('💰', 'Venta · pago completo', 'verde'),
    'parcial': ('💰', 'Venta · primer pago', 'verde'),
    'seña': ('🤝', 'Seña', 'amarillo'),
    'cuota': ('💵', 'Cobro de cuota', 'azul'),
    'upsell': ('🚀', 'Upsell', 'verde'),
    'renovacion': ('🔁', 'Renovación', 'verde'),
}
ESTADOS = {'Pendiente': 'amarillo', 'Cancelada': 'rojo'}
ALUMNO_NUEVO = ('completo', 'parcial', 'seña')


def _persona(nombre):
    """El usuario de Work con ese nombre (el setter de la venta viene como texto); None si no es una persona (VSL, Referido…)."""
    from app.models import User

    if not nombre:
        return None
    return User.query.filter(db.func.lower(User.username) == nombre.strip().lower()).first()


def armar(pago, convirtio_sena=False):
    """El Aviso de un FinancialSale ya guardado, con su tarjeta (venta.html, venta_tarjeta.py): el sello del tipo de
    pago, lo que entró y por dónde, cuánto del total lleva pagado, la línea de cuotas que vienen y quién la trajo
    (closer, setter, triage, fuente). Se etiqueta a los tres (Mario, 07/12/2026)."""
    from app.models import User
    from app.services.closer_service import PROGRAM_LABELS
    from app.services.discord_avisos.resultado import ZONA_EQUIPO
    from app.services.discord_avisos.reporte_llamada import _setter_de, links_de_llamada
    from app.services.sheets_service import SheetsService

    programa, tipo = SheetsService.parse_tipo_pago(pago.tipo_pago)
    emoji, titulo, tono = TIPOS.get(tipo, ('💰', 'Pago registrado', 'verde'))
    tono = ESTADOS.get(pago.estado, tono)
    contacto = pago.contacto()
    closer = User.query.filter(db.func.lower(User.email) == (pago.email_vendedor or '').lower()).first() \
        if pago.email_vendedor else None
    c = cuentas(pago)
    venta, cuotas, saldo = c['venta'], c['cuotas'], c['saldo']
    ap = agenda(pago, venta)
    setter = _persona(pago.setter) or _persona(venta.setter if venta else None) or (_setter_de(ap) if ap else None)
    triage = triage_de(ap)
    if closer is None and ap is not None:
        closer = ap.closer
    # Sin setter de Work, el texto (VSL, Referido…) es lo único que dice de dónde vino.
    origen_texto = pago.setter if pago.setter and not _persona(pago.setter) else None
    de_donde = fuente(ap, setter, origen_texto)
    programa_nombre = PROGRAM_LABELS.get(programa, programa) if programa else ''

    chips = [{'marca': programa, 'texto': programa_nombre}] if programa else []
    cajas = [{'titulo': 'Ingresó', 'valor': plata(pago.monto), 'sub': pago.metodo_pago or '', 'color': 'verde', 'icono': 'dinero'}]
    if saldo:
        cajas.append({'titulo': 'Saldo', 'valor': plata(saldo), 'sub': titulo_del_plan(cuotas, ZONA_EQUIPO) or 'por cobrar',
                      'color': 'rojo', 'icono': 'cal'})
    nota = corto(pago.segundo_pago, 140) if not cuotas and pago.segundo_pago and saldo != 0 else ''
    tiles = [{'icono': 'embudo', 'titulo': 'Fuente', 'sub': de_donde}]
    if nota:
        tiles.append({'icono': 'cal', 'titulo': 'Segundo pago', 'sub': nota})
    if pago.examen:
        tiles.append({'icono': 'meta', 'titulo': 'Examen', 'sub': corto(pago.examen, 140)})

    icono, sello, dice = SELLO.get(tipo, ('dinero', 'Pago', 'Ingresó'))
    total, pagado = c['total'], c['pagado']
    pct = min(100, round(100 * pagado / total)) if total and pagado is not None else None
    extra = {
        # El tipo canónico, para que el chat de la Academia elija color, forma y festejo (x-chat.venta-card, ADR-W505).
        'tipo': tipo or '',
        'sello': {'icono': icono, 'texto': sello},
        'programa': programa_nombre,
        'convirtio': convirtio_sena,
        'ingreso': {'rotulo': dice, 'monto': plata(pago.monto), 'metodo': pago.metodo_pago or '',
                    'n': round(float(pago.monto or 0))},
        # pct_hoy: cuánto del total es este pago (lo demás pagado ya estaba), para partir la barra en el chat.
        'avance': {'total': plata(total), 'pct': pct, 'pagado': plata(pagado), 'falta': plata(saldo or 0),
                   'pct_hoy': min(pct, round(100 * float(pago.monto or 0) / total))} if pct is not None else None,
        'plan': {'titulo': titulo_del_plan(cuotas, ZONA_EQUIPO), 'nodos': linea_de_pagos(pago, tipo, cuotas, ZONA_EQUIPO)} if cuotas else None,
        'nota': nota,
        'examen': corto(pago.examen, 90) if pago.examen else '',
        'personas': [p for p in (persona('Closer', closer, 'persona', '#ff3fa4', 'Sin closer'),
                                 persona('Setter', setter, 'persona', '#4e8bd8', 'Sin setter'),
                                 persona('Triage', triage, 'escudo', '#2fbf8f'),
                                 {'rol': 'Fuente', 'nombre': de_donde, 'icono': 'embudo', 'color': '#d9a441', 'vacio': False}) if p],
        'segmento': segmento(ap),
        # La grabación de la llamada que cerró (Marlon, 19/12/2026, ADR-W619).
        'llamada': links_de_llamada(ap),
    }
    menciones = [u.discord_id for u in (closer, setter, triage) if u and u.discord_id]
    # En Ágora se etiqueta por cuenta (llegue o no por Discord): closer, setter, triage y la dirección comercial,
    # que sigue todas las ventas (Mario, 10/12/2026, ADR-W509).
    direccion = User.query.filter(User.role == 'director_comercial', User.is_active.is_(True)).all()
    correos = [u.email for u in (closer, setter, triage, *direccion) if u is not None and u.email]
    return Aviso(emoji=emoji, titulo=titulo, nombre=contacto.get('nombre_cliente') or 'Cliente',
                 evento=f"{titulo} · {plata(pago.monto)}" + (f" por {pago.metodo_pago}" if pago.metodo_pago else ''),
                 # «Completada» parecía «pago completo»: el estado solo va si es otro (Pendiente, Cancelada).
                 estado=pago.estado if pago.estado in ESTADOS else '', tono=tono, chips=chips, cajas=cajas, tiles=tiles,
                 pie=f'Venta · pago #{pago.id}', menciones=menciones, correos=correos, plantilla='venta', extra=extra)


def canales(pago):
    """#wins siempre (las ventas no van a #📋-reportes: Mario, 07/12/2026, ADR-W411); #onboardings, solo si entra
    un alumno nuevo (pago completo, primer pago o seña), como hacía n8n."""
    from app.services.sheets_service import SheetsService

    _, tipo = SheetsService.parse_tipo_pago(pago.tipo_pago)
    return ['wins', 'onboarding'] if tipo in ALUMNO_NUEVO else ['wins']


def avisar_pago(pago_id, convirtio_sena=False):
    """Avisa el pago `pago_id` en un hilo, cuando la request ya guardó todo. Nunca lanza."""
    app = current_app._get_current_object()
    al_terminar = has_request_context() and not app.testing

    def correr():
        with app.app_context():
            try:
                from app.models import FinancialSale

                if not app.testing and not al_terminar:
                    time.sleep(ESPERA)
                pago = db.session.get(FinancialSale, pago_id)
                if pago:
                    for canal in canales(pago):
                        # #onboardings lleva lo educativo, no la plata (onboarding.py, ADR-W195).
                        aviso = onboarding.armar(pago) if canal == 'onboarding' else armar(pago, convirtio_sena)
                        avisar(canal, aviso, etiqueta='VENTA', en_hilo=False)
            except Exception as e:  # noqa: BLE001
                app.logger.error(f'[VENTA] No se pudo avisar el pago #{pago_id} a Discord: {e}')
            finally:
                db.session.remove()

    hilo = threading.Thread(target=correr, daemon=True, name='discord-venta')
    if app.testing:
        correr()
    elif al_terminar:
        @after_this_request
        def arrancar(respuesta):
            hilo.start()
            return respuesta
    else:
        hilo.start()
