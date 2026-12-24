"""Finanzas: los cobros de Stripe y Hotmart, traídos solos por la API de cada pasarela (24/12/2026, ADR-W639).

Mario: «tiene que traerse constantemente los nuevos datos», el cash después de las comisiones. Hasta acá
los cobros solo entraban subiendo el CSV de cada pasarela, y diciembre estaba vacío porque nadie lo subió.

Cada `MINUTOS` (`reminder_scheduler`) y con «Actualizar» en Procesadores se piden los cobros del período y
se guardan igual que los de un CSV (`conciliacion_service.guardar_carga`), en una sola carga por pasarela
(`AUTOMATICO`), sin repetir lo que ya entró por CSV o a mano. Un cobro devuelto entero se saca, pero solo
si había entrado por acá: lo de un CSV no se toca.

Variables (sin ellas, esa pasarela sigue por CSV):
  · Stripe: `STRIPE_API_KEY`, una clave restringida de solo lectura (Charges, Balance y Customers).
  · Hotmart: `HOTMART_CLIENT_ID` y `HOTMART_CLIENT_SECRET`, y `HOTMART_BASIC` si difiere del que se arma
    con las dos (Herramientas › Credenciales Developers).
"""
import base64
import logging
import os
from datetime import datetime, time, timedelta

import pytz
import requests

from app import db
from app.models import ConciliacionCarga, ConciliacionMovimiento
from app.services import conciliacion_csv as lector
from app.services.conciliacion_service import AUTOMATICO, CENTAVO, UN_INSTANTE, guardar_carga

logger = logging.getLogger(__name__)

MINUTOS = 15
# Los primeros días del mes se vuelve a pedir el anterior: un cobro o una devolución que entró tarde.
DIAS_ATRAS = 10
ESPERA = 30
MAX_PAGINAS = 200

STRIPE = 'https://api.stripe.com/v1/charges'
HOTMART_TOKEN = 'https://api-sec-vlc.hotmart.com/security/oauth/token'
HOTMART_VENTAS = 'https://developers.hotmart.com/payments/api/v1/sales'


class ErrorDePasarela(Exception):
    """La pasarela no respondió, o rechazó la clave. El mensaje se le muestra a quien actualiza."""


def _env(nombre):
    return (os.environ.get(nombre) or '').strip()


def conectada(pasarela):
    if pasarela == 'stripe':
        return bool(_env('STRIPE_API_KEY'))
    return bool(_env('HOTMART_CLIENT_ID') and _env('HOTMART_CLIENT_SECRET'))


def _pedir(nombre, metodo, url, **kw):
    """El JSON de la respuesta. El error no lleva la URL: la del token de Hotmart tiene el secreto."""
    try:
        r = requests.request(metodo, url, timeout=ESPERA, **kw)
    except requests.RequestException as e:
        raise ErrorDePasarela(f'{nombre} no respondió ({type(e).__name__}).') from None
    if r.status_code in (401, 403):
        raise ErrorDePasarela(f'{nombre} rechazó la clave o le falta un permiso ({r.status_code}).')
    if r.status_code >= 400:
        raise ErrorDePasarela(f'{nombre} respondió {r.status_code}.')
    try:
        return r.json()
    except ValueError:
        raise ErrorDePasarela(f'{nombre} respondió algo que no se entiende.') from None


def _hora(segundos):
    """Un instante de la pasarela como hora de `lector.ZONA` sin zona, al segundo, como en el CSV."""
    return (datetime.fromtimestamp(int(segundos), pytz.utc)
            .astimezone(pytz.timezone(lector.ZONA)).replace(tzinfo=None))


def _limites(desde, hasta):
    """El período (dos `date`, inclusive) en segundos: [inicio, fin)."""
    zona = pytz.timezone(lector.ZONA)
    return (int(zona.localize(datetime.combine(desde, time.min)).timestamp()),
            int(zona.localize(datetime.combine(hasta + timedelta(days=1), time.min)).timestamp()))


def _fila(pasarela, cuando, nombre, email, bruto, neto, desconocido=False):
    email = lector.email_normal(email)
    nombre = (nombre or '').strip() or None
    bruto, neto = round(bruto, 2), round(neto, 2)
    return {'fecha': cuando, 'nombre': nombre, 'email': email, 'bruto': bruto,
            'comision': None if desconocido else round(bruto - neto, 2), 'neto': neto,
            'bruto_desconocido': desconocido, 'nota': None,
            'clave': lector.clave_de(pasarela, cuando, email, nombre, bruto)}


# --- Stripe ---------------------------------------------------------------------------------------

