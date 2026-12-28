from flask import Flask, request
from sqlalchemy import MetaData
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_login import LoginManager
from flask_cors import CORS
from config import Config
import os

naming_convention = {
    "ix": 'ix_%(column_0_label)s',
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s"
}


class TokenPriorityLoginManager(LoginManager):
    """
    Flask-Login por defecto resuelve current_user primero contra la cookie de sesión, y solo
    cae al Authorization Bearer (request_loader) si no hay cookie. Esa cookie es del NAVEGADOR
    entero (todas las pestañas la comparten), no de una pestaña puntual, así que con esa
    prioridad por defecto es imposible simular usuarios distintos en pestañas distintas del
    mismo navegador: la última simulación pisa la cookie y con ella todas las demás pestañas.

    Se invierte la prioridad: si el request trae un Bearer/token propio y resuelve a un
    usuario válido, ese token manda (así cada pestaña puede llevar su propio JWT en
    sessionStorage, aislado de las demás). Si no hay token, se cae al comportamiento normal
    de Flask-Login (cookie de sesión) sin cambios.
    """
    def _load_user(self):
        if self._request_callback is not None:
            user = self._load_user_from_request(request)
            if user is not None:
                return self._update_request_context_with_user(user)
        return super()._load_user()


# Initialize extensions
db = SQLAlchemy(metadata=MetaData(naming_convention=naming_convention))
migrate = Migrate()
login = TokenPriorityLoginManager()
login.login_message = 'Por favor inicia sesión para acceder a esta página.'
login.session_protection = 'strong'

@login.unauthorized_handler
def unauthorized():
    from flask import request, jsonify
    if request.path.startswith('/api/'):
        return jsonify({"message": "Unauthorized"}), 401
    from flask import redirect, flash
    flash(login.login_message)
    # La pantalla de login es una ruta de la SPA. Antes se hacia url_for('auth.login'), un endpoint que
    # no existe (el login de la API es 'api.login'): cualquier ruta protegida fuera de /api daba 500.
    return redirect('/login')

