"""Los gemelos de inactividad de cada flujo vigente (ADR-W648), con los mensajes que aprobó Mario para los días sin
setters. Clase, Guías y Direct Sale (31/12/2026): el link del grupo de WhatsApp va primero y después se pregunta el
perfil. Historias y quien escribe sin palabra clave (24/12/2026): la clase en vivo, los cupos y el link. Ningún texto
dice el día de la clase: cambia cada semana.

Parte de la versión publicada de cada flujo, así que después de cambiar un flujo se puede volver a correr. Los
gemelos se guardan pausados. La prueba recorre cada palabra clave vigente y cada rama con el motor de verdad y el
envío simulado, con la inactividad prendida y apagada, y deshace todo.

Uso (en el servidor):
  python scripts/inactividad_flujos.py             # arma y prueba todo; no guarda nada
  python scripts/inactividad_flujos.py --apply     # guarda los gemelos (pausados) si la prueba da bien
  python scripts/inactividad_flujos.py --prender   # prueba lo guardado y prende la inactividad
  python scripts/inactividad_flujos.py --apagar
"""
import copy
import os
import sys
import uuid
from datetime import timedelta

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
os.environ['DISABLE_REMINDER_SCHEDULER'] = 'true'
os.environ['FOLLOWUP_REMINDERS_ENABLED'] = 'false'
os.environ['IG_MOTOR_MODO'] = 'apagado'  # este proceso no contesta: solo el del servidor

from app import create_app, db  # noqa: E402

GRUPO = 'https://chat.whatsapp.com/BXFb1BTXBPg7A8TzY6qI0O'
SISTEMA = 'mostrando paso a paso nuestro sistema de retención y antiprocrastinación'
EXAMENES = 'Tipo el ENARM, MIR, STEP, EUNACOM, universidades de Colombia o incluso otros'
CUPOS = ('Me quedan un par de cupos gratuitos. Aquí te dejo el link del grupo VIP de WhatsApp para que te puedas sumar en vivo', 4)
LINK = (GRUPO, 1)
CLASE = (f'Justo voy a dar una clase en vivo {SISTEMA}', 4)
INVITACION = [CLASE, CUPOS, LINK]
NOMBRE = ' {{primer_nombre}}'

# Clase y Guías: el acceso primero; cada perfil tiene su pregunta y sigue un setter.
_PERFIL = ('Sos un médico graduado, un estudiante o venís de otra carrera?', 3)
_YA = ('Genial ya te lo mando 🙌', 2)
ENTRADA_CLASE = [('Buenas,' + NOMBRE, 2), ('Aquí te paso el acceso, por este grupo compartimos el acceso a la clase', 3), LINK,
                 ('Che, tengo un recurso adicional para la clase que cambia dependiendo de tu perfil, para que te lo envíe contame:', 4),
                 _PERFIL]
ENTRADA_GUIAS = [('Buenas,' + NOMBRE, 2),
                 ('Aquí te paso el acceso, por este grupo compartiremos el link de la guía y su clase en vivo', 3), LINK,
                 ('Che, tengo un recurso adicional que cambia dependiendo de tu perfil, para que te lo envíe contame:', 4), _PERFIL]
MAGNET = {
    'examen': [_YA, ('Antes, para qué examen te estás preparando: ENARM, MIR, STEP, EUNACOM, Universidades de Colombia o cuál?', 4)],
    'estudiante': [_YA, ('Y para tenerlo claro, cuál es tu objetivo? Pasar algún examen desafiante, ser un mejor estudiante, '
                         'o qué te mueve?', 4)],
    'otra': [_YA, ('Y para qué examen te estás preparando? O cuál es tu objetivo al mejorar tus estrategias de estudio?', 4)],
}
RECORDAR_PERFIL = [('No te olvides de decirme tu perfil así te puedo pasar el recurso adecuado', 3)]

ENTRADA_DIRECT = [('Buenass' + NOMBRE + ', voy a dar una clase en vivo explicando el paso a paso del sistema, te podés sumar al grupo '
                   'de WhatsApp privado por aquí', 4), LINK,
                  ('Che, pero para poder ayudarte de forma más personalizada contame, sos un médico graduado, un estudiante o '
                   'venís de otra carrera?', 4)]
