"""Los avisos de Discord, también al chat del equipo de la Academia, que reemplaza a Discord (ADR-W357, Academia ADR-261).

Un solo punto: `envio.enviar` / `envio.despachar` y `envio.post_reporte` llaman a `publicar` con lo mismo que mandan a
Discord, y acá se arma la tarjeta del chat (`POST /api/v1/chat/aviso`, Academia `ChatNoticeApiController`):

  · con `academia` (el aviso ya armado por `tarjeta.Aviso.para_academia`), tal cual;
  · si no, desde el embed de Discord (título, campos en línea como cajas, los demás como fichas, pie y color);
  · y si solo hay texto (llamadas del día, reportes que faltan), como texto.

Las menciones `<@id>` pasan a correos (`User.discord_id`) y `@everyone` a «todos»; las horas `<t:…>`, a la hora de la
empresa. Sale aunque Discord ya no esté configurado: así se apaga Discord sin perder avisos. Nunca lanza.
"""
import os
import re
import threading
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from flask import current_app

# Canal de Work → el de la Academia lo elige ella (ChatNoticeApiController::CHANNELS); acá solo los que entran.
# #onboardings no: el canal Onboarding de la Academia ya los muestra desde su bitácora (inscripción, Momentum, reactivación).
CANALES = {'resultados', 'agendas', 'no_califica', 'abandonos', 'new_call', 'wins', 'reportes', 'reportes_ventas'}
ZONA = ZoneInfo('America/Argentina/Buenos_Aires')
ICONOS = {'resultados': 'phone', 'agendas': 'calendar-days', 'no_califica': 'x-circle', 'abandonos': 'clock', 'new_call': 'phone',
          'wins': 'banknotes', 'reportes': 'bell', 'reportes_ventas': 'bell'}
TONO_DE_COLOR = {0x2FBF8F: 'verde', 0x4E8BD8: 'azul', 0xD9A441: 'ambar', 0xE85C4A: 'rojo'}
_MENCION = re.compile(r'<@!?(\d+)>')
_HORA = re.compile(r'<t:(\d+)(?::[tTdDfFR])?>')
_EMOJI_INICIAL = re.compile(r'^[^\w*@(]+', re.UNICODE)


def _hora(m):
    return datetime.fromtimestamp(int(m.group(1)), tz=timezone.utc).astimezone(ZONA).strftime('%H:%M')


def _plano(texto, nombres=None):
    """El texto de Discord, legible en el chat: sin negritas, con las horas escritas y cada mención como @nombre."""
    nombres = nombres or {}
    texto = _HORA.sub(_hora, texto or '')
    texto = _MENCION.sub(lambda m: f'@{nombres[m.group(1)]}' if nombres.get(m.group(1)) else '', texto)
    texto = texto.replace('@everyone', '').replace('@here', '').replace('**', '').replace('__', '')
    return re.sub(r'[ \t]+', ' ', texto).strip()


def _menciones(texto):
    """(correos de los etiquetados, {discord_id: nombre}, si etiqueta a todos)."""
    from app.models import User

    ids = list(dict.fromkeys(_MENCION.findall(texto or '')))
    gente = User.query.filter(User.discord_id.in_(ids)).all() if ids else []
    return ([u.email for u in gente if u.email][:10], {u.discord_id: u.username for u in gente},
            '@everyone' in (texto or '') or '@here' in (texto or ''))


def _desde_embed(embed, contenido):
    campos = embed.get('fields') or []
    titulo = _plano(embed.get('title') or '')
    # Las menciones del texto no van en el nombre: avisan aparte.
    linea = _plano(contenido).split('\n')[0]
    partes = [p.strip() for p in linea.split(' · ') if p.strip()]
    return {
        'titulo': (titulo or _EMOJI_INICIAL.sub('', partes[0] if partes else '') or 'Aviso')[:120],
        'nombre': partes[1] if len(partes) > 1 else '',
        'telefono': partes[2] if len(partes) > 2 else '',
        'tono': TONO_DE_COLOR.get(embed.get('color')),
        'cajas': [{'titulo': _plano(c.get('name'))[:40], 'valor': _plano(c.get('value'))[:80]} for c in campos if c.get('inline')][:6],
        'tiles': [{'titulo': _plano(c.get('name'))[:80], 'sub': _plano(c.get('value'))[:1400]} for c in campos if not c.get('inline')][:8],
        'pie': _plano((embed.get('footer') or {}).get('text') or 'Work')[:120],
    }


def _desde_texto(contenido, nombres):
    texto = _plano(contenido, nombres)
    lineas = [l.strip() for l in texto.split('\n') if l.strip()]
    primera = _EMOJI_INICIAL.sub('', lineas[0]) if lineas else 'Aviso'
    return {'titulo': primera[:120] or 'Aviso', 'texto': '\n'.join(lineas[1:])[:4000], 'pie': 'Work'}


def armar(canal, cuerpo, embed=None, academia=None):
    """El cuerpo para la Academia, o None si el canal no va al chat."""
    if canal not in CANALES:
        return None
    contenido = (cuerpo or {}).get('content') or ''
    embed = embed or next(iter((cuerpo or {}).get('embeds') or []), None)
    if academia:
        datos = dict(academia)
    elif embed and (embed.get('title') or embed.get('fields')):
        datos = _desde_embed(embed, contenido)
    else:
        datos = None
    correos, nombres, todos = _menciones(contenido)
    # El aviso puede decidir si etiqueta a todos (la agenda nunca: solo a los implicados); si no lo dice, manda el texto.
    if datos is not None and 'todos' in datos:
        todos = bool(datos.pop('todos'))
    if datos is None and contenido.strip():
        datos = _desde_texto(contenido, nombres)
    if datos is None:
        return None
    datos = {k: v for k, v in datos.items() if v not in (None, '', [])}
    # Las del aviso (por cuenta, ADR-W509) y las del texto (por Discord), sin repetir; la Academia toma hasta 10.
    menciones = list(dict.fromkeys(c.strip().lower() for c in [*(datos.pop('menciones', None) or []), *correos] if c))[:10]
    return {'canal': canal, 'icono': ICONOS[canal], **datos, 'menciones': menciones, 'todos': todos}


def publicar(canal, cuerpo, embed=None, academia=None, etiqueta='ACADEMIA'):
    """Manda el aviso al chat de la Academia, en un hilo (en los tests, en el momento). Nunca lanza."""
    try:
        if not os.environ.get('ACADEMY_API_TOKEN'):
            return False
        body = armar(canal, cuerpo, embed, academia)
        if not body:
            return False
    except Exception as e:  # noqa: BLE001  (el chat nunca frena lo que dispara el aviso)
        current_app.logger.error(f'[{etiqueta}] No se pudo armar el aviso para la Academia: {e}')
        return False

    app = current_app._get_current_object()

    def correr():
        with app.app_context():
            from app.services.learnation_service import LearnationService
            try:
                LearnationService._request('POST', '/chat/aviso', json=body, timeout=10)
            except Exception as e:  # noqa: BLE001
                app.logger.warning(f'[{etiqueta}] No llegó al chat de la Academia: {e}')

    if app.testing:
        correr()
    else:
        threading.Thread(target=correr, daemon=True, name=f'academia-{canal}').start()
    return True
