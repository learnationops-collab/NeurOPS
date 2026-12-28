"""El flujo de recordatorios del broadcast de un taller (ADR-W259).

  · Cada taller tiene un plan (`WaPlanTaller`) con su etiqueta de audiencia y sus pasos (`WaPasoTaller`). Uno sin
    plan arranca con la copia del estándar (`event_id` vacío); «Guardar como estándar» lo reemplaza.
  · «Programar» pasa los borradores a programado. El reloj del motor (`lanzar_vencidos`) lanza cada paso cuando
    llega su momento: arma la lista de ese momento (audiencia menos descartes, bajas, exclusiones y el filtro del
    paso) y deja una fila pendiente de `WaEnvio` por número en un lote propio; `envios.enviar_tanda` las manda.
  · Un recordatorio que no sale a tiempo ya no sirve: cada fila vence (antes del taller, a las 6 h o al inicio; después,
    a las 24 h). Lo que no entró en el tope del día vence sin salir.
  · Las ramas son las respuestas por botón de la plantilla (`respuestas.py`): siguen igual, sin tocarlas acá.
"""
import logging
import re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app import db
from app.models.whatsapp import WaEnvio
from app.models.whatsapp_taller import WaPasoTaller, WaPlanTaller
from app.whatsapp import audiencia

ZONA = ZoneInfo('America/Argentina/Buenos_Aires')
UTC = ZoneInfo('UTC')
VARIABLES = ('nombre', 'hora', 'fecha', 'meet', 'grupo')
MAX_PASOS = 40  # el Embudo (ADR-W615) suma automáticos a mano; 15 ya no alcanzaba
LARGO_MENSAJE = 1024
VENTANA = timedelta(hours=24)
DIAS = ('lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo')


logger = logging.getLogger(__name__)


class PasoInvalido(ValueError):
    pass


def _iso(momento):
    return momento.isoformat() + 'Z' if momento else None


def _local(utc_naive):
    return utc_naive.replace(tzinfo=UTC).astimezone(ZONA)


def _a_utc(local):
    return local.astimezone(UTC).replace(tzinfo=None)


def etiqueta_de(evento):
    return f'WS {evento.date.strftime("%d/%m")}'


# --- Plan ----------------------------------------------------------------------------------------

def estandar(crear=False):
    plan = WaPlanTaller.query.filter(WaPlanTaller.event_id.is_(None), WaPlanTaller.principal.is_(True)).first()
    if plan is None and crear:
        plan = WaPlanTaller(event_id=None, principal=True, descartes=dict(audiencia.POR_DEFECTO))
        db.session.add(plan)
        db.session.flush()
    return plan


SE_COPIA = ('orden', 'nombre', 'tipo', 'mensaje', 'modo', 'minutos', 'dias', 'hora', 'plantilla', 'idioma', 'parametros',
            'a_quien', 'valor', 'excluir', 'uid', 'de', 'fijo', 'mapa', 'clase', 'apagado')


def _copiar_pasos(origen, destino):
    """Deja a `destino` con los pasos de `origen`, su mapa y lo que contestan sus botones (reglas `paso:<id>`, ADR-W688).
    `destino` ya está en la sesión."""
    from app.whatsapp.flujo_reglas import borrar, copiar
    borrar(destino.pasos)
    destino.pasos = []
    db.session.flush()
    pares = [(p, WaPasoTaller(**{c: getattr(p, c) for c in SE_COPIA})) for p in origen.pasos]
    destino.pasos.extend(nuevo for _, nuevo in pares)
    db.session.flush()
    for viejo, nuevo in pares:
        copiar(viejo, nuevo)


def plan_de(evento, crear=True):
    """Los recordatorios de la clase: su flujo principal. Los otros flujos, en `planes.py` (ADR-W688)."""
    plan = WaPlanTaller.query.filter_by(event_id=evento.id, principal=True).first()
    if plan is None and crear:
        base = estandar()
        plan = WaPlanTaller(event_id=evento.id, principal=True, etiqueta=etiqueta_de(evento),
                            repite=bool(base and base.repite), por_dia=base.por_dia if base else None,
                            descartes=dict(base.descartes) if base and base.descartes else dict(audiencia.POR_DEFECTO))
        db.session.add(plan)
        if base:
            _copiar_pasos(base, plan)
        db.session.commit()
    return plan


def guardar_como_estandar(plan):
    base = estandar(crear=True)
    _copiar_pasos(plan, base)
    base.descartes, base.por_dia, base.repite = dict(plan.descartes or {}), plan.por_dia, plan.repite
    db.session.commit()
    return len(base.pasos)


# --- Cuándo ----------------------------------------------------------------------------------------

def momento(paso, evento, ahora=None):
    """El instante (UTC naive) en que sale el paso, o None si todavía no se puede saber."""
    if paso.modo == 'ahora':
        return paso.lanzado_en or ahora
    if paso.modo == 'relativo':
        return evento.inicio_at + timedelta(minutes=paso.minutos or 0) if evento.inicio_at else None
    if paso.modo == 'hora' and paso.hora:
        h, m = (int(x) for x in paso.hora.split(':'))
        dia = evento.date + timedelta(days=paso.dias or 0)
        return _a_utc(datetime(dia.year, dia.month, dia.day, h, m, tzinfo=ZONA))
    return None


