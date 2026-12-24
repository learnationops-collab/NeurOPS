"""Finanzas › Procesadores (04/12/2026): los cobros de Stripe y Hotmart de los CSV, uno por fila, y los
pagos que se cargan a mano (una transferencia).

Un pago manual se guarda como un cobro más (`ConciliacionMovimiento`, con su propia carga) con el medio
como pasarela ('transferencia'). Queda fuera de la conciliación y del promedio de comisiones, que son
solo de Stripe y Hotmart (`conciliacion_csv.PASARELAS`).
"""
import uuid
from datetime import date, datetime, time

from app import db
from app.models import ConciliacionCarga, ConciliacionMovimiento

MEDIOS_MANUALES = {'transferencia': 'Transferencia'}
# Lo que se puede cargar a mano: además de la transferencia, PayPal, que sí cobra comisión (ADR-W639).
CARGABLES = {**MEDIOS_MANUALES, 'paypal': 'PayPal'}
ARCHIVO_MANUAL = 'Carga manual'
MAX_MONTO = 1_000_000


def cobros_del_periodo(desde, hasta):
    """Cada cobro del período (dos `date`, inclusive), del más viejo al más nuevo, con lo que entró y lo
    que se quedó la pasarela.

    Pedido de Mario: ver en una sola lista, por fecha, quién pagó (nombre y correo), cuánto entró, cuánto
    descontó la plataforma y por cuál, para filtrarla. Son los cobros tal como los dicen los exports, sin
    cruzarlos con las ventas (eso es Diferencias), más los manuales. Un cobro sin bruto conocido (Hotmart
    viejo) trae la comisión en None: no se sabe cuánto se quedó la pasarela.
    """
    inicio, fin = datetime.combine(desde, time.min), datetime.combine(hasta, time.max)
    movs = (ConciliacionMovimiento.query
            .filter(ConciliacionMovimiento.fecha >= inicio, ConciliacionMovimiento.fecha <= fin)
            .order_by(ConciliacionMovimiento.fecha, ConciliacionMovimiento.id).all())
    nombres = _nombres(desde, hasta) if any(not m.nombre for m in movs) else {}
    return [{**_fila(m), 'nombre': m.nombre or nombres.get(m.id)} for m in movs]


def _nombres(desde, hasta):
    """{id del cobro: nombre} de su venta en Diferencias o de su cliente: el export de Stripe puede venir sin
    el nombre de la tarjeta."""
    from app.services.conciliacion_service import conciliar
    return {m['id']: (f['venta'] or {}).get('nombre') or m['cliente_nombre']
            for f in conciliar(desde, hasta)['filas'] for m in f['movimientos']}


def _sin_bruto(m):
    """Sin bruto conocido, o un Hotmart guardado antes de ADR-W345 con el bruto en moneda local (más del
    doble de lo que llegó): su comisión no se sabe."""
    return bool(m.bruto_desconocido) or (m.pasarela == 'hotmart' and m.neto and m.bruto > m.neto * 2)


def _es_manual(m):
    """Cargado a mano desde Procesadores (no el de un CSV ni el de la API)."""
    return m.pasarela in CARGABLES and m.clave.startswith('manual|')


def _fila(m):
    return {
        'id': m.id, 'fecha': m.fecha.isoformat(), 'pasarela': m.pasarela, 'nombre': m.nombre,
        'email': m.email, 'bruto': m.bruto, 'comision': None if _sin_bruto(m) else m.comision,
        'neto': m.neto if m.neto is not None else round(m.bruto - (m.comision or 0.0), 2),
        'bruto_desconocido': bool(m.bruto_desconocido), 'manual': _es_manual(m),
        'nota': m.nota,
    }


def crear_manual(datos, usuario):
    """Carga un pago a mano: {fecha (AAAA-MM-DD), nombre, email?, monto, medio?, comision?, hora?
    (HH:MM), nota?}. Una transferencia llega entera; con PayPal, `monto` es lo que pagó y `comision` lo que se
    quedó. ValueError si algo no sirve."""
    try:
        dia = date.fromisoformat(str(datos.get('fecha') or '')[:10])
    except ValueError:
        raise ValueError('Elegí la fecha del pago.')
    nombre = str(datos.get('nombre') or '').strip()
    if not nombre:
        raise ValueError('Escribí el nombre de quien pagó.')
    try:
        monto = round(float(str(datos.get('monto')).replace(',', '.')), 2)
    except (TypeError, ValueError):
        raise ValueError('El monto tiene que ser un número.')
    if not 0 < monto <= MAX_MONTO:
        raise ValueError('El monto tiene que ser mayor que cero.')
    medio = str(datos.get('medio') or 'transferencia').strip().lower()
    if medio not in CARGABLES:
        raise ValueError('Ese medio de pago no se carga a mano.')
    try:
        comision = 0.0 if medio in MEDIOS_MANUALES else round(float(str(datos.get('comision') or 0).replace(',', '.')), 2)
    except ValueError:
        raise ValueError('La comisión tiene que ser un número.')
    if not 0 <= comision < monto:
        raise ValueError('La comisión tiene que ser menor que el monto.')
    try:
        hora = time.fromisoformat(str(datos.get('hora') or '12:00'))
    except ValueError:
        raise ValueError('La hora no se entiende.')
    email = str(datos.get('email') or '').strip().lower() or None
    nota = str(datos.get('nota') or '').strip()[:500] or None

    from app.services.conciliacion_service import _persona_del_cobro
    carga = ConciliacionCarga(pasarela=medio, archivo=ARCHIVO_MANUAL, filas=1, nuevas=1,
                              subido_por_id=getattr(usuario, 'id', None), subido_at=datetime.utcnow())
    db.session.add(carga)
    db.session.flush()
    mov = ConciliacionMovimiento(
        person=_persona_del_cobro({'email': email, 'nombre': nombre}), carga_id=carga.id, pasarela=medio,
        fecha=datetime.combine(dia, hora), nombre=nombre[:255], email=email[:255] if email else None,
        bruto=monto, comision=comision, neto=round(monto - comision, 2), bruto_desconocido=False, nota=nota,
        clave=f'manual|{uuid.uuid4().hex}')
    db.session.add(mov)
    db.session.commit()
    return _fila(mov)


def borrar_manual(movimiento_id):
    """Borra un pago cargado a mano (con su carga). False si no existe o si vino de un CSV."""
    mov = db.session.get(ConciliacionMovimiento, movimiento_id)
    if not mov or not _es_manual(mov):
        return False
    carga = db.session.get(ConciliacionCarga, mov.carga_id)
    db.session.delete(mov)
    if carga and carga.movimientos.count() <= 1:
        db.session.delete(carga)
    db.session.commit()
    return True
