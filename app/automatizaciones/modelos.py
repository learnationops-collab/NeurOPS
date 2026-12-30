"""Tablas del motor de automatizaciones (prefijo aut_ para lo del motor, ig_ para lo de Instagram).

  · AutFlujo: el flujo que arma el equipo. `grafo` es el borrador que edita el lienzo; lo que corre
    es una AutFlujoVersion publicada (copia congelada), así editar no rompe a quien está en medio.
  · IgContacto: una persona que le escribió a la cuenta (por su IGSID, el id que Instagram le da
    para esta cuenta). Guarda la ventana de 24 h y la pausa del bot cuando escribe un humano.
  · AutEjecucion: un contacto recorriendo una versión de un flujo (en qué nodo está, qué espera).
  · IgMensaje: cada mensaje de la conversación, entrante o saliente, una sola vez por `mid`.
  · AutCampana: la campaña de marketing (funnel, pago u orgánica, vigencia) que manda sus palabras
    clave a un flujo. Ver `campanas.py`.
  · AutEmbudo: un embudo del Inbox (Conversión, Lead magnet…): sus fases, sus variables y si corren sus
    seguimientos automáticos. Ver `embudos.py`.
"""
from datetime import datetime, timezone

from app import db


def ahora():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class AutFlujo(db.Model):
    __tablename__ = 'aut_flujos'

    BORRADOR = 'borrador'
    ACTIVO = 'activo'
    PAUSADO = 'pausado'

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(150), nullable=False)
    estado = db.Column(db.String(20), nullable=False, default=BORRADOR)
    grafo = db.Column(db.JSON, nullable=False, default=dict)
    version_publicada_id = db.Column(
        db.Integer, db.ForeignKey('aut_flujo_versiones.id', use_alter=True, name='fk_aut_flujos_version_publicada'),
        nullable=True)
    # Desde cuándo está activo: solo atrapa mensajes posteriores (la activación nunca es retroactiva).
    activo_desde = db.Column(db.DateTime, nullable=True)
    # En qué embudo y fase vive (ADR-W204). Sin embudo: Conversión, Apertura. Al arrancar, deja al lead ahí.
    embudo_id = db.Column(db.Integer, db.ForeignKey('aut_embudos.id', ondelete='SET NULL'), nullable=True, index=True)
    fase = db.Column(db.String(20), nullable=True)
    # Es el gemelo de ese flujo para los días sin setters (`inactividad.py`, ADR-W648). A lo sumo uno por flujo.
    inactividad_de_id = db.Column(
        db.Integer, db.ForeignKey('aut_flujos.id', ondelete='SET NULL', name='fk_aut_flujos_inactividad_de'),
        nullable=True, unique=True)
    creado_en = db.Column(db.DateTime, nullable=False, default=ahora)
    actualizado_en = db.Column(db.DateTime, nullable=False, default=ahora, onupdate=ahora)

    version_publicada = db.relationship('AutFlujoVersion', foreign_keys=[version_publicada_id], post_update=True)


class AutFlujoVersion(db.Model):
    __tablename__ = 'aut_flujo_versiones'

    id = db.Column(db.Integer, primary_key=True)
    flujo_id = db.Column(db.Integer, db.ForeignKey('aut_flujos.id', ondelete='CASCADE'), nullable=False, index=True)
    numero = db.Column(db.Integer, nullable=False)
    grafo = db.Column(db.JSON, nullable=False)
    publicada_en = db.Column(db.DateTime, nullable=False, default=ahora)

    flujo = db.relationship('AutFlujo', foreign_keys=[flujo_id])

    __table_args__ = (db.UniqueConstraint('flujo_id', 'numero', name='uq_aut_flujo_versiones_numero'),)


