"""El envío a Discord, uno solo para todos los avisos: un webhook o el bot del equipo, según el canal.

Canales (variables de entorno):
  · agendas: DISCORD_AGENDAS_WEBHOOK.
  · no_califica / abandonos: DISCORD_NO_CALIFICA_WEBHOOK / DISCORD_ABANDONOS_WEBHOOK (sin ellas, el de agendas).
  · onboarding (#onboardings de fulfillment) y wins (#wins): el bot (DISCORD_BOT_TOKEN; el canal, BOT) o, sin
    bot, DISCORD_ONBOARDING_WEBHOOK / DISCORD_WINS_WEBHOOK.
  · reportes (los reportes del día de closer, setter y triage, a #📋-reportes de adquisitions): el bot, al ID
    fijo del canal; sin bot, DISCORD_REPORTS_WEBHOOK o la integración `discord_reports`. Con el webhook solo, un
    cambio de variable los mandaba a otro canal (pasó el 22/11/2026: llegaron a #📄-reports de fulfillment).
  · resultados (#agendas de fulfillment, el resultado de cada llamada): solo el bot.
  · new_call (#🔔-new-call de adquisitions, las llamadas del día): solo el bot.
  · reportes_ventas (#📋-reportes de adquisitions, los reportes que faltan): solo el bot.

DISCORD_APAGADO=1 corta Discord entero (ADR-W367): ningún canal tiene destino y todo sale solo al chat de la
Academia (academia.py). Con una lista (DISCORD_APAGADO=onboarding,resultados) se cortan solo esos canales: así se
cortó Fulfillment el 05/12/2026. Desde el 10/12/2026, con Ventas cortado, producción tiene `1` (ADR-W484).

El mensaje va con la imagen adjunta; si la imagen no se pudo armar, con el embed de texto. Discord o Chromium
nunca frenan lo que dispara el aviso: los errores quedan en el log.
"""
import json
import os
import re
import threading
from types import SimpleNamespace

import requests
from flask import current_app

API = 'https://discord.com/api/v10'
WEBHOOKS = {
    'agendas': ('DISCORD_AGENDAS_WEBHOOK',),
    'no_califica': ('DISCORD_NO_CALIFICA_WEBHOOK', 'DISCORD_AGENDAS_WEBHOOK'),
    'abandonos': ('DISCORD_ABANDONOS_WEBHOOK', 'DISCORD_AGENDAS_WEBHOOK'),
    'onboarding': ('DISCORD_ONBOARDING_WEBHOOK',),
    'wins': ('DISCORD_WINS_WEBHOOK',),
    'reportes': ('DISCORD_REPORTS_WEBHOOK',),
}
# Los canales que publica el bot (si hay token): {canal: (variable con el ID del canal, ID por defecto)}.
# Los IDs no son secretos: el del servidor Learnation Team.
BOT = {
    'onboarding': ('DISCORD_ONBOARDINGS_CHANNEL_ID', '1318622160951971922'),  # #🙌-onboardings (fulfillment)
    'wins': ('DISCORD_WINS_CHANNEL_ID', '1232723653032935464'),  # #🏆-wins (adquisitions)
    'resultados': ('DISCORD_RESULTADOS_CHANNEL_ID', '1570066248274808932'),  # #agendas (fulfillment)
    'new_call': ('DISCORD_NEW_CALL_CHANNEL_ID', '1332458560524914718'),  # #🔔-new-call (adquisitions)
    'reportes_ventas': ('DISCORD_REPORTES_VENTAS_CHANNEL_ID', '1342945225890336910'),  # #📋-reportes (adquisitions)
    'reportes': ('DISCORD_REPORTES_VENTAS_CHANNEL_ID', '1342945225890336910'),  # el mismo canal
}


def apagado(canal=None):
    valor = (os.environ.get('DISCORD_APAGADO') or '').strip().lower()
    if valor in ('1', 'true', 'si'):
        return True
    return canal is not None and canal in {c.strip() for c in valor.split(',')}


def destino(canal):
    """('bot', id_de_canal) | ('webhook', url) | None si el canal no está configurado o Discord está apagado."""
    if apagado(canal):
        return None
    token = os.environ.get('DISCORD_BOT_TOKEN')
    if canal in BOT and token:
        variable, por_defecto = BOT[canal]
        return 'bot', os.environ.get(variable) or por_defecto
    for variable in WEBHOOKS.get(canal, ()):
        if os.environ.get(variable):
            return 'webhook', os.environ[variable]
    return None


