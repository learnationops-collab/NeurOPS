"""El reporte diario del setter contado desde el Inbox (entrega 2 de ADR-W184).

El setter ya no cuenta a mano lo que el Inbox sabe: este módulo devuelve, para un setter y un día (en
su zona), los números del reporte v2 (`setter_reporte_v2`) con la misma forma, y el formulario los
precarga. El setter revisa, corrige si hace falta y escribe la reflexión.

De quién es una conversación: del setter asignado (`bandeja.asignaciones`: el reparto de la campaña
o la asignación a mano). Lo que manda desde el Inbox lleva autor (`autor_id`); lo que sale de Kommo o
de la app de Instagram no. En aperturas y follow-ups cuentan los suyos y los sin autor; lo que mandó
otra persona del equipo desde el Inbox, no.

Cómo se cuenta cada número (por canal, `fases.canal`):

- Nuevos mensajes: conversaciones cuyo primer mensaje del lead cayó ese día.
- In-abribles: de esas, las marcadas en esa fase.
- Cualificados y no leads: con la regla de Marketing (ADR-W465, `entradas_setting_service.calificacion_de_contactos`):
  el flujo las calificó o descalificó, y después el closer, el formulario o el «No lead» del Inbox pueden bajarlas.
  «Entrantes cualificados» (`leads`) son las que tienen calificación, sí o no; como en el formulario, incluyen a los
  no leads. Lo que sobra («no contestaron») son las que todavía no tienen calificación.
- Embudo (dolor, oferta): conversaciones que llegaron ese día por primera vez a esa etapa
  (`ig_fases`, lo que marca el setter o «Adelantar»). Link: a las que se les mandó el link de agenda por primera
  vez ese día (`primer_link`: el mensaje con el link; sin él, el paso a Link), 17/12/2026. Una etapa agregada a Conversión (ADR-W307) es una
  columna más, con su id (`fases.columnas_reporte`).
- Follow-ups: mensajes del equipo que salen tras SEGUIMIENTO_H horas sin respuesta a su mensaje
  anterior, en la etapa en que estaba la conversación; respondidos, los que el lead contestó.
- Conversaciones que empezamos nosotros (el primer mensaje es del equipo, a mano) no son entrantes: en
  Instagram son bienvenidas (nuevos seguidores a los que el setter les escribe; también las marcadas en
  el canal Bienvenida); en WhatsApp, reactivaciones, que el reporte no cuenta. Bienvenidas: hechas (el
  primer mensaje del setter cae ese día), respondidas (el lead contestó), aperturas (el setter volvió a
  escribir después de esa respuesta) y respondieron (el lead contestó a eso).
- Aperturas en entrantes: conversaciones a las que el equipo les escribió a mano por primera vez ese
  día (no el bot); respondieron, las que el lead contestó después. Comparado con lo cargado a mano
  del 18 al 23/11: las aperturas en el mismo orden (Elias 22 contra 25, Paula 14 contra 13); las
  respuestas, por debajo (el setter contaba a todos los que contestaron ese día).

El embudo y los follow-ups dependen de las fases: si ninguna conversación del setter tiene una fase
marcada hasta ese día, no se cuentan (vienen en None) y los carga él, para no repartir todo en
«Entrantes».

Lo que no se cuenta solo (`A_CONFIRMAR`): las aperturas en dolor, hasta que se acuerde qué son
(26/11/2026). Las sigue cargando el setter.

Cada número trae en `detalle` la lista de conversaciones que suma ({id, quien, fase, en}), para
verla desde el formulario.
"""
from collections import defaultdict
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from app import db
from app.automatizaciones import bandeja, fases, primer_link, seguimientos_hechos
from app.automatizaciones.modelos import IgContacto, IgFase, IgMensaje
from app.whatsapp.cliente import es_whatsapp
from app.services import entradas_setting_service

SEGUIMIENTO_H = seguimientos_hechos.SEGUIMIENTO_H
# Sin definición acordada: las aperturas en dolor.
BIENVENIDAS = ('hechas', 'respondidas', 'aperturas', 'aperturas_resp')
A_CONFIRMAR = ('ap_dolor', 'ap_dolor_resp')
_ETAPA_EMBUDO = {'dolor': 'dolor', 'consecuencia': 'dolor', 'compromiso': 'dolor', 'propuesta': 'oferta', 'link': 'link'}


def _etapa_embudo(fase, extras):
    return _ETAPA_EMBUDO.get(fase) or (fase if fase in extras else None)


