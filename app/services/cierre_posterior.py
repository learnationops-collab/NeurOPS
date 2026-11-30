"""La venta que cierra en otra agenda cuenta para el setter que agendó a la persona (ADR-W298).

Tania (noviembre de 2026): Paula la agendó el 18/11, no se presentó, volvió a agendar sola por el
workshop el 21/11 y compró en esa llamada. La agenda de Paula quedaba «pendiente» y su tablero decía
0 ventas, aunque la persona que ella consiguió había comprado.

Regla: si la fila del setter no cerró y la persona tiene una llamada POSTERIOR que no generó ningún
setter (workshop, VSL, landing, directa) con venta o seña, creada dentro de los `dias` de la misma
vuelta del lead (los de `_sin_reagendas`), la fila del setter toma el resultado de esa llamada. La
agenda sigue siendo la del setter (su fecha, su fuente); cambia en qué terminó la persona. Una llamada
posterior de OTRO setter no entra: esa venta ya le cuenta a quien la generó.
"""
from datetime import datetime, timedelta

from sqlalchemy import or_
from sqlalchemy.orm import joinedload

from app.models import Appointment
from app.services.closer_agendas_service import derivar_estado
from app.services.comercial_cruces import no_es_marcador

# Lo que la fila del setter toma de la llamada donde la persona compró.
RESULTADO = ('post_call', 'estado_libro', 'asistio', 'no_cerrada', 'realizada', 'base_show_up', 'presento',
             'retraso_dias', 'ya_paso', 'descartada', 'con_venta', 'venta_tipo', 'con_sena')
# Lo que era de la llamada que no cerró y ya no vale.
_SOBRA = ('motivo', 'motivo_no_cierre', 'descartado')
_CIERRE = {'venta': 2, 'sena': 1}
_TANDA = 500


def _persona(fila):
    return ('p', fila['person_uuid']) if fila.get('person_uuid') else ('c', fila.get('client_id'))


def _rango(fila):
    return _CIERRE.get(fila['post_call']['key'], 0)


def _posteriores(abiertas):
    """Las llamadas con show up y sin setter de esas personas, creadas después de la primera de ellas."""
    desde = min(datetime.fromisoformat(f['creada']) for f in abiertas)
    uuids = list({f['person_uuid'] for f in abiertas if f.get('person_uuid')})
    clientes = list({f['client_id'] for f in abiertas if not f.get('person_uuid') and f.get('client_id')})
    citas = []
    for columna, valores in ((Appointment.person_uuid, uuids), (Appointment.client_id, clientes)):
        for i in range(0, len(valores), _TANDA):
            citas += Appointment.query.options(
                joinedload(Appointment.client), joinedload(Appointment.closer), joinedload(Appointment.setter)
            ).filter(columna.in_(valores[i:i + _TANDA]), Appointment.setter_id.is_(None),
                     Appointment.created_at > desde, no_es_marcador()).all()
    ahora = datetime.utcnow()
    # Venta y seña piden show up (`post_call_de`): el resto no puede cerrar y no hace falta cruzarlo.
    return list({a.id: a for a in citas if derivar_estado(a, ahora) == 'show_up'}.values())


def aplicar(filas, dias):
    """`filas` (las de `generadas`, una por setter y persona) con el cierre posterior ya puesto.
    La fila que cambia suma `cierre_en`: {id, fecha, fuente, closer} de la llamada donde compró."""
    from app.services.comercial_service import ComercialService

    abiertas = [f for f in filas if f.get('setter_id') and f.get('creada') and _rango(f) < 2]
    if not abiertas:
        return filas
    citas = _posteriores(abiertas)
    if not citas:
        return filas
    cierres = {}
    for otra in ComercialService.filas_de_citas(citas):
        if _rango(otra) and otra.get('creada'):
            cierres.setdefault(_persona(otra), []).append(otra)
    for fila in abiertas:
        creada = datetime.fromisoformat(fila['creada'])
        tope = creada + timedelta(days=dias)
        validas = [o for o in cierres.get(_persona(fila), ())
                   if creada < datetime.fromisoformat(o['creada']) <= tope and _rango(o) > _rango(fila)]
        if not validas:
            continue
        mejor = max(validas, key=lambda o: (_rango(o), o['fecha'] or '', o['id']))
        fila.update({k: mejor[k] for k in RESULTADO})
        for k in _SOBRA:
            fila.pop(k, None)
        fila['cierre_en'] = {'id': mejor['id'], 'fecha': mejor['fecha'], 'fuente': mejor['fuente'],
                             'closer': mejor['closer']}
    return filas