DIRECT = {
    'examen': [(f'Genial entonces, y te estás preparando para algún examen de residencia? {EXAMENES}', 4)],
    'otra': [('Ok, venís de otra carrera, perfecto', 2),
             ('Y cuál es tu objetivo central? Pasar un examen desafiante, ser un mejor profesional, o qué te mueve?', 4)],
}
PROBLEMAS = {'resp_procrastinacion': 'de la procrastinación', 'resp_retencion': 'de la retención', 'resp_puntaje': 'del puntaje'}


def _cierre(caso):
    return (f'Ahora, respecto a eso: estás buscando una ayuda personalizada para solucionarlo cuanto antes, o simplemente un '
            f'recurso gratuito? Porque lo segundo no resolvería mucho en el caso {caso}', 5)


# Sin palabra clave: no pidió ningún acceso, así que primero se pregunta el perfil.
_CUPOS_VIP = ('Me quedan un par de cupos VIP gratuitos, así que te dejo el link del grupo de WhatsApp para que te puedas sumar', 4)
_DA_CLASE = f'voy a dar una clase gratuita en vivo, {SISTEMA}'
_ESPECIFICO = ('Y por si tengo algo más específico para tu caso: qué punto te gustaría mejorar con más urgencia?', 4)
SIN_PALABRA = {
    'examen': [('Genial entonces!', 2), (f'Justo {_DA_CLASE}', 4),
               ('Me quedan un par de cupos VIP gratuitos. Aquí te dejo el link del grupo de WhatsApp para que te puedas sumar', 4), LINK,
               (f'Y a ver si te puedo ayudar más personalizadamente: para qué examen te estás preparando? {EXAMENES}', 5)],
    'estudiante': [('Ah, aún sos estudiante, perfecto', 2),
                   (f'Por lo general solo ingresan médicos graduados, pero vamos a hacer una excepción: {_DA_CLASE}', 5),
                   _CUPOS_VIP, LINK, _ESPECIFICO],
    'otra': [('Ok, venís de otra carrera, perfecto', 2),
             (f'Usualmente trabajamos con médicos, pero hagamos una excepción: {_DA_CLASE}', 5), _CUPOS_VIP, LINK, _ESPECIFICO],
}


def sin_nombre(partes):
    """El mismo saludo para quien no tiene nombre cargado: «Buenas», sin la coma suelta."""
    return [(t.replace(',' + NOMBRE, '').replace(NOMBRE, ''), s) for t, s in partes]


# --- Armar los grafos ----------------------------------------------------------------------------

def _nodo(grafo, nid):
    return next(n for n in grafo['nodos'] if n['id'] == nid)


def _contenido(partes):
    return [{'tipo': 'texto', 'texto': t, 'escribiendo': s} for t, s in partes]


def _poner(nodo, partes):
    nodo['contenido'] = _contenido(partes)
    nodo.pop('variantes_ab', None)  # una variante A/B taparía estos textos
    return nodo


def _copiar(grafo, nid, nuevo, partes, corrida):
    """Suma una copia del paso con otros textos, sin salidas."""
    copia = _poner(copy.deepcopy(_nodo(grafo, nid)), partes)
    copia['id'] = nuevo
    p = copia.get('posicion') or {'x': 0, 'y': 0}
    copia['posicion'] = {'x': p.get('x', 0) + corrida, 'y': p.get('y', 0)}
    grafo['nodos'].append(copia)
    return copia


def _unir(grafo, desde, **salidas):
    """Conecta las salidas de un paso; la que ya estaba conectada cambia de destino."""
    grafo['conexiones'] = [c for c in grafo['conexiones'] if not (c['desde'] == desde and c['salida'] in salidas)]
    grafo['conexiones'] += [{'id': f'i-{desde}-{s}', 'desde': desde, 'salida': s, 'hacia': h} for s, h in salidas.items()]


def _condicion(grafo, nid, nombre, campo, si, no):
    grafo['nodos'].append({'id': nid, 'tipo': 'condicion', 'nombre': nombre, 'posicion': {'x': 0, 'y': -180},
                           'reglas': [{'campo': campo, 'operador': 'existe', 'valor': ''}]})
    _unir(grafo, nid, si=si, no=no)


def _podar(grafo):
    """Saca los pasos a los que ya no llega nadie."""
    llega, cola = set(), [grafo['inicio']]
    while cola:
        nid = cola.pop()
        if nid not in llega:
            llega.add(nid)
            cola += [c['hacia'] for c in grafo['conexiones'] if c['desde'] == nid]
    grafo['nodos'] = [n for n in grafo['nodos'] if n['id'] in llega]
    grafo['conexiones'] = [c for c in grafo['conexiones'] if c['desde'] in llega]
    return grafo