def _dia_utc(fecha, tz):
    """[inicio, fin) del día `fecha` en la zona del setter, en UTC naive (como guarda el Inbox)."""
    try:
        zona = ZoneInfo(tz or 'UTC')
    except Exception:  # zona mal cargada en el usuario: el día en UTC
        zona = ZoneInfo('UTC')
    ini = datetime.combine(fecha, time.min, zona).astimezone(ZoneInfo('UTC')).replace(tzinfo=None)
    return ini, ini + timedelta(days=1)


def _suyas(setter_id, desde):
    """{contacto_id: canal} de las conversaciones del setter con movimiento desde `desde`."""
    ids = [i for (i,) in db.session.query(IgMensaje.contacto_id).filter(IgMensaje.enviado_en >= desde).distinct()]
    asignados = bandeja.asignaciones(ids)
    contactos = {c.id: c for c in IgContacto.query.filter(IgContacto.id.in_(ids))} if ids else {}
    return {cid: fases.canal(contactos[cid], a) for cid, a in asignados.items()
            if a['id'] == setter_id and cid in contactos}, contactos


def _bienvenida(mios, msgs, ini, fin, bnv, detalle, quien):
    """Suma la bienvenida si el primer mensaje del setter cayó ese día, con lo que siguió después."""
    hecha = mios[0] if mios else None
    if not hecha or not (ini <= hecha < fin):
        return
    pasos = [('hechas', hecha)]
    resp = next((en for en, lead in msgs if lead and en > hecha), None)
    if resp:
        pasos.append(('respondidas', resp))
        apertura = next((en for en in mios if en > resp), None)
        if apertura:
            pasos.append(('aperturas', apertura))
            if any(lead and en > apertura for en, lead in msgs):
                pasos.append(('aperturas_resp', apertura))
    for paso, _ in pasos:
        bnv[paso] += 1
        detalle[f'bienvenidas.{paso}'].append(quien(hecha))


def contar(setter_id, fecha, tz):
    r = contar_rango(setter_id, *_dia_utc(fecha, tz))
    r.pop('usuarios', None)
    return r


