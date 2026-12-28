import re
import unicodedata
from datetime import datetime
from functools import lru_cache
from app import db
from app.models.person import ConPersona


@lru_cache(maxsize=65536)
def clave_de_palabra(texto):
    """La palabra clave normalizada: sin tildes, en mayúsculas, solo letras y números separados por un
    espacio. «Guía chile» -> «GUIA CHILE». None si no queda nada. (La migración d3f7a1c9e5b2 tiene una
    copia congelada.)"""
    if not isinstance(texto, str):
        return None
    sin_tildes = ''.join(c for c in unicodedata.normalize('NFKD', texto) if not unicodedata.combining(c))
    limpio = re.sub(r'[^A-Z0-9]+', ' ', sin_tildes.upper()).strip()
    return limpio[:100] or None


# Palabras clave que en los números de Marketing son una sola (ADR-W132): «APLICAR» es como ManyChat
# guardó hasta el 23/10/2026 a quien comentaba «QUIERO APLICAR»; desde entonces el gasto de esos anuncios
# va a «QUIERO APLICAR» y las entradas viejas quedaban en otra fila, con ventas y sin gasto. No se toca
# `clave_de_palabra`: el bot del Inbox la usa para emparejar sus campañas y tiene que seguir igual.
CLAVES_EQUIVALENTES = {'APLICAR': 'QUIERO APLICAR'}


def clave_de_reporte(clave):
    """La palabra clave con la que se cuenta en Marketing: la misma, o la que la reemplaza."""
    return CLAVES_EQUIVALENTES.get(clave, clave) if clave else clave

class Campaign(db.Model):
    __tablename__ = 'campaigns'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    external_id = db.Column(db.String(100), unique=True)
    type = db.Column(db.String(20))
    traffic = db.Column(db.String(50))
    funnel_type = db.Column(db.String(50))
    objective = db.Column(db.String(100))
    status = db.Column(db.String(20))
    details = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    ad_sets = db.relationship('AdSet', backref='campaign', lazy='dynamic', cascade="all, delete-orphan")