def _objetivo(grafo, modelo, nuevo, partes, corrida, sigue):
    """Una pregunta abierta sobre su objetivo, con su recordatorio. Conserva el registro de `modelo` (la rama de los que
    no son médicos), así los tableros la cuentan igual que antes."""
    nodo = _copiar(grafo, modelo, nuevo, partes, corrida)
    nodo.pop('botones', None)
    nodo.pop('estilo_botones', None)
    nodo['espera'] = {'guardar_en': 'objetivo'}
    recuerda = _copiar(grafo, 'examen_recordatorio', f'{nuevo}_recordatorio', [], corrida)
    recuerda.update(contenido=copy.deepcopy(_nodo(grafo, 'examen_recordatorio')['contenido']), espera={'guardar_en': 'objetivo'},
                    registro={'mensaje_id': '14', 'etapa_respuesta': 2})
    _unir(grafo, nuevo, respuesta=sigue, sin_respuesta=recuerda['id'])
    _unir(grafo, recuerda['id'], respuesta=sigue)


def _base(flujo, prueba):
    grafo = copy.deepcopy(flujo.version_publicada.grafo)
    grafo['disparadores'] = [{'id': 'd1', 'canal': 'dm', 'coincidencia': 'exacta', 'palabras': [f'TESTINACTIVO{prueba}']}]
    return grafo


def _magnet(grafo, entrada, modelo):
    """Los pasos de Clase y Guías con el acceso primero. Devuelve dónde empiezan."""
    _copiar(grafo, 'perfil', 'acceso', entrada, 1400)
    _copiar(grafo, 'perfil', 'acceso_sin_nombre', sin_nombre(entrada), 1750)
    _copiar(grafo, 'perfil_recordatorio', 'acceso_recordatorio', RECORDAR_PERFIL, 1400)
    _copiar(grafo, 'examen', 'acceso_examen', MAGNET['examen'], 1400)
    _unir(grafo, 'acceso_examen', respuesta='fin_medico', sin_respuesta='examen_recordatorio')
    _objetivo(grafo, modelo, 'objetivo_estudiante', MAGNET['estudiante'], 1750, 'fin_medico')
    _objetivo(grafo, modelo, 'objetivo_otra', MAGNET['otra'], 2100, 'fin_medico')
    for nid in ('acceso', 'acceso_sin_nombre'):
        _unir(grafo, nid, medico='acceso_examen', estudiante='objetivo_estudiante', otra='objetivo_otra',
              sin_respuesta='acceso_recordatorio')
    _condicion(grafo, 'con_nombre', 'Saludo con o sin nombre', 'nombre', 'acceso', 'acceso_sin_nombre')
    return 'con_nombre'


def _de_clase(flujo):
    grafo = _base(flujo, flujo.id)
    grafo['inicio'] = _magnet(grafo, ENTRADA_CLASE, 'estudiante')
    return _podar(grafo)


def _de_guias(flujo):
    """Con palabra clave, el acceso primero. Sin palabra (la campaña por defecto), la pregunta del perfil y la invitación;
    ahí estudiante y otra carrera comparten paso en el flujo de siempre: acá se separan."""
    from app.automatizaciones.motor import PALABRA
    grafo = _base(flujo, flujo.id)
    acceso = _magnet(grafo, ENTRADA_GUIAS, 'sintoma')
    _copiar(grafo, 'sintoma', 'sintoma_otra', SIN_PALABRA['otra'], 350)
    _unir(grafo, 'sintoma_otra', **{c['salida']: c['hacia'] for c in grafo['conexiones'] if c['desde'] == 'sintoma'})
    _poner(_nodo(grafo, 'examen'), SIN_PALABRA['examen'])
    _poner(_nodo(grafo, 'sintoma'), SIN_PALABRA['estudiante'])
    for nid in ('perfil', 'perfil_elias'):
        _unir(grafo, nid, otra='sintoma_otra')
    _condicion(grafo, 'con_palabra', 'Entró con una palabra clave', PALABRA, acceso, grafo['inicio'])
    grafo['inicio'] = 'con_palabra'
    return _podar(grafo)


