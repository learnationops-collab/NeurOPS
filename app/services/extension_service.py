"""Lo que la extensión «Work» lee y escribe del taller (súper plan Fase 5, ADR-W561).

  · `estado`: el taller de la semana como lo necesita la extensión: grupos, mensajes del grupo con su momento, lo que
    falta hoy y el Meet.
  · `grupo_visto`: Dari abrió un grupo en WhatsApp Web. Si es del taller (por la fecha en el nombre o porque ya está
    vinculado), guarda miembros y teléfonos; la suma de los grupos de leads es «en el grupo» (`whatsapp_leads`).
  · `vincular`: Dari dice de qué es un grupo (nuevos, antiguos, un conjunto de anuncios o ninguno) y, si la extensión
    sacó el link, lo guarda donde lo leen las landings.
  · `enviado`: un mensaje del grupo que salió desde la extensión.
  · `meet`: la curva del contador del vivo: pico (show up) y los conteos al empezar y al terminar el pitch.

Nada commitea salvo `enviado` (que usa `workshop_mensajes_service.marcar`).
"""
import re
from datetime import datetime, timedelta

from app.models import WorkshopEvent, WorkshopMensajeGrupo
from app.services import workshop_dari_service, workshop_grupos_service, workshop_link_service, workshop_mensajes_service
from app.services.workshop_agenda_service import DatoInvalido

ROLES = ('nuevos', 'antiguos', 'conjunto', 'ninguno')
DE_LEADS = ('nuevos', 'conjunto')  # los grupos a los que entra quien viene de las landings
LINK = re.compile(r'^https://chat\.whatsapp\.com/[A-Za-z0-9]{10,}$')
FECHA_EN_NOMBRE = re.compile(r'(\d{1,2})[/.-](\d{1,2})')
# Los grupos se reusan de un sábado al otro («Sab: Clase para Médicos…») y no llevan fecha: van al taller de la semana.
NOMBRE_DE_TALLER = re.compile(r'clase para m|workshop|taller', re.IGNORECASE)
MAX_MIEMBROS = 1100
MAX_MUESTRAS = 2000
MEET_ANTES = timedelta(minutes=30)
MEET_DESPUES = timedelta(hours=4)
VISTO_CADA = timedelta(minutes=10)


def _iso(momento):
    return momento.isoformat() + 'Z' if momento else None


def _momento(m, evento):
    from app.services.workshop_avisos_service import _a_utc

    hh, mm = (int(x) for x in m.hora.split(':'))
    local = datetime.combine(evento.date + timedelta(days=m.dias), datetime.min.time()).replace(hour=hh, minute=mm)
    return _a_utc(local)


def _terminado(evento, ahora):
    return bool(evento.inicio_at and ahora > evento.inicio_at + workshop_dari_service.DURACION)


def _links(evento):
    links = {'nuevos': evento.whatsapp_url or '', 'antiguos': evento.whatsapp_url_antiguos or ''}
    for g in evento.grupos:
        if g.conjunto_id:
            links[f'conjunto:{g.conjunto_id}'] = g.whatsapp_url
    return links


def _mensajes(evento):
    from app.whatsapp import taller

    v = {**taller.valores(evento), 'horas': workshop_mensajes_service.horas_por_pais(evento)}
    salida = []
    for m in workshop_mensajes_service.mensajes_de(evento):
        texto = re.sub(r'\{(fecha|horas|hora|meet)\}', lambda x: v[x.group(1)] or '', m.texto or '')
        salida.append({'id': m.id, 'titulo': m.titulo, 'grupo': m.grupo, 'hora': m.hora,
                       'texto': workshop_link_service.con_codigo(texto, evento.id),
                       'momento': _iso(_momento(m, evento)), 'enviado': bool(m.enviado_at)})
    return salida


def registrar_visto(usuario, version, ahora=None):
    """La extensión habló con Work: se guarda en el usuario (`dock_prefs.extension`) cada 10 minutos como mucho.
    Commitea solo si guarda."""
    from app import db

    ahora = ahora or datetime.utcnow()
    prefs = dict(usuario.dock_prefs or {})
    previo = prefs.get('extension') or {}
    try:
        reciente = ahora - datetime.fromisoformat(previo.get('visto', '')[:-1]) < VISTO_CADA
    except ValueError:
        reciente = False
    if reciente and previo.get('version') == version:
        return
    prefs['extension'] = {'visto': _iso(ahora), 'version': version}
    usuario.dock_prefs = prefs
    db.session.commit()


