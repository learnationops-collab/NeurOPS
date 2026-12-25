"""Los gemelos de inactividad de cada flujo vigente (ADR-W648): mismos pasos, con los mensajes que aprobó Mario
(24/12/2026) para los días sin setters: la clase del sábado, los cupos y el link del grupo de WhatsApp.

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

GRUPO = 'https://chat.whatsapp.com/L0NuN9puJkdHgOUhVP1mAx'
SISTEMA = 'mostrando paso a paso nuestro sistema de retención y antiprocrastinación'
EXAMENES = 'Tipo el ENARM, MIR, STEP, EUNACOM, universidades de Colombia o incluso otros'
PUNTO = 'qué punto te gustaría mejorar con más urgencia?'
CUPOS = ('Me quedan un par de cupos gratuitos. Aquí te dejo el link del grupo VIP de WhatsApp para que te puedas sumar en vivo', 4)
LINK = (GRUPO, 1)
CLASE = (f'Justo este sábado voy a dar una clase en vivo {SISTEMA}', 4)
INVITACION = [CLASE, CUPOS, LINK]

DIRECT = {
    'examen': [('Genial entonces!', 2), (f'Justo este sábado voy a dar una clase en vivo para tu caso, {SISTEMA}', 4), CUPOS, LINK,
               (f'Y a ver si te puedo ayudar más personalizadamente: te estás preparando para algún examen de residencia? {EXAMENES}', 5)],
    'sintoma': [('Ah, aún sos estudiante, perfecto', 2),
                ('Nosotros solemos ayudar a médicos graduados, eso sí, pero justo este sábado voy a dar una clase en vivo que te va '
                 f'a servir, {SISTEMA}', 5), CUPOS, LINK, (f'Y a ver si te puedo ayudar más personalizadamente: {PUNTO}', 4)],
    'sintoma_otra': [('Ah, venís de otra carrera, perfecto', 2), CLASE, CUPOS, LINK,
                     (f'Y a ver si te puedo ayudar más personalizadamente: {PUNTO}', 4)],
}

_CUPOS_CLASE = ('Aún me quedan un par de cupos gratuitos, así que te dejo el link del grupo VIP de WhatsApp para que te puedas sumar', 4)
_ESPECIFICO = (f'Y por si tengo algo más específico para tu caso: {PUNTO}', 4)
_EN_VIVO = 'voy a mostrar en vivo el paso a paso de nuestro sistema de retención y antiprocrastinación'
CLASE_GRATUITA = {
    'examen': [('Genial!', 2),
               ('La clase va a ser este sábado en vivo, voy a mostrar el paso a paso de nuestro sistema de retención y antiprocrastinación', 4),
               ('Aún me quedan un par de cupos gratuitos. Aquí te paso el link del grupo VIP de WhatsApp para que te puedas sumar', 4), LINK,
               (f'Che, y a ver si te puedo ayudar más personalizadamente: para qué examen te estás preparando? {EXAMENES}', 5)],
    'estudiante': [('Ah, aún sos estudiante, perfecto', 2),
                   (f'La clase está más pensada para médicos graduados, pero igual te va a servir: este sábado {_EN_VIVO}', 5),
                   _CUPOS_CLASE, LINK, _ESPECIFICO],
    'otra': [('Ah, venís de otra carrera, perfecto', 2),
             (f'Las clases están más pensadas para médicos, pero justo este sábado {_EN_VIVO}, y eso te sirve para cualquier carrera', 5),
             _CUPOS_CLASE, LINK, _ESPECIFICO],
}

_CUPOS_GUIA = ('Me quedan un par de cupos VIP gratuitos, así que te dejo el link del grupo de WhatsApp para que te puedas sumar', 4)


def _guias(medico, resto):
    """Los tres mensajes de Guías; cambia lo que se hace el sábado: explicar la guía, o la clase si no pidió una guía."""
    return {
        'examen': [('Genial entonces!', 2), (f'Justo este sábado {medico}', 4),
                   ('Me quedan un par de cupos VIP gratuitos. Aquí te dejo el link del grupo de WhatsApp para que te puedas sumar', 4), LINK,
                   (f'Y a ver si te puedo ayudar más personalizadamente: para qué examen te estás preparando? {EXAMENES}', 5)],
        'estudiante': [('Ah, aún sos estudiante, perfecto', 2),
                       (f'Por lo general solo ingresan médicos graduados, pero vamos a hacer una excepción: este sábado {resto}', 5),
                       _CUPOS_GUIA, LINK, _ESPECIFICO],
        'otra': [('Ok, venís de otra carrera, perfecto', 2),
                 (f'Usualmente trabajamos con médicos, pero hagamos una excepción: este sábado {resto}', 5),
                 _CUPOS_GUIA, LINK, _ESPECIFICO],
    }


_EXPLICA = 'voy a explicar la guía paso a paso en una clase gratuita en vivo'
_DA_CLASE = f'voy a dar una clase gratuita en vivo, {SISTEMA}'
GUIA = _guias(f'{_EXPLICA}, así ya salís sabiendo cómo aplicarla en tu estudio', _EXPLICA)
SIN_GUIA = _guias(_DA_CLASE, _DA_CLASE)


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
    """Suma una copia del paso con otros textos y las mismas salidas."""
    copia = _poner(copy.deepcopy(_nodo(grafo, nid)), partes)
    copia['id'] = nuevo
    p = copia.get('posicion') or {'x': 0, 'y': 0}
    copia['posicion'] = {'x': p.get('x', 0) + corrida, 'y': p.get('y', 0)}
    grafo['nodos'].append(copia)
    grafo['conexiones'] += [{**c, 'id': f'{c.get("id")}-{nuevo}', 'desde': nuevo}
                            for c in list(grafo['conexiones']) if c['desde'] == nid]


def _base(flujo, prueba):
    grafo = copy.deepcopy(flujo.version_publicada.grafo)
    grafo['disparadores'] = [{'id': 'd1', 'canal': 'dm', 'coincidencia': 'exacta', 'palabras': [f'TESTINACTIVO{prueba}']}]
    return grafo


def _con_textos(textos):
    def armar(flujo):
        grafo = _base(flujo, flujo.id)
        for nid, partes in textos.items():
            _poner(_nodo(grafo, nid), partes)
        return grafo
    return armar


def _de_guias(flujo):
    """En Guías, estudiante y otra carrera comparten paso: acá se separan. Y una condición mira si la palabra
    clave pide una guía (`_palabra`, la guarda el motor al entrar)."""
    grafo = _base(flujo, flujo.id)
    _copiar(grafo, 'examen', 'examen_clase', SIN_GUIA['examen'], 350)
    _copiar(grafo, 'sintoma', 'sintoma_otra', GUIA['otra'], 350)
    _copiar(grafo, 'sintoma', 'sintoma_clase', SIN_GUIA['estudiante'], 700)
    _copiar(grafo, 'sintoma', 'sintoma_otra_clase', SIN_GUIA['otra'], 1050)
    _poner(_nodo(grafo, 'examen'), GUIA['examen'])
    _poner(_nodo(grafo, 'sintoma'), GUIA['estudiante'])
    from app.automatizaciones.motor import PALABRA
    destinos = {'medico': ('examen', 'examen_clase'), 'estudiante': ('sintoma', 'sintoma_clase'),
                'otra': ('sintoma_otra', 'sintoma_otra_clase')}
    for i, (boton, (con_guia, sin_guia)) in enumerate(destinos.items()):
        cond = f'pidio_guia_{boton}'
        grafo['nodos'].append({'id': cond, 'tipo': 'condicion', 'nombre': 'Pidió una guía', 'posicion': {'x': 350 * i, 'y': -180},
                               'reglas': [{'campo': PALABRA, 'operador': 'contiene', 'valor': 'guia'}]})
        for c in grafo['conexiones']:
            if c['desde'] in ('perfil', 'perfil_elias') and c['salida'] == boton:
                c['hacia'] = cond
        grafo['conexiones'] += [{'id': f'{cond}-si', 'desde': cond, 'salida': 'si', 'hacia': con_guia},
                                {'id': f'{cond}-no', 'desde': cond, 'salida': 'no', 'hacia': sin_guia}]
    return grafo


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
_EXPLICA_GUIA = [('Justo este sábado voy a explicar la guía paso a paso en una clase gratuita en vivo', 4), CUPOS, LINK]
ARMAR = {
    'Lead Magnet · Guías': _de_guias,
    'Direct Sale (conversión)': _con_textos(DIRECT),
    'Lead Magnet · Clase gratuita': _con_textos(CLASE_GRATUITA),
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
TEXTOS_DIRECT = {'examen': DIRECT['examen'], 'estudiante': DIRECT['sintoma'], 'otra': DIRECT['sintoma_otra']}


class Prueba:
    def __init__(self):
        self.bien, self.mal, self.vistos = 0, [], {}

    def es(self, que, ok, detalle=''):
        if ok:
            self.bien += 1
        else:
            self.mal.append(f'{que}: {detalle}')

    def _esperado(self, base, palabra, rama):
        if base == 'Direct Sale (conversión)':
            return TEXTOS_DIRECT[rama]
        if base == 'Lead Magnet · Clase gratuita':
            return CLASE_GRATUITA[rama]
        return (GUIA if 'GUIA' in palabra.upper().replace('Í', 'I') else SIN_GUIA)[rama]

    def con_perfil(self, campana, palabra, momento, texto):
        """Una palabra con las tres ramas, lo que contesta después y los recordatorios."""
        base = campana.flujo.nombre
        for boton, rama in RAMAS.items():
            que = f'{campana.nombre} · {palabra or "sin palabra"} · {boton}'
            lead = Lead(momento)
            saludo, _ = lead.manda(texto)
            e = lead.ejecucion()
            self.es(que, e is not None and e.version.flujo.nombre == f'{base} · Inactividad' and e.campana_id == campana.id,
                    f'entró a {e and e.version.flujo.nombre}')
            self.es(f'{que} · saludo', len(saludo) == 1 and GRUPO not in saludo[0] and set(lead.botones()) == set(RAMAS), saludo)
            if boton not in lead.botones():
                continue
            esperado = self._esperado(base, palabra or '', rama)
            textos, pausas = lead.manda(boton, payload=lead.botones()[boton])
            self.es(f'{que} · mensajes', textos == [t for t, _ in esperado], textos)
            self.es(f'{que} · escribiendo', pausas == [s for _, s in esperado], pausas)
            primera = (base, rama, tuple(textos)) not in self.vistos
            self.vistos.setdefault((base, rama, tuple(textos)), []).append(palabra or 'sin palabra')
            if rama == 'examen':
                lead.manda('ENARM')
                e = lead.ejecucion()
                self.es(f'{que} · examen', (lead.contacto.variables or {}).get('examen') == 'ENARM' and e.estado == 'terminada', e.estado)
            else:
                sigue, _ = lead.manda('Retención', payload=lead.botones().get('Retención'))
                self.es(f'{que} · sigue', bool(sigue) and lead.ejecucion().estado == 'esperando_respuesta', sigue)
            if not primera:
                continue
            # Otro lead que no contesta: le llega el recordatorio (una vez por mensaje: es el mismo paso para todas).
            callado = Lead(momento, nombre='')
            callado.manda(texto)
            callado.manda(boton, payload=callado.botones()[boton])
            recuerda, _ = callado.pasa(61)
            self.es(f'{que} · recordatorio', len(recuerda) == 1, recuerda)

    def historia(self, campana, palabra, momento):
        que = f'{campana.nombre} · {palabra}'
        lead = Lead(momento)
        textos, _ = lead.manda(palabra, historia=bool(campana.solo_historias))
        e = lead.ejecucion()
        self.es(que, e is not None and e.version.flujo.nombre == f'{campana.flujo.nombre} · Inactividad', e and e.version.flujo.nombre)
        orden = [i for i, t in enumerate(textos) if t == GRUPO]
        self.es(f'{que} · link', len(orden) == 1 and 0 < orden[0] < len(textos) - 1, textos)
        self.es(f'{que} · clase', sum('este sábado' in t for t in textos) == 1 and not any('clase del sábado no' in t for t in textos), textos)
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