def _de_direct(flujo):
    """Estudiante sigue como en el flujo de siempre, con otro cierre; otra carrera cuenta su objetivo y sigue un setter."""
    grafo = _base(flujo, flujo.id)
    _poner(_nodo(grafo, 'perfil'), ENTRADA_DIRECT)
    _poner(_nodo(grafo, 'perfil_elias'), sin_nombre(ENTRADA_DIRECT))
    _poner(_nodo(grafo, 'examen'), DIRECT['examen'])
    for nid, caso in PROBLEMAS.items():
        nodo = _nodo(grafo, nid)
        nodo['contenido'] = nodo['contenido'][:1] + _contenido([_cierre(caso)])
        nodo.pop('variantes_ab', None)
    _objetivo(grafo, 'sintoma_otra', 'objetivo_otra', DIRECT['otra'], 350, 'fin_medico')
    for nid in ('perfil', 'perfil_elias'):
        _unir(grafo, nid, otra='objetivo_otra')
    return _podar(grafo)


def _intercalar(nid, desde, invitacion=INVITACION, hasta=None, cierre=None):
    """Historias: los primeros `desde` textos como están, la invitación y lo que seguía (o `cierre`)."""
    def armar(flujo):
        grafo = _base(flujo, flujo.id)
        nodo = _nodo(grafo, nid)
        partes = nodo['contenido']
        nodo['contenido'] = partes[:desde] + _contenido(invitacion) + (_contenido(cierre) if cierre else partes[desde:])
        nodo.pop('variantes_ab', None)
        if hasta:
            nodo['espera'] = {'guardar_en': hasta}
        return grafo
    return armar


# El de RETENER preguntaba por la clase del sábado pasado: con la invitación se pisa, así que pregunta el examen.
_EXAMEN_HISTORIA = [('Che y para cuál examen te estas preparando? Tipo el ENARM, el MIR, los STEPs, el EUNACOM, en las '
                     'Universidades de Colombia, o cuál?', 4), ('O no sos médico? jaj', 3)]
_EXPLICA_GUIA = [('Justo voy a explicar la guía paso a paso en una clase gratuita en vivo', 4), CUPOS, LINK]
ARMAR = {
    'Lead Magnet · Guías': _de_guias,
    'Direct Sale (conversión)': _de_direct,
    'Lead Magnet · Clase gratuita': _de_clase,
    'Orgánico · Historia PLAN': _intercalar('etapa', 0),
    'Orgánico · Historia OLVIDO': _intercalar('olvido', 1, _EXPLICA_GUIA),
    'Orgánico · Historia IRVING': _intercalar('recurso', 0),
    'Orgánico · Historia RETENER': _intercalar('retener', 3, hasta='examen', cierre=_EXAMEN_HISTORIA),
    'Orgánico · Historia GANAS': _intercalar('ganas', 3),
}


def guardar_gemelos():
    """Crea o actualiza el gemelo de cada flujo. Sin commit: lo decide quien llama."""
    from app.automatizaciones.modelos import AutFlujo, AutFlujoVersion
    from app.automatizaciones.nucleo import grafo as g
    for nombre, armar in ARMAR.items():
        flujo = AutFlujo.query.filter_by(nombre=nombre).one()
        grafo = armar(flujo)
        errores = g.validar(grafo)
        if errores:
            sys.exit(f'{nombre}: {errores}')
        gemelo = AutFlujo.query.filter_by(inactividad_de_id=flujo.id).first()
        if gemelo is None:
            gemelo = AutFlujo(nombre=f'{nombre} · Inactividad', estado=AutFlujo.PAUSADO, inactividad_de_id=flujo.id, grafo=grafo)
            db.session.add(gemelo)
            db.session.flush()
        gemelo.grafo, gemelo.embudo_id, gemelo.fase = grafo, flujo.embudo_id, flujo.fase
        if gemelo.version_publicada is None or gemelo.version_publicada.grafo != grafo:
            ultimo = db.session.query(db.func.max(AutFlujoVersion.numero)).filter_by(flujo_id=gemelo.id).scalar() or 0
            version = AutFlujoVersion(flujo_id=gemelo.id, numero=ultimo + 1, grafo=copy.deepcopy(grafo))
            db.session.add(version)
            db.session.flush()
            gemelo.version_publicada = version
        db.session.flush()
        print(f'  {gemelo.nombre}: v{gemelo.version_publicada.numero}, {len(grafo["nodos"])} pasos')


# --- Probar --------------------------------------------------------------------------------------