def vence(cuando, evento):
    """Hasta cuándo puede salir una fila del paso que sale en `cuando`."""
    if evento.inicio_at and cuando < evento.inicio_at:
        return min(cuando + timedelta(hours=6), evento.inicio_at)
    return cuando + timedelta(hours=24)


# --- Variables ----------------------------------------------------------------------------------------

def valores(evento):
    """Lo que vale cada variable del taller (salvo el nombre, que es de cada persona)."""
    inicio = _local(evento.inicio_at) if evento.inicio_at else None
    return {
        'hora': f'{inicio.strftime("%H:%M")} (hora de Argentina)' if inicio else '',
        'fecha': f'{DIAS[evento.date.weekday()]} {evento.date.strftime("%d/%m")}',
        'meet': getattr(evento, 'meet_url', None) or '',
        # El broadcast va a leads de talleres anteriores: los lleva al grupo de antiguos si lo hay (ADR-W460).
        'grupo': getattr(evento, 'whatsapp_url_antiguos', None) or getattr(evento, 'whatsapp_url', None) or '',
    }


def parametros_de(paso, evento):
    """Lo que va en {{1}}, {{2}}…: «{nombre}» queda para completarse al mandar."""
    v = valores(evento)
    salida = []
    for p in paso.parametros or []:
        if p == 'nombre':
            salida.append('{nombre}')
        elif isinstance(p, dict):
            salida.append(str(p.get('fijo') or '-'))
        else:
            salida.append(v.get(p) or '-')
    return salida


# --- Edición ----------------------------------------------------------------------------------------

def ya_salio(paso):
    """Salió (o venció), o va por la mitad de sus tandas: su contenido ya no cambia."""
    return bool(paso.lote) or paso.estado in (WaPasoTaller.LANZADO, WaPasoTaller.VENCIDO)


def _validar_mensaje(m):
    """{texto, titulo?, url?} de un paso de mensaje común. El texto puede quedar vacío en borrador."""
    m = m if isinstance(m, dict) else {}
    texto = str(m.get('texto') or '').strip()
    if len(texto) > LARGO_MENSAJE:
        raise PasoInvalido(f'El mensaje pasa los {LARGO_MENSAJE} caracteres')
    titulo, url = str(m.get('titulo') or '').strip(), str(m.get('url') or '').strip()
    if url and not re.match(r'^https?://\S+$', url):
        raise PasoInvalido('El link del mensaje tiene que empezar con https://')
    if url and not titulo:
        raise PasoInvalido('El botón del link necesita un texto')
    if len(titulo) > 20:
        raise PasoInvalido(f'«{titulo}» pasa los 20 caracteres de WhatsApp')
    salida = {'texto': texto}
    if url:
        salida.update(titulo=titulo, url=url)
    # ADR-W272: botones de respuesta, como los de una plantilla; lo que pasa al tocarlos son reglas `paso:<id>`.
    botones = []
    for b in m.get('botones') or []:
        t = str((b or {}).get('titulo') if isinstance(b, dict) else b or '').strip()
        if not t:
            raise PasoInvalido('Hay un botón sin texto')
        if len(t) > 20:
            raise PasoInvalido(f'«{t}» pasa los 20 caracteres de WhatsApp')
        if t.lower() in {x['titulo'].lower() for x in botones}:
            raise PasoInvalido('Hay dos botones iguales')
        botones.append({'titulo': t, **({'id': b['id']} if isinstance(b, dict) and b.get('id') else {})})
    if len(botones) > 3:
        raise PasoInvalido('Van hasta 3 botones de respuesta (más el del link)')
    if botones:
        salida['botones'] = botones
    if m.get('imagen'):
        salida['imagen'] = m['imagen']
    return salida


def clave_de(paso):
    """Con qué nombre se guardan las respuestas de los botones de un paso de mensaje (ADR-W272)."""
    return f'paso:{paso.id}'


def _sincronizar_link(paso):
    """El link de un paso de mensaje vive también como regla (`paso:<id>`, `__link__`), así puede tener «al abrir el
    link» con el mismo editor y la misma ruta que el de una respuesta. Sin link, la regla se borra."""
    from app.models.whatsapp import WaRespuestaBoton
    from app.whatsapp.respuestas import LINK_BOTON
    regla = WaRespuestaBoton.query.filter_by(plantilla=clave_de(paso), boton=LINK_BOTON).first()
    m = (paso.mensaje or {}) if paso.tipo == 'mensaje' else {}
    if not m.get('url'):
        if regla:
            db.session.delete(regla)
        return
    despues = ((regla.botones or [{}])[0] or {}).get('despues') if regla else None
    boton = {'titulo': m.get('titulo') or 'Abrir', 'url': m['url'], **({'despues': despues} if despues else {})}
    if regla is None:
        regla = WaRespuestaBoton(plantilla=clave_de(paso), boton=LINK_BOTON)
        db.session.add(regla)
    regla.texto, regla.botones = m.get('texto') or None, [boton]


