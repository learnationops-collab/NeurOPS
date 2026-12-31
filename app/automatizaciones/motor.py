"""El motor: recibe eventos ya leídos y lleva a cada contacto por el grafo del flujo.

Reglas que garantiza:
  · Un contacto tiene a lo sumo UNA ejecución abierta. Una palabra clave nueva cancela la anterior.
  · Prioridad ante un mensaje: botón propio > palabra clave de una campaña vigente > disparador propio
    del flujo > respuesta a lo que se estaba esperando. La palabra de una campaña NO reinicia la
    conversación en curso (`_sigue_la_conversacion`): así sirven palabras comunes como «examen».
    La respuesta a una historia con la palabra de una campaña es una entrada nueva, salvo que ya haya entrado por ella.
  · Lo que entra por una campaña queda también en las tablas de ManyChat (`registro.py`).
  · Si la cuenta manda algo que no salió de este motor (una persona del equipo), el bot se pausa
    para ese contacto y se cancela lo que tenía abierto. La palabra clave de una campaña pasa igual,
    y también un botón del mensaje donde quedó cortado: retoma ese recorrido, como ManyChat.
  · Nunca escribe fuera de la ventana de 24 h, salvo la respuesta privada a un comentario.
  · Un flujo solo atrapa mensajes posteriores a su activación.
  · Un `mid` se procesa una sola vez, así reprocesar un evento no duplica nada.
  · El primer mensaje de alguien nuevo que no es ninguna palabra va a la campaña por defecto (ADR-W135).
  · Con la inactividad prendida, lo que entra por una campaña va al gemelo de su flujo (ADR-W648).
  · El botón de otra app (ManyChat) no dispara nada, aunque su texto sea una palabra clave (ADR-W141).
"""
from contextlib import nullcontext
from datetime import timedelta

from app import db
from app.automatizaciones import (acciones, campanas, efectos, embudos, etapas, guia_avance, inactividad, marca_agenda, perfil, registro,
                                  reparto, respuesta_publica)
from app.automatizaciones.modelos import AutEjecucion, AutFlujo, AutFlujoVersion, IgContacto, IgMensaje
from app.automatizaciones.nucleo import eventos as ev
from app.automatizaciones.nucleo import grafo as g
from app.automatizaciones.nucleo import ab, mensajes, reglas
from app.automatizaciones.transporte import ErrorDeEnvio

VENTANA = timedelta(hours=24)
# En las variables del contacto: el motor tomó el control de la conversación y tiene que devolverlo.
CONTROL_TOMADO = '_control_tomado'
SIGUE = registro.SIGUE
# El setter que le tocó por el reparto, para que el flujo lo use (p. ej. el saludo de cada setter).
SETTER = 'setter'
# La palabra clave por la que entró (vacía en la campaña por defecto), para que una condición elija el mensaje.
PALABRA = '_palabra'
HORAS_DE_PAUSA = 24
MAX_PASOS = 50  # corta un grafo con un ciclo sin esperas
CORTADA_POR_ECO = 'Escribió una persona del equipo'
CORTADA_POR_PAUSA = 'Bot pausado: escribió una persona'


