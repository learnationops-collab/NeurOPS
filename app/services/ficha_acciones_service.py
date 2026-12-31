"""Las escrituras de la ficha del lead: una funcion por accion, todas delegando.

Ninguna de estas funciones contiene logica de negocio propia. Cada una traduce el payload que manda
el modal al de un servicio que ya existe y lo llama:

  · confirmar, seguimiento y baja -> `deck_escritura_service.aplicar_cambios` (el write del mazo);
  · reportar, reprogramar y descartar -> `CloserService.process_agenda`;
  · la venta -> `SheetsService.post_to_sheets`, que es el UNICO camino real de una venta (crea el
    Client, valida la secuencia de pagos, crea la FinancialSale, espeja Enrollment/Payment, marca
    la agenda como Show up y dispara n8n);
  · el plan de cuotas -> `InstallmentService`.

Duplicar cualquiera de esas reglas seria garantizar que las dos superficies divergen: la ficha
diria una cosa y el mazo del closer otra sobre el mismo lead.

`ErrorDeAccion` es un pedido mal hecho (400). Lo que revienta adentro de un servicio se propaga.
"""
import re
from datetime import datetime

from app import db
from app.models import Appointment, User
from app.services import lead_log_service
from app.services.deck_escritura_service import aplicar_cambios

# Roles a los que `CloserService.process_agenda` no reconoce (su comprobacion interna solo acepta
# closer/admin/setter/call_confirmer/triage, y exige ser dueno de la agenda). La ficha ya resolvio
# el permiso con `permisos_de` antes de llegar aca, asi que se entra como admin para no volver a
# pedirle permiso a la puerta de atras — que es justamente la puerta que le cerraba el paso a la
# direccion comercial.
ROLES_SIN_ALCANCE_EN_EL_MAZO = ('admin', 'director_comercial', 'operator', 'triage')


class ErrorDeAccion(Exception):
    """Un pedido mal hecho del frontend: falta un dato o el valor no es admitido.

    `campo` es la clave del payload que lo causo, cuando hay una sola: el frontend pinta el error
    al lado de ese campo y no solo en el aviso general de la ficha.
    """
    codigo = 400

    def __init__(self, mensaje, campo=None):
        super().__init__(mensaje)
        self.campo = campo


class ChoqueDeContacto(ErrorDeAccion):
    """El correo, el instagram o el telefono nuevo ya son de OTRO cliente.

    409 y no 400: el pedido esta bien hecho, lo que pasa es que choca con lo que ya hay en la base.
    `choque` dice con quien, para que quien edita decida si son la misma persona.
    """
    codigo = 409

    def __init__(self, mensaje, campo, choque):
        super().__init__(mensaje, campo)
        self.choque = choque


def _iso_dt(valor):
    return valor.isoformat() if valor else None


def _texto(datos, clave, obligatorio=False):
    valor = (datos.get(clave) or '').strip()
    if obligatorio and not valor:
        raise ErrorDeAccion(f'Falta {clave}.')
    return valor or None


def _motivo_de(estado, texto, campo='motivo'):
    """El motivo obligatorio de «Reagendado», «No Show» o «Cancelado» (ADR-W066), o `ErrorDeAccion`
    pegado al campo de la pantalla. Se pide ANTES de escribir nada: el guardado del mazo no comitea."""
    from app.services import motivo_estado_service

    try:
        return motivo_estado_service.texto_valido(estado, texto)
    except motivo_estado_service.MotivoInvalido as e:
        raise ErrorDeAccion(str(e), campo) from None


def _process_agenda(appt, usuario, payload):
    from app.services import motivo_estado_service
    from app.services.closer_service import CloserService

    try:
        CloserService.process_agenda(usuario.id, appt.id, {'role': 'closer', **payload},
                                    is_admin=usuario.role in ROLES_SIN_ALCANCE_EN_EL_MAZO)
    except motivo_estado_service.MotivoInvalido as e:
        raise ErrorDeAccion(str(e), e.campo) from None


# --- Confirmacion -----------------------------------------------------------------------------

# Del vocabulario de la ficha a las columnas del modelo. La escritura habla el MISMO idioma que
# la lectura (`confirmacion.etapa`, `.como_viene`, `.dolores`, `.nota`): que el GET devuelva un
# nombre y el PATCH exija otro es como se cuelan los errores que ninguna suite ve, porque cada
# lado se testea contra su propio vocabulario.
#
# La lista es cerrada a proposito: sin esto, el mismo endpoint aceptaria `result` y reportaria la
# llamada desde el paso de confirmacion, que es la confusion de superficies que esta ficha viene
# a resolver.
CAMPOS_CONFIRMACION = {
    'etapa': 'confirmation_stage',
    'como_viene': 'confirmation_contact_status',
    'dolores': 'confirmation_pain_points',
    'nota': 'closer_notes',
}

# Que grupo de vocabulario alimenta cada campo, para poder crear una opcion al vuelo.
GRUPO_DE_CAMPO = {'como_viene': 'como_viene', 'dolores': 'dolores'}


def _confirm_status_de(appt, etapa):
    """El `result` de 3 valores que derivan el Kanban y los reportes, a partir de la etapa granular.

    Misma regla que el wizard del closer (`stageToConfirmStatus`): 'por_contactar' sigue siendo "por
    confirmar" y cualquier etapa intermedia ya es "conversando". 'Confirmado' no se deriva nunca de
    llegar a la ultima etapa: solo lo pone la accion explicita "Listo · 100% confirmado".
    """
    if (appt.result or '').strip().lower() == 'confirmado':
        # Editar una etapa de un lead ya confirmado no lo des-confirma.
        return appt.result
    return 'por_confirmar' if (etapa or 'por_contactar') == 'por_contactar' else 'conversando'


def _recordatorio(valor):
    """El checkbox y la fecha viajan juntos: apagarlo borra la fecha, no la deja huerfana."""
    if not isinstance(valor, dict):
        return valor or None
    return valor.get('cuando') if valor.get('activo') else None


def confirmacion(appt, datos, usuario):
    """Guarda la etapa, el «Cómo viene», los dolores, la nota y el recordatorio previo."""
    from app.services import ficha_vocabulario

    # Una opcion nueva escrita a mano en un grupo "Otros" llega junto con la seleccion: para quien
    # la escribe es un solo gesto, asi que se registra y se usa en la misma peticion.
    nueva = (datos.get('nueva_opcion') or '').strip() if isinstance(datos.get('nueva_opcion'), str) else ''

    payload = {}
    for campo, columna in CAMPOS_CONFIRMACION.items():
        if campo not in datos:
            continue
        valor = datos[campo]
        grupo = GRUPO_DE_CAMPO.get(campo)
        if nueva and grupo:
            opcion = ficha_vocabulario.agregar_opcion(grupo, nueva, usuario)
            if opcion:
                valor = ([v for v in valor if v != nueva] + [opcion['clave']]
                         if isinstance(valor, list) else opcion['clave'])
        payload[columna] = ','.join(valor) if isinstance(valor, list) else valor

    if 'recordatorio_previo' in datos:
        payload['pre_call_reminder_at'] = _recordatorio(datos['recordatorio_previo'])

    # "Listo · 100% confirmado": el unico lugar donde `Confirmado` se pone a mano.
    if datos.get('cerrada') is True:
        etapas = ficha_vocabulario.ETAPAS_CONFIRMACION
        payload['confirm_status'] = 'Confirmado'
        payload['confirmation_stage'] = etapas[-1]['clave'] if etapas else 'confirmado'
    elif datos.get('cerrada') is False and (appt.result or '').strip().lower() == 'confirmado':
        # «Deshacer» o tocar una etapa anterior en el stepper: vuelve a esa etapa (sin etapa,
        # a Contactado). Antes no mandaba nada que guardar y respondia error.
        etapa = payload.get('confirmation_stage') or 'contactado'
        payload['confirmation_stage'] = etapa
        payload['confirm_status'] = 'por_confirmar' if etapa == 'por_contactar' else 'conversando'
        from app.automatizaciones import confirma_mensaje
        confirma_mensaje.limpiar(appt)  # el mensaje del chat con el que se había confirmado (ADR-W656)

    if not payload:
        raise ErrorDeAccion('No hay nada que guardar.')
    # `confirm_status` viaja siempre, incluso cuando el modal no lo manda: sin el, la regla de
    # `closer_processed` del mazo cae en su caso general y este autoguardado sacaria la cita del
    # mazo antes de llegar a Testimonio (ver `deck_escritura_service._resolver_procesada`).
    payload.setdefault('confirm_status',
                       _confirm_status_de(appt, payload.get('confirmation_stage',
                                                            appt.confirmation_stage)))
    ya_confirmada = (appt.result or '').strip().lower() == 'confirmado'
    aplicar_cambios(appt, payload, usuario)
    if datos.get('cerrada') is True and not ya_confirmada:
        _avisar_confirmada(appt, usuario)
    db.session.commit()
    return {'id': appt.id, 'etapa': appt.confirmation_stage, 'cerrada': appt.result}


def _avisar_confirmada(appt, usuario):
    """Campanita al closer y a los admins cuando el lead confirma (reunión de Ventas del 03/12/2026: aviso
    interno en vez de una plantilla de WhatsApp, que cuesta por mensaje). Quien confirma no se avisa a sí mismo."""
    from app.services import avisos_service

    ids = [i for i in [appt.closer_id] if i and i != usuario.id]
    target_type, target = avisos_service.destino(['admin'], ids)
    if target_type == 'grupo':
        target = [i for i in target if i != usuario.id]
        if not target:
            return
    lead = (appt.agenda_payload or {}).get('lead') or {}
    nombre = lead.get('nombre') or (appt.client.full_name if appt.client else '') or 'El lead'
    cuando = appt.start_time.strftime('%d/%m %H:%M') + ' UTC' if appt.start_time else ''
    closer = appt.closer.username if appt.closer else ''
    avisos_service.avisar(
        'agenda_confirmada', target_type, target, f'Confirmada: {nombre}',
        ' · '.join(x for x in [cuando, f'con {closer}' if closer else '', f'confirmó {usuario.username}'] if x),
        'appointment', appt.id, person_uuid=appt.person_uuid)


# --- Resultado de la llamada ------------------------------------------------------------------

# Resultado que elige el closer en el arbol -> lo que entiende `process_agenda`.
RESULTADOS = {'asistio': 'Show up', 'no_show': 'No Show', 'cancelo': 'Cancelado',
              'lead_perdido': 'Lead Perdido', 'no_lead': 'No Lead'}


def resultado(appt, datos, usuario):
    """Cierra el arbol de reporte de la llamada.

    Admite dos formas del pedido:

      · con un bloque `deck`: el arbol de «Resultado» de la ficha, que manda cada rama ya resuelta
        (ver `_resultado_del_arbol`);
      · plana (`resultado` + campos sueltos): el resultado va por `process_agenda` (que ademas
        borra el evento de Google Calendar cuando se cancela y deja el comentario del lead
        perdido) y los campos que no son un estado —decisor, oferta, notas, seguimiento— por el
        write del mazo.
    """
    if datos.get('movida'):
        # La agenda nació de mover el evento en Google: el closer dice si fue reagenda o 2ª llamada (ADR-W382).
        from app.agendas_v2 import movida_decision

        return movida_decision.decidir(appt, datos, usuario)
    if isinstance(datos.get('deck'), dict):
        return _resultado_del_arbol(appt, datos, usuario)

    clave = _texto(datos, 'resultado', obligatorio=True)
    if clave not in RESULTADOS:
        raise ErrorDeAccion(f'Resultado no admitido: {clave}.')
    status = RESULTADOS[clave]
    # No asistió y canceló piden el motivo (ADR-W066): antes de que el guardado del mazo escriba algo.
    nota = _motivo_de(status, datos.get('nota'), 'nota') if status in ('No Show', 'Cancelado') else datos.get('nota')

    # El mazo PRIMERO, `process_agenda` despues. El log `show_up_reported` del mazo solo se escribe
    # si `closer_result` cambio en ESE guardado (es como "Cerrar el dia" distingue el trabajo de hoy
    # del de antes): si `process_agenda` corriera primero, ya habria dejado el campo en su valor
    # final y la llamada no quedaria contada como reportada hoy.
    extra = {k: datos[k] for k in ('closer_notes', 'fecha_seguimiento', 'seguimiento_tipo',
                                   'seguimiento_sub', 'seguimiento_intento',
                                   'seguimiento_realizado') if k in datos}
    if 'con_decisor' in datos:
        extra['with_decision_maker'] = datos['con_decisor']
    if 'oferta_presentada' in datos:
        extra['offer_presented'] = datos['oferta_presentada']
    aplicar_cambios(appt, {'result': status, **extra}, usuario)

    # `process_agenda` hace lo que el mazo no: borra el evento de Google Calendar cuando se cancela
    # y deja el comentario del lead perdido.
    _process_agenda(appt, usuario, {'status': status, 'note': nota})
    _guardar_respuestas_del_arbol(appt, datos.get('respuestas'), usuario)
    db.session.commit()
    return {'id': appt.id, 'closer_result': appt.closer_result}