def visto_de(usuario):
    """{visto, version} de la última vez que la extensión de `usuario` habló con Work, o None."""
    return (usuario.dock_prefs or {}).get('extension') if usuario else None


def grupos_por_revisar(evento, ahora=None):
    """[{rol, motivo, dias?}] de los dos grupos del taller que ya tienen link: `sin_vincular` (la extensión no sabe cuál
    es) y, solo el de nuevos, que es del que salen los teléfonos: `sin_leer` (falta la lista completa) o `vieja` (es el
    día del taller y se leyó hace más de un día)."""
    from app.services.workshop_avisos_service import _dia_local

    ahora = ahora or datetime.utcnow()
    por_rol = {g.get('rol'): g for g in (evento.wa_grupos or {}).values() if g.get('rol')}
    salida = []
    for rol, url in (('nuevos', evento.whatsapp_url), ('antiguos', evento.whatsapp_url_antiguos)):
        if not url:
            continue  # sin link ya se avisa que falta el grupo
        grupo = por_rol.get(rol)
        if not grupo:
            salida.append({'rol': rol, 'motivo': 'sin_vincular'})
        elif rol == 'nuevos' and not grupo.get('completa_at'):
            salida.append({'rol': rol, 'motivo': 'sin_leer'})
        elif rol == 'nuevos' and _dia_local(ahora) == evento.date:
            pasaron = ahora - datetime.fromisoformat(grupo['completa_at'][:-1])
            if pasaron > timedelta(days=1):
                salida.append({'rol': rol, 'motivo': 'vieja', 'dias': pasaron.days})
    return salida


def _pendientes(evento, mensajes, ahora):
    from app.services.workshop_avisos_service import _dia_local

    hoy = _dia_local(ahora)
    # Los grupos por conjunto de anuncios son opcionales (ADR-W595): no cuentan como pendiente.
    n = (not evento.whatsapp_url) + (not evento.whatsapp_url_antiguos) + len(grupos_por_revisar(evento, ahora))
    for m in mensajes:
        momento = datetime.fromisoformat(m['momento'][:-1])
        n += (not m['enviado'] and momento <= ahora and _dia_local(momento) == hoy)
    return n


def _meet_codigo(url):
    hallado = re.search(r'meet\.google\.com/([a-z]{3}-[a-z]{4}-[a-z]{3})', url or '')
    return hallado.group(1) if hallado else None


def estado(ahora=None):
    ahora = ahora or datetime.utcnow()
    evento = workshop_dari_service.actual(ahora)
    if evento is None:
        return {'taller': None}
    conjuntos = workshop_grupos_service.conjuntos_disponibles()
    mensajes = _mensajes(evento)
    return {
        'taller': {
            'id': evento.id, 'fecha': evento.date.isoformat(), 'inicio_at': _iso(evento.inicio_at),
            'terminado': _terminado(evento, ahora), 'meet_codigo': _meet_codigo(evento.meet_url),
            'meet_desde': _iso(evento.inicio_at - MEET_ANTES) if evento.inicio_at else None,
            'meet_hasta': _iso(evento.inicio_at + MEET_DESPUES) if evento.inicio_at else None,
            'conteos': {c: getattr(evento, c) or 0 for c in workshop_dari_service.CONTEOS_VIVO},
        },
        'links': _links(evento),
        # Los grupos por conjunto son opcionales (ADR-W595): la ventanita no los pide como faltantes.
        'grupos_faltan': [],
        'grupos_revisar': grupos_por_revisar(evento, ahora),
        'conjuntos': [{'id': c['id'], 'nombre': c['nombre']} for c in conjuntos if c['activo']],
        'wa_grupos': {k: {**v, 'telefonos': None} for k, v in (evento.wa_grupos or {}).items()},
        'mensajes': mensajes,
        'pendientes': _pendientes(evento, mensajes, ahora),
        'ahora': _iso(ahora),
    }


def _candidatos(ahora):
    actual = workshop_dari_service.actual(ahora)
    if actual is None:
        return []
    siguientes = (WorkshopEvent.query.filter(WorkshopEvent.date > actual.date)
                  .order_by(WorkshopEvent.date).limit(2).all())
    return [actual] + siguientes


def _evento_de(nombre, ahora):
    """El taller de un grupo: el que ya lo tiene vinculado o el de la fecha que lleva el nombre."""
    candidatos = _candidatos(ahora)
    for ev in candidatos:
        if nombre in (ev.wa_grupos or {}):
            return ev
    for dia, mes in FECHA_EN_NOMBRE.findall(nombre or ''):
        for ev in candidatos:
            if (ev.date.day, ev.date.month) == (int(dia), int(mes)):
                return ev
    if candidatos and NOMBRE_DE_TALLER.search(nombre or ''):
        return candidatos[0]
    return None


