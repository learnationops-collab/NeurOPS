"""Lo que el closer decide al agendar la 2ª llamada desde Resultado (Mario, 04/12/2026, ADR-W339).

- El horario se revisa al elegirlo (`horario`), no al guardar: el closer ve «Ocupado» en el momento y puede
  agendarla de todas formas (`reagenda.forzar`).
- «No crear el evento» (`reagenda.sin_evento`): la llamada queda en Work sin evento ni invitación, para
  cuando ya la creó a mano en su calendario.
- El mensaje para quien confirma (Dari): queda en `agenda_payload['mensaje_confirmacion']` de la agenda de
  la 2ª llamada, con quién lo dejó, y se ve en su tarjeta de Confirmar y en la pestaña Confirmación.
"""
from datetime import datetime, timezone

from sqlalchemy.orm.attributes import flag_modified

from app import db

CLAVE = 'mensaje_confirmacion'
MAXIMO = 1000


def horario(appt, inicio):
    """'libre', 'ocupado' o 'sin_calendario' para el closer de la agenda en [inicio, inicio + su sesión)."""
    from app.agendas_v2.manual import _ventana
    from app.services.ficha_pasar_closer import _estado

    ini, fin = _ventana(inicio, appt.agenda_payload or {})
    return _estado(appt, appt.closer_id, ini, fin)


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
    lead_log_service.nota(f'Mensaje para confirmación (de {usuario.username}): {texto}', usuario, appt=appt)


def mensaje_de(appt):
    """{texto, de, en} o None."""
    v = (appt.agenda_payload or {}).get(CLAVE) if appt else None
    return v if isinstance(v, dict) and v.get('texto') else None