class IgContacto(db.Model):
    __tablename__ = 'ig_contactos'

    id = db.Column(db.Integer, primary_key=True)
    igsid = db.Column(db.String(64), nullable=False, unique=True)
    username = db.Column(db.String(100))
    nombre = db.Column(db.String(150))
    # Último mensaje del contacto: abre la ventana de 24 h en la que se le puede escribir.
    ultimo_entrante_en = db.Column(db.DateTime, nullable=True)
    # Hasta cuándo el bot no le habla (escribió una persona del equipo).
    bot_pausado_hasta = db.Column(db.DateTime, nullable=True)
    variables = db.Column(db.JSON, nullable=False, default=dict)
    creado_en = db.Column(db.DateTime, nullable=False, default=ahora)
    # Sub-etapa del embudo que puso el equipo a mano (`progreso.py`); sin poner, sale de lo que pasó.
    etapa = db.Column(db.String(20), nullable=True)
    # Setter asignado a mano. Manda sobre el reparto mientras no entre por otra campaña (`bandeja.asignaciones`).
    setter_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    asignado_en = db.Column(db.DateTime, nullable=True)
    # Fase del setting que marcó el equipo (`fases.py`); sin marcar, sale de lo que pasó. Y su canal para el reporte.
    fase = db.Column(db.String(20), nullable=True)
    canal = db.Column(db.String(20), nullable=True)
    # En qué embudo está (ADR-W204). Sin embudo: Conversión, el de `fases.py`.
    embudo_id = db.Column(db.Integer, db.ForeignKey('aut_embudos.id', ondelete='SET NULL'), nullable=True, index=True)
    # «No requiere respuesta» (ADR-W235): sale de «Esperan respuesta» hasta que el lead vuelva a escribir.
    resuelta_en = db.Column(db.DateTime, nullable=True)
    # Hasta cuándo el lead vio lo que le mandamos (lectura de Instagram, «read» de WhatsApp): un saliente anterior
    # a esto se muestra «Visto» (bug #28, `visto.py`).
    lead_vio_en = db.Column(db.DateTime, nullable=True)


class IgFase(db.Model):
    """Cada cambio de fase del setting, con quién y cuándo: de acá sale el reporte del día (ADR-W184)."""
    __tablename__ = 'ig_fases'

    id = db.Column(db.Integer, primary_key=True)
    contacto_id = db.Column(db.Integer, db.ForeignKey('ig_contactos.id', ondelete='CASCADE'), nullable=False, index=True)
    fase = db.Column(db.String(20), nullable=False)
    desde = db.Column(db.String(20), nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    en = db.Column(db.DateTime, nullable=False, default=ahora, index=True)

    usuario = db.relationship('User')


class AutEjecucion(db.Model):
    __tablename__ = 'aut_ejecuciones'

    EN_CURSO = 'en_curso'
    ESPERANDO_RESPUESTA = 'esperando_respuesta'
    ESPERANDO_TIEMPO = 'esperando_tiempo'
    TERMINADA = 'terminada'
    CANCELADA = 'cancelada'
    VENTANA_VENCIDA = 'ventana_vencida'
    ERROR = 'error'
    # Un setter la movió fuera de la ventana de 24 h: arranca cuando el lead vuelva a escribir (`acciones.py`).
    PENDIENTE = 'pendiente'
    ABIERTOS = (EN_CURSO, ESPERANDO_RESPUESTA, ESPERANDO_TIEMPO)

    id = db.Column(db.Integer, primary_key=True)
    contacto_id = db.Column(db.Integer, db.ForeignKey('ig_contactos.id', ondelete='CASCADE'), nullable=False, index=True)
    version_id = db.Column(db.Integer, db.ForeignKey('aut_flujo_versiones.id'), nullable=False, index=True)
    estado = db.Column(db.String(20), nullable=False, default=EN_CURSO, index=True)
    nodo_actual = db.Column(db.String(64), nullable=True)
    # Cuándo vence la espera actual (un nodo «esperar» o el «sin respuesta» de un mensaje).
    despertar_en = db.Column(db.DateTime, nullable=True, index=True)
    # Comentario que la disparó: el primer mensaje tiene que ir como respuesta privada a ese comentario.
    comentario_id = db.Column(db.String(64), nullable=True)
    detalle = db.Column(db.String(300), nullable=True)
    iniciada_en = db.Column(db.DateTime, nullable=False, default=ahora)
    actualizada_en = db.Column(db.DateTime, nullable=False, default=ahora, onupdate=ahora)

    # Por qué entró: la campaña y la palabra clave (normalizada) que lo trajeron, fijas desde el inicio.
    campana_id = db.Column(db.Integer, db.ForeignKey('aut_campanas.id', ondelete='SET NULL'), nullable=True, index=True)
    clave = db.Column(db.String(100), nullable=True)
    # Cómo terminó calificado en esta entrada (None: todavía no se sabe). Lo escribe `registro.py`.
    califica = db.Column(db.Boolean, nullable=True)
    # El setter que le tocó por el reparto de la campaña (`reparto.py`).
    setter_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    # El anuncio de Meta (`MetaAnuncio.meta_ad_id`) del que vino el DM que la empezó, si vino de uno.
    meta_ad_id = db.Column(db.String(40), nullable=True, index=True)
    # True: Meta no mandó el anuncio (escribió la palabra en vez de tocar el botón) y se dedujo por la palabra y
    # las conversaciones de ese día (`anuncios_inferencia_service`, ADR-W590). Cada sincronización lo recalcula.
    meta_ad_inferido = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())

    contacto = db.relationship('IgContacto')
    version = db.relationship('AutFlujoVersion')


