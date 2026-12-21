"""Workshop › Embudo (ADR-W615): la semana de mensajes de un taller en un calendario, como Google Calendar.

Junta en una sola vista lo que hoy vive en dos lugares, sin cambiar cómo se manda:
  · Para Dari: los mensajes del grupo (`WorkshopMensajeGrupo`, ADR-W460). Los pega ella; acá se ven y se editan.
  · Automático: los pasos del broadcast del taller (`WaPasoTaller`, ADR-W259). Los manda el reloj del motor.
    «Solo a quien respondió» es un mensaje de texto libre a los que tocaron el botón de la invitación (`tocaron`);
    «a todos los anotados» es una plantilla de Meta: se crea desde acá y queda en borrador hasta que Meta la aprueba.

Cada mensaje vive en un día (relativo al taller) y una hora de Argentina. Moverlo cambia solo eso: un paso relativo
al vivo sigue relativo (cambian sus minutos), así si el taller cambia de hora lo sigue (ADR-W591).
«Guardar como plantilla» pasa las dos listas a ser el estándar con que arranca cada taller nuevo.
"""
import logging
import re
from datetime import datetime, timedelta

from app import db
from app.models import WorkshopMensajeGrupo
from app.models.whatsapp_taller import WaPasoTaller
from app.services import workshop_mensajes_service as grupo_srv
from app.whatsapp import taller

logger = logging.getLogger(__name__)

DIAS_ANTES = 5                    # la semana arranca el lunes de un taller de sábado
LARGO_TITULO = 60
NOMBRE_PLANTILLA = re.compile(r'^[a-z0-9_]{3,60}$')
VARIABLE = re.compile(r'\{(nombre|fecha|hora|meet|grupo)\}')
EJEMPLOS = {'nombre': 'Laura', 'fecha': 'sábado 26/12', 'hora': '17:00 (hora de Argentina)',
            'meet': 'https://meet.google.com/abc-defg-hij', 'grupo': 'https://chat.whatsapp.com/ejemplo'}
TERMINADOS = (WaPasoTaller.LANZADO, WaPasoTaller.VENCIDO)


class EmbudoInvalido(ValueError):
    pass


# --- Lectura ------------------------------------------------------------------------------------------

def _plantillas_meta():
    """{nombre: {estado, texto}} de las plantillas de Meta; sin Meta, vacío (la vista lo dice)."""
    from app.automatizaciones.transporte import ErrorDeEnvio
    from app.whatsapp.cliente import ClienteWhatsapp
    try:
        return {p['name']: {'estado': p.get('status'),
                            'texto': next((c.get('text') or '' for c in p.get('components') or [] if c.get('type') == 'BODY'), '')}
                for p in ClienteWhatsapp().plantillas()}
    except ErrorDeEnvio as error:
        logger.error(f'[EMBUDO] Plantillas de Meta: {error}')
        return None


def _minuto(hora):
    h, m = (int(x) for x in hora.split(':'))
    return h * 60 + m


def _hhmm(minuto):
    return f'{minuto // 60:02d}:{minuto % 60:02d}'


def _de_grupo(m):
    return {'id': f'g{m.id}', 'fuente': 'dari', 'dia': m.dias, 'minuto': _minuto(m.hora), 'titulo': m.titulo,
            'texto': m.texto or '', 'grupo': m.grupo, 'enviado': m.enviado_at is not None, 'bloqueado': False}


def _de_paso(p, evento, meta):
    cuando = taller.momento(p, evento)
    if cuando is None:
        return None
    local = taller._local(cuando)
    plantilla = (meta or {}).get(p.plantilla) if p.tipo == 'plantilla' else None
    return {
        'id': f'p{p.id}', 'fuente': 'auto', 'dia': (local.date() - evento.date).days,
        'minuto': local.hour * 60 + local.minute, 'titulo': p.nombre or p.plantilla or 'Mensaje',
        'texto': (p.mensaje or {}).get('texto', '') if p.tipo == 'mensaje' else (plantilla or {}).get('texto', ''),
        'tipo': p.tipo, 'plantilla': p.plantilla, 'meta': (plantilla or {}).get('estado') if p.tipo == 'plantilla' else None,
        'a_quien': 'respondio' if p.a_quien == 'tocaron' else p.a_quien, 'estado': p.estado,
        'relativo': p.modo == 'relativo', 'bloqueado': p.estado in TERMINADOS,
        'link': bool((p.mensaje or {}).get('url')),
    }