def con_variables(texto, evento):
    """Pone {hora}, {fecha}, {meet} y {grupo} del taller; {nombre} (o {{1}}) queda para cada persona."""
    for clave, valor in valores(evento).items():
        texto = texto.replace('{' + clave + '}', valor or '')
    return texto


def _cuerpos_de_plantillas():
    """{nombre: texto} de las plantillas de Meta. Sin Meta, vacío: no se completa nada (se valida al mandar)."""
    from app.automatizaciones.transporte import ErrorDeEnvio
    from app.whatsapp.cliente import ClienteWhatsapp
    try:
        return {p['name']: next((c.get('text') or '' for c in p.get('components') or [] if c.get('type') == 'BODY'), '')
                for p in ClienteWhatsapp().plantillas()}
    except ErrorDeEnvio as error:
        logger.error(f'[WHATSAPP] Plantillas al programar: {error}')
        return {}


def _completar_parametros(paso, cuerpo, nombre):
    """Una plantilla con {{1}}, {{2}}… necesita un valor por variable. {{1}} sin elegir es el nombre (lo que
    muestra el editor); otra que falte frena el programar (ADR-W266: si no, Meta rechaza cada envío)."""
    if not cuerpo:  # Meta no respondió o la plantilla no está: no se toca nada
        return
    n = max([int(x) for x in re.findall(r'\{\{(\d+)\}\}', cuerpo)] or [0])
    parametros = list(paso.parametros or [])
    if n >= 1 and not parametros:
        parametros = ['nombre']
    if len(parametros) < n:
        raise PasoInvalido(f'Al paso «{nombre}» le falta qué va en {{{{{len(parametros) + 1}}}}} de la plantilla')
    paso.parametros = parametros[:n] if n else []


def programar(plan, evento):
    """Pasa los borradores a programado. Lanza ValueError si a alguno le falta algo."""
    borradores = [p for p in plan.pasos if p.estado == WaPasoTaller.BORRADOR and not p.apagado]
    if not borradores:
        raise PasoInvalido('No hay pasos para programar')
    if not plan.etiqueta:
        raise PasoInvalido('La audiencia necesita una etiqueta')
    cuerpos = {}
    for p in borradores:
        _listo_para_salir(p, evento, cuerpos)
    for p in borradores:
        p.estado = WaPasoTaller.PROGRAMADO
    plan.pausado = False
    db.session.commit()
    return len(borradores)


def _listo_para_salir(p, evento, cuerpos):
    """Lanza PasoInvalido si al paso le falta algo para programarse. `cuerpos` se llena la primera vez que hace falta."""
    nombre = p.nombre or p.orden + 1
    if p.tipo == 'mensaje':
        if not (p.mensaje or {}).get('texto'):
            raise PasoInvalido(f'Al paso «{nombre}» le falta el mensaje')
    elif not p.plantilla:
        raise PasoInvalido(f'Al paso «{nombre}» le falta la plantilla')
    else:
        if not cuerpos:
            cuerpos.update(_cuerpos_de_plantillas())
        _completar_parametros(p, cuerpos.get(p.plantilla, ''), nombre)
    if p.modo == 'relativo' and not evento.inicio_at:
        raise PasoInvalido('El taller no tiene hora: cargala en Próximos talleres')


def activar_paso(plan, evento, paso_id, activo):
    """Activa (programa) o desactiva un paso solo (ADR-W270). Uno que ya salió no cambia."""
    paso = next((p for p in plan.pasos if p.id == paso_id), None)
    if paso is None:
        raise PasoInvalido('Ese paso no es de este taller')
    if paso.estado in (WaPasoTaller.LANZADO, WaPasoTaller.VENCIDO):
        raise PasoInvalido('Ese paso ya salió: no se puede activar ni desactivar')
    if activo:
        _listo_para_salir(paso, evento, {})
        paso.estado = WaPasoTaller.PROGRAMADO
    else:
        paso.estado = WaPasoTaller.BORRADOR
    paso.apagado = not activo
    db.session.commit()
    return paso.estado


def pausar(plan):
    n = 0
    for p in plan.pasos:
        if p.estado == WaPasoTaller.PROGRAMADO:
            p.estado, n = WaPasoTaller.BORRADOR, n + 1
    plan.pausado = plan.pausado or n > 0
    db.session.commit()
    return n


# --- Lectura ----------------------------------------------------------------------------------------

def _conteos(lotes):
    if not lotes:
        return {}
    salida = {}
    for lote, estado, n in (db.session.query(WaEnvio.lote, WaEnvio.estado, db.func.count(WaEnvio.id))
                            .filter(WaEnvio.lote.in_(lotes)).group_by(WaEnvio.lote, WaEnvio.estado)):
        salida.setdefault(lote, {})[estado] = n
    return salida


from app.whatsapp.taller_salida import (  # noqa: E402,F401  (a quién le llega y cómo sale, aparte)
    _desde, destinatarios, en_ventana, lanzar, lanzar_vencidos)
from app.whatsapp.taller_lectura import resumenes  # noqa: E402,F401  (lo que solo lee, aparte)
