"""Google Calendar de cada usuario: conectarlo (OAuth), elegir el calendario y crear/borrar eventos.

Variables de entorno:
  GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET  el cliente OAuth «Aplicación web» de Google Cloud.
      Todavía se leen CLIENT_ID / CLIENT_SECRET si las nuevas no están (nombres viejos).
  GOOGLE_REDIRECT_URI  opcional. Por defecto, <dominio del request>/google/callback, que es lo
      correcto en producción, develop y local. Esa URL tiene que estar autorizada en el cliente.

Un token que Google rechaza (revocado, vencido o emitido por otro cliente) se marca con
`vencido_en`: deja de contar como conectado y se avisa al usuario y a admin para que reconecte.
"""

import datetime
import json
import os
import re
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import google.oauth2.credentials
import google_auth_oauthlib.flow
from google.auth.exceptions import RefreshError
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from flask import current_app, has_request_context, request

from app.models import db, GoogleCalendarToken

SCOPES = ['https://www.googleapis.com/auth/calendar', 'https://www.googleapis.com/auth/calendar.events']
# Prender las notas de Gemini en el Meet de una reunión del equipo que organiza alguien que no es team@
# (credenciales_meet). Se pide al conectar el calendario, pero el calendario renueva su token solo con
# SCOPES: así un token conectado antes, sin este permiso, sigue andando igual.
SCOPE_MEET = 'https://www.googleapis.com/auth/meetings.space.settings'
SCOPES_CONEXION = SCOPES + [SCOPE_MEET]

# Errores de Google que significan «este token ya no sirve, hay que reconectar». Otros (red,
# cliente mal configurado) no marcan el token: reconectar no los arreglaría.
ERRORES_DE_TOKEN = ('invalid_grant', 'unauthorized_client')

# Las capacitaciones internas («Training Session», «Trainning», «Capacitación») no bloquean horarios
# de agenda (Santi, 29/10/2026). Un «Training» suelto es del gimnasio y ocupa («🥊 Training» de Mario, 24/11).
_CAPACITACION = re.compile(r'\btrai+n+i+n+g\s+session|\btrai+nn+i+n+g|capacitaci[oó]n', re.I)


def es_capacitacion(titulo):
    return bool(_CAPACITACION.search(titulo or ''))


def _iso_utc(dt):
    """datetime UTC sin zona → '2026-10-05T13:00:00Z'."""
    return dt.replace(microsecond=0).isoformat() + 'Z'


def _ms_iso(texto):
    return int(datetime.datetime.fromisoformat(texto.replace('Z', '+00:00')).timestamp() * 1000)


def _ms_punto(punto, zona):
    """El inicio o fin de un evento en ms. Un evento de día entero va de medianoche a medianoche en la
    zona del calendario. None si no se entiende."""
    punto = punto or {}
    try:
        if punto.get('dateTime'):
            return _ms_iso(punto['dateTime'])
        if punto.get('date'):
            try:
                tz = ZoneInfo(punto.get('timeZone') or zona)
            except (ZoneInfoNotFoundError, ValueError):
                tz = datetime.timezone.utc
            return int(datetime.datetime.fromisoformat(punto['date']).replace(tzinfo=tz).timestamp() * 1000)
    except ValueError:
        return None
    return None


def _cliente():
    return (
        os.environ.get('GOOGLE_CLIENT_ID') or os.environ.get('CLIENT_ID'),
        os.environ.get('GOOGLE_CLIENT_SECRET') or os.environ.get('CLIENT_SECRET'),
    )