def _sugerencia(nombre, evento):
    bajo = (nombre or '').lower()
    if 'antig' in bajo:
        return {'rol': 'antiguos'}
    for g in evento.grupos:
        if g.codigo and re.search(rf'\b{re.escape(g.codigo.lower())}\b', bajo) and g.conjunto_id:
            return {'rol': 'conjunto', 'conjunto_id': g.conjunto_id}
    if 'nuev' in bajo:
        return {'rol': 'nuevos'}
    return None


def _digitos(texto):
    return re.sub(r'\D', '', texto or '')[-15:]


def _agendaron(evento, telefonos):
    from app.services import workshop_agendas_service as agendas

    if not telefonos:
        return 0
    filas = agendas.agendas_de_talleres([evento], 'America/Argentina/Buenos_Aires')['filas']
    suyos = {_digitos(f.get('telefono'))[-8:] for f in filas if f.get('telefono')}
    return sum(1 for t in telefonos if t[-8:] in suyos)


def _guardar_grupo(evento, nombre, entrada):
    grupos = dict(evento.wa_grupos or {})
    grupos[nombre] = entrada
    evento.wa_grupos = grupos


def _en_el_grupo(evento, ahora):
    """«En el grupo» = los miembros de los grupos de leads, mientras el taller no terminó."""
    if _terminado(evento, ahora):
        return
    grupos = [g for g in (evento.wa_grupos or {}).values() if g.get('rol') in DE_LEADS and g.get('miembros')]
    if grupos:
        total = sum(g['miembros'] for g in grupos)
        if total != (evento.whatsapp_leads or 0):
            workshop_dari_service.anotar_conteo(evento, 'whatsapp_leads', total, ahora)


def _anotar_miembros(entrada, participantes, total, ahora, yo):
    """Pone en `entrada` cuántos son y sus teléfonos. `total` llega cuando se leyó la lista completa: reemplaza lo que
    había. El renglón de arriba del grupo muestra solo a algunos, así que después de una completa solo suma."""
    otros = [str(p).strip() for p in participantes[:MAX_MIEMBROS] if str(p).strip() and str(p).strip() not in yo]
    telefonos = {d for d in (_digitos(p) for p in otros) if len(d) >= 8}
    if total:
        entrada.update({'miembros': total - 1, 'leidos': len(otros), 'completa_at': _iso(ahora)})
    elif entrada.get('completa_at'):
        telefonos |= set(entrada.get('telefonos') or [])
        entrada['miembros'] = max(entrada.get('miembros') or 0, len(otros))
    else:
        entrada['miembros'] = len(otros)
    entrada.update({'telefonos': sorted(telefonos), 'con_telefono': len(telefonos), 'visto_at': _iso(ahora)})
    return entrada['telefonos']


def grupo_visto(nombre, participantes, ahora=None, yo=('Tú', 'You', 'Vos'), total=None):
    ahora = ahora or datetime.utcnow()
    nombre = (nombre or '').strip()[:120]
    if not nombre:
        raise DatoInvalido('Falta el nombre del grupo')
    evento = _evento_de(nombre, ahora)
    if evento is None:
        return {'del_taller': False}
    entrada = dict((evento.wa_grupos or {}).get(nombre) or {})
    if entrada.get('rol') == 'ninguno':
        return {'del_taller': False}
    if isinstance(participantes, list) and participantes:
        total = total if isinstance(total, int) and 0 < total <= MAX_MIEMBROS else None
        telefonos = _anotar_miembros(entrada, participantes, total, ahora, yo)
        if entrada.get('rol'):
            entrada['agendaron'] = _agendaron(evento, telefonos)
            _guardar_grupo(evento, nombre, entrada)
            _en_el_grupo(evento, ahora)
    return {
        'del_taller': True, 'evento_id': evento.id, 'fecha': evento.date.isoformat(),
        'vinculo': {k: v for k, v in entrada.items() if k != 'telefonos'} if entrada.get('rol') else None,
        'miembros': entrada.get('miembros'),
        'sugerencia': None if entrada.get('rol') else _sugerencia(nombre, evento),
        'link_guardado': bool(entrada.get('rol') and _link_de(evento, entrada)),
    }


def _link_de(evento, entrada):
    rol = entrada.get('rol')
    clave = f"conjunto:{entrada.get('conjunto_id')}" if rol == 'conjunto' else rol
    return _links(evento).get(clave)