def _guardar_respuestas_del_arbol(appt, respuestas, usuario):
    """Deja las respuestas crudas del arbol de reporte en la bitacora del lead.

    El arbol recoge mas datos de los que tienen columna (motivos, objeciones, angulos). Se guardan
    en `LeadEventLog` en vez de descartarse: simplificar es dejar de MOSTRAR lo que no hace falta, no
    dejar de guardarlo. La bitacora es texto libre y auditable, asi que no hace falta una columna
    nueva por cada pregunta que el arbol agregue.
    """
    if not respuestas:
        return
    import json

    from app.services.booking_service import BookingService
    try:
        detalle = json.dumps(respuestas, ensure_ascii=False, default=str)[:4000]
    except (TypeError, ValueError):
        detalle = str(respuestas)[:4000]
    BookingService.log_lead_event(appt.id, usuario.id, 'reporte_arbol',
                                  f'Respuestas del reporte de llamada: {detalle}')


# --- El reporte sin venta, desde el arbol de «Resultado» ----------------------------------------
#
# El arbol del mazo (`renderActionStepContent` en el CloserWorkflowPage de main) resolvia cada rama
# con hasta tres llamadas: el guardado del mazo con el resultado y el seguimiento, `process` para
# descartar (Lead Perdido / No Lead con su motivo) y un PATCH de la agenda para mover la llamada
# (2a llamada, reagenda con fecha, «contesto y agendo»). La ficha manda las tres juntas —ya
# resueltas por `construirPayload`— y aca se hacen en el mismo orden, con los mismos servicios.

# Por donde se entra al arbol: las cuatro tarjetas de la llamada, o ninguna en un seguimiento,
# donde manda lo que paso con el contacto. `no_paga` es del seguimiento de cobro de un cliente
# («No va a pagar»: sale de la cola). «Cerro» y «Pago» no estan: son ventas y van por la de venta.
RESULTADOS_DEL_ARBOL = ('asistio', 'no_asistio', 'cancelo', 'reagenda')
CONTACTOS_DE_SEGUIMIENTO = ('no_resp', 'contesto', 'agendo', 'no_paga')

# Lo que el reporte escribe en la agenda por el guardado del mazo. Lista cerrada: el bloque viene
# del navegador y el mazo acepta mas claves (la etapa de confirmacion, el recordatorio previo) que
# un reporte de llamada no tiene por que tocar.
CAMPOS_DEL_REPORTE = (
    'closer_notes', 'result', 'confirm_status', 'with_decision_maker', 'offer_presented',
    'contact_result', 'fecha_seguimiento', 'seguimiento_tipo', 'seguimiento_sub',
    'seguimiento_intento', 'seguimiento_realizado', 'followup_reminder_enabled',
    'followup_reminder_time', 'fecha_seguimiento_cobro',
)
# Los unicos estados que el arbol manda por `process`: los dos descartes.
DESCARTES = ('Lead Perdido', 'No Lead')
# Los estados que el closer marca a mano en el arbol y piden su motivo (`motivo_estado_service`).
ESTADO_DEL_ARBOL = {'no_asistio': 'No Show', 'cancelo': 'Cancelado', 'reagenda': 'Reagendado'}


# «Aceptó, paga después» (01/12/2026): ni venta ni «No cerró»; queda en seguimiento a la fecha de pago.
PAGA_DESPUES = 'paga_despues'


def paga_despues(datos):
    respuestas = datos.get('respuestas') if isinstance(datos.get('respuestas'), dict) else {}
    return PAGA_DESPUES in (datos.get('cierre'), respuestas.get('cierre'))


def _no_cerro(datos, deck):
    """¿Es el reporte de una llamada en la que se presento la oferta y no se cerro?

    El arbol lo dice con `cierre: false`. Tambien lo dice la oferta presentada en una llamada a la
    que el lead asistio: por esta ruta no viaja ninguna venta —«Sí, cerró» va por la de venta—, asi
    que asistio + oferta presentada es siempre «No cerró», lo diga o no el pedido.
    """
    if datos.get('resultado') != 'asistio' or paga_despues(datos):
        return False
    respuestas = datos.get('respuestas') if isinstance(datos.get('respuestas'), dict) else {}
    return (datos.get('cierre') is False or respuestas.get('cierre') is False
            or deck.get('offer_presented') is True)


def _objecion_valida(datos, deck):
    """El texto de la objecion si el reporte es un «No cerró» (obligatoria desde el 09/10/2026),
    None si no lo es, o `ErrorDeAccion` si falta o no alcanza."""
    from app.services import objeciones_service

    if not _no_cerro(datos, deck):
        return None
    try:
        return objeciones_service.texto_valido(datos.get('objecion'))
    except objeciones_service.ObjecionInvalida as e:
        raise ErrorDeAccion(str(e), 'objecion') from None


def _reporte_valido(appt, datos):
    """(deck, nuevo_inicio, descarte, objecion) listos para escribir, o `ErrorDeAccion`.

    Todo se valida ANTES de escribir: el guardado del mazo y la bitacora comitean por su cuenta,
    asi que una fecha mala descubierta a mitad de camino dejaria el reporte a medias. La objecion
    tambien: un «No cerró» sin ella no guarda nada.
    """
    from app.services.ficha_agendas_service import _instante_utc

    clave = datos.get('resultado')
    contacto = datos.get('contacto_result')
    if clave is not None and clave not in RESULTADOS_DEL_ARBOL:
        raise ErrorDeAccion(f'Resultado no admitido: {clave}.')
    if clave is None and contacto not in CONTACTOS_DE_SEGUIMIENTO:
        raise ErrorDeAccion('Falta qué pasó con la llamada o con el contacto.')

    deck = {k: v for k, v in datos['deck'].items() if k in CAMPOS_DEL_REPORTE}
    # En el decisor y la oferta un `None` es "no se pregunto" —la cadencia de seguimiento no los
    # vuelve a preguntar— y no pisa lo que se reporto en la llamada.
    for clave_tri in ('with_decision_maker', 'offer_presented'):
        if deck.get(clave_tri) is None:
            deck.pop(clave_tri, None)

    nuevo_inicio = None
    if datos.get('reagenda'):
        if not isinstance(datos['reagenda'], dict):
            raise ErrorDeAccion('`reagenda` tiene que traer la fecha nueva.')
        nuevo_inicio = _instante_utc(datos['reagenda'].get('start_time'))

    descarte = None
    if datos.get('process'):
        pedido = datos['process']
        if not isinstance(pedido, dict) or pedido.get('status') not in DESCARTES:
            raise ErrorDeAccion('Un lead se descarta como Lead Perdido o como No Lead.')
        nota = (pedido.get('note') or '').strip()
        if not nota:
            raise ErrorDeAccion('Falta el motivo del descarte.', 'motivo_descarte')
        descarte = {'status': pedido['status'], 'note': nota}

    objecion = _objecion_valida(datos, deck)

    if not deck and not nuevo_inicio and not descarte:
        raise ErrorDeAccion('No hay nada que guardar.')
    return deck, nuevo_inicio, descarte, objecion


def _mover_la_llamada(appt, inicio, usuario, forzar=False):
    """La misma agenda pasa a la hora nueva, como hacia `PATCH /closer/appointments/<id>`.

    No se crea otra agenda (eso es `reprogramar`). La fecha vieja queda en la bitacora: se busco
    una vez despues de un reagendado y no habia forma de saber cual habia sido.
    """
    from app.services.booking_service import BookingService

    anterior = appt.start_time
    if anterior == inicio:
        return
    if not forzar:  # «Agendar de todas formas» de la 2ª llamada (ADR-W339)
        _asegurar_libre(appt, appt.closer_id, inicio)
    appt.start_time = inicio
    antes = anterior.strftime('%d/%m/%Y %H:%M') if anterior else 'sin fecha'
    BookingService.log_lead_event(appt.id, usuario.id, 'reschedule',
                                  f"{usuario.username} reagendó la cita: {antes} → "
                                  f"{inicio.strftime('%d/%m/%Y %H:%M')}.")


def _asegurar_libre(appt, closer_id, inicio):
    """`manual.asegurar_libre` con el error de la ficha: no se mueve ni se pasa una agenda sobre algo ocupado."""
    from app.agendas_v2.manual import AgendaManualError, asegurar_libre

    try:
        asegurar_libre(appt, closer_id, inicio)
    except AgendaManualError as e:
        raise ErrorDeAccion(e.mensaje) from e


def _agenda_de_la_segunda(appt, inicio):
    """La agenda nueva que creó «2da call» para este cliente a esa hora (o la misma, si no aparece)."""
    nueva = (Appointment.query.filter(Appointment.client_id == appt.client_id, Appointment.start_time == inicio,
                                      Appointment.id != appt.id)
             .order_by(Appointment.id.desc()).first()) if appt.client_id else None
    return nueva or appt


def _segunda_en_agenda_nueva(datos, usuario):
    """La 2ª llamada desde la ficha va en una agenda NUEVA, como en el mazo («2da call»): la que
    pasó queda como asistida (`segunda_llamada` cuenta como show up) y la nueva lleva la marca de
    segunda. Antes se movía la misma agenda y la llamada a la que el lead asistió desaparecía
    (26/10/2026). Para todos desde el 07/12/2026 (Mario): la reagenda mueve, la 2ª crea otro evento.
    Antes solo Mario, y actuando en nombre de un closer se movía la agenda."""
    return (datos.get('reagenda') or {}).get('modo') == 'segunda_llamada'


# El destino real de la llamada cuando el closer descarta al lead (regla de Mario, ADR-W109 y W113): el
# descarte no es un destino, la llamada sigue contando como lo que fue.
DESTINO_AL_DESCARTAR = {'no_asistio': 'No Show', 'asistio': 'Show up', 'cancelo': 'Cancelado'}


def _descartar_sin_pisar(appt, usuario, nota, destino):
    """El descarte de `process_agenda` ('Lead Perdido') sin tocar `closer_result`: el lead sale de los
    seguimientos y queda la nota, con `descarte` en el payload para encontrarlo."""
    from app.services import lead_log_service

    appt.closer_processed = True
    appt.seguimiento_realizado = True
    lead_log_service.nota(f"Descartado tras el {destino} por {usuario.username}: {nota}", usuario, appt=appt,
                          payload={'descarte': 'Lead Perdido'})


