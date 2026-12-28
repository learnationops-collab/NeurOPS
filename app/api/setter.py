from flask import Blueprint

bp = Blueprint('setter', __name__)

def _get_setter_stages_ordered():
    from app.models import Pipeline, PipelineStage
    pipeline = Pipeline.query.filter_by(name='setter_default').first()
    if not pipeline:
        return []
    return PipelineStage.query.filter_by(pipeline_id=pipeline.id, is_active=True).order_by(PipelineStage.order).all()

def _trigger_setter_report_webhook(stat):
    """
    Triggers the Discord webhook with a single generated image of the setter report — el
    template `setter_report.html` ya incluye su propia seccion de "Reflexiones de Alto
    Rendimiento" (reflections.daily_reflection / reflections.win_of_day), asi que la segunda
    imagen de reflexion (generate_reflection_card, pensada para las 5 preguntas viejas que
    setter nunca llena) era pura redundancia.
    """
    try:
        import requests
        import json
        from app.services.image_service import ImageService

        from app.services.discord_avisos.envio import post_reporte

        # El reporte v2 (por canal, desde el 10/10/2026) tiene su propio mensaje y su tarjeta. El
        # v1 sigue saliendo exactamente como antes.
        if (getattr(stat, 'report_version', None) or 1) >= 2:
            _enviar_reporte_v2(stat)
            return

        # 1. Prepare Data for Image
        from app.api.public.setter import _prepare_setter_report_data
        img_data = _prepare_setter_report_data(stat)
        setter_name = img_data.get("setter_name", "Setter")

        # 2. Generate Image (metricas + reflexion, ya integradas en la misma tarjeta)
        img_buffer = ImageService.generate_setter_report_card(img_data)

        # 3. Discord Metadata
        from app.services.discord_avisos.envio import etiqueta
        content = f"🚀 **Reporte del día** · {etiqueta(stat.setter, setter_name)} · {stat.date.strftime('%d/%m/%Y')}"

        json_payload = {
            "content": content,
            "embeds": [
                {
                    "color": 4521291, # #2DD4BF
                    "image": {"url": "attachment://setter_report.png"},
                    "footer": {"text": "NeurOPS Stats"}
                }
            ]
        }

        files = {
            'file1': ('setter_report.png', img_buffer, 'image/png'),
        }

        # 4. Send
        from app.services.discord_avisos.reporte_diario import setter_para_academia
        res = post_reporte(files=files, data={"payload_json": json.dumps(json_payload)}, timeout=20,
                           academia=setter_para_academia(stat))
        print(f"[Discord Setter] Status: {res.status_code}")
        
    except Exception as e:
        print(f"[Discord Setter Error] {e}")
        import traceback
        traceback.print_exc()


def _enviar_reporte_v2(stat):
    """Discord de un reporte v2: la tarjeta por canal con una línea de texto.

    Si la tarjeta no se puede dibujar (depende del Chromium del servidor), el Resumen sale
    completo en el texto: el reporte llega igual en vez de no llegar.
    """
    import json
    from app.services import setter_reporte_discord
    from app.services.discord_avisos.envio import post_reporte
    from app.services.image_service import ImageService

    nombre = stat.setter.username if stat.setter else 'Setter'
    try:
        tarjeta = ImageService.generate_setter_report_v2_card(setter_reporte_discord.datos_de_la_imagen(stat))
    except Exception as e:
        print(f"[Discord Setter] Sin tarjeta, sale solo el texto: {e}")
        tarjeta = None

    from app.services.discord_avisos.reporte_diario import setter_para_academia

    if tarjeta is None:
        payload = {"content": setter_reporte_discord.texto_de_discord(stat, nombre)}
        res = post_reporte(json=payload, timeout=20, academia=setter_para_academia(stat))
    else:
        payload = {"content": setter_reporte_discord.texto_corto(stat, nombre)}
        # La segunda línea del texto es la de sus agendas: va también en la tarjeta de Ágora.
        linea = payload["content"].split("\n", 1)[1] if "\n" in payload["content"] else None
        payload["embeds"] = [{
            "color": 0xFF3FA4,
            "image": {"url": "attachment://setter_report.png"},
            "footer": {"text": "NeurOPS Stats"},
        }]
        res = post_reporte(files={'file1': ('setter_report.png', tarjeta, 'image/png')},
                            data={"payload_json": json.dumps(payload)}, timeout=20,
                            academia=setter_para_academia(stat, linea))
    print(f"[Discord Setter v2] Status: {res.status_code}")


# Las demas rutas del blueprint viven en modulos aparte (regla de 500 lineas por archivo);
# se importan al final, ya definido `bp`, para que registren sus rutas sin import circular.
from app.api import setter_links  # noqa: E402,F401
from app.api import setter_deck  # noqa: E402,F401
from app.api import setter_mis_datos  # noqa: E402,F401