def semana(evento):
    """El taller con sus mensajes de Dari y sus automáticos, y los días que abarcan (del lunes al sábado o más)."""
    plan = taller.plan_de(evento)
    meta = _plantillas_meta()
    items = [_de_grupo(m) for m in grupo_srv.mensajes_de(evento)]
    items += [x for x in (_de_paso(p, evento, meta) for p in plan.pasos) if x]
    desde = min([-DIAS_ANTES] + [x['dia'] for x in items])
    hasta = max([0] + [x['dia'] for x in items])
    inicio = taller._local(evento.inicio_at) if evento.inicio_at else None
    return {
        'taller': {'id': evento.id, 'fecha': evento.date.isoformat(), 'nombre': evento.name,
                   'inicio': inicio.hour * 60 + inicio.minute if inicio else None},
        'dias': [{'dia': d, 'fecha': (evento.date + timedelta(days=d)).isoformat()} for d in range(desde, hasta + 1)],
        'items': items, 'meta_ok': meta is not None,
        'activo': any(p.estado == WaPasoTaller.PROGRAMADO for p in plan.pasos),
    }


# --- Escritura ----------------------------------------------------------------------------------------

def _cuando(datos):
    try:
        dia, minuto = int(datos.get('dia')), int(datos.get('minuto'))
    except (TypeError, ValueError):
        raise EmbudoInvalido('Falta el día o la hora')
    if not grupo_srv.DIAS_MIN <= dia <= grupo_srv.DIAS_MAX:
        raise EmbudoInvalido(f'Va entre {-grupo_srv.DIAS_MIN} días antes y {grupo_srv.DIAS_MAX} después del taller')
    if not 0 <= minuto < 24 * 60:
        raise EmbudoInvalido('La hora no es válida')
    return dia, minuto