class GoogleService:
    @staticmethod
    def redirect_uri():
        """A dónde vuelve Google después del permiso. Tiene que estar autorizada en el cliente."""
        fija = os.environ.get('GOOGLE_REDIRECT_URI')
        if fija:
            return fija
        if not has_request_context():
            raise RuntimeError('Sin GOOGLE_REDIRECT_URI ni request no se puede armar la URL de vuelta.')
        return request.url_root.rstrip('/') + '/google/callback'

    @staticmethod
    def get_flow(redirect_uri, scopes=SCOPES_CONEXION):
        client_id, client_secret = _cliente()
        config = {
            'web': {
                'client_id': client_id,
                'client_secret': client_secret,
                'auth_uri': 'https://accounts.google.com/o/oauth2/auth',
                'token_uri': 'https://oauth2.googleapis.com/token',
                'redirect_uris': [redirect_uri],
            }
        }
        flow = google_auth_oauthlib.flow.Flow.from_client_config(config, scopes=scopes)
        flow.redirect_uri = redirect_uri
        return flow

    @staticmethod
    def token_vigente(user_id):
        """El token del usuario si existe y Google no lo rechazó."""
        token = GoogleCalendarToken.query.filter_by(user_id=user_id).first()
        return token if token and token.vencido_en is None else None

    @staticmethod
    def get_credentials(user_id):
        """Credenciales listas para usar, renovadas si hacía falta. None si no hay token vigente o si
        Google lo rechaza al renovarlo (y entonces queda marcado como vencido)."""
        token = GoogleService.token_vigente(user_id)
        if not token:
            return None
        creds = google.oauth2.credentials.Credentials.from_authorized_user_info(json.loads(token.token_json), SCOPES)
        if creds.valid:
            return creds
        if not creds.refresh_token:
            GoogleService._marcar_vencido(token, 'no tiene refresh token')
            return None
        try:
            creds.refresh(Request())
        except RefreshError as e:
            if any(codigo in str(e) for codigo in ERRORES_DE_TOKEN):
                GoogleService._marcar_vencido(token, str(e))
                return None
            raise
        token.token_json = creds.to_json()
        db.session.commit()
        return creds

    @staticmethod
    def _marcar_vencido(token, motivo):
        if token.vencido_en is not None:
            return
        current_app.logger.warning(f'[GOOGLE] Token del usuario #{token.user_id} rechazado: {motivo}')
        token.vencido_en = datetime.datetime.utcnow()
        nombre = token.user.username if token.user else f'#{token.user_id}'
        from app.services import avisos_service

        avisos_service.avisar(
            'google_desconectado', *avisos_service.destino(['admin'], [token.user_id]),
            'Google Calendar desconectado',
            f'Google dejó de aceptar la conexión con el calendario de {nombre}. Hasta que vuelva '
            'a conectarlo (Configuración › Google Calendar) no recibe agendas nuevas ni se '
            'crean sus eventos con Meet.',
            'user', token.user_id,
        )
        db.session.commit()

    @staticmethod
    def save_credentials(user_id, credentials):
        token = GoogleCalendarToken.query.filter_by(user_id=user_id).first()
        if not token:
            token = GoogleCalendarToken(user_id=user_id, token_json=credentials.to_json())
            db.session.add(token)
        else:
            token.token_json = credentials.to_json()
            token.vencido_en = None
        db.session.commit()

    @staticmethod
    def get_service(user_id):
        creds = GoogleService.get_credentials(user_id)
        if not creds:
            return None
        return build('calendar', 'v3', credentials=creds, cache_discovery=False)

    @staticmethod
    def _calendario(user_id):
        token = GoogleCalendarToken.query.filter_by(user_id=user_id).first()
        return (token.google_calendar_id if token else None) or 'primary'

    @staticmethod
    def list_calendars(user_id, todos=False):
        """Calendarios donde el usuario puede escribir (con `todos`, también los que solo puede leer:
        sirven para revisar conflictos). [] si no hay conexión o Google falla."""
        service = GoogleService.get_service(user_id)
        if not service:
            return []
        roles = ('owner', 'writer', 'reader', 'freeBusyReader') if todos else ('owner', 'writer')
        try:
            calendarios, pagina = [], None
            while True:
                respuesta = service.calendarList().list(pageToken=pagina).execute()
                for c in respuesta.get('items', []):
                    if c.get('accessRole') in roles:
                        calendarios.append({
                            'id': c['id'], 'summary': c.get('summaryOverride') or c['summary'], 'primary': c.get('primary', False),
                            'escribe': c.get('accessRole') in ('owner', 'writer'),
                            'color': c.get('backgroundColor'),
                        })
                pagina = respuesta.get('nextPageToken')
                if not pagina:
                    return calendarios
        except Exception as e:  # noqa: BLE001  (la pantalla de configuración no puede romperse por Google)
            current_app.logger.warning(f'[GOOGLE] No se pudieron listar los calendarios del usuario #{user_id}: {e}')
            return []

    @staticmethod
    def create_event(user_id, appointment):
        """Evento simple de 60 minutos, sin Meet (agendas manuales y reprogramaciones de NeurOPS)."""
        service = GoogleService.get_service(user_id)
        if not service:
            return None

        inicio = appointment.start_time  # UTC sin zona
        fin = inicio + datetime.timedelta(minutes=60)
        client_name = appointment.client.full_name or appointment.client.email
        closer_name = appointment.closer.username if appointment.closer else 'Equipo'
        event = {
            'summary': f'{client_name} y {closer_name}',
            'location': 'Google Meet / Zoom',
            'description': f"Tipo: {getattr(appointment, 'appointment_type', getattr(appointment, 'origin', 'Primera agenda'))}",
            'start': {'dateTime': inicio.isoformat() + 'Z'},
            'end': {'dateTime': fin.isoformat() + 'Z'},
            'reminders': {
                'useDefault': False,
                'overrides': [{'method': 'email', 'minutes': 24 * 60}, {'method': 'popup', 'minutes': 10}],
            },
        }
        if appointment.client.email:
            event['attendees'] = [{'email': appointment.client.email}]

        try:
            evt = service.events().insert(calendarId=GoogleService._calendario(user_id), body=event).execute()
            return evt.get('id')
        except Exception as e:  # noqa: BLE001  (la agenda ya está guardada; el evento es accesorio)
            current_app.logger.warning(f'[GOOGLE] No se pudo crear el evento del usuario #{user_id}: {e}')
            return None

    @staticmethod
    def crear_evento_con_meet(user_id, inicio_utc, fin_utc, titulo, descripcion, invitado_email=None, otros_invitados=None,
                              disponible=False, calendar_id=None):
        """Crea el evento en el calendario elegido del usuario, con link de Google Meet, e invita a
        `invitado_email` (Google le manda la invitacion por mail). Lo usa Agendas 2.0. `otros_invitados`:
        más emails a invitar (la Academia suma el calendario personal de quien da la sesión).
        `disponible`: el evento queda marcado «Disponible» (agendas C/D, que un lead A/B puede tomar).
        `calendar_id`: otro calendario de la cuenta (la Momentum, en el de team@: agendas_v2/organizador.py).

        inicio_utc/fin_utc: datetime UTC sin zona. Devuelve (event_id, link_de_meet). A diferencia de
        create_event, NO se traga los errores: quien llama decide que hacer si Google falla."""
        import uuid

        service = GoogleService.get_service(user_id)
        if not service:
            raise RuntimeError('El usuario no tiene Google Calendar conectado.')
        cuerpo = {
            'summary': titulo,
            'description': descripcion,
            'start': {'dateTime': inicio_utc.isoformat() + 'Z'},
            'end': {'dateTime': fin_utc.isoformat() + 'Z'},
            'conferenceData': {
                'createRequest': {'requestId': uuid.uuid4().hex, 'conferenceSolutionKey': {'type': 'hangoutsMeet'}}
            },
            'reminders': {
                'useDefault': False,
                'overrides': [{'method': 'email', 'minutes': 24 * 60}, {'method': 'popup', 'minutes': 10}],
            },
        }
        if disponible:
            cuerpo['transparency'] = 'transparent'
        invitados = [e for e in [invitado_email, *(otros_invitados or [])] if e]
        if invitados:
            cuerpo['attendees'] = [{'email': e} for e in dict.fromkeys(invitados)]
        invitado_email = invitados[0] if invitados else None
        evt = service.events().insert(
            calendarId=calendar_id or GoogleService._calendario(user_id),
            body=cuerpo,
            conferenceDataVersion=1,
            sendUpdates='all' if invitado_email else 'none',
        ).execute()
        meet = evt.get('hangoutLink') or next(
            (p.get('uri') for p in (evt.get('conferenceData') or {}).get('entryPoints', []) if p.get('entryPointType') == 'video'),
            None,
        )
        return evt.get('id'), meet

    @staticmethod
    def calendarios_de_conflicto(token):
        """Los calendarios que se revisan antes de ofrecer al usuario: los que eligió o, si no eligió,
        el de destino y el principal."""
        from app.agendas_v2.organizador import llamadas_propias

        if token is None:
            return []
        elegidos = token.calendarios_conflicto
        if isinstance(elegidos, list):
            lista = [c for c in elegidos if isinstance(c, str) and c][:20]
        else:
            lista = list(dict.fromkeys([token.google_calendar_id or 'primary', 'primary']))
        # Con team@ como su cuenta, sus llamadas no caen en ninguno de esos: va su calendario de llamadas.
        llamadas = llamadas_propias(token.user_id)
        return lista + [llamadas] if llamadas and llamadas not in lista else lista

    @staticmethod
    def franjas_ocupadas(user_id, desde, hasta):
        """[(inicio, fin)] en ms de lo que el usuario tiene ocupado en sus calendarios de conflicto
        entre `desde` y `hasta` (datetime UTC sin zona). Cuenta lo mismo que eventos_ocupados: no los
        cancelados, los «Disponible», los que rechazó ni las capacitaciones internas. None si no se pudo
        saber: quien llama sigue como si no hubiera nada (se prefiere ofrecer de más a perder agendas)."""
        eventos = GoogleService.eventos_ocupados(user_id, desde, hasta)
        return None if eventos is None else sorted((e['inicio'], e['fin']) for e in eventos)

    @staticmethod
    def eventos_ocupados(user_id, desde, hasta):
        """[{inicio, fin, titulo, calendario}] (ms) de los eventos que ocupan al usuario en sus calendarios de
        conflicto entre `desde` y `hasta` (datetime UTC sin zona), para Available y la disponibilidad. Cuenta
        lo mismo que freebusy (no los cancelados, los marcados «Disponible» ni los que rechazó) y además
        saltea las capacitaciones internas (es_capacitacion). Solo los del calendario
        de agendamiento (donde caen sus agendas) llevan título, y no si son privados o confidenciales: lo
        de sus otros calendarios es suyo y va sin título (None), igual que lo de un calendario del que
        solo se ve libre/ocupado (se lee con freebusy). Los que van sin título dicen de qué calendario son
        (`calendario`, su nombre), para que se entienda de dónde sale cada «Ocupado». None si no se pudo saber."""
        token = GoogleService.token_vigente(user_id)
        calendarios = GoogleService.calendarios_de_conflicto(token)
        if not calendarios:
            return []
        try:
            service = GoogleService.get_service(user_id)
        except Exception as e:  # noqa: BLE001
            current_app.logger.warning(f'[GOOGLE] Sin servicio para leer los eventos del usuario #{user_id}: {e}')
            return None
        if not service:
            return None
        destino = (token.google_calendar_id if token else None) or 'primary'
        eventos, solo_ocupado = [], []
        for cal in calendarios:
            try:
                eventos += GoogleService._eventos_de(service, cal, desde, hasta, con_titulo=cal == destino)
            except Exception as e:  # noqa: BLE001
                # Un calendario que ya no existe se ignora (como en freebusy); si no deja ver los eventos,
                # se pide solo lo ocupado.
                if getattr(getattr(e, 'resp', None), 'status', None) in (404, 410):
                    continue
                solo_ocupado.append(cal)
        if solo_ocupado:
            try:
                r = service.freebusy().query(body={
                    'timeMin': _iso_utc(desde), 'timeMax': _iso_utc(hasta), 'items': [{'id': c} for c in solo_ocupado],
                }).execute()
            except Exception as e:  # noqa: BLE001
                current_app.logger.warning(f'[GOOGLE] No se pudieron leer los eventos del usuario #{user_id}: {e}')
                return None
            for cal in (r.get('calendars') or {}).values():
                for b in cal.get('busy') or []:
                    try:
                        inicio, fin = _ms_iso(b['start']), _ms_iso(b['end'])
                        eventos.append({'inicio': inicio, 'fin': fin, 'titulo': None, 'calendario': None})
                    except (KeyError, ValueError):
                        continue
        eventos += GoogleService._reuniones_de_equipo(user_id, desde, hasta)
        # El mismo evento leído dos veces (el principal por su id y como 'primary') queda una, con título.
        unicos = {}
        for e in eventos:
            k = (e['inicio'], e['fin'])
            if k not in unicos or (e['titulo'] and not unicos[k]['titulo']):
                unicos[k] = e
        return sorted(unicos.values(), key=lambda x: (x['inicio'], x['fin']))

    @staticmethod
    def _reuniones_de_equipo(user_id, desde, hasta):
        """Las reuniones de «🎥 Team Meetings» a las que está invitado quien tiene team@ como su cuenta: la
        invitación le llega a su correo, que no está entre sus calendarios (Dari, 17/12/2026). [] para el resto."""
        from app.agendas_v2 import reuniones_fechas
        from app.agendas_v2.organizador import _con_equipo
        from app.models import User

        u = db.session.get(User, user_id)
        if not u or not u.email or not _con_equipo(user_id):
            return []
        try:
            lista = reuniones_fechas.de_persona(u.email, desde, hasta) or []
        except Exception as e:  # noqa: BLE001
            current_app.logger.warning(f'[GOOGLE] Sin las reuniones de equipo del usuario #{user_id}: {e}')
            return []
        return [{'inicio': f['inicio'], 'fin': f['fin'], 'titulo': f['titulo'], 'calendario': None} for f in lista]

    @staticmethod
    def _eventos_de(service, calendario, desde, hasta, con_titulo=True):
        """Los eventos que ocupan en un calendario (los recurrentes, cada uno por separado), sin las
        capacitaciones internas. Sin `con_titulo`, ninguno lleva título."""
        out, pagina = [], None
        while True:
            r = service.events().list(
                calendarId=calendario, timeMin=_iso_utc(desde), timeMax=_iso_utc(hasta), singleEvents=True,
                maxResults=250, pageToken=pagina,
                fields='summary,timeZone,nextPageToken,'
                       'items(summary,start,end,status,transparency,visibility,attendees(self,responseStatus))',
            ).execute()
            zona, nombre = r.get('timeZone') or 'UTC', (r.get('summary') or '').strip() or None
            for e in r.get('items') or []:
                if e.get('status') == 'cancelled' or e.get('transparency') == 'transparent':
                    continue
                if any(a.get('self') and a.get('responseStatus') == 'declined' for a in e.get('attendees') or []):
                    continue
                inicio, fin = _ms_punto(e.get('start'), zona), _ms_punto(e.get('end'), zona)
                if inicio is None or fin is None or fin <= inicio:
                    continue
                resumen = (e.get('summary') or '').strip()
                if es_capacitacion(resumen):
                    continue
                privado = e.get('visibility') in ('private', 'confidential')
                titulo = resumen or None if con_titulo and not privado else None
                out.append({'inicio': inicio, 'fin': fin, 'titulo': titulo, 'calendario': None if titulo else nombre})
            pagina = r.get('nextPageToken')
            if not pagina:
                return out

    @staticmethod
    def eventos_de_agenda(user_id, desde, hasta, calendarios=None, con_libres=False):
        """Los eventos de los calendarios de conflicto del usuario entre `desde` y `hasta` (datetime UTC sin
        zona), para que la Academia se los muestre a esa misma persona en su Agenda y pueda convertir uno en
        una sesión: [{id, calendar_id, serie, titulo, inicio, fin (ms), meet, escribe}]. Los recurrentes van
        cada uno por separado (`serie`: el id del evento que se repite). Cuenta lo mismo que freebusy: no
        los cancelados, los marcados «Disponible» ni los que rechazó. El título va salvo en los privados o
        confidenciales. `escribe`: se puede editar (invitar al alumno al convertirlo). Un mismo evento leído
        por su calendario y como 'primary' va una vez. None si no se pudo leer ningún calendario. Con
        `calendarios` (ids) se leen esos en vez de los de conflicto (el Calendar de Leadership, que elige
        cuáles ver). Con `con_libres` también van los marcados «Disponible» (`libre: True`): Leadership los
        muestra igual, para que cada uno vea todo lo suyo."""
        token = GoogleService.token_vigente(user_id)
        if calendarios is None:
            calendarios = GoogleService.calendarios_de_conflicto(token)
        elif token is None:
            return None
        if not calendarios:
            return []
        try:
            service = GoogleService.get_service(user_id)
        except Exception as e:  # noqa: BLE001
            current_app.logger.warning(f'[GOOGLE] Sin servicio para leer la agenda del usuario #{user_id}: {e}')
            return None
        if not service:
            return None
        unicos, leidos = {}, 0
        campos = ('timeZone,accessRole,nextPageToken,'
                  'items(id,recurringEventId,summary,start,end,status,transparency,visibility,'
                  'hangoutLink,attendees(self,responseStatus),extendedProperties(private))')

        def pedido(cal, pagina=None):
            return service.events().list(calendarId=cal, timeMin=_iso_utc(desde), timeMax=_iso_utc(hasta),
                                         singleEvents=True, maxResults=250, pageToken=pagina, fields=campos)

        def procesar(cal, r):
            zona, escribe = r.get('timeZone') or 'UTC', r.get('accessRole') in ('owner', 'writer')
            for e in r.get('items') or []:
                libre = e.get('transparency') == 'transparent'
                if not e.get('id') or e.get('status') == 'cancelled' or (libre and not con_libres):
                    continue
                if any(a.get('self') and a.get('responseStatus') == 'declined' for a in e.get('attendees') or []):
                    continue
                inicio, fin = _ms_punto(e.get('start'), zona), _ms_punto(e.get('end'), zona)
                if inicio is None or fin is None or fin <= inicio:
                    continue
                if e['id'] in unicos and unicos[e['id']]['calendar_id'] != 'primary':
                    continue
                privado = e.get('visibility') in ('private', 'confidential')
                unicos[e['id']] = {
                    'id': e['id'], 'calendar_id': cal, 'serie': e.get('recurringEventId'),
                    'titulo': None if privado else ((e.get('summary') or '').strip() or None),
                    'inicio': inicio, 'fin': fin, 'meet': e.get('hangoutLink'), 'escribe': escribe,
                    # Lo que escribió Leadership (rituals y bloqueos, app/agendas_v2/leadership.py).
                    'leadership': ((e.get('extendedProperties') or {}).get('private') or {}).get('leadership'),
                    'libre': libre,
                }

        # La primera página de todos los calendarios va en un solo pedido a Google (batch): con varios
        # calendarios es mucho más rápido que uno por uno. Si el batch falla entero, uno por uno.
        primeras = {}
        if len(calendarios) > 1:
            def guardar(request_id, respuesta, error):
                primeras[int(request_id)] = error if error is not None else respuesta
            try:
                lote = service.new_batch_http_request(callback=guardar)
                for n, cal in enumerate(calendarios):
                    lote.add(pedido(cal), request_id=str(n))
                lote.execute()
            except Exception as e:  # noqa: BLE001
                current_app.logger.info(f'[GOOGLE] El batch de la agenda del usuario #{user_id} falló, uno por uno: {e}')
                primeras = {}

        for n, cal in enumerate(calendarios):
            try:
                r = primeras.get(n)
                if isinstance(r, Exception):
                    raise r
                if r is None:
                    r = pedido(cal).execute()
                while True:
                    procesar(cal, r)
                    pagina = r.get('nextPageToken')
                    if not pagina:
                        break
                    r = pedido(cal, pagina).execute()
                leidos += 1
            except Exception as e:  # noqa: BLE001  (un calendario que no se puede leer no frena a los otros)
                current_app.logger.info(f'[GOOGLE] No se pudo leer el calendario {cal} del usuario #{user_id}: {e}')
        if not leidos:
            return None
        return sorted(unicos.values(), key=lambda x: (x['inicio'], x['fin']))

    @staticmethod
    def vincular_evento(user_id, calendar_id, event_id, invitado_email=None):
        """Convierte un evento que ya existe en una sesión de la Academia: invita a `invitado_email` (si no
        estaba) y le agrega Meet si no tenía; Google le manda la invitación. El horario y el título no se
        tocan. Devuelve el link de Meet. Lanza si Google falla."""
        import uuid

        service = GoogleService.get_service(user_id)
        if not service:
            raise RuntimeError('El usuario no tiene Google Calendar conectado.')
        evt = service.events().get(calendarId=calendar_id, eventId=event_id).execute()
        cambios = {}
        invitados = evt.get('attendees') or []
        email = (invitado_email or '').strip().lower()
        if email and not any((a.get('email') or '').lower() == email for a in invitados):
            cambios['attendees'] = [*invitados, {'email': email}]
        if not evt.get('hangoutLink'):
            cambios['conferenceData'] = {
                'createRequest': {'requestId': uuid.uuid4().hex, 'conferenceSolutionKey': {'type': 'hangoutsMeet'}}
            }
        if cambios:
            evt = service.events().patch(
                calendarId=calendar_id, eventId=event_id, body=cambios, conferenceDataVersion=1,
                sendUpdates='all' if 'attendees' in cambios else 'none',
            ).execute()
        return evt.get('hangoutLink') or next(
            (p.get('uri') for p in (evt.get('conferenceData') or {}).get('entryPoints', []) if p.get('entryPointType') == 'video'),
            None,
        )

    @staticmethod
    def _traza_de(e, calendario, zona):
        """Lo de un evento que sirve para seguir una agenda (eventos_para_traza)."""
        return {
            'id': e.get('id'),
            'calendario': calendario,
            'estado': e.get('status') or 'confirmed',
            'inicio': _ms_punto(e.get('start'), zona),
            'fin': _ms_punto(e.get('end'), zona),
            'disponible': e.get('transparency') == 'transparent',
            'titulo': (e.get('summary') or '').strip(),
            'invitados': [
                {
                    'email': (i.get('email') or '').strip().lower(),
                    'respuesta': i.get('responseStatus'),
                    'propio': bool(i.get('self')),
                }
                for i in e.get('attendees') or []
            ],
        }

    @staticmethod
    def eventos_para_traza(user_id, desde, hasta):
        """Los eventos de los calendarios de conflicto del usuario entre `desde` y `hasta` (datetime UTC sin
        zona), cancelados incluidos, con lo que hace falta para seguir cada agenda: [{id, calendario, estado
        ('confirmed', 'tentative' o 'cancelled'), inicio, fin (ms), disponible (marcado «Disponible»), titulo,
        invitados: [{email, respuesta, propio}]}]. Uso interno: el título no sale al visor. Un mismo evento
        leído por su calendario y como 'primary' va una vez. None si no se pudo leer ningún calendario."""
        token = GoogleService.token_vigente(user_id)
        calendarios = GoogleService.calendarios_de_conflicto(token)
        if not calendarios:
            return []
        try:
            service = GoogleService.get_service(user_id)
        except Exception as e:  # noqa: BLE001
            current_app.logger.warning(f'[GOOGLE] Sin servicio para seguir las agendas del usuario #{user_id}: {e}')
            return None
        if not service:
            return None
        unicos, leidos = {}, 0
        for cal in calendarios:
            pagina = None
            try:
                while True:
                    r = service.events().list(
                        calendarId=cal, timeMin=_iso_utc(desde), timeMax=_iso_utc(hasta), singleEvents=True,
                        showDeleted=True, maxResults=250, pageToken=pagina,
                        fields='timeZone,nextPageToken,'
                               'items(id,status,summary,start,end,transparency,attendees(email,self,responseStatus))',
                    ).execute()
                    zona = r.get('timeZone') or 'UTC'
                    for e in r.get('items') or []:
                        if e.get('id') and (e['id'] not in unicos or unicos[e['id']]['calendario'] == 'primary'):
                            unicos[e['id']] = GoogleService._traza_de(e, cal, zona)
                    pagina = r.get('nextPageToken')
                    if not pagina:
                        break
                leidos += 1
            except Exception as e:  # noqa: BLE001  (un calendario que no se puede leer no frena a los otros)
                current_app.logger.info(f'[GOOGLE] No se pudo leer el calendario {cal} del usuario #{user_id}: {e}')
        return list(unicos.values()) if leidos else None

    @staticmethod
    def evento_para_traza(user_id, calendario, evento_id):
        """Un evento por su id, como en eventos_para_traza; 'borrado' si Google dice que ya no existe; None
        si no se pudo saber."""
        try:
            service = GoogleService.get_service(user_id)
            if not service:
                return None
            e = service.events().get(calendarId=calendario, eventId=evento_id).execute()
        except Exception as e:  # noqa: BLE001
            if getattr(getattr(e, 'resp', None), 'status', None) in (404, 410):
                return 'borrado'
            current_app.logger.info(f'[GOOGLE] No se pudo leer el evento {evento_id} del usuario #{user_id}: {e}')
            return None
        return GoogleService._traza_de(e, calendario, (e.get('start') or {}).get('timeZone') or 'UTC')

    @staticmethod
    def evento_cancelado(user_id, event_id):
        """True solo si Google confirma que el evento se canceló o se borró. Ante cualquier duda (sin
        token, sin red, 404 porque se cambió de calendario) devuelve False: la agenda sigue contando."""
        service = GoogleService.get_service(user_id)
        if not service or not event_id:
            return False
        try:
            evt = service.events().get(calendarId=GoogleService._calendario(user_id), eventId=event_id).execute()
        except Exception as e:  # noqa: BLE001
            if getattr(getattr(e, 'resp', None), 'status', None) == 410:
                return True
            current_app.logger.warning(f'[GOOGLE] No se pudo leer el evento {event_id} del usuario #{user_id}: {e}')
            return False
        return (evt or {}).get('status') == 'cancelled'

    @staticmethod
    def crear_calendario(user_id, nombre, tz=None):
        """Crea un calendario nuevo en la cuenta conectada (p. ej. uno por persona del equipo dentro de
        una cuenta compartida) y devuelve su id. Lanza si Google falla."""
        service = GoogleService.get_service(user_id)
        if not service:
            raise RuntimeError('El usuario no tiene Google Calendar conectado.')
        cuerpo = {'summary': nombre}
        if tz:
            cuerpo['timeZone'] = tz
        return service.calendars().insert(body=cuerpo).execute()['id']

    @staticmethod
    def mover_evento(user_id, event_id, inicio_utc, fin_utc, calendar_id=None, revivir=False):
        """Cambia el horario del evento y Google avisa a los invitados. `calendar_id`: donde se creó (si
        el usuario cambió de calendario después, el evento sigue en el original). `revivir`: lo deja confirmado
        aunque estuviera borrado (mover uno borrado no lo devuelve). Lanza si Google falla."""
        service = GoogleService.get_service(user_id)
        if not service:
            raise RuntimeError('El usuario no tiene Google Calendar conectado.')
        cuerpo = {'start': {'dateTime': inicio_utc.isoformat() + 'Z'}, 'end': {'dateTime': fin_utc.isoformat() + 'Z'}}
        if revivir:
            cuerpo['status'] = 'confirmed'
        service.events().patch(
            calendarId=calendar_id or GoogleService._calendario(user_id),
            eventId=event_id,
            body=cuerpo,
            sendUpdates='all',
        ).execute()

    @staticmethod
    def _cuerpo_reunion(inicio_local, fin_local, tz, titulo, descripcion, recurrencia, invitados):
        """El evento de una reunión que se repite: inicio y fin en la hora local de `tz` (Google necesita la
        zona para repetirla bien con los cambios de horario), sus líneas RRULE/EXDATE y los invitados."""
        return {
            'summary': titulo,
            'description': descripcion,
            'start': {'dateTime': inicio_local.replace(microsecond=0).isoformat(), 'timeZone': tz},
            'end': {'dateTime': fin_local.replace(microsecond=0).isoformat(), 'timeZone': tz},
            'recurrence': list(recurrencia),
            'attendees': [{'email': e} for e in dict.fromkeys(invitados) if e],
            'reminders': {'useDefault': False, 'overrides': [{'method': 'popup', 'minutes': 10}]},
        }

    @staticmethod
    def crear_reunion(user_id, inicio_local, fin_local, tz, titulo, descripcion, recurrencia, invitados):
        """Crea una reunión que se repite (reuniones de equipo de la Academia) en el calendario elegido del
        usuario, con Meet, e invita a cada email (Google les manda la invitación y la serie aparece en su
        calendario). inicio_local/fin_local: datetime sin zona, en `tz`. Devuelve (event_id, meet). Lanza
        si Google falla."""
        import uuid

        service = GoogleService.get_service(user_id)
        if not service:
            raise RuntimeError('El usuario no tiene Google Calendar conectado.')
        cuerpo = GoogleService._cuerpo_reunion(inicio_local, fin_local, tz, titulo, descripcion, recurrencia, invitados)
        cuerpo['conferenceData'] = {
            'createRequest': {'requestId': uuid.uuid4().hex, 'conferenceSolutionKey': {'type': 'hangoutsMeet'}}
        }
        evt = service.events().insert(
            calendarId=GoogleService._calendario(user_id), body=cuerpo, conferenceDataVersion=1, sendUpdates='all',
        ).execute()
        entradas = (evt.get('conferenceData') or {}).get('entryPoints', [])
        video = next((p.get('uri') for p in entradas if p.get('entryPointType') == 'video'), None)
        meet = evt.get('hangoutLink') or video
        return evt.get('id'), meet

    @staticmethod
    def editar_reunion(user_id, event_id, calendar_id, inicio_local, fin_local, tz, titulo, descripcion, recurrencia,
                       invitados):
        """Reescribe la serie entera (horario, días, fechas salteadas, invitados, título) y Google avisa a
        los invitados. Conserva el Meet. Lanza si Google falla."""
        service = GoogleService.get_service(user_id)
        if not service:
            raise RuntimeError('El usuario no tiene Google Calendar conectado.')
        service.events().patch(
            calendarId=calendar_id or GoogleService._calendario(user_id),
            eventId=event_id,
            body=GoogleService._cuerpo_reunion(inicio_local, fin_local, tz, titulo, descripcion, recurrencia,
                                               invitados),
            sendUpdates='all',
        ).execute()

    @staticmethod
    def credenciales_meet(user_id):
        """Credenciales de su Google con el permiso de Meet (meet_config.activar_artefactos), en un token
        aparte del que usa el calendario. None si no conectó Google o lo conectó sin ese permiso (Google
        responde invalid_scope): hay que reconectar."""
        token = GoogleService.token_vigente(user_id)
        if not token:
            return None
        creds = google.oauth2.credentials.Credentials.from_authorized_user_info(
            json.loads(token.token_json), SCOPES_CONEXION)
        try:
            creds.refresh(Request())
        except RefreshError as e:
            if 'invalid_scope' in str(e):
                return None
            raise
        return creds

    @staticmethod
    def delete_event(user_id, event_id, calendar_id=None, avisar=False):
        """Borra el evento. `calendar_id`: donde se creó (por defecto el de destino actual). `avisar`: Google
        les manda la cancelación a los invitados."""
        service = GoogleService.get_service(user_id)
        if not service or not event_id:
            return False
        try:
            service.events().delete(calendarId=calendar_id or GoogleService._calendario(user_id), eventId=event_id,
                                    sendUpdates='all' if avisar else 'none').execute()
            return True
        except Exception as e:  # noqa: BLE001  (un evento ya borrado a mano no puede frenar nada)
            current_app.logger.warning(f'[GOOGLE] No se pudo borrar el evento {event_id} del usuario #{user_id}: {e}')
            return False