def _guardar_link(evento, rol, conjunto_id, url, usuario):
    from app.services import workshop_semana_service as semana

    if rol == 'nuevos':
        workshop_dari_service.guardar_datos(evento, {'whatsapp_url': url})
    elif rol == 'antiguos':
        workshop_dari_service.guardar_datos(evento, {'whatsapp_url_antiguos': url})
    elif rol == 'conjunto':
        existente = next((g for g in evento.grupos if g.conjunto_id == conjunto_id), None)
        if existente:
            existente.whatsapp_url = url
        else:
            semana.sumar_grupo(evento, conjunto_id, url, usuario)


def vincular(nombre, rol, conjunto_id=None, url=None, usuario=None, ahora=None):
    ahora = ahora or datetime.utcnow()
    nombre = (nombre or '').strip()[:120]
    if not nombre or rol not in ROLES:
        raise DatoInvalido('Falta el grupo o de qué es')
    conjunto_id = str(conjunto_id or '') or None
    if rol == 'conjunto' and not conjunto_id:
        raise DatoInvalido('Falta el conjunto de anuncios')
    url = (url or '').strip() or None
    if url and not LINK.match(url):
        raise DatoInvalido('El link del grupo no es válido')
    evento = _evento_de(nombre, ahora) or workshop_dari_service.actual(ahora)
    if evento is None:
        raise DatoInvalido('No hay taller')
    entrada = dict((evento.wa_grupos or {}).get(nombre) or {})
    entrada.update({'rol': rol, 'conjunto_id': conjunto_id if rol == 'conjunto' else None})
    if url and rol != 'ninguno':
        _guardar_link(evento, rol, conjunto_id, url, usuario)
    _guardar_grupo(evento, nombre, entrada)
    if rol in DE_LEADS:
        _en_el_grupo(evento, ahora)
    return evento


def enviado(mensaje_id, nombre, usuario_id):
    mensaje = WorkshopMensajeGrupo.query.get(mensaje_id)
    if mensaje is None or mensaje.event_id is None:
        raise DatoInvalido('Ese mensaje no existe')
    evento = WorkshopEvent.query.get(mensaje.event_id)
    entrada = dict((evento.wa_grupos or {}).get(nombre) or {})
    if entrada.get('rol'):
        entrada['enviados'] = sorted(set(entrada.get('enviados') or []) | {mensaje.id})
        _guardar_grupo(evento, nombre, entrada)
    # `marcar` commitea también el grupo.
    workshop_mensajes_service.marcar(mensaje, True, usuario_id)
    return mensaje


def _conteo(dato):
    if not isinstance(dato, dict):
        return None
    try:
        n = int(dato.get('n'))
    except (TypeError, ValueError):
        return None
    return {'n': n, 'hora': str(dato.get('hora') or '')[:30]} if 0 <= n <= workshop_dari_service.MAX_CONTEO else None


def _ultima(guardada, nueva):
    """La marca del pitch que vale. La de «En vivo» (`de`: 'tablero') queda, salvo que en la extensión se marque después."""
    if guardada and guardada.get('de') == 'tablero' and (not nueva or nueva['hora'] <= guardada['hora']):
        return guardada
    return nueva


def meet(evento, datos, ahora=None):
    """Guarda la curva del contador y deja show up y los conteos del pitch. No commitea."""
    if (evento.vivo_curva or {}).get('fuente') == 'meet':
        return  # ya manda la asistencia exacta de Meet (ADR-W614)
    ahora = ahora or datetime.utcnow()
    muestras = [m for m in (datos.get('muestras') or [])[-MAX_MUESTRAS:]
                if isinstance(m, list) and len(m) == 2 and isinstance(m[1], int)]
    antes = evento.vivo_curva or {}
    inicio, fin = (_ultima(antes.get(k), _conteo(datos.get(k))) for k in ('pitch_inicio', 'pitch_fin'))
    if inicio and fin and fin['hora'] < inicio['hora']:
        fin = None  # se volvió a marcar el inicio: ese fin era del anterior
    pico = max((m[1] for m in muestras), default=0)
    evento.vivo_curva = {'muestras': muestras, 'pico': pico, 'pitch_inicio': inicio, 'pitch_fin': fin,
                         'actualizado': _iso(ahora)}
    if pico:
        workshop_dari_service.anotar_conteo(evento, 'show_up', pico, ahora)
    if inicio:
        workshop_dari_service.anotar_conteo(evento, 'pitch_leads', inicio['n'], ahora)
    if fin:
        workshop_dari_service.anotar_conteo(evento, 'pitch_final_leads', fin['n'], ahora)