def configurado(canal):
    return destino(canal) is not None


def _post(lugar, cuerpo, imagen, archivo):
    tipo, valor = lugar
    url = f'{API}/channels/{valor}/messages' if tipo == 'bot' else valor
    headers = {'Authorization': f"Bot {os.environ['DISCORD_BOT_TOKEN']}"} if tipo == 'bot' else {}
    if imagen is None:
        return requests.post(url, json=cuerpo, headers=headers, timeout=10)
    return requests.post(url, headers=headers, timeout=20, data={'payload_json': json.dumps(cuerpo)},
                         files={'files[0]': (archivo, imagen, 'image/png')})


def enviar(canal, cuerpo, armar_imagen=None, embed=None, color=None, archivo='aviso.png', etiqueta='DISCORD', academia=None,
           al_chat=True):
    """Manda `cuerpo` ({content, allowed_mentions}) al canal con la imagen de `armar_imagen()` o, si falla,
    con el `embed` de texto. True si Discord lo aceptó. Nunca lanza.
    También lo manda al chat de la Academia (academia.py, ADR-W357), haya Discord o no; `al_chat=False` cuando el
    aviso ya salió entero al chat y Discord lo recibe partido (las llamadas del día)."""
    from app.services.discord_avisos import academia as chat_academia

    if al_chat:
        chat_academia.publicar(canal, cuerpo, embed, academia, etiqueta)
    lugar = destino(canal)
    if not lugar:
        current_app.logger.warning(f'[{etiqueta}] Canal «{canal}» sin configurar: no se avisa a Discord.')
        return False
    imagen = None
    if armar_imagen:
        try:
            imagen = armar_imagen()
        except Exception as e:  # noqa: BLE001  (sin imagen el aviso sale igual)
            current_app.logger.error(f'[{etiqueta}] Sin imagen para Discord: {e}')
    cuerpo = dict(cuerpo)
    if imagen is not None:
        cuerpo['embeds'] = [{**({'color': color} if color is not None else {}), 'image': {'url': f'attachment://{archivo}'}}]
    elif embed:
        cuerpo['embeds'] = [embed]
    try:
        r = _post(lugar, cuerpo, imagen, archivo)
        if r.status_code >= 300:
            current_app.logger.error(f'[{etiqueta}] Discord respondió {r.status_code}: {r.text[:300]}')
            return False
        return True
    except Exception as e:  # noqa: BLE001  (Discord nunca frena lo que dispara el aviso)
        current_app.logger.error(f'[{etiqueta}] No se pudo avisar a Discord: {e}')
        return False


def despachar(canal, cuerpo, armar_imagen=None, **kw):
    """`enviar` en un hilo (Chromium tarda segundos). En los tests, en el momento. True si salió o se encoló.
    Lo que arma la imagen no debe tocar la base: los datos se resuelven antes."""
    if not configurado(canal):
        current_app.logger.warning(f"[{kw.get('etiqueta', 'DISCORD')}] Canal «{canal}» sin configurar: no se avisa a Discord.")
        # Sin Discord, el aviso igual llega al chat de la Academia (ADR-W357).
        from app.services.discord_avisos import academia as chat_academia

        return chat_academia.publicar(canal, cuerpo, kw.get('embed'), kw.get('academia'), kw.get('etiqueta', 'DISCORD'))
    if current_app.testing:
        return enviar(canal, cuerpo, armar_imagen, **kw)
    app = current_app._get_current_object()

    def correr():
        with app.app_context():
            enviar(canal, cuerpo, armar_imagen, **kw)

    threading.Thread(target=correr, daemon=True, name=f'discord-{canal}').start()
    return True


def destino_reportes():
    """A dónde van los reportes del día: el canal `reportes` o, sin él, la integración `discord_reports`."""
    if apagado('reportes'):
        return None
    lugar = destino('reportes')
    if lugar:
        return lugar
    from app.models import Integration
    integracion = Integration.query.filter_by(key='discord_reports').first()
    url = (integracion.payload_config or {}).get('webhook_url') if integracion else None
    return ('webhook', url) if url else None


_MENCION = re.compile(r'<@!?(\d+)>')
_ultimo = threading.local()