class Motor:
    def __init__(self, transporte, ahora, pausar_ante_ecos=True, soltar=None):
        self.transporte = transporte
        self.ahora = ahora
        self.pausar_ante_ecos = pausar_ante_ecos
        self.soltar = soltar or nullcontext  # el reloj suelta el candado durante el «escribiendo…» (ADR-W324)
        self._entrante = None  # el mensaje del lead que se está procesando, para anotarle su efecto

    # --- Entrada ------------------------------------------------------------------------------

    def procesar(self, evento):
        self._entrante = None
        contacto = self._contacto(evento)
        if evento.tipo == ev.ECO:
            return self._eco(contacto, evento)
        if not self._registrar_entrante(contacto, evento):
            return 'repetido'
        guia_avance.al_responder(contacto, self._entrante)  # un comentario no cuenta como respuesta
        from app.automatizaciones import eventos  # pidió la baja: no le responde nada automático (ADR-W630)
        if evento.tipo != ev.COMENTARIO and eventos.al_escribir(self, contacto, evento):
            return 'baja'
        if not contacto.username:
            perfil.si_falta(self.transporte, contacto, self.ahora)
        if evento.payload:
            datos = mensajes.leer_payload(evento.payload)
            if datos is None:
                # Botón de otra app (ManyChat): lo responde ella; su texto no es una palabra clave (ADR-W141).
                return 'boton_ajeno'
        if contacto.bot_pausado_hasta and contacto.bot_pausado_hasta > self.ahora:
            return self._pausado(contacto, evento)

        if evento.payload:
            return self._boton(contacto, *datos)

        canal = 'comentario' if evento.tipo == ev.COMENTARIO else 'dm'
        if canal == 'dm' and acciones.retomar_pendiente(self, contacto, evento):
            return 'pendiente_arranca'
        if canal == 'dm':
            version, campana, clave = self._version_de_campana(evento.texto, evento.momento, evento.historia)
            if version:
                abierta = self._abierta(contacto)
                if evento.historia and campanas.ya_entro(contacto.id, campana.id):
                    return 'historia_repetida'
                if evento.historia or not self._sigue_la_conversacion(abierta, campana):
                    self._iniciar(contacto, version, campana=campana, clave=clave, meta_ad_id=evento.anuncio_id)
                    return 'flujo_iniciado'
                if abierta.estado == AutEjecucion.ESPERANDO_RESPUESTA:
                    return self._respuesta(abierta, evento)
                return 'palabra_repetida'
        else:
            # Comentario con la palabra de una campaña: el primer mensaje va como respuesta privada.
            # Nunca es la respuesta a un paso; solo se ignora si ya está en un recorrido de esa campaña.
            version, campana, clave = self._version_de_campana(evento.texto, evento.momento)
            if version:
                abierta = self._abierta(contacto)
                if abierta and abierta.campana_id == campana.id:
                    return 'palabra_repetida'
                self._iniciar(contacto, version, comentario_id=evento.comentario_id, campana=campana, clave=clave)
                return 'flujo_iniciado'
        version = self._version_disparada(evento.texto, canal, evento.publicacion_id, evento.momento)
        if version:
            self._iniciar(contacto, version, comentario_id=evento.comentario_id, meta_ad_id=evento.anuncio_id)
            return 'flujo_iniciado'

        if evento.tipo == ev.COMENTARIO:
            return 'sin_disparador'
        abierta = self._abierta(contacto)
        if abierta and abierta.estado == AutEjecucion.ESPERANDO_RESPUESTA:
            return self._respuesta(abierta, evento)
        defecto = campanas.por_defecto_para(contacto, evento)
        if defecto:
            flujo = inactividad.flujo_de(defecto.flujo, evento.momento)
            self._iniciar(contacto, flujo.version_publicada, campana=defecto, meta_ad_id=evento.anuncio_id)
            return 'flujo_por_defecto'
        registro.respuesta_libre(contacto, evento.momento)
        return 'sin_disparador'

    def _pausado(self, contacto, evento):
        """Con el bot pausado solo pasa una palabra clave de una campaña vigente: es un pedido explícito
        (tocó el anuncio) y ManyChat la atendía aunque hubiera escrito alguien. Los ecos no dicen qué app
        los mandó, así que la pausa de un mensaje de ManyChat y la de un setter son iguales. Al arrancar,
        la pausa se levanta para que el flujo pueda seguir. Un botón solo pasa si retoma el recorrido
        que cortó la persona del equipo (ManyChat seguía respondiendo los botones)."""
        datos = mensajes.leer_payload(evento.payload) if evento.payload else None
        if datos:
            return self._boton(contacto, *datos, pausado=True)
        version, campana, clave = self._version_de_campana(evento.texto, evento.momento, evento.historia)
        if version is None or (evento.historia and campanas.ya_entro(contacto.id, campana.id)):
            if evento.tipo != ev.COMENTARIO:
                registro.respuesta_libre(contacto, evento.momento)
            return 'bot_pausado'
        if evento.tipo == ev.COMENTARIO:
            abierta = self._abierta(contacto)
            if abierta and abierta.campana_id == campana.id:
                return 'bot_pausado'
        contacto.bot_pausado_hasta = None
        self._iniciar(contacto, version, comentario_id=evento.comentario_id, campana=campana, clave=clave,
                      meta_ad_id=evento.anuncio_id)
        return 'flujo_iniciado'

    def despertar_vencidas(self, contacto_id=None):
        """Las esperas que ya vencieron: un nodo «esperar» o el «sin respuesta» de un mensaje. `contacto_id`:
        solo las de ese contacto (la simulación de Embudos)."""
        q = AutEjecucion.query.filter(
            AutEjecucion.estado.in_((AutEjecucion.ESPERANDO_TIEMPO, AutEjecucion.ESPERANDO_RESPUESTA)),
            AutEjecucion.despertar_en.isnot(None), AutEjecucion.despertar_en <= self.ahora)
        if contacto_id is not None:
            q = q.filter(AutEjecucion.contacto_id == contacto_id)
        vencidas = q.order_by(AutEjecucion.despertar_en).all()
        for ejecucion in vencidas:
            contacto = ejecucion.contacto
            if contacto.bot_pausado_hasta and contacto.bot_pausado_hasta > self.ahora:
                self._cerrar(ejecucion, AutEjecucion.CANCELADA, CORTADA_POR_PAUSA)
                continue
            salida = 'siguiente' if ejecucion.estado == AutEjecucion.ESPERANDO_TIEMPO else 'sin_respuesta'
            self._avanzar(ejecucion, salida)
        return len(vencidas)

    # --- Contacto e historial -----------------------------------------------------------------

    def _contacto(self, evento):
        contacto = IgContacto.query.filter_by(igsid=evento.igsid).first()
        if contacto is None:
            contacto = IgContacto(igsid=evento.igsid, variables={}, creado_en=self.ahora)
            db.session.add(contacto)
            db.session.flush()
        if evento.username and not contacto.username:
            contacto.username = evento.username
        return contacto

    def _registrar_entrante(self, contacto, evento):
        """False si ese mensaje ya se había procesado."""
        mid = evento.mid or (f'comentario:{evento.comentario_id}' if evento.comentario_id else None)
        if mid and IgMensaje.query.filter_by(mid=mid).first():
            return False
        self._entrante = IgMensaje(contacto_id=contacto.id, mid=mid, direccion=IgMensaje.ENTRANTE, origen=IgMensaje.LEAD,
                                   texto=evento.texto, contenido=ev.contenido(evento), enviado_en=evento.momento)
        db.session.add(self._entrante)
        # Un comentario no abre la ventana de mensajes; un DM o un botón sí.
        if evento.tipo != ev.COMENTARIO and (not contacto.ultimo_entrante_en or evento.momento > contacto.ultimo_entrante_en):
            contacto.ultimo_entrante_en = evento.momento
        db.session.flush()
        return True

    def _eco(self, contacto, evento):
        if evento.mid and IgMensaje.query.filter_by(mid=evento.mid).first():
            return 'eco_propio'
        mensaje = IgMensaje(contacto_id=contacto.id, mid=evento.mid, direccion=IgMensaje.SALIENTE,
                            origen=IgMensaje.OTRO, texto=evento.texto,
                            contenido={'adjuntos': evento.adjuntos} if evento.adjuntos else None,
                            enviado_en=evento.momento)
        db.session.add(mensaje)
        from app.automatizaciones import primer_link
        primer_link.al_salir(contacto, evento.texto)  # el link de agenda mandado desde la app también la pasa a Link
        # Mandado desde la app de Instagram después de abrirlo en Work: seguimiento, a nombre de quien lo abrió (ADR-W286).
        from app.automatizaciones import seguimientos
        seguimientos.eco_de_instagram(contacto, mensaje, evento.momento)
        if self.pausar_ante_ecos:
            self.pausar(contacto, CORTADA_POR_ECO)
        db.session.flush()
        return 'eco_ajeno'

    def pausar(self, contacto, detalle=CORTADA_POR_PAUSA):
        """El bot no le habla por HORAS_DE_PAUSA y se corta lo abierto (un botón de ese mensaje lo retoma)."""
        contacto.bot_pausado_hasta = self.ahora + timedelta(hours=HORAS_DE_PAUSA)
        abierta = self._abierta(contacto)
        if abierta:
            self._cerrar(abierta, AutEjecucion.CANCELADA, detalle)

    def en_ventana(self, contacto):
        return bool(contacto.ultimo_entrante_en and self.ahora - contacto.ultimo_entrante_en < VENTANA)

    # --- Ejecuciones --------------------------------------------------------------------------

    def _abierta(self, contacto):
        return (AutEjecucion.query.filter(AutEjecucion.contacto_id == contacto.id,
                                          AutEjecucion.estado.in_(AutEjecucion.ABIERTOS))
                .order_by(AutEjecucion.id.desc()).first())

    def _version_disparada(self, texto, canal, publicacion_id, momento):
        activos = (AutFlujo.query.filter(AutFlujo.estado == AutFlujo.ACTIVO, AutFlujo.version_publicada_id.isnot(None))
                   .order_by(AutFlujo.id).all())
        for flujo in activos:
            if flujo.activo_desde and momento < flujo.activo_desde:
                continue  # el mensaje es anterior a la activación: no es retroactiva
            version = flujo.version_publicada
            for disparador in version.grafo.get('disparadores') or []:
                if g.coincide(disparador, texto, canal, publicacion_id):
                    return version
        return None

    def _version_de_campana(self, texto, momento, historia=False):
        """(versión, campaña, clave) si el mensaje es una palabra clave de una campaña vigente cuyo
        flujo está activo desde antes del mensaje; si no, (None, None, None)."""
        campana, clave = campanas.campana_de(texto, momento, historia)
        flujo = campana.flujo if campana else None
        if flujo is None or flujo.estado != AutFlujo.ACTIVO or flujo.version_publicada is None:
            return None, None, None
        if flujo.activo_desde and momento < flujo.activo_desde:
            return None, None, None
        return inactividad.flujo_de(flujo, momento).version_publicada, campana, clave

    def _sigue_la_conversacion(self, abierta, campana):
        """¿La palabra clave de una campaña es parte de la conversación en curso y no una entrada nueva?
        Sí si el flujo espera texto libre (es la respuesta, aunque coincida con una palabra) o si es de
        la misma campaña (repetirla no reinicia). La de otra campaña es una entrada nueva."""
        if abierta is None:
            return False
        if abierta.campana_id == campana.id:
            return True
        nodo = g.nodos_por_id(abierta.version.grafo).get(abierta.nodo_actual) or {}
        return abierta.estado == AutEjecucion.ESPERANDO_RESPUESTA and bool(nodo.get('espera'))

    def _iniciar(self, contacto, version, comentario_id=None, nodo=None, campana=None, clave=None, meta_ad_id=None):
        abierta = self._abierta(contacto)
        if abierta:
            self._cerrar(abierta, AutEjecucion.CANCELADA, 'Entró a otro flujo', liberar=False)
        acciones.descartar_pendientes(contacto, 'Entró a otro flujo')
        ejecucion = AutEjecucion(contacto=contacto, version=version, estado=AutEjecucion.EN_CURSO,
                                 nodo_actual=nodo or version.grafo.get('inicio'), comentario_id=comentario_id,
                                 iniciada_en=self.ahora, campana_id=campana.id if campana else None, clave=clave,
                                 meta_ad_id=meta_ad_id)
        db.session.add(ejecucion)
        db.session.flush()
        embudos.al_arrancar(contacto, version.flujo)
        if campana or not contacto.username:
            perfil.completar(self.transporte, contacto)
        if campana:
            setter = reparto.elegir(campana, contacto.id, self.ahora)
            ejecucion.setter_id = setter.id if setter else None
            self._guardar(contacto, {SETTER: setter.username if setter else '', PALABRA: clave or ''})
        registro.entrada(ejecucion, self.ahora)
        self._correr(ejecucion)
        if comentario_id and ejecucion.comentario_id is None and ejecucion.estado not in (
                AutEjecucion.ERROR, AutEjecucion.VENTANA_VENCIDA):
            respuesta_publica.responder(self.transporte, comentario_id)
        efectos.anotar(self._entrante, ejecucion, tipo='inicio', clave=clave)
        return ejecucion

    def _boton(self, contacto, version_id, nodo_id, boton_id, pausado=False):
        version = db.session.get(AutFlujoVersion, version_id)
        if version is None:
            return 'boton_desconocido'
        nodo = g.nodos_por_id(version.grafo).get(nodo_id)
        boton = next((b for b in (nodo or {}).get('botones') or [] if b.get('id') == boton_id), None)
        if boton is None:
            return 'boton_desconocido'
        abierta = self._abierta(contacto)
        cortada = None if abierta else self._cortada_por_el_equipo(contacto, version, nodo_id)
        if pausado and cortada is None:
            return 'bot_pausado'
        self._guardar(contacto, {'ultimo_boton': boton.get('titulo')})

        def anotar(ejecucion):
            efectos.anotar(self._entrante, ejecucion, tipo='boton', boton=boton.get('titulo'), nodo=nodo_id)

        # El botón del mensaje que espera, o el de la pregunta de un seguimiento sin botones que espera.
        if abierta and abierta.version_id == version_id and abierta.estado == AutEjecucion.ESPERANDO_RESPUESTA and (
                abierta.nodo_actual == nodo_id
                or nodo_id in {p['id'] for p in g.preguntas_de(version.grafo, abierta.nodo_actual)}):
            self._avanzar(abierta, boton_id, desde=nodo_id)
            anotar(abierta)
            return 'boton'
        if cortada:
            # Sigue el mismo recorrido: conserva campaña, setter y registro para los tableros.
            contacto.bot_pausado_hasta = None
            cortada.detalle = None
            self._avanzar(cortada, boton_id)
            anotar(cortada)
            return 'boton_retoma'
        if self._ya_respondido(contacto, version, nodo_id):
            return 'boton_usado'
        # Un botón de un mensaje viejo: retoma el flujo desde donde lleva ese botón.
        hacia = g.destino(version.grafo, nodo_id, boton_id)
        if hacia is None:
            return 'boton_sin_destino'
        anotar(self._iniciar(contacto, version, nodo=hacia))
        return 'boton_reanuda'

    def _cortada_por_el_equipo(self, contacto, version, nodo_id):
        """El último recorrido de este flujo, si quedó cortado esperando en ese mensaje porque escribió
        una persona del equipo; si no, None."""
        ultima = (AutEjecucion.query.filter(AutEjecucion.contacto_id == contacto.id, AutEjecucion.version_id == version.id)
                  .order_by(AutEjecucion.id.desc()).first())
        if ultima and ultima.estado == AutEjecucion.CANCELADA and ultima.nodo_actual == nodo_id \
                and ultima.detalle in (CORTADA_POR_ECO, CORTADA_POR_PAUSA):
            return ultima
        return None

    def _ya_respondido(self, contacto, version, nodo_id):
        """¿El último recorrido de este flujo ya pasó por ese mensaje? Como en ManyChat, los botones de
        un mensaje valen una vez por recorrido; si el flujo se reinicia, vuelven a valer."""
        ultima = (AutEjecucion.query.join(AutFlujoVersion, AutFlujoVersion.id == AutEjecucion.version_id)
                  .filter(AutEjecucion.contacto_id == contacto.id, AutFlujoVersion.flujo_id == version.flujo_id)
                  .order_by(AutEjecucion.id.desc()).first())
        if ultima is None:
            return False
        return IgMensaje.query.filter_by(ejecucion_id=ultima.id, nodo_id=nodo_id).first() is not None

    def _respuesta(self, ejecucion, evento):
        nodo = g.nodos_por_id(ejecucion.version.grafo).get(ejecucion.nodo_actual) or {}
        preguntas = [nodo] if nodo.get('botones') else g.preguntas_de(ejecucion.version.grafo, nodo.get('id'))
        if preguntas:
            # Escribió en vez de tocar: vale si el texto es el título de un botón (en un seguimiento, de su pregunta).
            escrito = g.normalizar_texto(evento.texto)
            desde, boton = next(((p['id'], b) for p in preguntas for b in p['botones']
                                 if g.normalizar_texto(b.get('titulo')) == escrito), (None, None))
            if boton is None:
                return 'ignorado'
            self._guardar(ejecucion.contacto, {'ultimo_boton': boton.get('titulo')})
            self._avanzar(ejecucion, boton['id'], desde=desde)
            efectos.anotar(self._entrante, ejecucion, tipo='boton', boton=boton.get('titulo'), nodo=nodo.get('id'))
            return 'boton_por_texto'
        if nodo.get('espera') and evento.texto:
            campo = nodo['espera']['guardar_en']
            self._guardar(ejecucion.contacto, {campo: evento.texto})
            self._avanzar(ejecucion, 'respuesta')
            efectos.anotar(self._entrante, ejecucion, tipo='respuesta', guardo={campo: evento.texto[:200]})
            return 'respuesta'
        return 'ignorado'

    def _avanzar(self, ejecucion, salida, desde=None):
        """`desde`: el nodo cuya salida se sigue, si no es el actual (el botón de la pregunta de un seguimiento)."""
        if salida != 'sin_respuesta':  # respondió: tocó un botón o escribió lo que se esperaba
            nodo = g.nodos_por_id(ejecucion.version.grafo).get(ejecucion.nodo_actual)
            registro.respuesta(ejecucion, nodo, self.ahora)
        hacia = g.destino(ejecucion.version.grafo, desde or ejecucion.nodo_actual, salida)
        if hacia is None:
            self._cerrar(ejecucion, AutEjecucion.TERMINADA)
            return
        ejecucion.nodo_actual = hacia
        ejecucion.estado = AutEjecucion.EN_CURSO
        ejecucion.despertar_en = None
        self._correr(ejecucion)

    def _cerrar(self, ejecucion, estado, detalle=None, liberar=True):
        ejecucion.estado = estado
        ejecucion.despertar_en = None
        ejecucion.detalle = (detalle or '')[:300] or None
        if liberar:
            self._liberar_control(ejecucion.contacto)
        db.session.flush()

    def _liberar_control(self, contacto):
        """Devuelve la conversación a la app predeterminada si el motor la había tomado."""
        if not (contacto.variables or {}).get(CONTROL_TOMADO):
            return
        try:
            self.transporte.liberar_control(contacto.igsid)
        except ErrorDeEnvio:
            pass  # el control vence solo a las 24 h sin actividad
        contacto.variables = {k: v for k, v in contacto.variables.items() if k != CONTROL_TOMADO}

    def _correr(self, ejecucion, saltear=0):
        """Ejecuta nodos hasta llegar a una espera o al final. `saltear`: las partes del primer mensaje que ya
        salieron antes de que se cortara (`cortadas.py`)."""
        grafo = ejecucion.version.grafo
        nodos = g.nodos_por_id(grafo)
        for _ in range(MAX_PASOS):
            nodo = nodos.get(ejecucion.nodo_actual)
            if nodo is None:
                return self._cerrar(ejecucion, AutEjecucion.ERROR, f'El nodo {ejecucion.nodo_actual} no existe')
            tipo = nodo['tipo']
            etapas.al_entrar(self, ejecucion, nodo)
            if tipo == 'fin':
                return self._cerrar(ejecucion, AutEjecucion.TERMINADA)
            if tipo == 'mensaje':
                enviado, saltear = self._enviar(ejecucion, nodo, saltear), 0
                if not enviado:
                    return
                if nodo.get('botones') or nodo.get('espera') or g.preguntas_de(ejecucion.version.grafo, nodo['id']):
                    ejecucion.estado = AutEjecucion.ESPERANDO_RESPUESTA
                    minutos = (nodo.get('sin_respuesta') or {}).get('minutos')
                    ejecucion.despertar_en = self.ahora + timedelta(minutes=minutos) if minutos else None
                    db.session.flush()
                    return
                salida = 'siguiente'
            elif tipo == 'esperar':
                ejecucion.estado = AutEjecucion.ESPERANDO_TIEMPO
                ejecucion.despertar_en = self.ahora + timedelta(minutes=nodo['minutos'])
                db.session.flush()
                return
            elif tipo == 'condicion':
                salida = 'si' if reglas.cumple(ejecucion.contacto, nodo.get('reglas') or []) else 'no'
            else:  # accion
                self._aplicar(ejecucion, nodo.get('acciones') or [])
                salida = 'siguiente'
            hacia = g.destino(grafo, nodo['id'], salida)
            if hacia is None:
                return self._cerrar(ejecucion, AutEjecucion.TERMINADA)
            ejecucion.nodo_actual = hacia
        return self._cerrar(ejecucion, AutEjecucion.ERROR, f'Más de {MAX_PASOS} pasos sin esperar: ¿hay un ciclo?')

    # --- Nodos --------------------------------------------------------------------------------

    def _enviar(self, ejecucion, nodo, saltear=0):
        """Manda el mensaje del nodo. False si no se pudo: la deja cerrada, o en curso si Meta falló un momento."""
        contacto = ejecucion.contacto
        if not self.en_ventana(contacto) and not ejecucion.comentario_id:
            self._cerrar(ejecucion, AutEjecucion.VENTANA_VENCIDA, 'Pasaron más de 24 h desde el último mensaje del contacto')
            return False
        variables = {**(contacto.variables or {}), 'nombre': contacto.nombre or '', 'usuario': contacto.username or '',
                     'primer_nombre': (contacto.nombre or '').strip().split(' ')[0]}
        # Cada mensaje con la hora en que sale (las pausas de «escribiendo» corren entre uno y otro), no la del
        # arranque de la vuelta: si el lead contesta en el medio, el chat tiene que quedar en ese orden.
        demora = timedelta()
        nodo, variante = ab.elegir(nodo, contacto.id)  # la variante A/B que le toca (ADR-W628)
        if ejecucion.comentario_id:
            nodo = mensajes.en_uno(nodo, variables)
        partes = zip(mensajes.construir(nodo, variables, ejecucion.version_id), mensajes.pausas(nodo))
        for cuerpo, pausa in list(partes)[saltear:]:
            if pausa and not ejecucion.comentario_id:
                with self.soltar():
                    self.transporte.escribiendo(contacto.igsid, pausa)
                demora += timedelta(seconds=pausa)
            if ejecucion.comentario_id:
                # Respuesta privada al comentario: Instagram permite UNA; después hace falta que conteste.
                destinatario = {'comment_id': ejecucion.comentario_id}
                ejecucion.comentario_id = None
            else:
                destinatario = {'id': contacto.igsid}
            # Los links de agenda salen con la marca de la conversación (una copia: no toca la definición del flujo).
            cuerpo = marca_agenda.marcar(cuerpo, contacto)
            try:
                mid = self._enviar_con_control(contacto, destinatario, cuerpo)
            except ErrorDeEnvio as error:
                if error.temporal:  # queda en curso en este paso: lo retoma `cortadas.py` (ADR-W396)
                    ejecucion.detalle = f'Meta no respondió, se reintenta: {error}'[:300]
                    db.session.flush()
                    return False
                estado = AutEjecucion.VENTANA_VENCIDA if error.ventana_cerrada else AutEjecucion.ERROR
                self._cerrar(ejecucion, estado, f'Meta rechazó el mensaje: {error}')
                return False
            db.session.add(IgMensaje(contacto_id=contacto.id, mid=mid, direccion=IgMensaje.SALIENTE,
                                     origen=IgMensaje.MOTOR, texto=mensajes.texto_visible(cuerpo),
                                     contenido={**cuerpo, 'variante': variante} if variante else cuerpo,
                                     ejecucion_id=ejecucion.id, nodo_id=nodo['id'], enviado_en=self.ahora + demora))
            db.session.flush()
            demora += timedelta(milliseconds=1)  # sin pausa, igual quedan en el orden en que salieron
        registro.envio(ejecucion, nodo, self.ahora)
        return True

    def _enviar_con_control(self, contacto, destinatario, cuerpo):
        """Si la conversación es de otra app, toma el control una vez y reintenta. Vale también para la
        respuesta privada a un comentario: si el hilo es de ManyChat o Kommo, Meta la rechaza igual."""
        try:
            return self.transporte.enviar(destinatario, cuerpo)
        except ErrorDeEnvio as error:
            if not error.sin_control:
                raise
            if not self.transporte.tomar_control(contacto.igsid):
                raise
            self._guardar(contacto, {CONTROL_TOMADO: True})
            return self.transporte.enviar(destinatario, cuerpo)

    def _guardar(self, contacto, nuevas):
        contacto.variables = {**(contacto.variables or {}), **nuevas}

    def _aplicar(self, ejecucion, acciones):
        contacto = ejecucion.contacto
        for accion in acciones:
            tipo = accion['tipo']
            if tipo == 'variable':
                self._guardar(contacto, {accion['nombre']: accion.get('valor')})
            elif tipo == 'etapa':
                self._guardar(contacto, {'_etapa': accion.get('valor')})
                registro.etapa(ejecucion, accion.get('valor'))
            elif tipo == 'califica':
                self._guardar(contacto, {'_califica': bool(accion.get('valor'))})
                registro.calificar(ejecucion, bool(accion.get('valor')), self.ahora)
            elif tipo == 'pausar_bot':
                contacto.bot_pausado_hasta = self.ahora + timedelta(hours=accion.get('horas') or HORAS_DE_PAUSA)