def _ubicar_paso(p, evento, dia, minuto, relativo):
    """Un paso relativo al vivo sigue relativo (cambian sus minutos); el resto va a día y hora fijos."""
    if relativo and evento.inicio_at:
        fecha = evento.date + timedelta(days=dia)
        local = datetime(fecha.year, fecha.month, fecha.day, minuto // 60, minuto % 60, tzinfo=taller.ZONA)
        p.modo, p.dias, p.hora = 'relativo', None, None
        p.minutos = round((taller._a_utc(local) - evento.inicio_at).total_seconds() / 60)
    else:
        p.modo, p.minutos, p.dias, p.hora = 'hora', None, dia, _hhmm(minuto)


def _item(evento, item_id):
    """(mensaje del grupo, None) o (None, paso) del taller; EmbudoInvalido si no es suyo."""
    item_id = str(item_id or '')
    clase, n = item_id[:1], item_id[1:]
    if clase == 'g' and n.isdigit():
        m = db.session.get(WorkshopMensajeGrupo, int(n))
        if m and m.event_id == evento.id:
            return m, None
    if clase == 'p' and n.isdigit():
        p = next((x for x in taller.plan_de(evento).pasos if x.id == int(n)), None)
        if p:
            return None, p
    raise EmbudoInvalido('Ese mensaje no es de este taller')


def _titulo(datos, defecto):
    t = str(datos.get('titulo') or '').strip()[:LARGO_TITULO]
    return t or defecto


def editar(evento, item_id, datos):
    """Mueve (dia, minuto) o cambia título, texto o grupo de un mensaje. Lo que ya salió no cambia. Commitea."""
    m, p = _item(evento, item_id)
    if p is not None and p.estado in TERMINADOS:
        raise EmbudoInvalido('Ese mensaje ya salió: no se puede cambiar')
    if 'dia' in datos or 'minuto' in datos:
        dia, minuto = _cuando(datos)
        if m is not None:
            m.dias, m.hora = dia, _hhmm(minuto)
        else:
            _ubicar_paso(p, evento, dia, minuto, p.modo == 'relativo')
    if 'titulo' in datos:
        if m is not None:
            m.titulo = _titulo(datos, m.titulo)
        else:
            p.nombre = _titulo(datos, p.nombre)
    if 'texto' in datos:
        texto = str(datos.get('texto') or '')
        if m is not None:
            if len(texto) > grupo_srv.LARGO_TEXTO:
                raise EmbudoInvalido('El texto es demasiado largo')
            m.texto = texto
        elif p.tipo == 'mensaje':
            p.mensaje = taller._validar_mensaje({**(p.mensaje or {}), 'texto': texto})
        else:
            raise EmbudoInvalido('El texto de una plantilla de Meta no se edita: creá otra')
    if 'grupo' in datos and m is not None:
        if datos['grupo'] not in WorkshopMensajeGrupo.GRUPOS:
            raise EmbudoInvalido('El grupo no es válido')
        m.grupo = datos['grupo']
    db.session.commit()


def borrar(evento, item_id):
    m, p = _item(evento, item_id)
    if p is not None:
        if p.estado in TERMINADOS:
            raise EmbudoInvalido('Ese mensaje ya salió: queda en el historial')
        from app.models.whatsapp import WaRespuestaBoton
        WaRespuestaBoton.query.filter_by(plantilla=taller.clave_de(p)).delete()
        p.plan.pasos.remove(p)  # delete-orphan lo borra y la lista del plan ya no lo trae

    else:
        db.session.delete(m)
    db.session.commit()


def _valor_de_tocaron(plan):
    """El botón de la invitación que marca a quien respondió («Darme acceso»): el de otro paso del taller o del estándar."""
    for origen in (plan, taller.estandar()):
        for p in (origen.pasos if origen else []):
            if p.a_quien == 'tocaron' and p.valor:
                return p.valor
    raise EmbudoInvalido('No hay ningún paso «a los que tocaron» de donde sacar el botón de la invitación')


def _plantilla_de_meta(datos, texto):
    """Crea la plantilla en Meta con {{1}}, {{2}}… en lugar de {nombre}, {fecha}…; devuelve (nombre, parámetros)."""
    from app.automatizaciones.transporte import ErrorDeEnvio
    from app.whatsapp.cliente import ClienteWhatsapp
    nombre = str(datos.get('plantilla') or '').strip().lower()
    if not NOMBRE_PLANTILLA.match(nombre):
        raise EmbudoInvalido('El nombre de la plantilla va en minúsculas, números y guiones bajos (3 a 60)')
    orden = []
    for v in VARIABLE.findall(texto):
        if v not in orden:
            orden.append(v)
    cuerpo_texto = VARIABLE.sub(lambda x: '{{' + str(orden.index(x.group(1)) + 1) + '}}', texto)
    cuerpo = {'type': 'BODY', 'text': cuerpo_texto}
    if orden:
        cuerpo['example'] = {'body_text': [[EJEMPLOS[v] for v in orden]]}
    categoria = 'UTILITY' if datos.get('categoria') == 'utility' else 'MARKETING'
    try:
        ClienteWhatsapp().crear_plantilla(nombre, 'es', categoria, [cuerpo])
    except ErrorDeEnvio as error:
        raise EmbudoInvalido(f'Meta no la aceptó: {error}')
    return nombre, orden


def crear(evento, datos):
    """Un mensaje nuevo: `tipo` 'dari' (al grupo) o 'auto' con `a_quien` 'respondio' o 'todos' (plantilla). Commitea."""
    dia, minuto = _cuando(datos)
    texto = str(datos.get('texto') or '').strip()
    if not texto:
        raise EmbudoInvalido('Falta el texto')
    if datos.get('tipo') == 'dari':
        actuales = grupo_srv.mensajes_de(evento)
        if len(actuales) >= grupo_srv.MAX_MENSAJES:
            raise EmbudoInvalido(f'Son hasta {grupo_srv.MAX_MENSAJES} mensajes al grupo por taller')
        grupo = datos.get('grupo') if datos.get('grupo') in WorkshopMensajeGrupo.GRUPOS else 'ambos'
        m = WorkshopMensajeGrupo(event_id=evento.id, orden=len(actuales), dias=dia, hora=_hhmm(minuto), grupo=grupo,
                                 titulo=_titulo(datos, 'Mensaje nuevo')[:grupo_srv.LARGO_TITULO], texto=texto)
        db.session.add(m)
        db.session.commit()
        return f'g{m.id}'
    if datos.get('tipo') != 'auto':
        raise EmbudoInvalido('Elegí si es para Dari o automático')
    plan = taller.plan_de(evento)
    p = WaPasoTaller(orden=len(plan.pasos), nombre=_titulo(datos, 'Automático nuevo'), estado=WaPasoTaller.BORRADOR)
    if datos.get('a_quien') == 'todos':
        p.tipo, p.a_quien = 'plantilla', 'todos'
        p.plantilla, p.parametros = _plantilla_de_meta(datos, texto)
    else:
        p.tipo, p.a_quien, p.valor = 'mensaje', 'tocaron', _valor_de_tocaron(plan)
        p.mensaje = taller._validar_mensaje({'texto': texto})
    _ubicar_paso(p, evento, dia, minuto, relativo=dia == 0)
    plan.pasos.append(p)
    db.session.flush()
    # Un texto libre en un taller ya activo sale con los demás; una plantilla espera la aprobación de Meta.
    if p.tipo == 'mensaje' and any(x.estado == WaPasoTaller.PROGRAMADO for x in plan.pasos):
        taller._listo_para_salir(p, evento, {})
        p.estado = WaPasoTaller.PROGRAMADO
    db.session.commit()
    return f'p{p.id}'


def activar(evento, item_id):
    """Programa un automático en borrador. Una plantilla, solo si Meta ya la aprobó."""
    m, p = _item(evento, item_id)
    if p is None:
        raise EmbudoInvalido('Los mensajes de Dari no se activan: le aparecen en su semana')
    if p.tipo == 'plantilla':
        estado = ((_plantillas_meta() or {}).get(p.plantilla) or {}).get('estado')
        if estado != 'APPROVED':
            raise EmbudoInvalido('Meta todavía no aprobó la plantilla')
    try:
        return taller.activar_paso(taller.plan_de(evento), evento, p.id, True)
    except taller.PasoInvalido as error:
        raise EmbudoInvalido(str(error))


def guardar_como_plantilla(evento):
    """Las dos listas del taller pasan a ser el estándar con que arranca cada taller nuevo."""
    return {'dari': grupo_srv.guardar_como_estandar(evento),
            'auto': taller.guardar_como_estandar(taller.plan_de(evento))}