def fila_de_stripe(cargo):
    """(fila, motivo): la fila de un cargo, o por qué no se guarda. El bruto, la comisión y el neto son los
    del movimiento de saldo, en la moneda de la cuenta (lo que el CSV llama «Converted Amount»)."""
    if cargo.get('status') != 'succeeded' or not cargo.get('captured'):
        return None, None
    saldo = cargo.get('balance_transaction')
    if not isinstance(saldo, dict):
        return None, 'todavía sin el movimiento de saldo'
    if saldo.get('currency') != 'usd':
        return None, f'saldo en {saldo.get("currency")}, no en dólares'
    datos = cargo.get('billing_details') or {}
    cliente = cargo.get('customer') if isinstance(cargo.get('customer'), dict) else {}
    return _fila('stripe', _hora(cargo['created']), datos.get('name') or cliente.get('name'),
                 cliente.get('email') or datos.get('email') or cargo.get('receipt_email'),
                 saldo['amount'] / 100, saldo['net'] / 100), None


def _de_stripe(desde, hasta):
    """(filas, omitidas, devueltos) de Stripe en el período."""
    inicio, fin = _limites(desde, hasta)
    params = {'limit': 100, 'created[gte]': inicio, 'created[lt]': fin,
              'expand[]': ['data.balance_transaction', 'data.customer']}
    filas, omitidas, devueltos = [], [], []
    for _ in range(MAX_PAGINAS):
        pagina = _pedir('Stripe', 'GET', STRIPE, params=params,
                        headers={'Authorization': f'Bearer {_env("STRIPE_API_KEY")}'})
        cargos = pagina.get('data') or []
        for cargo in cargos:
            fila, motivo = fila_de_stripe(cargo)
            if motivo:
                omitidas.append({'fila': cargo.get('id'), 'motivo': motivo})
            elif fila:
                (devueltos if cargo.get('refunded') else filas).append(fila)
        if not pagina.get('has_more') or not cargos:
            return filas, omitidas, devueltos
        params['starting_after'] = cargos[-1]['id']
    raise ErrorDePasarela('Stripe devolvió demasiadas páginas: actualizá un período más corto.')


# --- Hotmart --------------------------------------------------------------------------------------