def create_app(config_class=Config):
    app = Flask(__name__, 
                static_folder='../frontend/dist', 
                static_url_path='/static_assets',
                template_folder='../frontend/dist')
    app.config.from_object(config_class)
    from flask_wtf.csrf import CSRFProtect
    csrf = CSRFProtect(app)
    db.init_app(app)
    
    # Import models to ensure they are registered with SQLAlchemy/Migrate
    from app import models

    # Solo usar render_as_batch para SQLite (desarrollo local)
    is_sqlite = app.config.get('SQLALCHEMY_DATABASE_URI', '').startswith('sqlite')
    migrate.init_app(app, db, render_as_batch=is_sqlite)
    login.init_app(app)
    
    # CORS Configuration
    # Must explicitly allow credentials and specific origins for cookies to work
    allowed_origins = [
        "http://localhost:5173", 
        "http://localhost:3000",
        "https://work.thelearnation.com",
        "https://neurops-production.up.railway.app",
        "https://institute.thelearnation.com"
    ]
    CORS(app, resources={r"/api/*": {"origins": allowed_origins}}, supports_credentials=True)

    # ProxyFix for Railway (HTTPS detection)
    from werkzeug.middleware.proxy_fix import ProxyFix
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)

    from app.api import bp as api_bp
    app.register_blueprint(api_bp, url_prefix='/api')

    from app.api.closer import bp as closer_api_bp
    app.register_blueprint(closer_api_bp, url_prefix='/api/closer')

    from app.api.closer_dashboard import bp as closer_dashboard_api_bp
    app.register_blueprint(closer_dashboard_api_bp, url_prefix='/api/closer')

    from app.api.closer_followups import bp as closer_followups_api_bp
    app.register_blueprint(closer_followups_api_bp, url_prefix='/api/closer')

    from app.api.closer_installments import bp as closer_installments_api_bp
    app.register_blueprint(closer_installments_api_bp, url_prefix='/api/closer')

    # Dashboard comercial: la sesion del director comercial y "Mis datos" de closers y setters.
    # Todas sus rutas exigen sesion y rol en su propio before_request (ver app/api/comercial.py).
    from app.api.comercial import bp as comercial_api_bp
    app.register_blueprint(comercial_api_bp, url_prefix='/api/comercial')

    # «Mi sueldo» (ADR-W223): la composición del sueldo del mes de setters, closers y el director comercial.
    from app.api.mi_sueldo import bp as mi_sueldo_api_bp
    app.register_blueprint(mi_sueldo_api_bp, url_prefix='/api/mi-sueldo')

    # Agendas 2.0 (Thalamus): gestion para la direccion comercial (guardia en su before_request) y la
    # pagina publica de reserva (anonima, exenta de CSRF). Modulo aislado: ver app/agendas_v2.
    from app import agendas_v2
    agendas_v2.registrar(app, csrf)

    # Automatizaciones de Instagram: el motor de flujos que reemplaza a ManyChat (apagado salvo IG_MOTOR_MODO).
    from app import automatizaciones
    automatizaciones.registrar(app)

    # Ficha unificada del lead: la unica superficie que sirve al closer y a la direccion comercial
    # a la vez. Su guardia (sesion + 5 roles) vive en su propio before_request (ver app/api/ficha).
    from app.api.ficha import bp as ficha_api_bp
    app.register_blueprint(ficha_api_bp, url_prefix='/api/ficha')

    # Cron de las fotos de la Academia: sin sesion, con CRON_SECRET (ver app/api/academia.py).
    from app.api.academia import bp as academia_api_bp
    app.register_blueprint(academia_api_bp, url_prefix='/api/academia')

    # Registro de uso de la IA: quien la usa y cuanto gasta (ver app/services/claude_service.py).
    from app.api.ai_usage import bp as ai_usage_api_bp
    app.register_blueprint(ai_usage_api_bp, url_prefix='/api/ai-usage')
    from app.api.copiloto import bp as copiloto_api_bp
    app.register_blueprint(copiloto_api_bp, url_prefix='/api/copiloto')

    # El chat del equipo, que vive en la Academia (ADR-W171, ver app/api/chat.py).
    from app.api.chat import bp as chat_api_bp
    app.register_blueprint(chat_api_bp, url_prefix='/api/chat')

    # Reporte único del día (closer, setter, triage): sesión y CSRF como el resto (ADR-W203).
    from app.reporte_dia.api import bp as reporte_dia_api_bp
    app.register_blueprint(reporte_dia_api_bp, url_prefix='/api/reporte')

    # Motor genérico de tablas (ver app/services/tablas/ y docs/plan_tablas_motor_generico.md).
    from app.api.tablas import bp as tablas_api_bp
    app.register_blueprint(tablas_api_bp, url_prefix='/api/tablas')

    from app.api.public import bp as public_api_bp
    app.register_blueprint(public_api_bp, url_prefix='/api')
    csrf.exempt(public_api_bp) # Exento para llamadas publicas / webhooks de n8n

    from app.api.external import bp as external_academy_api_bp
    app.register_blueprint(external_academy_api_bp, url_prefix='/api/external/academy')
    csrf.exempt(external_academy_api_bp) # Exento - consumido por la Academia con token Bearer propio, no sesión

    from app.api.external.leadership import bp as external_leadership_api_bp
    app.register_blueprint(external_leadership_api_bp, url_prefix='/api/external/leadership')
    csrf.exempt(external_leadership_api_bp) # Exento - Leadership manda la disponibilidad con token Bearer propio

    # Conector MCP de claude.ai para Learnation Marketing: solo lectura, con su secreto en la dirección.
    from app.api.mcp_publicacion import bp as mcp_publicacion_bp
    app.register_blueprint(mcp_publicacion_bp, url_prefix='/api/mcp')
    csrf.exempt(mcp_publicacion_bp)

    from app.api.external.dev_platform import bp as external_dev_platform_api_bp
    app.register_blueprint(external_dev_platform_api_bp, url_prefix='/api/external/dev-platform')
    csrf.exempt(external_dev_platform_api_bp) # Exento - consumido con token Bearer propio, no sesión

    # La extensión «Work» del navegador (ADR-W561): solo acepta su token propio (claim `ext`), no la cookie.
    from app.api.extension import bp as extension_api_bp
    app.register_blueprint(extension_api_bp, url_prefix='/api/ext')
    csrf.exempt(extension_api_bp)

    from app.api.setter import bp as setter_api_bp
    from app.api import setter_agendas  # noqa: F401  (cuelga rutas del mismo blueprint)
    from app.api import setter_mazo     # noqa: F401  (idem)
    from app.api import setter_palabra_clave  # noqa: F401  (idem)
    app.register_blueprint(setter_api_bp, url_prefix='/api/setter')

    from app.api.google_calendar import bp as google_calendar_bp
    app.register_blueprint(google_calendar_bp)
    csrf.exempt(google_calendar_bp) # Exento para webhooks de Google Calendar

    from app.api.notas_meet import bp as notas_meet_bp
    app.register_blueprint(notas_meet_bp)  # /api/notas-meet/* (admin) y /google/notas/conectar/<firma>

    from app.api.google_aparte import bp as google_aparte_bp
    app.register_blueprint(google_aparte_bp)  # /google/<correo|meet>/conectar/<firma>: autorizaciones de un permiso

    # Learnation Marketing (el artifact de claude.ai) en /ops/dashboard?step=marketing (ADR-W280).
    from app import marketing_app
    marketing_app.registrar(app)


    from app.api.instagram_webhook import bp as instagram_webhook_bp
    app.register_blueprint(instagram_webhook_bp, url_prefix='/api/webhooks/instagram')
    csrf.exempt(instagram_webhook_bp) # Exento: lo llama Meta, autenticado por la firma X-Hub-Signature-256

    from app.api.whatsapp_webhook import bp as whatsapp_webhook_bp
    app.register_blueprint(whatsapp_webhook_bp, url_prefix='/api/webhooks/whatsapp')
    csrf.exempt(whatsapp_webhook_bp) # Exento: lo llama Meta, autenticado por la firma X-Hub-Signature-256
    from app.whatsapp.api import bp as whatsapp_bp
    app.register_blueprint(whatsapp_bp, url_prefix='/api/whatsapp')  # difusiones y plantillas (admin)

    from app.api.analytics import bp as analytics_bp
    app.register_blueprint(analytics_bp, url_prefix='/api/analytics')

    from app.api.marketing import bp as marketing_bp
    app.register_blueprint(marketing_bp, url_prefix='/api/marketing')

    # La tabla de anuncios por palabra clave de ManyChat y el gasto de Meta Ads: sesión de marketing en
    # su before_request; el cron diario de Meta, con CRON_SECRET (ver app/api/marketing_anuncios.py).
    from app.api.marketing_anuncios import bp as marketing_anuncios_bp
    app.register_blueprint(marketing_anuncios_bp, url_prefix='/api/marketing/anuncios')
    from app.api.marketing_stories import bp as marketing_stories_bp  # Marketing › Stories (ADR-W608)
    app.register_blueprint(marketing_stories_bp, url_prefix='/api/marketing/stories')
    from app.api.workshop_embudo import bp as workshop_embudo_bp  # Workshop › Embudo (ADR-W615)
    app.register_blueprint(workshop_embudo_bp, url_prefix='/api/workshop/embudo')
    from app.api.protocolo import bp as protocolo_bp  # Cash Protocol e Installments Protocol (ADR-W669)
    app.register_blueprint(protocolo_bp, url_prefix='/api/protocolo')

    # Programas y segmentos (ADR-W177): admin y las dos direcciones, en su before_request.
    from app.api.programas_segmentos import bp as programas_segmentos_bp
    app.register_blueprint(programas_segmentos_bp, url_prefix='/api/programas-segmentos')

    # Analizar › Marketing de Dirección comercial (ADR-W360): solo lectura, admin y las dos direcciones.
    from app.api.direccion_marketing import bp as direccion_marketing_bp
    app.register_blueprint(direccion_marketing_bp, url_prefix='/api/direccion-marketing')

    from app.api.backup import bp as backup_bp
    app.register_blueprint(backup_bp, url_prefix='/api/backup')
    csrf.exempt(backup_bp) # Exento para tareas externas de backup

    from app.api.comments import bp as comments_bp
    app.register_blueprint(comments_bp, url_prefix='/api/comments')

    from app.api.entrantes import bp as entrantes_bp
    app.register_blueprint(entrantes_bp, url_prefix='/api/marketing/entrantes')  # solo rutas con sesión: lleva CSRF

    from app.api.avisos import bp as avisos_bp
    app.register_blueprint(avisos_bp, url_prefix='/api/avisos')

    from app.api.triage import bp as triage_bp
    app.register_blueprint(triage_bp, url_prefix='/api/triage')

    from app.api.sheets import bp as sheets_bp
    app.register_blueprint(sheets_bp, url_prefix='/api/sheets')
    csrf.exempt(sheets_bp) # Exento para scripts externos de Google Sheets

    from app.api.workshop import bp as workshop_bp
    # Cuelga las rutas /landing/* del mismo blueprint. Va ANTES de registrarlo:
    # despues de register_blueprint, Flask ya no acepta rutas nuevas.
    from app.api import workshop_landing  # noqa: F401
    from app.api import workshop_trafico  # noqa: F401
    from app.api import workshop_grabaciones  # noqa: F401
    from app.api import workshop_agendas  # noqa: F401
    from app.api import workshop_correlaciones  # noqa: F401
    from app.api import workshop_leadership  # noqa: F401
    from app.api import workshop_grupos  # noqa: F401
    from app.api import workshop_dari  # noqa: F401
    app.register_blueprint(workshop_bp, url_prefix='/api/workshop')

    from app.api.metrics import bp as metrics_bp
    app.register_blueprint(metrics_bp, url_prefix='/api/v1/metrics')
    csrf.exempt(metrics_bp) # Exento para sistemas de monitorizacion

    from app.api.conversational import bp as conversational_bp
    app.register_blueprint(conversational_bp, url_prefix='/api/conversational')

    from app.api.bug_reports import bp as bug_reports_bp
    app.register_blueprint(bug_reports_bp, url_prefix='/api')

    from app.api.job_applications import bp as job_applications_bp
    app.register_blueprint(job_applications_bp, url_prefix='/api')

    from app.api.assistant_applications import bp as assistant_applications_bp
    app.register_blueprint(assistant_applications_bp, url_prefix='/api')

    from app.api.hiring_forms import bp as hiring_forms_bp
    app.register_blueprint(hiring_forms_bp, url_prefix='/api')

    from app.api.playbook import bp as playbook_bp
    app.register_blueprint(playbook_bp, url_prefix='/api')
    from app.api.guias import bp as guias_bp
    app.register_blueprint(guias_bp, url_prefix='/api')
    from app.api.guias_equipo import bp as guias_equipo_bp
    app.register_blueprint(guias_equipo_bp, url_prefix='/api')
    from app.api.guias_practica import bp as guias_practica_bp
    app.register_blueprint(guias_practica_bp, url_prefix='/api')

    from app.api.conflictos import bp as conflictos_bp
    app.register_blueprint(conflictos_bp, url_prefix='/api')
    from app.api.navegacion import bp as navegacion_bp
    app.register_blueprint(navegacion_bp, url_prefix='/api')

    # Politica de acceso de la herramienta interna: quien puede llamar a las rutas que antes respondian a
    # cualquiera en internet (ver app/access_policy.py). Una sola guarda; lo que no esta en su tabla no se toca.
    from app.access_policy import guardia
    from app.decorators import en_modo_de_migracion
    app.before_request(guardia)
    if en_modo_de_migracion():
        app.logger.warning(
            '[MIGRACION DE SECRETOS] INTEGRATIONS_AUTH_MODE=log_only: las rutas protegidas y las integraciones '
            'dejan pasar las llamadas sin credencial valida (y las registran). Es solo para migrar: quita la '
            'variable cuando cada sistema externo mande su secreto.')

    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def serve_react(path):
        from flask import jsonify, send_from_directory
        if path == 'api' or path.startswith('api/'):
            # Una URL de API que no existe no es una ruta de la SPA: sin esto devolvia index.html con
            # 200 y el cliente (axios) lo tomaba por una respuesta valida en vez de fallar.
            return jsonify({"message": "Not found"}), 404
        if path != "" and os.path.exists(os.path.join(app.static_folder, path)):
            return send_from_directory(app.static_folder, path)
        return send_from_directory(app.static_folder, 'index.html')

    @app.errorhandler(500)
    def internal_error(error):
        from flask import jsonify
        import traceback
        response = {
            "message": "Internal Server Error"
        }
        # Solo exponemos trazas en modo desarrollo/debug
        if app.debug or app.config.get('DEBUG', False):
            response["error"] = str(error)
            response["trace"] = traceback.format_exc()
        return jsonify(response), 500

    @app.errorhandler(Exception)
    def handle_exception(e):
        from flask import jsonify
        import traceback
        # pass through HTTP errors (como 404, 403, 400)
        if hasattr(e, 'code'):
            try:
                code_val = int(e.code)
                if code_val < 500:
                    return e
            except (ValueError, TypeError):
                pass
        
        response = {
            "message": "Unhandled Exception"
        }
        # Solo exponemos detalles en desarrollo
        if app.debug or app.config.get('DEBUG', False):
            response["error"] = str(e)
            response["trace"] = traceback.format_exc()
        return jsonify(response), 500

    from app.services.reminder_scheduler import start_scheduler
    start_scheduler(app)

    from app.services.workshop_live_sync import register_workshop_live_sync
    register_workshop_live_sync(app)

    from app.services.sale_service import register_sale_tracking
    register_sale_tracking(app)

    from app.services.subscription_sync import register_subscription_sync
    register_subscription_sync(app)

    from app.services.person_service import register_person_tracking
    register_person_tracking(app)

    # El segmento A/B/C/D del formulario pasa al cliente y a cada agenda (docs/plan_segmentos_triage.md §8).
    from app.services.segmento_service import register_segmento_tracking
    register_segmento_tracking(app)

    # Cada lead de ManyChat deja su persona y su conversación (docs/plan_personas.md, frente B).
    from app.services.conversaciones_service import registrar as register_conversation_tracking
    register_conversation_tracking()

    return app