class AdSet(db.Model):
    __tablename__ = 'ad_sets'
    id = db.Column(db.Integer, primary_key=True)
    campaign_id = db.Column(db.Integer, db.ForeignKey('campaigns.id'), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    external_id = db.Column(db.String(100), unique=True)
    audience = db.Column(db.String(200))
    conversion_event = db.Column(db.String(100))
    status = db.Column(db.String(20))
    details = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    ads = db.relationship('Ad', backref='ad_set', lazy='dynamic', cascade="all, delete-orphan")

class Ad(db.Model):
    """Un anuncio es una PALABRA CLAVE de ManyChat (14/10/2026).

    Antes cada anuncio se registraba a mano dentro de una campaña y un conjunto, y ManyChat mandaba
    su id. Ahora ManyChat manda la palabra clave y el anuncio se crea solo la primera vez que llega
    una nueva (ver `anuncios_service.anuncio_de_keyword`): por eso `ad_set_id` puede quedar vacío.
    `clave` es la palabra clave normalizada (sin tildes, en mayúsculas): «Guia chile» y «GUÍA
    CHILE» son el mismo anuncio. Los anuncios viejos con la misma clave se leen como uno solo.
    """
    __tablename__ = 'ads'
    id = db.Column(db.Integer, primary_key=True)
    ad_set_id = db.Column(db.Integer, db.ForeignKey('ad_sets.id'), nullable=True)
    name = db.Column(db.String(100), nullable=False)
    external_id = db.Column(db.String(100), unique=True)
    keyword = db.Column(db.String(100))
    clave = db.Column(db.String(100), nullable=True, index=True)
    # La campaña y el conjunto (`ad_set_id`) los eligió alguien en la tabla de Marketing (15/10/2026): mandan
    # sobre los que salen de Meta Ads. Sin la marca, el conjunto es el de la carga vieja y Meta lo reemplaza.
    agrupado_a_mano = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    stage = db.Column(db.String(50))
    status = db.Column(db.String(20))
    details = db.Column(db.Text)
    total_spend = db.Column(db.Float, default=0.0)
    event_id = db.Column(db.Integer, db.ForeignKey('events.id'))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


@db.event.listens_for(Ad, 'before_insert')
@db.event.listens_for(Ad, 'before_update')
def _clave_del_anuncio(_mapper, _conexion, anuncio):
    # La clave sigue a la palabra clave por cualquier camino que se cree o edite el anuncio.
    anuncio.clave = clave_de_palabra(anuncio.keyword) or clave_de_palabra(anuncio.name)


class MarketingBudget(db.Model):
    __tablename__ = 'marketing_budgets'
    id = db.Column(db.Integer, primary_key=True)
    date = db.Column(db.Date, nullable=False)
    budget = db.Column(db.Float, default=0.0)
    spent = db.Column(db.Float, default=0.0)
    source = db.Column(db.String(50))


class AdPeriodSpend(db.Model):
    __tablename__ = 'ad_period_spends'
    id = db.Column(db.Integer, primary_key=True)
    ad_id = db.Column(db.Integer, db.ForeignKey('ads.id'), nullable=True) # Ahora es opcional
    campaign_id = db.Column(db.Integer, db.ForeignKey('campaigns.id'), nullable=True)
    ad_set_id = db.Column(db.Integer, db.ForeignKey('ad_sets.id'), nullable=True)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    spend = db.Column(db.Float, default=0.0)
    entrantes = db.Column(db.Integer, default=0) # Legacy
    agendas = db.Column(db.Integer, default=0) # Legacy
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    ad = db.relationship('Ad', backref=db.backref('period_spends', lazy='dynamic'))
    campaign = db.relationship('Campaign', backref=db.backref('period_spends', lazy='dynamic'))
    ad_set = db.relationship('AdSet', backref=db.backref('period_spends', lazy='dynamic'))


class MetaAnuncio(db.Model):
    """Un anuncio publicado en Meta Ads, tal como lo trae la sincronización (`meta_ads_service`).

    `clave` es la palabra clave de ManyChat a la que se le carga su gasto. La pone la sincronización
    sola cuando el texto del anuncio la nombra («Comenta QUIERO APLICAR…») y `mapeo='auto'`; si
    alguien la elige a mano, `mapeo='manual'` y la sincronización ya no la toca. Varios anuncios de
    Meta pueden ir a la misma palabra clave (el mismo creativo probado en distintos públicos).
    """
    __tablename__ = 'meta_anuncios'
    id = db.Column(db.Integer, primary_key=True)
    meta_ad_id = db.Column(db.String(40), unique=True, nullable=False)
    cuenta_id = db.Column(db.String(40))
    nombre = db.Column(db.String(255))
    campana = db.Column(db.String(255))
    conjunto = db.Column(db.String(255))
    # Los ids de Meta: el nombre se puede cambiar, el id no. El de la campaña es el que viaja en el
    # `utm_campaign` de las landings y con el que se marcan las campañas de workshop.
    campana_id = db.Column(db.String(40), nullable=True, index=True)
    conjunto_id = db.Column(db.String(40), nullable=True)
    creative_id = db.Column(db.String(40))
    # El texto principal del creativo: de ahí sale la palabra clave.
    texto = db.Column(db.Text)
    # effective_status de Meta: ACTIVE, PAUSED, ADSET_PAUSED, CAMPAIGN_PAUSED, ...
    estado = db.Column(db.String(40))
    clave = db.Column(db.String(100), nullable=True, index=True)
    mapeo = db.Column(db.String(10), nullable=True)  # 'auto' | 'manual'
    # A qué embudo va (15/10/2026): 'setting' (al DM, ManyChat), 'workshop' (a la clase en vivo),
    # 'contratacion' (búsquedas de personal) u 'otro'; null = sin clasificar. Lo pone la
    # sincronización (`meta_ads_service.detectar_embudo`, `embudo_mapeo='auto'`) salvo que alguien lo
    # elija a mano (`'manual'`). La inversión de cada workshop es el gasto de los de 'workshop'.
    embudo = db.Column(db.String(20), nullable=True, index=True)
    embudo_mapeo = db.Column(db.String(10), nullable=True)
    # Adónde lleva el anuncio, del creativo: el link (instagram.com = al DM; la landing de la clase =
    # workshop) o «cta:INSTAGRAM_MESSAGE» si no trae link. Es lo que más pesa para el embudo.
    destino = db.Column(db.String(500), nullable=True)
    # La miniatura del creativo (URL firmada de Meta: vence, la refresca cada sincronización) y la
    # publicación de Instagram del anuncio, para verlo sin ir al Administrador de anuncios (09/11/2026).
    miniatura = db.Column(db.Text, nullable=True)
    publicacion_url = db.Column(db.String(500), nullable=True)
    creado_at = db.Column(db.DateTime, default=datetime.utcnow)
    actualizado_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class MetaGastoDiario(db.Model):
    """Lo que gastó un anuncio de Meta en un día (el día de la cuenta publicitaria), con sus
    impresiones y clics: de ahí salen el CPM, el CPC y los clics de cada workshop."""
    __tablename__ = 'meta_gastos_diarios'
    __table_args__ = (db.UniqueConstraint('meta_ad_id', 'fecha', name='uq_meta_gasto_anuncio_dia'),)
    id = db.Column(db.Integer, primary_key=True)
    meta_ad_id = db.Column(db.String(40), nullable=False, index=True)
    fecha = db.Column(db.Date, nullable=False, index=True)
    gasto = db.Column(db.Float, nullable=False, default=0.0)
    moneda = db.Column(db.String(3))
    # Null en los días sincronizados antes del 15/10/2026 hasta que se vuelvan a pedir.
    impresiones = db.Column(db.Integer, nullable=True)
    clics = db.Column(db.Integer, nullable=True)  # todos los clics (`clicks`)
    clics_enlace = db.Column(db.Integer, nullable=True)  # clics en el enlace (`inline_link_clicks`)
    # La columna Leads de Meta (evento Lead del píxel; 16/10/2026). Null en los días sincronizados antes.
    leads = db.Column(db.Integer, nullable=True)
    # Conversaciones por mensaje que cuenta Meta (`messaging_conversation_started_7d`). Null en los días sincronizados antes.
    mensajes = db.Column(db.Integer, nullable=True)
    # Las mismas, repartidas por cómo las atribuye Meta: tocó el anuncio (7 días) o lo vio ese día (ADR-W486). Null antes del 10/12/2026.
    mensajes_clic = db.Column(db.Integer, nullable=True)
    mensajes_vista = db.Column(db.Integer, nullable=True)
    actualizado_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class MetaGastoHorario(db.Model):
    """Lo mismo que `MetaGastoDiario`, por hora (29/10/2026), solo de las campañas de workshop: el
    link del grupo de WhatsApp cambia al terminar cada taller, así que los leads de un taller son los que
    llegan entre el fin del anterior y el fin de este, no días enteros (`workshop_meta_service`).
    `desde_utc` es el inicio de la hora, en UTC naive; `fecha` es el día de la cuenta, para cruzar con
    el gasto diario."""
    __tablename__ = 'meta_gastos_horarios'
    __table_args__ = (db.UniqueConstraint('meta_ad_id', 'desde_utc', name='uq_meta_gasto_hora_anuncio'),)
    id = db.Column(db.Integer, primary_key=True)
    meta_ad_id = db.Column(db.String(40), nullable=False, index=True)
    fecha = db.Column(db.Date, nullable=False, index=True)
    desde_utc = db.Column(db.DateTime, nullable=False, index=True)
    gasto = db.Column(db.Float, nullable=False, default=0.0)
    impresiones = db.Column(db.Integer, nullable=False, default=0)
    clics = db.Column(db.Integer, nullable=False, default=0)
    clics_enlace = db.Column(db.Integer, nullable=False, default=0)
    leads = db.Column(db.Integer, nullable=False, default=0)
    actualizado_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class LeadAnswer(db.Model):
    """Una interacción de la conversación con el bot: la entrada por una palabra clave (con su anuncio), un
    mensaje enviado (`id_option_send`) o respondido (`id_option`), y la calificación."""
    __tablename__ = 'lead_answers'
    id = db.Column(db.Integer, primary_key=True)
    conversation_id = db.Column(db.Integer, db.ForeignKey('conversations.id'), nullable=False, index=True)
    ad_id = db.Column(db.Integer, nullable=True)  # Sin FK rígida para admitir ads no registrados todavía
    keyword = db.Column(db.String(100))
    fecha_recibida = db.Column(db.String(50))  # la fecha como texto, como la mandaba ManyChat
    opening = db.Column(db.String(100))
    variante = db.Column(db.String(100))
    qualification = db.Column(db.String(10), default='null')  # 'true', 'false', 'null'
    # True si `qualification` no la mandó ManyChat sino la rama del mensaje enviado
    # (`ConversationalMessage.rama`, ver `rama_mensajes`): se recalcula si cambia la rama.
    calificacion_por_rama = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    # True si la calificación la eligió una persona (setter o dirección) en Entrantes, no el flujo (Setting › Analizar).
    calificada_a_mano = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    id_option = db.Column(db.String(100))
    id_option_send = db.Column(db.String(100))
    id_question = db.Column(db.String(100))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class UTMLog(db.Model):
    __tablename__ = 'utm_logs'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    base_url = db.Column(db.String(500), nullable=False)
    final_url = db.Column(db.String(1000), nullable=False)
    utm_source = db.Column(db.String(50))
    utm_medium = db.Column(db.String(50))
    utm_campaign = db.Column(db.String(100))
    utm_content = db.Column(db.String(100))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship('User', backref=db.backref('utm_logs', lazy='dynamic'))

class ConversationalMessage(db.Model):
    """Un mensaje del flujo del bot (el catálogo de Conversaciones). Se vincula a LeadAnswer por message_id."""
    __tablename__ = 'conversational_messages'
    id = db.Column(db.Integer, primary_key=True)
    # El id del mensaje en el flujo (id_option_send / id_option de LeadAnswer)
    message_id = db.Column(db.String(100), unique=True, nullable=False)
    title = db.Column(db.String(150), nullable=False)
    body = db.Column(db.Text)
    # 'cualificacion' | 'dolor' | 'seguimiento'
    category = db.Column(db.String(30), nullable=False, default='cualificacion')
    # A qué rama del flujo pertenece: 'calificados' | 'descalificados' | None. Recibirlo deja a la
    # persona con esa calificación si el flujo no mandó ninguna (18/10/2026, `rama_mensajes`).
    rama = db.Column(db.String(20), nullable=True)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class LandingTracking(db.Model):
    __tablename__ = 'landing_trackings'
    id = db.Column(db.Integer, primary_key=True)
    utm_source = db.Column(db.String(100))
    utm_medium = db.Column(db.String(100))
    utm_campaign = db.Column(db.String(100))
    utm_content = db.Column(db.String(100))
    utm_term = db.Column(db.String(100), nullable=True)
    page_path = db.Column(db.String(255))
    referrer = db.Column(db.Text)
    # NULL o 'visita' = carga de la pagina; 'clic_whatsapp' = clic al grupo del evento.
    evento = db.Column(db.String(30))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class MetaCampanaPrograma(db.Model):
    """El programa (AL, RR, SI o «general») de una campaña de Meta, elegido a mano en Marketing › Meta Ads
    (Leadership 1395, ADR-W177). Vale para todos sus anuncios, también los que Meta sume después: por eso
    va por `campana_id` y no en `MetaAnuncio`. Sin fila = sin etiquetar (CAC y ROAS por programa no la
    cuentan). No se detecta solo: SPI-TRIPODE-* parece Specialist, pero lo decide una persona."""
    __tablename__ = 'meta_campana_programas'
    id = db.Column(db.Integer, primary_key=True)
    campana_id = db.Column(db.String(40), unique=True, nullable=False)
    programa = db.Column(db.String(10), nullable=False)
    actualizado_por = db.Column(db.String(255), nullable=True)
    actualizado_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class MarketingReferencia(db.Model):
    """Contra qué se juzga cada cifra de Marketing › Rendimiento (ADR-W444): las pone Mario y valen para todos.

    `clave`: una cifra (`ent`, `cual`, `pcual`, `age`, `ab`, `cac`, `roas`) o un mínimo (`min_e`, `min_a`, `min_v`,
    `madurez`). En una cifra, `modo` es 'hist' (el promedio de los 90 días anteriores) o 'fijo' (`valor`); en un mínimo,
    `modo` va vacío y `valor` es el número. Sin uso desde el 28/12/2026 (ADR-W692): queda la tabla con sus datos."""
    __tablename__ = 'marketing_referencias'
    clave = db.Column(db.String(20), primary_key=True)
    modo = db.Column(db.String(10), nullable=True)
    valor = db.Column(db.Float, nullable=True)
    actualizado_por = db.Column(db.String(255), nullable=True)
    actualizado_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