class Lead:
    """Un lead de prueba contra el motor de verdad, con el envío simulado."""

    def __init__(self, momento, nombre='Valen Prueba', usuario=None):
        from app.automatizaciones.modelos import IgContacto
        from app.automatizaciones.transporte import TransporteSimulado
        self.t, self.transporte = momento, TransporteSimulado()
        self.contacto = IgContacto(igsid=f'sim-{uuid.uuid4().hex[:12]}', username=usuario, nombre=nombre,
                                   variables={}, creado_en=momento)
        db.session.add(self.contacto)
        db.session.flush()

    def _motor(self):
        from app.automatizaciones.motor import Motor
        return Motor(self.transporte, self.t, pausar_ante_ecos=False)

    def manda(self, texto='', payload=None, historia=False):
        """Los textos y las pausas que salen como respuesta."""
        from app.automatizaciones.nucleo import eventos as ev
        self.t += timedelta(minutes=1)
        antes = len(self.transporte.enviados), len(self.transporte.pausas)
        self._motor().procesar(ev.Evento(ev.BOTON if payload else ev.MENSAJE, self.contacto.igsid, self.t,
                                         mid=f'sim-in-{uuid.uuid4().hex}', texto=texto, payload=payload, historia=historia))
        return self._salio(*antes)

    def comenta(self, texto):
        """Comenta una publicación en vez de escribir por DM."""
        from app.automatizaciones.nucleo import eventos as ev
        self.t += timedelta(minutes=1)
        antes = len(self.transporte.enviados), len(self.transporte.pausas)
        self._motor().procesar(ev.Evento(ev.COMENTARIO, self.contacto.igsid, self.t, texto=texto,
                                         comentario_id=f'sim-{uuid.uuid4().hex[:12]}', publicacion_id='sim'))
        return self._salio(*antes)

    def pasa(self, minutos):
        self.t += timedelta(minutes=minutos)
        antes = len(self.transporte.enviados), len(self.transporte.pausas)
        self._motor().despertar_vencidas(self.contacto.id)
        return self._salio(*antes)

    def _salio(self, i, j):
        textos = [e['cuerpo'].get('text') or e['cuerpo']['attachment']['payload']['text'] for e in self.transporte.enviados[i:]]
        return textos, [p['segundos'] for p in self.transporte.pausas[j:]]

    def botones(self):
        adjunto = self.transporte.enviados[-1]['cuerpo'].get('attachment') or {}
        return {b['title']: b['payload'] for b in (adjunto.get('payload') or {}).get('buttons') or [] if b.get('payload')}

    def ejecucion(self):
        from app.automatizaciones.modelos import AutEjecucion
        return AutEjecucion.query.filter_by(contacto_id=self.contacto.id).order_by(AutEjecucion.id.desc()).first()


RAMAS = {'Médico graduado': 'examen', 'Estudiante': 'estudiante', 'Otra carrera': 'otra'}
DIRECTO, GRATUITA = 'Direct Sale (conversión)', 'Lead Magnet · Clase gratuita'