class IgMensaje(db.Model):
    __tablename__ = 'ig_mensajes'

    ENTRANTE = 'entrante'
    SALIENTE = 'saliente'
    # Quién lo originó: el lead, este motor, o cualquier otro emisor de la cuenta (una persona del
    # equipo desde Kommo o la app, o ManyChat mientras conviva).
    LEAD = 'lead'
    MOTOR = 'motor'
    OTRO = 'otro'

    id = db.Column(db.Integer, primary_key=True)
    contacto_id = db.Column(db.Integer, db.ForeignKey('ig_contactos.id', ondelete='CASCADE'), nullable=False, index=True)
    mid = db.Column(db.String(400), nullable=True, unique=True)
    direccion = db.Column(db.String(10), nullable=False)
    origen = db.Column(db.String(10), nullable=False)
    texto = db.Column(db.Text, nullable=True)
    contenido = db.Column(db.JSON, nullable=True)
    ejecucion_id = db.Column(db.Integer, db.ForeignKey('aut_ejecuciones.id', ondelete='SET NULL'), nullable=True)
    nodo_id = db.Column(db.String(64), nullable=True)
    enviado_en = db.Column(db.DateTime, nullable=False, default=ahora, index=True)
    # Quién del equipo lo mandó desde el Inbox (origen OTRO). Los ecos de Kommo o ManyChat no lo traen.
    autor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    autor = db.relationship('User', foreign_keys=[autor_id])
    # El paso de la Guía del setting que se mandó (`etapa:paso:opción`, ADR-W197): de acá sale qué opción responde más.
    guia = db.Column(db.String(120), nullable=True, index=True)
    # Marca del equipo (ADR-W255): True lo marcó como seguimiento, False lo desmarcó; None, la regla de las 12 h.
    seguimiento = db.Column(db.Boolean, nullable=True)


class AutCampana(db.Model):
    """La campaña de marketing: arriba de las campañas de Meta (puede juntar varias, o ninguna si es
    orgánica). Sus palabras clave llevan al flujo mientras esté vigente: [desde, hasta)."""
    __tablename__ = 'aut_campanas'

    EMBUDOS = ('setting', 'workshop', 'vsl', 'otro')
    TIPOS = ('pago', 'organico')
    REPARTOS = ('distribuido', 'sin_reparto')

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(150), nullable=False)
    embudo = db.Column(db.String(20), nullable=False, default='setting')
    tipo = db.Column(db.String(20), nullable=False, default='pago')
    flujo_id = db.Column(db.Integer, db.ForeignKey('aut_flujos.id', ondelete='SET NULL'), nullable=True, index=True)
    desde = db.Column(db.DateTime, nullable=False)
    hasta = db.Column(db.DateTime, nullable=True)  # None: sin fin
    # Cómo se reparten sus leads entre los setters (`reparto.py`). `solo_conectados` queda guardado
    # pero no filtra hasta que haya presencia (la bandeja de mensajes propia).
    reparto = db.Column(db.String(20), nullable=False, default='distribuido', server_default='distribuido')
    solo_conectados = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    # Log de cambios (solo se agrega): [{en, por, accion, cambios: {campo: {antes, despues}}}].
    # Las palabras y campañas de Meta van como {agregadas, quitadas}. Ver `campanas.registrar_cambio`.
    cambios = db.Column(db.JSON, nullable=True)
    # Atiende el primer mensaje de un contacto nuevo que no es ninguna palabra clave (`campanas.por_defecto`).
    por_defecto = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    # Solo atiende respuestas a historias: su palabra puede estar también en una campaña de DM (ADR-W323).
    solo_historias = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    creada_en = db.Column(db.DateTime, nullable=False, default=ahora)
    actualizada_en = db.Column(db.DateTime, nullable=False, default=ahora, onupdate=ahora)

    flujo = db.relationship('AutFlujo')
    palabras = db.relationship('AutCampanaPalabra', cascade='all, delete-orphan', order_by='AutCampanaPalabra.id')
    campanas_meta = db.relationship('AutCampanaMeta', cascade='all, delete-orphan', order_by='AutCampanaMeta.id')
    setters = db.relationship('AutCampanaSetter', cascade='all, delete-orphan', order_by='AutCampanaSetter.id')