def _resultado_del_arbol(appt, datos, usuario):
    """Reporta la llamada (o el contacto de la cadencia) sin venta, en el orden del mazo.

    Primero se mueve la llamada si hay fecha nueva, despues va el guardado del mazo con el
    resultado y el seguimiento —que es el que escribe `show_up_reported` si el resultado cambio—,
    despues el descarte y al final los referidos, la objecion de un «No cerró» (con su nota en
    Comunicacion, ver `objeciones_service`) y las respuestas crudas a la bitacora.
    """
    from app.services import (decisor_contradice, motivo_estado_service, motivos_no_cierre, objeciones_service,
                              segunda_llamada_opciones)

    primera = appt.start_time  # antes de moverla: la tarjeta de la 2ª muestra 1ª → 2ª

    # Lo que el closer marcó a mano pide su motivo (ADR-W066): la rama que eligió dice el estado.
    estado_marcado = ESTADO_DEL_ARBOL.get(datos.get('resultado'))
    motivo_marcado = (_motivo_de(estado_marcado, datos.get('motivo_estado'), 'motivo_estado')
                      if estado_marcado else None)
    deck, nuevo_inicio, descarte, objecion = _reporte_valido(appt, datos)
    try:
        motivo = motivos_no_cierre.motivo_valido(datos.get('motivo_no_cierre'))
    except motivos_no_cierre.MotivoInvalido as e:
        raise ErrorDeAccion(str(e), 'motivo_no_cierre') from None
    try:
        contradice = decisor_contradice.valida(datos.get('decisor_contradice'))
    except decisor_contradice.ContradiccionInvalida as e:
        raise ErrorDeAccion(str(e), 'decisor_contradice') from None
    # Descartar no pisa el destino de la llamada (ADR-W109, W113): un no show, un show up que no cerró o
    # una cancelación siguen contando como tales. Antes quedaban 'Lead Perdido' y salían del show up.
    destino = (DESTINO_AL_DESCARTAR.get(datos.get('resultado'))
               if descarte and descarte['status'] == 'Lead Perdido' else None)
    if destino:
        deck = {**deck, 'result': destino}
    elif descarte and deck:
        # El guardado del mazo deja en la bitacora «Estado: …» con el `result` que recibe: sin él
        # un descarte quedaba anotado como «Pendiente». `process_agenda` lo vuelve a poner igual.
        deck.setdefault('result', descarte['status'])

    segunda = bool(nuevo_inicio) and _segunda_en_agenda_nueva(datos, usuario)
    # Lo que se eligió al agendar la 2ª llamada (ADR-W339): agendarla sobre algo ocupado, sin evento y con un
    # mensaje para quien confirma. Solo en una 2ª llamada: el resto de las reagendas sigue igual.
    opciones = datos['reagenda'] if (isinstance(datos.get('reagenda'), dict)
                                     and datos['reagenda'].get('modo') == 'segunda_llamada') else {}
    forzar, sin_evento = opciones.get('forzar') is True, opciones.get('sin_evento') is True
    sin_discord = opciones.get('sin_discord') is True
    mensaje = segunda_llamada_opciones.texto_valido(opciones.get('mensaje'))
    if segunda and not forzar:
        # Antes de grabar nada: el guardado del mazo comitea la agenda como reportada, y si después
        # «2da call» la frenaba por ocupado, salía de Reportar sin 2ª llamada (Claudia Francia, 04/12/2026).
        _asegurar_libre(appt, appt.closer_id, nuevo_inicio)
    if nuevo_inicio and not segunda:
        _mover_la_llamada(appt, nuevo_inicio, usuario, forzar=forzar)
    if deck:
        if segunda:
            # Esta llamada ya pasó y el lead asistió: no vuelve a confirmaciones, eso es la nueva.
            deck = {k: v for k, v in deck.items() if k not in ('result', 'confirm_status')}
        aplicar_cambios(appt, deck, usuario)
    if segunda:
        _process_agenda(appt, usuario, {
            'status': '2da call', 'reschedule_date': nuevo_inicio.isoformat(),
            'note': (datos.get('respuestas') or {}).get('motivo_sin_oferta') or 'Agendada desde la ficha',
            # El aviso de Discord sale al final, con la objeción y el decisor ya guardados.
            'forzar_horario': forzar, 'sin_evento': sin_evento, 'sin_discord': True})
    if destino:
        _descartar_sin_pisar(appt, usuario, descarte['note'], destino)
    elif descarte:
        _process_agenda(appt, usuario, descarte)

    nombre = appt.client.full_name if appt.client and appt.client.full_name else 'el lead'
    momento = 'el seguimiento' if datos.get('resultado') is None else 'la llamada'
    # Como en el mazo: sin contacto no hay a quien llamar, asi que solo queda anotado en la nota.
    referidos = _crear_referidos(appt, usuario, datos.get('referidos'),
                                 f'Referido durante {momento} de {nombre}.', solo_con_contacto=True)
    if motivo_marcado:
        # El árbol marca el estado por el guardado del mazo, no por `process_agenda`: el motivo se deja acá.
        from app.services.ficha_agendas_service import _en_la_zona
        from app.services.user_time_service import zona_del_usuario

        cuando = _en_la_zona(nuevo_inicio, zona_del_usuario(usuario)) if nuevo_inicio else None
        motivo_estado_service.registrar(appt, usuario, estado_marcado, motivo_marcado, nueva_fecha=cuando)
    if objecion:
        objeciones_service.registrar_objecion(appt, usuario, objecion, datos.get('objecion_tipo'))
    if motivo:
        motivos_no_cierre.registrar_motivo(appt, usuario, motivo)
    if contradice:
        decisor_contradice.registrar(appt, usuario, contradice)
    _guardar_respuestas_del_arbol(appt, datos.get('respuestas'), usuario)
    if mensaje and nuevo_inicio:
        segunda_llamada_opciones.guardar_mensaje(_agenda_de_la_segunda(appt, nuevo_inicio) if segunda else appt,
                                                 usuario, mensaje)
    db.session.commit()
    if nuevo_inicio and not segunda:
        from app.agendas_v2 import evento_sigue
        if sin_evento:
            # Ya lo creó a mano: Work no toca Google y suelta el evento viejo, así no la sigue a esa hora.
            evento_sigue._soltar(appt)
            db.session.commit()
        else:
            evento_sigue.seguir(appt)
    if opciones and nuevo_inicio and not sin_discord:
        # La 2ª llamada sale en Discord con lo central de esta llamada (Mario, 04/12/2026), vaya en agenda
        # nueva o en la misma fila.
        from app.agendas_v2 import avisos_discord
        llamada = segunda_llamada_opciones.resumen_para_discord(
            appt, objecion=objecion, contradice=contradice, mensaje=mensaje,
            notas=(datos.get('respuestas') or {}).get('notes'), primera=primera)
        avisos_discord.avisar_agenda(_agenda_de_la_segunda(appt, nuevo_inicio) if segunda else appt,
                                     segunda=True, llamada=llamada)
    return {'id': appt.id, 'closer_result': appt.closer_result, 'referidos': referidos,
            'objecion': bool(objecion),
            'fecha': appt.start_time.isoformat() if appt.start_time else None}


# --- Venta ------------------------------------------------------------------------------------

# Claves del payload de venta que son instrucciones para esta capa y NO campos de la venta: no
# pueden viajar a Sheets ni a n8n.
CLAVES_NO_DE_VENTA = ('liquidar_saldo', 'respuestas', 'mismo_pago', 'otro_pago')


def _payload_de_venta(appt, usuario, datos):
    cliente = appt.client
    return {
        # El vendedor es el closer DUENO de la agenda, no quien aprieta el boton: la comision y la
        # atribucion de la venta son suyas aunque la declare la direccion comercial.
        'email_vendedor': (appt.closer.email if appt.closer else usuario.email),
        'nombre_cliente': (cliente.full_name if cliente else None),
        'mail_cliente': (cliente.email if cliente else None),
        'telefono': (cliente.phone or '').lstrip('+') if cliente else None,
        'instagram': (cliente.instagram or '').lstrip('@') if cliente else None,
        'examen': appt.examen or None,
        'appointment_id': appt.id,
        # Quien compra es la persona de la ficha (docs/plan_personas.md); si pagó otra persona,
        # el closer la manda en `pagador` ({nombre, email, telefono, instagram}).
        'person_uuid': cliente.person_uuid if cliente else None,
        'estado': 'Completada',
        **{k: v for k, v in datos.items() if k not in CLAVES_NO_DE_VENTA},
    }


def _fallo_de_sheets(respuesta):
    """El motivo si `post_to_sheets` NO guardo la venta, o None.

    `post_to_sheets` no levanta: devuelve `status: 'error'` con el motivo. Responder 201 con eso
    adentro era decirle al closer "Venta registrada" sobre una venta que no existe.
    """
    if isinstance(respuesta, dict) and respuesta.get('status') == 'error':
        return respuesta.get('message') or 'No se pudo registrar la venta.'
    return None


def _transferido_a(valor, medio):
    """A quién del equipo se le hizo el cobro si es por transferencia: obligatorio, porque declarar
    la venta es el momento de registrarlo (ver `transferencias_service`). Con otro medio, nadie."""
    from app.services import transferencias_service as transferencias

    try:
        return transferencias.para_guardar(valor, medio, obligatorio=True)
    except ValueError as e:
        raise ErrorDeAccion(str(e), 'transferido_a') from None


def _declarar(appt, datos, usuario):
    """Declara una venta (y antes, si se pidio, la Cuota que liquida el saldo viejo).

    Un cobro por transferencia dice a quién del equipo se le hizo (`transferido_a`): se valida
    antes de mandar nada, y viaja a `post_to_sheets`, que lo guarda en la venta y no lo manda ni a
    Google Sheets ni a n8n. La Cuota que liquida el saldo va por el mismo medio, a la misma persona.
    """
    from app.services.sheets_service import SheetsService

    if not datos.get('tipo_pago'):
        raise ErrorDeAccion('Falta tipo_pago (ej. "RR - Parcial").')
    if not datos.get('monto'):
        raise ErrorDeAccion('Falta el monto cobrado.')
    datos = {**datos, 'transferido_a': _transferido_a(datos.get('transferido_a'),
                                                      datos.get('metodo_pago'))}

    liquidacion = None
    saldo = datos.get('liquidar_saldo')
    if saldo:
        if not isinstance(saldo, dict) or not saldo.get('monto'):
            raise ErrorDeAccion('`liquidar_saldo` necesita al menos un monto.')
        programa = (saldo.get('programa_code')
                    or str(datos['tipo_pago']).split('-')[0].strip().upper())
        medio_del_saldo = saldo.get('metodo_pago') or datos.get('metodo_pago')
        transferido_saldo = _transferido_a(saldo.get('transferido_a') or datos['transferido_a'],
                                           medio_del_saldo)
        liquidacion = SheetsService.post_to_sheets('Ventas_DB', _payload_de_venta(appt, usuario, {
            # Los datos del cliente son los de la venta: si el closer los corrigio en el camino, la
            # Cuota que liquida el saldo tiene que quedar a nombre de la misma persona.
            **{k: datos[k] for k in CAMPOS_DEL_COMPRADOR if datos.get(k)},
            # Y la misma agenda: si la venta no se ata a la de la ficha, la Cuota tampoco.
            **({'appointment_id': datos['appointment_id']} if 'appointment_id' in datos else {}),
            'tipo_pago': f'{programa} - Cuota',
            'monto': saldo['monto'],
            'metodo_pago': medio_del_saldo,
            'transferido_a': transferido_saldo,
            'segundo_pago': saldo.get('comentario') or '',
            'enviar_webhook': False,
        }))
        motivo = _fallo_de_sheets(liquidacion)
        if motivo:
            raise ErrorDeAccion(f'No se pudo liquidar el saldo pendiente, así que la venta no se '
                                f'registró: {motivo}')

    resultado_sheets = SheetsService.post_to_sheets('Ventas_DB',
                                                   _payload_de_venta(appt, usuario, datos)) or {}
    motivo = _fallo_de_sheets(resultado_sheets)
    if motivo:
        raise ErrorDeAccion(motivo)
    return {'id': appt.id, 'liquidacion': liquidacion, **resultado_sheets}


def _cerrar_planes_pagos(resultado):
    """Si con esta venta (o con el saldo que liquidó) quedó algo pago entero, se cierra su plan. Va después de
    marcar la cuota cobrada, que necesita el plan como estaba."""
    from app.models import FinancialSale
    from app.services.cierre_plan_service import cerrar_si_esta_paga

    for r in (resultado.get('liquidacion'), resultado):
        pago = db.session.get(FinancialSale, r['pago_id']) if r and r.get('pago_id') else None
        if pago is not None:
            cerrar_si_esta_paga(pago.sale_id)


def venta(appt, datos, usuario):
    """Declara una venta o cobra una cuota.

    Pasa por `SheetsService.post_to_sheets('Ventas_DB', ...)` y no por un atajo propio porque ese es
    el unico camino que hace TODO lo que una venta implica (Client, validacion de secuencia,
    FinancialSale, espejo a Enrollment/Payment, marcar la agenda como Show up, webhook a n8n). Una
    segunda via crearia ventas a medias.

    `liquidar_saldo` es el saldo de una venta anterior que se cobra junto con esta (renovacion o
    upsell de un cliente que todavia debia). Se manda PRIMERO y como una venta aparte de tipo Cuota,
    y si falla no se declara la venta nueva: es el orden que ya tiene el wizard del closer, y
    darlo vuelta dejaria la renovacion registrada con el saldo viejo sin cobrar — es decir, la
    validacion de secuencia de pagos leyendo un historial que no cierra.

    Admite dos formas del pedido:

      · plana (`tipo_pago`, `monto`...): el cobro de una cuota desde «Acciones». Es solo la venta.
      · con un bloque `venta`: el arbol de «Resultado», que declara la venta ENTERA en un solo
        guardado (ver `_venta_del_arbol`).

    Devuelve la respuesta de Sheets tal cual (`status`, `warning`, `client_id`): el `warning` es el
    aviso de la validacion de secuencia, que el closer ve en pantalla, y comerselo aca seria
    esconderle que la venta quedo con una secuencia rara.
    """
    if isinstance(datos.get('venta'), dict):
        return _venta_del_arbol(appt, datos, usuario)
    from app.services import pago_repetido_service as repetido

    mismo = _pago_ya_cargado(appt, datos, datos)
    return repetido.reusar(appt, mismo, datos) if mismo else _declarar(appt, datos, usuario)


def _pago_ya_cargado(appt, datos, venta_):
    """El pago igual que ya estaba, si dijeron que es el mismo (ADR-W710). Levanta para preguntar."""
    from app.services import pago_repetido_service as repetido
    from app.services.sheets_service import SheetsService

    marca = venta_.get('marca_temporal')
    return repetido.revisar(appt, datos, venta_.get('tipo_pago'), venta_.get('monto'),
                            SheetsService._parse_date(marca) if marca else None)


# --- La venta entera, desde el arbol de «Resultado» ---------------------------------------------
#
# El wizard «Declarar venta» del mazo registraba una venta con SEIS llamadas encadenadas desde el
# navegador (la venta, el acceso a la Academia, el seguimiento de cobro, el decisor, la cuota o el
# plan, los referidos). La ficha no llama `axios` desde las pestanas y la direccion comercial no
# puede usar `/closer/*`, asi que esas llamadas se hacen aca, en el mismo orden, con los mismos
# servicios que usaban esas rutas.

# Los campos de una venta tal como los lee `post_to_sheets`. El bloque `venta` del arbol se filtra
# por esta lista: `post_to_sheets` manda su payload ENTERO a Google Sheets y a n8n, y el plan, el
# acceso o los referidos no son columnas de la venta.
# `transferido_a` y `oferta_elite` no son columnas de la hoja: `post_to_sheets` los saca del payload antes de mandarlo.
CAMPOS_DE_VENTA = (
    'email_vendedor', 'nombre_cliente', 'telefono', 'mail_cliente', 'instagram',
    'documento_identidad', 'setter', 'tipo_pago', 'monto', 'precio_total', 'segundo_pago',
    'metodo_pago', 'transferido_a', 'examen', 'estado', 'marca_temporal', 'enviar_webhook',
    'enviar_mensaje', 'sold_in_call', 'meses_renovacion', 'inicio_acceso',
    'oferta_elite',
)
CAMPOS_DEL_COMPRADOR = ('email_vendedor', 'nombre_cliente', 'telefono', 'mail_cliente',
                        'instagram', 'documento_identidad', 'setter')

# Del bloque `agenda`, `deck` y `seguimiento_cobro` del arbol, lo que se escribe en la agenda.
CAMPOS_DE_AGENDA_TRAS_LA_VENTA = (
    'with_decision_maker', 'offer_presented', 'closer_notes', 'contact_result',
    'seguimiento_realizado', 'fecha_seguimiento', 'fecha_seguimiento_cobro', 'seguimiento_tipo',
    'seguimiento_sub', 'seguimiento_intento',
)


