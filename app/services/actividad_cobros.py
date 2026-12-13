"""Pulso del expediente de Fulfillment para los clientes visibles en Cobros."""
import logging

from app.models import PersonIdentity
from app.services import academy_snapshot_service
from app.services.ficha_fulfillment_service import es_placeholder
from app.services.learnation_service import LearnationAPIError, LearnationService

logger = logging.getLogger(__name__)


def _claves(clientes):
    # La ficha busca primero por el id de alumno de la persona. Resolver todo el lote de una vez.
    uuids = [c.person_uuid for c in clientes if c.person_uuid]
    datos = {}
    if uuids:
        identidades = PersonIdentity.query.filter(
            PersonIdentity.person_uuid.in_(uuids), PersonIdentity.retired_at.is_(None),
            PersonIdentity.review_note.is_(None), PersonIdentity.kind.in_(('learnation_user_id', 'email')))
        for i in identidades:
            if i.is_primary:
                datos[i.person_uuid, i.kind] = i.value
            if i.kind == 'email' and i.uso == 'academia':
                datos[i.person_uuid, 'email_academia'] = i.value
    for c in clientes:
        uuid = c.person_uuid
        alumno = datos.get((uuid, 'learnation_user_id')) or c.learnation_user_id
        email = datos.get((uuid, 'email_academia')) or datos.get((uuid, 'email')) or c.email
        yield {'key': c.id, 'uuid': uuid, 'id': int(alumno) if str(alumno).isdigit() else None,
               'email': None if es_placeholder(email) else email.strip().lower()}


def completar_actividad(items, clientes):
    for inicio in range(0, len(items), 500):
        tanda = items[inicio:inicio + 500]
        ids = [i['client_id'] for i in tanda]
        fotos = academy_snapshot_service.bloques_por_cliente(ids)
        claves = list(_claves([clientes[cid] for cid in ids]))
        try:
            respuesta = LearnationService.get_students_activity(claves)
            actual = {r['key']: r for r in respuesta.get('data', [])}
        except LearnationAPIError as error:
            logger.warning('No se pudo consultar el Pulso para Cobros (estado %s)', error.status_code)
            actual = {}

        for item in tanda:
            cid = item['client_id']
            foto = fotos.get(cid) or {}
            pulso = actual.get(cid)
            # Ni una consulta fallida ni una cuenta sin vínculo demuestran inactividad.
            estado = 'sin_datos'
            if pulso and pulso['found']:
                estado = 'con' if pulso['last'] else 'sin'
            elif pulso and (foto.get('estado') or {}).get('key') == 'sin_acceso':
                estado = 'sin_acceso'
            item['academia'] = {
                'estado': estado,
                'no_disponible': pulso is None,
                'ultima_actividad': (pulso or {}).get('last'),
                'dias_sin_actividad': (pulso or {}).get('days'),
                'ejecuciones': (pulso or {}).get('executions'),
                'racha': foto.get('racha'),
                'horas': foto.get('horas'),
            }