class AutCampanaPalabra(db.Model):
    """Una palabra clave de la campaña. `clave` es la normalizada (`clave_de_palabra`, la misma de
    Marketing); `texto`, como se escribió."""
    __tablename__ = 'aut_campana_palabras'

    id = db.Column(db.Integer, primary_key=True)
    campana_id = db.Column(db.Integer, db.ForeignKey('aut_campanas.id', ondelete='CASCADE'), nullable=False, index=True)
    clave = db.Column(db.String(100), nullable=False, index=True)
    texto = db.Column(db.String(100), nullable=False)

    __table_args__ = (db.UniqueConstraint('campana_id', 'clave', name='uq_aut_campana_palabras_clave'),)


class AutCampanaMeta(db.Model):
    """Una campaña de Meta que forma parte de la campaña de marketing (`MetaAnuncio.campana_id`)."""
    __tablename__ = 'aut_campanas_meta'

    id = db.Column(db.Integer, primary_key=True)
    campana_id = db.Column(db.Integer, db.ForeignKey('aut_campanas.id', ondelete='CASCADE'), nullable=False, index=True)
    meta_campana_id = db.Column(db.String(40), nullable=False, index=True)

    __table_args__ = (db.UniqueConstraint('campana_id', 'meta_campana_id', name='uq_aut_campanas_meta'),)