def etiqueta(user, nombre=''):
    """Cómo se nombra a la persona en el texto de su reporte: `<@id>` (la notifica) o, sin ID cargado, su nombre."""
    did = getattr(user, 'discord_id', None) if user is not None else None
    return f'<@{did}>' if did else (nombre or getattr(user, 'username', '') or '')


def _con_menciones(kwargs):
    """Deja pasar solo las menciones `<@id>` escritas en el texto (nunca @everyone ni roles)."""
    en_json = kwargs.get('json') is not None
    cuerpo = kwargs['json'] if en_json else json.loads((kwargs.get('data') or {}).get('payload_json') or 'null')
    if not isinstance(cuerpo, dict):
        return kwargs
    ids = list(dict.fromkeys(_MENCION.findall(cuerpo.get('content') or '')))
    cuerpo = {**cuerpo, 'allowed_mentions': {'parse': [], 'users': ids}}
    return {**kwargs, 'json': cuerpo} if en_json else {**kwargs, 'data': {**kwargs['data'], 'payload_json': json.dumps(cuerpo)}}


def ultimo_id():
    """El ID del último reporte que este hilo publicó en Discord (None si no salió)."""
    return getattr(_ultimo, 'id', None)


def borrar_reporte(mensaje_id):
    """Borra un reporte ya publicado: al volver a enviar, el nuevo lo reemplaza y el canal queda con uno solo."""
    lugar = destino_reportes()
    if not (lugar and mensaje_id):
        return False
    tipo, valor = lugar
    try:
        if tipo == 'bot':
            r = requests.delete(f'{API}/channels/{valor}/messages/{mensaje_id}', timeout=10,
                                headers={'Authorization': f"Bot {os.environ['DISCORD_BOT_TOKEN']}"})
        else:
            r = requests.delete(f"{valor.split('?')[0]}/messages/{mensaje_id}", timeout=10)
        return r.status_code < 300
    except Exception as e:  # noqa: BLE001  (Discord nunca frena el reporte)
        current_app.logger.warning(f'[REPORTE] No se borró el reporte anterior de Discord: {e}')
        return False


def post_reporte(**kwargs):
    """`requests.post` al destino de los reportes (bot o webhook), con los mismos `data`/`json`/`files`.
    El texto del reporte va también al chat de la Academia (ADR-W357); sin Discord, solo ahí (status_code 202).
    `academia`: la tarjeta ya armada para Ágora (`reporte_diario.para_academia`); sin ella, la del texto.
    Guarda el ID del mensaje (`ultimo_id`) para poder reemplazarlo si el reporte se vuelve a enviar."""
    from app.services.discord_avisos import academia as chat_academia

    _ultimo.id = None
    # La tarjeta propia de Ágora (el reporte del día, ADR-W515): solo para la Academia, no va a Discord.
    academia = kwargs.pop('academia', None)
    try:
        kwargs = _con_menciones(kwargs)
    except Exception as e:  # noqa: BLE001
        current_app.logger.warning(f'[REPORTE] No se armaron las menciones: {e}')
    try:
        datos = kwargs.get('json') or json.loads((kwargs.get('data') or {}).get('payload_json') or '{}') or (kwargs.get('data') or {})
        chat_academia.publicar('reportes', {'content': datos.get('content') or '', 'embeds': datos.get('embeds') or []},
                               academia=academia, etiqueta='REPORTE')
    except Exception as e:  # noqa: BLE001  (el chat nunca frena el reporte)
        current_app.logger.warning(f'[REPORTE] No se armó el aviso para la Academia: {e}')
    lugar = destino_reportes()
    if not lugar:
        return SimpleNamespace(status_code=202, text='solo al chat de la Academia')
    tipo, valor = lugar
    url = f'{API}/channels/{valor}/messages' if tipo == 'bot' else valor
    headers = {'Authorization': f"Bot {os.environ['DISCORD_BOT_TOKEN']}"} if tipo == 'bot' else {}
    # Un webhook solo devuelve el mensaje (y su ID) con wait=true.
    r = requests.post(url, headers=headers, params={'wait': 'true'} if tipo == 'webhook' else None, **kwargs)
    try:
        _ultimo.id = str(r.json().get('id') or '') or None if r.status_code < 300 else None
    except Exception:  # noqa: BLE001  (sin ID no se puede reemplazar; el reporte ya salió)
        _ultimo.id = None
    return r