def _despues_de_la_venta(avisos, que, paso):
    """Corre un paso posterior a la venta sin dejar que la tumbe.

    Cuando llegan estos pasos la venta ya esta comiteada. Si uno fallara y la ruta respondiera 400,
    el closer leeria "no se pudo" y la declararia otra vez: una venta duplicada, con su mensaje de
    n8n duplicado. Se deshace solo ese paso y se avisa cual fue, que es lo que hacia el wizard del
    mazo con un aviso por cada llamada que fallaba.
    """
    import logging

    try:
        resultado = paso()
        db.session.commit()
        return resultado
    except Exception as e:  # noqa: BLE001 — cualquier fallo de un paso es un aviso, no un 400
        db.session.rollback()
        logging.getLogger(__name__).exception('[FICHA VENTA] Fallo un paso posterior a la venta')
        avisos.append(f'{que}: {e}')
        return None


def _cuota_a_cobrar(appt, bloque):
    """La cuota del plan que esta venta cobra, validada ANTES de declarar nada.

    Un id de cuota de otro cliente no puede marcarse pagada con la plata de este: se rechaza el
    pedido entero en vez de registrar la venta y fallar despues.
    """
    from app.models import InstallmentPlan

    if not bloque:
        return None
    if not isinstance(bloque, dict) or not bloque.get('cuota_id'):
        raise ErrorDeAccion('`cuota_cobrada` necesita el id de la cuota.')
    cuota = InstallmentPlan.query.get(bloque['cuota_id'])
    if not cuota or cuota.client_id != appt.client_id:
        raise ErrorDeAccion('Esa cuota no es de este cliente.', 'cuota_cobrada')
    return cuota


def _dar_acceso_a_la_academia(client_id, bloque, usuario):
    from app.models import Client
    from app.services.academy_access_service import AcademyAccessService

    cliente = Client.query.get(client_id) if client_id else None
    if not cliente:
        raise ErrorDeAccion('no hay cliente al que darle el acceso')
    programa = (bloque.get('programa_code') or '').strip().upper()
    if not programa:
        raise ErrorDeAccion('falta el programa')
    # `expires_at`: la fecha que eligió el closer; sin ella, la de su suscripción (`grant_access`).
    resultado = AcademyAccessService.grant_access(cliente, programa,
                                                  bloque.get('tipo_venta') or 'completo',
                                                  bloque.get('expires_at') or None, bloque.get('email') or None,
                                                  usuario=usuario) or {}
    return {'creada': bool(resultado.get('was_created'))}


def _crear_referidos(appt, usuario, bloque, notas, solo_con_contacto=False):
    """Crea los referidos del bloque del arbol y devuelve cuantos.

    En la venta entra todo el que tenga nombre (el wizard del mazo los agendaba asi). En el reporte
    de una llamada o un seguimiento, solo el que ademas dejo contacto: el mazo hacia eso, y la nota
    de la agenda ya dice «Referido(s) sin datos: …» para los otros.
    """
    from app.services.referidos_service import crear_referido

    filas = [f for f in (bloque or {}).get('filas') or []
             if isinstance(f, dict) and (f.get('nombre') or '').strip()
             and (not solo_con_contacto or (f.get('contacto') or '').strip())]
    for fila in filas:
        crear_referido(usuario, appt.id, fila['nombre'], contacto=fila.get('contacto'), notas=notas)
    return len(filas)


def _exigir_plan_si_queda_saldo(venta_, datos):
    """Una seña o un pago parcial dejan saldo: el closer escribe el total del programa y la fecha del
    próximo pago (el plan). Sin esto, poner el total igual a lo cobrado dejaba la seña sin plan y sin
    nadie que la cobrara (13/11/2026: 4 señas de octubre y noviembre con total = seña)."""
    tipo = str(venta_.get('tipo_pago') or '').split(' - ')[-1].strip().lower()
    if not (tipo.startswith('se') or tipo == 'parcial'):
        return
    try:
        total, monto = float(venta_.get('precio_total') or 0), float(venta_.get('monto') or 0)
    except (TypeError, ValueError):
        raise ErrorDeAccion('El precio total no es un número.', 'precio_total') from None
    if total <= monto + 0.009:
        raise ErrorDeAccion('El precio total tiene que ser mayor a lo cobrado hoy: es lo que paga en total.',
                            'precio_total')
    # Un parcial puede ser el último pago de una seña vieja (el saldo da cero): ahí no hay plan que pedir.
    if tipo.startswith('se') and not isinstance(datos.get('plan_cuotas'), dict):
        raise ErrorDeAccion('Falta la fecha del próximo pago (el plan de cuotas del saldo).', 'plan_cuotas')


def _venta_del_arbol(appt, datos, usuario):
    """Declara la venta y todo lo que viene con ella, en el orden del wizard del mazo.

    Primero lo que puede rechazar el pedido entero (un campo que falta, una cuota ajena, el saldo
    viejo que no se pudo liquidar): hasta ahi no se escribio nada que quede a medias. Despues de la
    venta, cada paso corre por separado en `_despues_de_la_venta` y lo que falle vuelve en
    `avisos`, con la venta ya registrada.
    """
    venta_ = {k: v for k, v in datos['venta'].items() if k in CAMPOS_DE_VENTA}
    # A quien se le atribuye la venta se elige de la lista de closers de la ficha, que viaja por
    # id: el correo (que es lo que lee la comision) se resuelve aca, sin repartir los correos del
    # equipo a todos los roles que abren la ficha.
    vendedor_id = datos['venta'].get('vendedor_id')
    if vendedor_id:
        vendedor = User.query.filter_by(id=vendedor_id).first()
        if not vendedor or not vendedor.email:
            raise ErrorDeAccion('El closer elegido para la venta no existe.', 'vendedor_id')
        venta_['email_vendedor'] = vendedor.email
    if datos.get('liquidar_saldo'):
        venta_['liquidar_saldo'] = datos['liquidar_saldo']
    # Una venta directa (una renovacion, la cuota de un plan, una venta cerrada por WhatsApp) no
    # sale de la llamada de esta agenda: no se la ata. `post_to_sheets` elige la agenda de la venta
    # como lo hacia `/closer/sales/new`, por fecha y con margenes, en vez de marcar 'Show up' la
    # llamada que tenga abierta la ficha: un No Show de hace meses o una que todavia no ocurrio.
    if datos.get('venta_directa') is True:
        venta_['appointment_id'] = None
    cuota = _cuota_a_cobrar(appt, datos.get('cuota_cobrada'))
    _exigir_plan_si_queda_saldo(venta_, datos)

    from app.services import pago_repetido_service as repetido
    mismo = _pago_ya_cargado(appt, datos, venta_)
    resultado = repetido.reusar(appt, mismo, venta_) if mismo else _declarar(appt, venta_, usuario)
    client_id = resultado.get('client_id') or appt.client_id
    avisos = []

    # Decisor y oferta (van a las metricas de conversion), el cierre del seguimiento si la venta
    # llego desde la cadencia, y el seguimiento de cobro: todo es la misma agenda, asi que va en UN
    # guardado del mazo, en ese orden (el seguimiento de cobro pisa la fecha que el cierre vacia).
    # En el decisor y la oferta un `None` es "no se pregunto" y no pisa lo que la agenda tenia; en
    # los otros dos, `fecha_seguimiento: None` es justamente cerrar el seguimiento.
    cambios = {}
    for bloque, sin_nulos in ((datos.get('agenda'), True), (datos.get('deck'), False),
                              (datos.get('seguimiento_cobro'), False)):
        if isinstance(bloque, dict):
            cambios.update({k: v for k, v in bloque.items()
                            if k in CAMPOS_DE_AGENDA_TRAS_LA_VENTA
                            and not (sin_nulos and v is None)})
    if cambios:
        _despues_de_la_venta(avisos, 'No se guardaron el decisor y el seguimiento de la agenda',
                             lambda: aplicar_cambios(appt, cambios, usuario))

    plan = None
    if cuota is not None and mismo and repetido.cuota_ya_cobrada(cuota, mismo):
        pass
    elif cuota is not None:
        from app.services.installment_service import InstallmentService

        monto = datos['cuota_cobrada'].get('monto')
        _despues_de_la_venta(avisos, 'La venta se guardó, pero la cuota no quedó marcada como pagada',
                             lambda: InstallmentService.update_cuota(cuota, monto=monto,
                                                                     estado='pagado'))
    elif isinstance(datos.get('plan_cuotas'), dict):
        plan = _despues_de_la_venta(avisos, 'La venta se guardó, pero el plan de cuotas no',
                                    lambda: plan_cuotas(appt, repetido.plan_sin_duplicar(datos['plan_cuotas'], mismo)
                                                        if mismo else datos['plan_cuotas'], usuario))
    _cerrar_planes_pagos(resultado)

    academia = None
    if isinstance(datos.get('acceso_academia'), dict):
        academia = _despues_de_la_venta(
            avisos, 'La venta se guardó, pero no se pudo dar el acceso a la Academia',
            lambda: _dar_acceso_a_la_academia(client_id, datos['acceso_academia'], usuario))

    quien = venta_.get('nombre_cliente') or (appt.client.full_name if appt.client else 'el cliente')
    referidos = _despues_de_la_venta(avisos, 'La venta se guardó, pero los referidos no',
                                     lambda: _crear_referidos(appt, usuario, datos.get('referidos'),
                                                              f'Referido por {quien}'))

    if datos.get('decisor_contradice'):
        from app.services import decisor_contradice

        _despues_de_la_venta(avisos, 'No se guardó qué pasó con el decisor',
                             lambda: decisor_contradice.registrar(
                                 appt, usuario, decisor_contradice.valida(datos['decisor_contradice'])))
    _despues_de_la_venta(avisos, 'No se guardaron las respuestas del reporte en la bitácora',
                         lambda: _guardar_respuestas_del_arbol(appt, datos.get('respuestas'),
                                                               usuario))
    return {**resultado, 'academia': academia, 'referidos': referidos or 0,
            'cuotas': len(plan['cuotas']) if plan else 0, 'avisos': avisos}


# --- Reprogramar ------------------------------------------------------------------------------

def reprogramar(appt, datos, usuario):
    """Mueve la llamada. `segunda_llamada` crea una agenda nueva marcada como 2ª call.

    Con `inicio` (ISO con zona, uno de los horarios libres que ofrece `reprogramar/opciones`) y `motivo`
    obligatorio, la llamada queda a esa hora con `persona_id` (otro closer u otra triage) o con la misma
    persona si no viene. El horario se vuelve a comprobar al guardar, con su agenda y su Google."""
    if datos.get('inicio'):
        return _reprogramar_a_un_horario(appt, datos, usuario)
    fecha = _texto(datos, 'fecha', obligatorio=True)
    status = '2da call' if datos.get('segunda_llamada') else 'Reagendado'
    # «Reagendado» pide el motivo (lo valida `process_agenda`); la 2ª llamada lo deja como venga.
    _process_agenda(appt, usuario, {'status': status, 'reschedule_date': fecha,
                                    'note': datos.get('motivo')})
    db.session.commit()
    return {'id': appt.id, 'status': status, 'fecha': fecha}


def _reprogramar_a_un_horario(appt, datos, usuario):
    from app.agendas_v2 import a_triage
    from app.services.ficha_agendas_service import _instante_utc

    inicio = _instante_utc(datos.get('inicio'))
    if inicio <= datetime.utcnow():
        raise ErrorDeAccion('La fecha nueva tiene que ser futura.', 'inicio')
    motivo = _motivo_de('Reagendado', datos.get('motivo'))
    persona_id = datos.get('persona_id')
    destino = db.session.get(User, int(persona_id)) if persona_id else appt.closer
    if destino is None or destino.id not in {p['id'] for p in a_triage.personas_que_atienden()}:
        raise ErrorDeAccion('Elegí a quién le queda la llamada.', 'persona_id')
    # Un horario ocupado lo rechaza `process_agenda` (AgendaManualError) antes de tocar nada.
    _process_agenda(appt, usuario, {'status': 'Reagendado', 'reschedule_date': inicio.isoformat(), 'note': motivo,
                                    'closer_destino_id': destino.id})
    if destino.id != appt.closer_id:
        lead_log_service.nota(f'{usuario.username} pasó la llamada de {appt.closer.username if appt.closer else "nadie"} '
                              f'a {destino.username}.', usuario, appt=appt)
    db.session.commit()
    return {'id': appt.id, 'status': 'Reagendado', 'fecha': inicio.isoformat() + 'Z', 'persona': destino.username}


# --- Descartar --------------------------------------------------------------------------------

def descartar(appt, datos, usuario):
    """Saca el lead del embudo.

    `No Lead` es el que nunca califico y `Lead Perdido` el que si calificaba y se perdio: son dos
    cosas distintas para el embudo, asi que la decision viaja en el payload y no se adivina.
    """
    status = 'Lead Perdido' if datos.get('califico') else 'No Lead'
    motivo = _texto(datos, 'motivo', obligatorio=True)
    _process_agenda(appt, usuario, {'status': status, 'note': motivo,
                                    'fecha_seguimiento': datos.get('fecha_seguimiento')})
    db.session.commit()
    return {'id': appt.id, 'status': status, 'motivo': motivo}


# --- Descalificar -----------------------------------------------------------------------------