def _hotmart_paginas(camino, token, params):
    params = {**params, 'max_results': 50}
    for _ in range(MAX_PAGINAS):
        pagina = _pedir('Hotmart', 'GET', f'{HOTMART_VENTAS}/{camino}', params=params,
                        headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'})
        yield from pagina.get('items') or []
        siguiente = (pagina.get('page_info') or {}).get('next_page_token')
        if not siguiente:
            return
        params['page_token'] = siguiente
    raise ErrorDePasarela('Hotmart devolvió demasiadas páginas: actualizá un período más corto.')


def neto_de_hotmart(item):
    """Lo que recibe la cuenta como productora, en dólares, o None."""
    for c in item.get('commissions') or []:
        valor = c.get('commission') or {}
        moneda = valor.get('currency_value') or valor.get('currency_code')
        if c.get('source') == 'PRODUCER' and moneda == 'USD' and valor.get('value') is not None:
            return float(valor['value'])
    return None


def fila_de_hotmart(venta, neto):
    """La fila de una venta con su neto. El bruto es el precio si está en dólares; si se pagó en otra
    moneda, el neto más la tarifa de Hotmart, y si tampoco se sabe, queda como bruto desconocido."""
    compra, comprador = venta['purchase'], venta.get('buyer') or {}
    precio, tarifa = compra.get('price') or {}, compra.get('hotmart_fee') or {}
    bruto = None
    if precio.get('currency_code') == 'USD' and precio.get('value') is not None:
        bruto = float(precio['value'])
    elif tarifa.get('currency_code') == 'USD' and tarifa.get('total') is not None:
        bruto = neto + float(tarifa['total'])
    desconocido = bruto is None or bruto < neto
    return _fila('hotmart', _hora(compra['order_date'] // 1000), comprador.get('name'), comprador.get('email'),
                 neto if desconocido else bruto, neto, desconocido)


def _de_hotmart(desde, hasta):
    """(filas, omitidas, devueltos) de Hotmart. Sin filtro de estado, solo aprobadas y completas."""
    usuario, secreto = _env('HOTMART_CLIENT_ID'), _env('HOTMART_CLIENT_SECRET')
    basico = _env('HOTMART_BASIC') or base64.b64encode(f'{usuario}:{secreto}'.encode()).decode()
    token = _pedir('Hotmart', 'POST', HOTMART_TOKEN,
                   params={'grant_type': 'client_credentials', 'client_id': usuario, 'client_secret': secreto},
                   headers={'Authorization': f'Basic {basico.removeprefix("Basic ")}',
                            'Content-Type': 'application/json'}).get('access_token')
    if not token:
        raise ErrorDePasarela('Hotmart no dio el permiso de acceso.')
    inicio, fin = _limites(desde, hasta)
    rango = {'start_date': inicio * 1000, 'end_date': fin * 1000 - 1}
    netos = {i.get('transaction'): neto_de_hotmart(i) for i in _hotmart_paginas('commissions', token, rango)}
    filas, omitidas, devueltos = [], [], []
    for venta in _hotmart_paginas('history', token, rango):
        transaccion = venta['purchase'].get('transaction')
        neto = netos.get(transaccion)
        if not neto or neto <= 0:
            omitidas.append({'fila': transaccion, 'motivo': 'sin el neto en dólares'})
            continue
        filas.append(fila_de_hotmart(venta, neto))
    for estado in ('REFUNDED', 'CHARGEBACK'):
        for venta in _hotmart_paginas('history', token, {**rango, 'transaction_status': estado}):
            devueltos.append({'fecha': _hora(venta['purchase']['order_date'] // 1000), 'neto': None,
                              'email': lector.email_normal((venta.get('buyer') or {}).get('email'))})
    return filas, omitidas, devueltos


# --- Guardar --------------------------------------------------------------------------------------

def _carga_automatica(pasarela, crear=False):
    carga = ConciliacionCarga.query.filter_by(pasarela=pasarela, archivo=AUTOMATICO).first()
    if carga is None and crear:
        carga = ConciliacionCarga(pasarela=pasarela, archivo=AUTOMATICO, subido_at=datetime.utcnow())
        db.session.add(carga)
        db.session.commit()
    return carga


def _sacar_devueltos(carga, devueltos):
    """Saca los cobros devueltos enteros que habían entrado por la API: misma hora y mismo neto o correo."""
    sacados = 0
    for d in devueltos:
        for m in ConciliacionMovimiento.query.filter(
                ConciliacionMovimiento.carga_id == carga.id,
                ConciliacionMovimiento.fecha.between(d['fecha'] - UN_INSTANTE, d['fecha'] + UN_INSTANTE)).all():
            mismo_neto = d['neto'] is not None and m.neto is not None and abs(m.neto - d['neto']) < CENTAVO
            if mismo_neto or (d['neto'] is None and d['email'] and m.email == d['email']):
                db.session.delete(m)
                sacados += 1
    return sacados


def sincronizar_una(pasarela, desde, hasta):
    """Trae y guarda los cobros de una pasarela. ErrorDePasarela si no se pudo: no queda nada a medias."""
    filas, omitidas, devueltos = (_de_stripe if pasarela == 'stripe' else _de_hotmart)(desde, hasta)
    carga = _carga_automatica(pasarela, crear=True)
    resumen = guardar_carga({'pasarela': pasarela, 'filas': filas, 'omitidas': omitidas}, AUTOMATICO, None,
                            carga=carga)
    sacados = _sacar_devueltos(carga, devueltos)
    db.session.commit()
    if omitidas:
        logger.warning(f'[PASARELAS] {pasarela}: {len(omitidas)} cobros sin guardar: {omitidas[:5]}')
    return {'nuevas': resumen['nuevas'], 'corregidas': resumen['corregidas'], 'omitidas': len(omitidas),
            'devueltas': sacados}


def sincronizar(desde=None, hasta=None):
    """Las pasarelas conectadas: {pasarela: resumen o {'error'}}. Sin fechas, el mes en curso (y el anterior
    los primeros `DIAS_ATRAS` días). Que falle una no frena a la otra."""
    hoy = datetime.now(pytz.timezone(lector.ZONA)).date()
    hasta = min(hasta or hoy, hoy)
    desde = desde or (hoy - timedelta(days=DIAS_ATRAS)).replace(day=1)
    resultado = {}
    if desde > hasta:
        return resultado
    for pasarela in lector.PASARELAS:
        if not conectada(pasarela):
            continue
        try:
            resultado[pasarela] = sincronizar_una(pasarela, desde, hasta)
        except ErrorDePasarela as e:
            db.session.rollback()
            logger.error(f'[PASARELAS] {pasarela}: {e}')
            resultado[pasarela] = {'error': str(e)}
        except Exception as e:
            db.session.rollback()
            logger.exception(f'[PASARELAS] {pasarela}: {type(e).__name__}')
            resultado[pasarela] = {'error': f'No se pudieron guardar los cobros de {lector.PASARELAS[pasarela]}.'}
    return resultado


def estado():
    """{pasarela: {conectada, ultima}}: `ultima` es la última vez que se trajeron bien (UTC, ISO con Z)."""
    salida = {}
    for pasarela in lector.PASARELAS:
        carga = _carga_automatica(pasarela)
        salida[pasarela] = {'conectada': conectada(pasarela),
                            'ultima': f'{carga.subido_at.isoformat(timespec="seconds")}Z' if carga else None}
    return salida