class Prueba:
    def __init__(self):
        self.bien, self.mal, self.vistos = 0, [], {}

    def es(self, que, ok, detalle=''):
        if ok:
            self.bien += 1
        else:
            self.mal.append(f'{que}: {detalle}')

    def _entrada(self, base, palabra):
        if base == DIRECTO:
            return ENTRADA_DIRECT
        if base == GRATUITA:
            return ENTRADA_CLASE
        return ENTRADA_GUIAS if palabra else None  # sin palabra: el saludo del flujo de siempre

    def _esperado(self, base, palabra, rama):
        if base == DIRECTO:
            return DIRECT.get(rama)  # el de estudiante es el del flujo de siempre
        return (MAGNET if palabra or base == GRATUITA else SIN_PALABRA)[rama]

    def con_perfil(self, campana, palabra, momento, texto):
        """Una palabra con las tres ramas, lo que contesta después y los recordatorios."""
        base = campana.flujo.nombre
        entrada = self._entrada(base, palabra)
        for boton, rama in RAMAS.items():
            que = f'{campana.nombre} · {palabra or "sin palabra"} · {boton}'
            lead = Lead(momento)
            saludo, pausas = lead.manda(texto)
            e = lead.ejecucion()
            self.es(que, e is not None and e.version.flujo.nombre == f'{base} · Inactividad' and e.campana_id == campana.id,
                    f'entró a {e and e.version.flujo.nombre}')
            if entrada:
                self.es(f'{que} · saludo', saludo == [t.replace('{{primer_nombre}}', 'Valen') for t, _ in entrada]
                        and pausas == [s for _, s in entrada], (saludo, pausas))
            else:
                self.es(f'{que} · saludo', len(saludo) == 1 and GRUPO not in saludo[0], saludo)
            self.es(f'{que} · botones', set(lead.botones()) == set(RAMAS), lead.botones())
            if boton not in lead.botones():
                continue
            esperado = self._esperado(base, palabra, rama)
            textos, pausas = lead.manda(boton, payload=lead.botones()[boton])
            if esperado:
                self.es(f'{que} · mensajes', textos == [t for t, _ in esperado], textos)
                self.es(f'{que} · escribiendo', pausas == [s for _, s in esperado], pausas)
            self.es(f'{que} · un solo link', sum(GRUPO in t for t in saludo + textos) == 1, saludo + textos)
            clave = (base, rama, tuple(saludo + textos))
            primera = clave not in self.vistos
            self.vistos.setdefault(clave, []).append(palabra or 'sin palabra')
            self._sigue(que, lead, base, palabra, rama)
            if not primera:
                continue
            if entrada:
                # Por un comentario Instagram deja mandar un solo mensaje: va todo junto, con el link y los botones.
                comento = Lead(momento)
                junto, _ = comento.comenta(texto)
                self.es(f'{que} · por comentario', junto == ['\n\n'.join(t.replace('{{primer_nombre}}', 'Valen') for t, _ in entrada)]
                        and set(comento.botones()) == set(RAMAS), junto)
                textos, _ = comento.manda(boton, payload=comento.botones().get(boton))
                self.es(f'{que} · por comentario, contesta', bool(textos), textos)
            # Otro lead, sin nombre, que no contesta: le llega el recordatorio (una vez por mensaje) y después contesta.
            callado = Lead(momento, nombre='')
            saludo, _ = callado.manda(texto)
            if entrada:
                self.es(f'{que} · sin nombre', saludo == [t for t, _ in sin_nombre(entrada)], saludo)
            recuerda, _ = Prueba._calla(texto, momento)
            self.es(f'{que} · recordatorio del perfil', len(recuerda) == 1, recuerda)
            callado.manda(boton, payload=callado.botones()[boton])
            recuerda, _ = callado.pasa(61)
            self.es(f'{que} · recordatorio', len(recuerda) == 1, recuerda)
            self._sigue(f'{que} · tras el recordatorio', callado, base, palabra, rama)

    @staticmethod
    def _calla(texto, momento):
        lead = Lead(momento, nombre='')
        lead.manda(texto)
        return lead.pasa(61)

    def _sigue(self, que, lead, base, palabra, rama):
        """Lo que contesta después de su perfil, hasta que lo toma un setter."""
        def variable(nombre):
            return (lead.contacto.variables or {}).get(nombre)
        if rama == 'examen':
            lead.manda('ENARM')
            e = lead.ejecucion()
            self.es(f'{que} · examen', variable('examen') == 'ENARM' and e.estado == 'terminada' and e.califica is True, e.estado)
        elif base == DIRECTO and rama == 'estudiante':
            textos, _ = lead.manda('Retención', payload=lead.botones().get('Retención'))
            self.es(f'{que} · cierre', len(textos) == 2 and textos[1] == _cierre('de la retención')[0], textos)
            lead.manda('Ayuda personalizada', payload=lead.botones().get('Ayuda personalizada'))
            e = lead.ejecucion()
            self.es(f'{que} · ayuda', e.estado == 'terminada' and e.califica is True, (e.estado, e.califica))
        elif palabra:
            textos, _ = lead.manda('Ser mejor')
            e = lead.ejecucion()
            self.es(f'{que} · objetivo', variable('objetivo') == 'Ser mejor' and e.estado == 'terminada' and not textos
                    and e.califica is not True, (e.estado, e.califica, textos))
        else:
            sigue, _ = lead.manda('Retención', payload=lead.botones().get('Retención'))
            self.es(f'{que} · sigue', bool(sigue) and lead.ejecucion().estado == 'esperando_respuesta', sigue)

    def historia(self, campana, palabra, momento):
        que = f'{campana.nombre} · {palabra}'
        lead = Lead(momento)
        textos, _ = lead.manda(palabra, historia=bool(campana.solo_historias))
        e = lead.ejecucion()
        self.es(que, e is not None and e.version.flujo.nombre == f'{campana.flujo.nombre} · Inactividad', e and e.version.flujo.nombre)
        orden = [i for i, t in enumerate(textos) if t == GRUPO]
        self.es(f'{que} · link', len(orden) == 1 and 0 < orden[0] < len(textos) - 1, textos)
        self.es(f'{que} · clase', sum('Justo voy a' in t for t in textos) == 1 and not any('sábado' in t for t in textos), textos)
        self.vistos.setdefault((campana.flujo.nombre, 'historia', tuple(textos)), []).append(palabra)
        if e.estado != 'terminada':
            lead.manda('ENARM')
            self.es(f'{que} · respuesta', lead.ejecucion().estado == 'terminada', lead.ejecucion().estado)


