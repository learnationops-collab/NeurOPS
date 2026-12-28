from datetime import datetime

# ============================================================
# TRIAGE DAILY REPORT
# ============================================================

def _trigger_triage_report_webhook(report):
    """Dispara el webhook de Discord para el reporte de triage."""
    try:
        import json
        from app.services.image_service import ImageService

        from app.services.discord_avisos.envio import post_reporte
        
        # Calcular tasas
        today_conf = report.today_confirmed or 0
        today_tot = report.today_agendas or 0
        conf_rate = round((today_conf / today_tot * 100), 1) if today_tot > 0 else 0
        
        img_data = {
            "triage_name": report.triage_name,
            "date_str": report.date.strftime('%d/%m/%Y'),
            "today_agendas": report.today_agendas or 0,
            "today_contacted": report.today_contacted or 0,
            "today_confirmed": report.today_confirmed or 0,
            "today_canceled": report.today_canceled or 0,
            "today_rescheduled": report.today_rescheduled or 0,
            "future_agendas": report.future_agendas or 0,
            "future_contacted": report.future_contacted or 0,
            "future_confirmed": report.future_confirmed or 0,
            "future_canceled": report.future_canceled or 0,
            "future_rescheduled": report.future_rescheduled or 0,
            "recoveries_contacted": report.recoveries_contacted or 0,
            "recoveries_replied": report.recoveries_replied or 0,
            "recoveries_scheduled": report.recoveries_scheduled or 0,
            "confirm_rate": conf_rate
        }

        # Generar Imagen
        img_buffer = ImageService.generate_triage_report_card(img_data)
        
        # Metadatos Discord
        from app.models import User
        from app.services.discord_avisos.envio import etiqueta
        persona = User.query.filter_by(username=report.triage_name).first()
        content = f"🎯 **Reporte del día** · {etiqueta(persona, report.triage_name)} · {report.date.strftime('%d/%m/%Y')}"
        
        json_payload = {
            "content": content,
            "embeds": [{
                "color": 65280, # Verde
                "image": {
                    "url": "attachment://triage_report.png"
                },
                "footer": {
                    "text": "NeurOPS Triaje System • " + datetime.now().strftime('%H:%M')
                }
            }]
        }
        
        files = {
            'file': ('triage_report.png', img_buffer, 'image/png')
        }
        
        res = post_reporte(files=files, data={"payload_json": json.dumps(json_payload)}, timeout=10)
        print(f"[Discord Triage] Status: {res.status_code}")
        
    except Exception as e:
        print(f"[Discord Triage Error] {e}")
        import traceback
        traceback.print_exc()