def descalificar(appt, datos, usuario):
    """El closer vio al confirmar que el lead no calificaba (23/10/2026).

    Es una cancelacion por decision del closer —la llamada no se hace y se libera su agenda— con su
    propio estado, `Descalificado`, para poder medir cuantas agendas descalifican los closers: la
    direccion comercial las ve en Analizar, aparte de las que el formulario de Agendas 2.0 corta solo.

    Reemplaza al «Descartar lead» de la confirmacion, que marcaba `No Lead`: era lo mismo, y la
    direccion cuenta `No Lead` y `Descalificado` juntos (`derivar_estado`). Tampoco es `cancelar`:
    ahi el lead sigue vivo y se agenda un seguimiento. El motivo es obligatorio, y no hay seguimiento:
    quien no califica sale del embudo.
    """
    from app.services.ficha_vocabulario import etiqueta_de

    # El desplegable manda la clave del motivo; el comentario del lead lo lee una persona, así que
    # se guarda la etiqueta ('No es médico', no 'no_es_medico'). Un texto libre pasa tal cual.
    motivo = etiqueta_de('motivos_descalificacion', _texto(datos, 'motivo', obligatorio=True))
    _process_agenda(appt, usuario, {'status': 'Descalificado', 'note': motivo})
    db.session.commit()
    return {'id': appt.id, 'status': 'Descalificado', 'motivo': motivo}


# --- Cancelacion ------------------------------------------------------------------------------

def cancelar(appt, datos, usuario):
    """La llamada no va a ocurrir: el lead aviso que no puede.

    No es lo mismo que descartar. Descartar saca al lead del embudo —no califica o se perdio—;
    cancelar dice que ESTA cita no se hace, y el lead puede seguir vivo. Por eso admite dejar un
    seguimiento en la misma accion, que es lo que el closer hace el 90% de las veces.

    `process_agenda` con `Cancelado` ademas borra el evento de Google Calendar: si la cita no va a
    pasar, la agenda del closer tiene que quedar libre.
    """
    motivo = _motivo_de('Cancelado', datos.get('motivo'))
    _process_agenda(appt, usuario, {'status': 'Cancelado', 'note': motivo,
                                    'fecha_seguimiento': datos.get('fecha_seguimiento')})
    db.session.commit()
    return {'id': appt.id, 'status': 'Cancelado', 'motivo': motivo}


def no_show(appt, datos, usuario):
    """El lead no apareció: no contestó la confirmación ni se presentó (ADR-W210). Lo marca la Confirmación
    sin pasar por el árbol de Resultado. Pide el motivo, como «No Show» en todos lados (ADR-W066), y admite
    dejar la fecha para volver a escribirle, igual que «Canceló»."""
    motivo = _motivo_de('No Show', datos.get('motivo'))
    _process_agenda(appt, usuario, {'status': 'No Show', 'note': motivo,
                                    'fecha_seguimiento': datos.get('fecha_seguimiento')})
    db.session.commit()
    return {'id': appt.id, 'status': 'No Show', 'motivo': motivo}


# --- Reasignar el closer ----------------------------------------------------------------------

def closer_activo(closer_id):
    """El closer al que se le puede pasar una agenda, o `ErrorDeAccion`.

    Aparte de `reasignar` porque la edicion de una agenda del historial tambien cambia el closer
    (`ficha_agendas_service.editar_agenda`), y los dos tienen que aceptar exactamente a los mismos.
    """
    nuevo = User.query.filter_by(id=closer_id, role='closer').first() if closer_id else None
    if not nuevo or nuevo.is_active is False:
        raise ErrorDeAccion('El closer elegido no existe o no está activo.')
    return nuevo


def reasignar(appt, datos, usuario):
    nuevo = closer_activo(datos.get('closer_id'))
    if appt.closer_id == nuevo.id:
        raise ErrorDeAccion('Este lead ya es de ese closer.')
    # Pasarlo sobre un horario ocupado solo con la confirmación de ese closer (Mario, 04/12/2026,
    # `ficha_pasar_closer`): queda anotado y el evento se crea en su calendario igual.
    forzado = datos.get('forzar') is True
    if forzado and datos.get('confirmado') is not True:
        raise ErrorDeAccion(f'Para pasárselo en un horario ocupado, {nuevo.username} tiene que confirmar que puede.',
                            'confirmado')
    if not forzado:
        _asegurar_libre(appt, nuevo.id, appt.start_time)

    from app.services import sale_service

    anterior = appt.closer.username if appt.closer else 'sin asignar'
    dueno_anterior_id = appt.closer_id
    ventas = sale_service.pasar_ventas_de_closer(appt.person_uuid, appt.closer, nuevo)
    appt.closer_id = nuevo.id
    con_ventas = f' Pasan también sus ventas ({", ".join(s.program_code or "?" for s in ventas)}).' if ventas else ''
    sobre_ocupado = (f' Tenía ese horario ocupado en su calendario y confirmó que puede igual.'
                     if forzado else '')
    lead_log_service.nota(f'Lead reasignado de {anterior} a {nuevo.username} (por {usuario.username}).'
                          f'{sobre_ocupado}{con_ventas}', usuario, appt=appt)
    db.session.commit()
    from app.agendas_v2 import evento_sigue
    evento_sigue.seguir(appt, dueno_anterior_id)
    return {'id': appt.id, 'closer_id': nuevo.id, 'closer_name': nuevo.username}


def pasar_a_triage(appt, datos, usuario):
    from app.agendas_v2 import a_triage

    try:
        return a_triage.pasar(appt, usuario, triage_id=datos.get('triage_id'))
    except ValueError as e:
        raise ErrorDeAccion(str(e)) from e


# --- Seguimiento ------------------------------------------------------------------------------

def seguimiento(appt, datos, usuario):
    """Agenda el proximo contacto. El canal y la nota se guardan juntos en `seguimiento_sub`.

    No hay columna de canal en `Appointment`: meterlo en el texto del seguimiento es lo que ya hace
    el flujo del closer ("No show: ...", "Seguimiento de cobro"), y agregar una columna solo para
    esto obligaria a una migracion que no cambia ninguna consulta.
    """
    fecha = _texto(datos, 'fecha', obligatorio=True)
    canal = _texto(datos, 'canal')
    nota = _texto(datos, 'nota')
    sub = ' · '.join(p for p in (canal, nota) if p) or 'Seguimiento'
    aplicar_cambios(appt, {
        'fecha_seguimiento': fecha,
        'seguimiento_tipo': datos.get('tipo') or 'cerrada',
        'seguimiento_sub': sub,
        'seguimiento_realizado': False,
        'seguimiento_intento': datos.get('intento') or (appt.seguimiento_intento or 1),
    }, usuario)
    db.session.commit()
    return {'id': appt.id, 'fecha_seguimiento': appt.fecha_seguimiento, 'seguimiento_sub': sub}


# --- Plan de cuotas ---------------------------------------------------------------------------

def plan_cuotas(appt, datos, usuario):
    """Arma o corrige el cronograma de cuotas del cliente.

    Admite dos formas del pedido, y la diferencia no es cosmetica:

      · `cuotas`: el cronograma explicito que manda el editor de la ficha, fila por fila con su
        id, su monto, su fecha y su estado. Se reconcilia (`sync_plan`), asi que un plan con
        cuotas ya cobradas se puede corregir sin perder el cobro.
      · `total` + `num_cuotas`: el reparto automatico de siempre (`create_plan`), que es lo que
        manda el wizard del closer al declarar una venta. Se deja intacto.
    """
    from app.services.installment_service import InstallmentService

    if not appt.client_id:
        raise ErrorDeAccion('Esta agenda no tiene cliente: no hay a quién armarle el plan.')

    programa_code = (datos.get('programa_code') or '').strip().upper() or None

    if isinstance(datos.get('cuotas'), list):
        filas = [c for c in datos['cuotas'] if isinstance(c, dict)]
        if not filas:
            raise ErrorDeAccion('El plan necesita al menos una cuota.')
        for c in filas:
            if not c.get('fecha_vencimiento') and not c.get('fecha'):
                raise ErrorDeAccion('Cada cuota necesita su fecha de cobro.')
        planes = InstallmentService.sync_plan(appt.client_id, appt.id, programa_code, filas)
        return {'id': appt.id, 'cuotas': [p.to_dict() for p in planes]}

    try:
        total = float(datos.get('total') or 0)
        cobrado_hoy = float(datos.get('cobrado_hoy') or 0)
        num_cuotas = int(datos.get('num_cuotas') or 0)
    except (TypeError, ValueError):
        raise ErrorDeAccion('Total, cobrado y cantidad de cuotas tienen que ser números.') from None
    if num_cuotas < 1:
        raise ErrorDeAccion('El plan necesita al menos una cuota.')

    planes = InstallmentService.create_plan(
        appt.client_id, appt.id, total, cobrado_hoy, num_cuotas,
        fechas=datos.get('fechas') if isinstance(datos.get('fechas'), list) else None,
        montos=datos.get('montos') if isinstance(datos.get('montos'), list) else None,
        programa_code=programa_code)
    if planes is None:
        # Misma negativa que `POST /closer/installments`: un plan con pagos ya registrados no se
        # recrea desde cero, porque se perderia el rastro de lo cobrado.
        raise ErrorDeAccion('Este cliente ya tiene un plan de este programa con pagos registrados: '
                            'marcá la cuota que corresponde como pagada en vez de rehacer el plan.')
    return {'id': appt.id, 'cuotas': [p.to_dict() for p in planes]}


# --- Total a pagar ----------------------------------------------------------------------------

def total_a_pagar(appt, datos, usuario):
    """Corrige el total que este cliente negocio (el `agreed_total` de su venta 'new' vigente).

    Es el numero del que sale la deuda: `CloserFollowUpService._client_debt` lo prefiere al precio
    de lista del programa porque el de lista es igual para todos. Tenerlo mal cargado hacia que la
    ficha, la cola de cobro y la cartera mostraran una deuda que el closer sabia que no era —el
    caso que dejo escrito ese servicio: "dice que debe 400, pero en total debe 900"—, y hasta ahora
    solo se podia corregir desde el historial del mazo, no desde donde se mira la deuda.

    Misma escritura que `PATCH /closer/clients/<id>/total-amount`; lo que faltaba era la puerta.
    """
    from app.services.booking_service import BookingService

    if not appt.client:
        raise ErrorDeAccion('Esta agenda no tiene cliente: no hay a quién ponerle un total.')
    if datos.get('total') in (None, ''):
        raise ErrorDeAccion('Falta el total a pagar.')
    try:
        nuevo = round(float(datos['total']), 2)
    except (TypeError, ValueError):
        raise ErrorDeAccion('El total a pagar tiene que ser un número.') from None
    if nuevo < 0:
        raise ErrorDeAccion('El total a pagar no puede ser negativo.')

    # El total vive en la venta 'new' vigente de su persona (`Sale.agreed_total`).
    from app.services.deuda_service import total_acordado
    from app.services.sale_service import fijar_total
    anterior = total_acordado(appt.client, declarado=True)
    venta_ = fijar_total(appt.client, nuevo)
    if venta_ is None:
        raise ErrorDeAccion('Este cliente todavía no tiene una venta: el total se carga al declararla.')
    db.session.commit()
    from app.services.cierre_plan_service import cerrar_si_esta_paga
    cerrar_si_esta_paga(venta_.id)

    # Un registro financiero no se cambia en silencio: queda quien lo toco y desde que valor.
    BookingService.log_lead_event(
        appt.id, usuario.id, 'total_amount_edited',
        f'{usuario.username} corrigió el total a pagar: {anterior!r} → {nuevo!r}')

    from app.services.closer_followup_service import CloserFollowUpService
    return {'id': appt.id, 'total': nuevo,
            'deuda': CloserFollowUpService._client_debt(appt.client_id)}


# --- Datos del cliente ------------------------------------------------------------------------
#
# Nombre, telefono, correo e instagram son del CLIENTE (los comparten todas sus agendas); el
# examen es de la AGENDA —el examen al que se presenta, texto libre que escribe el formulario de
# origen o el setter— y se corrige en la que la ficha tiene abierta, que es la que muestra la
# cabecera. No hay vocabulario de examenes: en la base local hay 'enarm', 'ENARM', 'enarm peru',
# 'Step 1', 'colombia'... y cerrarlo a una lista dejaria sin poder guardar la mitad de lo que ya hay.
#
# La normalizacion es la de `CloserService.update_client` (ver `closer_service.normalizar_*`), para
# que el mazo y la ficha guarden lo mismo. Lo que esta puerta agrega:
#   · un correo sin arroba se RECHAZA; `update_client` lo vacia en silencio;
#   · un instagram de relleno ('no tengo', '.') se guarda vacio; `update_client` lo guarda tal cual
#     (ver `_IG_DE_RELLENO`);
#   · un correo, un instagram o un telefono que ya son de OTRO cliente se rechazan con el nombre de
#     ese cliente. `BookingService.create_or_update_client` cruza por esos tres datos (correo ->
#     instagram -> ultimos 8 digitos del telefono) y FUSIONA lo que encuentra: guardarlo callado
#     dejaria a los dos clientes pegados en la proxima agenda que entre, sin que nadie lo decidiera;
#   · las ventas no se mueven: son del cliente por su persona y por id, no por el contacto
#     (`sales_consistency_service.filtro_de_pagos`), asi que corregirlo no le hace perder ninguna;
#   · una linea en la bitacora del lead con lo que cambio, antes -> despues.
#
# Lo que NO se toca, y queda con el dato viejo: las ventas en Google Sheets, el `Lead` del pipeline
# (que se cruza por correo e instagram al crear la proxima agenda) y la cuenta de la Academia, que
# se busca por el id guardado (`learnation_user_id`) y conserva el correo con el que se creo.

