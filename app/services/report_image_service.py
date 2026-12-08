import os
import io
import base64
import functools
import uuid
import tempfile
from flask import current_app
from html2image import Html2Image

class ReportImageService:
    @staticmethod
    def _get_hti(size):
        """
        Helper para configurar e inicializar Html2Image de forma robusta.
        """
        custom_flags = []
        browser_executable = None
        # Html2Image explota con TypeError si se le pasa output_path/temp_path=None (su default
        # real es os.getcwd(), pero un None explícito lo pisa) — en Windows (dev local) usamos el
        # directorio temporal del sistema en vez de dejarlos en None.
        output_path = tempfile.gettempdir()
        temp_path = tempfile.gettempdir()

        if os.name != 'nt':  # Entorno Docker/Linux (produccion)
            custom_flags = [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--headless=new',
                '--disable-gpu',
                '--disable-software-rasterizer',
                '--disable-dbus',
                '--disable-extensions',
                '--log-level=3'
            ]
            # Rutas comunes para chromium en debian/ubuntu
            for path in ['/usr/bin/chromium', '/usr/bin/chromium-browser']:
                if os.path.exists(path):
                    browser_executable = path
                    break
            # Forzar uso de /tmp para permisos en Docker
            output_path = '/tmp'
            temp_path = '/tmp'

        return Html2Image(
            size=size, 
            custom_flags=custom_flags,
            browser_executable=browser_executable,
            output_path=output_path,
            temp_path=temp_path
        )

    @staticmethod
    def _entorno():
        """El Jinja de la app, buscando también en app/templates: la carpeta de plantillas de Flask es
        frontend/dist (la SPA), y sin esto `{% import "reports/_tarjeta.html" %}` no se encontraba y toda
        tarjeta salía como texto (desde ADR-W121 hasta el 09/11/2026)."""
        from jinja2 import ChoiceLoader, FileSystemLoader

        propias = FileSystemLoader(os.path.join(current_app.root_path, 'templates'))
        return current_app.jinja_env.overlay(loader=ChoiceLoader([propias, current_app.jinja_env.loader]))

    @staticmethod
    def _render_and_capture(template_rel_path, data, size, output_prefix):
        """
        Helper generico para leer plantilla, renderizar HTML, tomar captura y retornar buffer.
        """
        template_path = os.path.join('app', *template_rel_path.split('/'))
        with open(template_path, 'r', encoding='utf-8') as f:
            template_content = f.read()

        rendered_html = ReportImageService._entorno().from_string(template_content).render(**data)
        output_filename = f"{output_prefix}_{uuid.uuid4().hex}.png"
        
        hti = ReportImageService._get_hti(size)
        
        try:
            paths = hti.screenshot(html_str=rendered_html, save_as=output_filename)
            if not paths:
                raise Exception(f"html2image no pudo crear la captura para {output_prefix}")
            
            final_path = paths[0]
            with open(final_path, 'rb') as img_f:
                buf = io.BytesIO(img_f.read())
            
            if os.path.exists(final_path):
                os.remove(final_path)
                
            buf.seek(0)
            return buf
        except Exception as e:
            print(f"[ReportImageService {output_prefix} Error] {e}")
            raise e

    @staticmethod
    def generate_client_card(data):
        render_data = {
            "client_name": data.get('client_name', 'CLIENTE').upper(),
            "closer_name": data.get('closer_name', 'N/A'),
            "date_str": data.get('date_str', ''),
            "time_str": data.get('time_str', ''),
            "lead_source": data.get('source', 'DESCONOCIDO').upper(),
            "client_phone": data.get('client_phone', 'N/A'),
            "client_ig": data.get('client_ig', 'N/A'),
            "count": data.get('count', '0')
        }
        return ReportImageService._render_and_capture(
            'templates/reports/agenda_report.html',
            render_data,
            (800, 600),
            'agenda'
        )

    @staticmethod
    def _recortar_abajo(buf, margen=30):
        """Saca el fondo que sobra abajo: la captura es de alto fijo y el contenido no."""
        from PIL import Image, ImageChops

        img = Image.open(buf).convert('RGB')
        fondo = Image.new('RGB', img.size, img.getpixel((0, img.height - 1)))
        caja = ImageChops.difference(img, fondo).getbbox()
        if caja:
            img = img.crop((0, 0, img.width, min(img.height, caja[3] + margen)))
        out = io.BytesIO()
        img.save(out, format='PNG')
        out.seek(0)
        return out

    @staticmethod
    @functools.lru_cache(maxsize=1)
    def _montserrat_b64():
        with open(os.path.join('app', 'static', 'fonts', 'Montserrat.ttf'), 'rb') as f:
            return base64.b64encode(f.read()).decode('ascii')

    @staticmethod
    def generate_agenda_v2_card(data):
        # Alto de sobra según las fichas de respuestas (dos por fila); después se recorta el fondo que sobra.
        filas = -(-len(data.get('tiles') or []) // 2)
        # Cada fila de la llamada (el motivo de una reagenda, la objeción) suma lo que ocupa su texto entero.
        textos = (data.get('llamada') or {}).get('filas') or []
        alto = min(4000, 700 + 90 * filas + sum(140 + 30 * (len(str(f.get('texto') or '')) // 70 + str(f.get('texto') or '').count('\n')) for f in textos))
        datos = {**data, 'fuente_b64': ReportImageService._montserrat_b64()}
        buf = ReportImageService._render_and_capture('templates/reports/agenda_v2.html', datos, (900, alto), 'agenda_v2')
        return ReportImageService._recortar_abajo(buf)

    @staticmethod
    def generate_aviso_card(data):
        """La tarjeta genérica de los avisos de Discord (app/services/discord_avisos/tarjeta.py)."""
        filas = -(-len(data.get('tiles') or []) // 2) + -(-len(data.get('cajas') or []) // 2)
        alto = min(4000, 600 + 100 * filas)
        datos = {**data, 'fuente_b64': ReportImageService._montserrat_b64()}
        buf = ReportImageService._render_and_capture('templates/reports/aviso.html', datos, (900, alto), 'aviso')
        return ReportImageService._recortar_abajo(buf)

    @staticmethod
    def generate_venta_card(data):
        """La tarjeta de una venta (discord_avisos/venta.py): alto de sobra y se recorta lo que sobra."""
        datos = {**data, 'fuente_b64': ReportImageService._montserrat_b64()}
        buf = ReportImageService._render_and_capture('templates/reports/venta.html', datos, (900, 1500), 'venta')
        return ReportImageService._recortar_abajo(buf)

    @staticmethod
    def generate_setter_report_card(data):
        return ReportImageService._render_and_capture(
            'templates/reports/setter_report.html',
            data,
            (1200, 1800),
            'report'
        )

    @staticmethod
    def generate_setter_report_v2_card(data):
        # El reporte v2 del setter (por canal). Alto medido con avisos y las dos reflexiones en su
        # tope de seis líneas: ~1170px de contenido.
        return ReportImageService._render_and_capture(
            'templates/reports/setter_report_v2.html',
            data,
            (1200, 1220),
            'setter_report_v2'
        )

    @staticmethod
    def generate_closer_report_card(data):
        # Altura medida a mano contra el caso mas exigente probado (nombre largo en 2 lineas +
        # reflexion larga en 4 lineas + los 6 tipos de venta con fila propia): ~1871px de
        # contenido real. 1950 deja margen sin dejar demasiado espacio vacio en un dia normal.
        return ReportImageService._render_and_capture(
            'templates/reports/closer_report.html',
            data,
            (1200, 1950),
            'closer_report'
        )

    @staticmethod
    def generate_triage_report_card(data):
        return ReportImageService._render_and_capture(
            'templates/reports/triage_report.html',
            data,
            (1000, 1200),
            'triage_report'
        )

    @staticmethod
    def generate_triage_tracker_card(data):
        return ReportImageService._render_and_capture(
            'templates/reports/triage_tracker_report.html',
            data,
            (1200, 1800),
            'triage_tracker'
        )