def probar():
    """Recorre todas las campañas vigentes. No deja nada en la base. Devuelve la lista de lo que falló."""
    from app.automatizaciones import campanas, inactividad
    from app.automatizaciones.modelos import AutCampana, ahora
    prueba, momento = Prueba(), ahora()
    commit = db.session.commit

    def prohibido():
        raise RuntimeError('La prueba no puede guardar')

    db.session.commit = prohibido
    try:
        vigentes = [c.id for c in AutCampana.query.order_by(AutCampana.id) if campanas.vigente(c, momento) and campanas.corre(c.flujo)]
        for cid in vigentes:
            punto = db.session.begin_nested()
            c = db.session.get(AutCampana, cid)
            inactividad.cambiar(False)
            # Con usuario: el reparto busca su setter en el historial (es lo lento; los demás leads van sin usuario).
            normal = Lead(momento, usuario=f'sim{uuid.uuid4().hex[:8]}')
            palabra = c.palabras[0].texto if c.palabras else None
            normal.manda(palabra or 'infoo', historia=bool(c.solo_historias))
            e = normal.ejecucion()
            prueba.es(f'{c.nombre} · apagada', e is not None and e.version.flujo_id == c.flujo_id and e.campana_id == c.id, e)
            # Un mensaje anterior al cambio, y quien ya estaba en el recorrido, siguen con los de siempre.
            inactividad.cambiar(True, momento + timedelta(minutes=5))
            prueba.es(f'{c.nombre} · no es retroactiva', inactividad.flujo_de(c.flujo, momento).id == c.flujo_id)
            if normal.botones():
                textos, _ = normal.manda('Médico graduado', payload=normal.botones().get('Médico graduado'))
                prueba.es(f'{c.nombre} · recorrido en curso', bool(textos) and GRUPO not in textos, textos)
            inactividad.cambiar(False)
            inactividad.cambiar(True, momento)
            for p in [x.texto for x in c.palabras] or [None]:
                if 'Historia' in c.flujo.nombre:  # PLAN también entra por DM: no pregunta el perfil
                    prueba.historia(c, p, momento)
                else:
                    prueba.con_perfil(c, p, momento, p or 'infoo')
            punto.rollback()
            db.session.expire_all()  # que lo que sigue lea la base, no lo que quedó en memoria de la prueba
        final = inactividad.estado(momento)
        prueba.es('Todas las campañas vigentes tienen gemelo', final['disponible'] and not final['sin_mensajes'], final)
    finally:
        db.session.commit = commit
    for (flujo, rama, textos), palabras in prueba.vistos.items():
        print(f'\n[{flujo} · {rama}] {", ".join(palabras)}')
        for t in textos:
            print(f'    {t}')
    print(f'\n{prueba.bien} chequeos bien, {len(prueba.mal)} mal, {len(vigentes)} campañas')
    for m in prueba.mal[:40]:
        print('  MAL', m)
    return prueba.mal


def main(args):
    from app.automatizaciones import inactividad
    with create_app().app_context():
        if '--apagar' in args:
            inactividad.cambiar(False)
            db.session.commit()
            return print(inactividad.estado())
        if '--prender' not in args:
            print('Gemelos:')
            guardar_gemelos()
        mal = probar()
        if mal:
            db.session.rollback()
            sys.exit('Hay errores: no se guardó nada')
        if '--prender' in args:
            inactividad.cambiar(True)
        elif '--apply' not in args:
            db.session.rollback()
            return print('Prueba: no se guardó nada')
        db.session.commit()
        print('Guardado.', inactividad.estado())


if __name__ == '__main__':
    main(sys.argv[1:])
