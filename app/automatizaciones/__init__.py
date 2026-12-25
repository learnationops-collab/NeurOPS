"""Automatizaciones de Instagram: el motor de flujos propio que va a reemplazar a ManyChat.

Lee los eventos que guarda el webhook (`instagram_webhook_eventos`), lleva a cada contacto por el
grafo del flujo que lo atrapó y manda las respuestas por un transporte intercambiable. Mientras
IG_MOTOR_MODO no diga otra cosa queda APAGADO: no procesa nada ni manda nada.

  · nucleo/: lógica pura (validar el grafo, armar los mensajes de Meta, leer los eventos).
  · motor.py: avanza las ejecuciones (DB + transporte).
  · servicio.py: lo que llaman el cron y la API (procesar pendientes, despertar esperas, publicar).
"""


def registrar(app):
    """Las tablas y la API del área Inbox (/api/inbox, con sesión y CSRF como el resto)."""
    from app.automatizaciones import modelos  # noqa: F401  (que alembic y create_all vean las tablas)
    from app.automatizaciones.api import bp
    from app.automatizaciones import api_campanas  # noqa: F401  (sus rutas se cuelgan de `bp`)
    from app.automatizaciones import api_acciones  # noqa: F401
    from app.automatizaciones import api_etiquetas  # noqa: F401
    from app.automatizaciones import api_mensajes  # noqa: F401
    from app.automatizaciones import api_trabajo  # noqa: F401
    from app.automatizaciones import api_fases  # noqa: F401
    from app.automatizaciones import api_pendientes  # noqa: F401
    from app.automatizaciones import api_biblioteca  # noqa: F401
    from app.automatizaciones import api_propuestas  # noqa: F401
    from app.automatizaciones import api_seguimientos  # noqa: F401
    from app.automatizaciones import api_learnito  # noqa: F401
    from app.automatizaciones import api_guia  # noqa: F401
    from app.automatizaciones import api_embudos  # noqa: F401
    from app.automatizaciones import api_lienzo  # noqa: F401  (revisión e historial del editor, ADR-W299)
    from app.automatizaciones import api_medios  # noqa: F401
    from app.automatizaciones import api_actividad  # noqa: F401
    from app.automatizaciones import api_instagram  # noqa: F401  (Conectar Instagram, ADR-W286)
    from app.automatizaciones import api_confirmaciones  # noqa: F401  (Inbox › Confirmaciones, ADR-W623)
    from app.automatizaciones import api_inactividad  # noqa: F401  (los días sin setters, ADR-W648)
    from app.automatizaciones.api_escribir import bp_publico

    app.register_blueprint(bp, url_prefix='/api/inbox')
    # Sin sesión: el audio que Meta baja para mandarlo, con link firmado (`api_escribir.py`).
    app.register_blueprint(bp_publico, url_prefix='/api/inbox-publico')