def contar_rango(setter_id, ini, fin):
    """Lo mismo que `contar` para cualquier tramo [ini, fin) en UTC naive: el de un día o el de un período entero
    (Mis datos, ADR-W601). Cada ítem del detalle lleva su canal; `usuarios` es {usuario de Instagram: canal} de las
    conversaciones del setter, para ubicar sus agendas en un canal."""
    # Una conversación de hoy pudo arrancar días antes: los mensajes se leen desde una semana atrás.
    suyas, contactos = _suyas(setter_id, ini - timedelta(days=7))
    canales = ('anuncios', 'inbound')
    salida = {c: dict.fromkeys(('entrantes', 'leads', 'no_lead', 'inabribles', 'ap_entrantes', 'ap_entrantes_resp'), 0)
              for c in canales}
    columnas = [c['k'] for c in fases.columnas_reporte()]
    extras = {c['k'] for c in fases.extras_reporte()}
    embudo = dict.fromkeys(columnas, 0)
    fu = dict.fromkeys(('entrantes', *columnas), 0)
    fur = dict.fromkeys(fu, 0)
    bnv = dict.fromkeys(BIENVENIDAS, 0)
    detalle = defaultdict(list)
    if not suyas:
        return {'anuncios': salida['anuncios'], 'inbound': salida['inbound'], 'bienvenidas': bnv, 'embudo': None,
                'followups': None, 'followups_respondidos': None, 'detalle': {}, 'a_confirmar': list(A_CONFIRMAR),
                'usuarios': {}}

    ids = list(suyas)
    mensajes = defaultdict(list)
    propios = defaultdict(list)  # del equipo, sin contar lo que mandó otro desde el Inbox
    marcas = defaultdict(dict)
    bot = defaultdict(list)
    for m in IgMensaje.query.filter(IgMensaje.contacto_id.in_(ids)).order_by(IgMensaje.enviado_en):
        if m.origen == IgMensaje.MOTOR:
            bot[m.contacto_id].append(m.enviado_en)
        else:
            mensajes[m.contacto_id].append((m.enviado_en, m.direccion == 'entrante'))
            if m.seguimiento is not None:  # marcado o desmarcado a mano (ADR-W255)
                marcas[m.contacto_id][m.enviado_en] = m.seguimiento
            if m.direccion != 'entrante' and m.autor_id in (None, setter_id):
                propios[m.contacto_id].append(m.enviado_en)
    cambios = defaultdict(list)
    for f in IgFase.query.filter(IgFase.contacto_id.in_(ids)).order_by(IgFase.en):
        cambios[f.contacto_id].append((f.en, f.fase))
    links = primer_link.momentos(ids)
    # Cualificado o no, con la regla de Marketing (ADR-W465): los que entraron hoy.
    de_hoy = [cid for cid in ids if any(lead and ini <= en < fin for en, lead in mensajes.get(cid, []))]
    calificacion = entradas_setting_service.calificacion_de_contactos({contactos[c].igsid for c in de_hoy})

    for cid, canal in suyas.items():
        c = salida.get(canal)
        msgs = mensajes.get(cid, [])
        ct = contactos[cid]
        quien = lambda en: {'id': cid, 'quien': ct.username or ct.nombre or str(cid),  # noqa: E731
                            'fase': ct.fase, 'canal': canal, 'en': en.isoformat() + 'Z' if en else None}
        primero_lead = next((en for en, lead in msgs if lead), None)
        primero_equipo = next((en for en, lead in msgs if not lead), None)
        primera_salida = min(filter(None, (primero_equipo, (bot.get(cid) or [None])[0])), default=None)
        mios = set(propios.get(cid, []))
        empezamos = bool(primero_equipo) and primera_salida == primero_equipo and not (
            primero_lead and primero_lead < primero_equipo)
        if empezamos or canal == 'bienvenida':
            c = None  # no es un entrante
            if not es_whatsapp(ct.igsid):
                _bienvenida(sorted(mios), msgs, ini, fin, bnv, detalle, quien)

        if c is not None and primero_lead and ini <= primero_lead < fin:
            c['entrantes'] += 1
            fase = contactos[cid].fase
            if fase == 'inabrible':
                c['inabribles'] += 1
                detalle[f'{canal}.inabribles'].append(quien(primero_lead))
            elif calificacion.get(ct.igsid) in ('true', 'false'):
                c['leads'] += 1
                detalle[f'{canal}.leads'].append(quien(primero_lead))
                if calificacion[ct.igsid] == 'false':
                    c['no_lead'] += 1
                    detalle[f'{canal}.no_lead'].append(quien(primero_lead))
            detalle[f'{canal}.entrantes'].append(quien(primero_lead))

        vistas = set()
        for en, fase in cambios.get(cid, []):
            etapa = _etapa_embudo(fase, extras)
            if etapa == 'link':
                continue  # el link cuenta cuando sale (abajo)
            if etapa and etapa not in vistas:
                vistas.add(etapa)
                if ini <= en < fin:
                    embudo[etapa] += 1
                    detalle[f'embudo.{etapa}'].append(quien(en))
        en_link = links.get(cid)
        if 'link' in embudo and en_link and ini <= en_link < fin:
            embudo['link'] += 1
            detalle['embudo.link'].append(quien(en_link))

        apertura = min(mios, default=None)
        if c is not None and apertura and ini <= apertura < fin:
            c['ap_entrantes'] += 1
            detalle[f'{canal}.ap_entrantes'].append(quien(apertura))
            if any(lead and en > apertura for en, lead in msgs):
                c['ap_entrantes_resp'] += 1
                detalle[f'{canal}.ap_entrantes_resp'].append(quien(apertura))

        # Follow-up: la regla de `seguimientos_hechos`, con los mensajes que cuentan para este setter.
        for en, fase, respondido in seguimientos_hechos.de_conversacion(msgs, cambios.get(cid, []), mios.__contains__,
                                                                            marcas.get(cid)):
            if not ini <= en < fin:
                continue
            etapa = fases.del_reporte(fase or seguimientos_hechos.SIN_MARCA)
            if etapa in fu:
                fu[etapa] += 1
                detalle[f'followups.{etapa}'].append(quien(en))
                if respondido:
                    fur[etapa] += 1
                    detalle[f'followups_respondidos.{etapa}'].append(quien(en))

    con_fases = any(en < fin for lista in cambios.values() for en, _ in lista)
    if not con_fases:
        detalle = {k: v for k, v in detalle.items() if k.split('.')[0] in (*canales, 'bienvenidas')}
    return {'anuncios': salida['anuncios'], 'inbound': salida['inbound'], 'bienvenidas': bnv,
            'embudo': embudo if con_fases else None,
            'followups': fu if con_fases else None,
            'followups_respondidos': fur if con_fases else None,
            'detalle': dict(detalle), 'a_confirmar': list(A_CONFIRMAR),
            'usuarios': {contactos[cid].username.lower(): canal for cid, canal in suyas.items() if contactos[cid].username}}