class AutCampanaSetter(db.Model):
    """Un setter que participa del reparto de la campaña. Sin ninguno, participan todos los activos."""
    __tablename__ = 'aut_campana_setters'

    id = db.Column(db.Integer, primary_key=True)
    campana_id = db.Column(db.Integer, db.ForeignKey('aut_campanas.id', ondelete='CASCADE'), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    # Cuánto recibe respecto de los demás (70 y 30: 70 % y 30 %). Todos en 1: parejo.
    peso = db.Column(db.Integer, nullable=False, default=1, server_default='1')

    __table_args__ = (db.UniqueConstraint('campana_id', 'user_id', name='uq_aut_campana_setters'),)


class AutPropuesta(db.Model):
    """Un cambio de estructura de un flujo que propuso un setter y espera aprobación (ADR-W147). Parte de la
    versión publicada (`version_base_id`): si se publica otra antes, ya no se puede aprobar sin revisarla."""
    __tablename__ = 'aut_propuestas'

    PENDIENTE = 'pendiente'
    APROBADA = 'aprobada'
    RECHAZADA = 'rechazada'

    id = db.Column(db.Integer, primary_key=True)
    flujo_id = db.Column(db.Integer, db.ForeignKey('aut_flujos.id', ondelete='CASCADE'), nullable=False, index=True)
    version_base_id = db.Column(db.Integer, db.ForeignKey('aut_flujo_versiones.id', ondelete='SET NULL'), nullable=True)
    grafo = db.Column(db.JSON, nullable=False)
    nota = db.Column(db.Text, nullable=True)
    estado = db.Column(db.String(12), nullable=False, default=PENDIENTE, index=True)
    autor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    revisor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    respuesta = db.Column(db.Text, nullable=True)
    version_numero = db.Column(db.Integer, nullable=True)  # la versión que publicó al aprobarse
    creada_en = db.Column(db.DateTime, nullable=False, default=ahora)
    revisada_en = db.Column(db.DateTime, nullable=True)

    flujo = db.relationship('AutFlujo')
    version_base = db.relationship('AutFlujoVersion')
    autor = db.relationship('User', foreign_keys=[autor_id])
    revisor = db.relationship('User', foreign_keys=[revisor_id])


class AutSeguimiento(db.Model):
    """«Si no responde en X horas, mandarle esto» (Estrategia 16/11/2026): lo programa una persona del equipo
    desde el chat y lo manda el reloj del motor (`seguimientos.py`). Si el lead escribe antes, se cancela."""
    __tablename__ = 'aut_seguimientos'

    PROGRAMADO = 'programado'
    ENVIADO = 'enviado'
    CANCELADO = 'cancelado'
    ERROR = 'error'
    # Un paso de setter de la cadencia de la fase: «toca seguimiento N» (ADR-W204).
    AVISO = 'aviso'
    # Se abrió el chat en la app de Instagram para mandarlo desde ahí (ADR-W286): cuando llega el eco de ese
    # mensaje, queda marcado como seguimiento y a nombre de quien lo abrió.
    POR_INSTAGRAM = 'instagram'

    id = db.Column(db.Integer, primary_key=True)
    contacto_id = db.Column(db.Integer, db.ForeignKey('ig_contactos.id', ondelete='CASCADE'), nullable=False, index=True)
    autor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    texto = db.Column(db.Text, nullable=True)
    audio_id = db.Column(db.Integer, db.ForeignKey('audio_clips.id', ondelete='SET NULL'), nullable=True)
    # El link firmado del audio se arma al programarlo: el reloj no tiene request para saber el dominio.
    url_audio = db.Column(db.String(600), nullable=True)
    nombre_audio = db.Column(db.String(120), nullable=True)
    pausar = db.Column(db.Boolean, nullable=False, default=True)
    enviar_en = db.Column(db.DateTime, nullable=False, index=True)
    estado = db.Column(db.String(12), nullable=False, default=PROGRAMADO, index=True)
    detalle = db.Column(db.String(300), nullable=True)
    creado_en = db.Column(db.DateTime, nullable=False, default=ahora)
    resuelto_en = db.Column(db.DateTime, nullable=True)
    # Los de la cadencia de una fase (`cadencias.py`): qué paso (`embudo:fase:paso`) y de qué silencio
    # (el último mensaje del lead cuando tocó). Un paso sale una sola vez por silencio. Los del chat, sin esto.
    cadencia = db.Column(db.String(120), nullable=True, index=True)
    ciclo = db.Column(db.DateTime, nullable=True)
    # Un mensaje programado con plantilla de WhatsApp (ADR-W712): {nombre, idioma, agenda_id?, fecha?}. `fecha`: habla del
    # día de esa llamada. En `texto` queda cómo se veía al programarlo.
    plantilla = db.Column(db.JSON, nullable=True)
    aunque_responda = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())

    autor = db.relationship('User', foreign_keys=[autor_id])

    __table_args__ = (db.UniqueConstraint('contacto_id', 'cadencia', 'ciclo', name='uq_aut_seguimientos_cadencia'),)


class AutEmbudo(db.Model):
    """Un embudo del Inbox (ADR-W204). Conversión es el de siempre: sus fases son las de `fases.py` más las que
    se le agregan desde el editor (ADR-W307; `fases` vacío = solo las de siempre) y alimenta el reporte del
    setter. Los demás traen sus fases: [{id, nombre, tramo}]."""
    __tablename__ = 'aut_embudos'

    CONVERSION = 'conversion'

    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(40), nullable=False, unique=True)
    nombre = db.Column(db.String(80), nullable=False)
    descripcion = db.Column(db.String(400), nullable=True)
    fases = db.Column(db.JSON, nullable=True)
    # Macroetapas del editor (ADR-W299): [{id, nombre, fases: [ids]}], seguidas y en el orden de las fases.
    grupos = db.Column(db.JSON, nullable=True)
    # Lo que completan los seguimientos automáticos: {workshop_fecha: 'jueves 27/11', workshop_link: …}.
    variables = db.Column(db.JSON, nullable=True)
    # Apagado, la cadencia no manda ni avisa nada (se arma y se prueba antes de prenderla).
    seguimientos_activos = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    # Candado: desde cuándo están prendidos. Solo cuentan las conversaciones que empezaron después (un lead
    # nuevo o uno que volvió a entrar por un flujo): las de antes nunca reciben la cadencia.
    seguimientos_desde = db.Column(db.DateTime, nullable=True)
    orden = db.Column(db.Integer, nullable=False, default=0, server_default='0')
    creado_en = db.Column(db.DateTime, nullable=False, default=ahora)
    # Lo automático de Agenda (ADR-W313, `agenda_auto.py`): {activo, desde, agendo, r24, r1, novino}. Solo Conversión.
    agenda = db.Column(db.JSON, nullable=True)