# clave de la lectura (`identidad.*`) -> (columna del cliente, como se nombra, largo de la columna).
# El largo se comprueba aca porque Postgres rechaza el UPDATE de un valor mas largo y SQLite —los
# tests, la base local— lo guarda callado. Los cinco nombres son masculinos: los mensajes les
# anteponen "el".
CAMPOS_DEL_CLIENTE = {
    'nombre': ('full_name', 'nombre', 120),
    'telefono': ('phone', 'teléfono', 20),
    'email': ('email', 'correo', 120),
    'instagram': ('instagram', 'instagram', 64),
}
EXAMEN = ('examen', 255)

# Algo@algo.algo, sin espacios. No valida un correo de verdad —nadie puede sin mandarle uno—, pero
# frena el 'ana@gmail' y el 'ana @gmail.com' que se cuelan al tipear rapido.
_FORMA_DE_CORREO = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')

# Lo que se escribe en el instagram cuando la persona no tiene. `normalizar_instagram` solo vacia
# 'n/a' y compania (`SIN_DATO`); estos pasan, y en la base local hay 'no tengo' x3, 'no' x2 y '.'
# x2 repetidos entre clientes, y '.' en 4 ventas. Un relleno guardado coincide con cualquier otro
# relleno igual, no con la persona: el choque decia "ese instagram ya es de otro cliente" y el
# cruce de ventas le pasaba a este cliente la venta de otro que tambien habia puesto '.'.
_IG_DE_RELLENO = {'no', 'no tengo', 'no tiene', 'ninguno', 'ninguna', 'sin instagram', 'nada'}


def _es_ig_de_relleno(valor):
    """True para un relleno de la lista o un valor sin ninguna letra ni numero ('.', '-', '?')."""
    limpio = (valor or '').strip().strip('@').lower()
    return bool(limpio) and (limpio in _IG_DE_RELLENO or not any(c.isalnum() for c in limpio))


def _valor_nuevo(campo, crudo):
    """Lo que se guardaria en `campo` para lo que se escribio, o `ErrorDeAccion` con el motivo."""
    from app.services.closer_service import (
        SIN_DATO, normalizar_email, normalizar_instagram, normalizar_telefono,
    )

    rotulo, largo = CAMPOS_DEL_CLIENTE[campo][1:] if campo in CAMPOS_DEL_CLIENTE else EXAMEN
    if crudo is not None and not isinstance(crudo, str):
        raise ErrorDeAccion(f'El {rotulo} tiene que ser texto.', campo)
    texto = (crudo or '').strip()

    if campo == 'nombre':
        if not texto:
            raise ErrorDeAccion('El nombre no puede quedar vacío.', campo)
        valor = texto
    elif campo == 'email':
        valor = normalizar_email(texto)
        # Vacio o "n/a" es borrar el correo, que se puede. Lo que no se puede es escribir uno que
        # no es un correo y que se guarde vacio creyendo que se guardo.
        if texto.lower() not in SIN_DATO and not (valor and _FORMA_DE_CORREO.match(valor)):
            raise ErrorDeAccion(f'«{texto}» no es un correo válido.', campo)
    elif campo == 'telefono':
        valor = normalizar_telefono(texto)
        if valor and not any(c.isdigit() for c in valor):
            raise ErrorDeAccion(f'«{texto}» no es un teléfono: no tiene ningún número.', campo)
    elif campo == 'instagram':
        valor = normalizar_instagram(texto)
        # Un relleno quiere decir "no tiene instagram": se guarda vacio, como el 'n/a'.
        # `update_client` lo guarda tal cual; aca no, por lo que cruza guardado (ver arriba).
        if _es_ig_de_relleno(valor):
            valor = None
    else:
        valor = texto or None

    if valor and len(valor) > largo:
        raise ErrorDeAccion(f'El {rotulo} es demasiado largo: el máximo es {largo} caracteres.',
                            campo)
    return valor


def _otro_cliente_con(cliente, campo, valor):
    """El OTRO cliente al que ya pertenece ese contacto, o None.

    El mismo cruce que `create_or_update_client` y `comercial_service.clientes_de_ventas`: correo
    e instagram sin mayusculas (y el instagram sin la '@'), y el telefono por sus ultimos 8
    DIGITOS, sin mirar como esta escrito —'+591 7123-4567' y '59171234567' son el mismo—. Ante dos
    candidatos gana el mas viejo, que es el que esas funciones encuentran primero.
    """
    from sqlalchemy import func

    from app.models import Client
    from app.services.comercial_service import _ultimos8

    otros = Client.query.filter(Client.id != cliente.id).order_by(Client.id)
    if campo == 'email':
        return otros.filter(func.lower(Client.email) == valor.lower()).first()
    if campo == 'instagram':
        ig = valor.lstrip('@').lower()
        return otros.filter(func.lower(func.replace(Client.instagram, '@', '')) == ig).first()
    ultimos = _ultimos8(valor)
    if not ultimos:
        return None
    # En memoria y no con un LIKE: el LIKE sobre el texto crudo no ve el mismo numero escrito con
    # otros espacios. Son unas miles de filas de tres columnas, una vez por edicion.
    return next((c for c in otros.filter(Client.phone.isnot(None)).all()
                 if _ultimos8(c.phone) == ultimos), None)


# Campo de la ficha -> tipo de dato de la persona (`PersonIdentity.kind`).
_KIND_DE_CAMPO = {'email': 'email', 'instagram': 'instagram', 'telefono': 'phone'}


def _otra_persona_con(cliente, campo, valor):
    """El cliente de OTRA persona que ya tiene ese correo, o None. Solo el correo: alcanza solo para
    reconocer a alguien (`person_service.buscar`); un instagram o teléfono secundario de otra persona
    puede ser un dato viejo o compartido y no frena una corrección."""
    from app.models import Client
    from app.services import person_service

    if campo != 'email' or not valor:
        return None
    otras = person_service.duenos('email', person_service.normalizar('email', valor)) - {cliente.person_uuid}
    if not otras:
        return None
    return Client.query.filter(Client.person_uuid.in_(otras), Client.id != cliente.id).order_by(Client.id).first()


def _corregir_en_la_persona(cliente, cambios, usuario):
    """Corregir un dato de contacto es corregir el principal de la persona (docs/plan_personas.md):
    el nuevo pasa a principal y el anterior se da de baja, porque estaba mal. Borrarlo lo da de baja.
    Los usos (el mail de pago, el de la Academia) no se tocan: son la excepción y siguen siendo suyos.
    Queda un `PersonEvent` con quién y desde qué valor. No hace commit."""
    from app.services import person_service

    db.session.flush()  # un cliente sin persona la recibe al guardar (`person_service.mantener`)
    person = cliente.person
    if person is None:
        return
    for campo, (antes, nuevo) in cambios.items():
        kind = _KIND_DE_CAMPO.get(campo)
        if campo == 'nombre':
            person.full_name = nuevo
        if not kind:
            continue
        if nuevo and person_service.normalizar(kind, nuevo):
            person_service.hacer_principal(person, kind, nuevo, usuario, reason='corregido en la ficha',
                                           corrige=True)
        elif antes:
            # Borrado: el dato que tenía estaba mal y se da de baja.
            person_service.retirar(person, kind, antes, usuario, reason='borrado en la ficha')


def _agregar_a_la_persona(cliente, agregados):
    """Un dato más que también es válido: se suma a la persona como secundario y el principal no
    cambia (ni la columna del cliente). No hace commit."""
    from app.services import person_service

    db.session.flush()
    if cliente.person is None:
        return
    pares = [(k, v) for k, v in ((_KIND_DE_CAMPO[c], person_service.normalizar(_KIND_DE_CAMPO[c], valor))
                                 for c, valor in agregados.items()) if v]
    person_service.anotar(cliente.person, pares, 'ficha')


def _para_la_bitacora(valor):
    return repr(valor) if valor else 'vacío'


def editar_datos(appt, datos, usuario):
    """Corrige los datos de contacto del cliente de esta agenda, y el examen y la fuente de la
    agenda.

    Llegan solo los campos que se tocaron; los que llegan pero quedan igual despues de normalizar
    (un '@ana' sobre un 'ana') no cuentan como cambio. Se valida TODO antes de escribir nada: un
    choque en el telefono no puede dejar el nombre guardado a medias.

    La fuente se sumo el 09/10/2026 (pedido del usuario: «al darle en editar en el modal no puedo
    modificar la fuente del lead»). Es la misma correccion que la del historial
    (`ficha_agendas_service`): del catalogo, con el setter y la fila del Tablero que le
    corresponden. Viaja en este pedido y no en otro para que se guarde todo o nada.
    """
    from sqlalchemy.exc import IntegrityError

    from app.services import ficha_agendas_service as agendas
    from app.services.booking_service import BookingService

    pedidos = [c for c in (*CAMPOS_DEL_CLIENTE, 'examen', 'fuente') if c in datos]
    if not pedidos:
        raise ErrorDeAccion('No hay nada que guardar.')
    # `agregar: ['email', ...]`: esos datos no corrigen el principal, se suman como otro válido.
    agregar = set(datos.get('agregar') or []) & set(_KIND_DE_CAMPO) if isinstance(datos.get('agregar'), list) else set()

    cliente = appt.client
    cambios = {}
    agregados = {}
    for campo in pedidos:
        if campo == 'fuente':
            # De la agenda, como el examen: no necesita cliente.
            nueva = agendas.validar_fuente(datos['fuente'], appt.origin)
            if nueva:
                cambios['fuente'] = (appt.origin, nueva)
            continue
        nuevo = _valor_nuevo(campo, datos[campo])
        if campo == 'examen':
            antes = appt.examen
        elif cliente is None:
            raise ErrorDeAccion('Esta agenda no tiene cliente: no hay a quién corregirle los datos '
                                'de contacto.', campo)
        else:
            antes = getattr(cliente, CAMPOS_DEL_CLIENTE[campo][0])
        if campo in agregar:
            if nuevo:
                agregados[campo] = nuevo
            continue
        if (antes or None) != nuevo:
            cambios[campo] = (antes, nuevo)

    if not cambios and not agregados:
        return {'id': appt.id, 'cambios': {}}

    # En el orden del cruce de `create_or_update_client`: si chocan dos, se nombra el que ese cruce
    # usaria primero para fusionar.
    for campo in ('email', 'instagram', 'telefono'):
        nuevo = cambios.get(campo, (None, None))[1] or agregados.get(campo)
        otro = (_otro_cliente_con(cliente, campo, nuevo) or _otra_persona_con(cliente, campo, nuevo)) if nuevo else None
        if otro:
            nombre = otro.full_name or otro.email or f'cliente #{otro.id}'
            raise ChoqueDeContacto(
                f'El {CAMPOS_DEL_CLIENTE[campo][1]} «{nuevo}» ya es de otro cliente: {nombre} '
                f'(#{otro.id}). '
                'No se fusionan solos: si son la misma persona hay que unir los dos clientes; si '
                'no, revisá el dato.', campo, {'id': otro.id, 'nombre': nombre})

    # Antes de tocar el contacto: la fila del Tablero se encuentra por el que el cliente TIENE.
    espejo = agendas.espejo_en_el_tablero(appt) if 'fuente' in cambios else None

    for campo, (_, nuevo) in cambios.items():
        if campo == 'examen':
            appt.examen = nuevo
        elif campo == 'fuente':
            agendas.poner_fuente(appt, nuevo, espejo)
        else:
            setattr(cliente, CAMPOS_DEL_CLIENTE[campo][0], nuevo)
    if cliente is not None:
        _corregir_en_la_persona(cliente, {c: v for c, v in cambios.items() if c in CAMPOS_DEL_CLIENTE}, usuario)
        if agregados:
            _agregar_a_la_persona(cliente, agregados)
    try:
        db.session.commit()
    except IntegrityError:
        # `Client.email` es `unique`: solo pasa si otro guardo ese correo entre la comprobacion de
        # arriba y este commit.
        db.session.rollback()
        raise ErrorDeAccion('Ese correo se lo acaban de poner a otro cliente. Volvé a abrir la '
                            'ficha para ver con quién choca.', 'email') from None

    rotulos = {**{c: v[1] for c, v in CAMPOS_DEL_CLIENTE.items()}, 'examen': EXAMEN[0],
               'fuente': 'fuente'}
    detalle = '; '.join([f'{rotulos[c]}: {_para_la_bitacora(a)} → {_para_la_bitacora(n)}'
                         for c, (a, n) in cambios.items()]
                        + [f'{rotulos[c]} agregado: {_para_la_bitacora(v)}' for c, v in agregados.items()])
    BookingService.log_lead_event(appt.id, usuario.id, 'datos_editados',
                                  f'{usuario.username} corrigió los datos del lead: {detalle}.')

    return {'id': appt.id, 'cambios': {c: n for c, (_, n) in cambios.items()},
            'agregados': agregados}


