"""Lo que el closer decide al agendar la 2ª llamada desde Resultado (Mario, 04/12/2026, ADR-W339).

- El horario se revisa al elegirlo (`horario`), no al guardar: el closer ve «Ocupado» en el momento y puede
  agendarla de todas formas (`reagenda.forzar`).
- «No crear el evento» (`reagenda.sin_evento`): la llamada queda en Work sin evento ni invitación, para
  cuando ya la creó a mano en su calendario.
- `hora_del_lead`: la misma hora en la zona del lead, para no agendarla a una hora rara para él.
- «Avisar en Discord» (`reagenda.sin_discord` cuando se apaga): sale como «2ª llamada agendada».
- El mensaje para quien confirma (Dari): queda en `agenda_payload['mensaje_confirmacion']` de la agenda de
  la 2ª llamada, con quién lo dejó, y se ve en su tarjeta de Confirmar y, como una nota más, en el hilo
  «Notas de confirmación» de la ficha (ADR-W466).
"""
import re
from datetime import datetime, timezone

from sqlalchemy.orm.attributes import flag_modified

from app import db

CLAVE = 'mensaje_confirmacion'
MAXIMO = 1000
# Así queda en el log (la bitácora necesita el contexto); el hilo lo muestra sin el encabezado.
_ENCABEZADO = re.compile(r'^Mensaje para confirmación \(de .*?\): ')


def horario(appt, inicio):
    """'libre', 'ocupado' o 'sin_calendario' para el closer de la agenda en [inicio, inicio + su sesión)."""
    from app.agendas_v2.manual import _ventana
    from app.services.ficha_pasar_closer import _estado

    ini, fin = _ventana(inicio, appt.agenda_payload or {})
    return _estado(appt, appt.closer_id, ini, fin)


def hora_del_lead(appt, inicio):
    """{hora, fecha, pais, bandera} de `inicio` (UTC sin zona) en la zona del lead: la ficha la muestra junto
    a la del closer al elegir la 2ª llamada. La zona sale del WhatsApp, como en los avisos (`zona_del_lead`)."""
    from app.agendas_v2.operacion import BANDERAS, zona_del_lead

    lead = dict((appt.agenda_payload or {}).get('lead') or {})
    if not lead.get('telefono') and appt.client and appt.client.phone:
        lead['telefono'] = appt.client.phone
    zona, pais = zona_del_lead(lead)
    local = inicio.replace(tzinfo=timezone.utc).astimezone(zona)
    nombre = (lead.get('nombre') or (appt.client.full_name if appt.client else '') or '').split()
    return {'hora': local.strftime('%H:%M'), 'fecha': local.date().isoformat(), 'zona': zona.key,
            'pais': pais.get('n'), 'bandera': BANDERAS.get(pais.get('c'), ''),
            'nombre': nombre[0] if nombre else None}


def _corto(texto, n):
    t = ' '.join(str(texto or '').split())
    return t if len(t) <= n else t[: n - 1] + '…'


def resumen_para_discord(anterior, objecion=None, contradice=None, mensaje=None, notas=None, primera=None):
    """Lo central de la llamada que terminó en 2ª llamada, para el aviso de Discord (Mario, 04/12/2026): marcas
    cortas (sin decisor, oferta) y filas, todo en la tarjeta: el texto del mensaje solo etiqueta. `anterior`: la agenda reportada, con el
    reporte ya guardado. `contradice`: lo de `decisor_contradice.valida`."""
    from app.services.decisor_contradice import TIPOS

    marcas = []
    if anterior.with_decision_maker is False:
        marcas.append({'texto': 'Sin tomador de decisión', 'tono': 'rojo'})
    if anterior.offer_presented is True:
        marcas.append({'texto': 'Oferta presentada', 'tono': 'verde'})
    elif anterior.offer_presented is False:
        marcas.append({'texto': 'Sin oferta', 'tono': 'suave'})
    filas = []
    if objecion:
        filas.append({'titulo': 'Objeción', 'texto': _corto(objecion, 400), 'icono': 'x', 'tono': 'rojo'})
    if contradice:
        texto = f"En el formulario decía que decide solo · {TIPOS.get(contradice.get('tipo'), 'Otro')}"
        if contradice.get('comentario'):
            texto += f": {contradice['comentario']}"
        filas.append({'titulo': 'Decisor', 'texto': _corto(texto, 300), 'icono': 'personas', 'tono': 'rojo'})
    if mensaje:
        filas.append({'titulo': 'Para confirmación', 'texto': _corto(mensaje, 300), 'icono': 'nota', 'tono': 'rosa'})
    if notas and str(notas).strip():
        filas.append({'titulo': 'Qué falta cubrir', 'texto': _corto(notas, 300), 'icono': 'nota', 'tono': 'verde'})
    # `primera`: cuándo fue la llamada que terminó en 2ª (la tarjeta la muestra 1ª → 2ª, Mario 07/12/2026).
    primera = primera or getattr(anterior, 'start_time', None)
    return {'marcas': marcas, 'filas': filas,
            'primera': primera.replace(tzinfo=None).isoformat() if hasattr(primera, 'isoformat') else primera}


def texto_valido(texto):
    t = str(texto or '').strip()
    return t[:MAXIMO] or None


def guardar_mensaje(appt, usuario, texto):
    """Deja el mensaje en la agenda y en la bitácora. NO comitea."""
    from app.services import lead_log_service

    datos = dict(appt.agenda_payload or {})
    datos[CLAVE] = {'texto': texto, 'de': usuario.username,
                    'en': datetime.now(timezone.utc).isoformat(timespec='seconds')}
    appt.agenda_payload = datos
    flag_modified(appt, 'agenda_payload')
    lead_log_service.nota(f'Mensaje para confirmación (de {usuario.username}): {texto}', usuario, appt=appt,
                          payload={'tema': 'confirmacion'})


def es_mensaje(descripcion):
    """La nota del log es un mensaje para quien confirma (las de antes de ADR-W466 no llevan tema)."""
    return bool(_ENCABEZADO.match(descripcion or ''))


def sin_encabezado(descripcion):
    """El texto del mensaje tal como se escribió: en el hilo el autor ya está al lado."""
    return _ENCABEZADO.sub('', descripcion or '', count=1)


def mensaje_de(appt):
    """{texto, de, en} o None."""
    v = (appt.agenda_payload or {}).get(CLAVE) if appt else None
    return v if isinstance(v, dict) and v.get('texto') else None