class AutAgendaEnvio(db.Model):
    """Lo que mandó (o no pudo mandar) lo automático de Agenda por cada llamada: uno por agenda y tipo
    ('agendo', 'r24', 'r1', 'novino'). Así nada sale dos veces aunque el reloj pase muchas veces."""
    __tablename__ = 'aut_agenda_envios'

    ENVIADO = 'enviado'
    SALTADO = 'saltado'
    ERROR = 'error'

    id = db.Column(db.Integer, primary_key=True)
    appointment_id = db.Column(db.Integer, db.ForeignKey('appointments.id', ondelete='CASCADE'), nullable=False, index=True)
    contacto_id = db.Column(db.Integer, db.ForeignKey('ig_contactos.id', ondelete='SET NULL'), nullable=True)
    tipo = db.Column(db.String(20), nullable=False)
    canal = db.Column(db.String(20), nullable=True)
    estado = db.Column(db.String(20), nullable=False)
    detalle = db.Column(db.String(300), nullable=True)
    en = db.Column(db.DateTime, nullable=False, default=ahora, index=True)

    __table_args__ = (db.UniqueConstraint('appointment_id', 'tipo', name='uq_aut_agenda_envios'),)


class GuiaVersion(db.Model):
    """Cada publicación de la Guía del setting (ADR-W197): la vigente es la última. Sin ninguna, rige
    `guia_inicial.INICIAL`. `contenido` tiene la forma que valida `guia.py`."""
    __tablename__ = 'guia_setting_versiones'

    id = db.Column(db.Integer, primary_key=True)
    # De qué embudo es (ADR-W204). Sin embudo: Conversión (todas las de antes).
    embudo_id = db.Column(db.Integer, db.ForeignKey('aut_embudos.id', ondelete='CASCADE'), nullable=True, index=True)
    contenido = db.Column(db.JSON, nullable=False)
    autor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    nota = db.Column(db.String(300), nullable=True)
    creada_en = db.Column(db.DateTime, nullable=False, default=ahora)

    autor = db.relationship('User', foreign_keys=[autor_id])


class GuiaPropuesta(db.Model):
    """Un cambio a la Guía que el setter no puede hacer solo (etapas, quién es lead): lo escribe y lo
    responde la dirección comercial."""
    __tablename__ = 'guia_setting_propuestas'

    PENDIENTE = 'pendiente'
    APROBADA = 'aprobada'
    RECHAZADA = 'rechazada'

    id = db.Column(db.Integer, primary_key=True)
    etapa = db.Column(db.String(20), nullable=True)
    texto = db.Column(db.Text, nullable=False)
    estado = db.Column(db.String(12), nullable=False, default=PENDIENTE, index=True)
    autor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    revisor_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    respuesta = db.Column(db.Text, nullable=True)
    creada_en = db.Column(db.DateTime, nullable=False, default=ahora)
    revisada_en = db.Column(db.DateTime, nullable=True)

    autor = db.relationship('User', foreign_keys=[autor_id])
    revisor = db.relationship('User', foreign_keys=[revisor_id])


class SetterActividad(db.Model):
    """Un rato en que el setter marcó «Activo» en el Inbox (ADR-W245): de `desde` a `hasta` (abierto mientras
    sigue activo). Sirve para separar la demora de respuesta estando activo de la demora estando inactivo."""
    __tablename__ = 'setter_actividad'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    desde = db.Column(db.DateTime, nullable=False, default=ahora, index=True)
    hasta = db.Column(db.DateTime, nullable=True)