# --- Registro de eventos ----------------------------------------------------------------------
#
# Decision explicita del usuario (29/09/2026), tomada sabiendo lo que cuesta: el registro DEJA de
# ser una auditoria. Una descripcion se puede reescribir y una fila se puede borrar, incluidas las
# que dejan las correcciones de la propia ficha —el total a pagar, el programa, el estado de una
# agenda—, asi que el rastro de un cambio se puede hacer desaparecer desde la misma pantalla que
# lo produjo. Queda escrito aca porque es lo que alguien se va a preguntar dentro de seis meses,
# cuando un evento no cuadre con lo que dice la base.
#
# Lo que si se comprueba: que el evento sea de ESTE lead. Sin eso, el id de la URL alcanzaria para
# borrar el registro de cualquier otro.


def _evento_del_lead(appt, evento_id):
    """El evento pedido, si pertenece a alguna agenda de este cliente. `ErrorDeAccion` si no."""
    from app.models import LeadEventLog

    evento = db.session.get(LeadEventLog, evento_id)
    if not evento:
        raise ErrorDeAccion('Ese evento no existe.')

    if appt.client_id:
        propias = {a.id for a in Appointment.query.filter_by(client_id=appt.client_id).all()}
    else:
        propias = {appt.id}
    if evento.appointment_id not in propias:
        raise ErrorDeAccion('Ese evento no es de este lead.')
    return evento


def editar_evento(appt, datos, usuario):
    """Reescribe el texto de un evento del registro."""
    texto = _texto(datos, 'detalle', obligatorio=True)
    evento = _evento_del_lead(appt, datos.get('evento_id'))
    evento.description = texto
    db.session.commit()
    return {'id': evento.id, 'detalle': evento.description}


def crear_evento(appt, datos, usuario):
    """Agrega a mano una fila al registro de eventos de esta agenda.

    Pedido del usuario (29/09/2026): "que los demás datos de las pestañas de historial también se
    puedan eliminar o crear nuevos". Queda con quien la escribe como autor y con su propio tipo
    (`nota_manual`), para que se distinga de lo que registra el sistema solo.
    """
    from app.models import LeadEventLog

    texto = _texto(datos, 'detalle', obligatorio=True)
    evento = LeadEventLog(appointment_id=appt.id, user_id=usuario.id, action_type='nota_manual',
                          description=texto)
    db.session.add(evento)
    db.session.commit()
    return {'id': evento.id, 'detalle': evento.description}


def borrar_evento(appt, datos, usuario):
    """Saca una fila del registro. No se puede deshacer: la fila se borra, no se marca."""
    evento = _evento_del_lead(appt, datos.get('evento_id'))
    borrado = evento.id
    db.session.delete(evento)
    db.session.commit()
    return {'id': borrado, 'borrado': True}


# --- Borrar el plan de cuotas ----------------------------------------------------------------

def _plural(n, palabra):
    return f'{n} {palabra}' + ('' if n == 1 else 's')


def borrar_plan(appt, datos, usuario):
    """Borra el plan de cuotas entero del cliente, desde el historial.

    Pedido del usuario (29/09/2026): "que los demás datos de las pestañas de historial también se
    puedan eliminar o crear nuevos". Es el plan que muestra el historial: TODAS las cuotas del
    cliente, las marcadas como pagadas incluidas —un plan armado mal se rehace de cero—.

    Lo que NO toca: los pagos. Una cuota «pagada» es solo la marca en el cronograma; el dinero
    cobrado vive en la sección Pagos (`FinancialSale` y su espejo en `Payment`), así que lo pagado
    y la deuda quedan igual. Sin plan, la próxima cuota del cliente pasa a «sin cronograma» si
    todavía debe (`CloserFollowUpService._proxima_cuota`).
    """
    from app.models import InstallmentPlan
    from app.services.booking_service import BookingService

    if not appt.client_id:
        raise ErrorDeAccion('Esta agenda no tiene cliente: no hay plan de cuotas que borrar.')
    cuotas = InstallmentPlan.query.filter_by(client_id=appt.client_id).all()
    if not cuotas:
        raise ErrorDeAccion('Este cliente no tiene plan de cuotas.')

    pagadas = sum(1 for c in cuotas if (c.estado or '').lower() == 'pagado')
    total = round(sum(c.monto or 0 for c in cuotas), 2)
    for cuota in cuotas:
        db.session.delete(cuota)
    db.session.commit()

    detalle = f'{_plural(len(cuotas), "cuota")} por ${total:,.0f}'
    if pagadas:
        detalle += f', {_plural(pagadas, "marcada")} como pagada'
    BookingService.log_lead_event(
        appt.id, usuario.id, 'plan_borrado',
        f'{usuario.username} borró el plan de cuotas desde el historial de la ficha: {detalle}.')
    return {'borradas': len(cuotas), 'pagadas': pagadas}


# --- Estado de una agenda ---------------------------------------------------------------------

def estado_agenda(appt, datos, usuario, *, desde='el historial de la ficha'):
    """Corrige el pre call o el post call de UNA agenda.

    Es la misma escritura que `PATCH /comercial/agendas/<id>` —los mismos dos mapas, la misma
    marca de reportada y la misma entrada en la bitacora—, con la diferencia de que se llega por
    la ficha. Existe porque el historial lista TODAS las agendas del cliente y desde ahi hay que
    poder corregir cualquiera, no solo la que la ficha tiene abierta: la ruta ya recibe el id de
    la agenda y `permisos_de` la comprueba contra esa, asi que corregir la de hace tres meses pasa
    por el mismo permiso que corregir la de hoy.

    `desde` es de donde vino la correccion, para la bitacora: la edicion en lote de Revisar
    (10/10/2026) corrige el pre call de cada agenda con esta misma funcion.
    """
    from app.services import motivo_estado_service
    from app.services.booking_service import BookingService
    from app.services.comercial_service import POST_CALL_A_CLOSER_RESULT, PRE_CALL_A_RESULT

    campo, valor = datos.get('campo'), datos.get('valor')
    if campo == 'pre_call' and valor in PRE_CALL_A_RESULT:
        anterior, columna, nuevo = appt.result, 'result', PRE_CALL_A_RESULT[valor]
        motivo = _motivo_correccion(anterior, nuevo, datos)
        appt.result = nuevo
    elif campo == 'post_call' and valor in POST_CALL_A_CLOSER_RESULT:
        anterior, columna, nuevo = appt.closer_result, 'closer_result', POST_CALL_A_CLOSER_RESULT[valor]
        motivo = _motivo_correccion(anterior, nuevo, datos)
        appt.closer_result = nuevo
        # Darle un resultado a la llamada es reportarla: sin esto la agenda seguiria apareciendo
        # en el mazo del closer como pendiente de reportar.
        appt.closer_processed = valor != 'pendiente'
    else:
        raise ErrorDeAccion('Ese campo o ese valor no se pueden corregir.')

    if motivo:
        motivo_estado_service.registrar(appt, usuario, nuevo, motivo)
    db.session.commit()
    BookingService.log_lead_event(
        appt.id, usuario.id, 'status_changed',
        f'{usuario.username} corrigió {columna} desde {desde}: '
        f'{anterior!r} -> {nuevo!r}.')
    return {'id': appt.id, 'campo': campo, 'valor': valor, 'anterior': anterior}


def _motivo_correccion(anterior, nuevo, datos):
    """El motivo que pide corregir a mano la agenda a «Reagendado», «No Show» o «Cancelado», o None
    (ver `motivo_estado_service.para_correccion`). Falla antes de tocar la agenda."""
    from app.services import motivo_estado_service

    try:
        return motivo_estado_service.para_correccion(anterior, nuevo, datos.get('motivo'))
    except motivo_estado_service.MotivoInvalido as e:
        raise ErrorDeAccion(str(e), 'motivo') from None


# --- Agenda nueva -----------------------------------------------------------------------------

def crear_agenda(appt, datos, usuario):
    """Agenda otra llamada con el MISMO cliente, desde el historial.

    Pasa por el camino de Thalamus (`app/agendas_v2/manual.py`), que a su vez usa
    `BookingService.create_appointment`: la notificacion al closer, el espejo al `Lead` del pipeline
    y su cambio de etapa, mas el evento con Meet, la invitacion al lead y los avisos.

    El closer por defecto es el de la agenda desde la que se abre la ficha, no quien aprieta el
    boton: la direccion comercial agenda PARA el closer del lead, no para si misma.
    """
    if not appt.client_id:
        raise ErrorDeAccion('Esta agenda no tiene cliente: no hay a quién agendarle.')

    cuando = _texto(datos, 'fecha', obligatorio=True)
    try:
        inicio = datetime.fromisoformat(cuando.replace('Z', ''))
    except ValueError:
        raise ErrorDeAccion('La fecha tiene que ser "AAAA-MM-DDTHH:MM".') from None

    closer_id = datos.get('closer_id') or appt.closer_id
    if not closer_id:
        raise ErrorDeAccion('Falta el closer al que se le agenda la llamada.')
    closer = db.session.get(User, int(closer_id))
    if not closer:
        raise ErrorDeAccion('No se encontró el closer al que se le agenda la llamada.')

    # El camino de Thalamus (Meet con invitación, payload, avisos). Es OTRA llamada a propósito, así que
    # si el lead ya tiene una abierta se suma como adicional, no se la mueve.
    from app.agendas_v2 import manual
    try:
        nueva, con_evento = manual.agendar(
            appt.client, closer, inicio, usuario, via='ficha', fuente=(datos.get('fuente') or appt.origin or 'ficha'),
            decision='adicional', anterior=appt, sesion=datos.get('sesion'))
    except manual.AgendaManualError as e:
        raise ErrorDeAccion(e.mensaje) from None
    return {'id': nueva.id, 'fecha': _iso_dt(nueva.start_time), 'con_evento': con_evento}


# --- Agenda de una venta ----------------------------------------------------------------------

def agenda_para_vender(client_id, usuario):
    """`(agenda, creada)` en la que declarar una venta de este cliente; `(None, False)` si no existe.

    `/closer/sales/new` declaraba la venta de cualquier cliente, tuviera agenda o no. Esa pagina
    ahora lleva al mazo y la venta se declara en la ficha, que cuelga de una agenda: la de un
    cliente sin ninguna es de solo lectura. Si tiene, es la misma con la que se abre su ficha
    (`resolver_lead`: la mas reciente, o el ancla de un cliente que ya compro). Si no, se crea una
    a nombre del closer que vende.

    Nace procesada, para no aparecer en el mazo como una llamada sin reportar, y en 'Pendiente',
    para que la venta la marque 'Show up' (`mark_sale_appointment_as_show_up` solo pisa ese
    estado). Nacer en 'Show up', como el ancla de las ventas historicas, contaria una asistencia
    aunque el closer cierre la ficha sin vender.
    """
    from app.services.ficha_lead_service import resolver_lead

    appt, cliente = resolver_lead(client_id=client_id)
    if not cliente:
        return None, False
    if appt:
        return appt, False

    # La direccion comercial vende PARA un closer (lo elige en la venta): la agenda queda en el
    # placeholder «otro», el mismo de las ventas de vendedor desconocido.
    closer = usuario if getattr(usuario, 'role', None) == 'closer' else (
        User.query.filter_by(username='otro', role='closer').first()
        or User.query.filter_by(role='closer', is_active=True).first())
    if not closer:
        raise ErrorDeAccion('No hay ningún closer al que dejarle la agenda de la venta.')

    appt = Appointment(closer_id=closer.id, client_id=cliente.id, start_time=datetime.utcnow(),
                       origin='Venta sin agenda', last_stage='Nueva', closer_result='Pendiente',
                       closer_processed=True, seguimiento_realizado=True)
    db.session.add(appt)
    db.session.flush()
    lead_log_service.evento(appt, 'agenda_para_venta',
                            'Agenda creada para declarar una venta: el cliente no tenía ninguna.', usuario)
    db.session.commit()
    return appt, True


_EMAIL_VALIDO = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')


def _cliente_con_ese_contacto(email, instagram, telefono):
    """El cliente que ya tiene ese correo, instagram o telefono, en el orden de confianza de
    `BookingService.create_or_update_client`: el correo identifica, el instagram y el telefono
    se reciclan entre cuentas."""
    from sqlalchemy import func

    from app.models import Client

    candidatos = [func.lower(Client.email) == email]
    if instagram:
        candidatos.append(func.lower(func.replace(Client.instagram, '@', '')) == instagram.lower())
    if telefono and len(telefono) >= 8:
        candidatos.append(Client.phone.like(f'%{telefono[-8:]}%'))
    for condicion in candidatos:
        cliente = Client.query.filter(condicion).first()
        if cliente:
            return cliente
    return None


def cliente_para_vender(datos, usuario):
    """`(agenda, cliente, nuevo)` para venderle a alguien que el buscador no encontro.

    `/closer/sales/new` le vendia a cualquiera, estuviera o no en el sistema: el cliente lo creaba
    la venta misma. En la ficha la venta cuelga de una agenda, asi que el cliente tiene que existir
    antes. Si el correo, el instagram o el telefono ya son de alguien, es ESE cliente, tal como esta:
    el buscador no lo encontro porque se lo busco distinto, y renombrarlo con lo que se tipeo aca
    pisaria su nombre de verdad. Si no, se crea con `BookingService.create_or_update_client`, la
    misma funcion con la que la venta va a resolver al comprador: crearlo con otra regla dejaria la
    agenda en un cliente y la venta en otro.

    Nombre y correo son obligatorios. Sin correo el cliente nace con uno inventado (`no-email-…`),
    la venta lo vuelve a pedir y la Academia no tiene con que darle el acceso.
    """
    from app.services.booking_service import BookingService

    nombre = _texto(datos, 'nombre')
    if not nombre:
        raise ErrorDeAccion('Falta el nombre del cliente.', 'nombre')
    email = (datos.get('email') or '').strip().lower()
    if not _EMAIL_VALIDO.match(email):
        raise ErrorDeAccion('Falta un email válido.', 'email')
    instagram = (datos.get('instagram') or '').strip().lstrip('@') or None
    telefono = (datos.get('telefono') or '').strip() or None

    from app.services import person_service

    # Primero la persona (docs/plan_personas.md): si ya existe, su cliente; si no, el cruce de antes.
    person = person_service.buscar(nombre, email=email, instagram=instagram, phone=telefono)
    cliente = (person_service.cliente_de(person, crear=False) if person else None) \
        or _cliente_con_ese_contacto(email, instagram, telefono)
    nuevo = cliente is None
    if nuevo:
        # La misma regla que la venta (`sheets_service.post_to_sheets`): la persona y su cliente.
        person = person_service.resolver(nombre, email, instagram, telefono, fuente='ficha')
        cliente = person_service.cliente_de(person)
        db.session.commit()
        cliente = BookingService.create_or_update_client(
            {'name': nombre, 'email': email, 'instagram': instagram, 'phone': telefono}, client_id=cliente.id)
    appt, _ = agenda_para_vender(cliente.id, usuario)
    return appt, cliente, nuevo


# --- Programa del cliente ---------------------------------------------------------------------

# El prefijo de programa de un `tipo_pago` ("RR - Parcial"), y el hueco que dejan los datos
# historicos cuando ese prefijo nunca se escribio ("Desconocido - Seña").
_PREFIJO_PROGRAMA = re.compile(r'^\s*[A-Za-z]{2,3}\s*-\s*')
_PREFIJO_VACIO = re.compile(r'^\s*desconocido\s*-\s*', re.IGNORECASE)


def _tipo_pago_con_programa(crudo, codigo):
    """`tipo_pago` reetiquetado con otro programa, conservando el tipo de pago escrito.

    'Parcial' -> 'RR - Parcial'; 'Desconocido - Seña' -> 'RR - Seña'; 'AL - Cuota' -> 'RR - Cuota'.
    `None` cuando no hay ningun tipo de pago que conservar: inventarle uno ("Cuota") le daria de
    comer un dato falso a la validacion de secuencia de pagos, que es peor que no arreglar nada.
    """
    from app.services.sheets_service import SheetsService

    texto = (crudo or '').strip()
    if SheetsService.parse_tipo_pago(texto)[0]:
        texto = _PREFIJO_PROGRAMA.sub('', texto, count=1)
    else:
        texto = _PREFIJO_VACIO.sub('', texto, count=1)
    texto = texto.strip()
    return f'{codigo} - {texto}' if texto else None


def programa(appt, datos, usuario):
    """Asigna (o corrige) el programa del cliente que ya compro.

    El programa de un cliente no es una columna suya: esta escrito en el prefijo de
    `FinancialSale.tipo_pago`, que es de donde lo leen `_client_program_code`, la clasificacion
    de ventas del libro comercial, el espejo a Enrollment/Payment y la validacion de secuencia de
    pagos. Por eso asignarlo es reetiquetar sus ventas —lo mismo que hace la edicion en lote de
    Operaciones— y no escribir un dato nuevo en paralelo que despues diga otra cosa.

    Existe por los datos historicos: 281 de las 897 ventas de la base local llegan sin prefijo
    ('Parcial', 'Cuota') o con uno que no es un codigo ('Desconocido - Parcial'). Son los que el
    libro comercial agrupa bajo "Sin programa", y hasta ahora el closer los veia en la lista y no
    tenia desde donde arreglarlos. El texto detras del prefijo se conserva tal cual: es el tipo de
    pago, y no es lo que se esta corrigiendo.

    Con ventas de MAS DE UN programa se niega. Cual de los dos vale no lo puede decidir un
    desplegable, y pisar el otro seria borrar una compra: eso se corrige venta por venta desde el
    historial del cliente.

    **No se propaga a Google Sheets**, igual que `PUT /closer/sales/<id>`, que es la correccion de
    ventas que el closer ya tenia. La hoja conserva el valor viejo.
    """
    # `_ventas_del_cliente` es privada a proposito: es el mismo cruce cliente-ventas (email /
    # instagram / ultimos 8 del telefono) con el que la lectura de la ficha resolvio las ventas
    # que se estan mostrando. Rehacerlo aca con otro criterio dejaria ventas sin reetiquetar que
    # la ficha si cuenta.
    from app.models import InstallmentPlan
    from app.services.closer_followup_service import PROGRAM_CODE_NAMES
    from app.services.ficha_lead_service import _ventas_del_cliente
    from app.services.sheets_service import SheetsService

    codigo = (datos.get('programa_code') or '').strip().upper()
    if codigo not in PROGRAM_CODE_NAMES:
        raise ErrorDeAccion('Elegí uno de los programas de la lista.')
    if not appt.client:
        raise ErrorDeAccion('Esta agenda no tiene cliente: no hay a quién ponerle un programa.')

    ventas = _ventas_del_cliente(appt.client)
    if not ventas:
        raise ErrorDeAccion('Este cliente todavía no tiene ninguna venta, y el programa sale de '
                            'la venta: primero hay que declararla.')

    codigos = {SheetsService.parse_tipo_pago(v.tipo_pago)[0] for v in ventas} - {None}
    if len(codigos) > 1:
        nombres = ', '.join(sorted(PROGRAM_CODE_NAMES.get(c, c) for c in codigos))
        raise ErrorDeAccion(f'Este cliente tiene ventas de más de un programa ({nombres}): cuál '
                            'vale no lo puede decidir un desplegable. Corregí la venta que esté '
                            'mal desde el historial del cliente.')
    anterior = next(iter(codigos), None)

    reetiquetadas = 0
    for v in ventas:
        nuevo = _tipo_pago_con_programa(v.tipo_pago, codigo)
        if nuevo and nuevo != v.tipo_pago:
            v.tipo_pago = nuevo
            reetiquetadas += 1
    if not reetiquetadas and anterior != codigo:
        raise ErrorDeAccion('Ninguna venta de este cliente tiene escrito el tipo de pago, así que '
                            'no hay dónde anotar el programa. Corregí la venta desde el historial '
                            'del cliente.')

    # El plan de cuotas cuelga del par (cliente, programa). Sin mover tambien el plan, el
    # cronograma que ya existia quedaria colgado de un programa que este cliente ya no tiene y la
    # ficha lo mostraria vacio.
    InstallmentPlan.query.filter(
        InstallmentPlan.client_id == appt.client_id,
        InstallmentPlan.programa_code.is_(None) if anterior is None
        else InstallmentPlan.programa_code.in_([anterior, None]),
    ).update({'programa_code': codigo}, synchronize_session=False)

    db.session.commit()

    from app.services.booking_service import BookingService
    BookingService.log_lead_event(
        appt.id, usuario.id, 'programa_asignado',
        f'{usuario.username} puso el programa {PROGRAM_CODE_NAMES[codigo]} '
        f'(antes: {PROGRAM_CODE_NAMES.get(anterior) or "sin programa"}). '
        f'{reetiquetadas} venta(s) reetiquetada(s).')

    return {'id': appt.id, 'programa_code': codigo,
            'programa_nombre': PROGRAM_CODE_NAMES[codigo], 'ventas': reetiquetadas}


# --- Baja del cliente -------------------------------------------------------------------------

def baja(appt, datos, usuario):
    """Da de baja a un cliente que ya compro.

    No se toca `closer_result`: la llamada ocurrio y fue una venta, y reescribirla como "Lead
    Perdido" falsearia el historial de la agenda y el embudo. La baja queda como seguimiento
    cerrado mas un comentario en el hilo del cliente, que es donde el equipo la lee.

    Y queda marcada en el cliente (`baja_service.dar_de_baja`): desde ahi no debe nada, sale de
    las listas de cobro y no dispara avisos. Lo que pago no se toca. Si se pidio un seguimiento a
    futuro, es el unico suyo que sigue apareciendo (ver `baja_service.seguimiento_en_pie`).

    La marca va ANTES del guardado del mazo: ese guardado comitea (la bitacora del lead), y la
    baja y su seguimiento tienen que quedar en el mismo commit.
    """
    from app.services import baja_service

    # Se guarda la etiqueta y no la clave del desplegable: es lo que se lee en el hilo, en el
    # seguimiento y en la cabecera de la ficha.
    motivo = baja_service.motivo_legible(_texto(datos, 'motivo', obligatorio=True))
    if appt.client:
        baja_service.dar_de_baja(appt.client, motivo, usuario)
    aplicar_cambios(appt, {
        'seguimiento_tipo': 'cerrada',
        'seguimiento_sub': f'{baja_service.PREFIJO_SEGUIMIENTO} {motivo}',
        'seguimiento_realizado': not datos.get('fecha_seguimiento'),
        'fecha_seguimiento': datos.get('fecha_seguimiento'),
    }, usuario)
    lead_log_service.nota(f'Cliente dado de baja por {usuario.username}. Motivo: {motivo}.', usuario, appt=appt)
    db.session.commit()
    return {'id': appt.id, 'motivo': motivo, 'baja': baja_service.descriptor(appt.client)}


def revertir_baja(appt, datos, usuario):
    """Deshace la baja del cliente de esta agenda: vuelve a deber y vuelve a las listas de cobro.

    Es directo y seguro porque la baja no destruyo nada: la deuda sale de lo negociado menos lo
    pagado y el cronograma de cuotas quedo intacto, asi que borrar la marca los devuelve exactos.
    El seguimiento que cerro la baja queda como esta (es historial); el cliente vuelve a la cola de
    cobro, que lista a todo cliente comprado.

    Queda escrito en el hilo del cliente y en la bitacora del lead, con la baja que se deshizo.
    """
    from app.services import baja_service
    from app.services.booking_service import BookingService
    from app.services.closer_followup_service import CloserFollowUpService

    cliente = appt.client
    anterior = baja_service.revertir(cliente) if cliente else None
    if anterior is None:
        raise ErrorDeAccion('Este cliente no está dado de baja.')

    deuda = CloserFollowUpService._client_debt(cliente.id)
    de_cuando = f"la del {anterior['fecha_legible']}"
    if anterior.get('motivo'):
        de_cuando += f" («{anterior['motivo']}»)"
    texto = (f'{usuario.username} revirtió la baja del cliente ({de_cuando}). '
             f'Vuelve a deber ${deuda:,.2f}.')
    lead_log_service.nota(texto, usuario, cliente=cliente)
    BookingService.log_lead_event(appt.id, usuario.id, 'baja_revertida', texto)
    db.session.commit()
    return {'id': appt.id, 'deuda': deuda, 'baja_anterior': anterior}


# --- Nota del equipo --------------------------------------------------------------------------

def nota(appt, datos, usuario):
    """Suma una nota al hilo de la agenda y avisa a quien corresponda.

    Mismo comportamiento que `POST /closer/deck/comments/<id>`: el comentario, su entrada en la
    bitacora y la notificacion dirigida al setter del lead (o al rol entero si el lead es de
    ManyChat y no tiene setter concreto).
    """
    from app.services import avisos_service

    texto = _texto(datos, 'texto', obligatorio=True)
    # El hilo de la pestaña Confirmación en el que se escribió (ADR-W346); va en el payload, sin columna.
    tema = datos.get('tema') if datos.get('tema') in lead_log_service.TEMAS_NOTA else None
    entrada = lead_log_service.nota(texto, usuario, appt=appt, payload={'tema': tema} if tema else None)
    entrada.parent_id = datos.get('parent_id')
    db.session.flush()

    # A quién se avisa: los elegidos en «Notificar a» o, si no, el setter del lead (o todos los setters si
    # es de ManyChat y no tiene uno).
    destinatarios = datos.get('notificar')
    nombre = appt.client.full_name if appt.client else 'Sin Nombre'
    if isinstance(destinatarios, list) and destinatarios:
        destino = ('grupo', [int(x) for x in destinatarios])
    elif appt.origin != 'Instagram' and appt.setter_id:
        destino = ('user', appt.setter_id)
    else:
        destino = ('rol', 'setter')
    titulo = {'confirmacion': f'Nota de confirmación · {nombre}',
              'llamada': f'Nota para la llamada · {nombre}'}.get(tema, f'Nota sobre {nombre}')
    avisos_service.avisar('nota', *destino, titulo, f'{usuario.username}: {texto}',
                          origen='log', origen_id=entrada.id, person_uuid=entrada.person_uuid)
    db.session.commit()
    return lead_log_service.a_dict(entrada)


# --- Eliminar ---------------------------------------------------------------------------------

def eliminar(appt, usuario):
    """Borra la agenda. `agenda_siguiente` es la cita que le queda al cliente (la más reciente):
    si se borró la agenda con la que estaba abierta la ficha, la ficha se vuelve a abrir en esa, y
    si es None el lead ya no tiene agendas y la ficha se cierra."""
    from app.services.booking_service import BookingService

    otra = BookingService.otra_agenda_del_cliente(appt)
    ok, error = BookingService.eliminar_agenda(appt)
    if not ok:
        raise ErrorDeAccion(error or 'No se pudo eliminar la agenda.')
    return {'message': 'Agenda eliminada', 'agenda_siguiente': otra.id if otra else None}


def buscar_agenda(appt_id):
    return db.session.get(Appointment, appt_id)
