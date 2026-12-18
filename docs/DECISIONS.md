# Registro de decisiones — Work (NeurOPS)

> **Solo se agrega.** Una entrada por mejora o decisión de diseño de cualquier subsistema, tenga modelo en `docs/MODELO/` o no: contexto, decisión y consecuencias. El estado actual vive en el modelo (o en el código); acá queda por qué llegó a ser así.
> Una decisión tomada sobre un mockup entra con **Estado: propuesta**. Cuando se implementa, se agrega otra entrada que la nombra; la vieja no se toca.
> Numeración `ADR-W###`, aparte de los ADR de la Academia (`../academy/docs/DECISIONS.md`). Cuando una decisión depende de un ADR de la Academia, se lo nombra.
> Lo que se subió, día por día, sigue en `docs/bitacora/`. Un arreglo puntual no genera entrada.

---

## ADR-W001: Una sola puerta a Claude, con registro de uso
- **Fecha:** 2026-10-19 · **Subsistema:** Learnito · **Estado:** implementado
- **Contexto:** iba a haber varias funciones con IA y hacía falta saber quién gasta y cuánto sin depender de que cada una se acuerde de anotarlo.
- **Decisión:** `ClaudeService.create_message(feature, user_id, …)` es la única forma de llamar al SDK. Cada llamada, también las fallidas, deja una fila en `ai_usage` (tokens, costo, duración, request-id; sin el texto). Haiku 5.5 por defecto; un modelo sin precio cargado se rechaza.
- **Consecuencias:** el tope de gasto se aplica en un solo lugar. Resumen y llamadas en `/api/ai-usage`, solo admin y operator.

## ADR-W002: Learnito como copiloto de closers, en un modal global con dictado
- **Fecha:** 2026-10-19 · **Subsistema:** Learnito · **Estado:** implementado
- **Contexto:** idea de Mario del 19/10: un copiloto con IA para closers que vive en Work y lee la Academia.
- **Decisión:** acción del menú de sesión (fijada de fábrica a closers) que abre un modal encima de cualquier pantalla; la conversación vive en `LearnitoContext` y en `/copiloto`. Dictado con la Web Speech API del navegador. Siempre con el tema Learnation Modern.
- **Consecuencias:** la conversación no se guarda en la base (se pierde al recargar). Distinto de la Academia, que lo tiene como pantalla con conversaciones guardadas.

## ADR-W003: Herramientas de solo lectura del closer y tope por persona
- **Fecha:** 2026-10-19 · **Subsistema:** Learnito · **Estado:** implementado
- **Contexto:** el closer necesitaba datos reales (agendas, deuda) sin abrirle la base al modelo, y con gasto acotado.
- **Decisión:** tres herramientas (`mis_agendas`, `deuda_de`, `los_que_mas_deben`) que corren con la sesión del closer y los mismos servicios que sus pantallas, y devuelven texto corto. Historial solo con texto, 10 mensajes como máximo. Tope de US$ 8 por persona y mes; en pantalla, solo porcentajes.
- **Consecuencias:** el closer nunca ve datos de otro. El tope es por persona, no del equipo como en la Academia.

## ADR-W004: Motor de tablas de Work y agentes pares con la Academia
- **Fecha:** 2026-10-22 · **Subsistema:** Learnito · **Estado:** implementado
- **Contexto:** idea de Santiago del 21/10 (Academia, `LEARNITO_INVESTIGACION.md` §4.4, ADR-158 a 160): cada sistema responde lo suyo y los Learnito se piden datos entre sí, sin un cerebro central.
- **Decisión:** motor de tablas propio (`app/services/tablas/`) con el mismo formato de plan que `TablePlan` de la Academia, de solo lectura y con exclusiones (credenciales, chats, nómina; montos solo admin y director comercial). `POST /api/external/academy/agent/ask` responde catálogo y planes; `LearnationService.agent_ask` le pregunta a la Academia.
- **Consecuencias:** un plan sirve en los dos sistemas. Work todavía no responde preguntas libres por `agent/ask` (422).

## ADR-W005: Learnito de la dirección con el motor de tablas
- **Fecha:** 2026-10-22 · **Subsistema:** Learnito · **Estado:** implementado
- **Contexto:** la dirección (admin, operaciones, director comercial) quería números de Work y de la Academia en el mismo chat.
- **Decisión:** kit por rol en `app/api/copiloto.py`: la dirección recibe `fuentes_de_datos` y `calcular_tabla` sobre `work` o `academia`, con los mismos nombres que en la Academia, y hasta 6 vueltas. Claude arma el plan y el sistema dueño del dato calcula.
- **Consecuencias:** el closer sigue con sus tres herramientas. Las sugerencias del chat siguen siendo las del closer para todos (pendiente).

## ADR-W006: Datos con regla de negocio (`s.`) y habilidades
- **Fecha:** 2026-10-22 · **Subsistema:** Learnito · **Estado:** implementado
- **Contexto:** preguntas como "¿quién debe?" dependen de reglas que no están en ninguna columna, y las preguntas frecuentes no tenían por qué pagar un plan nuevo cada vez.
- **Decisión:** el motor suma datos `s.` calculados en lote (`s.estado_pago` con `regla_estado`, la misma de la Academia; deuda, cuotas, estado de agenda). Habilidades: recetas con nombre escritas en código (`cobranza_en_riesgo`, `estado_de_pagos`, `ventas_por_periodo`, `agendas_por_estado`) que Learnito usa con `usar_habilidad`.
- **Consecuencias:** las habilidades las escribe un desarrollador; el banco de preguntas de la Academia lo llena el equipo. Son dos caminos distintos para lo mismo (ver paridad en `docs/MODELO/LEARNITO.md` §8).

## ADR-W007: Catálogo con la forma de la Academia y modelo de documentación compartido
- **Fecha:** 2026-10-23 · **Subsistema:** Learnito · **Estado:** implementado
- **Contexto:** Learnito de Work leía el catálogo de la Academia con una forma y devolvía el suyo con otra; y Work no tenía documentación de modelo como la Academia.
- **Decisión:** `agent/ask` devuelve el catálogo con la forma de la Academia. Se adopta el modelo de documentación de la Academia: `docs/MODELO/` (presente), este registro (pasado) y la bitácora (lo subido). Learnito es el primer subsistema documentado, con su tabla de paridad.
- **Consecuencias:** cada mejora de Learnito actualiza `docs/MODELO/LEARNITO.md` y suma una entrada acá en el mismo commit (`.agents/rules/modelo.md`).

## ADR-W008: Diccionario de datos y su buscador
- **Fecha:** 2026-10-23 · **Subsistema:** Learnito, motor de tablas · **Estado:** implementado
- **Contexto:** la Academia sumó un diccionario de todo su sistema de datos y un buscador por capas (sus ADR-172 y 173), porque Learnito no sabía qué significaba cada columna ni cada palabra del equipo. En Work pasaba lo mismo: cada dato decía "Columna status de appointments".
- **Decisión:** `diccionario.json`, con el mismo formato que el de la Academia: 95 tablas, 71 calculados `d.` y 216 conceptos. Lo armaron cuatro agentes por dominio leyendo el código que escribe cada valor y el perfil real de los datos. El motor lo lee en las descripciones, en los calculados y en la condición `{"concepto": clave}`. `buscar_datos` (`buscar.py`) está en Learnito y en `agent/ask`. De paso: una condición sin dato ya no deja el resultado en cero.
- **Validación:** en el servidor de prueba los 71 calculados corren y los 216 conceptos se cuentan sin errores. En 12 preguntas del equipo, el concepto correcto queda primero en 9.
- **Qué se pierde (nombrado):**
  - La búsqueda es por coincidencia de palabras: sin sinónimos que no estén escritos.
  - Varios calculados copian en SQL una regla de Python (tipo de pago, deuda por venta), con diferencias que quedan en sus notas.
  - "Agenda con venta" cruza por cliente o persona, porque `sales.appointment_id` está vacío.
  - La Academia todavía no responde `buscar_datos`.
- **Consecuencias:** Modelo vivo: `docs/MODELO/TABLAS.md` (nuevo) y `LEARNITO.md` §4 a 8. Falta la Pregunta directa (el servidor arma el plan con el concepto, como el ADR-175 de la Academia), que es el bloque siguiente.

## ADR-W009: Learnito para todo el equipo, con alcance por rol, acciones y gráficos
- **Fecha:** 2026-10-24 · **Subsistema:** Learnito, motor de tablas · **Estado:** implementado
- **Contexto:** desde la etapa 3 de la Academia (su ADR-188) la dirección le pregunta al cerebro de Learnito de la Academia; los closers seguían con un copiloto propio y el resto del equipo no tenía datos. Decisiones de Santiago del 24/10: todo el equipo (no solo los closers), cada uno con "lo suyo y el ranking", dos acciones (comentario en un cliente y aviso a alguien) y borrar el copiloto viejo al pasar. Su ADR-190.
- **Decisión:**
  1. **Alcance en el motor** (`tablas/alcance.py`, aplicado en `motor.run`): la dirección ve todo; el resto, sus filas (donde figura o de personas con las que tuvo una agenda) y las mediciones del equipo, salvo las que agrupan por un dato personal. Los clientes y expedientes del conector, igual. Los datos de la Academia, solo la dirección. La Academia por `agent/ask` es un sistema de confianza (`alcance_completo`).
  2. **El conector suma** las tres herramientas del closer, `proponer_accion` con `comentario` (`client_comments`) y `aviso` (`notifications`), y `card` (el gráfico de un plan que agrupa o mide).
  3. **El chat es uno solo**, con el cerebro, para todos los roles menos fulfillment (`copiloto_required`). Se suma `/learnito/confirmar`. La pantalla dibuja los gráficos con CSS (`Grafico.jsx`) y la tarjeta de la acción.
  4. **Se borra** el copiloto local: `/api/copiloto/mensaje` y `/uso`, el sistema y el ciclo de herramientas, el tope de `ai_usage` para Learnito, `copiloto_datos.INSTRUCCIONES` y el modo local de la pantalla.
- **Validación:** tests del alcance (un closer lista lo suyo y ve el ranking de todos; agrupar por cliente mide solo lo suyo), de las acciones (propuesta sin escribir, confirmación del autor, cliente ajeno rechazado) y del chat; suite completa (3.786) en verde salvo tres que ya fallaban antes en el último commit: `test_las_objeciones_se_leen_en_una_sola_consulta`, `test_la_confirmacion_traduce_los_slugs_a_etiquetas` y `test_las_etapas_de_confirmacion_son_las_de_la_columna`.
- **Qué se pierde (nombrado):**
  - **El tope por persona de Work** (`ai_usage`): ahora cuenta el de la Academia (US$ 8 por persona, US$ 20 para Work). Lo gastado antes en `ai_usage` queda.
  - **La referencia diaria** de la barra de uso: queda la línea del mes.
  - **Un closer ya no ve los datos de la Academia** por agentes pares (antes tampoco los veía; ahora queda escrito).
  - **El aviso** no pasa por `comment_notifications` (la campanita de comentarios de la ficha): va a `notifications`.
  - Las herramientas del closer se ofrecen a todos los roles (el cerebro guarda una sola lista por sistema); a quien no es closer le responden vacío.
- **Consecuencias:** `docs/MODELO/LEARNITO.md` reescrito y `TABLAS.md` §1b.

## ADR-W010: Tope por conversación y calificar las anteriores para abrir otra
- **Fecha:** 2026-10-24 · **Subsistema:** Learnito · **Estado:** implementado
- **Contexto:** pedido de Santiago para el motor general de Learnito (ADR-191 de la Academia): cada conversación hasta 5 centavos, una barra de uso por conversación que al llenarse traba el cuadro, y calificar las anteriores para abrir otra.
- **Decisión:** las reglas las aplica la Academia. Work pasa sus códigos (`conversacion_agotada`, `calificar_pendientes` con `pendientes`), suma `GET /api/copiloto/learnito/pendientes` y la pantalla muestra la barra de la conversación (`UsoMensual`) y la lista de pendientes con sus tres botones (`Pendientes` en `LearnitoChat`).
- **Qué se pierde (nombrado):** no se puede abrir otra conversación sin calificar las anteriores, ni para una pregunta suelta.

## ADR-W011: Los ejemplos del cerebro, de Work
- **Fecha:** 2026-10-24 · **Subsistema:** Learnito · **Estado:** implementado
- **Contexto:** el cerebro de la Academia tenía sus ejemplos escritos para la Academia (alumnos, entregas, el Pulso) y Work los recibía igual (su ADR-192).
- **Decisión:** el conector responde `examples` con `EJEMPLOS`: presentación en Work, ejemplos del repartidor con clientes, agendas, show up, señas y closers, y para el planificador los conceptos y un glosario (show up, cierre, agrupar por el nombre del closer). Sin material ni temas del programa.
- **Qué se pierde (nombrado):** si el cerebro suma una clave, Work la recibe neutra hasta que se escriba la suya.

## ADR-W012: "@" en el chat y acciones simples sin IA
- **Fecha:** 2026-10-24 · **Subsistema:** Learnito · **Estado:** implementado
- **Contexto:** el chat de Work no tenía "@" y cada comentario o aviso pasaba por la IA (ADR-194 de la Academia).
- **Decisión:** `mentions` en el conector y `GET /api/copiloto/learnito/personas` (sus clientes con el alcance de quien busca y la gente activa, quien empieza con lo escrito primero); `ACCIONES_SIMPLES` en la operación `actions` y en `GET /api/copiloto/learnito/acciones`; `propose_action` acepta `persona_id` y `equipo_id`. En la pantalla, `menciones.js` (qué se está escribiendo, qué se inserta y cómo viaja) y el redactor con la lista, "Nombrar" para un texto seleccionado y el menú "/".
- **Qué se pierde (nombrado):** un "/" al principio que coincide con una acción ya no es texto libre; las frases que reconocen las acciones son una lista fija.

## ADR-W013: Reportar una venta en 6 pantallas, con la venta nueva separada del pago
- **Fecha:** 2026-10-28 · **Subsistema:** Reporte de la llamada (ficha, `arbolResultado*.js` y `TabResultado.jsx`) · **Estado:** propuesta
- **Contexto:** reportar la venta de un alumno nuevo con cuotas lleva 20 pantallas. Cobrar una cuota usa el mismo camino que una venta nueva: «Cuota» es una opción más de «¿Cómo paga?», al lado de Completo, Parcial, Seña, Renovación y Upsell, y el closer vuelve a confirmar datos, programa y tipo de pago. Se piden datos que ya no se usan (documento, examen). Pedido de Santiago del 28/10.
- **Decisión:** mockup en `docs/mockups/reportar_venta.html`; el flujo de hoy, para comparar, en `docs/mockups/reportar_venta_hoy.html`.
  1. **Dos caminos.** En la venta directa la primera pregunta es «¿Qué estás registrando?»: una venta nueva o un pago de algo que ya compró. Desde la llamada, «Sí, cerró» es siempre una venta nueva. «Cuota» sale de «¿Cómo paga?».
  2. **Venta nueva:** confirmar datos, programa, cómo paga, la plata (precio, cobrado hoy, medio de pago y a qué cuenta si fue transferencia), plan de cuotas (solo si queda saldo: cantidad, día y cronograma juntos) y referidos (pregunta y contactos juntos). Son 6 pantallas con cuotas y 5 si paga todo.
  3. **Confirmar datos** es una sola pantalla con lo que trae la agenda. El correo va destacado porque con él se crea o renueva la suscripción de la Academia; ahí mismo están «Darle acceso» (prendido por defecto) y hasta cuándo.
  4. **Pago:** elegir la cuota pendiente (o un pago suelto del saldo) y después monto y medio de pago. Son 3 pantallas, sin repetir datos del cliente, programa ni tipo.
  5. **Lo que deja de ser pantalla:** documento y examen se sacan, porque el backend ya los acepta vacíos. «Así viene este cliente» pasa a un aviso en «¿Cómo paga?». La fecha, «en la llamada», el estado y las notas vienen puestos (hoy, sí, Completada) y se cambian en un bloque «Detalles» de la revisión.
- **Qué se pierde (nombrado):**
  - El documento de identidad y el examen dejan de cargarse en ventas nuevas.
  - La fecha y el estado ya no se confirman uno por uno: si el closer no abre «Detalles», quedan los valores por defecto.
- **Consecuencias:** al implementarlo hay que revisar el envío del pago. Hoy un pago viaja como una venta de tipo «Cuota» (`arbolResultado.payload.js`), y el camino «Pago» tiene que armar ese mismo envío sin las preguntas de venta.

## ADR-W014: Una sola forma de cargar una venta o un pago (implementa ADR-W013)
- **Fecha:** 2026-10-28 · **Subsistema:** Reporte de la llamada, Acciones, triage · **Estado:** implementado
- **Contexto:** además de las 20 pantallas del ADR-W013, había cinco formularios en uso y tres sin uso para cargar una venta o un pago. Una venta por fuera se cargaba en Resultado; un cobro de cuota, en Resultado o en Acciones (`SubVistaPago`), con dos formularios para lo mismo; el low ticket del triage tenía sus tres pantallas. Pedido de Santiago del 28/10: «vamos a unificarlo».
- **Decisión:**
  1. **El árbol de Resultado es el formulario único**, con los dos caminos del ADR-W013 (`esNueva` / `esPago` en `arbolResultado.venta.js`). Preguntas nuevas: `que_registra`, `venta_datos`, `venta_montos` (con el medio), `venta_plan`, `pago_que`, `pago_monto`. Se borran las 18 de antes (nombre, Instagram, email, teléfono, documento, closer, estado del cliente, renovación, medio, transferencia, cuota, cantidad, modo, día, fechas, examen, fecha, estado, notas, academia, acceso hasta).
  2. **`venta_detalles` es una pregunta fija** (`fija: true`): arranca contestada (`estadoInicial`), va primera en `PREGUNTAS` para que cambiar de rama no la borre, «Anterior» la saltea y se edita en la revisión con el editor en línea.
  3. **Acciones › «Registrar pago»** abre Resultado ya en el camino del pago (`irA('resultado', { vender: 'pago' })`). Se borran `SubVistaPago` y la acción `registrar_pago`.
  4. **Triage:** el low ticket se carga en una pantalla («¿Cuánto pagó y por dónde?»), con la misma forma que el pago del closer. Sigue guardando por `reportar_triage`, que también cambia el estado del triage.
  5. **«Agregar pago» del historial queda aparte:** corrige el registro sin avisos. Solo cambia su texto, que manda a cobrar en Acciones.
  6. **Se borra lo que no se usaba:** `CloserDeckPage`, `QuickSaleModal`, `NewSaleModal`, `POST /closer/sales` y `CloserService.register_sale` / `trigger_sale_automation` (guardaban por fuera de `_declarar` y de la hoja).
- **Qué se pierde (nombrado):**
  - El «Comentario del cobro» (`segundo_pago`): viaja vacío; lo que haga falta va en Notas.
  - La pantalla «Así viene este cliente»: queda como ayuda en «¿Cómo paga?» («Ya pagó X de este programa»).
  - Instagram deja de ser obligatorio en la venta (sigue frenando si es de relleno o de un closer).
  - Tests borrados por la regla de tests rotos: `arbolResultado.venta.test.js`, `arbolResultado.revision.test.js`, `TabResultado.test.jsx` y dos de `arbolResultado.test.js`.
- **Consecuencias:** el payload a `POST /ficha/<id>/venta` no cambia de forma: un pago sigue viajando como venta de tipo Cuota con `cuota_cobrada`, y el acceso a la Academia solo sale de una venta nueva.

## ADR-W015: Toda cifra se abre en la lista de lo que la suma (`VerRegistros`)
- **Fecha:** 2026-10-28 · **Subsistema:** Componentes estándar y Marketing · **Estado:** implementado (primer uso: KPIs de la tabla de anuncios)
- **Contexto:** en Marketing, Analizar y Revisar las cifras no cuadraban entre sí (agendas del mes: 150, 209 y 223) y la explicación estaba en un texto de ayuda. Pedido de Kerwin del 28/10: que el origen de cada número se vea, con la lista de registros detrás de la cifra como en Closing.
- **Decisión:** componente estándar `VerRegistros` + hook `useVerRegistros()` (`components/standard/VerRegistros.jsx`). La pantalla llama `abrir({ titulo, subtitulo, contenido })` y pone `panel` una vez; el contenido es una `ListaConfigurable`. Se abre como panel lateral o ventana central, la persona alterna y se recuerda (`localStorage` `ui_registros_modo`). `Kpi` suma `onSelect` (la tarjeta pasa a ser botón); las tarjetas de Marketing, que tienen su propio `Kpi`, ponen el ojo de Closing (`onVer`). Se monta dentro del `.dc-shell` para que la lista conserve sus clases.
- **Alcance de esta entrega:** el marco y los 4 KPIs de la tabla de anuncios, que abren las filas que los suman. Los registros a nivel persona (agendas, ventas) y el resto de las pantallas siguen en las tareas de Leadership «Vistas estándar y datos trazables».
- **Qué se pierde (nombrado):** la lista de un KPI de la tabla de anuncios muestra palabras clave (con su aporte), no todavía las personas.

## ADR-W022: Los rituales de cada workshop viven en Leadership y siguen la fecha y hora del taller
- **Fecha:** 2026-10-28 · **Subsistema:** Workshop (Próximos) y Learnation Leadership · **Estado:** implementado en local; falta configurar producción
- **Contexto:** los talleres se planifican y se mueven de día y de hora (hoy el del 26/10 quedó el 29/10), pero los rituales de Leadership son semanales y de hora fija («Preparar workshop», jue/vie/sáb 16:00): no pueden depender de la fecha de un taller. Pedido de Kerwin: mensaje al grupo 2 días antes; mensaje y broadcast 1 día antes; recordatorios desde 5 h antes el mismo día; registrar en Work lo ocurrido; y aviso en su computadora 30 y 5 min antes de cada acción.
- **Decisión:** (elegida con Kerwin entre dos opciones por pregunta)
  1. **Tareas, no rituales.** Un ritual de Leadership no tiene fecha; una tarea sí (`due_date` + `start_time`). Work crea siete tareas por taller en el proyecto «Workshops · rituales» (sin subproyectos).
  2. **Sincroniza Work, al guardar** (`leadership_rituales_service`, en un hilo para no demorar el guardado) con el token de Kerwin en variables de Railway, detrás del interruptor `LEADERSHIP_SYNC=1`. Se descartó correr la sincronización en la PC: era más simple de configurar, pero tardaba hasta el siguiente ciclo y solo corría con la PC encendida.
  3. **Sin estado propio:** cada tarea lleva `[work-ws:<id del taller>:<clave>]` en la primera línea de la descripción y la sincronización compara lo que Leadership tiene con lo que el taller pide (crear / mover / reabrir si cambió la hora / quitar las abiertas). Es idempotente: repetirla, o que se corte a medias, no duplica nada. No hay migración.
  4. **Horizonte de 10 días** más un cron diario; con 26 semanas programadas serían cientos de tareas. Una tarea cuya hora ya pasó no se crea (taller agendado con poco margen).
  5. **Avisos como notificación de Windows** (`scripts/avisos_leadership.ps1`, tarea programada cada minuto) y no la extensión de Chrome: funciona con Chrome cerrado y no toca el repo de Leadership. Lee las mismas tareas de Leadership y compara con el reloj de la PC.
- **Horas:** 2 y 1 día antes a las 10:00 (broadcast 10:30); el mismo día −5 h, −2 h y −30 min; registro +2 h. Se calculan en `LEADERSHIP_TZ` (America/Caracas) porque Leadership guarda la hora de reloj sin zona; si Kerwin viaja, se cambia esa variable y la zona de Windows.
- **Qué se pierde (nombrado):** no hay vuelta Leadership → Work (marcar «registrar datos» no depende de que Work tenga los datos); los avisos solo llegan con la PC encendida; el ritual fijo «Preparar workshop» sigue duplicando los mensajes hasta que Kerwin decida quitarlos.
- **Consecuencias:** mover un taller cambia las tareas en segundos; el token de Leadership pasa a ser un secreto de producción de Work.


## ADR-W050: La cifra sola y su cuenta en un tooltip (`CifraConCuenta`), y las listas de Workshop
- **Fecha:** 2026-10-28 · **Subsistema:** Componentes estándar, Workshop y Analizar · **Estado:** implementado
- **Contexto:** Kerwin pidió que todo porcentaje, costo y ROAS diga «N de M» como Closing, sin texto explicativo, y que cada parte abra su lista (ADR-W015). En Marketing ya existía `CifraConCuenta` dentro de una carpeta de pantalla.
- **Decisión:** `CifraConCuenta` es un componente estándar. Muestra solo la cifra; el «N de M» sale en un tooltip que se dibuja en el `.dc-shell` con `position:fixed`, y cada parte abre la lista que la suma (`onVer(metrica, titulo)`). Workshop gana `GET /workshop/registros` (mismo código que `calcular_prefill`) y el Resumen pasa a ocho tarjetas con New Cash y Cash total y sus dos ROAS del mismo peso. Los números que se cargan por taller abren una lista taller por taller.
- **Qué se pierde (nombrado):** en el Resumen, New Cash (base del ticket, con la primera cuota) puede ser mayor que Cash total (sin cuotas): los dos salen de columnas de `workshop_events` con definiciones distintas, y unificarlos pide decidir si las cuotas suman al cash del taller. En Analizar el denominador de cada tasa se lee pero no abre lista (faltan sus destinos en Revisar). Los pasos manuales del embudo (WhatsApp, asistencia a la clase, pitch, formulario) no tienen personas detrás. El simulador de Planificar son proyecciones: no tiene registros.
- **Consecuencias:** una cifra nueva con razón usa `CifraConCuenta` con `cuenta {a, b}`; el tooltip ya no es navegable con Tab (sus partes se tocan con el mouse; la cifra misma abre el numerador con teclado). `todos/CifraConCuenta.jsx` queda como re-export hasta que `TablaAnuncios.jsx` importe del estándar.

## ADR-W018: Cada vista recuerda lo último que usó la persona (`useEstadoGuardado`, `useParamsGuardados`)
- **Fecha:** 2026-10-28 · **Subsistema:** Marketing y Workshop (norma para todas las pantallas) · **Estado:** implementado en Marketing y Workshop
- **Contexto:** en Marketing los filtros vivían en `useState` y se perdían al recargar o cambiar de pestaña; cada hook de preferencias (`useModoVista`, `useColumnasVisibles`, `useVistaDeColumnas`) guardaba a su manera y por navegador, y uno escribía en `localStorage` dentro de un updater de `setState`. Pedido de Kerwin y de Gabriela del 28/10.
- **Decisión:**
  1. `useEstadoGuardado(clave, inicial, { normalizar, heredar })`: estado objeto, por usuario (la clave lleva el id de la sesión), escrito en un efecto. Lo leído se mezcla sobre `inicial` y `normalizar` limpia lo de otra versión.
  2. `useParamsGuardados(clave, claves)`: lo que ya vive en la URL (pestaña, período, vista) se restaura solo si se entra sin ninguno de esos parámetros; la URL manda. Una pantalla usa un solo hook con todas las claves de su URL.
  3. Las pantallas nuevas lo usan en vez de `useState` para filtros y vistas.
- **Qué se pierde (nombrado):** lo que ya estaba guardado por navegador (`mk_rendimiento_columnas`) se hereda una sola vez; `useModoVista` y `useColumnasVisibles` siguen por navegador hasta migrarlos. Un link sin parámetros ya no abre «lo de siempre», sino lo último que esa persona usó.
- **Consecuencias:** quedan por migrar las demás pantallas (una tarea por pantalla, tarea 845 de Leadership). En simulación cada identidad simulada tiene sus propias preferencias.

## ADR-W019: Las agendas de Marketing se cuentan por fecha de alta o de reunión, con una sola cuenta (`conteo_agendas_service`)
- **Fecha:** 2026-10-28 · **Subsistema:** Marketing y Analizar · **Estado:** implementado
- **Contexto:** octubre 01–28 daba 148 + 61 agendas en Marketing (fecha de alta), 223 en Closing/Analizar (fecha de reunión) y 150 en Revisar «Vigentes». Además Analizar mostraba dos show up distintos (63,9% en la tarjeta, 35,4% en el embudo).
- **Decisión:** selector «Contar por: fecha de alta / fecha de reunión» en las pantallas de Marketing que cuentan agendas, recordado. Una sola función en backend (`conteo_agendas_service`): alta = libro de agendas, una por persona; reunión = las filas de Closing (`ComercialService.agendas`, con descartadas), show up por lead. Cada agenda es de Setting, Workshop u Otras (pestaña nueva), así que las tres suman el total. Costos y ROAS usan siempre fecha de alta (lo que Meta gastó genera agendas al darse de alta) y lo dicen en el tooltip. El embudo de Analizar muestra el show up de la tarjeta con su cuenta.
- **Qué se pierde (nombrado):** con reunión, la tarjeta de agendas y el costo por agenda ya no comparten base (el tooltip lo dice); la tabla de palabras clave sigue contando por alta. Revisar sigue calculando el show up por llamada (79 de 123), no por lead (78 de 122).
- **Consecuencias:** la cifra y su lista salen de las mismas filas (`/registros?base=`); hay una cuarta lista (`agendas_alta`) para el denominador de los costos.

## ADR-W020: Segmentos A/B/C/D en Marketing y en los dashboards de setters y closers
- **Fecha:** 2026-10-28 · **Subsistema:** Marketing, dashboard comercial · **Estado:** implementado (sin costo por lead por segmento)
- **Contexto:** Thalamus ya calcula y guarda el segmento del lead ([plan_segmentos_triage.md](plan_segmentos_triage.md)), pero ningún tablero lo mostraba. Pedido de Gabriela (28/10): leads A por funnel, costo por lead A/B/C/D y países en Marketing; agendas del mes por segmento (setting) y show up y cierre por segmento (closing), con filtro. Las ~120 agendas de octubre del flujo viejo (Calendly/n8n) no tienen segmento.
- **Decisión:**
  1. **Una sola regla de lectura** (`segmentos_lectura.py`): segmento de la agenda más reciente de la persona; si no, el de su cliente; si no, «sin segmento». «Sin segmento» es un grupo más, así los cinco suman el total.
  2. **Reparto de las cifras que ya existían, no cuentas nuevas:** la matriz de Marketing (`segmentos_marketing_service`) parte las mismas personas, cobros y leads que `fuentes_service`; el panel del dashboard (`segmentos_comercial`) parte las mismas filas de `ComercialService`. Cada cifra abre su lista (`VerRegistros`, ADR-W015) con una columna de segmento.
  3. **Dónde vive:** vista «Segmentos» de Todos (la comparación Setting vs Workshop), panel «Segmentos» en Analizar de setters y closers, y faceta «Segmento» en Revisar. El filtro (`segmento=A,B` en la API, `seg=` en la URL del dashboard) acota los KPIs del closer, las listas y el panel.
  4. **La matriz se pide aparte** (`?segmentos=1` del tablero): suma ~3 s y solo la usa su vista.
- **Qué se pierde (nombrado):**
  - **Costo por lead por segmento:** no se calcula. Meta no conoce el segmento y repartir el gasto es una decisión de negocio abierta (Leadership 839): prorratear el gasto por la mezcla de segmentos, o gasto de la fuente ÷ leads del segmento.
  - **Leads de Workshop por segmento:** son clics anónimos al grupo de WhatsApp, no hay formulario; solo se ve el total.
  - **Países:** el pedido de Gabriela los nombra; no están en esta entrega.
  - El filtro de segmento no acota lo que sale del reporte diario del setter (viene de ManyChat, sin segmento) ni las deudas por cobrar.
- **Consecuencias:** las agendas viejas siguen en «sin segmento» hasta que Kerwin confirme el backfill (`scripts/backfill_segmentos.py`, Leadership 840). Los leads de Setting de la matriz son los de la tabla de Marketing (personas que escribieron una palabra clave); quien nunca llenó el formulario es «sin segmento», por eso ese grupo concentra casi todos esos leads.

## ADR-W021: Segmentos cortados por closer, fuente u origen, con período de comparación y filtro de segmento en las demás vistas
- **Fecha:** 2026-10-28 · **Subsistema:** Marketing, dashboard comercial · **Estado:** implementado
- **Contexto:** Kerwin (28/10): en Segmentos, en Marketing y en Closing, faltaba agrupar por closer y por fuente, comparar con otro período y personalizar la vista; y poder filtrar por segmento en las demás vistas para decidir qué grupos entran en el análisis. La matriz de ADR-W020 solo partía por fuente (Setting y Workshop) y el filtro solo vivía en Analizar.
- **Decisión:**
  1. **Hechos y una sola cuenta.** `segmentos_marketing_service` arma los hechos del período (agendas, cobros, leads, cada uno con segmento, fuente, origen y closer) y la celda, la comparación y la lista salen de `PERTENECE`: la lista suma exacto la celda. En Closing, `_clave_de(corte)` hace lo mismo con las filas de `ComercialService`. El corte y la comparación comparten `segmentos_cortes`.
  2. **Cortes:** Marketing por fuente (con Otras), origen (setter, VSL, Momentum, Referido…), closer o ninguno; Closing por closer, setter, fuente u origen. Origen de Workshop = uno solo. Se ven como una tabla por grupo o como cruce grupo × segmento de una cifra.
  3. **Comparación:** las mismas opciones del VS de Analizar (`rango_comparado`): en Closing es el VS del header; en Marketing un selector propio (`vs`, `vd`, `vh`). La diferencia (absoluta y %, en puntos para las tasas) la calcula el backend y cada «antes N» abre la lista del período comparado.
  4. **Filtro de segmento:** lo aplica siempre el backend, también al total y a las diferencias (antes lo rehacía la pantalla). Disponible en Todos (Resumen, Métrica por métrica), Otras, Analizar y Revisar, recordado por usuario con el período (`mk_todos_url`, `mk_otras_url`, `cm_segmento`). Con un segmento elegido, el tablero de Marketing cuenta por fecha de alta y pone el gasto, los costos y el ROAS en «—» (`acotar_fuentes`).
  5. **Personalización barata:** columnas visibles, cifra y orden del cruce, pestaña de fuente y corte, todo en `useEstadoGuardado` (ADR-W018).
  6. La matriz sale de su propio endpoint (`/marketing/anuncios/segmentos`) y los hechos se recuerdan 45 s: cambiar de corte o de filtro no rehace la cuenta de ~3 s. `?segmentos=1` del tablero se quitó.
- **Qué se pierde (nombrado):**
  - **No admiten el filtro y lo dicen en pantalla:** Gasto en Meta y la tabla de palabras clave de Setting (el gasto no conoce al lead), Workshop por taller (leads = clics anónimos), el reporte diario del setter (ManyChat), Comparativas y Variabilidad.
  - **Leads en el corte por closer:** un lead todavía no tiene closer, así que quedan en «—».
  - **Origen de un cobro:** es el detalle de su procedencia (el setter, En vivo/Grabación → Workshop, VSL…); no siempre coincide con el nombre libre de la fuente de la agenda del mismo cliente.
  - La matriz sigue contando solo por fecha de alta (pendiente de ADR-W020 sin decidir).
- **Consecuencias:** Marketing y Closing leen la misma forma de respuesta (`grupos`, `cuentas`, `previo`/`delta`); un corte nuevo se agrega en un solo lugar de cada servicio. Costo por lead por segmento sigue pendiente (Leadership 839).

## ADR-W016: Fulfillment en cuatro bloques: suscripción, avance, seguimiento del equipo y uso (implementa la propuesta de `fulfillment_propuesta.html`)
- **Fecha:** 2026-10-28 · **Subsistema:** Ficha del lead (pestaña Fulfillment) y Academia · **Estado:** implementado
- **Contexto:** la pestaña ponía de protagonista «lo que pagó» (el producto en la Academia) y, debajo, «comentarios del equipo». Pero lo que da el acceso es la suscripción de Work (una entidad propia, vinculada a la venta), y el equipo de la Academia no trabaja con comentarios: trabaja con objetivos, acciones con respuesta y protocolos (`../academy/docs/MODELO/SEGUIMIENTOS.md`). El closer necesita cuatro cosas: el estado de la suscripción, el avance (sobre todo las sesiones), el seguimiento del equipo y el uso.
- **Decisión:**
  1. **Suscripción:** producto, hasta cuándo (anillo de días), qué la abrió o extendió, si la Academia la tiene igual (lo que contestó hoy contra la fecha de Work) y sus acciones: Prórroga, Corregir mail, Quitar y, si la Academia no la tiene igual, **Reenviar a la Academia** (`POST /ficha/<id>/academia/reenviar`: asigna el producto con la fecha de Work, sin cambiar la suscripción). El historial queda dentro, cerrado. Se ve aunque la Academia no conteste.
  2. **Avance:** el recorrido de sesiones (hechas, próxima con su estado y fecha, Momentum que da el closer) contra los 30 días.
  3. **Seguimiento del equipo:** objetivos abiertos con ámbito, quién lo lleva, protocolo y próximo paso (pendiente, vencido o en observación); últimos registros: acciones con si respondió, observaciones y victorias. Solo lectura.
  4. **Uso:** la franja del Pulso, días activos (14 y 30), horas, entregas, la tira de 14 días y la bitácora de lo que hace, con filtros.
  - 2 a 4 salen del expediente de la Academia, que suma `recorrido`, `seguimiento` y `uso` (ADR-202 de la Academia), en un pedido aparte: `GET /ficha/seguimiento-academia`. La venta (`VentasWork`) queda debajo, al costado de la suscripción; las métricas del resumen de la Academia, la cuenta y los otros accesos, al final y cerrados.
- **Qué se pierde (nombrado):**
  - Desde Work no se registra un seguimiento ni se abre el caso en Contacto: los closers no tienen acceso a Contacto y están fuera de los protocolos. Si hace falta, es otra decisión con la Academia.
  - «Corregir la fecha» y «Agendar la renovación» del mockup no están: la fecha la mueven la venta y la prórroga, y la renovación se agenda como siempre.
  - Las métricas del resumen (pomodoros, racha, aprobación…) dejan de estar a la vista: van cerradas al final.
- **Consecuencias:** Comunicación sigue mezclando los comentarios de la Academia con las notas (`useComentariosAcademia`). Se borraron `TabFulfillment.test.jsx` y `SuscripcionWork.test.jsx`, que probaban la estructura anterior.


## ADR-W023: Eliminar un lead de prueba entero desde la ficha, solo sin plata ni suscripción

- **Estado:** implementada (28/10/2026).
- **Contexto:** la ficha solo borraba UNA agenda (Historial › Agendas, o «Eliminar lead» de Confirmación, que también es la agenda). Los leads y agendas de prueba seguían existiendo: el cliente, su persona, su fila del libro de agendas y su conversación siguen contando en Marketing, Revisar y los embudos. Kerwin: «no puedo eliminar leads y agendas de testeo».
- **Decisión:** una papelera en la cabecera de la ficha (`BorrarLead`, permiso `eliminar_lead`, solo la dirección) que llama a `DELETE /api/ficha/<agenda>/lead` (`lead_prueba_service.eliminar`). Borra todas las agendas del cliente (con su evento de Google y su registro de eventos), sus respuestas, su fila del libro (`financial_agendas`), su registro de eventos por persona, avisos, registros públicos, conversaciones de Instagram y registros de taller, el cliente y, si ningún otro cliente es suyo, la persona. Se niega, con el motivo, si el lead tiene pagos, ventas, plan de cuotas o suscripción.
- **Qué se pierde:** no hay deshacer. No hay una marca de «prueba»: la regla es «sin plata ni suscripción», así que un lead real sin cobros también se puede borrar (solo la dirección, con confirmación que dice qué se lleva). Borrar solo una agenda sigue en el Historial.
- **Consecuencias:** `permisos.eliminar_lead` entra en la lista de la ficha (`estadoFicha.PERMISOS`) para que el modo solo lectura también lo apague. Si una agenda falla a mitad, lo ya borrado de sus agendas no se deshace (cada una confirma por su cuenta); el resto se revierte.

## ADR-W024: El humo sin parpadeo: degradés baratos siempre y un modo quieto que se activa solo

- **Estado:** implementada (29/10/2026).
- **Contexto:** el humo del tablero comercial y de Tálamus eran círculos con `filter:blur` de 30 a 90 px y `mix-blend-mode`, movidos sin parar y repetidos en cada tarjeta, KPI, barra y dock. En una compu que no da, se repintaba a saltos y se veía como un parpadeo: agobia la vista y es un riesgo para quien tiene epilepsia fotosensible.
- **Decisión:** (1) siempre, cada nube es un degradé radial ya difuso, sin blur ni mezcla de capas y solo con `transform` y `opacity` (como ya hacía la reserva pública); (2) `efectos.js` pone `data-efectos="bajo"` en `<html>` si la compu tiene 2 núcleos o menos o 2 GB o menos, si pide menos movimiento, si lo elige la persona (`?efectos=bajo`) o si una medición de ~70 cuadros (a los 1,5, 8 y 20 s de cargar) da menos de ~40 por segundo (o un 20% de cuadros de más de 40 ms). Cubre las dos formas del humo: `.humo` y `.ui-aura` (las tarjetas y paneles estándar, que son casi todas las de Tálamus: la primera versión solo cubría la primera y no arregló el parpadeo); en ese modo no hay nubes que se muevan, solo un fondo suave y quieto. Lo medido se recuerda 14 días; `?efectos=normal` lo vuelve a la medición.
- **Qué se pierde:** el humo se ve un poco menos intenso y sin la mezcla de capas del tema claro; en las compus lentas es un fondo fijo. La medición corre una vez por visita sin la pestaña oculta y puede equivocarse con un pico de carga.
- **Consecuencias:** un `.humo` nuevo debe tener el contenedor `.humo` y los cuatro `<i>`; el modo bajo solo cubre `.dc-shell`, `.thalamus` y `.talent` (otras animaciones infinitas, como el fondo del ingreso, no se tocaron).


## ADR-W033: «De dónde vino lo cobrado» sale de las fuentes y el Cash total dice cuánto es de ventas anteriores

- **Estado:** implementada (29/10/2026). Leadership 850 y 869.
- **Contexto:** «De dónde vino lo cobrado» repartía el cobro por tipo de pago (procedencia de Finanzas: upsells y renovaciones a «Fulfillment») y las tarjetas por origen del cliente (`fuentes_service`). Para el mismo Workshop daba $6.164 contra $6.693 de Cash total (últimos 30 días): los $529 eran una renovación que el panel mandaba a Fulfillment. Aparte, el ROAS Total de Workshop cambiaba según el período (6,09x en octubre, 8,2x en los últimos 30 días, sin error: el período cambia qué cuotas entran) y no se veía qué parte era de ventas del período: en octubre, $2.643 de los $4.143 son de ventas anteriores, y el ROAS New Cash es 1,02x.
- **Decisión:** (1) el panel se arma con Setting, Workshop y Otras de `datos.fuentes`, así que suman el total cobrado y la fila de Workshop es el Cash total de su tarjeta; cada fila abre su lista de Cash total. (2) `cash_anterior` (cobros de clientes sin venta nueva en el período) sale en la tarjeta Cash total y en ROAS Total, con la misma regla que la lista. (3) No cambia la definición de ningún ROAS: siguen los dos, con el mismo peso (decisión del 28/10).
- **Qué se pierde:** el panel ya no abre Revisar › Ventas ni separa «Setting sin palabra clave», VSL y Fulfillment como filas (las de Otras van en el detalle). Revisar › Ventas conserva la procedencia por tipo de pago, así que su Workshop no coincide con el Cash total de Marketing. Con un segmento elegido no hay `cash_anterior`. Una seña de alguien sin venta nueva cuenta como «anterior».
- **Consecuencias:** `cobrado_fuera` salió del tablero. Kerwin decidió (29/10) dejar los dos ROAS sin titular. Queda abierto que Workshop › Resumen usa otro «ROAS Total» (cohorte del taller): ver `pendientes_santi.md`.

## ADR-W034: Workshop se entiende en un dibujo: «Del anuncio al cobro», color por origen y listas en el detalle
- **Fecha:** 2026-10-29 · **Subsistema:** Workshop (Resumen, Talleres) y `VerRegistros` · **Estado:** implementado en local
- **Contexto:** tarea 851 de Leadership (pedido de Kerwin: que la vista de Workshop se entienda gráficamente, sin leer, con la lista detrás de cada dato). El Resumen tenía ocho tarjetas y una tabla de porcentajes contra la meta, pero ningún dibujo que uniera 4.279 leads, 286 agendas y 18 ventas; el detalle de un taller dibujaba el embudo sin abrir ninguna lista; la tarjeta de un taller decía CPL, agendas, costo por agenda y CAC en una frase, y los ROAS explicaban su fórmula con texto.
- **Decisión:**
  1. **«Del anuncio al cobro»** (`resumen/RecorridoResumen.jsx`) entre las tarjetas y la salud del embudo: el `FlujoEmbudo` con los mismos nueve pasos y la misma base de cada porcentaje que la Salud del embudo y el detalle del taller (`pasosEmbudo`), así una píldora dice lo mismo que la tabla; debajo, las agendas partidas (asistieron, no asistieron, sin reporte, otras) y lo invertido contra New Cash y Cash total con su ROAS. Cada barra y cada tramo abre la lista que lo suma (`useRegistrosWorkshop`).
  2. **El color dice el origen del número** (`ORIGEN` en `talleres/formato.js`): Meta (leads e inversión), Taller (lo que carga o sincroniza el taller: WhatsApp, clase, pitch, formulario) y Personas (agendas, asistencia a la llamada, ventas, cobros). Lo usan el Resumen, las barras de cada tarjeta y el detalle.
  3. **La tarjeta de un taller** pasa de una frase a una segunda fila de cuatro cajas (CPL, agendas, CPA, CAC), cada cifra con su cuenta o su lista. Las tarjetas de ROAS del Resumen dicen el veredicto («Rentable») en el color del número, no la fórmula.
  4. **El detalle de un taller** abre la lista de ESTE taller desde cada barra del embudo y desde Inversión, Cash cobrado y CAC. `VerRegistros` se monta en el último velo abierto (`.dc-shell.scrim`) para no quedar debajo de la hoja (z-index 170 contra 95).
- **Qué se pierde (nombrado):** el Resumen pasa de entrar en una pantalla a dos (el recorrido suma ~350 px antes de la salud del embudo). Los tramos «No asistieron», «Sin reporte» y «Otras» de las agendas abren una lista más ancha que su número (Citas con resultado o todas las agendas): no hay una lista por estado en `GET /workshop/registros`. «Ganancia» del detalle no tiene lista (es una resta).
- **Consecuencias:** un paso nuevo del embudo necesita su entrada en `ORIGEN_DE_PASO` (si no, cae en «Taller»). En el Resumen, la píldora de «Asistieron» (62%) es sobre las citas con resultado y el tramo de agendas (43%) sobre todas las agendas: dos bases distintas, cada una con su tooltip.

## ADR-W035: El Cash total de un taller contiene a su New Cash, y cada ROAS dice sobre qué base se calculó

- **Estado:** implementada (29/10/2026). Leadership 934 y 935.
- **Contexto:** Workshop › Resumen con los 4 talleres de octubre daba ROAS Total 0,9x contra ROAS New Cash 1,06x, imposible porque el total contiene a la venta nueva. Causa: `cash_collected` sumaba los pagos de la cohorte (ventas nuevas y señas) y `cash_ventas` (New Cash, base del ticket) además la primera cuota de cada venta, que `ticket_service` busca en la base y `_es_venta_valida` deja fuera. Con más cuotas que señas el New Cash superaba al total (3/10: $200 contra $500; 26/9: $800 contra $1.250; 5/9: $583 contra $1.650). Aparte, «ROAS Total» de Todos (6,05x: $4.143 cobrados ÷ $685 gastados) y el de Workshop (0,9x) son cuentas distintas con el mismo nombre (ADR-W033).
- **Decisión:** (1) `cash_collected` = ventas nuevas + señas + primeras cuotas que suman a las ventas (`ticket_service.ticket_y_cuotas`, una sola búsqueda de cuotas): el Cash total es el New Cash más las señas, y su lista (`cash_total`) incluye esas cuotas; (2) las dos tarjetas de ROAS llevan un ícono de base (calendario = cobrado del período, taller = cohorte de los talleres) con su cuenta en un tooltip de una línea y la cifra abre la lista del numerador; (3) Marketing dice cuánto del cobrado es de ventas anteriores con su propia lista (`cash_anterior`); (4) un puente numérico entre los dos ROAS de Workshop (tres pasos que suman exacto) en Todos › Resumen y en Workshop › Anuncios de Meta.
- **Qué se pierde:** el «Cash total» del taller ya no es «solo lo cobrado por pagos de venta nueva y señas»: ahora trae cuotas de las ventas del taller aunque se cobren después. Los talleres ya guardados conservan la cuenta vieja hasta el recálculo (`scripts/resync_workshop_events.py`). El puente solo se arma con el período de Marketing y los talleres que caen en él (sin segmento elegido).
- **Consecuencias:** `cash_collected` cambia en todo lo que lo usa (ROAS, ganancia, Neto, correlaciones, comparativas de talleres). Las dos cuentas siguen siendo distintas (período de cobro contra cohorte): lo que se garantiza es que cada una lleva su base visible y que, dentro de cada una, Total ≥ New Cash.

## ADR-W037: Una sola definición de lead y de gasto en Marketing, con las cuentas escritas una vez

- **Estado:** implementada en local (29/10/2026). Leadership 868, 831, 832, 866 y 834.
- **Contexto:** el mismo período de 30 días daba 2.448 / 2.397 / 2.647 leads según la pestaña y $3.366 / $3.342 / $4.279 / $4.270 de gasto; en Workshop «lead» es un clic al grupo de WhatsApp (Todos) o la columna Leads de Meta (Resumen), en Setting una entrada por palabra clave. Además las cuentas estaban escritas tres veces (`anuncios_service.metricas`, `fuentes_service.metricas_de_fuente`, `metricas.js` y las razones de `comparacion.js`).
- **Decisión:** (1) `marketing_formulas.FORMULAS`: cada cuenta (porcentajes, costos, ROAS, ticket, CAC) es un renglón; el backend lo aplica y la API lo manda en `tablero.formulas` para que la pantalla sume con la misma (`formulas.js`). (2) El gasto de una palabra clave es solo el de anuncios del embudo Setting: tabla = tarjeta Setting = `gasto_por_embudo`; lo de otros embudos con una palabra clave en el nombre va a «sin atribuir». (3) Entrantes muestra el lead de Marketing (entradas) y cuántas personas son, con una columna que dice cuánto aporta cada una. (4) Un ícono (`MarcaDeBase`: entradas, clics, Leads de Meta) dice qué es el lead en cada cifra donde Setting y Workshop se ponen lado a lado. (5) Se separan costo por venta (÷ pagos) y CAC (÷ personas que compraron), y se suma el ingreso por venta (New Cash ÷ pagos).
- **Qué se pierde:** el Ventas de Palabras clave ya no muestra «cobrado» debajo (sigue en la columna y en el ROAS); un anuncio de Contratación con una palabra clave en el nombre ($23,69 en el período) deja de sumarse a esa palabra. El CAC por personas todavía no coincide con el «CAC» de Workshop › Resumen cuando una persona paga dos veces el mismo mes (ahí las ventas ya son personas).
- **Consecuencias:** `metricas.test.js` carga sus cuentas con `usarFormulas`; cualquier lugar nuevo que calcule un costo debe agregar un renglón a `FORMULAS` en vez de dividir. Quedan distintas, y rotuladas: lead (3 cosas), inversión por taller contra gasto del período, y el cobrado de la tabla de palabras clave contra el Cash total de la tarjeta.

## ADR-W036: Todos › Métrica por métrica y Segmentos: desplegables para el detalle, pestañas solo para cambiar de tema
- **Fecha:** 2026-10-29 · **Subsistema:** Marketing › Todos (`MetricaPorMetrica`, `SegmentosVista`) y componentes estándar · **Estado:** implementado en local. Leadership 936 y 937.
- **Contexto:** Kerwin probó la versión integrada: los cuadritos rosa y azul sueltos en la cabecera de «Métrica por métrica» no decían nada (ahí van los nombres), el color estaba en filas, cifras y barras, y las dos vistas pedían mucho scroll (la primera con una pestaña por grupo; Segmentos con cuatro grupos de pestañas, dos filas de chips y una tabla de 560 px por grupo).
- **Decisión:**
  1. **`Accordion` estándar** (`components/standard/Accordion.jsx`): lista de items `{ key, title, meta, color, children, open }`; con el item cerrado, `meta` deja ver sus cifras; lo abierto lo recuerda la pantalla (`useEstadoGuardado`).
  2. **Métrica por métrica:** Embudo, Plata y Costos son desplegables (cerrados dicen cuántas filas gana cada fuente); la cabecera de columna escribe «Setting» y «Workshop» en su color; las cifras van neutras y solo la que gana toma el color de su fuente; filas de una línea (la pista de 4 px al lado de la cifra, la aclaración en un tooltip). El sistema «cifra con color y nombre en tooltip» queda para las tarjetas KPI.
  3. **Segmentos:** los bloques son una lista (`todos/bloquesSegmentos.jsx`, `BLOQUES`): sumar o sacar una función agrega o quita un desplegable. Hoy: Qué mostrar (columnas y grupos), Cruce y una tabla por grupo (con más de 4 grupos, juntas en «Tabla por grupo»). «Agrupar por» pasa de pestañas a `Select` y «Ver como» desaparece: cruce y tablas conviven. Las pestañas quedan para la fuente.
- **Qué se pierde (nombrado):** la tabla de cada grupo ya no está a la vista al entrar (primero el cruce; un clic abre la tabla). El estado guardado `disposicion` deja de usarse. Los filtros «Todo/Embudo/Plata/Costos» no existen: se cierran los grupos que no interesan. «Volumen» ya no se escribe en las filas sin ganador.
- **Consecuencias:** `TodosPage.test.jsx` («Métrica por métrica corona…») busca el texto «Volumen» y la pestaña «Costos»: hay que actualizarlo. Los desplegables de Segmentos de Analizar (Closing) no se tocaron.

## ADR-W038: El puente entre los dos ROAS se lee sin tooltips y vive en un desplegable cerrado
- **Fecha:** 2026-10-29 · **Subsistema:** Marketing › Todos y Workshop › Anuncios de Meta (`PuenteRoas`) · **Estado:** implementado en local. Leadership 942.
- **Contexto:** Kerwin no entendió la franja «5,37x → −3,42x ventas anteriores → −0,84x solo talleres → −0,20x más inversión → 0,90x» ni leyendo los tooltips: los extremos no tenían nombre y cada paso era una etiqueta de dos palabras. Ocupaba el centro del Resumen y mezclaba una cuenta con dos significados de «ROAS».
- **Decisión:** el puente pasa a un `Accordion` cerrado, «¿Por qué difieren los dos ROAS?», que cerrado deja ver sus dos cifras. Abierto, una cuenta de renglones (cifra · qué es · de cuánto): «Todos · cobrado del período ÷ gasto del período», «cuotas de meses anteriores», «cobrado fuera de estos talleres», «gasto de los talleres» y «= Workshop · N talleres». Restas en rojo con «−», sumas en verde con «+». Cada cifra mostrada es el ROAS redondeado de su tramo y cada resta es la diferencia de los redondeados, para que la suma se vea exacta.
- **Qué se pierde:** una resta mostrada puede diferir en 0,01x de la exacta (−3,43x en vez de −3,42x). Se pierden las marcas de base de los extremos (los nombres ya están escritos) y el tooltip de cada paso (su cuenta está en el renglón).
- **Consecuencias:** `calculoPuente.js` no cambia. Si en el futuro el puente sigue sin leerse en pocas palabras, se saca del Resumen y queda solo en el tooltip del ROAS Total.

## ADR-W039: El puente entre los dos ROAS sale del Resumen de Todos y queda en el tooltip del ROAS Total
- **Fecha:** 2026-10-29 · **Subsistema:** Marketing › Todos (`ResumenTodos`, `PuenteRoas`) y `CifraConCuenta` · **Estado:** implementado en local. Leadership 942 (seguimiento). Reemplaza el lugar de ADR-W038.
- **Contexto:** con el puente ya legible en un desplegable, Kerwin pidió sacar la tarjeta del Resumen y mostrar la cuenta en el tooltip de la cifra.
- **Decisión:** `CifraConCuenta` suma `detalle` (un nodo bajo la cuenta, separado por una línea). La cifra Workshop del ROAS Total lo usa con `CuentaDelPuente` en versión compacta. El rótulo del primer paso pasa de «cuotas de meses anteriores» a «cobros de ventas anteriores», porque `cash_anterior` incluye cuotas, upsells, renovaciones y señas de clientes sin venta nueva en el período. Workshop › Anuncios de Meta conserva el desplegable.
- **Qué se pierde:** la cuenta ya no está a la vista: hay que pasar el mouse por el 5.37x. En pantallas táctiles el tooltip depende del foco.
- **Consecuencias:** `usePuente` y `CuentaDelPuente` se exportan de `PuenteRoas.jsx`; el catálogo de `ui-builder` documenta `detalle`.

## ADR-W040: Se retira el puente entre los dos ROAS
- **Fecha:** 2026-10-29 · **Subsistema:** Marketing › Todos y Workshop › Anuncios de Meta · **Estado:** implementado en local. Leadership 942 (cierre). Reemplaza ADR-W038 y W031 en lo que dicen del puente.
- **Contexto:** Kerwin no necesitaba el puente: le bastaba entender qué mide cada ROAS. El de Todos es lo cobrado del período ÷ el gasto del período (caja del mes, 64% de ventas anteriores en la copia local); el de cada taller, lo que cobraron sus agendas ÷ su gasto. Lo explicará él en la reunión.
- **Decisión:** se borran `PuenteRoas.jsx`, `calculoPuente.js`, su CSS y la prop `detalle` de `CifraConCuenta` (sin otros usos). El rótulo de la marca de base y los tooltips de cada ROAS siguen diciendo sobre qué base se calculó.
- **Qué se pierde:** la cuenta paso a paso entre 5.37x y 1.21x. Queda sin unificar la definición de New Cash (Todos: pago de la venta nueva; Workshop: venta + primera cuota a menos de un mes).
- **Consecuencias:** el pendiente de unificar New Cash o de renombrar el ROAS de Todos como «caja del mes» queda como decisión de Kerwin.

## ADR-W025: El dinero decide el par de segmentos (A/B o C/D) y el ruteo es solo por dinero

- **Estado:** implementada (29/10/2026).
- **Contexto:** con los puntos de §8.10 (`plan_segmentos_triage.md`), quien no invierte llegaba como mucho a C, pero quien invierte podía caer en C o D por el resto de las respuestas (residente, ENARM, necesita apoyo). Para el workshop del 29/10, Santi simplificó el embudo: el que tiene dinero va a closers y el que no, al triage. No se descarta a nadie salvo el estudiante que no invierte (`mk-academy`, página de gracias).
- **Decisión:** `segmento.dinero` (`{q, ops}`: la pregunta de inversión y las opciones de $200 o más) en el formulario `dg6gukz9emx`. Con dinero el segmento es A (puntos ≥ a) o B; sin dinero, C (puntos ≥ c) o D. Sin respuesta de inversión se usan los cortes de siempre. El ruteo pasa a dos reglas por la inversión: `con-dinero` → «Segmentos A y B» (Jean Carlo y Marlon, máxima disponibilidad) y `sin-dinero` → Triage con la Sesión diagnóstica. Versión `2026-12.2`.
- **Qué se pierde:** el corte B/C por puntos deja de existir: un inversor con todo lo demás en contra queda B, y un no inversor con todo a favor queda C. Los A/B históricos (versiones anteriores) no se recalculan solos.
- **Consecuencias:** el segmento que se ve en la ficha y en Discord coincide con a dónde fue el lead. Python (`nucleo/segmento.py`, `normalizar.py`) y JS (`core/segmento.js`, `core/normalizar.js`) quedan iguales.

## ADR-W026: Aviso a Discord del lead que no terminó de agendar, a los 5 minutos

- **Estado:** implementada (29/10/2026).
- **Contexto:** los leads que dejan sus datos en un link de Tálamus y no agendan quedaban en `sched_intentos` (Stats) sin que nadie se enterara a tiempo. Santi pidió que a los 5 minutos llegue a Discord y etiquete al setter, para que lo rescate.
- **Decisión:** un job del scheduler (`abandonos.avisar_abandonos`, cada minuto, solo el líder) busca intentos `incompleta` sin moverse hace 5 minutos (y no más de 2 horas) y sin `avisado_en`. Manda la tarjeta de siempre con el tipo «No terminó de agendar»: nombre, WhatsApp, respuestas, segmento y hasta dónde llegó, y etiqueta al setter del link. Sin setter no etiqueta a nadie, y con un setter sin ID de Discord va @everyone, como el resto de los avisos. Un solo aviso por intento. Webhook `DISCORD_ABANDONOS_WEBHOOK`; sin esa variable, el de agendas. `sched_intentos` suma `pais` (para el WhatsApp con su prefijo) y `avisado_en`.
- **Qué se pierde:** si el lead vuelve y abandona de nuevo, no hay segundo aviso. Si Discord falla, ese aviso no se reintenta (se marca antes de mandar, para no repetirlo cada minuto). Los intentos anteriores al deploy no tienen país: el WhatsApp sale con el prefijo de Bolivia.
- **Consecuencias:** los avisos salen aunque el lead agende a los 6 minutos. Para ese entonces el setter ya lo vio, y la agenda nueva llega con su propio aviso.

## ADR-W028: Los leads y la inversión de Meta de cada taller, por hora (del fin del anterior al fin de este)

- **Estado:** implementada (29/10/2026), sin probar contra la cuenta real de Meta.
- **Contexto:** el taller de hoy mostraba «181 de 111 leads» (WhatsApp sobre Leads de Meta). La ventana era por día (del día siguiente al taller anterior hasta el día de este, completos), pero el link del grupo de WhatsApp cambia al terminar cada taller: lo que llega esa noche ya es del siguiente, y lo que llega después de este taller también. La ventana por día perdía la noche del anterior y contaba de más la de este.
- **Decisión:** `MetaGastoHorario` (`meta_gastos_horarios`) guarda el gasto, impresiones, clics y leads por anuncio y hora (UTC), solo de las campañas con anuncios de embudo `workshop`, con el desglose `hourly_stats_aggregated_by_advertiser_time_zone` (`meta_ads_horas`, después de cada sincronización diaria). `workshop_meta_service.franjas` da a cada taller `[fin del anterior, su fin)` con fin = inicio + `DURACION_HORAS` (2), a la hora más cercana. Aplica a leads, inversión, CPM y CPC (`meta_*` del evento) y al desglose de anuncios. Solo si el taller y el anterior tienen `inicio_at` y todo el gasto diario de los anuncios de workshop de esa franja tiene sus horas (`meta_ads_horas.cubre`); si no, sigue la ventana por día.
- **Qué se pierde:** el corte es de 2 h fijas, no la hora real en que se cambió el link. La franja termina 2 h después de empezar este taller (y no al empezar) para que las 2 horas del vivo no queden sin taller; Kerwin había hablado de cortar al inicio. Los talleres sin hora cargada o sin horas traídas siguen por día, así que el historial mezcla los dos criterios, y la inversión de cada taller cambia respecto de lo cargado a mano. Falta traer las horas de los talleres viejos (Sincronizar 180 días).
- **Consecuencias:** cambiar la hora de un taller recalcula la inversión de Meta de él y de sus vecinos. Un fallo del pedido por hora se registra y no tumba la sincronización diaria. No cierra la diferencia con el grupo: orgánico, DMs, anuncios de otro embudo y personas sin píxel siguen fuera de «Leads de Meta».

## ADR-W027: La ventana «N días» cuenta solo días con lugar, y se abren días antes de desbordar a otro grupo

- **Estado:** implementada (29/10/2026).
- **Contexto:** con la agendada masiva del workshop, Jean Carlo y Marlon se llenaron hasta el sábado. Un evento de «4 días» terminaba ofreciendo solo los 6 horarios del lunes, o directamente desbordaba al Grupo 4 (Mario), que Santi no quería para A/B. Santi: «un día lleno no debería contar para el límite de días, y uno con 1 o 2 espacios está virtualmente lleno».
- **Decisión:** `asignacion` (Python y JS) cuenta la ventana en días con `MIN_HORARIOS_DIA` (3) o más horarios del grupo del lead, en la zona del equipo. Si tiene menos de N, abre un día más por vez (hasta `DIAS_EXTRA_MAX`, 14) **sin desbordar** (`sin_desborde`). Recién si el grupo no tiene ningún horario en todos esos días, desborda como antes y, si tampoco hay nadie, sigue abriendo días. Los días con 1 o 2 horarios se siguen ofreciendo, solo que no cuentan.
- **Qué se pierde:** el lead puede ver horarios más lejos en lugar de uno más cercano con un closer de otro grupo. En Setting, un A/B que antes caía en Mario el viernes ahora ve a Jean Carlo desde el lunes. Cada asignación calcula hasta 15 veces más (sin consultas nuevas a Google).
- **Consecuencias:** el desborde a otro grupo queda como último recurso. Los eventos en modo «rango» o «siempre» no cambian.

## ADR-W029: En la venta nueva, los datos que ya tenemos se confirman de un vistazo

- **Estado:** implementada (30/10/2026).
- **Contexto:** muchos errores del reporte de venta venían de closers que volvían a cargar datos que ya teníamos (nombre, correo, Instagram, teléfono). Tarea de Santi en Leadership: «Confirmar en una sola pregunta los datos que ya tenemos».
- **Decisión:** en «Confirmá sus datos» (`venta_datos`), los campos marcados `confirmar` que llegan precargados de la agenda y siguen igual se muestran en una tarjeta (`ConfirmarDatos.jsx`) con lo que trae la agenda y el aviso del correo del acceso. «Corregir» abre los campos. Si falta un dato, o el correo no es válido, ese campo se pide como antes. La fecha de inicio, el acceso a la Academia y la comisión siguen en la misma pantalla.
- **Qué se pierde:** el closer ya no ve cada campo como input: para cambiar algo tiene que tocar «Corregir». Un dato precargado mal escrito puede pasar si no lo lee.
- **Consecuencias:** sin cambios en el payload ni en el backend; la revisión final sigue mostrando todos los datos.

## ADR-W041: El corte de A baja a 3 puntos (segmentación 2026-12.3)

- **Fecha:** 2026-10-30 · **Subsistema:** Segmentos A/B/C/D (formulario `dg6gukz9emx`) · **Estado:** implementado en producción.
- **Contexto:** en Marketing › Segmentos de octubre, A no vendía y B parecía vender más. Con jun–oct (421 leads con dinero, 58 compras a 60 días, `scripts/ajuste_segmentos.py`), A compraba 20,4% y B 11,5%: A funcionaba, pero B mezclaba los de 2 y 3 puntos (compran ~16%, casi como A) con los de 1 o menos (6%).
- **Decisión:** `segmento.a` de 4 a 3 en el formulario vivo (solo ese campo, con `guardar_doc(parcial=True)`), versión `2026-12.3`, y `backfill_segmentos.py --apply --force` sobre todas las agendas y clientes. Con los mismos datos: A 207 leads, 18,4% de compra, $169 por lead; B 214, 9,3%, $67 (antes 1,8 veces, ahora 2).
- **Qué se pierde:** A deja de ser el ~25% de los que invierten y pasa a ser la mitad; cae un poco su tasa (20,4% → 18,4%). El ruteo no cambia: A y B van al mismo grupo desde ADR-W025.
- **Consecuencias:** `scripts/segmentos_formulario.py` queda con el corte nuevo y avisa que su ruteo por segmento está viejo (no correrlo con --apply sin actualizarlo). En el Setting de octubre casi no se nota (A pasa de 16 a 17 agendas): sus compradores de B tienen pocos puntos. Pendiente aparte: el cierre de Segmentos divide pagos del período por asistencias de las agendas del período (poblaciones distintas).

## ADR-W042: Dirección ve el triage en su propia sección, con las cifras clicables

- **Fecha:** 2026-10-30 · **Subsistema:** Triage (Dirección Comercial) · **Estado:** implementada en local, sin desplegar.
- **Contexto:** el triage ya reporta con la forma del closer y `GET /api/triage/metricas` ya servía a la dirección (`triage_metricas_required`), pero ninguna pantalla de Dirección lo mostraba: solo lo veía cada triage en su espacio. Kerwin no podía ver las métricas de Dari y Juliana. Tarea de Leadership 1013.
- **Decisión:** sección «Triage» en el dock de Dirección Comercial (`TriageDireccion.jsx`, solo para quien puede reportar), con su propio período (hoy, 7, 30 días), selector de persona y comparación por persona. Reutiliza `embudo`, `lowTicket` y `Reporte` de `TriageMetricas.jsx`. Cada tarjeta y cada barra filtra la lista de leads que compone el número (criterios en `triageFiltros.js`) y cada lead abre su ficha. El backend suma `confirmada` a cada lead para que «Confirmadas» también abra su lista, con el mismo criterio que la cuenta (`_confirmada`).
- **Qué se pierde:** el período de la sección no sigue al selector del tablero (es propio, como Simulador y Finanzas); `DashboardComercial.jsx` ya pasaba de 500 líneas y sigue creciendo en 5.
- **Consecuencias:** los criterios de `triageFiltros.js` y los de `triage_service._sumar` tienen que dar el mismo número; si uno cambia, el otro también. Pendiente: corte día por día (Leadership 1019).

## ADR-W043: Los abandonos del formulario son del triage, no del setter

- **Fecha:** 2026-10-30 · **Subsistema:** Agendas 2.0 / Triage · **Estado:** implementada en local, sin desplegar.
- **Contexto:** quien no termina de agendar queda en `sched_intentos` sin agenda (el triage trabaja con agendas) y, desde ADR-W026, a los 5 minutos avisa a Discord y etiqueta a su setter. Kerwin (30/10) quiere que el triage los contacte primero. Son menos de 2 por día (29 en 18 días en la copia local). Leadership 1018.
- **Decisión:** (1) el aviso de abandono etiqueta a las triage activas (`ETIQUETA['abandono'] = ('triage',)`); las que no tienen ID de Discord se saltean y solo si ninguna lo tiene va `@everyone`; el setter sigue en la tarjeta como origen. (2) Sección «Abandonos» en el dock del triage: los incompletos de las últimas 48 h con WhatsApp y los estados `contactado` / `no_contesta` (`sched_intentos.contacto_estado`, `contacto_por_id`, `contacto_en`; migración `a6c8e0b2d4f6`). Marcar un contacto no mueve `actualizado_en`. Cuando el lead agenda, su intento se borra y sale de la lista. (3) Un panel «Abandonos del formulario» en las métricas del triage y en la sección de Dirección, por fecha en que dejó sus datos.
- **Qué se pierde:** el setter ya no recibe la etiqueta del abandono de su link. Los abandonos que agendan después desaparecen de las métricas (su intento se borra), así que el panel cuenta los que siguen sin agendar. No hay un lead en el mazo del triage: sin agenda no hay ficha.
- **Consecuencias:** sin `discord_id` cargado en Dari y Juliana el aviso sale con `@everyone`. El ruteo C/D al triage no cambia (ADR-W025).

## ADR-W044: Las métricas del triage se cortan día por día, en la zona de quien mira

- **Fecha:** 2026-10-30 · **Subsistema:** Triage (métricas) · **Estado:** implementada en local, sin desplegar. Completa la ADR-W042 (Leadership 1019).
- **Contexto:** `triage_service.metricas` solo daba el total del período y Kerwin pidió ver agendas y confirmaciones por día.
- **Decisión:** la respuesta suma `por_dia`: un renglón por día y por persona con las mismas cuentas de `_sumar`. El día se corta con la zona de quien mira (`zona_del_usuario`), no la del servidor. La pantalla (`diasDe`, `PorDia` en `TriageMetricas.jsx`) suma los renglones de todas o se queda con una persona, y solo se muestra con más de un día.
- **Qué se pierde:** los días sin agendas no salen como fila. Cada día cuenta las llamadas que caen en él por su hora, no las que se agendaron ese día.
- **Consecuencias:** `por_dia` y `por_persona` suman lo mismo que `total`; si `_sumar` cambia, cambian los tres.

## ADR-W045: El chat de la ficha avisa escribiendo «@» y eligiendo a la persona

- **Fecha:** 2026-10-30 · **Subsistema:** Ficha del lead (Comunicación) · **Estado:** implementada en local, sin desplegar. Leadership 1014.
- **Contexto:** para avisar a alguien de una nota había una fila de botones con todo el equipo («Notificar a»), lejos de lo que se escribe. Kerwin pidió mencionar con `@` y elegir a la persona, para que el chat por lead sirva para compartir leads.
- **Decisión:** `CampoConMenciones.jsx`: al escribir `@` se abre la lista del equipo (la de `comunicacion.equipo`), se filtra con lo que sigue y se elige con ↑ ↓ Enter/Tab o con el mouse; queda «@Nombre» en el texto. Al enviar, `notificar` lleva a quienes sigan nombrados. La lista va en el flujo, no flotando, porque el cuerpo de la ficha recorta lo que sobresale. Las menciones se resaltan en el hilo con los «notificados» que ya devolvía el backend. Reusa `disparador`/`insertar`/`plano` del `@` de Learnito (`pages/copiloto/menciones.js`).
- **Qué se pierde:** la fila «Notificar a»: ya no se avisa a alguien sin nombrarlo en el texto. Un nombre repetido o con la misma raíz se elige de la lista.
- **Consecuencias:** sin cambios en el backend (`notificar` ya existía). Base de «Compartidos conmigo» (Leadership 1015).

## ADR-W046: Reprogramar elige a la persona y solo ofrece horarios libres, en la hora de quien reprograma y la del lead

- **Fecha:** 2026-10-30 · **Subsistema:** Agendas 2.0 / Ficha (Confirmación › Reprogramar) · **Estado:** implementada en local, sin desplegar. Leadership 986 a 989.
- **Contexto:** `SubReprogramar` pedía una fecha y una hora de una lista fija, sin mirar la disponibilidad, y no dejaba pasar la llamada a otra persona (de triage a closer o entre closers). El lead se veía solo en la zona de quien reprograma. Los choques se descubrían al guardar. Kerwin pidió ver el calendario de la persona, las dos zonas y poder cambiar de persona.
- **Decisión:** `GET /ficha/<id>/reprogramar/opciones?persona_id=` devuelve las personas que atienden (closers y triage con horario en Team), sus horarios libres de 14 días (`a_triage.horarios_de`: horario de Team, agendas y Google; la duración es la sesión de su rol: diagnóstica o de closing), la zona del lead (por su teléfono) y las zonas a elegir. `POST /ficha/<id>/reprogramar` con `inicio` (ISO con zona), `persona_id` y `motivo` obligatorio sigue el camino de «Reagendado» (`process_agenda`): la vieja queda cerrada con quien la tenía y la nueva nace con quien la recibe, con su duración y su margen (`closer_destino_id`), y el horario se vuelve a comprobar al guardar. La pantalla muestra los horarios en la zona de quien reprograma y, al elegir, también en la del lead (editable). Sin `inicio` sigue el camino viejo (`fecha`).
- **Qué se pierde:** ya no se escribe una hora a mano: solo se ofrecen horarios libres. Si no hay horarios en 14 días hay que elegir a otra persona.
- **Consecuencias:** la agenda nueva cuenta para quien la recibe (embudo, `reagenda_de`), no para quien la tenía. El evento de Google se mueve por el camino de siempre (se borra el viejo y se crea el nuevo): falta probarlo en staging.

## ADR-W047: «Compartidos»: el lead en el que te nombran con @ te aparece en tu dock

- **Fecha:** 2026-10-30 · **Subsistema:** Avisos / Ficha (Comunicación) · **Estado:** implementada en local, sin desplegar. Completa la ADR-W045 (Leadership 1015).
- **Contexto:** Kerwin quiere que, si escribe a alguien sobre un lead en su chat, ese lead le aparezca a la persona en su dashboard aunque no sea suyo, para que conteste.
- **Decisión:** `GET /api/avisos/compartidos` (`avisos_service.compartidos`): los avisos `nota` dirigidos a un grupo (los que crea la mención con `@`; los automáticos al setter o al rol no cuentan), una fila por lead, con quién escribió, el texto, la fecha y si hay algo sin leer. `CompartidosConmigo.jsx` los lista en una sección «Compartidos» del dock del closer, del triage (`CloserWorkflowPage`) y del setter (`SetterEspacioPage`); el punto del dock cuenta los nuevos. Un lead abre su ficha con `soloLectura` en la pestaña Comunicación: la única acción es la nota, y abrirla marca el aviso como leído.
- **Qué se pierde:** quien es nombrado ve el lead entero (formulario, historial) aunque no sea suyo. Solo cuentan las menciones de los últimos 90 días (la ventana de los avisos). No está en el dock de Dirección Comercial.
- **Consecuencias:** sin tablas ni columnas nuevas.

## ADR-W048: Triage es el tercer interruptor de Dirección y su tablero sigue el diseño de Claude Design

- **Fecha:** 2026-10-30 · **Subsistema:** Triage (Dirección Comercial) · **Estado:** implementada en local, sin desplegar. Reemplaza la ubicación y la presentación de la ADR-W042.
- **Contexto:** la sección «Triage» del dock se mezclaba con Analizar, Revisar, Simulador y Reportar como una más, y Kerwin la quería como un grupo aparte, igual que Closers y Setters, con el diseño «Triage Dashboard» (Claude Design, carpeta `Colores de segmentos A B C D`).
- **Decisión:** el interruptor del dock pasa a Closers · Setters · Triage. Con Triage elegido, Analizar muestra `TriageDireccion` (sin pestañas, período, comparación ni barra de segmento del tablero comercial; el título pasa a «Triage»). `?s=triage` abre ese estado (`SECCION_ALIAS`). El tablero: cuatro tarjetas, Estados (dona), Embudo con su cuello de botella (la etapa que menos pasa de la anterior), Low ticket, Abandonos, Por persona, Día por día y el Reporte con chips por estado, «Ver nota» y «Ver ficha». Cada cifra abre su lista (criterios en `triageFiltros.js`). Los datos son los de `GET /api/triage/metricas`; los estados suman las agendas (lo no reportado y las reagendas cuentan como «Sin reportar»). Archivos en `pages/comercial/components/triage/`, estilos con los tokens del tablero, sin CSS nuevo.
- **Qué se pierde:** «Triage» no es un rol de datos: con él elegido, Revisar, Simulador y Reportar siguen mostrando los closers (`rol` cae a `closers`). El «Ver ficha» del diseño, que era un resumen escrito a mano, pasa a abrir la ficha real y la nota para el closer en bruto.
- **Consecuencias:** `DashboardComercial.jsx` suma unas líneas (ya pasaba de 500). El período del tablero es propio (hoy, 7 y 30 días).

## ADR-W049: La tarjeta de Discord lleva el color de su segmento

- **Fecha:** 2026-10-30 · **Subsistema:** Agendas 2.0 / Discord · **Estado:** implementada en local, sin desplegar. Leadership 982 y 983.
- **Contexto:** la tarjeta de agenda era igual para todos y mostraba las respuestas del formulario como un muro de tarjetas. Kerwin pidió una más sintética, con el segmento a la vista y los datos clave (decisor, trabajo, inversión, etapa). Diseño «Agenda Segmentos» de Claude Design.
- **Decisión:** `agenda_v2.html` rehecha: el color de toda la tarjeta (fondo, borde y barra de arriba) es el del segmento (A verde, B azul, C amarillo, D rojo; gris sin segmento); aro con los puntos y la confianza; chips de teléfono, día y hora con la de Bolivia; cajas de Closer (o del motivo) y Origen; y hasta 7 fichas de respuestas con ícono, el examen, la inversión, la etapa, el trabajo y quién decide primero (`_tiles`). Una respuesta con versión corta usa la corta de título y la larga de detalle; una larga sin corta pasa a detalle y el título es la pregunta. `_segmento_visual` arma el aro. El alto de la imagen se calcula con las fichas, dos por fila.
- **Qué se pierde:** desaparece la «Nota /10» de la cabecera y los colores por respuesta (verde/amarillo/rojo según sus puntos): el color ahora es solo el del segmento.
- **Consecuencias:** sin cambios en los datos que guarda la agenda (`segmento_lead` y `respuestas` ya estaban). Si el formulario no segmenta, la tarjeta sale gris sin aro. Falta verla pasar por el servicio real de imágenes en staging.
## ADR-W051: El closer borra desde su tablero la agenda de quien agendó por otra cosa
- **Fecha:** 2026-10-30 · **Subsistema:** Closer Workspace (tablero de Reportar) · **Estado:** implementado
- **Contexto:** hay personas que agendan por otra cosa (no es una llamada de venta) y cuentan en la asistencia, la comisión y las métricas del closer. El backend ya tenía el borrado del mazo (`DELETE /closer/deck/<id>`), pero ninguna pantalla lo usaba.
- **Decisión:** papelera en cada tarjeta del tablero (`EliminarLead`), con `ConfirmDelete` dentro de la tarjeta, que llama a ese endpoint. Se borra (no se marca «No Lead»): «No Lead» cuenta como descalificada en los números de dirección, y esto no tiene que contar en ninguno.
- **Qué se pierde (nombrado):** el borrado no se deshace, y `eliminar_agenda` borra también el evento de Google Calendar del closer. Si la reunión por la otra cosa igual ocurre, desaparece del calendario.
- **Consecuencias:** la regla de qué se conserva (respuestas del formulario, plan de cuotas) sigue siendo la de `BookingService.eliminar_agenda`, compartida con la dirección comercial.

## ADR-W052: Cada formulario de Hiring tiene su propio link y puede haber varios activos

- **Fecha:** 2026-11-01 · **Subsistema:** Hiring (Talent › Forms) e institute-site · **Estado:** implementado en local, sin desplegar.
- **Contexto:** el formulario de Asistente vivía en un solo link fijo (`/vacante-assistant/`) y solo un formulario podía estar activo. Mario quiere copiar el link desde la tarjeta del formulario y elegir cómo se llama.
- **Decisión:** columna `hiring_forms.slug` (única). Cada formulario se publica en `institute.thelearnation.com/vacante/<slug>/` (página de la vacante) y `/vacante/<slug>/formulario/`; el `.htaccess` de institute-site sirve ahí los mismos archivos de `vacante-assistant/`, que leen el slug de la URL y piden `GET /api/public/assistant-form?slug=`. Activar ya no apaga a los demás. El slug se edita en la tarjeta y en el editor (`LinkFormulario`, se guarda al confirmar; 409 si otro lo usa). Los nuevos y las copias lo sacan del nombre. La migración deja `assistant` al activo más antiguo.
- **Qué se pierde:** el link viejo `/vacante-assistant/` sigue andando pero muestra el activo más antiguo, no uno elegido. Los filtros del Inbox siguen tomando las preguntas de ese mismo formulario. Cambiar un slug rompe los links ya compartidos con el anterior (muestran la búsqueda cerrada). La página de la vacante es la misma para todos los links (el texto del puesto no cambia por formulario).
- **Consecuencias:** el avance guardado en el navegador de la postulante va aparte por slug. Los assets de la página de la vacante pasan a rutas absolutas.

## ADR-W053: Las vistas de la dirección comercial recuerdan lo ya cargado (extiende `cacheDeVistas` más allá de Marketing y Workshop)

- **Fecha:** 2026-11-02 · **Subsistema:** Frontend / Dirección comercial · **Estado:** implementada en local, sin desplegar. Pedido de Kerwin: «si ya se cargó, tiene que quedarse ahí».
- **Contexto:** `cacheDeVistas` (19/10) solo lo usaban Marketing y Workshop. En Dirección comercial cada cambio de sección o de pestaña volvía a pedir todo, porque los efectos dependían de la sección y las pantallas hijas (Triage, Finanzas, Payroll, Segmentos) pedían al montarse.
- **Decisión:** se usa el mismo recuerdo en memoria (5 minutos de vigencia): `usePedidos.pedirCacheado` para el dashboard (contexto, KPIs, Comparativas, Variabilidad, tablas), `useDatosCacheados` para Triage, Segmentos y las métricas del triage, y el hook de Finanzas con clave por vista y período. Fresco: se muestra y no se pide; viejo: se muestra y se actualiza en silencio. Reintentar y lo que sigue a un guardado piden siempre (`forzar`). El interceptor de `api.js` vacía todo el recuerdo en cualquier respuesta exitosa que no sea GET.
- **Qué se pierde:** hasta 5 minutos, lo que cambie en el servidor por otra persona no se ve al volver a una pestaña ya cargada (sí se ve al recargar la página, al guardar algo o al cambiar de período). Un guardado vacía el recuerdo de todas las vistas, no solo de la que cambió.
- **Consecuencias:** quedan fuera, por ahora, las pantallas con su propio patrón de carga (espacio del setter, mazo del closer, espacio del operador, contratación). Las que se refrescan solas (avisos, comentarios, Agendas 2.0, conversaciones) no usan este recuerdo.
## ADR-W054: El triage trabaja el lead como un closer, sin cobrar ni borrar

- **Fecha:** 2026-11-02 · **Subsistema:** Ficha del lead / Triage · **Estado:** implementada en local, sin desplegar. Pedido de Kerwin tras el reporte de Juliana (no podía registrar seguimientos).
- **Contexto:** `permisos_de` daba a `triage` solo «confirmar» (y «triar» en su propia agenda). El historial, los seguimientos, los eventos, las objeciones y los datos exigen `reportar` o `editar_datos`, de closer y dirección; Confirmación desaparecía con la llamada pasada.
- **Decisión:** `triage` recibe `reportar` y `editar_datos` (los permisos que ya gobiernan el historial y el estado de la agenda) y `triar` en cualquier agenda de triage, no solo la suya; entra como rol sin alcance en `_process_agenda`. En Resultado el progreso pasa a ser la navegación del lead (triage y closer): cada etapa se abre en cualquier momento (Confirmado con la confirmación dentro del panel, Resultado, Calificación y Seguimiento con «¿Qué pasó con este contacto?», el reporte del closer), así la pestaña Confirmación no hace falta cuando la llamada pasó. «Siguiente paso» pasa a «Seguimiento» en el triage.
- **Qué se pierde:** el triage puede ahora reportar (árbol del closer) y declarar una venta por la API en cualquier agenda; la pantalla solo se lo ofrece donde corresponde. Una llamada ya pasada al closer no se puede volver a pasar desde el triage.
- **Consecuencias:** `cobrar`, `eliminar` y `reasignar` siguen siendo de closer y dirección.

## ADR-W055: Lo ya cargado se queda en todos los roles: datos recordados donde hay listas de trabajo y paneles conservados donde cada panel carga solo (continúa ADR-W053)

- **Fecha:** 2026-11-02 · **Subsistema:** Frontend · **Estado:** implementada en local, sin desplegar. Pedido de Kerwin: «hay que hacerlo en todos lados para que no esté cargando cada rato».
- **Contexto:** ADR-W053 dejó el recuerdo de vistas solo en Dirección comercial. El mazo del closer y del triage, el espacio del setter, el del operador y contratación seguían mostrando el esqueleto al volver a una pestaña ya vista.
- **Decisión:** dos mecanismos. (1) Donde hay una lista de trabajo (mazo por pestaña y día, seguimientos, compartidos, abandonos, mis agendas) se muestra lo último que se vio y se pide siempre por detrás, porque entran leads nuevos solos. Donde es un tablero (métricas, historial de reportes) rige la vigencia de 5 minutos. (2) Donde cada panel carga solo al montarse y son muchos (operador, formularios de contratación) se usa `PanelesConservados`: el panel que se abrió queda montado y escondido.
- **Qué se pierde:** un panel conservado no se actualiza hasta recargar la página. Las listas de trabajo siguen pidiendo en segundo plano al volver, aunque ya no se vea el esqueleto.
- **Consecuencias:** no se tocaron los formularios (reporte diario del setter, venta) ni las pantallas que se refrescan solas (Agendas 2.0, conversaciones).

## ADR-W057: Una persona suma una sola agenda, aunque reagende o quede dos veces en el mismo horario

- **Fecha:** 2026-11-02 · **Subsistema:** Dirección comercial (Closing y Triage) / Revisar · **Estado:** implementada en local, sin desplegar. Pedido de Kerwin: la gente aparece repetida cuando se reagenda y eso cambia sus números; en Revisar › Agendas hay varias filas de la misma persona y algunas con la misma fecha y hora.
- **Contexto:** reagendar desde NeurOPS deja dos filas (la vieja cerrada como `Reagendado`, la nueva con `is_rescheduled`; `agendas_v2/manual.py`) y de ahí salen el roadmap, la cola «reagendar» y el embudo del mazo. Pero `ComercialService.agendas` (la única puerta a los números de Closing, Analizar, reportes, simulador y Marketing «por reunión») y `triage_service.metricas` contaban cada fila: la persona sumaba dos agendas y la vieja quedaba sin ningún estado de embudo en el triage. Dos filas de la misma persona a la misma hora (carga repetida) sumaban dos.
- **Decisión:** `agendas_vigentes.py` define qué agenda cuenta: se descarta (1) la `Reagendado` que ya tiene una agenda posterior de la misma persona y (2) la repetida en el mismo minuto (queda la que ya tiene resultado, o la primera). `ComercialService.agendas(vigentes=True)` la aplica por defecto, y por tanto todas las cifras de Closing; solo el calendario pide todas (`vigentes=False`) porque dibuja cada evento. El triage, además, cuenta una agenda por persona (la calificada o la más reciente). Revisar › Agendas suma «Agrupar por Persona» (grupos abiertos): todas las llamadas de un lead juntas.
- **Qué se pierde:** las filas no se borran ni se marcan, solo dejan de contar: el chip «Reagendó» y el estado `reagendada` ya no aparecen en las listas ni en el panel Estados de Dirección (la vieja de una reagenda con sucesora). Una persona con dos llamadas distintas en el período suma dos en Closing (primera y segunda llamada se siguen midiendo aparte) pero una en el triage.
- **Consecuencias:** la reagenda de quien la recibe cuenta para quien la recibe (ADR-W046). Sigue abierta la decisión de dejar de crear la fila nueva al reagendar (moverla como hace el triage y el link de Thalamus), que cambiaría el embudo del mazo; ver `pendientes_santi.md`.

## ADR-W056: Segmento Alfa y reglas por etapa y decisión en «Sesión de Aceleración»

- **Fecha:** 2026-11-02 · **Subsistema:** Thalamus (formulario `dg6gukz9emx`, estrategias de Team) · **Estado:** aplicado en producción el 02/11 (`scripts/segmentacion_alfa.py --apply` y `backfill_segmentos.py --apply --force`).
- **Contexto:** Mario quiere que el ruteo de quien puede invertir dependa de la etapa, el país y quién decide, no solo de la suma de puntos; un lead «perfecto» aparte (Alfa); que nadie se descarte (sale `mk-academy`); y que ninguna regla se pise con otra. Lo armó en el Simulador de Segmentación. Thalamus guarda hasta 20 reglas por formulario (`normal_reglas`): escritas solo con respuestas, sin choques, eran 27.
- **Decisión:** Examen: Colombia y Perú +2, el resto +1, sin examen −1, ENARM −2 (versión `2026-12.4`). Once reglas que no se pisan, usando «Segmento del lead» donde coincide con lo pedido: Alfa = puede invertir + médico general o Rural + Colombia o Perú + decide solo → «Segmento Alfa» (Máxima disponibilidad: Marlon › Jean Carlo › Mario). A = médico general o Rural con segmento A por puntos (sin ser Alfa); residente o especialista que decide solo; estudiante que decide solo y rinde Colombia o Perú → «Segmento A». B = el resto de quien puede invertir → «Segmento B» (las dos con Llenar agenda: Jean Carlo › Marlon). C y D por puntos → «Triage · Segmento C» y «Triage · Segmento D» (Máxima disponibilidad: Juliana › Dari) con la Sesión diagnóstica. «Todo lo demás» → Triage · Segmento D. El script prueba cada combinación con `grupo_por_reglas` antes de guardar y frena si alguna cumple dos reglas o va a otro grupo.
- **Qué se pierde:** el segmento que se guarda en la agenda y en el cliente sigue saliendo de los puntos (A/B/C/D): Alfa se ve como A, y algunos casos llevan una letra distinta de su grupo (especialista con apoyo que suma 3 o más: dice A y va a Segmento B; residente o estudiante que decide solo con pocos puntos: dice B y va a Segmento A). El estudiante que no puede invertir ya no va a la página de gracias: agenda con el triage. Las estrategias viejas («Segmentos A y B», «Triage», grupos 1–5) quedan en Team sin usar por este formulario.
- **Consecuencias:** después de aplicar, `backfill_segmentos.py --apply --force` recalcula los segmentos con el examen nuevo. Mostrar Alfa como segmento propio (chip, Discord, Marketing › Segmentos) y que la letra salga de la regla y no de los puntos necesita código: queda para otro ADR.

## ADR-W058: La segmentación se escribe solo con respuestas: sin «Segmento del lead» en las reglas y hasta 40 reglas

- **Fecha:** 2026-11-02 · **Subsistema:** Thalamus (Forms › Segmentación, Team › Estrategias) · **Estado:** implementado.
- **Contexto:** con ADR-W056 las reglas de «Sesión de Aceleración» usaban «Segmento del lead». El editor (`revisarSegmentacion`) recorre esa pregunta como si fuera independiente de las respuestas, así que avisaba choques y 328 combinaciones sin regla que en la realidad no existen (p. ej. «no puede invertir + Segmento A»). Mario quiere que el segmento se decida a mano en las reglas, no por otra vía, y que Team tenga solo las estrategias de los segmentos.
- **Decisión:** las reglas se escriben solo con respuestas: una por grupo de combinaciones, ninguna se pisa y todas quedan cubiertas (27 en «Sesión de Aceleración»). El tope de reglas por formulario sube de 20 a 40 (`normal_reglas` y `normalReglas`). El editor deja de ofrecer «Segmento del lead» (`preguntasRuteo`); el ruteo sigue entendiendo las reglas viejas que lo usan. Team queda con Segmento Alfa, A, B, Triage · Segmento C y Triage · Segmento D; las demás estrategias se borran salvo que otro formulario las use.
- **Qué se pierde:** una regla ya no puede decir «Segmento es A»: si cambian los puntos, las reglas no se acomodan solas (se rehacen con `scripts/segmentacion_alfa.py`). Sin `ws-triage`, los descalificados de `con_triage` van al primer grupo cuyo nombre dice «triage».
- **Consecuencias:** la letra guardada en la agenda (`segmento`) sigue saliendo de los puntos; que salga de la regla (y que exista «Alfa» como letra) queda para otro cambio.

## ADR-W059: Segmentación con «Probar un lead», sin «No califica» y con doble confirmación para borrar un formulario

- **Fecha:** 2026-11-02 · **Subsistema:** Thalamus (Forms › editor) · **Estado:** implementado.
- **Contexto:** Mario quiere probar a dónde va un lead sin salir de Segmentación (lo venía haciendo en un simulador aparte), ya no descarta a nadie y teme borrar un formulario sin querer. «La del formulario» como sesión de una regla no se entendía, y dos eventos se llaman «Sesión de Aceleración».
- **Decisión:** tercera vista en Segmentación, «Probar un lead» (`RuteoSimulador.jsx`): se eligen las respuestas de las preguntas que usan las reglas y se ve la regla que se cumple, la estrategia con sus closers y cómo reparte, la sesión y los puntos. Usa `grupoPorReglas`, el mismo ruteo de la reserva. Sale el botón «No califica» de la barra y la opción «No califica» de los destinos (se sigue mostrando si un destino viejo la tiene). Eliminar un formulario pide dos confirmaciones. La sesión «La del formulario» pasa a decir «La del link por el que agendó», y dos eventos con el mismo nombre se distinguen por su embudo.
- **Qué se pierde:** desde el editor ya no se configura la pantalla del que no califica (`fin`); queda lo que tenía cada formulario.
- **Consecuencias:** `scripts/segmentacion_alfa.py --revisar` verifica en solo lectura las reglas guardadas.

## ADR-W060: Un formulario puede no tener segmentación: cada link va a la persona de su evento

- **Fecha:** 2026-11-02 · **Subsistema:** Thalamus (Forms › Segmentación) · **Estado:** implementado.
- **Contexto:** los formularios simples (Hiring, Momentum, Consultoría…) agendan con una persona fija y no necesitan reglas ni estrategias, pero Segmentación les marcaba en rojo «Todos los leads quedan sin estrategia». El evento con `persona` ya saltea el ruteo (`_contexto`, `sesion_del_lead`, `asignacion`).
- **Decisión:** interruptor «Con / Sin segmentación» en Segmentación (`sinSegmentacion` en el formulario; solo se guarda si es `true`, así lo publicado antes queda igual). Sin segmentación se esconden reglas, revisión y Simular, y se listan los links que usan el formulario con su persona; un link sin persona se marca en rojo porque no ofrecería horarios. Cada link se abre en Eventos.
- **Qué se pierde:** nada en el ruteo: es una marca de la pantalla. Un link sin persona de un formulario sin segmentación sigue sin horarios hasta que se le elija una.
- **Consecuencias:** con estos formularios marcados así, el Grupo 3 se puede borrar sin dejar links sin destino, si sus eventos tienen persona.

## ADR-W061: La comisión de una plataforma se calcula con las comisiones reales, y Cobrado y ROAS de Marketing y Workshop van en neto

- **Fecha:** 2026-11-02 · **Subsistema:** Finanzas / Marketing / Workshop · **Estado:** implementada en local, sin desplegar. Leadership: «Definir la comisión promedio por plataforma para ventas sin comisión conocida» y «Reporte de ventas en neto: comisión real o promedio de la plataforma».
- **Contexto:** `COMISION_PASARELA` fijaba 4,4 % y 8,2 % a mano. El cash neto de Finanzas ya usaba la comisión real de los pagos verificados, pero «Cobrado», New Cash, Cash total y los ROAS de Marketing y Workshop salían en bruto, lo que inflaba el retorno entre 5 y 7 % frente a lo que entra a caja.
- **Decisión:** (1) la comisión de un pago es la suya si está verificada (`transaction_amount`) y, si no, el promedio ponderado de su plataforma (comisión total ÷ bruto total) calculado con los pagos verificados (mínimo 10, comisión de 0 a 30 %), luego los CSV de conciliación y, de último recurso, el valor fijo anterior. Hoy: Stripe 4,30 % y Hotmart 9,04 %. Un solo lugar: `comision_plataforma_service`. (2) Cobrado, New Cash, Cash total y los ROAS de Marketing, y el cash de cada taller (con sus primeras cuotas), usan `commission_service.cash_neto`. (3) Las listas de New Cash y Cash total muestran Neto y, ocultas, Bruto y Comisión usada. (4) Diferencias estima la comisión con el promedio. (5) El valor fijo de respaldo de Hotmart sube de 8,2 % a 8,8 % (Kerwin, 02/11/2026).
- **Qué se pierde:** el ticket de Workshop y el «ingreso por venta» de Marketing pasan a ser netos y dejan de ser el precio, mientras que el ticket de Closing sigue en bruto. Las ventas sin comisión conocida (578 anteriores a 2026, más transferencias) siguen sin descuento. El promedio de Hotmart depende de 40 pagos y de tres cobros de ~22 %. Los talleres guardados siguen en bruto hasta el resync.
- **Consecuencias:** el Cobrado y el ROAS bajan de 5 a 7 %, y el comercial en bruto no cuadra con Marketing por construcción. A futuro la comisión exacta saldrá del comprobante al reportar la venta; entonces el promedio solo cubrirá lo que no tenga comprobante.

## ADR-W062: Las Comparativas de closers cuentan al triage y no cuentan a Mario, Santiago ni a los Gabriel

- **Fecha:** 2026-11-02 · **Subsistema:** Dirección comercial · **Estado:** implementada en local, sin desplegar. Pedido de Kerwin tras la validación de datos (el ranking sumaba 211 agendas y la fila Equipo 247).
- **Contexto:** el ranking de Closers listaba a los usuarios con rol `closer` activos y la fila «Equipo» sumaba todas las agendas, incluidas las del triage (23), de Mario (6), de Gabriel Hernandez (5) y de Santiago. Las dos cifras no cerraban.
- **Decisión:** `ComercialService.miembros_comparativas` suma al ranking de Closers a las personas de triage activas y quita a quien está en `EXCLUIDOS_DE_COMPARATIVAS` (Mario Bühler y su cuenta vieja Mario Cierra, Gabriel Hernandez, Gabriel Cardozo y Santiago). La fila Equipo se calcula con `sin_excluidos=True`: todas las agendas y ventas menos las de esas personas. El triage se compara con los closers porque hace una parte del embudo.
- **Qué se pierde:** las agendas y ventas de los excluidos siguen existiendo en Revisar y en los totales de Analizar, pero no en Comparativas. La lista de excluidos es por nombre, no por permiso: una persona nueva con ese nombre queda fuera.
- **Consecuencias:** la fila Equipo cierra con el ranking. En el ranking el triage aparece como una fila más; tocarla no abre su tablero personal.

## ADR-W063: Lo ya cargado se queda también en el triage viejo, Inbox, Estadísticas, Postulaciones, Workshop y el dashboard de admin (continúa ADR-W053 y ADR-W055)

- **Fecha:** 2026-11-02 · **Subsistema:** Frontend · **Estado:** implementada en local, sin desplegar. Pedido de Kerwin: «en todas las vistas».
- **Contexto:** W053 y W055 cubrieron Dirección comercial, el mazo, el espacio del setter, el operador y contratación. Quedaban la página vieja de confirmaciones del triage, Inbox, las estadísticas de closers y setters, Postulaciones, partes de Workshop y los números del dashboard de admin.
- **Decisión:** los mismos mecanismos. (1) Listas de trabajo (confirmaciones del día por fecha, Flujos, Campañas, Conversaciones/Embudo, chat abierto, etiquetas, mis tareas): se muestra lo último visto sin esqueleto y se pide siempre por detrás (`inbox/recuerdo.js` sobre `cacheDeVistas`). (2) Tableros (estadísticas por filtros, dashboard de performance del closer, tarjetas del dashboard de admin, Correlaciones, Agendas de Revisar y Landing de Workshop, Leads sin atribuir): vigencia de 5 minutos. (3) Paneles que cargan solos: `PanelesConservados` (pestañas de Postulaciones, sub-pestañas de Closers y Setters, secciones del hub de ventas). El interceptor de `api.js` acepta `conservarCache: true` por pedido, para que marcar un chat como leído no vacíe el recuerdo de todas las vistas.
- **Qué se pierde:** un panel conservado no se actualiza hasta recargar la página; Closers de Talent queda montada y escondida; las pestañas de Postulaciones pierden el fundido de entrada al volver.
- **Consecuencias:** quedan fuera Conversaciones y Agendas 2.0 (se refrescan por intervalo), los editores (flujo, mensajes, campaña), los formularios y modales, y las pantallas sueltas sin pestañas.
## ADR-W064: Cada pago es de su closer: el vendedor de una venta sigue al closer de la agenda y se corrige por pago

- **Fecha:** 2026-11-02 · **Subsistema:** Ficha / Ventas · **Estado:** implementada en local, sin desplegar. Pedido de Kerwin tras el reclamo de Jean Carlo por el pago de David Hernandez.
- **Contexto:** al registrar una venta o un pago desde el árbol de Resultado, «La comisión va a» (`vendedor_id`) viene puesto con el closer de la agenda y de ahí salen `email_vendedor`, la comisión, la nómina y el aviso de Wins. Ese valor se calculaba una sola vez al abrir la pestaña: si el lead se reasignaba desde la cabecera con la pestaña abierta, el pago salía a nombre del closer anterior. Además no había forma de corregir de quién es un pago ya cargado.
- **Decisión:** (1) el closer de la venta sigue al de la agenda mientras nadie elija a otro: si cambia con la pestaña abierta y el vendedor seguía siendo el anterior (o no había), pasa al nuevo. (2) Cada pago muestra su closer en el historial y se corrige con `corregir_pago` (`vendedor_id`, mismo permiso `cobrar`, queda en la bitácora). (3) Un lead puede tener pagos de distintos closers: reasignar un lead no mueve los pagos que ya tiene; los siguientes salen a nombre de quien lo tenga cuando se registran.
- **Qué se pierde:** si alguien elige a mano otro closer y después se reasigna el lead, se respeta su elección. El pago ya mal cargado no se corrige solo: se arregla con el editor.
- **Consecuencias:** el aviso de Wins y la nómina leen el vendedor corregido; el pago 57752 (David Hernandez) queda por corregir en producción con el editor nuevo o con una actualización autorizada.

## ADR-W065: El triage deja de medir confirmaciones y mide lo que pasa al closing, por closer

- **Fecha:** 2026-11-02 · **Subsistema:** Dirección comercial / Triage · **Estado:** implementada en local, sin desplegar. Pedido del director comercial.
- **Contexto:** el embudo del triage iba agendas → confirmadas → asistieron → calificados, y la asistencia salía de las confirmadas. La confirmación es un proceso del mazo y la ficha, no un resultado del triage. Y no había forma de ver qué pasaba con los leads que el triage calificaba y pasaba al closing: solo «ya asistieron con él».
- **Decisión:** (1) fuera `confirmadas` del embudo, las tarjetas, Por persona, Día por día y el JSON; la asistencia es asistieron ÷ agendas. (2) `triage_pases.pases_de` resuelve el pase de cada agenda de triage (agenda de closing con `agenda_triage_id`): asistió = `closer_result` Show up, cerró = venta de pago completo o split pay con la misma fila de `ComercialService.filas_de_citas` (`REAL_SALE_TIPOS`, la seña no es cierre). Si el closer reagendó el pase, se sigue la cadena (mismo cliente, `is_rescheduled`, id posterior, no del triage) hasta la agenda en pie. (3) El JSON suma `pasaron`, `closer_asistieron`, `closer_cerraron` en `total`, `por_persona` y `por_dia`; `por_closer` (un renglón por triage y closer) y `closing` en cada lead. % de asistencia = asistieron ÷ pasaron; % de conversión = cerraron ÷ asistieron. (4) El cuello de botella solo mira las etapas del triage.
- **Qué se pierde:** los pases manuales desde la ficha no llevan `agenda_triage_id` y no cuentan. `pasaron` incluye las llamadas que todavía no ocurrieron, así que el % de asistencia es bajo hasta que pasen. La cadena de reagendas se reconstruye por cliente (no hay enlace directo) y puede errar si el lead tiene varias reagendas cruzadas. Quien miraba la tarjeta de asistencia como «sin contar cancelaciones» ve otro número.
- **Consecuencias:** el embudo de Closing en dos colores (directas y desde triage) puede reusar `triage_pases.pases_de`. Los pases se cuentan por la fecha de la llamada de triage, no por la del closing.


## ADR-W067: El embudo de Closing se parte en agendas directas y agendas desde triage, con su close rate cada una

- **Fecha:** 2026-11-02 · **Subsistema:** Dirección comercial / Analizar › Closers · **Estado:** implementada en local, sin desplegar. Pedido del director comercial. 
- **Contexto:** el embudo de Closing (Agendas → Asistieron → Presentaciones → Ventas) mezclaba las llamadas que llegan directo al closer con las que pasó el triage (ADR-W065), y el close rate real era uno solo. No se podía saber si el triage entrega leads que cierran más o menos que los directos.
- **Decisión:** (1) cada fila de agenda lleva su `canal` (`triage_pases.origen_de`): `triage` si tiene `agenda_triage_id` o es una reagenda de un pase (la fila nueva de una reagenda no lleva el enlace; se camina hacia atrás por las reagendadas del mismo cliente, la inversa de `_en_pie`); `directa` todo lo demás. (2) Cada etapa del `funnel` suma `por_canal` `{directa, triage}`, que suman `n`, sobre las mismas filas ya filtradas por período, persona/closer y segmento. (3) El close rate real (`cierres_reales`) suma `por_canal`: la misma cuenta que el total (cierres cobrados completo + split, nunca la seña, ÷ asistieron + cierres de llamadas anteriores), con las llamadas y los cierres de cada canal; el canal de un cobro es el de la llamada de la que salió, y cada cobro de `filas` lo trae. Los cobros sin llamada no tienen canal y quedan fuera, como ya quedaban de la tasa. (4) Pantalla: barras en dos colores con leyenda, cada parte abre la lista de agendas (faceta nueva «Origen» en Agendas) y cada close rate abre sus cobros (modal del close rate real) y sus asistieron (Agendas).
- **Qué se pierde:** las agendas de las propias personas de triage cuentan como directas (no tienen pase); el pase manual desde la ficha no lleva `agenda_triage_id` y cuenta como directo; la cadena de reagendas se reconstruye por cliente y puede errar con reagendas cruzadas. La base de cada canal puede no sumar exacto la del total (`max(asistieron, del período) + anteriores` se calcula por canal). La lista de los asistieron no incluye las llamadas anteriores que suman a la base: se ven en el modal de cobros.
- **Consecuencias:** `Appointment` no cambia ni hay migración. `agendas()` y `filas_de_citas` pagan una consulta extra solo cuando hay reagendas sin enlace. Si el triage deja de pasar por `agenda_triage_id`, `origen_de` es el único lugar a tocar.

## ADR-W066: Reagendar, no asistir y cancelar piden un motivo escrito, y queda en el hilo del lead

- **Fecha:** 2026-11-02 · **Subsistema:** Ficha / Agendas · **Estado:** implementada en local, sin desplegar. Pedido del director comercial.
- **Contexto:** «Reagendado», «No Show» y «Cancelado» se marcaban sin explicar nada (el árbol de Resultado tenía un motivo de lista y un detalle opcional; el reporte del triage, una nota opcional; la corrección de estado del historial y del modal del dashboard comercial, ninguno). Kerwin no podía leer en la comunicación del lead qué había pasado.
- **Decisión:** (1) al marcar a mano uno de los tres estados el motivo es obligatorio: texto libre de 10 caracteres o más sin espacios sobrantes («¿Por qué se reagenda?», «¿Por qué no asistió?», «¿Por qué se canceló?»), con el botón de guardar apagado hasta que alcance. (2) El backend lo exige en cada puerta, antes de escribir nada (`motivo_estado_service`; `CloserService.process_agenda`, el árbol de la ficha, el reporte de triage, reprogramar, cancelar, la corrección de estado, el Tablero de Agendas, el write del mazo, el lote y el resultado previo del closer) y responde 400 con el mensaje. (3) Queda como una nota del hilo de la persona (`lead_event_logs`, `action_type='nota'`, `payload={'motivo_estado': clave}`) con quién la escribió y el estado; Cancelado y Reagendado conservan el texto que ya tenían sus notas («Cancelado por X: …», «Reagendado por X. Razón: …») y el No Show suma «No Show marcado por X. Motivo: …». El árbol del closer manda el motivo como `motivo_estado` y reemplaza el detalle opcional: no se duplica la nota. (4) Corregir el estado desde el historial o el modal del dashboard pide el motivo solo si el estado nuevo es uno de los tres y distinto del actual.
- **Qué se pierde:** el detalle opcional («Qué pasó exactamente») de No asistió y Canceló en el árbol deja de existir como campo aparte; el motivo de lista se conserva. Las cancelaciones y reagendas automáticas (Google Calendar, link del lead, duplicadas, «Nueva agenda» sobre una agenda existente) no piden motivo: usan su nota propia, que cumple el mínimo. El lote del closer y del setter rechaza estos estados (no hay un motivo por agenda). Los tests viejos que marcan estos estados sin motivo quedan por ajustar.
- **Consecuencias:** el hilo de Comunicación y la bitácora leen el motivo del `payload`; quien quiera analizar motivos filtra `payload.motivo_estado`. Código muerto que no pide motivo y sigue en el repo: el modal de motivo y las acciones rápidas de `CloserWorkflowPage` (nada los abre) y `PATCH /closer/appointments/<id>/outcome` (ninguna pantalla lo llama; el backend igual lo exige).

## ADR-W068: El Triage de Dirección usa los filtros del dashboard comercial y colorea el closer de cada pase

- **Fecha:** 2026-11-02 · **Subsistema:** Dirección comercial / Triage · **Estado:** implementada en local, sin desplegar. Pedido del director comercial tras probar ADR-W065 y ADR-W067.
- **Contexto:** Triage tenía sus propias pastillas (Hoy, 7 y 30 días; una persona) y ningún filtro de segmento, distinto de Closers y Setters. El embudo repetía «Pasaron» (que es igual a los calificados) y no decía de qué closer era cada asistencia o cierre. Seis tarjetas dejaban dos sueltas en una segunda fila.
- **Decisión:** (1) Triage reutiliza la barra de arriba del dashboard (período, equipo y segmentos): `rangoDePeriodo` lleva el id del período a `desde`/`hasta` y `miembros_por_rol.triage` trae las personas. (2) `GET /api/triage/metricas?segmento=` filtra las agendas con la lectura de segmento del dashboard (`segmentos_lectura.de_filas`). (3) Se quita «Pasaron» del embudo; «Asistieron» y «Cerraron» del closer se parten por closer con un color estable por id. (4) Tarjetas 4 + 2 (las del closer del doble de ancho). (5) El embudo de Closing con canales usa barras redondeadas sin cuello, como el de Triage.
- **Qué se pierde:** la elección de período propia de Triage (ahora el valor por defecto es «Este mes»). Si lo calificado y lo pasado a closing difieren (pases manuales), el embudo ya no lo muestra; sigue en «Por closer» y en la tarjeta de asistencia.
- **Consecuencias:** sin migración. El segmento de una llamada de triage es el de la persona o el cliente (igual que en Closers). El color de cada closer sale de su orden entre los closers del período.

## ADR-W069: Las preguntas originales del formulario de Hiring se pueden borrar y el WhatsApp pide el código de país

- **Fecha:** 2026-11-03 · **Subsistema:** Hiring (Talent › Forms) · **Estado:** implementado.
- **Contexto:** Mario quiere acortar el formulario de Asistente: mover preguntas con libertad y borrar las que no usa (la bienvenida, el país), no solo apagarlas. Sin la pregunta de país, el WhatsApp no tenía de dónde sacar el código.
- **Decisión:** `validar_preguntas` ya no exige las 35 originales; solo el nombre (presente, prendido y obligatoria). Para el score, una original borrada cuenta como apagada (`HiringForm._derivados`). El editor arrastra preguntas desde un asa (cambian al bloque donde caen), borra cualquier pregunta menos el nombre y las que tienen una condicional que depende de ellas, y lista al final las originales borradas para recuperarlas (`form_dict` manda `originales`). En institute-site, el WhatsApp tiene un selector de código (22 países y «Otro») que arranca en el país contestado o en el detectado por la zona horaria, y se guarda con el código (`+54 11…`). Sin país contestado, el backend lo deduce del código (`pais_de_whatsapp`).
- **Qué se pierde:** una original borrada pierde sus textos editados (vuelve con los de fábrica). La detección por zona horaria falla con VPN o navegador mal configurado; la postulante lo corrige en el selector. Un código fuera de la lista («Otro») deja el país vacío si no se pregunta.
- **Consecuencias:** los WhatsApp nuevos llegan con «+», que `whatsapp_completo` ya respetaba. Sin la pregunta de país, la lista de provincias usa el país del teléfono o el detectado.

## ADR-W070: Una pregunta original de Hiring puede cambiar de tipo y pasa a ser nueva

- **Fecha:** 2026-11-03 · **Subsistema:** Hiring (Talent › Forms) · **Estado:** implementado.
- **Contexto:** el tipo de las originales estaba bloqueado porque el panel y el score leen su respuesta por id, en columnas con largo fijo y comparando el texto de las opciones. Mario quiere pasar cualquiera a varias opciones, texto o párrafo.
- **Decisión:** el selector de tipo queda libre para todas menos el nombre. Al cambiarle el tipo a una original (`cambiarTipo` en lib/formularios.js) se convierte en nueva: id `<id>_xxxxxx`, `base: false`, respuestas en `respuestas_extra`; las condicionales que la nombraban pasan al id nuevo. Al cambiar de tipo se sacan las claves de otros tipos (`mail`, `unidad`, `largo`, `puntua`…).
- **Qué se pierde:** esa pregunta deja de sumar al score y de llenar su columna (la original cuenta como borrada). Volver al tipo anterior no la vuelve original: para eso se recupera la original desde el final de la lista.
- **Consecuencias:** sin migración ni cambios en el backend ni en el formulario público, que ya dibujan cualquier tipo.

## ADR-W071: El editor de preguntas de Hiring va en dos columnas: lista a la izquierda, configuración a la derecha

- **Fecha:** 2026-11-03 · **Subsistema:** Hiring (Talent › Forms) · **Estado:** implementado.
- **Contexto:** cada pregunta se abría en su lugar y ocupaba todo el ancho: con 35 preguntas no se veía el formulario entero mientras se editaba una. Además el editor seguía diciendo «Pregunta original», un concepto que ya no le sirve a quien edita.
- **Decisión:** `EditorPreguntas` muestra a la izquierda la lista compacta por bloque (arrastrar para ordenar, interruptor para prender o apagar, marcas de excluyente y condicional) y a la derecha un panel fijo (`PanelPregunta`) con la pregunta elegida: número, bloque, acciones (subir, bajar, duplicar, eliminar), Activa y Obligatoria, el tipo como fichas con ícono, texto, ayuda y opciones. Debajo de 1000 px va en una columna y al elegir baja al panel. Se sacan la nota «Pregunta original» y el chip «Nueva»; las borradas se recuperan en «Eliminadas». El botón de excluyente aparece también en las de varias opciones (el formulario público ya lo respetaba).
- **Qué se pierde:** abrir varias preguntas a la vez; ahora se edita una por vez.
- **Consecuencias:** estilos nuevos en `components/forms/editorPreguntas.css`; se borran las clases `tl-pq*` de talent.css.

## ADR-W072: Una pregunta numérica de Hiring puede descartar por rango (ko_min / ko_max)

- **Fecha:** 2026-11-03 · **Subsistema:** Hiring (Talent › Forms) · **Estado:** implementado.
- **Contexto:** Mario quiere que la expectativa salarial (u otro número) descarte a quien pide fuera del presupuesto, con el límite configurable desde el editor. Hasta ahora solo las opciones podían ser excluyentes; `min`/`max` solo validan (piden corregir el número).
- **Decisión:** claves `ko_min` y `ko_max` (enteros, opcionales) en las preguntas de tipo número. El editor las muestra como «Descarta si es menor a / mayor a». El formulario público, fuera del rango, va a la pantalla de descarte con la respuesta como `motivo_descarte`. El backend lo reconoce como corte del formulario (`HiringForm.rangos_excluyentes`, `AssistantApplication._fuera_de_rango` en `auto_ko` y `descarte_vigente`) y la cuenta de excluyentes lo incluye. `validar_preguntas` exige enteros sin signo y mínimo ≤ máximo.
- **Qué se pierde:** el rango no reemplaza al presupuesto de Configuración (`presupuesto_min`/`max`): son datos aparte y hay que cargar los dos si se quiere lo mismo.
- **Consecuencias:** cambiar el límite recalcula quién queda cortado (como sacarle la marca a una opción). Sin migración.

## ADR-W073: Tipos «Correo electrónico» y «Dinero» en el editor de Hiring, y el tipo como desplegable

- **Fecha:** 2026-11-03 · **Subsistema:** Hiring (Talent › Forms) · **Estado:** implementado.
- **Contexto:** Mario quiere reconocer de un vistazo las preguntas de correo y de plata; las fichas de tipo ocupaban mucho y se cortaban («Lista con b…»).
- **Decisión:** el editor ofrece `email` y `dinero` como tipos visibles, pero se guardan como `texto` + `mail: true` y `numero` + `dinero: true` (`tipoVisible`, `cambiarTipo` en lib/formularios.js); `ref: 'brl'` también se lee como dinero. Pasar de texto a correo o de número a dinero no cambia el tipo guardado, así que una original no pierde su columna. El tipo se elige con el `Select` estándar (con íconos); los interruptores pasan a `Switch` estándar y el panel usa `Aura`.
- **Qué se pierde:** nada en el formulario público ni en el backend, que siguen viendo texto y número.
- **Consecuencias:** sin migración. Un tipo nuevo que necesite otro dibujo en el formulario público sí tiene que sumarse en institute-site y en `TIPOS` del backend.

## ADR-W074: En las preguntas de varias opciones de Hiring se marcan las opciones necesarias

- **Fecha:** 2026-11-03 · **Subsistema:** Hiring (Talent › Forms) · **Estado:** implementado.
- **Contexto:** en «Equipo tecnológico» (varias opciones) Mario necesita exigir que la postulante tenga ciertas cosas (computadora, celular, internet) y aceptar otras de más. Una opción excluyente corta por elegirla; acá corta por no elegirla.
- **Decisión:** marca `necesaria` en las opciones de una pregunta `check` (excluye a `ko` en la misma opción). El formulario público, si falta alguna, va a la pantalla de descarte con `motivo_descarte` «Sin: …». El backend lo reconoce como corte del formulario (`HiringForm.opciones_necesarias`, `AssistantApplication._corte_sin_opcion`, que también agrupa el rango numérico) en `auto_ko` y `descarte_vigente`; cuenta como pregunta con excluyentes. Al pasar la pregunta a otro tipo se sacan las marcas.
- **Qué se pierde:** nada; una pregunta sin necesarias se comporta igual que antes.
- **Consecuencias:** cambiar qué opciones son necesarias recalcula quién queda cortado. Sin migración.

## ADR-W075: La ficha de una postulación de Hiring se arma con las secciones de su formulario

- **Fecha:** 2026-11-03 · **Subsistema:** Hiring (Talent › Inbox, ficha de la postulación) · **Estado:** implementado.
- **Contexto:** la ficha tenía rieles escritos a mano para las 35 preguntas viejas (Filtros y jornada, Experiencia, Idiomas y herramientas con logos, Choice / Escrito). Con el formulario editable las preguntas, los bloques y sus nombres cambian, y la ficha mostraba «Sin respuesta» en preguntas que ya no existen y escondía las nuevas. Tampoco se pide más el video.
- **Decisión:** el detalle (`GET /assistant-applications/<id>`) suma `secciones` (`app/services/hiring_ficha.py`): un bloque por sección de su formulario, cada pregunta con su tipo visible (`email`, `dinero` incluidos), su respuesta, su unidad y `corta` (opción excluyente, necesaria sin marcar o número fuera de rango). La ficha (`SeccionesFicha.jsx`) dibuja una tarjeta por sección con un ícono según el nombre del bloque, un ícono por tipo de pregunta, las de varias opciones como etiquetas, los textos largos en tres renglones con «Ver todo» y copiar, y la respuesta que corta en rojo. Contacto (correo, WhatsApp, país, edad, CV) va aparte con copiar y abrir WhatsApp. Sin la píldora del video; la de CV y lo que pide solo si hay dato. El score no se toca.
- **Qué se pierde:** las escalas con puntitos y los logos de herramientas de los rieles viejos (dependían de preguntas fijas). Las postulaciones sin formulario se ven con los bloques del formulario base.
- **Consecuencias:** `HiringCandidateModal.jsx` baja de 959 a ~490 líneas. Los tests del modal que miraban los rieles quedan por ajustar.

## ADR-W076: El score de Hiring sale de los puntos que se cargan en cada pregunta del formulario

- **Fecha:** 2026-11-03 · **Subsistema:** Hiring (Talent › Forms y score del Inbox) · **Estado:** implementado.
- **Contexto:** el score (`assistant_clarity`) lee las columnas fijas de las 35 preguntas viejas por expresión regular. El formulario «Asistente Ejecutiva» usa preguntas nuevas (`sheets_1u68w3`, `ia_avanzado_4vavsj`, `equipo_zpm8by`…) que van a `respuestas_extra`, así que casi todo le daba 0 (una postulación completa sacaba 19). Mario quiere puntuar desde el editor, con pocos niveles, y decidir él qué es bueno (pedir 150 USD es muy bueno; 400, no).
- **Decisión:** cada opción vale 0 a 3 puntos (`pts`); las de varias opciones suman con tope de 3. Las numéricas puntúan por tramos `[{hasta, pts}]`. Los párrafos y textos cortos suman hasta 3 con la misma lectura que `aporte` (largo, cifras, hechos; `assistant_clarity.valor_texto`) y un link, 3 si está. Cada pregunta tiene una importancia `peso` 0-3 (sin guardar: ×1 las de opciones y números, 0 las de texto). Score = Σ peso × puntos/máximo ÷ Σ peso, solo con las preguntas prendidas que le tocaron (`app/services/hiring_puntaje.py`). `score_de` deriva ahí cuando el formulario tiene alguna pregunta con puntos, así lista, orden y estadísticas lo toman sin cambios. `peso`, `tramos` y los `pts` (salvo en las `puntua` viejas) no se publican. Los puntajes iniciales de «Asistente Ejecutiva» los carga `scripts/puntajes_asistente_ejecutiva.py`.
- **Qué se pierde:** en los formularios con puntos, los pesos por criterio de la pestaña Clarity no cuentan. Los formularios y postulaciones sin puntos siguen con la rúbrica vieja.
- **Consecuencias:** cambiar un puntaje recalcula el score de todas las postulaciones de ese formulario. Sin migración. Falta mostrar el desglose por pregunta en la ficha (`hiring_puntaje.detalle` ya lo arma).

## ADR-W077: La ficha de la postulación pasa al diseño «Ficha de Postulacion» (2a)

- **Fecha:** 2026-11-03 · **Subsistema:** Hiring (Talent › Inbox, ficha de la postulación) · **Estado:** implementado.
- **Contexto:** Mario encontró fea la ficha de ADR-W075 (Tailwind suelto, contacto en una tarjeta aparte, botones abajo) y mandó un diseño nuevo hecho con el Learnation DS.
- **Decisión:** cabecera con el nombre, el correo y el WhatsApp en cápsulas con copiar (el WhatsApp abre wa.me), «Abrir CV» con aura, navegación «1 / N» y cerrar. Cuerpo en grilla: las secciones del formulario en dos columnas parejas (`repartir`, por alto estimado) y un panel de decisión fijo a la derecha (`PanelDecision.jsx`): el score que cuenta desde 0, el veredicto, una barra por sección con sus puntos (del nuevo `puntaje` del detalle, ver ADR-W076), el perfil (pretensión, país, edad, modalidad) y los botones de decisión con la misma lógica de antes (primero rosa, segundo claro, el resto con borde). Cada sección toma color, ícono y bajada de su nombre (`decoBloque`), y su contador es respondidas sin cortar sobre el total (rojo si alguna corta). Cada pregunta muestra los puntos que sumó. Estilos en `fichaPostulacion.css`, con sus propios tokens porque el modal vive fuera del `.dc-shell`.
- **Qué se pierde:** la barra de completitud de la cabecera (queda como dato del perfil si no está al 100 %), el avatar con la inicial, la bandera y el botón «Abrir las respuestas escritas».
- **Consecuencias:** `HiringCandidateModal.test.jsx` miraba la cabecera y el pie viejos: hay que ajustarlo. Abajo del panel queda un margen para el botón flotante de reportar un problema.

## ADR-W078: El cierre de la búsqueda (cuenta regresiva) se configura en cada formulario de Hiring

- **Fecha:** 2026-11-03 · **Subsistema:** Hiring (Talent › Forms) e institute-site · **Estado:** implementado.
- **Contexto:** la página de la vacante tenía una cuenta regresiva fija en el código: 96 h desde la primera visita de cada persona. Mario quiere elegir desde el panel una fecha real (por ejemplo, el jueves) o la ventana por visita, por formulario.
- **Decisión:** columnas `hiring_forms.cierre_modo` ('fecha' | 'visita' | NULL), `cierre_en` (UTC) y `cierre_horas` (migración `dc9f7bf7cfe1`). El editor las configura en la cabecera (`CierreFormulario`: Fecha fija / Por visita / Sin cuenta) con el autoguardado; `PUT /hiring/forms/<id>` las valida (horas de 1 a 720). `GET /api/public/assistant-form` devuelve `cierre` y la página de la vacante lo aplica a su reloj: fecha igual para todos, horas desde la primera visita (por link) o sin reloj. Si la API no contesta, sigue la ventana de 96 h por visita.
- **Qué se pierde:** `hiring_config.cierre` (fecha global sin uso en la página) queda sin efecto. Pasada la fecha, la página muestra el reloj en cero, pero el formulario sigue abierto mientras esté activo.
- **Consecuencias:** se corrige el reloj, que redondeaba los días hacia arriba (2,5 días mostraba «03 días 12 horas»).

## ADR-W079: El motivo de un No show, una cancelación o una reagenda se lee en Revisar al pasar el mouse

- **Fecha:** 2026-11-03 · **Subsistema:** Dashboard comercial (Revisar › Agendas) · **Estado:** implementado.
- **Contexto:** desde el 02/11 (ADR-W066) los tres estados piden un motivo escrito, pero solo se leía abriendo la ficha de cada lead. La dirección comercial quiere mirar un mes («hubo 5 reagendamientos») y entender la causa sin entrar de a una.
- **Decisión:** cada fila de la tabla de agendas en esos estados trae `motivo` (`{texto, quien, cuando, auto, nueva_cita}`, armado por `app/services/motivos_agenda.py` con dos consultas por lote). Revisar lo muestra en un globito sobre el chip (`Tip` con `ancla` y `pie`) y en una columna «Motivo» (también en el CSV). Sin motivo escrito sale «Sin motivo registrado»; en una reagenda automática (link del lead, Calendar) se muestra la nota que dejó el sistema en la agenda nueva, marcada `auto`. Las notas de motivo guardan además el texto crudo en `payload.motivo`; las anteriores se recortan de la descripción.
- **Qué se pierde:** nada. Lo marcado antes del 02/11 no tiene motivo y no se inventa. La lista sigue con las reglas de siempre: una reagenda que ya tiene su cita nueva no es una fila vigente.
- **Consecuencias:** sin migración. La lista de agendas hace dos consultas más a `lead_event_logs` por carga, solo por las filas de esos tres estados. Todo lo que lee `filas_de_citas` recibe `motivo` en esas filas.

## ADR-W080: Desde las listas de cifras de Marketing se abre la ficha del lead, en solo lectura

- **Fecha:** 2026-11-03 · **Subsistema:** Marketing (Setting, Workshop, Otras) y ficha del lead · **Estado:** implementado.
- **Contexto:** al tocar una cifra de Setting o de Workshop se abre la lista de lo que la suma (agendas, cobros, entradas por palabra clave), pero sus filas eran texto: para saber quién era cada persona había que buscarla a mano en otra pantalla. Kerwin pidió abrir la misma ficha que usan los closers y la dirección comercial.
- **Decisión:** el backend le pone `ficha` (`{appointment_id}`, `{client_id}` o `{person_uuid}`) a cada fila de una persona (`app/services/ficha_de_fila.py`); sin cliente o sin persona la fila no se abre. En la lista, la fila se toca (flecha al final) y la ficha sale encima con `soloLectura`; Escape o cerrar vuelven a la lista. `director_marketing` entra a `/api/ficha` solo con GET (`ROLES_SOLO_LECTURA`: cualquier otro método responde 403), no comenta y su lectura de un cliente sin agenda no le ancla una (`anclar=False`). `admin` abre la misma ficha con solo lectura desde el frontend.
- **Qué se pierde:** desde Marketing no se corrige nada del lead; para eso está la dirección comercial. Las filas que no son personas (campañas, gasto por anuncio, la tabla por anuncio) siguen sin abrirse.
- **Consecuencias:** sin migración. Las listas hacen una consulta más a `clients` por carga. Dar acceso de escritura a otro rol de marketing exige tocar `ROLES_SOLO_LECTURA` y `permisos_de`.

## ADR-W081: Reasignar un lead también pasa sus ventas al closer nuevo

- **Fecha:** 2026-11-03 · **Subsistema:** Ficha del lead / ventas (`ficha_acciones_service.reasignar`, `sale_service.pasar_ventas_de_closer`) · **Estado:** implementado.
- **Contexto:** Jean Carlo se reasignó a David Hernandez (venta de Mario, sept.) y a José Manuel Oliva (venta de Gabriel) para cobrarles las cuotas. Reasignar cambiaba solo el closer de la agenda: la venta seguía con `closer_email` del anterior, y a Jean no le aparecían en «Mis ventas», ni en su deuda ni como clientes suyos. Los cobros sí le contaban, porque se atribuyen por pago (`email_vendedor`).
- **Decisión:** al reasignar desde la ficha, las ventas activas de la persona que eran del closer anterior (sus identificadores de `_resolve_sale_identifiers`) pasan al closer nuevo (`closer_email` = su correo). La nota de la bitácora dice qué ventas pasaron. Los pagos no se tocan: cada uno sigue con quien lo cobró. Santi eligió esto frente a una «cartera» que dejara la venta con quien la cerró.
- **Qué se pierde:** el closer que cerró la venta la pierde de su historial y de su «Mis ventas»; lo que ya cobró sigue a su nombre.
- **Consecuencias:** las ventas de David Hernandez (391) y José Manuel Oliva (557) se pasaron a mano en producción. Editar la agenda desde el historial (`ficha_agendas_service.editar_agenda`) y el endpoint viejo `PATCH /appointments/<id>/reassign` siguen cambiando solo la agenda.

## ADR-W082: La agenda C/D desplazada por un A/B pasa sola al triage

- **Fecha:** 2026-10-31 · **Subsistema:** Agendas 2.0 (`desplazar.py`, `a_triage.py`) · **Estado:** implementado.
- **Contexto:** cuando un lead A/B (o una Momentum) toma el horario de una C/D, la C/D quedaba con el closer marcada «Reagendar: horario tomado», con aviso al closer y a los admins. Pero con el ruteo por dinero los C/D son del triage, y la triage no se enteraba.
- **Decisión:** después de guardar la agenda nueva, cada C/D desplazada pasa por el mismo «Pasar a triage» de la ficha (`a_triage.pasar`, con `motivo` y sin usuario). Va a la triage libre a esa hora, que la conserva sin la marca de desplazada, o a la de menos carga, que la recibe marcada para reagendar. Su evento se borra del Google del closer y al lead le llega la invitación de la triage. El aviso a la triage es `agenda_desplazada`. Si no hay triage disponible, se vuelve a lo de antes: queda con el closer y el aviso va al closer y a los admins.
- **Qué se pierde:** el closer ya no decide qué hacer con la C/D que le desplazaron; sale de su mazo.
- **Consecuencias:** un error al pasarla (Google, base) se registra y no frena la agenda nueva, y esa C/D queda marcada con el closer pero sin aviso.

## ADR-W083: El upsell reemplaza la suscripción vieja y da su acceso entero

- **Fecha:** 2026-10-31 · **Subsistema:** Suscripciones (`subscription_service`) · **Estado:** implementado.
- **Contexto:** con el upsell AL→RR de Melissa Quezada, la suscripción de AL seguía vigente al lado de la de RR, y el plan de cuotas del upsell le recortaba el acceso a RR hasta la próxima cuota más la gracia (07/12 en vez de 27/02). Santi: «en caso de upsell la antigua suscripción se reemplaza por la nueva, extendida».
- **Decisión:** el pago que abre una venta `upsell` (`al_ubicar_pago` → `_reemplazar_por_upsell`) termina el día del upsell las suscripciones vigentes de otros productos de la persona (evento `correccion`, «Reemplazada por el upsell a X»), y la nueva arranca con sus 120 días. `ajustar_por_plan` no toca una suscripción cuya venta es un upsell: el plan de cuotas no la acorta ni la estira.
- **Qué se pierde:** un alumno con upsell en cuotas mantiene el acceso aunque se atrase; el control queda en la cola de cobro, no en el vencimiento. Los días que le quedaban del producto viejo no se suman al nuevo.
- **Consecuencias:** el caso de Melissa se arregló a mano (AL hasta el 30/10, RR hasta el 27/02/2027). Los upsells anteriores no se recorren.

## ADR-W084: El interno sin dinero va al triage; solo el estudiante va a la página de gracias

- **Fecha:** 2026-11-02 · **Subsistema:** Agendas 2.0 (formulario «Sesión de Aceleración») · **Estado:** implementado.
- **Contexto:** la regla `mk-academy` manda a «gracias por postularte» al que eligió «Soy estudiante o estoy en mi internado» y no invierte. Mitzia Vazquez (interna, «podría conseguir ayuda») salió como «No calificó» y Mario esperaba que pasara al triage. Santi: «si es estudiante no pasa, si es interno sí». Con una sola opción para los dos, la regla no podía separarlos.
- **Decisión:** la opción `og8xclet205` pasa a ser «Soy estudiante» y se suma `og-internado` («Estoy en mi internado»), con la misma nota (0) y los mismos puntos de segmento (-3: no hay datos propios del interno). `mk-academy` queda igual, así que solo agarra al estudiante; el interno sin dinero cae en `sin-dinero` → triage. Se guardó solo la pregunta Etapa (`guardar_doc(parcial=True)`), y `scripts/segmentos_formulario.py` y `backfill_segmentos.py` conocen la opción nueva.
- **Qué se pierde:** las respuestas viejas con `og8xclet205` (estudiantes e internos mezclados) se leen ahora como «Estudiante»; no hay forma de separarlas.
- **Consecuencias:** rige para los formularios que se respondan desde ahora. Mitzia y otros internos que ya quedaron como «No calificó» no se recalculan: hay que pasarlos a mano.

## ADR-W085: El lead que pasa del triage sube de segmento (C→A, D→B)

- **Fecha:** 2026-11-03 · **Subsistema:** Agendas 2.0 / Triage · **Estado:** implementado.
- **Contexto:** Jean Carlo tenía a Astolfo (D, pasado del triage) y a Cristina (C, pasada por Dari) el 04/11 a las 23:30. La agenda de closing copiaba el segmento C/D de la del triage, y su evento se creaba antes de grabar `agenda_triage_id`: nacía «Disponible» en Google como cualquier C/D (ADR-W082), el control de choques lo leía como borrado y dejó agendar encima. Las reagendas no llevan `agenda_triage_id`, así que una pasada y reagendada volvía a ser desplazable. Santi: «si es D pasa a B y si es C pasa a A».
- **Decisión:** `triage_service._pasar_al_closer` manda en el payload de la agenda de closing `segmento_lead` con C→A y D→B (`_segmento_al_pasar`). `segmento_service` lo escribe antes de que nazca el evento, que nace ocupado, y la reagenda lo hereda. `scripts/subir_segmento_pases.py` corrigió las 5 agendas futuras ya pasadas (segmento y evento de Google a ocupado).
- **Qué se pierde:** la agenda de closing ya no muestra el segmento con el que entró el lead; ese queda en la agenda del triage (`agenda_triage_id`).
- **Consecuencias:** en los tableros por segmento, los pases cuentan como A/B en closing. El segmento del cliente no cambia.

## ADR-W086: Un solo criterio de margen y de choque para todas las agendas

- **Fecha:** 2026-11-03 · **Subsistema:** Agendas 2.0 (Momentum, carga manual) · **Estado:** implementado.
- **Contexto:** el equipo pidió 15 minutos libres entre llamadas. El link de Thalamus guarda en cada agenda el margen del closer (`margen_min`) y mira si los bloques (sesión + margen) se pisan. La Momentum (`/agenda/reservas` en modo ventas) no guardaba margen y solo rechazaba otra agenda que empezara a la misma hora; sus horarios usaban el margen que mandaba la Academia y no veían el margen de las agendas de Work (en Google figura solo la sesión). La carga manual sin agenda previa nacía sin margen. Santi: «ganamos unicidad de criterios para agendas».
- **Decisión:** `app/agendas_v2/momentum.py` aplica a la Momentum el criterio de Thalamus: el margen es el de la Sesión de Aceleración del closer, queda guardado en la agenda, y tanto `/horarios` como la reserva miran las agendas vigentes de Work con su margen (las C/D que la Momentum puede tomar no cuentan). La reserva bloquea al closer mientras verifica. `manual.armar_payload` completa la duración y el margen que no hereda con la sesión de quien atiende (`sesion_propia_de`).
- **Qué se pierde:** el margen que manda la Academia para una Momentum ya no se usa; manda el del closer en Team.
- **Consecuencias:** rige para las agendas que se creen desde ahora; las que ya están no se recalculan. Los eventos que el closer pone a mano en Google siguen bloqueando solo su duración, sin margen.

## ADR-W087: Eliminar leads de prueba desde las listas de Marketing y la ficha, también con su pago y venta de prueba

- **Fecha:** 2026-11-03 · **Subsistema:** Ficha del lead, Marketing y listas de registros · **Estado:** implementado.
- **Contexto:** los registros de prueba («Kerwin Test», «Learnation Test»…) ensucian las cifras de Marketing y solo se podían borrar desde la ficha y solo la dirección, y nunca si tenían un pago, aunque el pago también fuera falso.
- **Decisión:** `eliminar_lead` lo tienen la dirección, el director de marketing, los closers y triage. Un lead con pagos, cuotas o ventas se elimina solo con `?con_plata=1` y solo por `eliminar_lead_con_plata` (la dirección y el director de marketing): se borran sus pagos (con la exclusión de la hoja), cuotas y ventas antes que las agendas (`lead_prueba_service`). Una suscripción frena a todos hasta cerrar el acceso en la Academia. Antes de borrar, `GET /api/ficha/<agenda>/lead/borrado` devuelve lo que se borraría y la confirmación (`ModalEliminarLead`) lo lista, con el botón «Eliminar lead, pago y venta». Las filas de agenda de las listas llevan un tacho; la papelera de la cabecera de la ficha usa la misma confirmación. El director de marketing sigue en solo lectura salvo ese DELETE. `VerRegistros` suma el modo «Completa» (pantalla completa) junto a Lateral y Central.
- **Qué se pierde:** un cobro borrado así no se recupera y Finanzas, comisiones y nómina dejan de contarlo; queda en el log del servidor quién lo hizo. Los leads sin agenda (cobros, entradas por palabra clave) no tienen tacho.
- **Consecuencias:** sin migración. La confirmación de `ModalConfirmacion` sube a z-index 180 para quedar sobre la ficha abierta desde una lista. Si algo falla a mitad de un borrado con plata, lo ya borrado no se deshace.

## ADR-W088: Resumen del día antes de enviar el reporte del closer

- **Fecha:** 2026-11-04 · **Subsistema:** Closer › Cerrar el día · **Estado:** implementado.
- **Contexto:** los closers mandaban el reporte del día y después aparecían agendas sin reportar o de nuevo en Pendiente, y el reporte ya estaba en Discord. Nada les mostraba, justo al enviar, qué quedaba por arreglar.
- **Decisión:** «Enviar reporte del día» abre un resumen (`ResumenDelDia`, `GET /api/closer/deck/daily-report/summary`): agendas del día, con resultado, asistieron, ventas, las agendas del día sin resultado (con la marca de las que el closer guardó ese día y siguen en Pendiente) y las tareas atrasadas. «Corregir» lleva a Mi cartera con el día y el estado Pendiente ya filtrados; «Enviar igual» manda el reporte. Las cifras salen de las mismas filas que Mi cartera (`cierre_dia_service`), así que la lista de «Corregir» suma lo que dice el resumen.
- **Qué se pierde:** un clic más para enviar. No bloquea el envío aunque queden agendas sin resultado (decisión de Kerwin: avisar y dejar enviar); el bloqueo por atraso de días anteriores sigue con su toggle.
- **Consecuencias:** sin migración. No explica por qué una agenda vuelve a Pendiente: solo la hace visible antes de enviar.

## ADR-W089: País del lead en Dirección comercial y Marketing

- **Fecha:** 2026-11-04 · **Subsistema:** Dashboard comercial y Marketing · **Estado:** implementado.
- **Contexto:** Kerwin pidió ver el rendimiento por país para decidir a cuál apuntar. El país no se guarda en el cliente ni en la agenda.
- **Decisión:** el país se lee del código del WhatsApp (`paises_lectura`: `Person.phone`, si no `Client.phone`, con la lista de países del formulario de agendas); sin teléfono o con código desconocido es «Sin país». Dirección comercial: filtro «País» (`pa` en la URL, se recuerda por usuario) que acota los KPIs del closer, Segmentos y las listas de Revisar, y el panel «Por país» (`/api/comercial/paises`), que siempre muestra todos y al tocar un país lo filtra. Marketing: «País» como corte de Todos › Segmentos (`segmentos_marketing_service`), con las mismas cifras por segmento; en ese corte los leads van una sola vez arriba (`leads_total`) y no en cada país, porque los de Workshop son clics sin país. Además de los países del formulario se reconocen Guatemala, El Salvador, Honduras, Nicaragua, Cuba, Portugal, Italia y República Dominicana (`EXTRAS`).
- **Qué se pierde:** un número sin código de país reconocible cae en «Sin país»; el reporte diario del setter, las Comparativas, Variabilidad y la tabla de palabras clave de Marketing no se parten por país. Meta no se parte por país: el gasto por país queda pendiente.
- **Consecuencias:** sin migración. Si más adelante se guarda el país del formulario, `paises_lectura` es el único lugar que cambia.

## ADR-W090: El segmento del lead, visible y editable en la cabecera de la ficha

- **Fecha:** 2026-11-04 · **Subsistema:** Ficha del lead / Segmentos · **Estado:** implementado.
- **Contexto:** el segmento A/B/C/D lo calcula Thalamus al agendar y la ficha solo lo mostraba si la agenda lo traía (sin él, nada) y sin forma de corregirlo. Kerwin: poder decir que un lead pertenece a otro segmento «fácilmente».
- **Decisión:** `SegmentoLead` junto al nombre de la cabecera, siempre: un círculo del color del segmento con su letra (punteado si no tiene; los puntos y «manual» van en el tooltip) y un menú A/B/C/D/Sin segmento para quien puede corregir los datos (dirección, closers y triage). `PATCH /api/ficha/<agenda>/segmento` (`ficha_segmento_service`) lo cambia en el cliente y en todas las agendas de la persona, para que Analizar, Revisar y Marketing coincidan (`segmentos_lectura`). Los puntos y la confianza del cálculo se borran y `segmento_version` queda en `manual`; el evento `segmento_cambiado` deja en la bitácora quién lo cambió y de cuál a cuál. La ficha lee el segmento de la agenda y, si no, el de su cliente.
- **Qué se pierde:** el puntaje original del formulario ya no se muestra en un lead cambiado a mano. Un recálculo (`scripts/backfill_segmentos.py`) puede volver a pisar el cambio.
- **Consecuencias:** sin migración. El director de marketing y los setters lo ven sin poder cambiarlo.

## ADR-W091: Marketing atribuye por anuncio de Meta cuando el DM lo trae

- **Fecha:** 2026-11-04 · **Subsistema:** Marketing › Palabras clave · **Estado:** implementado.
- **Contexto:** una palabra clave puede correr en varios conjuntos de Meta (GUIA GRATIS: cuatro). El gasto se repartía entre ellos, pero los leads, agendas y ventas iban enteros al conjunto principal, el de más gasto: «Winners | Guía Gratis | MX+PE» mostraba gasto y ceros (Mario, 04/11).
- **Decisión:** el motor de automatizaciones ya guarda el anuncio de Meta del que vino cada DM (`AutEjecucion.meta_ad_id`). `anuncios_atribucion_service.por_persona` liga a cada persona y palabra clave con el conjunto de ese anuncio (solo si la palabra clave del anuncio es la de la entrada). `anuncios_service.tablero` suma por conjunto los entrantes, calificados, agendas, ventas y cobrado de esas personas (`atribuido_por_grupo`) y la tabla (`agruparFilas`) los pasa del grupo principal al conjunto del anuncio. Lo que no trae anuncio (comentarios, orgánico, ManyChat) queda en el conjunto principal, como antes. Una agrupación a mano manda: todo va al conjunto elegido.
- **Qué se pierde:** la cifra de un conjunto sigue siendo parcial: solo se atribuyen los DM que vienen de un anuncio (en GUIA GRATIS, 36 de 189 entradas), así que el costo por lead de un conjunto con solo esos leads sale más alto que el real. Los números por serie diaria no se mueven.
- **Consecuencias:** sin migración. El total de cada palabra clave y los totales de la tabla no cambian; solo cambia en qué conjunto se cuentan. Los anuncios de Meta con `clave` distinta de la entrada no atribuyen.

## ADR-W092: Finanzas › Cobros, cada cobro con su bruto y su neto

- **Fecha:** 2026-11-04 · **Subsistema:** Finanzas · **Estado:** implementado.
- **Contexto:** Mario quiere cotejar contra las transferencias reales el cash de cada closer (por ejemplo, los $14,119 brutos y $13,442 netos de Jean Carlo en octubre). Revisar › Ventas muestra el neto solo como total y no se puede bajar cobro por cobro con el procesador.
- **Decisión:** una séptima pestaña en Finanzas, «Cobros» (`Cobros.jsx`, `GET /public/finance/cobros` en `finance_cobros.py`). Lista los cobros completados del período (`ventas_del_periodo`, de todo el equipo) con fecha, cliente, tipo de pago, procesador, bruto (`monto`), neto (`cash_neto`) y comisión. Tiene filtro por closer, buscador, totales y descarga en CSV de lo que se ve. El neto lleva `*` cuando es estimado con la comisión promedio y no el del extracto (`tiene_comision_real`). Las filas salen de `_fila_venta`, así que cierran con Revisar › Ventas.
- **Qué se pierde:** nada. La pestaña es de solo lectura: las correcciones se siguen haciendo en Diferencias o en la ficha.
- **Consecuencias:** misma permisión que el resto de Finanzas (`finance_admin_required`).

## ADR-W093: El gasto de los anuncios «LM Funnel» va a OBTENER GUIA

- **Fecha:** 2026-11-04 · **Subsistema:** Marketing › Palabras clave · **Estado:** implementado en local, sin desplegar. Pedido de Mario (Loom del 04/11) y auditoría de Kerwin en producción, solo lectura.
- **Contexto:** los anuncios de la campaña «LM Funnel – Testing Ads» dicen «Pide gratis al DM la guía de APROBACIÓN…» y no piden escribir ninguna palabra. `detectar_clave` los asignaba por el nombre del conjunto («Guía Steps», «Guía Perú», «General»), pero sus leads entran como OBTENER GUIA. En los 30 días al 04/11, OBTENER GUIA tenía 838 entrantes, 2 ventas, $3.781 cobrados netos y $0 de gasto, mientras GUIA STEPS acumulaba $556 con 0 entrantes. El ROAS de ambas filas salía engañoso. Al pausarse esos anuncios (16–27/10), los entrantes semanales de OBTENER GUIA bajaron de ~400 a 3.
- **Decisión:** un anuncio de guía por DM cuya campaña empiece por «LM Funnel» toma la palabra clave general OBTENER GUIA, sin mirar el país del conjunto (regla 2b de `detectar_clave`). Un anuncio que pide escribir una palabra concreta («Comenta…») sigue yendo a esa palabra. Simulado en producción: 36 anuncios cambian y $1.614 de gasto pasan a OBTENER GUIA (de GUIA GRATIS $888, GUIA STEPS $556, GUIA PERU $170).
- **Qué se pierde:** si algún día un lead de esos anuncios escribe una palabra de país, se cuenta como de ese país, pero su gasto queda en OBTENER GUIA. Los anuncios de «SPI-TRIPODE» y «Winners» siguen por su conjunto.
- **Consecuencias:** sin migración. El cambio aplica cuando corre `mapear_automatico` (cada sincronización de Meta): hasta entonces las claves guardadas no cambian. El total de gasto no se mueve; solo cambia en qué fila se muestra. ROAS estimado de OBTENER GUIA tras el cambio: New Cash 1,4x y Total 2,3x.

## ADR-W094: Finanzas › Cobros coteja cada cobro contra los CSV de Stripe y Hotmart

- **Fecha:** 2026-11-04 · **Subsistema:** Finanzas · **Estado:** implementado. Sigue a ADR-W092.
- **Contexto:** Mario cotejó a mano los cobros de octubre contra los CSV de Stripe y Hotmart en una página aparte, y los números no se podían leer contra los de la plataforma (otros totales, otra cantidad de cobros). Pidió que el cotejo esté en la pestaña Cobros, neto contra neto, sin las comisiones de las pasarelas.
- **Decisión:** `GET /public/finance/cobros` cruza cada cobro con los CSV subidos usando `conciliacion_service.conciliar` (la regla de Diferencias) y le suma el neto del CSV, la diferencia contra el neto del sistema y un estado: coincide, neto distinto, otra pasarela, no está en el CSV (o falta subir el de su pasarela), transferencia u otro medio. También devuelve los cobros de los CSV sin venta (sin reportar). Las transferencias se aprueban a mano con una `ConciliacionRevision` de clave `v<id>`, la tabla de las revisadas de Diferencias, así que no hace falta migración. La pestaña muestra neto sistema, neto CSV, diferencia y para revisar; tiene filtro por estado y por closer, sube los CSV desde ahí y saca la columna y el KPI de comisiones.
- **Qué se pierde:** la columna de comisión de la pasarela por cobro (sigue en Diferencias). Un CSV que no se reconoce solo se sube desde Diferencias, que deja elegir la pasarela.
- **Consecuencias:** Cobros y Diferencias leen los mismos CSV y la misma regla de cruce. El neto del sistema de un cobro no verificado sigue siendo el estimado: la diferencia lo muestra.

## ADR-W095: Las pantallas comerciales muestran el cash en neto

- **Fecha:** 2026-11-04 · **Subsistema:** Dirección comercial / Closer / Setter / Admin · **Estado:** implementada en local en una primera parte, sin desplegar. Pedido de Mario («no quiero ver bruto, quiero ver neto») y de Kerwin («todas las pantallas»).
- **Contexto:** ADR-W061 pasó Marketing y Workshop a neto, pero el resto seguía en bruto, así que no cuadraban entre sí (los $9.519 netos de Marketing contra los $9.114 brutos de Dirección, 04/11).
- **Decisión:** (1) Neto: «Ingresos por fuente», Revisar › Ventas (monto, orden, subtotales, tira de totales, ficha y exportación), tipos de pago, programas, cash por día y señas del Analizar, Variabilidad, Países, Reportar, ranking y mapa («Cash neto»; sus metas y pesos ahora se miden sobre neto), composición del cash y señas del closer, las ventas sin palabra clave del setter y los widgets de cash del panel admin. (2) Se ven los dos: el panel Cash del Analizar conserva bruto → fees → neto, y el ticket promedio muestra bruto y neto (`ticket_neto`, `average_ticket_neto`). (3) Los libros de pagos por cliente y la conciliación (Diferencias, Cobros) muestran bruto y neto cuando haya un neto que mostrar. (4) El informe diario del closer queda en bruto hasta que se pida el comprobante de pago al reportar una venta, para tener la comisión exacta en ese momento.
- **Qué se pierde:** el monto de una venta en Revisar ya no es el precio cobrado sino lo que entra a caja (el precio está en la ficha y en Finanzas › Cobros). Las metas del ranking de closers guardadas en bruto quedan medidas en neto.
- **Consecuencias:** sin migración. Pendiente de esta decisión: tickets del closer y el ranking en las dos versiones, la página pública de rendimiento del closer, el Simulador, los libros por cliente, y el informe diario del closer.

## ADR-W096: Una venta hereda la palabra clave que el setter le puso a la agenda del mismo cliente

- **Fecha:** 2026-11-04 · **Subsistema:** Marketing / Setter · **Estado:** implementada. Pregunta de Kerwin: si ya hay Inbox, ¿se pueden poner las palabras clave de las ventas solas para que el setter tenga menos trabajo?
- **Contexto:** medido en producción (04/11), Elias tenía 24 clientes con ventas sin palabra clave ($10.533 brutos) y Paula 1. Ninguno de los 24 coincide con un contacto del Inbox (1.924) por usuario de Instagram, usuario compacto ni nombre: son ventas de leads anteriores al Inbox o sin Instagram cargado. Marketing ya cruza ManyChat y el Inbox (`cruce_conversaciones`) y no encontró nada.
- **Decisión:** si ManyChat/Inbox no encuentra palabra clave, la venta toma la que el setter ya eligió para una agenda del mismo cliente (`Appointment.anuncio_id`) en `anuncios_service.claves_de_cobros`. La elección hecha a mano sobre el cliente (`Client.anuncio_ventas_id`) y lo que encuentre ManyChat o el Inbox siguen mandando.
- **Qué se pierde:** si el cliente tuvo varias agendas con anuncios distintos, gana la más reciente. Es poco: solo 24 agendas llevan una elección explícita del setter.
- **Consecuencias:** sin migración. El efecto es chico (2 de 24 en la medición, que además usó una regla más amplia); el resto de ventas viejas sin palabra clave se asigna a mano en Mis agendas › Pendientes › Ventas. Las ventas nuevas de leads que entran por el Inbox se atribuyen solas.

## ADR-W097: El % de asistencia del triage es sobre las llamadas con resultado; lo que no se reportó o no ocurrió se ve aparte

- **Fecha:** 2026-11-04 · **Subsistema:** Triage Dashboard (Analizar › Triage) · **Estado:** implementado.
- **Contexto:** Marlon vio 33% de asistencia en Dari (3 de 9) y 59% en el equipo (13 de 22) sin saber qué pasó con el resto: el % dividía por todas las agendas del período, incluidas las que aún no ocurrían o nadie reportó. «Asistencia al closer» (2 de 9) mezclaba igual a los pendientes de llamada con Jean y a los que no asistieron. Pidió también señas y cash en «Por closer».
- **Decisión:** el % de asistencia es `asistieron ÷ (asistieron + no show)`, como el show up del resto de la app; la tarjeta suma «N sin reportar» y «N aún no ocurren», clicables (`sin_reporte` y `por_ocurrir` en `triage_service.metricas`, partidas por la hora de la llamada). Lo mismo en la dona, el embudo (que ya no marca un cuello falso) y «Por persona». Cada pase a closing lleva `estado` (asistio / no_asistio / pendiente / sin_reporte): la tarjeta de closer cuenta asistieron y no asistieron, y los pendientes de llamada van aparte; la lista suma los chips «No asistió al closer», «Pendiente de llamada con X» y «Sin reporte de X». «Por closer» suma Señas (leads con seña) y Cash (señas más pagos completos y splits del lead desde la llamada, con el margen de un día de `ventas_previas`). Un pase cuenta como asistió también si su agenda tiene un estado que implica llamada (venta, seña, seguimiento), no solo `Show up`.
- **Qué se pierde:** los % suben respecto de los de antes y ya no son comparables con capturas viejas; una canceló o reagendó no cuenta en la base. El cash se atribuye por lead (persona o cliente), no por el pago exacto de esa llamada: un lead con pagos de otra venta posterior a la llamada los suma.
- **Consecuencias:** sin migración. Las filas de `por_closer` llevan `senas`, `cobrado` y `no_asistieron`; `leads[].ya_paso` y `leads[].closing.{estado,sena,cobrado}` son nuevos.

## ADR-W098: El reporte del triage se guarda junto y se verifica; la ficha dice cuándo leyó del servidor y permite verificarlo

- **Fecha:** 2026-11-04 · **Subsistema:** Triage (reporte de la llamada) y ficha del lead · **Estado:** implementado.
- **Contexto:** Dari reportaba llamadas que después seguían como pendientes. `triage_service.reportar` guardaba en varios commits (el pase al closer, la venta del low ticket, `acciones.resultado` con su propio commit y al final la calificación): si fallaba un paso intermedio (la nota al closer, el aviso), quedaba `closer_result = 'Show up'` sin `triage_calificacion` (la agenda cuenta como «no reportada»), y al reintentar, el pase ya existente daba «ya pasó al closer». La ficha guarda sola cada cambio y recarga, pero nada le mostraba a la persona que quedó guardado.
- **Decisión:** `reportar` escribe la calificación y el low ticket antes del commit de `acciones.resultado`, así el resultado y la calificación se guardan juntos; si ya hay un pase al closer y la agenda sigue sin calificar, lo adopta en vez de dar error; y tras el commit vuelve a leer la agenda (`_verificar`) y devuelve `verificado` (o un error claro si no quedó como se reportó). La ficha suma la franja `BarraGuardado`: hora de la última lectura del servidor y «Verificar guardado», que vuelve a leer y lista lo que hay guardado (reporte completo o sin completar, asistencia, calificación, confirmación). El título del reporte de triage dice «verificada en el servidor».
- **Qué se pierde:** un reporte que se guardó a medias antes de este cambio no se repara solo: se completa volviendo a reportar la llamada. «Verificar guardado» no reenvía nada (no hay borradores que enviar), solo lee y muestra la base.
- **Consecuencias:** sin migración. Un fallo en la nota al closer ya no deja la llamada pendiente: queda reportada y el error se muestra.

## ADR-W099: Una persona, una palabra clave para todos sus pagos y para sus agendas anteriores

- **Fecha:** 2026-11-04 · **Subsistema:** Marketing / Setter · **Estado:** implementada. Pedido de Kerwin: «si una persona ya tiene una palabra clave, tiene que ser la misma para todo (seña, parcial) y las agendas deberían atribuirse ya con ella».
- **Contexto:** la palabra clave de un pago era la de la última interacción hasta la fecha de ese pago. Laura Orellana pagó una seña el 20/07 (antes de escribir la palabra) y un parcial el 27/07: la seña salía «Sin palabra clave» y el parcial «simulacro 100», aunque es la misma persona.
- **Decisión:** (1) si no hay interacción con palabra clave hasta la fecha del pago o de la agenda, se toma la primera que la persona tuvo después (`_Atribuidor._ultima`, y lo mismo en la bandeja del setter, `palabra_clave_service`). (2) Todos los pagos de una persona (o del mismo cliente) reciben la palabra clave del primero que la tiene (`claves_de_cobros`); la elegida a mano por el setter sigue mandando. (3) Las ventas del setter se ven por mes de pago, con el mismo selector de meses que las agendas: un cliente aparece en cada mes en que pagó y cada chip suma agendas y ventas.
- **Qué se pierde:** una persona que entró por dos palabras clave distintas a lo largo del tiempo queda con la del primer pago atribuible en todos sus cobros. Marketing atribuye algo más de agendas y ventas a la palabra clave que llegó después.
- **Consecuencias:** sin migración. En la copia local del 03/11 ya no queda ningún cliente con pagos de palabras distintas, y un cliente más pasó a «completado». Las ventas muy viejas se pueden dejar sin asignar: el selector por mes permite ir mes a mes.

## ADR-W100: La tabla de Cobros tiene la cabecera fija

- **Fecha:** 2026-11-04 · **Subsistema:** Finanzas · **Estado:** implementado. Sigue a ADR-W094.
- **Contexto:** Con los 48 cobros de octubre, al bajar se perdía qué columna era cada número (neto sistema, neto CSV, diferencia). Mario pidió la cabecera sticky.
- **Decisión:** La tabla de Cobros scrollea dentro de su caja (`.fz-scroll--fija`, alto de la ventana menos 140 px) con la cabecera `position: sticky` arriba. Cada columna lleva debajo qué es (por ejemplo «Neto CSV · Stripe y Hotmart»). Se cargan todos los cobros, sin paginar; al imprimir la caja se abre entera.
- **Qué se pierde:** la tabla ya no crece con la página: tiene su propio scroll.
- **Consecuencias:** solo Cobros usa la caja fija; las otras tablas de Finanzas siguen igual.
## ADR-W101: El origen de cada agenda se guarda una vez (conversación o taller) y la venta lo hereda

- **Fecha:** 2026-11-04 · **Subsistema:** Marketing / Agendas / Ventas · **Estado:** implementada. Pedido de Santi: «trackear conversación → agenda → venta → pago → suscripción con la persona como elemento estable», y que cada agenda (y su venta) sepa de qué workshop viene.
- **Contexto:** la atribución no se guardaba en ningún lado, se recalculaba en cada lectura: la persona lleva a su conversación y se toma la última palabra clave hasta el pago. `sales.appointment_id`, `appointments.keyword` y `appointments.anuncio_id` existían pero casi nunca se llenaban (0 de 120 ventas recientes con agenda y palabra clave). Medido en producción (108 ventas nuevas desde el 04/07): 62 con palabra clave por la regla, 32 de Workshop sin palabra clave (llegan por landing y WhatsApp, su origen es el taller) y 14 de Setting de julio y agosto sin conversación o sin interacciones (datos de ManyChat que nunca entraron). La bandeja «Sin anuncio» mostraba 84 porque mezcla cuotas, renovaciones y Workshop.
- **Decisión:** columnas nuevas `appointments.conversation_id`, `workshop_event_id` y `atribucion` (`link`, `setter`, `conversacion`, `legado`, `workshop`, `ninguna`). `origen_service` fija el origen una vez: Setting con la misma regla de Marketing (`anuncios_atribuidor._Atribuidor`, ahora devuelve también la conversación), Workshop con el último taller hasta el alta de la agenda (o su reunión, si fue antes). La venta nueva recibe su agenda (`sales.appointment_id`: la última reunión de la persona hasta la venta, con un día de margen); renovación y upsell heredan de la primera venta nueva de la persona. Lo nuevo se fija cada 10 min en el scheduler (cubre todos los caminos que crean agendas y ventas, sin tocar cada uno); lo viejo, con `scripts/backfill_origenes.py`. Marketing lee primero lo guardado (`claves_de_cobros`, `_agendas`) y la regla queda de respaldo; la elección del setter (`Client.anuncio_ventas_id`, `Appointment.anuncio_id`) sigue mandando y ahora marca la agenda como `setter` (no se recalcula). La bandeja «Sin anuncio» ya no lista ventas cuyo origen es un taller.
- **Qué se pierde:** la palabra clave de una venta sale de su agenda (tope = la reunión) y no del pago: un pago con una palabra clave nueva entre la reunión y el pago queda con la de la agenda. La regla de una palabra clave por persona (ADR-W099) sigue arriba de esto. Un taller se asigna por fecha, igual que las ventanas de Workshop › Resumen: no hay un dato del lead que diga a qué clase fue.
- **Consecuencias:** migración `f2b4d6e8a1c3`. El link de agenda que salga de la conversación del Inbox propio llenará `conversation_id` con `atribucion = 'link'`, sin inferir. Las 14 ventas viejas de Setting sin conversación siguen en Mis agendas › Pendientes › Ventas para el setter.

## ADR-W102: Las notas de Meet se leen del Drive de team@, no se generan en Work

- **Fecha:** 2026-11-04 · **Subsistema:** Notas de Meet (nuevo) · **Estado:** implementado.
- **Contexto:** se quería tener en Work las notas de las sesiones de venta, de fulfillment y grupales. Los closers usan Gmail personal, que no graba ni toma notas, y los archivos de Meet quedan en el Drive del organizador. Se evaluó que Work creara la sala por la Meet API como team@ y agregara al closer como coanfitrión. Al revisar el Drive se vio que las sesiones ya viven en un calendario compartido del Workspace de thelearnation y que Gemini ya deja «… - Notas de Gemini» (con resumen, próximos pasos, invitado, link al evento y a la grabación) en el Drive de team@ desde, por lo menos, el 30/10/2026.
- **Decisión:** Work solo lee. `app/services/notas_meet/` trae cada 15 minutos los Docs de notas del Drive de team@ con el scope `drive.readonly` (`drive.meet.readonly` lista las notas pero no deja exportarlas: las escribe Gemini, no Meet), los guarda en `meeting_notes` y los cuelga de la agenda por el id del evento que trae el link (`calendar_evento_id` o `google_event_id`) o, si no, por el email del invitado a ±3 h; la persona sale de la agenda o del email. team@ se conecta por OAuth con un link firmado que genera un admin u operador (Operaciones › Integraciones), porque quien tiene esa cuenta no es necesariamente usuario de Work. La ficha suma la pestaña «Reuniones».
- **Qué se pierde:** no se generan resúmenes propios ni se lee la transcripción: se usa lo que escribe Gemini, con su formato. Las reuniones que no organiza el calendario del Workspace (un Meet creado desde un Gmail) no entran. Se descartó la cuenta de servicio con delegación de dominio porque Santi no es admin del Workspace; el OAuth puede vencer y hay que reconectar (avisa a admin).
- **Consecuencias:** hay que habilitar la Drive API y sumar `drive.readonly` a la pantalla de consentimiento del proyecto OAuth de producción. Si más adelante Mario habilita la delegación, se cambia solo `conexion.py`. Las notas internas (fulfillment, grupales) quedan guardadas sin agenda ni persona, por ahora sin pantalla propia.

## ADR-W103: La Academia consulta las notas de Meet por API

- **Fecha:** 2026-11-05 · **Subsistema:** Notas de Meet · **Estado:** implementado.
- **Contexto:** las notas que más interesan son las de las sesiones con estudiantes y las reuniones grupales, que viven en la Academia, no en la ficha de un lead de Work. La Academia ya usa Thalamus como servicio de agenda (`/api/external/academy/agenda`).
- **Decisión:** `/api/external/academy/notas` (`app/api/external/notas_meet.py`), con el token de la Academia: estado de la conexión, link para conectar que vuelve a la Academia, lectura en segundo plano, lista con filtros (`event_id` de la reserva, email del invitado, título, tipo, fechas) y una nota con su contenido. Las notas siguen guardándose una sola vez en `meeting_notes`; la Academia no las copia, las pide.
- **Qué se pierde:** sigue habiendo una sola cuenta conectada para todo Work; no se filtra por quién dio la sesión, porque los emails del equipo se sacan de `guests` (se filtra por alumno, por evento o por título).
- **Consecuencias:** `MeetingNote.to_dict` suma `calendar_event_id`. El contrato está en `docs/agendas_v2_api.md`. La pantalla de la Academia que lo consuma queda del lado de la Academia.

## ADR-W104: Notas de Meet de varias cuentas, con categoría por serie de reuniones

- **Fecha:** 2026-11-05 · **Subsistema:** Notas de Meet · **Estado:** implementado. Amplía ADR-W102 y ADR-W103.
- **Contexto:** las notas de Gemini quedan en el Drive de quien organizó o asistió a la reunión: santiago@ tiene las suyas, mario@ y team@ las de ellos. Con una sola cuenta conectada se pierde lo de las demás. Y de las 810 notas del Drive de santiago@, la mayoría no son ventas: son reuniones del equipo (Educational Team, Developers Team), sesiones con estudiantes (Scale Session, Consultoría) y entrevistas; sin categoría no se pueden separar.
- **Decisión:**
  - **Varias cuentas:** `payload_config.cuentas` guarda un token por email; la lectura recorre todas y cada una lleva su última lectura y su error. Conectar suma la cuenta (Google pregunta cuál, `prompt=select_account`); desconectar saca una sola y sus notas quedan. Un Doc que ya entró por otra cuenta no se duplica (`drive_file_id` único); `account_email` dice de qué Drive salió primero.
  - **Categoría** (`category`: sales, student, team, interview, other) automática, por orden: la elegida a mano para la nota, la regla de su serie, agenda de Work (venta), palabras del título, invitado con suscripción (estudiante), sin invitados de afuera (equipo). La **serie** es la reunión recurrente (el `kind` o el título sin emojis): se categoriza una vez y vale para todas sus notas, también las futuras. Se edita en Operaciones › Integraciones y desde la Academia (`PUT /notas/series`, `PATCH /notas/<id>`).
  - El parseo entiende el formato de título de 2025 («Notas de Gemini: X, fecha»), la zona por sigla («CST», de la cuenta de Mario) y saca de los invitados los calendarios de grupo (`@group.calendar.google.com`).
- **Qué se pierde:** las palabras del título son una heurística: una serie nueva con un nombre raro cae en «otra» o en «equipo» hasta que alguien la categoriza. Las reglas viven en la integración, no en una tabla: no tienen historial de quién las cambió.
- **Consecuencias:** migración `8c3e1f5a7b92` (`account_email`, `series`, `category`, `category_manual`; las notas que ya estaban quedan con la cuenta que había). `GET /notas/estado` cambia de forma: los datos de cada cuenta van en `cuentas` (la Academia todavía no lo consumía). `sincronizar.reprocesar()` recalcula fecha, serie, invitados y categoría de lo guardado sin ir a Google.

## ADR-W105: El buscador del closer no abre la agenda de triage, y un pago sobre ella no es del triage

- **Fecha:** 2026-11-05 · **Subsistema:** Ficha del lead (buscador del mazo, Pagos del historial) · **Estado:** implementado.
- **Contexto:** Jean Carlo no pudo registrar la venta de Eugenia González desde su agenda. El buscador (`GET /closer/leads/<id>/stage`) elige el seguimiento pendiente con la fecha más vieja, y la agenda de triage de Dari («Show up» sin venta) contaba como seguimiento «tomada» sin fecha, así que salía primera. La ficha abría esa agenda, Resultado mostraba el reporte de triage, que un closer no puede usar, y la venta terminó cargada por «Agregar pago» del historial a nombre de Dari, porque ese camino atribuye el pago al closer de la agenda.
- **Decisión:** `get_client_lead_stage(con_triage=...)` deja afuera las agendas de triage para quien no tiene el rol triage, salvo que el lead no tenga otra. `ficha_pagos_service.crear` atribuye a quien lo carga un pago cargado sobre una agenda de triage. La venta de Eugenia se pasó a mano a Jean Carlo.
- **Qué se pierde:** nada para el closer. Un usuario con el rol triage sigue viendo sus agendas de triage desde el buscador.
- **Consecuencias:** ningún otro camino de la ficha cambia. Si alguien abre a propósito la agenda de triage desde otro lado, Resultado sigue mostrando el reporte de triage.

## ADR-W106: Cada pago se verifica con su comprobante, que lee Learnito

- **Fecha:** 2026-11-04 · **Subsistema:** Pagos y nómina (Ficha, Payroll, Diferencias) · **Estado:** implementado.
- **Contexto:** que el closer declare un pago no lo hace cierto. `FinancialSale` tenía desde el 22/10 los campos de verificación (`transaction_*`), pero nada en la app los escribía: los pagos verificados salieron de un cruce a mano del 26/10. Diferencias comparaba los CSV de Stripe y Hotmart, pero no dejaba el resultado en el pago. En los días de pago no se sabía qué venta tenía el cobro comprobado, y el bruto y el neto se mezclaban. Santi: el closer sube la evidencia, que es cualquier archivo y no solo un CSV; Learnito valida; hay confianza, y las incongruencias se ven a fin de mes.
- **Decisión:** `app/services/comprobantes/`. El closer sube el comprobante (imagen, PDF o CSV) al registrar la venta o después, desde Pagos en la ficha (`POST /api/ficha/<agenda>/pago/<pago>/comprobante`). El archivo va al volumen (`COMPROBANTES_DIR`, o `comprobantes/` al lado de `AGENDAS_VIDEOS_DIR`), nombrado por su sha256. Learnito lo lee con Claude desde Work (`claude_service`, `comprobante_pago`, Sonnet 5.5) y `validacion` lo compara con el pago. Un solo nivel: si cuadra, queda `verified`; si no, `unverified` con el motivo. No cuadra cuando hay otro monto, se cargó el neto en lugar del bruto, la fecha está corrida, o el número de operación o el archivo ya respaldan otro pago. Sin archivo, el pago queda `pending`. El closer carga siempre el bruto; el neto sale del comprobante (en una transferencia, el monto) o, si no figura, del promedio de la plataforma, marcado «estimado». Al subir un CSV en Diferencias, lo que coincide queda verificado con el neto de la pasarela, y lo que no aparece o tiene otro monto pasa a `unverified`. La nómina paga igual, marcado: cada venta trae `verificacion` y cada persona `sin_verificar`. El closer lo ve en cada pago de la ficha, en Mis ventas, en el detalle de la venta y en su tarjeta de comisión del mes.
- **Qué se pierde:** el chat de Learnito todavía no recibe comprobantes. Eso necesita que el cerebro de la Academia acepte archivos, un cambio de contrato en los dos sistemas. Los comprobantes en otra moneda no se comparan por monto, porque no hay tipo de cambio: se anota y no resta. El extracto bancario de las transferencias no tiene cierre de mes propio.
- **Consecuencias:** leer cada comprobante cuesta unos centavos y queda en `ai_usage`. Si `COMPROBANTES_DIR` no está y tampoco el volumen de videos, la subida responde 503. Los pagos viejos quedan `pending` hasta que se suba su comprobante o su CSV. Lo que decide el CSV de la pasarela no lo cambia un comprobante: si no aparece en la pasarela, se resuelve desde Diferencias.

## ADR-W107: El CSV de la pasarela es evidencia para auditar, no verifica pagos solo

- **Fecha:** 2026-11-05 · **Subsistema:** Pagos y nómina (Diferencias, verificación) · **Estado:** implementado. Cambia parte de ADR-W106.
- **Contexto:** ADR-W106 hacía que subir un CSV de Stripe o Hotmart en Diferencias verificara o desmintiera los pagos del rango. Al aplicarlo a los CSV de enero a octubre, el emparejamiento habría pasado a «no cuadra» 45 pagos bien verificados: tomaba los montos de Hotmart en moneda local como dólares, contaba la comisión de Stripe como diferencia y mezclaba los rangos de las dos pasarelas. Santi: el CSV no es para detección automática, sirve para poder auditar; el método de emparejamiento se ve cuando se use Finanzas de verdad.
- **Decisión:** la subida del CSV (`POST /public/finance/conciliacion/cargas`) solo guarda sus filas. Ya no llama a `comprobantes.conciliacion.aplicar`, que queda sin uso hasta que se defina el emparejamiento. Quien verifica cada pago es Learnito, con el comprobante que sube el closer. Lo que fundamenta un pago queda en `raw_data['verificacion']`: `carga` y `movimiento` (el CSV y su fila) o el comprobante guardado en el servidor.
- **Qué se pierde:** un pago declarado que no aparece en el CSV ya no se marca solo; hay que mirarlo en Diferencias. El neto de la pasarela ya no pisa el neto del pago al subir el CSV.
- **Consecuencias:** se cargaron los CSV de Stripe y Hotmart del cruce del 26/10 (enero a octubre) y cada pago verificado quedó atado a su fila: 370 de 377 (los 7 restantes son transferencias y dos aceptados a mano). 18 pendientes que coincidían exacto quedaron verificados. Ningún pago se degradó.


## ADR-W108: Al reagendar, el evento de Google sigue a la agenda y el tablero muestra a cada persona una vez

- **Fecha:** 2026-11-05 · **Subsistema:** Agendas (Triage y Closing, Google Calendar) · **Estado:** implementado.
- **Contexto:** Dari reagendó a Gerardo Morales desde Ficha › Resultado › Reagenda (triage). Ese camino, como la reagenda del árbol del closer, la corrección de fecha o de closer, `PATCH /closer/appointments`, reasignar y el Tablero de Agendas, cambia la hora EN LA MISMA fila y no tocaba Google: el evento quedó a la hora vieja y la hora nueva sin evento. Cada 15 min `movidas.py` leía ese evento como «movido en Google» y devolvía la agenda a la hora vieja con otra fila, y el tablero de confirmación, que lista fila por fila, mostró dos tarjetas de la misma persona. Kerwin: una sola agenda a la vista, la anterior solo como traza, y lo que se haga en Triage y Closing se refleja en el Calendar.
- **Decisión:** (1) `app/agendas_v2/evento_sigue.seguir(appt, dueno_anterior_id)` corre después del commit de cada uno de esos caminos: con el mismo dueño mueve el evento (`GoogleService.mover_evento` en su `calendar_id`, Google avisa al lead); si no se puede o cambió el dueño, borra el viejo y crea otro invitando al lead (`a_triage._payload_con_lead`). Un evento ajeno (n8n, Calendly) no se toca: se suelta el vínculo. Si el viejo no se pudo borrar, avisa (`agenda_sin_evento`). No toca llamadas que ya pasaron y nunca rompe la respuesta. (2) `movidas.py` no sigue una «movida» cuando el evento está en una hora de la que Work movió la agenda (`evento_sigue.quedo_atras`, por los logs `reschedule`): pone el evento a la hora de Work. (3) `process_agenda` borra los eventos en su `calendar_id`. (4) `/closer/deck?step=confirmations` y su contador muestran una tarjeta por persona y closer (`agendas_vigentes.una_por_persona`: la próxima que no pasó; una sesión adicional pedida a propósito se ve aparte), y el contador cuenta lo mismo que el tablero.
- **Qué se pierde:** la reagenda que mueve la misma fila sigue siendo una fila: la traza es el log `reschedule` (hora vieja → nueva) y el motivo en el hilo del lead (ADR-W066), no una fila cerrada como en el «Reprogramar» de Confirmación; la opción de pasar todo a dos filas (ADR-W057) sigue sin tomarse. El evento de Calendly de una agenda de n8n queda a la hora vieja en el calendario del closer (no es de Work). Un gemelo vigente que ya existía no se ve en Confirmación pero sigue en la base y pasa a Llamadas cuando su hora llega: se cierra a mano.
- **Consecuencias:** reasignar o corregir el closer de una agenda futura ahora le manda al lead la cancelación del evento viejo y la invitación del nuevo. Ningún cambio de modelo ni migración.

## ADR-W109: Un no show que el closer descarta sigue contando como no show

- **Fecha:** 2026-11-06 · **Subsistema:** Closing (Ficha › Resultado, árbol del reporte de llamada) · **Estado:** implementado.
- **Contexto:** en el árbol, «No show» y después «Descartar» mandaba `process: Lead Perdido`, y `process_agenda` escribía 'Lead Perdido' en `closer_result` encima del no show. La agenda dejaba de contar como no show en el show up y el close rate del closer, del setter y de marketing. Kerwin lo vio comparando el informe diario: la agenda 7075 (Jean Carlo, Paula, 04/11) tenía la nota «No Show marcado» y figuraba como lead perdido. En prod había 13 agendas así desde el 08/10.
- **Decisión:** en `ficha_acciones_service._resultado_del_arbol`, si la rama es «No asistió» y el descarte es 'Lead Perdido', el guardado del mazo lleva `result: 'No Show'` y el descarte se hace sin tocar `closer_result` (`_descartar_sin_pisar`): `closer_processed` y `seguimiento_realizado` en True (el lead sale de los seguimientos, como un Lead Perdido) y una nota «Descartado tras el No Show» con `payload.descarte = 'Lead Perdido'`. El front no cambia. Momentum recibe `asistencia: no_asistio` además de `no_sigue`.
- **Qué se pierde:** la agenda ya no está en el grupo «descartadas» de Analizar ni en la lista «Descartadas»: figura como No show. Que el lead se descartó se lee en la nota y en que no aparece en seguimientos. «Canceló» y después «Descartar» sigue guardando 'Lead Perdido' (las dos cuentan como descartadas, pero la cancelación no se cuenta como tal): no se tocó.
- **Consecuencias:** las 13 agendas viejas se corrigen aparte, solo con el sí de Kerwin. Ningún cambio de modelo ni migración.

## ADR-W110: Un no show descartado lleva la etiqueta «Descartado» en las listas y en Analizar

- **Fecha:** 2026-11-06 · **Subsistema:** Closing y Setting (Revisar, Mis agendas del setter, Analizar › Estados) · **Estado:** implementado. Sigue a ADR-W109.
- **Contexto:** desde ADR-W109 un no show que el closer descarta queda como No show. Kerwin quiere distinguirlo del no show que confirmó y no llegó: el descartado no respondió ningún mensaje. Aprobó el boceto el 06/11 («Me gusta»).
- **Decisión:** `app/services/noshow_descartado.py` marca `descartado: True` en las filas No show que tienen una nota con `payload.descarte` (la del árbol desde el 06/11 y la de la corrección de las 13 viejas). Lo hace `ComercialService.agendas`, así que llega a Revisar, a Mis agendas del setter (`palabra_clave_service`) y a Analizar (`estados_de` suma `descartados` al estado No show). En las listas, `EtiquetaDescartado` (Chip naranja «Descartado», tooltip «No respondió ningún mensaje; el closer lo descartó.») va al lado del chip No show. En Analizar, el grupo No show dice «N descartados · M sin descartar».
- **Qué se pierde:** los no show descartados antes del 06/11 que no estaban en las 13 corregidas no tienen nota y no llevan la etiqueta. La cartera del closer (`/closer/cartera/agendas`) no la muestra: hoy ninguna pantalla lee ese endpoint.
- **Consecuencias:** una consulta más por lista (las notas de las filas No show). Ninguna cifra cambia: el descartado sigue dentro del No show y de su porcentaje.

## ADR-W111: La Proyección del Simulador suma «Cómo cierra el mes» con modelos entrenados y su rango

- **Fecha:** 2026-11-06 · **Subsistema:** Dashboard comercial › Simulador › Proyección · **Estado:** implementado.
- **Contexto:** la Proyección multiplica el ritmo por día hábil de una ventana (mes, 14, 30 o 60 días) por los días que faltan (`modelo.js`): no ve tendencia ni día de la semana. Kerwin pidió proyecciones entrenadas (red neuronal, minimizar el error con gradiente). Una prueba hacia atrás con los datos de prod (mayo–noviembre, proyectar 28 días desde cada lunes) dio que la red neuronal se equivoca más con estos volúmenes (~14 ventas por mes), y que el mejor modelo cambia según la cifra. Kerwin aprobó el boceto el 06/11.
- **Decisión:** `app/services/proyeccion_tendencia.py` (endpoint `GET /comercial/simulador/tendencia`, solo la dirección) proyecta el resto del mes de seis cifras: agendas generadas, asistieron, agendas y entrantes de anuncios, ventas y cash de ventas nuevas. Prueba cinco modelos: ritmo de 30 y de 60 días, regresión de Poisson con día de la semana, la misma con tendencia amortiguada (ajustadas con Newton/IRLS y ridge) y el promedio de ritmo de 30 días más tendencia. Cada cifra usa el que menos se equivocó, y su error es el rango («entre X y Y»). Arriba de la Proyección, el panel «Cómo cierra el mes» muestra cada cifra con lo que ya pasó, el rango, el mes anterior y un selector «Con tendencia / Cálculo actual» para comparar. Se calcula una vez por día y por usuario (cache en memoria).
- **Qué se pierde:** solo cubre el mes en curso (el horizonte de 2 y 3 meses sigue con el ritmo fijo) y no usa las palancas de la Simulación. Una proyección no tiene registros que abrir. El cache es por proceso: cada worker lo calcula la primera vez del día (~4 s).
- **Consecuencias:** sin migración. Las cuentas de la línea base, la Simulación y las comisiones no cambian. Si con más meses de datos la red neuronal pasa a ganar, se suma como un modelo más a la prueba.

## ADR-W112: El show up es los presentes sobre los cuatro destinos de una agenda, por agenda (regla de Mario)

- **Fecha:** 2026-11-06 · **Subsistema:** Comercial (Analizar de closers y setters, Revisar, Estados, Variabilidad, países y segmentos) · **Estado:** implementado.
- **Contexto:** Mario (dueño), vía Kerwin: una agenda se marca por su destino final a la hora de la llamada, y solo hay cuatro: se presentó, canceló, reprogramó o no show (haya confirmado o no). El show up es los que se presentan sobre el total; la segunda llamada es otra agenda y se marca igual. «Si baja, baja.» Work medía asistieron ÷ (asistieron + no show) y por lead (un lead que vino a la 1ª y faltó a la 2ª contaba como presente), dejando afuera canceladas y reprogramadas. Kerwin pidió que en Analizar, para la dirección comercial y los closers, se vea este número.
- **Decisión:** `BASE_SHOW_UP = ASISTIO + ('no_show', 'cancelo', 'reagendo')` en `comercial_vocabulario`; cada fila trae `base_show_up` y `totales_agendas` da `show_up = asistieron ÷ base` y `no_show_pct = no show ÷ base`, por agenda. Lo usan la tarjeta y el embudo de closers, el bloque de setters, Revisar, la dona de Estados (`showUpDe` suma canceladas y reprogramadas), la serie diaria de Variabilidad y las tablas por país y segmento. Las reagendas con cita nueva ya no son fila vigente, así que cuentan por la llamada nueva. Descalificadas, archivadas sin reporte y pendientes no tienen destino y quedan afuera.
- **Qué se pierde:** el show up por lead (`leads_realizadas`/`leads_asistieron`) desaparece del resumen. El bloque de closers sigue sumando las sesiones de triage (Dari, Juliana) con las llamadas de closers. Workshop, Marketing y el reporte viejo del closer (`dashboard_equipo`) conservan su cálculo.
- **Consecuencias:** octubre medido en prod: closers 57,0 % → 57,5 %, Jean Carlo 58,1 → 56,8, Facundo 50,0 → 54,7, Juliana 50,0 → 30,0 (4 canceladas). Ningún dato cambia, solo la cuenta.

## ADR-W113: Descartar un lead no pisa el destino de la llamada (también en «Asistió» y «Canceló»)

- **Fecha:** 2026-11-06 · **Subsistema:** Closing (Ficha › Resultado, árbol del reporte de llamada) · **Estado:** implementado. Extiende ADR-W109.
- **Contexto:** con el show up de Mario (ADR-W112), una agenda «Lead Perdido» no tiene destino y sale del show up. En octubre había 8 en prod (6 de Facundo): todas de la rama «Asistió», el lead se presentó, no compró y el closer lo descartó. Facundo aparecía con 48,9 % en vez de 54,7 %.
- **Decisión:** `DESTINO_AL_DESCARTAR` en `ficha_acciones_service`: si la rama es «No asistió», «Asistió» o «Canceló» y el descarte es 'Lead Perdido', el guardado lleva el destino real (`No Show`, `Show up`, `Cancelado`) y el descarte se hace sin pisarlo (`_descartar_sin_pisar`: fuera de seguimientos y nota «Descartado tras el …» con `payload.descarte`). «No Lead» (descalificar) no cambia.
- **Qué se pierde:** «Lead perdido» deja de aparecer como estado para lo que reporta el árbol; que se descartó se lee en la nota. Los «Lead Perdido» de enero a septiembre (13, sin reporte del árbol) no tienen rama conocida y quedan como están.
- **Consecuencias:** las 8 de octubre se corrigen aparte, solo con el sí de Kerwin. Ningún cambio de modelo.

## ADR-W114: Las agendas por palabra clave se cuentan por persona y por fecha de alta, como Setting

- **Fecha:** 2026-11-06 · **Subsistema:** Marketing › Rendimiento por palabra clave (`anuncios_service._agendas`) e informe diario · **Estado:** implementado.
- **Contexto:** el tablero contaba las citas (`Appointment`) por su `created_at`, una por persona y palabra clave. Ese registro se vuelve a crear al reagendar o sincronizar: el 05/11 sumó a dos personas agendadas el 04/11 (una, después de su llamada) y a una persona del Workshop que antes había escrito por Aprobación. El informe decía «6 agendas» cuando por Setting se agendaron 3, y el costo por agenda salía a la mitad. Kerwin pidió contar «con la fecha real de alta y una vez por persona» y subirlo de una vez.
- **Decisión:** `_agendas` parte de las mismas filas que «Personas con agenda» de Setting (`conteo_agendas_service.personas`, base alta, fuente setting): una por persona, el día en que se agendó. La palabra clave sale de las citas de esa persona (`person_uuid`): primero la que eligió el setter (`anuncio_id`), después el origen guardado y la conversación. `sin_atribuir` pasa a ser las personas de Setting sin palabra clave; las del Workshop ya no entran.
- **Qué se pierde:** una persona sin `person_uuid` en su agenda no se puede cruzar con su cita y queda sin palabra clave. Una persona agendada dos veces en el período cuenta una vez.
- **Consecuencias:** antes → después, en producción: 05/11 de 6 a 3, 04/11 de 7 a 6, 7 días de 34 a 24 y 30 días de 149 a 128 (Obtener Guía 44 → 37, Aprobación 20 → 15, Aplicar 12 → 10). El costo por agenda de 30 días sube de $24,82 a unos $28,90. Las cifras por fuente, setter y closer no cambian: ya contaban por persona y por alta. Sin migración.

## ADR-W115: Una reagenda no es una agenda nueva del setter

- **Fecha:** 2026-11-06 · **Subsistema:** Setting › Agendas generadas (`ComercialService.generadas`: Analizar, Variabilidad, Revisar) e informe diario · **Estado:** implementado.
- **Contexto:** las agendas generadas se cuentan por la fecha en que se creó la cita. Reagendar crea otra cita (a veces la crea la sincronización), y esa persona sumaba otra vez el día de la reagenda. El 05/11 sumaron Gerardo (Elias) y Osvaldo (Paula), agendados el 04/11: Setting decía 5 cuando por primera vez se agendaron 3. Kerwin: «ya es la misma agenda, solo que está en otro momento, no debería aumentar».
- **Decisión:** con base de creación, `generadas` saca a las personas (`person_uuid`) que ya tenían una cita o una fila del tablero de agendas en los 60 días anteriores al período (`_sin_reagendas`, `REAGENDA_DIAS`). Dentro del período sigue contando una por persona y por setter (`_una_por_persona`).
- **Qué se pierde:** una persona cuya primera cita en Work se creó después de su fila del tablero (la sincronizó tarde) no le cuenta al setter ni ese día ni el de la sincronización. Un lead que vuelve después de 60 días cuenta como agenda nueva. La base de reunión no cambia.
- **Consecuencias:** antes → después en producción, del 07/10 al 05/11: sumando día por día, Elias 71 → 56 y Paula 61 → 48; el mes completo, Elias 66 → 65 y Paula 58 → 56. El show up y las ventas originadas salen de las mismas filas. Sin migración.

## ADR-W116: Revisar › Agendas dice quién hizo el triage

- **Fecha:** 2026-11-06 · **Subsistema:** Revisar › Agendas (`ComercialService.filas_de_citas`, `triage_pases`) · **Estado:** implementado.
- **Contexto:** la faceta «Origen» separaba las agendas en directas y desde triage, pero no decía quién las pasó. Kerwin pidió una columna para saber si una agenda viene de Dari, de Juliana o es directa.
- **Decisión:** cada fila de agenda lleva `triage`: la persona de la agenda de triage del pase (`agenda_triage_id`, o el de su cadena si es una reagenda, la misma que ya seguía `origen_de`), o None si llegó directa. Revisar suma la columna «Triage» entre Fuente y Closer y una faceta «Triage» (Dari, Juliana, Directa). La faceta «Origen» queda igual porque el embudo de Closing filtra por ella.
- **Qué se pierde:** nada. Es una consulta más por tabla (las agendas de triage de los pases, en lotes).
- **Consecuencias:** las agendas que no vienen de un pase dicen «Directa», también las de las propias personas de triage, como en «Origen». Sin migración.

## ADR-W117: El embudo de setting compara contra el período anterior

- **Fecha:** 2026-11-06 · **Subsistema:** Analizar › Dashboard con Setters (`DashboardSetters`, `FlujoEmbudo`, `comercial_analitica.resumen`) · **Estado:** implementado.
- **Contexto:** la dirección comercial veía las flechas contra el período anterior en las tarjetas de arriba, pero no en el embudo de punta a punta ni en los paneles Conversión y Después de la agenda. El backend ya calculaba conversión, de cualificado a agenda, show up, generadas y ventas, y no se mostraban. Kerwin pidió las mismas comparaciones en el embudo.
- **Decisión:** el resumen de setters suma `deltas.etapas` (cada etapa del embudo, en % contra el período comparado) y, en cada pestaña de canal, `deltas_canales[canal].etapas` para entrantes, cualificados y agendas. `FlujoEmbudo` acepta `delta` por etapa y lo dibuja bajo el rótulo (bajo el número en el apilado). `Gruesa` y las cajas de Después de la agenda muestran el badge `Delta` de las tarjetas. Se agregan `conv_link` y `ocurridas` a los deltas de setters.
- **Qué se pierde:** nada. Canceladas, reagendadas y no show no llevan flecha: ahí subir es malo y el badge pinta de verde lo que sube.
- **Consecuencias:** el setter ve lo mismo en «Mis datos» (es el mismo tablero). Los embudos de Workshop y Comparativas no pasan `delta` y no cambian. Sin migración.

## ADR-W118: /finanzas es la app de Finanzas (Dashboard, Payroll, Comisiones, Diferencias, Profit)

- **Fecha:** 2026-11-07 · **Subsistema:** Finanzas (`pages/comercial/components/finanzas/app/`, `/public/finance/payroll`, `/public/finance/liquidez`) · **Estado:** implementado.
- **Contexto:** el payroll de octubre se armó fuera de la plataforma, en una página («Payroll Octubre») que Mario aprobó: estado de cada pago (pendiente, en tránsito, pagado, a revisar), copiar el monto para el banco (AirTM con coma decimal), comisiones con su detalle y recibo PDF, el puente sistema contra pasarelas y el profit libre a partir de los saldos de las cuentas. Mario pidió que eso reemplace /finanzas para cualquier período, con el dock, Learnito (con su isotipo animado), los accesos fijados, el menú de sesión y el selector de período de la plataforma.
- **Decisión:** el espacio /finanzas del dashboard comercial pasa a tener seis secciones: Dashboard, Payroll, Comisiones, Diferencias, Profit y Registros (las pestañas que antes eran «Finanzas»: nómina e integrantes, software, anuncios, medios de pago, CSV y cobros). Las personas son la Nómina del mes; las comisiones y su detalle, las de Payroll; los cobros, los de Finanzas › Cobros (que suman `origen`). `monthly_payroll` suma `status`, `movements` (pagos parciales y descuentos) y `sent_at` (cuándo salió la plata); «Pagado» deja `is_paid` en True. La foto de saldos de Profit vive en `finance_liquidity` (un mes, cuentas con sus partes, anuncios gastado, ingresos del mes siguiente y `taken_at`): lo que se paga después de la foto sigue restando, así el payroll queda fijo aunque se marque gente como pagada. Los % de comisión se editan en Comisiones con borrador y «Guardar y aplicar». El dock suma «Falta pagar» y el menú, «Copiar lo que falta pagar» (fijable).
- **Qué se pierde:** la sección Payroll vieja (tiles por persona, filtros de grupos, «Exportar PDF» con la impresión del navegador): sus ventas por persona y la exclusión de ventas quedan en el detalle de comisiones de cada persona. Con un rango personalizado los pagos se ven sumados y no se marcan estados (son de la nómina de un mes).
- **Consecuencias:** migración `c7d1f4a9e2b6`. Un link a `?s=finanzas` abre Registros; uno a `?s=payroll`, el Payroll nuevo. Learnito lleva el isotipo animado solo en /finanzas (`armarMenuSesion({ iconoLearnito })`). Nueva dependencia: `jspdf` y `jspdf-autotable` (se cargan recién al pedir un recibo).

## ADR-W119: corregir el Instagram de una agenda con el de otra persona del mismo nombre las une

- **Fecha:** 2026-11-07 · **Subsistema:** Personas / agendas del setter (`agenda_contacto_service.corregir`) · **Estado:** implementado.
- **Contexto:** Elias quiso corregir el Instagram mal cargado de Grecia Rojo al asignar la palabra clave y le salía «ya es de otra persona»: el Instagram bueno ya lo tenía otra persona (el mismo lead, que había entrado por otro lado). El setter no tiene ficha desde donde arreglarlo y la agenda quedaba sin atribuir.
- **Decisión:** si el dato corregido lo tiene una sola persona y el nombre no lo contradice (`mismo_nombre`: igual, parecido o vacío), es el mismo lead duplicado: la persona de la agenda se fusiona en la dueña del dato (`person_service.fusionar`, con sus clientes) y el dato mal escrito se da de baja. Vale para el Tablero, el mazo del setter y la palabra clave.
- **Qué se pierde:** `corregir` ya no es solo «sin commit»: al unir, confirma la fusión. Si el setter se equivoca de Instagram y los nombres son parecidos, une a dos personas distintas (queda el evento `fusion` para deshacerlo a mano).
- **Consecuencias:** con otro nombre o con varias dueñas sigue el 409, ahora diciendo de quién es el dato. Sin migración.

## ADR-W120: cada campaña del Inbox guarda su log de cambios

- **Fecha:** 2026-11-09 · **Subsistema:** Inbox › Campañas (`automatizaciones/campanas.py`, `/api/inbox/campanas`) · **Estado:** implementado.
- **Contexto:** Meta subió «SETTING FUNNEL | ROAS MAX» con nueve palabras; cuatro (CURSO GRATUITO, APROBACIÓN, QUIERO APLICAR, GUÍA STEPS) ya estaban en «Winners Reels MX + PE» y «LM Funnel». Una palabra no puede estar en dos campañas vigentes, así que hay que moverlas, y al moverlas no quedaba rastro de que habían sido de otra campaña ni desde cuándo.
- **Decisión:** `aut_campanas.cambios` (JSON, solo se agrega) anota en cada guardado quién, cuándo, `creada`/`editada`, un motivo opcional y qué cambió: palabras y campañas de Meta como `{agregadas, quitadas}`; el resto como `{antes, despues}`. Un guardado sin diferencias no anota. `GET /api/inbox/campanas/<id>/cambios` lo devuelve del más nuevo al más viejo.
- **Qué se pierde:** nada. Los cambios anteriores a hoy no tienen log (las campañas existentes arrancan vacías).
- **Consecuencias:** migración `e8b2c4d6f1a3`. Las entradas ya registradas siguen con su campaña (`AutEjecucion.campana_id`), así que mover una palabra no cambia las métricas de lo que ya entró. Todavía no hay pantalla que muestre el log.
## ADR-W121: un solo servicio para los avisos a Discord, todos con imagen

- **Fecha:** 2026-11-09 · **Subsistema:** Avisos a Discord (`app/services/discord_avisos/`, `agendas_v2/avisos_discord.py`, `/api/external/academy/discord/aviso`) · **Estado:** implementado.
- **Contexto:** solo los avisos de agenda salían como imagen (nombre y WhatsApp en el texto para buscar, el resto en la tarjeta). La venta la anunciaba n8n con el webhook de ventas; la conversión de seña tenía su texto propio, sin webhook configurado, así que no salía nunca; el resultado de una llamada no se avisaba; la Academia mandaba Onboarding, reactivación, Momentum y tours en texto y el upsell con una imagen propia.
- **Decisión (Santiago, 09/11):** todos los avisos pasan por `discord_avisos/envio.py` (webhook o el bot del equipo, por canal) con la misma forma: en el texto, título, nombre y número; el resto, en la imagen (`templates/reports/aviso.html`, que comparte estilos e íconos con la de agenda en `_tarjeta.html`). Se suman: la **venta o cobro** (`venta.py`, desde `post_to_sheets` con el mismo interruptor que n8n: monto, programa, método, closer, origen, saldo y plan de cuotas, y si convirtió una seña) y el **resultado de cada llamada** (`resultado.py`, desde la ficha, el triage y el mazo; no repite un mismo resultado guardado dos veces). La venta va a **#wins** siempre y a **#onboardings** si entra un alumno nuevo (completo, primer pago o seña), como hacía n8n; el resultado va a **#onboardings de fulfillment**. La Academia pide los suyos a Work (`POST /api/external/academy/discord/aviso`, Academia ADR-210).
- **Qué se pierde:** el flujo «New Sales» de n8n se apaga entero: sus textos a #wins y #onboardings, el WhatsApp de dos plantillas a un número fijo que nadie identifica (+55 41 8826-7607; la bienvenida al alumno nunca le llegaba al alumno), la página de Notion, el «responsable» al azar y el cash collect con comisión estimada (lo reemplazan los pagos reales). El mail de bienvenida con link de ZapSign ya estaba apagado (el contrato se firma en la Academia). El texto de «conversión de seña» desaparece: lo dice un chip de la tarjeta de la venta. El reenvío de una venta desde el admin o la corrección en el mazo siguen yendo solo a n8n.
- **Consecuencias:** variable nueva en Work: `DISCORD_BOT_TOKEN` (el bot del equipo publica en #onboardings y #wins; sus IDs van en el código y se pueden pisar con `DISCORD_ONBOARDINGS_CHANNEL_ID` y `DISCORD_WINS_CHANNEL_ID`). Sin bot, la venta y el resultado no salen (queda en el log). Las agendas se ven igual. Sin migración.

## ADR-W122: cada anuncio de Meta muestra su miniatura y abre su publicación de Instagram

- **Fecha:** 2026-11-09 · **Subsistema:** Marketing › Meta Ads (`meta_ads_service`, `ArbolMeta`) · **Estado:** implementado.
- **Contexto:** para reconocer un anuncio (por ejemplo, un ganador de Winners reciclado en ROAS MAX) había que ir al Administrador de anuncios: en la plataforma solo se veían el nombre y el texto.
- **Decisión:** la ficha del anuncio trae del creativo `thumbnail_url` e `instagram_permalink_url` (`meta_anuncios.miniatura` y `publicacion_url`), también en la sincronización liviana, porque la URL de la miniatura es firmada y vence. En Campañas, conjuntos y anuncios, cada fila de anuncio muestra la miniatura (32 px); al tocarla se abre la publicación en Instagram.
- **Qué se pierde:** nada. La miniatura es la de 64 px de Meta (no da para verla grande) y se descarta la vista previa embebida (iframe de Meta, que vence a las horas).
- **Consecuencias:** migración `f3a5c7e9b1d4`. Los anuncios vigentes la traen en la próxima sincronización liviana (al volver a la pestaña Meta Ads); los viejos sin gasto reciente, en una sincronización completa del tramo.

## ADR-W123: el correo de la plataforma sale por la API de Gmail desde Work

- **Fecha:** 2026-11-09 · **Subsistema:** Correo saliente (`app/services/correo.py`, `/google/correo/conectar/<firma>`, `/api/external/academy/correo`) · **Estado:** implementado.
- **Contexto:** la Academia no tiene correo propio; su bienvenida la mandaba n8n con su Gmail y «Olvidé mi contraseña» no salía. Se saca n8n este mes. El SMTP de Gmail pide contraseña de aplicación y verificación en dos pasos, que no se le puede poner a team@ (la usan varias personas).
- **Decisión (Santiago, 09/11):** Work conecta una cuenta de Google (team@) **solo con `gmail.send`**, en una autorización aparte (sin `include_granted_scopes`): no toca las de Calendar ni las del Drive de las notas de Meet. El token vive en `integrations` (clave `correo`). La Academia manda cada mail como MIME a `POST /api/external/academy/correo` y Work lo envía con `users.messages.send`. Se conecta con un link firmado (24 h, un uso) que abre quien tiene la cuenta.
- **Qué se pierde:** si la cuenta se desconecta no sale ningún mail de la Academia hasta reconectarla (Work avisa a admin). El remitente es siempre la cuenta conectada. Sin pantalla todavía: el link se genera por consola (`correo.link_para_conectar`).
- **Consecuencias:** el proyecto de Google Cloud tiene que tener la API de Gmail habilitada. Sin migración.

## ADR-W124: Work deja de usar n8n

- **Fecha:** 2026-11-09 · **Subsistema:** Ventas (`sheets_service.post_to_sheets`, reenvío de la venta) · **Estado:** implementado.
- **Contexto:** con los avisos de venta en Work (ADR-W121) y el correo por Gmail (ADR-W123), lo único que Work seguía mandando a n8n era el webhook de cada venta (`VENTAS_WEBHOOK`), a un flujo ya apagado. El «Reenviar webhook» de una venta y la corrección desde el mazo también iban ahí.
- **Decisión (Santiago, 09/11):** se borra el envío a n8n (`_trigger_n8n_webhook`, `build_sale_webhook_payload`). El interruptor de la ficha («Avisar en Discord») y «Reenviar aviso» de una venta mandan de nuevo la tarjeta de Discord de la venta. La ruta `/public/financial-sales/<id>/resend-webhook` conserva su nombre.
- **Qué se pierde:** nada en uso: los flujos de n8n (New Sales, Mail Academia, New Call y New Call Form) quedan apagados. `VENTAS_WEBHOOK` queda sin leer.
- **Consecuencias:** sin migración.

## ADR-W125: las visitas con UTM escritas a mano se asignan a su anuncio de Workshop por el código del nombre

- **Fecha:** 2026-11-09 · **Subsistema:** Workshop › Tráfico (`app/services/utm_etiquetas.py`, `workshop_trafico`, `workshop_meta_service._landings_entre`) · **Estado:** implementado.
- **Contexto:** del 27/10 al 09/11 los anuncios TC1 a TC5 llevaban en la dirección `utm_content=tc1_pp_a4` y `utm_campaign=tc_pe_co`, escritos a mano. Work atribuye por el número de Meta (`{{ad.id}}`, `{{campaign.id}}`), así que unas 1.000 visitas y 150 clics al grupo quedaban «sin anuncio». El 09/11 Mario cambió TC1 a `{{ad.id}}`/`{{campaign.id}}`.
- **Decisión:** una etiqueta que no es número y empieza con letras y dígitos (`tc1_…`) se traduce al anuncio de Workshop cuyo nombre empieza con ese código («TC1 | …»), y la campaña, a la de ese anuncio. Solo si hay un único anuncio con ese código; si no, la etiqueta queda como vino. Los números de Meta no cambian.
- **Qué se pierde:** si se duplica un anuncio con el mismo código, sus etiquetas viejas dejan de traducirse (quedan «sin anuncio», como antes). `link_in_bio` y otras etiquetas sin código siguen sin anuncio.
- **Consecuencias:** sin migración. La forma correcta sigue siendo `{{ad.id}}` en «Parámetros de URL» de cada anuncio; esto solo recupera lo que ya entró con etiquetas.

## ADR-W126: la triage ve el tablero de la dirección y las agendas que no llegaron no cuentan

- **Fecha:** 2026-11-09 · **Subsistema:** Triage (`TriageDireccion`, `triage_alcance`, `/api/triage/metricas`) y show up del closer (`comercial_agendas`) · **Estado:** implementado.
- **Contexto:** Marlon vio que las triages solo tenían Hoy, 7 y 30 días en Métricas (una pantalla vieja) y que las agendas de mañana o pasado con el closer les aparecían como faltantes: el embudo medía «Asistieron al closer» contra todos los que pasaron, incluidos los que todavía no tienen la llamada. También pidió que en el show up del closer cuenten las agendas cuya hora ya pasó sin reporte, y nunca las que todavía no llegan.
- **Decisión:** Métricas de la triage es el tablero Triage de Dirección comercial (`DashboardComercial triage`), con los mismos períodos (Este mes, Mes pasado, Personalizado…) y paneles. El backend le manda a la triage su total, sus días, sus pases y sus leads, y en «Por persona» las cifras de todas para compararse («Vos y el equipo», sin leads de las demás). Con el closer, las pendientes de llamada se parten en «sin reportar» y «por venir», y el embudo mide contra las que ya tuvieron resultado. En el show up del closer la base suma las pendientes con `ya_paso`.
- **Qué se pierde:** la pantalla vieja de Métricas (`TriageMetricas.jsx`). El show up baja mientras haya agendas pasadas sin reporte (medido en prod: equipo de octubre 55,4 % → 54,7 %; noviembre 56,0 % → 53,8 %).
- **Consecuencias:** la asistencia de la triage sigue como la de la dirección (asistieron sobre asistieron + no show). Sin migración.

## ADR-W127: las Momentum las organiza team@ e invita al closer

- **Fecha:** 2026-11-09 · **Subsistema:** Agenda de la Academia en modo ventas (`app/api/external/agenda.py`, `app/agendas_v2/organizador.py`) · **Estado:** implementado.
- **Contexto:** el reporte de la Momentum se quiere precargar con la nota de Gemini de la llamada. La Momentum se creaba en el calendario de ventas del closer, con su cuenta: la reunión era suya y Gemini dejaba la nota (si la dejaba) en su Drive, que Work no lee. De las 8 Momentum al 09/11/2026, ninguna tenía nota; tampoco las 20 llamadas de venta con asistencia de Jean Carlo en dos semanas. Facundo usa Gmail personal, que no toma notas. Se había acordado que team@ cree el evento y lo ponga en el calendario del closer, como ya hacen las sesiones de fulfillment (ADR-W102).
- **Decisión:** `/agenda/reservas` en modo ventas crea el evento con Meet como team@, en su calendario «Momentum · closers» (se crea la primera vez; el id queda en `integrations`, clave `momentum_calendario`), e invita al alumno y al email del closer: le llega a su calendario como invitación. Work no tiene token propio de team@: usa el de alguna persona de fulfillment que la conectó para sus sesiones. La agenda guarda `agenda_payload.organizador` y `calendar_id`; mover, cancelar y borrar el evento (Academia, ficha, `evento_sigue`, `closer_service`, `booking_service`) usan la cuenta de team@ (`organizador.dueno`). Sin nadie con team@ conectado, se crea como antes en el calendario del closer. `MOMENTUM_ORGANIZADOR` cambia la cuenta.
- **Qué se pierde:** el closer ya no es dueño del evento: no puede moverlo ni cancelarlo en su Google (lo hace la Academia o la ficha). La Momentum no se vincula para `movidas` (la buscaría en el calendario del closer). Las Momentum ya agendadas siguen en el calendario del closer hasta que pasen.
- **Consecuencias:** la nota de Gemini queda en el Drive de team@ si la reunión toma notas (team@ la organiza; alguien con Gemini tiene que activarlas o tenerlas automáticas). El closer ve la Momentum en su calendario como invitación y su freebusy la cuenta.

## ADR-W128: la Momentum se crea con las notas de Gemini, la transcripción y la grabación automáticas

- **Fecha:** 2026-11-09 · **Subsistema:** Momentum (`app/services/meet_config.py`, `app/services/google_aparte.py`) · **Estado:** implementado.
- **Contexto:** con team@ como organizadora (ADR-W127), la nota queda en su Drive solo si alguien activa «Tomar notas» en la reunión. Los closers no lo hacen. La API de Meet v2 deja que el organizador pre-configure una reunión creada por Calendar (`spaces.patch`, `config.artifactConfig`) con el permiso `meetings.space.settings`.
- **Decisión:** al crear la Momentum como team@, Work busca la reunión por su código (`spaces.get` con `spaces/abc-defg-hij`) y prende las notas de Gemini, la transcripción y la grabación automáticas. team@ se conecta con ese único permiso en una autorización aparte, como el correo: las dos usan `google_aparte.Autorizacion` (clave `meet` en `integrations`; link firmado `/google/meet/conectar/<firma>`). La agenda guarda si quedó configurada (`agenda_payload.meet_notas`). Si falla, la Momentum se crea igual y queda en el log.
- **Qué se pierde:** la ruta propia del correo (`app/api/correo.py`): ahora es `/google/<clave>/conectar/<firma>`, con la misma dirección para el correo. Los links de correo sin usar dejan de valer.
- **Consecuencias:** los artefactos se generan cuando entra a la reunión alguien con permiso para tomarlos (una cuenta del Workspace con Gemini); con un closer de Gmail personal y un alumno de afuera puede no generarse nada. Hace falta la API de Meet habilitada en el proyecto de Google Cloud. La grabación y la transcripción también quedan en el Drive de team@.

## ADR-W129: el reporte de la Momentum pregunta si el alumno sigue y arma su plan de pago

- **Fecha:** 2026-11-09 · **Subsistema:** Ficha › Resultado (`arbolResultado.momentum.js`, `app/services/momentum_reporte.py`), aviso a la Academia y a Discord · **Estado:** implementado.
- **Contexto:** la Momentum se reportaba con el árbol de una llamada de venta (decisor, oferta, «¿se cerró?»), que no dice lo que importa: si el alumno sigue y cómo paga el saldo. Santiago pidió que se parezca al reporte de venta, con lo básico, tomado de la nota grabada, y que el mensaje que sale sea mejor.
- **Decisión:** en una Momentum (`identidad.momentum` = `sena` | `cierre`), después de «Asistió» la ficha pregunta «¿Sigue en el programa?» (o «¿Hace el upsell?»): **pagó** (la venta de siempre), **con plan de pago** (hoy no paga: total del programa y plan del saldo, solo si no tiene cuotas por cobrar; se arma con el reporte por `plan_cuotas`), **lo está pensando** (objeción y seguimiento) o **no sigue** / «no por ahora» (motivo). Cada respuesta completa decisor, oferta y cierre, así el resto del árbol, el mazo y las métricas siguen iguales. A la Academia va `pago`, `plan` (resultado nuevo: «Sigue con plan de pago»), `pensando` o `no_sigue`. La tarjeta de Discord dice eso mismo y, con plan, sus cuotas. Si la llamada tiene nota de Gemini (ADR-W127/W128), `GET /ficha/<id>/momentum/nota` la lee con Claude (Haiku) y propone las respuestas; «Usar en el reporte» las precarga y el closer revisa. La lectura queda guardada en la agenda (`agenda_payload.momentum_nota`).
- **Qué se pierde:** en la Momentum ya no se pregunta por el decisor ni por la oferta (quedan en sí).
- **Consecuencias:** la Academia tiene que aceptar `plan` (Academia, `MomentumResultService::PLAN`). La nota llega unos minutos después de la llamada: si el closer reporta antes, no hay precarga.
## ADR-W130: Correlaciones de Workshops corrige por azar, espera a que maduren las ventas y descarta datos imposibles

- **Fecha:** 2026-11-09 · **Subsistema:** Workshop › Correlaciones (`workshop_correlaciones_service`, `MapaCalor`, `RankingObjetivo`, `CorrelacionesTab`) · **Estado:** implementado.
- **Contexto:** un análisis de los 18 talleres (08/07 al 05/11) encontró que la pestaña marcaba como «menos probable que sea azar» pares con p < 0,1 sin corregir por las 190 comparaciones (31 pares de negocio marcados), metía talleres de días con 0 ventas porque sus cuotas no se cobraron, calculaba el show up de citas sobre las agendas (el Resumen usa las citas reportadas), daba la confianza siempre con el p de Pearson y no marcaba como «por construcción» ventas/ROAS, close rate/cash y close rate/ROAS. Había porcentajes de más de 100% (Entrada a WhatsApp del 05/11, 113%).
- **Decisión:** (1) el punto del mapa y la confianza se leen sobre el q de Benjamini-Hochberg (10%), calculado por método sobre los pares de negocio; (2) Spearman tiene su propio p; (3) ventas, cash, ticket, close rate y ROAS no cuentan los talleres de menos de 30 días; (4) show up de citas = asistentes a la llamada ÷ citas reportadas (sin ese dato, agendas), como el Resumen; (5) se suman los tres pares «por construcción»; (6) un porcentaje de más de 100% se excluye. Cada exclusión sale en los avisos de la pestaña.
- **Qué se pierde:** menos pares marcados (16 en vez de 31 con la regla vieja), y los talleres del último mes no aportan a las métricas de venta hasta cumplir 30 días. El p sigue siendo la aproximación de Fisher, no una permutación.
- **Consecuencias:** sin migración. La celda trae `por_metodo` (`p`, `q`, `firme`, `confianza` por método); `p` y `confianza` arriba siguen siendo los de Pearson para lo que ya los leía.

## ADR-W131: las sesiones de la Academia en team@ también salen con las notas automáticas

- **Fecha:** 2026-11-09 · **Subsistema:** Agenda de la Academia (`app/api/external/agenda.py`) · **Estado:** implementado.
- **Contexto:** las sesiones de fulfillment ya se crean en un calendario de team@ (ADR-W102) y Work ya lee sus notas, pero la nota solo se escribía si alguien la activaba en la reunión: cerca del 60 % de las sesiones tenía nota. Con ADR-W128, Work puede dejar una reunión de team@ con los artefactos automáticos.
- **Decisión:** al crear (`/agenda/reservas`) o vincular (`/eventos/<id>/vincular`) una sesión de una cuenta que la Academia conectó con team@, Work prende las notas de Gemini, la transcripción y la grabación de su Meet (`meet_config.activar_artefactos`). Las sesiones ya agendadas se configuraron una vez a mano. Las de quien da sesiones con su cuenta propia quedan como estaban.
- **Qué se pierde:** nada; si Google falla, la sesión se crea igual y queda en el log.
- **Consecuencias:** las sesiones de team@ se graban siempre (Meet avisa a los participantes) y ocupan Drive de team@. La nota se genera si entra alguien con Gemini.

## ADR-W132: en Marketing, «APLICAR» se cuenta como «QUIERO APLICAR»

- **Fecha:** 2026-11-09 · **Subsistema:** Marketing › Anuncios por palabra clave (`clave_de_reporte` en `app/models/marketing.py`; `anuncios_claves_service`, `origen_service.clave_guardada`, `anuncios_service._gasto`) · **Estado:** implementado.
- **Contexto:** hasta el 23/10 ManyChat guardaba como «APLICAR» a quien comentaba «QUIERO APLICAR» (no existía esa palabra). Al crearse «QUIERO APLICAR», los anuncios de Meta pasaron a esa clave con todo su gasto, y las ~850 entradas viejas siguieron en «APLICAR»: una fila con ventas y sin gasto (07/11, 7 días: $436 de New Cash y $0 de gasto) y otra con gasto y retorno bajo.
- **Decisión:** al contar (entradas, agendas, ventas, cobrado y gasto) «APLICAR» se lee como «QUIERO APLICAR» (`CLAVES_EQUIVALENTES`). No se tocan datos ni `clave_de_palabra`, que el bot del Inbox usa para emparejar sus campañas.
- **Qué se pierde:** la fila «APLICAR» deja de verse aparte en el tablero.
- **Consecuencias:** sin migración. Verificado en producción (solo lectura): con los totales iguales, «QUIERO APLICAR» pasa en 30 días al 08/11 de 97 a 143 entrantes, de 10 a 17 agendas, de 0 a 1 venta y de ROAS 0,21 a 1,38; en octubre, de 0 a 1,88. Otra pareja así se suma al diccionario.

## ADR-W133: la disponibilidad del equipo la manda Leadership y Thalamus lee su copia

- **Fecha:** 2026-11-11 · **Subsistema:** Agendas 2.0 (Thalamus) › Disponibilidad (`app/agendas_v2/leadership.py`, `app/api/external/leadership.py`; Leadership ADR-040) · **Estado:** implementado.
- **Contexto:** cada sistema tenía su «cuándo puede»: el horario de la persona de Team (closers), el que mandaba la Academia en cada pedido (staff) y nada de los rituals de Leadership, así que se podía agendar encima de uno. Leadership pasa a ser el dueño.
- **Decisión:** Leadership manda la foto de la persona en cada cambio (`PUT /api/external/leadership/disponibilidad`, `LEADERSHIP_INBOUND_API_TOKEN`) y queda en `sched_perfiles.datos.leadership` (sin migración). Solo cuenta si la persona cargó su horario allá (`definida`): (1) closer → su horario (a la media hora: el inicio sube, el fin baja) y su zona pasan a su persona de Team, y en Configuración se ve de solo lectura; (2) staff de la Academia → `/agenda/horarios` usa ese horario y no el que manda la Academia; (3) sus bloqueos y rituals con hora suman como ocupado al ofrecer horarios (`_ocupacion`, `/agenda/horarios`) y se escriben en su Google Calendar elegido (`extendedProperties.private.leadership`), así también los ve el chequeo de Google antes de reservar y su agenda de la Academia. `LEADERSHIP_GOOGLE_SYNC=0` apaga Google. Una foto con la misma `version` no hace nada. `guardar_perfil` conserva `leadership` y `leadership_google`.
- **Qué se pierde:** la dirección comercial puede seguir cambiando el horario de un closer en Team, pero la próxima foto de Leadership lo pisa. Un ritual llamado «Capacitación…» no bloquea por Google (`es_capacitacion`), solo por la foto.
- **Consecuencias:** quien no cargó su horario en Leadership sigue exactamente igual. Para volver atrás con una persona, se vacía su horario en Leadership: su horario de Team queda como estaba y se borran de su Google los eventos que puso Leadership.

## ADR-W134: las reuniones del equipo de «🎥 Team Meetings» llegan a Leadership como rituals

- **Fecha:** 2026-11-11 · **Subsistema:** Agendas 2.0 › Reuniones del equipo (`app/agendas_v2/reuniones_equipo.py`, `/api/external/leadership/reuniones`) · **Estado:** implementado.
- **Contexto:** desde el 10/11 las reuniones del equipo viven en el calendario compartido «🎥 Team Meetings» que arma Mario (series con Meet e invitados). Leadership las lleva como rituals de cada invitado y quiere poder cambiarles la hora.
- **Decisión:** `GET /reuniones` lista las series vigentes (lo que pasa en los próximos 21 días: días, hora y duración más frecuentes, invitados que no rechazaron, Meet) y `PATCH /reuniones/<id>` reescribe hora, duración y días de la serie (`sendUpdates=all`). Se lee y se escribe con la primera cuenta conectada que puede (`TEAM_MEETINGS_CUENTA` primero). Calendario: `TEAM_MEETINGS_CALENDAR_ID`.
- **Qué se pierde:** editar la hora reescribe también las fechas pasadas de la serie (igual que las reuniones de la Academia, ADR-136 de la Academia). Una fecha movida a mano en Google no cambia el ritual si no es la hora más frecuente.
- **Consecuencias:** sin tablas. Leadership guarda el vínculo en cada ritual.
- **Notas aseguradas (team@):** las series las arma Mario con su cuenta, así que su Meet era de Mario y Gemini no tomaba notas en el Drive de team@. `POST /reuniones/asegurar-notas` hace que team@ (con permiso de editar el calendario) le pida a cada serie un Meet nuevo: la reunión pasa a ser de team@ y se le prenden notas, transcripción y grabación automáticas (`meet_config.activar_artefactos`, ADR-W128). La serie, el título y los invitados no cambian; el link sí (les llega a los invitados). Queda marcada (`extendedProperties.private.meet_team`) y Leadership lo llama en cada sincronización, así las series nuevas quedan bien solas. Una fecha suelta movida a mano conserva su Meet viejo.
- **Las organiza team@ (11/11):** el calendario de las reuniones pasa a ser un «🎥 Team Meetings» de team@ (`integrations.team_meetings_calendario`, compartido para editar con quien las armaba). `POST /reuniones/mudar` crea cada serie vigente del calendario viejo en el de team@ desde su próxima fecha (título, descripción, regla, invitados, Meet de team@ con notas automáticas, `reemplaza` = la serie vieja) y corta la vieja antes de esa fecha (lo pasado queda). Leadership reengancha el mismo ritual por `reemplaza`. Las excepciones de fechas sueltas no se copian.
- **Mudanza hecha (11/11, 17:10):** 15 series pasaron al «🎥 Team Meetings» de team@, todas con notas automáticas. Una fecha futura tocada por alguien queda como excepción y el corte de la serie vieja no la borra: se borran aparte (12 quedaron duplicadas unos minutos y se limpiaron). En Leadership, 32 rituals sobre 14 series (una sin invitados).

## ADR-W135: el primer mensaje que no es ninguna palabra clave entra por la campaña por defecto

- **Fecha:** 2026-11-12 · **Subsistema:** Inbox › Campañas y motor (`campanas.por_defecto`, `motor._campana_por_defecto`, `aut_campanas.por_defecto`; editor de campañas) · **Estado:** implementado.
- **Contexto:** el motor solo arranca un flujo si el mensaje es exactamente una palabra clave vigente. En 14 días (al 12/11), 267 de 1.341 contactos nuevos no entraron a ningún flujo: 136 los inició el equipo, 56 escribieron «OBTENER ACCESO 👇🏼» (palabra que atendía ManyChat y no se pasó) y el resto escribió otra cosa («ME INTERESA», «INFORMACIÓN», «DOCUMENTO 255», «APPROBATION»). Esos leads no recibían nada hasta que un setter los veía.
- **Decisión:** una campaña puede marcarse «Atiende los mensajes sin palabra clave» (una sola a la vez en fechas que se pisan, con un flujo que corre, y puede no tener palabras). Su flujo recibe el **primer** DM con texto de un contacto que nunca habló con la cuenta ni pasó por un flujo y que no coincide con ninguna palabra ni disparador. Entra con el reparto de esa campaña y sin clave (Marketing no suma una palabra por cada texto libre). Con historia previa (escribió el equipo, ya pasó por un flujo) no se toca: la conversación es de una persona. Además se cargó «OBTENER ACCESO» en una campaña orgánica hacia «Lead Magnet».
- **Qué se pierde:** spam o pedidos ajenos (búsqueda de empleo) de alguien nuevo también reciben el flujo. Un adjunto o una reacción sueltos no lo disparan.
- **Consecuencias:** migración `c7d9e1f3a5b8` (columna con default falso: nada cambia hasta marcar una campaña). Un flujo usado por la campaña por defecto no se puede pausar (`que_lo_usan`). Las condiciones de los nodos pasaron a `nucleo/reglas.py` para que el motor siga bajo 500 líneas.

## ADR-W136: el cobro de un taller suma todas las cuotas de sus clientes, y la tabla muestra los dos ROAS

- **Fecha:** 2026-11-13 · **Subsistema:** Workshop › cifras del taller (`workshop_metrics_service._ventas_de/_resumen`, `workshop_live_sync`, `workshop_registros_service`; tabla de talleres) · **Estado:** implementado.
- **Contexto:** el Cash total de un taller (`cash_collected`, ADR-W035) sumaba ventas nuevas, señas y solo la primera cuota de cada venta. Las cuotas que llegan después no se le contaban a ningún taller: el 26/09 mostraba ROAS 6,4 cuando sus clientes ya habían pagado $1.441 más en cuotas. Kerwin (13/11, tras la reunión de Workshop con Mario): «las cuotas deben contar para el workshop del que salió esa persona», y siempre ver las dos caras, con cuotas y solo New Cash.
- **Decisión:** `cash_collected` suma también las cuotas, renovaciones y upsells completados de quien dejó venta o seña válida en el taller, desde su agenda (misma identidad y mismo piso de fecha que las ventas). Una cuota nueva recalcula también el taller de la agenda de esa persona, no solo el de la semana en que se cobra. La tabla de talleres suma la columna «ROAS New Cash» al lado de «ROAS Total», y la lista de Cash total muestra esos cobros como «Cuota o renovación».
- **Qué se pierde:** el ROAS Total de un taller ya no es fijo: sube mientras sus clientes pagan, así que los talleres recientes se comparan peor contra los viejos (para eso está el ROAS New Cash). Quien agendó en dos talleres sigue contando en los dos (como antes). Una cuota con persona que tiene muchas agendas recalcula varios talleres en el mismo commit.
- **Consecuencias:** sin migración. Al desplegar hay que correr `scripts/resync_workshop_events.py --apply` en producción (ROAS Total de los 18 talleres: 2,52 → 2,88; 26/09: 6,4 → 11,3; 05/09: 4,3 → 5,5). El artifact «Rendimiento de Workshop» usa la misma regla y da los mismos números.

## ADR-W137: la seña sale con total y fecha de pago, y el seguimiento de venta son 3 contactos en una semana

- **Fecha:** 2026-11-13 · **Subsistema:** Ficha › Resultado (`arbolResultado.preguntas/payload`), `ficha_acciones_service._exigir_plan_si_queda_saldo`, `closer_followup_service.CADENCIA` · **Estado:** implementado.
- **Contexto:** el análisis de preventa (artifact «Rendimiento de Preventa», 13/11) mostró que 46 de 79 señas desde junio se cayeron y que de 341 agendas en seguimiento solo 10 compraron después (3%). 4 señas de octubre y noviembre se registraron con el precio total igual a la seña: saldo cero, sin plan y nadie que las cobrara. Mario pidió que el closer escriba siempre el total y la fecha del próximo pago, y que el seguimiento tenga un límite de una semana y 3 contactos.
- **Decisión:** con Seña o Parcial, el precio total tiene que ser mayor que lo cobrado hoy (en la pantalla y en el servidor); con Seña, además, el plan de cuotas (la fecha del próximo pago) es obligatorio. La cadencia de seguimiento de venta pasa de 4 contactos en 14 días (0/3/7/14) a 3 en 7 (0/3/7): después del tercer contacto solo queda «Cerrar como lead perdido», y cerrar la cadencia marca la agenda como Lead Perdido con el motivo como nota. Los seguimientos de clientes (`seguimiento_tipo = 'cerrada'`) y la cola de cobro no cambian.
- **Qué se pierde:** un lead que contesta tarde (después del día 7) ya no vuelve solo a la lista; hay que reabrirlo a mano. Un parcial que es el último pago de una seña vieja no pide plan (el saldo da cero).
- **Consecuencias:** sin migración. Los seguimientos que hoy están en el contacto 4 siguen como están hasta su próximo reporte, donde solo se pueden cerrar. Las ventas sin plan ya registradas se corrigen a mano (lista CSV del 13/11).

## ADR-W138: el triage puede dejar al lead en «Lo va a pensar»
- **Estado:** implementado.
- **Contexto:** al cruzar la hoja de Dari con Work (13/11) aparecieron leads que asistieron y quedaron en pensarlo (Yesenia G., Gerardo Morales, Daniella Obregón) registrados como «descalificado», porque el triage solo tenía Califica y No califica. Eso bajaba la tasa de calificados y mandaba al low ticket a quien podía invertir.
- **Decisión:** tercera calificación `seguimiento` («Lo va a pensar»): pide la fecha del próximo contacto y una nota de qué quedó pensando, deja la agenda en «Seguir» como el seguimiento del closer y no pasa al closer ni al low ticket. Cuando decide, se vuelve a reportar la llamada como Califica (crea el pase) o No califica. Las métricas la cuentan aparte (`en_seguimiento`, «lo van a pensar»). Al calificar después, el seguimiento queda hecho y sale de «Seguir». La nota de una llamada a la que el lead asistió (qué quedó pensando, por qué no califica) se guarda como nota de la llamada: antes se perdía, y 20 de los 25 descalificados del 26/10 al 16/11 quedaron sin texto. Las filas del reporte salen a `triage_filas.py` para que `triage_service.py` no pase de 500 líneas.
- **Qué se pierde:** el embudo del triage tiene un estado más entre asistió y calificó; un lead que nunca vuelve queda en seguimiento hasta que alguien lo cierre.
- **Consecuencias:** sin migración (`triage_calificacion` ya es texto). Los descalificados mal cargados de antes no se corrigen solos: se re-reportan desde la ficha.

## ADR-W139: el ticket promedio suma la seña a su venta y Analizar lo muestra en bruto

- **Fecha:** 2026-11-13 · **Subsistema:** `ticket_service` (`SUMAR_SENAS`), Comercial › Analizar (tarjeta Ticket promedio) · **Estado:** implementado.
- **Contexto:** en la reunión con Jean Carlo (13/11) el ticket de Analizar no coincidía con el del tablero del closer: Analizar mostraba el neto de la pasarela y el closer el bruto. Además, quien dejaba seña y completaba en el mismo mes tenía una venta más chica que la real, porque la seña no se sumaba.
- **Decisión:** `SUMAR_SENAS = True`: la seña del cliente en la misma ventana que su pago de venta nueva (mismo mes o ≤ 7 días) se suma a esa venta. Una seña sin venta sigue sin contar. La tarjeta de Analizar muestra el bruto en grande y el neto debajo, junto a la cantidad de ventas.
- **Qué se pierde:** una seña de un mes y el pago completo en el siguiente (más de 7 días) siguen siendo ventas separadas, y la seña sola no entra. La comparación con el período anterior pasa a ser en bruto.
- **Consecuencias:** sin migración. Cambia el ticket en todas partes (Analizar, tablero del closer, Workshop al resincronizar). Producción: sep 745,65 → 757,08; oct 616,18 → 619,12; nov 693,70 → 750,00. La cantidad de ventas y el close rate no cambian.

## ADR-W140: Mínimo diario de un closer en una estrategia: Jean Carlo recibe los C hasta tener 5 agendas por día

- **Fecha:** 2026-11-14 · **Subsistema:** Agendas 2.0 / Thalamus (`nucleo/asignacion.con_minimo`, Team › Estrategias) · **Estado:** implementado.
- **Contexto:** Santi pidió que el triage quede solo con Dari (fuera Juliana) y que Jean Carlo tenga un mínimo viable de 5 agendas por día, completado con leads C. Los C van al triage, pero los días en que a Jean le faltan agendas los toma él. Los D nunca van a Jean.
- **Decisión:** (1) la estrategia lleva `minimo` `{p, n}` (un closer, agendas por día). Los días en que ese closer tiene menos de `n` agendas, en la zona del closer (`en_dia`), sus horarios se suman a los de la estrategia, mezclados con los del triage. Si los dos tienen el mismo horario, va al closer. (2) Esos horarios se agendan con el evento que abrió el lead (Sesión de Aceleración), no con la sesión de la regla (Sesión diagnóstica): `ctx.base`, y el horario lleva `base: true`. La reserva usa ese evento para la duración, el margen y el nombre. (3) La agenda conserva el segmento C, así que sigue siendo desplazable por un A/B y en ese caso pasa sola al triage (ADR-W082). (4) Producción: «Segmento C» (`ws-triage-c`) con `minimo = {Jean Carlo, 5}`, y «Segmento C» y «Segmento D» solo con Dari. (5) Team › Estrategias: «Mínimo diario», con el closer y un contador de agendas por día.
- **Qué se pierde:** el día que le faltan agendas, el lead C ve todos los horarios libres de Jean de ese día, no solo los que faltan. Al llegar a 5, ese día se cierra para los C. Las agendas que ya tiene el día cuentan todas (A, B, C, pases del triage y las que pasaron más temprano). Sin Dari disponible, los C tampoco desbordan a Juliana: solo ven a Jean en los días en que le faltan agendas.
- **Consecuencias:** sin migración (el grupo es un documento JSON). El JS de Thalamus (`conMinimo`, `enDia`) es el espejo del Python. La vista previa sin respuestas (`horarios_prueba`) muestra los horarios de Jean con la sesión del evento probado.

## ADR-W141: el botón de otra app (ManyChat) no dispara ningún flujo del motor

- **Fecha:** 2026-11-16 · **Subsistema:** Inbox › motor de automatizaciones (`motor.procesar`) · **Estado:** implementado. Corrige una premisa de ADR-W135.
- **Contexto:** ADR-W135 (12/11) cargó «OBTENER ACCESO» como palabra clave hacia «Lead Magnet» porque creyó que ManyChat no la atendía. No era una palabra escrita: es el botón del mensaje de bienvenida al seguidor que manda ManyChat, y los 123 mensajes con ese texto traen su payload (`ACT::…`). ManyChat sí los respondía (su recurso y, 30 min después, «No te olvidés de seleccionar el botón…»). Desde el 13/11, 24 seguidores recibieron además nuestro Lead Magnet («Perfectoo! Para enviarte el recurso correcto…»), con dos automatizaciones hablando a la vez; 7 de esas ejecuciones terminaron en error de Meta. Los setters lo vieron como automatizaciones mezcladas (Elías, 13/11).
- **Decisión:** un mensaje con payload que no es de este motor se registra y no hace nada más: no cuenta como palabra clave, disparador, respuesta a un paso ni primer mensaje para la campaña por defecto. Lo responde la app dueña del botón.
- **Qué se pierde:** si algún día un botón de ManyChat debe pasar a nuestro flujo, hay que migrar ese flujo entero (bienvenida incluida), no cargar el texto del botón como palabra. La palabra «OBTENER ACCESO» queda cargada: solo la usa quien la escribe a mano.
- **Consecuencias:** sin migración. Las ejecuciones ya abiertas desde ese botón siguen su curso.

## ADR-W142: Cash collected y Ticket promedio van en neto, con el bruto debajo, en Analizar y en el tablero del closer

- **Fecha:** 2026-11-14 · **Subsistema:** Comercial › Analizar (tarjetas de arriba y panel Cash), tablero del closer (KPI y ranking), `closer_service` (`general_average_ticket_neto`) · **Estado:** implementado.
- **Contexto:** las dos pantallas mostraban bases distintas. Analizar tenía el cash en neto sin el bruto y, desde ADR-W139, el ticket en bruto con el neto debajo; el panel Cash de la misma pantalla mostraba el ticket en neto. El tablero del closer tenía el cash en neto con el bruto debajo y el ticket solo en bruto.
- **Decisión:** en las dos pantallas la cifra grande es la neta de la pasarela y el bruto va debajo como subdato, para Cash collected y para Ticket promedio. Vale para las tarjetas de arriba y el panel Cash de Analizar, y para el KPI y las columnas Cash y Ticket del ranking del closer. El tablero del closer recibe `ticket_promedio_neto` (mismos pagos y misma agrupación de `ticket_service`, con el monto de `commission_service.cash_neto`). Reemplaza la parte de ADR-W139 que ponía el bruto en grande en Analizar; la regla de la seña de ese ADR sigue igual.
- **Qué se pierde:** la comparación con el período anterior del ticket vuelve a ser en neto. El ticket por programa («Programas vendidos») y el estimado de mejora del tablero del closer siguen en bruto.
- **Consecuencias:** sin migración. El cálculo del closer hace una consulta más por closer (las primeras cuotas en neto). No cambia ninguna cuenta: solo cuál de las dos cifras va en grande.

## ADR-W143: «canceló» y «reprogramó sin fecha» se guardan como tales para todos los closers

- **Fecha:** 2026-11-16 · **Subsistema:** ficha › Resultado (`arbolResultado.payload.js`) · **Estado:** implementado.
- **Contexto:** desde el 26/10 el árbol de Resultado guardaba «Cancelado» cuando el closer elegía «canceló → seguimiento» y «Reagendado» cuando elegía «reagenda sin fecha», pero solo para Mario Bühler, a prueba; el resto seguía guardando «No Show». Al listar las inconsistencias de preventa (26/10 al 16/11) salieron 11 agendas de closing guardadas «No Show» cuyo reporte decía canceló o reprogramó, y la regla de Mario para el show up separa los cuatro destinos (se presentó, no show, canceló, reprogramó). Kerwin aprobó activarlo para todos el 16/11.
- **Decisión:** se quita la condición de prueba: el resultado sale de la rama recorrida para cualquier usuario. El seguimiento de recuperación no cambia (mismo `seguimiento_tipo` y subestado), así que el lead sigue en «Seguir».
- **Qué se pierde:** nada en la pantalla. Las agendas ya guardadas «No Show» no se corrigen solas.
- **Consecuencias:** sin migración. De acá en adelante baja el no show y suben canceladas y reprogramadas en Analizar, Revisar y Mis datos; el show up no cambia porque los cuatro destinos están en su base. Las 11 agendas del período se corrigen aparte, desde el historial de cada ficha.

## ADR-W144: «Destino de las agendas» sobre la base del show up, y el cierre por primera y segunda llamada

- **Fecha:** 2026-11-16 · **Subsistema:** Comercial › Analizar › Closers (paneles Estados y Cierre), `comercial_llamadas`, `GET /api/comercial/llamadas/registros` · **Estado:** implementado (closers; el triage y su embudo van aparte).
- **Contexto:** para la reunión de preventa del 20/11 Mario pidió ver con claridad show up, cancelaciones, reprogramaciones y el close rate de primeras y segundas llamadas. La regla del show up ya estaba (ADR-W112), pero el panel Estados repartía el 100% sobre TODAS las agendas mientras su centro y la tarjeta usaban otra base, y el centro dejaba fuera las pasadas sin reporte que la tarjeta sí cuenta: dos show up distintos en la misma pantalla. Las pestañas 1ª / 2ª salían de una marca de la agenda (`tipo_llamada`) que casi ninguna segunda llamada tiene. Y cada cifra llevaba a Revisar por la etiqueta del estado, que con el equipo entero lista también las llamadas de triage y no corta por llamada: la lista no medía lo que decía la cifra. Kerwin aprobó el boceto el 16/11.
- **Decisión:**
  - El panel pasa a llamarse «Destino de las agendas». La dona y las filas reparten el 100% entre se presentó, no show, canceló, reprogramó y sin reportar (pasadas sin reporte), que es `base_show_up`; el centro da el mismo show up que la tarjeta, con su cuenta («101 de 176»). Aún no ocurren, descalificadas, archivadas y lead perdido van en la tira «No cuentan en el show up». La vista Tabla sigue por estado y sobre todas.
  - Primera o segunda llamada por ORDEN: `llamada_n` = 1 + las llamadas de closing a las que ese lead (persona, o cliente) ya asistió en los 90 días anteriores, sin las de quien tiene rol triage ni las Momentum y contando una por minuto. 1 es primera; 2 o más, «2ª o más»; las Momentum van aparte. «Reprogramó» sigue siendo la reagendada sin agenda posterior.
  - El panel Cierre suma la tira «1ª y 2ª llamada»: asistieron, ventas y close rate de cada grupo, con el período comparado. Con menos de 5 llamadas la tasa va apagada y dice su cuenta. Cierre = pago completo o split, nunca seña, como en el resto del panel; las tres filas suman sus llamadas con show up y sus ventas.
  - Cada cifra de los dos paneles abre la lista de las agendas que la suman (`/llamadas/registros`), armada con las mismas filas y los mismos filtros que el bloque (`filas_de_closing`): la cantidad de filas es la cifra, sin llamadas de triage. Cada fila abre la ficha.
- **Qué se pierde:** los porcentajes del gráfico dejan de ser comparables con los de antes (cambia el denominador; las cantidades no). La pestaña «2ª llamada» deja de leer la marca: una agenda marcada segunda cuyo lead no asistió antes vuelve a ser primera. La «2ª llamada» del árbol de Resultado mueve la misma agenda (salvo a prueba): esa primera llamada desaparece y la segunda cuenta como primera, así que el grupo «2ª o más» queda corto hasta que se active la segunda llamada en agenda nueva. Una venta cerrada en un seguimiento sin agenda nueva cuenta en la primera. Desde estos paneles ya no se llega a Revisar con el filtro puesto (sí desde la tarjeta y el embudo).
- **Consecuencias:** sin migración. `bloque_closers` hace una consulta más (las llamadas asistidas de esos leads en la ventana) solo cuando arma el tablero; el ranking y las Comparativas no la hacen y reciben `estados_por_llamada` y `cierres_llamada` en null. Los dos paneles salieron de `Analizar.jsx` a `PanelesLlamadas.jsx`. Falta lo mismo en Triage («Reprogramó», misma base y el embudo con «pasan a closing») y medir en producción cuántas segundas llamadas hay por orden.

## ADR-W145: el triage mide la asistencia sobre la misma base que closing, y su embudo tiene seis pasos

- **Fecha:** 2026-11-16 · **Subsistema:** Dirección comercial › Triage (`triage_service.metricas`, `triage_filas`, `TriagePaneles`, `triageDatos`, `triageFiltros`) · **Estado:** implementado.
- **Contexto:** closing mide el show up con la regla de Mario (ADR-W112): se presentaron ÷ agendas con destino (se presentó, no show, canceló, reprogramó) más las ya pasadas sin reportar. El triage dividía por todas las agendas, también las que todavía no ocurrían. Además `_sumar` no contaba «Reagendado», «Descalificado», «Lead Perdido» ni «Archivada sin reporte» en ningún lado, y la pantalla las mostraba como «Sin reportar». El embudo saltaba de calificados a «asistieron al closer» sin decir cuántas pasaron. Kerwin aprobó el boceto del tablero de Preventa el 16/11.
- **Decisión:** cada llamada de triage cae en un solo destino (`triage_filas.destino_de`): asistió, no show, canceló, reprogramó, sin reportar, por ocurrir o «fuera» (un estado que no es un destino). Los siete contadores suman las agendas y la base del % de asistencia son los cinco primeros, igual que en closing. Cada lead del reporte trae su `destino`, calculado con el mismo instante que las cuentas, y los filtros de la pantalla lo leen: la lista de una cifra tiene tantas filas como la cifra. La tarjeta «Estados» reparte la base entre los cinco, deja a la vista lo que no cuenta («aún no ocurren» y «otros») y abre «de los que se presentaron» en calificados, no califican, lo van a pensar y sin calificar (contador nuevo `sin_calificar`). El embudo tiene seis pasos, cada uno con su cuenta «n de d»: agendas → asistieron → cualificadas → pasaron a closing → asistieron al closer → cerraron. Sigue contando una agenda por persona (ADR-W057). «Lo va a pensar» (ADR-W138) es «se presentó» y no es cualificada.
- **Qué se pierde:** el % de asistencia del triage deja de ser comparable con el de antes: al salir de la base lo que todavía no ocurre, sube en períodos con llamadas futuras (la semana en curso). «Reprogramó» por una reagenda hecha desde Confirmación solo se ve con el dato del servidor; una respuesta guardada de antes la deduce de la asistencia. Si una llamada tiene calificación y después se corrige a no show, las cuatro cuentas de «los que se presentaron» pueden no sumar las asistencias: la calificación no se borra sola.
- **Consecuencias:** sin migración. `/api/triage/metricas` suma `reagendadas`, `fuera` y `sin_calificar` en `total`, `por_dia` y `por_persona`, y `destino` en cada lead. «Sin reportar» baja: salen las reprogramadas y los otros estados. En el reporte lead por lead aparecen los estados «Reprogramó», «Sin calificar» y «Otro estado» (su chip solo se muestra si hay alguno). El % de «Por persona» usa la misma base.

## ADR-W146: el setter le escribe al lead desde el Inbox, con Kommo todavía conectado

- **Fecha:** 2026-11-17 · **Subsistema:** Inbox › Conversaciones (`automatizaciones/escribir.py`, `api_escribir.py`, Composer y Audios) · **Estado:** implementado.
- **Contexto:** desde el 27/10 la bandeja de setters tenía todo lo de Kommo menos escribir: el texto se armaba y se copiaba para pegarlo en Kommo, y «Mandar» del audio estaba apagado. Santi pidió que el Inbox se parezca a Kommo y decidió habilitar la escritura (17/11, tras la Estrategia del 16/11).
- **Decisión:** (1) el chat manda texto y los audios del equipo por la API de Instagram. Dentro de las 24 h del último mensaje del lead sale normal; hasta los 7 días, con la etiqueta HUMAN_AGENT; después no se puede, y la pantalla lo avisa antes de escribir. (2) Si el hilo es de otra app (Kommo, ManyChat), se toma el control, se manda y se devuelve en el acto: Kommo sigue pudiendo escribir mientras conviven. (3) El mensaje queda con origen `otro` (persona del equipo, como los ecos) y `ig_mensajes.autor_id`; el chat muestra el nombre. El eco que llega después tiene el mismo `mid` y el motor lo reconoce como propio. (4) «Pausar el bot al enviar» (marcada por defecto) pausa el bot 24 h, como cuando escribe alguien desde Kommo. (5) Meta baja el audio de `/api/inbox-publico/audios/<token>`, un link firmado que vence a los 7 días; ogg y webm se rechazan porque Instagram no los reproduce.
- **Qué se pierde:** se sacó el botón «Copiar para Kommo». Los mensajes que se mandan desde Kommo siguen llegando sin autor.
- **Consecuencias:** migración `d4e6f8a1b3c5` (`ig_mensajes.autor_id`). La demora de respuesta del equipo y el progreso ya contaban los mensajes `otro`, así que también cuentan los que salen del Inbox. Apagar Kommo queda como decisión aparte.

## ADR-W147: un evento de persona fija respeta su ventana de días, sin días extra

- **Fecha:** 2026-11-17 · **Subsistema:** Agendas 2.0 › disponibilidad (`nucleo/asignacion.py`, `core/asignacion.js`, `HorariosLibres.jsx`) · **Estado:** implementado.
- **Contexto:** Mario configuró «Consultoría» (persona fija, él) con 12 h de antelación y 3 días hábiles. «Horarios libres» le mostraba 3 horarios, pero el link público ofrecía 23 en tres semanas: ADR-W027 no cuenta los días con menos de 3 horarios y abre hasta 14 días más, y su Google le deja 1 o 2 lugares por día. Además, el modal mostraba los horarios antes de leer Google y después le desaparecían la mayoría.
- **Decisión:** (1) los días extra de ADR-W027 solo se aplican a eventos con ruteo; con persona fija, la ventana es exactamente la que eligió (Python y JS). (2) «Horarios libres» no muestra horarios hasta tener leídos los calendarios.
- **Qué se pierde:** el lead de un evento de persona fija con la semana casi llena ve pocos horarios, o ninguno, en vez de días más lejanos. Es lo que la persona pidió al configurar la ventana.
- **Consecuencias:** en persona fija, el modal y el link público dan los mismos horarios. Los eventos con ruteo siguen como en ADR-W027.

## ADR-W148: la ventana «N días» es exacta; se abre un día más solo si el grupo no tiene ningún horario

- **Fecha:** 2026-11-17 · **Subsistema:** Agendas 2.0 › asignación (`nucleo/asignacion.py`, `core/asignacion.js`) · **Estado:** implementado. Reemplaza a ADR-W027.
- **Contexto:** «Sesión de Aceleración» tiene 2 días hábiles, pero el martes 17 los Segmentos A y B le mostraban al lead el viernes 20 y el lunes 23. Con ADR-W027, un día con menos de 3 horarios no contaba y se abrían días hasta juntar N días con lugar. Marlon avisó que agendar tan lejos baja la asistencia.
- **Decisión:** se ofrecen solo los días configurados, aunque tengan 1 o 2 horarios. Se abre un día más por vez, hasta 14, solo si el grupo no tiene ningún horario en la ventana, sin desbordar. Si sigue sin haber nada, desborda como antes. Es la regla anterior al 29/10, y se mantiene ADR-W147 (persona fija nunca abre días). Decisión de Santi.
- **Qué se pierde:** con Jean Carlo y Marlon casi llenos, el lead ve pocos horarios, por ejemplo 2 el martes y 1 el miércoles, en vez de más opciones lejanas.
- **Consecuencias:** se borran `MIN_HORARIOS_DIA` y `dias_con_lugar`/`diasConLugar`. Para ofrecer más días hay que agrandar la ventana del evento.

## ADR-W147: el setter propone cambios de estructura de un flujo y otro los aprueba

- **Fecha:** 2026-11-17 · **Subsistema:** Inbox › Flujos (`automatizaciones/api_propuestas.py`, `AutPropuesta`, `EditorFlujo` con `modo`) · **Estado:** implementado.
- **Contexto:** en la Estrategia del 16/11 se acordó que setters y dirección comercial modifican los mensajes de los flujos, y que los cambios de estructura (pasos, botones, condiciones, disparadores) requieren aprobación previa. Los textos ya los editaba el setter desde el 27/10 (`api_mensajes.py`); la estructura era solo de admin y dirección comercial. Santi decidió (17/11) que aprueban admin, operador y dirección comercial, y que los cambios de la dirección comercial no necesitan aprobación.
- **Decisión:** (1) el setter abre un flujo publicado en el lienzo («Cambiar estructura»), parte de la versión publicada y no del borrador, y manda «Proponer cambios» con una nota obligatoria. Queda una `aut_propuestas` pendiente; mientras, corre lo publicado. (2) Las pendientes salen arriba de la grilla de Flujos para quien aprueba. «Revisar» abre la propuesta en el lienzo de solo lectura con «Aprobar y publicar» (comentario opcional) o «Rechazar» (motivo obligatorio). (3) Aprobar publica una versión nueva sin cambiar el estado del flujo. El borrador pasa a la propuesta solo si no tenía cambios propios. (4) Si se publicó otra versión después de la propuesta, no se puede aprobar: se rechaza y se rehace sobre la actual. (5) El setter ve sus propuestas con la respuesta. (6) El rol operador entra al Inbox con los mismos permisos que admin.
- **Qué se pierde:** no hay vista de diferencias: quien revisa ve el flujo propuesto entero y la nota. Una propuesta desactualizada no se fusiona sola.
- **Consecuencias:** migración `e5f7a9b2c4d6` (`aut_propuestas`). Se borró `Flujos.test.jsx` (9 tests) por la regla de tests rotos.

## ADR-W148: seguimientos condicionales y audios en el «/» del chat

- **Fecha:** 2026-11-17 · **Subsistema:** Inbox › Conversaciones (`automatizaciones/seguimientos.py`, `api_seguimientos.py`, `MenuRayo`, `Seguimientos.jsx`) · **Estado:** implementado.
- **Contexto:** la Estrategia del 16/11 aprobó comandos en el chat para plantillas, audios precargados y seguimientos automáticos condicionales. Las plantillas ya estaban en «/» (respuestas rápidas); los audios solo se mandaban desde su modal, y los seguimientos los hacían los setters a mano.
- **Decisión:** (1) el «/» suma la sección Audios: tocar uno lo manda al lead. No aparece si la ventana de Instagram está cerrada. (2) El reloj del chat programa «si no responde en 1 h, 3 h, 24 h, 2 o 3 días, mandarle este texto o este audio». Lo manda el reloj del motor en su vuelta (cada minuto como máximo) con las reglas de escribir a mano (ADR-W146). (3) La condición se mira al momento de mandar: si el lead escribió después de programarlo, se cancela solo. (4) Lo que Instagram rechaza queda como «No salió» con el motivo, arriba de la caja; lo programado se ve ahí con su hora y se puede cancelar. (5) Cada envío se guarda en el momento: si la vuelta se corta, lo que ya salió no se repite. (6) El link del audio se firma al programarlo, porque el reloj no tiene request para conocer el dominio.
- **Qué se pierde:** la única condición es «no respondió». No hay seguimientos en cadena ni por etapa. El tope es de 6 días, porque después Instagram no deja escribir. Un seguimiento con error no se reintenta solo.
- **Consecuencias:** migración `f6a8b1c3d5e7` (`aut_seguimientos`). Con el motor apagado no sale nada.

## ADR-W154: aviso diario en Discord de los reportes que faltan

- **Fecha:** 2026-11-17 · **Subsistema:** Avisos a Discord (`app/services/discord_avisos/reportes_faltantes.py`, `reminder_scheduler`) · **Estado:** implementado.
- **Contexto:** reunión de estrategia del 16/11 (Mario, Kerwin, Santi): Discord tiene que etiquetar a quien tenga el reporte faltante o atrasado, con un envío automático a las 10:00 (Leadership 1405). En producción, el triage nunca mandó el reporte del día del mazo y el último de Jean Carlo era del 10/11.
- **Decisión:**
  1. Todos los días a las 14:00 UTC (`REPORTES_FALTANTES_HORA_UTC`; 10:00 en Caracas y Bolivia, 8:00 en México) sale un mensaje en #📋-reportes de adquisitions, por el bot, con cada persona etiquetada y lo que debe.
  2. Closers y triage (rol principal): si ayer tuvieron llamadas y no hay `CloserDailyReport` de ese día, «falta el reporte de ayer»; aparte, las llamadas de los últimos 7 días que ya pasaron sin resultado. Setters: falta el `SetterDailyStats` de ayer, de lunes a sábado.
  3. «Ayer» es el de la zona de cada persona. Si nadie debe nada, no sale mensaje.
- **Qué se pierde:** quien tiene closer como rol adicional (Mario, Marlon, Santi) no entra. Un closer sin llamadas ayer no debe el reporte. El setter no recibe aviso por el domingo.
- **Consecuencias:** sin migración. El canal se cambia con `DISCORD_REPORTES_VENTAS_CHANNEL_ID`.

## ADR-W149: Learnito sugiere la respuesta del setter con una llamada directa desde Work

- **Fecha:** 2026-11-17 · **Subsistema:** Inbox › Conversaciones y Learnito (`automatizaciones/sugerir.py`, `LEARNITO.md` §9) · **Estado:** implementado.
- **Contexto:** en la Estrategia del 16/11 Mario pidió que Learnito le dé feedback a los setters con el conocimiento del programa, como base de un futuro setter IA. Todo Learnito de Work pasa por el cerebro de la Academia, que corre un repartidor y herramientas por pregunta: es lento para un chat y comparte el tope de US$ 8 por persona.
- **Decisión:** (1) Santi eligió (17/11) que la sugerencia la genere Work con una sola llamada a Claude por `ClaudeService` (Opus 5.5, esfuerzo bajo, salida JSON con la respuesta y su porqué), y que el conocimiento sea el material de la Academia, pedido por `findMaterial` de su conector con lo último que escribió el lead. (2) Lee los últimos 25 mensajes, las variables del lead y las notas internas. (3) La respuesta queda en la caja para que el setter la edite y la mande; no se manda sola. (4) Tope de US$ 2 por persona por día.
- **Qué se pierde:** paridad con el cerebro único: esta pieza no aprende del banco de planes ni comparte el historial de Learnito. El material se busca con texto del lead, así que a veces trae recursos que vienen poco a cuento (se muestran como «material consultado»). No hay respuesta de reemplazo si Claude declina: el setter ve el aviso y escribe él.
- **Consecuencias:** sin migración. Fila «Distinto» en la tabla de paridad de `LEARNITO.md`. Medido en producción: US$ 0,017 y 4,6 s por sugerencia.

## ADR-W150: el setter le pregunta al Learnito de siempre, y el Learnito de Work usa el material de la Academia

- **Fecha:** 2026-11-17 · **Subsistema:** Learnito (`learnito_conector.py`, `learnito_material.py`) e Inbox (`learnito_inbox.py`, `Composer.jsx`) · **Estado:** implementado. Reemplaza a ADR-W149.
- **Contexto:** ADR-W149 generaba la respuesta del setter con una llamada directa a Claude. Santi corrigió el mismo día: el setter no necesita que le redacten el mensaje sino información para responder, y Learnito ya resuelve bien el uso de tokens y el precio, así que tiene que ser el mismo motor. Además, el Learnito de Work no tenía material: su conector respondía `findMaterial` vacío y le decía al cerebro «Work no tiene material».
- **Decisión:** (1) El botón ✨ del chat abre el Learnito de siempre con una pregunta que lleva el contexto del lead (variables, 3 notas, 20 mensajes) y pide información del programa y qué preguntar o evitar, no un mensaje. El setter ve solo «Ayudame con @usuario». (2) Una conversación de Learnito por lead: otro lead arranca otra. (3) El conector de Work le pide el material a la Academia: `findMaterial`, y las herramientas `buscar_material` y `leer_recurso`, cuyas definiciones toma de la Academia tal cual (mismo nombre y parámetros, regla 2 de paridad). Vale para todo el equipo de Work, no solo los setters. (4) Se borró la llamada directa (`sugerir.py`).
- **Qué se pierde:** la respuesta tarda lo que tarda el cerebro (repartidor y herramientas) y cuenta en su tope por persona. El material de la Academia incluye recursos internos del staff, que ahora también ve el equipo de Work.
- **Consecuencias:** sin migración. Cambian los ejemplos del conector (`r_categoria`, `r_tipo`), así que el cerebro rehace su caché de Work una vez. Tabla de paridad: material pasa a «Igual». Si la Academia no responde, Learnito de Work sigue sin material.

## ADR-W151: las solicitudes al equipo de desarrollo entran por el mismo widget de reportes

- **Fecha:** 2026-11-17 · **Subsistema:** Reportes (`bug_report.py`, `bug_reports.py`, `components/feedback/`, `BugReportsPanel.jsx`) · **Estado:** implementado.
- **Contexto:** el equipo le hace a Santi muchos pedidos de trabajo (un acceso, cargar o corregir un dato, un reporte) por chat y de palabra. No quedan registrados, se pierden y no se puede ver cuántos hay ni de quién.
- **Decisión:** (1) Un tercer tipo de reporte, `solicitud`, además de `bug` y `mejora`: mismo modelo, mismo hilo de mensajes, mismos estados y la misma API para la plataforma de desarrollo. (2) En el chat aparece como «Necesito que me hagan algo» y pregunta qué se necesita y para qué y para cuándo. (3) La cola se ordena bug, solicitud, mejora (`report_type_priority`), y el panel del operador cuenta los pendientes de cada tipo. (4) El botón del menú pasa de «Reportar un problema» a «Reportar o pedir algo». (5) Los tipos del frontend viven en un solo archivo (`reportTypes.js`).
- **Qué se pierde:** la fecha límite va en texto libre, no en un campo, así que no se puede ordenar ni avisar por vencimiento. La solicitud también se manda con la captura automática de pantalla, aunque casi nunca sirva.
- **Consecuencias:** sin migración (`report_type` es texto). Concepto nuevo `reporte_es_solicitud` en el diccionario de tablas. Lo que esté filtrado por tipo en la plataforma de desarrollo no ve las solicitudes hasta sumar `solicitud` al filtro.

## ADR-W153: al descalificar, el triage elige por qué el lead no pasó a closing

- **Fecha:** 2026-11-17 · **Subsistema:** Triage (`triage_motivos`, `triage_service.reportar` y `metricas`, ficha › Resultado del triage, Dirección comercial › Triage)
- **Contexto:** al marcar «No califica», la ficha pedía una nota libre («¿Por qué no califica?»). Para ver de qué se cae la gente entre el triage y closing había que leer nota por nota. El 17/11 se pidió que el triage elija la razón entre opciones (no tenía dinero, no encontramos espacio para agendar, puso una objeción y no la resolví) con un cuadro de texto para la objeción.
- **Decisión:**
  - La pantalla «¿Por qué no pasó a closing?» reemplaza a la nota libre: cuatro motivos (`sin_dinero`, `sin_horario`, `objecion`, `otro`) y el texto debajo. El texto es obligatorio con «objeción» y «otro» (20 caracteres, como antes) y opcional con los otros dos. «Otro motivo» no estaba en el pedido: se suma para no forzar un caso raro en una de las tres opciones.
  - El motivo se guarda como una fila de `lead_event_logs` (`action_type='motivo_triage'`, la clave en `payload.motivo`), igual que la objeción del closer: sin columna ni migración. El vigente es el más nuevo y solo vale mientras la agenda siga descalificada. El texto sigue siendo la nota de la llamada.
  - `/api/triage/metricas` suma `motivo_<clave>` (y `motivo_sin_dato`) en `total`, `por_dia` y `por_persona`, y `motivo` en cada fila de `leads`. Dirección comercial › Triage muestra la tarjeta «Por qué no pasaron a closing» (una barra por motivo; cada una abre su lista) y el Reporte pone el motivo como chip.
  - El servidor acepta un descalificado sin motivo si trae nota: es el reporte de una pestaña que quedó abierta con la pantalla vieja.
- **Qué se pierde:** la nota deja de ser obligatoria con «No tenía dinero» y «No encontramos horario», así que de esos casos puede quedar solo el motivo. «No encontramos horario» cuenta dentro de «No califican» aunque el lead tuviera el dinero: el motivo se pide en ese camino. Las descalificadas anteriores quedan «Sin motivo»; no se reclasifican.
- **Consecuencias:** sin migración. `metricas` hace una consulta más (los motivos de las descalificadas del período). Las cinco cuentas `motivo_*` suman `descalificados`. El motivo no va al Triage Tracker diario ni a Discord.

## ADR-W152: cada taller tiene tipo (frío o caliente) y un grupo de WhatsApp por conjunto de anuncios

- **Fecha:** 2026-11-17 · **Subsistema:** Workshop › Planificar › Próximos talleres, `workshop_grupos_service`, `GET/PUT /api/workshop/events/<id>/grupos`, `/api/public/workshops/proximos`, `track-visit` · **Estado:** implementado (fase 1 de 4).
- **Contexto:** Kerwin pidió (16/11) comparar qué conjunto de anuncios trae más agendas y ventas, y separar los talleres fríos (anuncios a quien no sigue la cuenta) de los calientes (a quien ya la sigue), que se alternan por semana; el del 21/11 es frío. Cada taller tenía un solo grupo de WhatsApp y ningún tipo, la agenda no guarda de qué anuncio vino, y la landing mandaba `utm_term` pero Work lo descartaba. La idea de Kerwin: un grupo de WhatsApp por conjunto y, después de las agendas, cruzar los teléfonos de cada grupo con los de quienes agendaron.
- **Decisión:**
  - `workshop_events.tipo` (`frio` · `caliente` · null). Es del taller entero; los talleres viejos quedan sin tipo y no se rellenan solos.
  - Tabla `workshop_grupos`: un grupo por conjunto de anuncios en cada taller (`conjunto_id` = id del adset), con nombre, enlace y un `codigo` que sale del principio del nombre («CG1 21/11» → `cg1`). Únicos por taller el nombre y el conjunto. El `whatsapp_url` del taller sigue siendo el grupo general.
  - La landing le pasa a `/api/public/workshops/proximos` los UTM de la visita (`utm_term`, `utm_content`, `utm_campaign`) y recibe en `whatsapp` el grupo que le toca, más `grupo` (informativo). Orden: `utm_term` = id del conjunto → `utm_term` = código de un único grupo → conjunto del anuncio de `utm_content` → grupo general. Sin parámetros responde igual que antes, así que la landing de hoy sigue andando.
  - Los grupos por conjunto no se heredan entre talleres (cada semana son grupos nuevos); el general sí, como hasta ahora.
  - `track-visit` guarda `utm_term`: desde este despliegue las visitas y los clics al grupo quedan con su conjunto.
  - Pantalla: cada taller de Próximos muestra su tipo y cuántos grupos por conjunto tiene; el modal «Grupos» guarda tipo, grupo general y la lista en un solo pedido (`PUT`, la lista viene completa), avisa de los conjuntos activos sin grupo y copia un enlace de prueba (la landing del conjunto con `?utm_term=`). Talleres suma la columna (apagada por defecto) y el filtro «Tipo».
  - Distinto del plan: en lugar de alta, edición y baja de a un grupo y un `PUT` aparte para el tipo, hay un solo `PUT` con todo. El modal tiene un único «Guardar», y dos filas que intercambian conjunto no se pueden escribir de a una sin chocar con los únicos.
- **Qué se pierde:** nada de lo que ya se veía. El conjunto se sabe solo si el anuncio lleva `utm_term={{adset.id}}` o si Meta ya sincronizó el anuncio de `utm_content`; un anuncio recién publicado sin `utm_term` manda sus primeras visitas al grupo general. Quien agenda sin pasar por el grupo, o entra a un grupo por un enlace reenviado, queda en el conjunto equivocado: el cruce de la fase 2 hereda ese error.
- **Consecuencias:** migración `b8d0f2a4c6e1` (sobre `c7d9e1f3a5b8`), idempotente; `develop` va a necesitar otra revisión de unión con `e3a9c5b17d40`. Falta el cambio en institute-site para que la landing mande los UTM al pedir los próximos talleres (hasta entonces todos reciben el grupo general) y que Mario sume `utm_term={{adset.id}}` a los anuncios nuevos. El listado de talleres hace una consulta más (los grupos de todos, `selectin`) y expone `tipo` y `grupos` (la cuenta). Pendientes: fase 2 (CSV de miembros de cada grupo y cruce por los últimos 8 dígitos del teléfono), fase 3 (el closer completa en la ficha el grupo de quien no cruzó) y fase 4 (gasto, agendas, ventas y ROAS por conjunto, y frío contra caliente en el Resumen).
## ADR-W155: las llamadas de venta de Jean Carlo se graban y transcriben solas

- **Fecha:** 2026-11-17 · **Subsistema:** Agendas 2.0 (`app/agendas_v2/grabar_llamadas.py`, `reminder_scheduler`) · **Estado:** implementado; falta que Jean Carlo reconecte Google y conecte su Drive.
- **Contexto:** Sales Team 14/11: Mario quiere grabar las llamadas de venta desde la cuenta de Jean Carlo para el call review de Marlon, sin borrar ni recrear sesiones, y Marlon pidió la transcripción literal (Leadership 1394). Las Momentum ya salen con todo porque las organiza team@ (ADR-W127, W128).
- **Decisión:**
  1. Cada 15 minutos, Work busca las agendas de los próximos 14 días de los closers de `GRABAR_LLAMADAS_EMAILS` (por defecto, Jean Carlo) y prende la grabación, la transcripción y las notas de Gemini de su Meet con la cuenta del closer, que organiza el evento. Marca la agenda (`agenda_payload.grabacion_auto`) para no repetirla.
  2. No toca la creación de agendas: cubre cualquier camino y las ya agendadas. La Momentum no entra.
  3. La nota (con la transcripción) cae en el Drive del closer; con ese Drive conectado en Notas de Meet, Work la cuelga de la agenda y Marlon la lee en la ficha.
- **Qué se pierde:** sin el permiso de Meet en su conexión de Google no prende nada (queda en el log). La grabación vive en el Drive del closer: Marlon la abre si se la comparten.
- **Consecuencias:** sin migración. Sumar otro closer es agregar su email a la variable.

## ADR-W156: el chat del Inbox se trabaja más rápido: envío al instante, borradores, teclado, avisos y Learnito al costado

- **Fecha:** 2026-11-17 · **Subsistema:** Inbox (`frontend/src/pages/inbox/conversaciones`, `app/automatizaciones/api.py`) · **Estado:** implementado.
- **Contexto:** con escribir, audios, seguimientos y Learnito ya en el chat (ADR-W146, W148, W150), Santi aprobó sobre un mockup las mejoras para que el setter trabaje como en Kommo sin perder tiempo ni leads.
- **Decisión:**
  1. Lo que manda el setter aparece al instante como «enviando…»; si Instagram no lo acepta queda «no salió» con el motivo, Reintentar y Descartar (`useEnvio`).
  2. Cada conversación guarda su borrador en el navegador (`borradores.js`, localStorage) y la fila lo muestra.
  3. Enter envía (o guarda la nota) y Shift+Enter salta de línea; en la bandeja ↑↓ cambian de chat y Esc lo cierra.
  4. La fila avisa «se cierra en X» en las últimas 24 h antes de los 7 días en que Instagram deja escribirle, y hay una cola «Se cierra la ventana» ordenada por lo que se cierra antes. Se toman los 7 días y no las 24 h porque desde el Inbox se le escribe como respuesta humana hasta ese límite (ADR-W146).
  5. Las conversaciones sin leer van al título de la pestaña («(3) …») y, con permiso del navegador, un aviso del escritorio por cada mensaje nuevo (las del setter; todas para el resto). Tocarlo abre el chat.
  6. Learnito se ve en el panel derecho, en una pestaña al lado de la ficha, en lugar del modal.
  7. La fila marca el próximo seguimiento programado; la lista trae `seguimiento` y `ultimo_entrante_en` (`seguimientos.proximos`).
  8. En el menú «/», la vista previa de cada respuesta rápida resalta lo que se completó con la ficha y marca en rojo la variable que falta.
- **Qué se pierde:** el borrador vive en el navegador de cada uno (no pasa a otra computadora). Enter ya no hace salto de línea (es Shift+Enter). Los avisos del escritorio dependen de que la pestaña de Work esté abierta.
- **Consecuencias:** sin migración. La consulta de la lista suma una agrupación por contacto sobre `aut_seguimientos`.

## ADR-W157: ninguna agenda se mueve ni se pasa sobre algo ocupado

- **Fecha:** 2026-11-17 · **Subsistema:** Agendas 2.0 (`manual.asegurar_libre`, `a_triage.pasar`, `momentum.choca`, `/agenda/libre`) y la Academia (`ThalamusAgenda::salesSlotFree`) · **Estado:** implementado.
- **Contexto:** Mario fijó cero superposiciones en las agendas, respetando las sesiones de coaching con Marlon (Estrategia 16/11, Leadership 1396). Una auditoría de todos los caminos encontró que el link de Tálamus, la agenda manual y el reagendado del reporte verificaban, pero mover una agenda que ya existe no: el resultado de la ficha con reagenda, la reagenda de la triage, el PATCH del mazo, reasignar, editar la agenda y el Tablero. El pase al triage asignaba aunque nadie estuviera libre, y la reserva de la Momentum no miraba lo ocupado en Google.
- **Decisión:**
  1. `manual.asegurar_libre(appt, closer_id, inicio)` (la verificación de la agenda manual: sus agendas con margen y su Google sin caché, con bloqueo) corre antes de mover o pasar una agenda que viene, en todos esos caminos. Una agenda que ya pasó no se revisa: moverla es corregir el historial.
  2. Pasar al triage exige una triage libre a esa hora. Si no hay, a mano se rechaza con el motivo, y la C/D desplazada sigue con el closer marcada para reagendar (decisión de Santi, 17/11).
  3. La Momentum, al reservar, cuenta lo ocupado en Google leído en el momento, sin las C/D que puede tomar. Antes de moverla, la Academia le pregunta a Work (`POST /agenda/libre`) si el closer tiene libre ese horario, sin contar la propia Momentum. Si Work no responde, no frena.
- **Qué se pierde:** un reagendado sobre algo ocupado ya no se puede forzar: hay que liberar el horario primero. Quedan sin cubrir el editor de base de datos del admin, las agendas movidas a mano en Google (Work acepta lo que pasó) y el link viejo `/public/book`. Dari revisa solo el calendario del triage: su cuenta es la compartida de fulfillment y el principal la bloquearía con lo de todo el equipo.
- **Consecuencias:** sin migración. `app/api/external/agenda.py` sigue pasando las 500 líneas (ya estaba en 908).

## ADR-W158: los turnos que quedan de triage y de closers, arriba de Team › Available

- **Fecha:** 2026-11-17 · **Subsistema:** Tálamus › Team › Available (`secciones/team/TurnosEquipo.jsx`) · **Estado:** implementado.
- **Contexto:** Estrategia 16/11 y Resultad-OS 14/11: Mario quiere que los setters vean claro y en tiempo real los espacios de Triage y de Closers (Leadership 1397). El botón Tálamus del setter ya abría Team › Available, pero ahí había que leer el calendario de cada uno.
- **Decisión:** arriba de Available (vista del equipo), una tabla de dos filas, Triage y Closers, con los turnos libres de cada día de la semana sumados entre las personas del grupo. Se cuentan como `TablaTurnos`: sesiones encadenadas con su margen, desde ahora, sin las agendas ni lo ocupado en Google. El triage usa la Sesión diagnóstica y los closers la Sesión de Aceleración, con la duración de cada persona. Un día en cero va en rojo; al pasar el mouse, cuántos tiene cada uno; «Por persona» abre la tabla de cada grupo.
- **Qué se pierde:** los bloqueos de Leadership que todavía no llegaron a Google no se descuentan. Los turnos son por el horario de Team de cada uno, no por el ruteo por segmento: un día con turnos de closers puede no tener lugar para un C/D.
- **Consecuencias:** sin migración ni pedidos nuevos (usa lo que ya leyó Available). No cambia ningún componente estándar.

## ADR-W159: ventanas flotantes y herramientas por rol en el dock, como la Academia y Leadership

- **Fecha:** 2026-11-17 · **Subsistema:** Dock y navegación (`frontend/src/ventanas/`, `DockSecciones`, `MenuSesion`, `sesion/fijadas.js`) · **Estado:** implementado.
- **Contexto:** Santi pidió para Work el sistema de dock de la Academia (Ventanas v2, `modal/sheet.blade.php`, `config/staff_tools.php`) y el Dock 2.0 de Leadership (islas, `DockTools`, `dockModals`), y resolver con eso el panel de turnos para los setters (ADR-W158) como herramienta. Work tenía el dock de secciones y las fijadas, pero ninguna ventana flotante: los turnos estaban en Tálamus › Team › Available.
- **Decisión:**
  1. **Ventanas:** flotan encima de cualquier pantalla, no tapan (no son modales) y sobreviven a la navegación (`HostVentanas` en `App.jsx`) y, en la pestaña, a recargar (`sessionStorage`). Se arrastran por la cabecera; a menos de 24 px del borde de arriba pasan a pantalla completa y del de abajo se minimizan al dock, con una guía mientras se arrastra; doble clic maximiza; Escape minimiza. En el teléfono, hoja de abajo.
  2. **Catálogo por rol:** `ventanas/herramientas.js`. Cada herramienta aparece en el menú de sesión en su propio grupo y se fija en el dock con el mismo 📌 de siempre (sin inventar otro sistema de pins).
  3. **Isla de ventanas en el dock:** a la derecha de la navegación, un acceso por ventana abierta: la trae si estaba minimizada y la minimiza si estaba a la vista.
  4. **Primera herramienta, Turnos:** el bloque de ADR-W158 con su semana, leyendo el almacén de Tálamus. Para el setter viene fijada de fábrica y su encabezado suma el botón «Turnos» al lado de «Tálamus».
- **Qué se pierde:** la posición y el estado no se guardan en el servidor por rol, como en Leadership: viven en esta pestaña; las fijadas siguen en el navegador. Un setter que ya había cambiado sus fijadas no recibe Turnos fijado (lo tiene en el botón del encabezado y en el menú). Las secciones ocultas como ventana (iframe) de Leadership no se portaron.
- **Consecuencias:** sin migración ni endpoints. Sumar una herramienta es un item del catálogo y su componente (`.agents/skills/ui-builder/SKILL.md`, «Herramientas en ventana»).

## ADR-W160: Dock 2.0 en Work: tres islas, Herramientas y navegación editable

- **Fecha:** 2026-11-17 · **Subsistema:** Dock y navegación (`DockSecciones`, `DockEdicion`, `ventanas/BotonHerramientas.jsx`, `ventanas/navegacionDock.js`) · **Estado:** implementado. Corrige ADR-W159.
- **Contexto:** con ADR-W159 el dock de Work no cambiaba a la vista: las herramientas quedaban escondidas en el menú de sesión. Santi pidió el dock de la Academia (tres islas: lo fijado, la navegación, el sistema) y el Dock 2.0 de Leadership (`components/dockbar/islas.blade.php`), que deja editar la navegación y abrir desde Herramientas las secciones ocultas.
- **Decisión:**
  1. En una pantalla ancha el dock son tres islas: a la izquierda lo fijado (sin nada, no se ve), en el centro las secciones y las ventanas abiertas, a la derecha «Herramientas» (llave) y la sesión. En el teléfono (≤ 640 px) sigue siendo una sola barra, con la llave al lado de la sesión.
  2. «Herramientas» lista las herramientas en ventana del rol, las acciones de la pantalla (las del menú de sesión) y las secciones ocultas, cada una con su 📌 para fijarla a la izquierda. Las herramientas salen del menú de sesión.
  3. «Editar navegación» (al pie de Herramientas): se arrastran las secciones para ordenarlas, el ojo las oculta y doble clic las renombra; «Restablecer» vuelve a la de fábrica y Escape o «Listo» termina. Siempre queda una a la vista. Una oculta se abre desde Herramientas o fijada; la numeración cuenta solo las visibles.
- **Qué se pierde:** lo editado vive en el navegador, por cuenta y por dock (`dock-nav:<usuario>:<dock>`), no en el servidor como en Leadership. Una sección oculta no se abre como ventana (Leadership usa un iframe): se navega a ella. Sin beta: Work no tiene canal beta, así que el dock nuevo es para todos (Leadership también lo abrió a todos); lo editable es opcional de cada uno.
- **Consecuencias:** sin migración ni endpoints. Estilos en `pages/comercial/dock2.css`.

## ADR-W161: Turnos con horarios, zona elegible y solo quien se ofrece; «Nuevo» en el dock y el avatar solo con la cuenta

- **Fecha:** 2026-11-17 · **Subsistema:** Turnos (`TurnosEquipo`, `TurnosVentana`, `/agendas-v2/estado`) y Dock 2.0 (`DockSecciones`, `MenuSesion`, `menuSesion.js`) · **Estado:** implementado. Sigue a ADR-W158 y ADR-W160.
- **Contexto:** Santi vio en Turnos los turnos de Juliana, que ya no trabaja: su cuenta de Work seguía activa, así que la reserva también la podía ofrecer. Pidió además ver a qué hora es cada turno y en qué zona horaria, y un solo botón «Nuevo» para todo lo que se crea, sacando del avatar lo que sobra.
- **Decisión:**
  1. `/agendas-v2/estado` devuelve `elegibles`: las personas de Team que la reserva ofrece (`solo_elegibles`: usuario activo, Google y WhatsApp). Turnos cuenta solo esas. La cuenta de Juliana se desactivó (no tenía agendas por venir).
  2. En Turnos, tocar un número muestra los horarios libres de ese grupo ese día, con quiénes los tienen al pasar el mouse. La ventana tiene «Ver en hora de», con la propia por defecto y las zonas de la reserva; lo elegido se recuerda en el navegador.
  3. «Nuevo» (+) abre la isla izquierda: lo que crea algo en esa pantalla (las acciones con `nuevo`: Nueva agenda, Referido manual) y «Reportar o pedir algo». Las demás acciones (Learnito, Quiero procrastinar…) van a Herramientas. Dentro de un dock, el avatar ya no las repite: queda con Configuración, Portal, avisos, reportes y la salida. Las que abren una lista (Mis links de agendamiento) siguen en el avatar porque no se pueden fijar.
- **Qué se pierde:** Turnos no muestra a alguien con usuario activo pero sin Google o WhatsApp conectado, aunque tenga horario cargado: es lo que la reserva hace.
- **Consecuencias:** sin migración. Una acción nueva de crear lleva `nuevo: true` en `acciones` de `armarMenuSesion`.

## ADR-W162: el avatar abre Configuración; todo lo demás, y «Nuevo», es Herramientas

- **Fecha:** 2026-11-17 · **Subsistema:** Dock 2.0 (`MenuSesion`, `BotonHerramientas`, `DockFijadas`, `DockSecciones`, `sesion/fijadas.js`, Configuración) · **Estado:** implementado. Reemplaza el punto 3 de ADR-W161.
- **Contexto:** Santi revisó el dock de ADR-W161: «Nuevo» tiene que ser una herramienta y no un botón fijo, y del avatar no sale nada: abre la configuración directo, como «tu cara» de Leadership. Todo lo demás son herramientas.
- **Decisión:**
  1. El avatar abre Configuración. Conserva el «!» cuando falta configurar algo. El menú del avatar desaparece, y el personaje se elige en Configuración › Datos (`ElegirPersonaje`).
  2. Herramientas junta todo: **Herramientas** (Nuevo y las de ventana, como Turnos), **Acciones** (las de la pantalla: Learnito, Mis links, Quiero procrastinar…), **Secciones ocultas** y **Tu cuenta** (Portal, Avisos, Conflictos, Mis reportes, Volver a mi sesión, Cerrar sesión). Lo sin leer de Tu cuenta va en el globito de la llave.
  3. «Nuevo» es una herramienta con su lista (Nueva agenda, Referido manual donde los hay, y Reportar o pedir algo). Las opciones que abren una lista (Nuevo, Mis links) ahora se pueden fijar: fijadas, abren directo su lista. Los closers la tienen fijada de fábrica, junto a Learnito.
- **Qué se pierde:** cerrar sesión o ir al Portal lleva un toque más (llave → opción) que antes desde el avatar, salvo que se fije. Quien ya había tocado sus fijadas no recibe «Nuevo» fijado: lo tiene en Herramientas.
- **Consecuencias:** sin migración. `MenuSesion` ya no dibuja un menú: publica sus opciones al dock con `seccion` («acciones» o «cuenta»).

## ADR-W163: barra lateral opcional y Herramientas ordenadas como en la Academia

- **Fecha:** 2026-11-17 · **Subsistema:** Dock 2.0 (`DockLateral`, `ventanas/modoDock.js`, `ventanas/catalogoHerramientas.js`, `BotonHerramientas`, Configuración › Dock) · **Estado:** implementado.
- **Contexto:** Santi pidió inspirarse más en la dockbar de la Academia (`dockbar/partials/vertical.blade.php`, `tools-menu.blade.php`, `config/staff_tools.php`): se puede cambiar a una barra lateral y ordena mejor sus herramientas.
- **Decisión:**
  1. Configuración › Dock: «Dock abajo» (de fábrica) o «Barra lateral», y la barra «Desplegada» o «Solo íconos» (también con su botón). Se guarda en el navegador. En la barra, de arriba abajo: plegar, tu personaje, Herramientas, las secciones y, al fondo, las ventanas y lo fijado. La página se corre a la derecha mientras está. En el celular siempre va abajo.
  2. Herramientas se ordena por tipo, con un catálogo: Crear, Agendas, Asistente, Pendientes, Esta pantalla, Secciones ocultas, Ir a y Sesión. Va en dos columnas; cada opción tiene su ícono en color, una línea de para qué sirve y una flecha si lleva a otra pantalla. Lo que una opción dice en el momento (por ejemplo, «20 avisos sin leer») gana sobre la descripción fija. En la barra lateral, el menú abre a la derecha.
- **Qué se pierde:** en la barra plegada no se ve el switch Closers/Setters de la dirección (aparece al desplegarla). La barra corre `#root`; una pantalla con algo `fixed` pegado a la izquierda puede quedar debajo.
- **Consecuencias:** sin migración. Una opción nueva se ubica sumándola a `CATALOGO` (si no, cae en «Esta pantalla»).

## ADR-W164: barra lateral en tres secciones, herramientas nuevas, atajos y el dock guardado en la cuenta

- **Fecha:** 2026-11-17 · **Subsistema:** Dock 2.0 (`DockLateral`, `BuscarLeadVentana`, `DockSecciones`, `sesion/dockServidor.js`, `users.dock_prefs`, `PUT /auth/me/dock`) · **Estado:** implementado. Sigue a ADR-W163.
- **Contexto:** Santi pidió ordenar la barra lateral en secciones: la tarjeta de usuario (personaje más grande, cerrar sesión, Herramientas y lo fijado) y la navegación, todo alineado a la izquierda. Aprobó las mejoras propuestas a las herramientas.
- **Decisión:**
  1. **Barra lateral, tres secciones:** la tarjeta (personaje grande que abre Configuración, nombre y rol, plegar, Herramientas con su nombre, cerrar sesión, volver a tu sesión si simulás, y lo fijado); la navegación, alineada a la izquierda y con su número; y al fondo las ventanas abiertas.
  2. **Buscar lead** (Ctrl+K): ventana que busca cualquier lead por nombre, mail, Instagram o teléfono (`/closer/leads/search`, ahora también para la dirección comercial) y abre su ficha. Al abrir la ficha, la ventana se minimiza.
  3. **Nuevo** suma «Registrar un pago» y «Declarar una venta» (closer, triage, admin y dirección comercial). Buscan el lead y abren la ficha en Acciones o en «Registrar una venta».
  4. **Playbook**, con los videos pendientes, y **Simular a alguien** pasan a ser herramientas propias, en todas las pantallas. Ya no hace falta entrar al Portal.
  5. **Atajos:** Ctrl+K busca un lead (salvo en Talent, que ya lo usa), Ctrl+L abre Learnito y Ctrl+J, Herramientas.
  6. **El dock en la cuenta:** lo fijado, la navegación editada de cada pantalla y el modo (abajo o lateral) se guardan en `users.dock_prefs`. Al entrar, lo de la cuenta pisa lo del navegador. Si la cuenta todavía no tiene nada, se le sube lo que había en el navegador. Simulando no se lee ni se guarda.
- **Qué se pierde:** un lead que solo está en la planilla vieja (sin cliente ni persona) aparece en Buscar pero no abre ficha. Las preferencias son por persona, no por rol como en Leadership.
- **Consecuencias:** migración `c4e7a9d1f3b2` (columna `users.dock_prefs`, idempotente; corre sola en el deploy).

## ADR-W165: el dock unificado de Learnation, primer paso en Work (tarjeta de sesión, barra en dos contenedores, sin números)

- **Fecha:** 2026-11-17 · **Subsistema:** Dock 2.0 (`DockLateral`, `TarjetaSesion`, `DockSecciones`, `DockFijadas`, `MenuSesion`) · **Estado:** implementado en Work. El mockup (`docs/mockups/dock-unificado/`) es la referencia para Academy y Leadership. Sigue a ADR-W164.
- **Contexto:** Santi quiere una sola navegación para Work, Academy y Leadership. Se armó un mockup que junta lo de los tres. Las decisiones tomadas sobre ese mockup: el avatar abre Configuración, la navegación se edita, el dock se auto-oculta, una sección oculta se abre en una ventana desde Herramientas, las secciones no se numeran pero conservan su señal, se mide el uso de cada herramienta y hay un solo sistema de temas. Este ADR implementa en Work la tarjeta de sesión y la barra lateral.
- **Decisión:**
  1. **Tarjeta de sesión, igual en los tres:**
     - Arriba a la derecha, Notificaciones (Avisos, con la cuenta).
     - Al centro, el personaje grande (abre Configuración) y el nombre y el rol debajo.
     - Una fila de botones: Cerrar sesión · Mensajes · Leadership · Herramientas · Configuración.
     - Mensajes y Leadership son transversales. Mensajes todavía es un lugar reservado (avisa «pronto»), y ahí va a vivir Learnito. Leadership entra con el pase firmado del Portal, y simulando no se puede.
  2. **Barra lateral en dos contenedores separados:**
     - La tarjeta, con plegar arriba a la izquierda, «Volver a mi sesión» si simulás y lo fijado.
     - La navegación, con las ventanas abiertas al fondo.
     - Plegada, una columna de íconos: hasta 3 fijadas y 5 secciones, con la activa siempre adentro. El resto va a un «+N»: el de las fijadas abre Herramientas y el de las secciones despliega la barra.
  3. **Dock de abajo:** al pasar el mouse por el avatar (o al llegar con Tab) aparece la misma tarjeta, arriba. Su Herramientas abre el menú de la isla.
  4. **Sin números** en las secciones, abajo y en la barra. Las señales (✓, cuentas, avisos) quedan.
- **Qué se pierde:** el número de cada sección, que nadie usaba como atajo. Mensajes es un botón que todavía no hace nada.
- **Consecuencias:** sin migración. `MenuSesion` ahora también publica Configuración (`seccion: 'config'`). `DockSecciones` la saca de Herramientas y la pasa a la tarjeta. Falta, para otros ADR: el auto-ocultar, el iframe de las secciones ocultas, los grupos comunes y el buscador del menú, la medición de uso y el tema único.

## ADR-W166: Configuración unificada para Work, Academy y Leadership (mockup)

- **Fecha:** 2026-11-17 · **Subsistema:** Configuración (`sesion/Configuracion.jsx`, `temas/TabApariencia.jsx`; en Academy `settings-modal`; en Leadership «Tu cuenta») · **Estado:** propuesta. El mockup es `docs/mockups/configuracion-unificada/`.
- **Contexto:** con el dock unificado (ADR-W165) y los temas únicos, Santi pidió una sola Configuración para los tres servicios. Tenía que estar inspirada en la de Academy (identidad y baldosas) y poder cambiarse a pestañas como la de Work, pero con las pestañas a la izquierda.
- **Decisión (propuesta):**
  1. **El mismo contenido, en dos vistas.** Se eligen en la cabecera o en Apariencia › Esta ventana:
     - Baldosas: la identidad a la izquierda (foto o personaje, nombre, contacto, zona horaria, rol, Calendar y WhatsApp) y una baldosa por sección con su resumen. Cada baldosa abre su ventana encima.
     - Pestañas: las secciones a la izquierda, agrupadas en Vos / Trabajo / Cuenta, y el contenido a la derecha.
  2. **Cabecera común:** Notificaciones, Portal, Cerrar sesión y cerrar.
  3. **Secciones según el rol:**
     - Para todos: Tu cuenta, Apariencia, Dock, Notificaciones, Seguridad y Ayuda.
     - Según el rol: Disponibilidad, Integraciones, Mis eventos, Tu examen y Equipo.
  4. **Apariencia:**
     - Los cuatro temas únicos (Learnation, Sólido, Relámpago y Puro), con su vista previa.
     - El modo: oscuro, claro o el del equipo.
     - Efectos y modo liviano.
     - Ancho, márgenes, densidad y tamaño de letra.
     - El fondo del Portal.
     - Se guarda en la cuenta y vale para los tres servicios.
- **Qué se pierde:** en Academy, la Configuración «sin scroll» de una sola pantalla pasa a ser una de dos vistas. En Work, las pestañas de arriba pasan al costado.
- **Consecuencias:** al implementarla hace falta llevar la apariencia a la cuenta, como el dock (ADR-W164), y pasar Classic y Modern a Learnation.

## ADR-W167: los temas únicos y la Configuración unificada en Work

- **Fecha:** 2026-11-17 · **Subsistema:** Apariencia y Configuración (`context/AparienciaContext.jsx`, `temas/temas.css`, `temas/temas-unicos.css`, `temas/TabApariencia.jsx`, `sesion/Configuracion.jsx`, `sesion/configuracionSecciones.jsx`, `sesion/AccionesConfiguracion.jsx`) · **Estado:** implementado. Implementa ADR-W166.
- **Contexto:** Santi pidió que la Configuración de todos los roles use los temas de Learnation descritos en el mockup del dock unificado, con los ajustes de apariencia, y empezar a implementar la Configuración unificada (ADR-W166).
- **Decisión:**
  1. **Cuatro temas, iguales en los tres servicios:**
     - Learnation es la base de cada modo. Es el Modern de antes y absorbió a Classic.
     - Sólido, Relámpago y Puro pisan solo lo que cambian.
     - Lo guardado como Classic, Modern, «closing» o «thalamus» pasa a Learnation.
  2. **Ajustes de apariencia:**
     - Modo oscuro, claro o «como el equipo».
     - Efectos: el humo y el vidrio; apagados, todo plano.
     - Modo liviano: sin transparencias ni animaciones. Se prende solo al simular.
     - Tamaño de letra: A−, A o A+.
     - La vista de Configuración.
     - Todo se guarda en el navegador y en la cuenta (parte «apariencia» de `users.dock_prefs`), como el dock.
  3. **Configuración en dos vistas:**
     - Pestañas a la izquierda, agrupadas en Vos / Trabajo / Cuenta (la vista de fábrica).
     - Baldosas como Academy: tu identidad (personaje, saludo, nombre, mail, rol y modo) y una baldosa por sección; tocar una la abre en la misma hoja, con «volver».
  4. **Cabecera de la hoja:** Notificaciones con la cuenta, el Portal (si hay más de un área o rol) y Cerrar sesión.
  5. **Secciones nuevas:** Notificaciones (los avisos), Seguridad (cómo entrás) y Ayuda (reportar y tus reportes). Los ajustes propios de Notificaciones y Seguridad quedan como «pronto».
- **Qué se pierde:** Classic, cuyas pequeñas diferencias con Modern desaparecen. En Baldosas, una sección se abre en la misma hoja y no en una ventana encima, como en el mockup.
- **Consecuencias:** sin migración (las preferencias ya estaban en `users.dock_prefs`). Quien nunca eligió tema sigue sin `data-tema` y ve todo como siempre. Falta, para otro ADR: ancho, márgenes y densidad (hay que acordar qué contenedor de cada pantalla los toma), los ajustes reales de Notificaciones y Seguridad, y llevar todo esto a Academy y Leadership. Se borraron los tests que daban por hecho Classic y Modern.

## ADR-W168: Herramientas se abre en una ventana con lugar, no en un menú

- **Fecha:** 2026-11-17 · **Subsistema:** Dock 2.0 (`ventanas/BotonHerramientas.jsx`, `ventanas/herramientasModal.css`) · **Estado:** implementado.
- **Contexto:** el menú de Herramientas, pegado al botón del dock o de la barra lateral, no tenía espacio: las descripciones se cortaban y había que scrollear. Santi pidió una ventana con lugar suficiente.
- **Decisión:**
  1. Herramientas (el botón, Ctrl+J y el de la tarjeta de sesión) abre una ventana centrada de hasta 1040 px de ancho, con el fondo oscurecido.
  2. Arriba lleva un buscador, que filtra por nombre y por la descripción sin importar tildes. Esc limpia la búsqueda y, si no hay búsqueda, cierra.
  3. Los grupos van en dos columnas y cada descripción tiene hasta dos líneas.
  4. Al pie quedan la pista del 📌 y «Editar navegación». Una lista (Nuevo, Mis links) se abre en la misma ventana, con volver.
  5. En el teléfono es una hoja que sube desde abajo.
- **Qué se pierde:** el menú ya no queda al lado del botón: abrir Herramientas tapa la pantalla. Las listas fijadas en el dock (Nuevo fijado) siguen siendo un menú chico al lado de su botón, porque son cortas.
- **Consecuencias:** sin migración.

## ADR-W169: Configuración es una ventana flotante, como las demás

- **Fecha:** 2026-11-17 · **Subsistema:** Configuración y ventanas (`sesion/ConfiguracionContext.jsx`, `sesion/ConfiguracionVentana.jsx`, `ventanas/herramientas.js`, `ventanas/Ventana.jsx`, `ventanas/ventanasStore.js`) · **Estado:** implementado. Sigue a ADR-W167.
- **Contexto:** Configuración se abría en una hoja modal sin barra de título, mientras que las ventanas de Academy y las de Work (Turnos, Buscar lead) se minimizan, se maximizan y se arrastran. Además, la vista Baldosas se veía desarmada: la identidad pegada a las baldosas y unas baldosas enormes.
- **Decisión:**
  1. **Configuración es una ventana más del catálogo** (`configuracion`):
     - Es para todos los roles (`roles: null`), pero no aparece en el menú de Herramientas (`enMenu: false`): se abre desde el avatar y la tarjeta de sesión.
     - Se minimiza al dock, se maximiza, se arrastra y Esc la minimiza.
     - `abrirVentana(key, extra)` lleva la sección con la que abre (`{ tab }`).
  2. **Cabecera de una ventana:** puede traer `Acciones` propias. En Configuración son Notificaciones, Portal y Cerrar sesión, separadas de minimizar, maximizar y cerrar.
  3. **Baldosas más prolijas:** la identidad separada y con el mismo fondo que las baldosas, y baldosas más compactas que se acomodan al ancho de la ventana.
  4. **Barra lateral:** los cinco botones de la tarjeta miden 38 px. Antes la regla general de 44 px los desbordaba.
- **Qué se pierde:** Configuración ya no oscurece la pantalla: se puede seguir trabajando debajo, como con las otras ventanas.
- **Consecuencias:** sin migración. `?vista=configuracion` y la vuelta de Google la siguen abriendo sola, en Integraciones si viene de Google.

## ADR-W170: un solo chat del equipo para Work, Academy y Leadership, con Learnito adentro (mockup)

- **Fecha:** 2026-11-17 · **Subsistema:** Chat (nuevo en Work; en Academy `ChatCenter`, ver su `docs/MODELO/CHAT.md`) y Learnito (`docs/MODELO/LEARNITO.md`) · **Estado:** propuesta. El mockup es `docs/mockups/chat-cruzado/`.
- **Contexto:** Santi pidió un sistema de comunicación sencillo y cruzado entre Work, Academy y Leadership, con la gente conectada a la vista. Para empezar, el chat de Work se conecta al chat general de la Academia y Learnito se usa desde ese mismo chat. La Academia ya tiene canales del equipo por área, conversaciones directas, conectados de 5 minutos, los bugs de Leadership y los avisos de Work como tarjetas.
- **Decisión (propuesta):**
  1. **Una sola fuente:** los canales y mensajes siguen en la Academia. Work y Leadership muestran la misma ventana y leen y escriben por una API de staff de la Academia. La persona se reconoce por correo, así entran también los que no tienen cuenta en la Academia (setters, marketing).
  2. **Canales según el rol**, como en la Academia: General · Equipo, Ventas, Fulfillment, Desarrollo, Bugs y Conversaciones. Cada mensaje lleva el servicio desde el que se escribió.
  3. **Conectados en los tres:** cada servicio avisa a la Academia cuando la persona lo usa (a lo sumo una vez por minuto). La foto lleva la letra del servicio (W, A, L) y, si la agenda lo dice, «En llamada» o «En sesión».
  4. **Learnito en el chat**, de tres formas:
     - Su conversación propia, fija arriba de la lista.
     - `@Learnito` en un canal: responde en el canal con el alcance de quien preguntó.
     - Al costado, sobre un mensaje o una tarjeta: solo lo ve quien pregunta, y se puede compartir en el canal.
  5. **Qué aporta cada servicio:** Work, los avisos (tarjetas ámbar). Academy, la bitácora del alumno y los hilos con los alumnos. Leadership, los bugs y las tareas.
- **Qué se pierde:** Work depende de la Academia para chatear: si la Academia no responde, el chat de Work queda sin mensajes nuevos.
- **Revisión de Santi (17/11):** aprobado para implementar. Al implementarlo, además:
  - Traer de la Academia lo que el mockup no muestra completo: los hilos (respuestas con `parent_id`) y las reacciones con su selector.
  - Convertir un mensaje en tarea de Leadership.
  - Más adelante, usar la presencia con la sección en la que está cada persona (como la registra la Academia) para medir el trabajo activo y pasivo.
- **Consecuencias:** quedan por decidir si los hilos de los alumnos se ven desde Work y Leadership, si el tiempo real (Reverb) va desde el principio, si las tareas de Leadership entran solas al chat y de qué tope sale lo que responde Learnito en un canal.

## ADR-W171: el chat del equipo dentro de Work, conectado al de la Academia (primer paso)

- **Fecha:** 2026-11-17 · **Subsistema:** Chat (`app/api/chat.py`, `LearnationService.chat`, `frontend/src/ventanas/herramientas/chat/`) · **Estado:** implementado. Implementa el primer paso de ADR-W170; en la Academia, su ADR-220.
- **Contexto:** Santi aprobó el mockup del chat cruzado (ADR-W170) y respondió las preguntas abiertas.
- **Decisiones de Santi sobre el mockup:**
  1. Los hilos con los alumnos los ven los mismos roles que en la Academia, desde cualquier servicio. El permiso sale del rol, no del servicio.
  2. Primero, actualización cada 4 s; el tiempo real (Reverb) viene después.
  3. **Un mensaje se puede convertir en tarea de Leadership, pero no al revés:** las tareas no entran a los canales. Como mucho, una delegación en Leadership le deja un mensaje en la conversación directa a la persona. Se descarta la tarjeta de tarea en un canal que mostraba el mockup.
  4. Lo que responde Learnito en un canal sale del tope de quien preguntó.
- **Decisión (lo implementado):**
  1. **Chat** es una ventana más del catálogo (`chat`, todos los roles), en Herramientas y fijable en el dock.
  2. Tiene el canal General · Equipo de la Academia, con sus avisos de Work como tarjeta, las respuestas y las reacciones (solo se ven), y el servicio desde el que escribió cada uno. Se responde a un mensaje y se copia.
  3. **Learnito** va arriba de la lista y abre la conversación de siempre (`LearnitoChat`, la de `LearnitoContext`) dentro de la ventana.
  4. **Conectados:** la fila de fotos y la columna de la derecha, por servicio (W, A, L), con el rol de Work si es de acá. Cada sesión de Work avisa una vez por minuto, aunque no tenga el chat abierto (`usePresencia`, en `HostVentanas`).
  5. Work no guarda mensajes: `app/api/chat.py` le pasa a la Academia quién pregunta (por correo) y devuelve lo que ella responde. Si la Academia no responde, el chat lo dice en su barra y no abre el aviso de bugs.
- **Qué se pierde:** el chat de Work depende de la Academia. Sin `ACADEMY_API_TOKEN` (el servidor develop) el chat no carga.
- **Consecuencias:** sin migración. Siguen: más canales según el rol, conversaciones directas, `@Learnito` en un canal (la Academia tiene que aceptar una pregunta suelta sin abrir una conversación por calificar), etiquetas, reacciones, hilos, convertir un mensaje en tarea y la presencia con la sección, para medir el trabajo activo y pasivo.
- **Modelo vivo:** `docs/MODELO/CHAT.md`.

## ADR-W172: Mensajes abre el chat del equipo en Work, la Academia y Leadership

- **Fecha:** 2026-11-17 · **Subsistema:** Chat y dock (`pages/comercial/components/TarjetaSesion.jsx`; en la Academia `AuthenticateStaffApi`; en Leadership `ChatCenter`, `EquipoAcademia`, `AcademyChat`) · **Estado:** implementado. Sigue a ADR-W171; en la Academia, ADR-220; en Leadership, ADR-043.
- **Contexto:** Santi pidió que el chat se abra desde el botón Mensajes del dock y que esté en todos los servicios.
- **Decisión:**
  1. **Work:** el botón Mensajes de la tarjeta de sesión (dock y barra lateral) abre la ventana Chat. Antes decía «pronto».
  2. **Academia:** su botón ya abría el chat (ChatCenter), que tiene el canal Equipo. La API del chat acepta ahora también el token de staff, el de Leadership.
  3. **Leadership:** su Mensajes suma arriba Learnito y Equipo (el canal de la Academia, con los conectados por servicio), y Equipo es lo primero que se ve al abrir. Su chat propio (conversaciones directas, grupos, hilos sobre tareas) no cambia. Cada sesión de Leadership avisa a la Academia que está conectada, una vez por minuto.
- **Qué se pierde:** Leadership tiene dos chats en la misma ventana: Equipo (de la Academia) y el suyo. Juntarlos queda para cuando las conversaciones directas pasen a la Academia.
- **Consecuencias:** sin migración. Leadership usa `ACADEMY_STAFF_API_TOKEN`, que ya tiene configurado.

## ADR-W173: Leadership rápido, lo tuyo de Leadership en una ventana de Work

- **Fecha:** 2026-11-17 · **Subsistema:** Leadership (`app/api/leadership_rapido.py`, `frontend/src/ventanas/herramientas/leadership/`) · **Estado:** implementado. Del lado de Leadership: la API `v1/rapido` (su `RapidoController`) y el mockup `../learnation-leadership/docs/mockups/leadership-rapido.html`.
- **Contexto:** el botón Leadership de la tarjeta de sesión (dock unificado, ADR-W165) solo llevaba a Leadership entero. Un miembro del equipo, en medio de su trabajo en Work, necesita anotar algo que surgió, ver lo suyo, completarlo o entregarlo y pasarle algo a un compañero sin dejar Work.
- **Decisión:**
  1. **Leadership** es una ventana más del catálogo (`leadership`, todos los roles), fijable en el dock; el botón Leadership de la tarjeta la abre. Entrar a Leadership entero queda adentro («Abrir Leadership», en otra pestaña, y «Abrir en Leadership» de cada fila, que llega a esa ficha con `?abrir=`).
  2. Arriba, una línea para anotar: «Definir» abre una sola pantalla con preguntas cortas: Quick o Project, el arquetipo del Simpler Clarity (que pone el Clarity y sugiere la duración), cuánto lleva o los pasos, para cuándo y quién la hace (si es otra persona, qué te tiene que devolver). El área es la de tu puesto y la actividad sale del título. Lo que falte no frena: va a tu Inbox de Leadership.
  3. **Lo mío:** lo que te pasaron para definir, los rituals de hoy y lo que sigue en el orden de tu Momentum. La casilla completa (en un project, el paso que sigue); si la tarea se entrega, pide ahí mismo el texto o el link. Cada fila cambia la fecha, se ajusta con el mismo formulario o se le pasa a otro. **Lo que pedí:** lo que repartiste, con su estado y «Pedir un update».
  4. **Aprobar no tiene lugar:** es de quien dirige. Si te toca, el pie dice cuántas entregas esperan y lleva a Leadership.
  5. **Sin tokens compartidos:** Work firma un pase por pedido (el mismo del ingreso, `LEADERSHIP_HANDOFF_SECRET`, 60 s, un solo uso) con el email de la sesión y reenvía solo las rutas de la API. Leadership anota cada cambio con la persona y la plataforma. Simulando no se usa.
- **Qué se pierde:** la ventana depende de Leadership; si no responde, lo dice y no abre el aviso de bugs. Crear no se deshace desde acá (sería borrar): se corrige en Leadership. Sin cuenta en Leadership con el mismo email, la ventana no carga.
- **Consecuencias:** sin migración. La tarjeta todavía no muestra la cuenta de lo urgente en el botón (pediría consultar Leadership desde todas las pantallas). El registro central del staff (vínculos de cuentas entre plataformas) quedó para más adelante.

## ADR-W174: el chat de Work como el mockup, primera parte (reacciones, etiquetas, búsqueda y Learnito en el canal)

- **Fecha:** 2026-11-17 · **Subsistema:** Chat (`frontend/src/ventanas/herramientas/chat/`, `app/api/chat.py`, `avisos_service` tipo `chat_mencion`, `useCopiloto.ultimaRespuesta`) · **Estado:** implementado. Sigue a ADR-W171; en la Academia, ADR-222.
- **Contexto:** Santi vio que la ventana Chat había quedado muy corta frente al mockup (ADR-W170) y que se estaba llevando así a la Academia y Leadership. Pidió dejar Work igual al mockup primero, en tres partes: lo de pantalla, lo que necesita a la Academia y lo más pesado. Lo que ya estaba hecho para la Academia y Leadership quedó guardado en el tag `archivo/chat-cruzado-paso2` de cada repo.
- **Decisión (primera parte):**
  1. **Reacciones:** al pasar el mouse, tres a mano y las otras tres con «más»; tocar una reacción del mensaje la pone o la saca. Son las seis de la Academia, con íconos.
  2. **Etiquetas:** «@» abre arriba del campo la lista del equipo (la Academia y la gente activa de Work, sin repetir el correo). Quien queda nombrado recibe el aviso: en la Academia, el suyo; en Work, la campanita (`chat_mencion`), que abre el Chat. El texto resalta cada @Nombre.
  3. **@Learnito en el canal:** la pregunta va a la conversación de Learnito de quien pregunta (sale de su tope y la ve en su Learnito) y la respuesta se publica en el canal firmada por Learnito, colgada del mensaje y con quién la pidió. Mientras piensa, el canal muestra «Learnito está respondiendo».
  4. **Learnito al costado:** la chispa de un mensaje abre Learnito a la derecha con ese mensaje citado y el comienzo de la pregunta en el campo, sin mandarla. «Compartir la última respuesta en el canal» la publica firmada por Learnito.
  5. **Buscar en la conversación:** con 2 letras o más, los 50 mensajes más recientes del canal que lo tienen.
- **Qué se pierde:** las reacciones de otros sobre mensajes ya cargados no se actualizan hasta reabrir el chat (la consulta trae mensajes nuevos, no cambios).
- **Consecuencias:** sin migración. Siguen la segunda parte (canales según el rol, conversaciones directas, Bugs y estudiantes) y la tercera («En llamada» desde la agenda, desconectados con «visto hace…»).

## ADR-W175: el chat de Work como el mockup, segunda parte (cuentas del equipo y conversaciones directas)

- **Fecha:** 2026-11-17 · **Subsistema:** Chat (`frontend/src/ventanas/herramientas/chat/`, `app/api/chat.py`, `TarjetaSesion.jsx`) · **Estado:** implementado. Sigue a ADR-W174; en la Academia, ADR-224.
- **Contexto:** la segunda parte del mockup pedía canales según el rol, conversaciones directas, Bugs y estudiantes. Una conversación directa en la Academia se arma con las dos cuentas, y los setters, triage y marketing no tenían cuenta allá. Santi decidió (17/11) crearles cuentas del equipo, así se los ve conectados siempre, y dejar solo lo que existe hoy: ventas ve solo General, no Fulfillment (el chat de la Academia es el espejo de Discord).
- **Decisión:**
  1. **Cuentas:** la Academia le crea a cada persona de Work sin cuenta una solo para el chat, la primera vez que aparece (la presencia de cada minuto alcanza). Work no cambia nada para eso: sigue mandando el correo.
  2. **Conversaciones directas:** tocar a alguien conectado (en la fila de fotos o en la columna de la derecha) o elegirlo con «+» en Conversaciones abre la directa con esa persona (`con` = su correo en `/api/chat/canal` y `/enviar`). La lista muestra las directas con mensajes, la más reciente arriba, con el último mensaje y lo no leído; la recién abierta va arriba mientras está abierta.
  3. **Lo no leído:** `GET /api/chat/bandeja` cada 30 s con la ventana abierta y cada minuto sin ella (junto con la presencia). Cuenta Equipo y cada directa; la abierta no cuenta. El botón Mensajes de la tarjeta de sesión muestra el total.
  4. En una directa el @ trae solo a Learnito (las etiquetas no avisan entre dos) y @Learnito responde ahí mismo.
  5. **Bugs y Estudiantes** quedan fuera por ahora: ventas no ve los hilos de alumnos (los mismos roles que en la Academia).
- **Qué se pierde:** el número del dock aparece en la tarjeta de sesión, no sobre el avatar del dock de abajo. Lo no leído tarda hasta un minuto en llegar con la ventana cerrada.
- **Consecuencias:** sin migración. Sigue la tercera parte: «En llamada» desde la agenda y los desconectados con «visto hace…».

## ADR-W176: el chat de Work como el mockup, tercera parte («En llamada» y los desconectados)

- **Fecha:** 2026-11-17 · **Subsistema:** Chat (`app/api/chat.py` `conectados` y `_en_llamada`, `Conectados.jsx`, `formato.js`) · **Estado:** implementado. Sigue a ADR-W175; en la Academia, ADR-225.
- **Contexto:** la tercera parte del mockup (ADR-W170): ver antes de escribirle a alguien si está en una llamada o en una sesión, y cuándo se vio a quien no está conectado.
- **Decisión:**
  1. **En llamada:** Work marca a su gente conectada que tiene ahora una agenda como closer que empezó y no terminó su duración (`agenda_payload.duracion_min`, 60 si falta), sin cancelar ni reprogramar (`RESULTADOS_NO_VIGENTES`): «En llamada · hasta 16:30». Gana a lo que diga la Academia.
  2. **Agenda de la Academia:** «En sesión con Lucía R.», «En clase», «En reunión», que calcula ella (ADR-225).
  3. El estado va debajo del nombre en la columna de conectados (en ámbar, con el punto ámbar en la foto), en el título de la fila de fotos y en la cabecera de una conversación directa.
  4. **Desconectados:** debajo de los conectados, el equipo visto en los últimos 30 días, el más reciente arriba, con «visto hace 25 min», «ayer» o la fecha. Los dados de baja en Work no aparecen. Tocarlos abre la conversación directa igual. La cabecera de una directa dice «Visto hace…» si la persona no está.
- **Qué se pierde:** una llamada que terminó antes de su duración sigue marcada hasta la hora de fin. Quien solo usó Work antes de este cambio no tiene «visto» hasta que vuelva a entrar.
- **Consecuencias:** sin migración. Con esto el chat de Work queda como el mockup, salvo Bugs y Estudiantes (ventas no los ve). Sigue llevar este diseño a la Academia y Leadership (tag `archivo/chat-cruzado-paso2`).

## ADR-W178: el estado de pago lleva el origen del alumno (Setting o Workshop y su setter)

- **Fecha:** 2026-11-18 · **Subsistema:** Integración con la Academia (`app/services/academy_payment_status.py` `origen`) · **Estado:** implementado. Leadership 1392; en la Academia, ADR-227.
- **Contexto:** la cobranza de la Academia (tablas «Cuotas» y «Cobros del mes», Deudores) no podía separar a los alumnos por de dónde vinieron. El origen ya está guardado en Work (ADR-W101), pero no viajaba.
- **Decisión:**
  1. `estado()` suma `origen` = `{tipo, setter_email, setter, taller}`. Sale de la venta activa más nueva del cliente con `origen_service.origen_de_venta` (renovación y upsell heredan el de la primera venta nueva) y el setter es el de esa agenda (`appointments.setter_id`).
  2. Sin venta o sin origen fijado, `tipo` null y la Academia muestra «Sin origen». No se adivina.
  3. Viaja por el mismo camino de siempre (`POST /payment-status` y el masivo `GET /api/external/academy/payment-status`): sin endpoint ni migración.
- **Qué se pierde:** con dos ventas activas de origen distinto (dos programas), cuenta solo la más nueva. El setter es el de la agenda; el texto libre `sales.setter` no se usa.
- **Consecuencias:** como el aviso cambia, el primer reenvío de cada cliente se guarda en la Academia como estado nuevo. Para que lleguen todos de una vez, después del deploy se corre el masivo desde la Academia (botón «Resincronizar pagos con Work» de Avance).

## ADR-W177: Programas y segmentos (AL/RR/SI y CAC/ROAS por segmento; decisión 839 por reparto de agendas)

- **Fecha:** 2026-11-18 · **Subsistema:** Marketing y Dirección comercial (`app/services/programas_analitica.py`, `segmentos_costos.py`, `meta_programas_service.py`, `app/api/programas_segmentos.py`, tabla `meta_campana_programas`; pantalla `frontend/src/pages/programas/`, columna «Programa» de Marketing › Meta Ads) · **Estado:** implementado. Leadership 1395 y 1403; resuelve la decisión 839.
- **Contexto:** la dirección no podía comparar los tres programas (ventas, ticket, cuánto deja cada cliente, cuánto se cobra de lo acordado, cuánto cuesta conseguir un comprador) ni saber qué segmento de lead de Setting rinde la plata de Meta. Meta no sabe qué programa vende una campaña ni el segmento del lead, y Segmentos tenía el gasto bloqueado (`SIN_SEGMENTO_POSIBLE`) hasta decidir cómo repartirlo (839).
- **Decisión:**
  1. **Una vista nueva, sin tocar las demás:** pestaña «Programas y segmentos» de Dirección comercial › Analizar (con el período del header) y vista de Marketing › Todos. Admin, dirección comercial y de marketing. Toda cifra abre su lista y todo %, costo o ROAS dice su cuenta.
  2. **Por programa** reutiliza lo que ya existe: ventas, New Cash y ticket de Analizar (filas de Revisar › Ventas por el programa del tipo de pago); LTV = cobrado neto por cliente hasta el fin del período (`sales` + `financial_sales` por `sale_id`; `payments` no se usa, le falta feb–jul 2026); % cobrado = cobrado ÷ acordado de las ventas del período con `deuda_service` (fuera, y lo dice, las sin total acordado —renovaciones, upsells— y las canceladas).
  3. **CAC y ROAS por programa con una etiqueta manual por campaña de Meta** (`meta_campana_programas`, una fila por `campana_id`: vale para los anuncios que Meta sume después, por eso no va en `meta_anuncios`). AL, RR, SI o «Varios programas» (revisada, su gasto no va a ninguno). Sin detección automática: SPI-TRIPODE-* parece Specialist pero lo decide una persona. Sin campañas etiquetadas: «—» y «falta etiquetar campañas».
  4. **Decisión 839 → opción a, reparto por agendas:** el gasto de Setting se reparte entre A/B/C/D/sin segmento según sus agendas del período (base alta). La pantalla dice que es una estimación. CAC = gasto estimado ÷ compradores; ROAS = New Cash ÷ gasto estimado. Workshop no entra (sus leads no se segmentan). El reparto vive solo en esta vista: Marketing › Segmentos y el filtro de segmento siguen sin gasto.
  5. **Sin % de cierre por programa:** la agenda no sabe qué programa se va a vender; lo dice el pie de la vista.
- **Qué se pierde:** el costo por agenda es, por construcción, el mismo en todos los segmentos; tampoco se muestra costo por lead por segmento (con el reparto por agendas, «sin segmento» —casi todos los leads, pocas agendas— daría centavos). El CAC por programa depende de que alguien etiquete cada campaña nueva. Ventas y New Cash van por el programa del tipo de pago; LTV y % cobrado, por `sales.program_code`: si los dos no coinciden en una venta, cae en programas distintos.
- **Consecuencias:** migración `d5f8b1c3e7a9` (tabla nueva, idempotente; la aplica el `releaseCommand` del deploy). Los hechos de Segmentos traen ahora `cliente` en cada cobro (para contar compradores). `deuda_service.cobrado_por_venta` sale de `deudas` para que lo usen las dos. Entrada nueva en el diccionario de datos (`meta_campana_programas`).

## ADR-W179: los pagos que rebotan en la Academia se reintentan, llevan el tipo de venta, y el gasto de Meta se sincroniza desde Work

- **Fecha:** 2026-11-18 · **Subsistema:** Integración con la Academia (`academy_payment_sync.py`) y Marketing (`meta_ads_service`), en `reminder_scheduler.py`.
- **Contexto:** (1) De los 53 pagos desde el 13/10, 14 no llegaron a la Academia: el alumno todavía no tenía cuenta (404) y el aviso no se reintentaba. (2) Deudores › Métricas no podía medir las metas de upsell y reactivación porque el pago no decía de qué venta era. (3) El gasto de Meta dejó de entrar el 10/11: dependía de un cron externo a `/cron/meta` que dejó de llamar.
- **Decisión:**
  1. Cada pago lleva `tipo_venta` (`sales.kind`: new, renewal, upsell).
  2. El scheduler reenvía cada 3 h los pagos de los últimos 10 días (`reenviar_recientes`), de a uno con 1,5 s de pausa por el tope de pedidos de la Academia. La Academia ignora los repetidos por `sale_id`.
  3. El scheduler sincroniza el gasto de Meta (la última semana) cada 6 h, sin depender del cron externo, que puede seguir llamando sin problema. El hueco del 10 al 18/11 se cargó a mano el 18/11.
  4. Los 14 pagos perdidos se cargaron en la Academia solo como registro (Academia ADR-230).
- **Qué se pierde:** cada 3 h, unos 50 pedidos a la Academia que casi siempre vuelven como repetidos. Un pago que rebota más de 10 días seguidos deja de reintentarse.
- **Consecuencias:** sin migración. `docs/integracion_learnation_api.md` §7 suma `tipo_venta`.

## ADR-W180: las victorias del alumno, aparte y con su prueba, en Fulfillment

- **Fecha:** 2026-11-18 · **Subsistema:** Ficha › Fulfillment (`ficha_seguimiento_service.py`, `BloqueSeguimiento.jsx`). Leadership 1401; Academia ADR-233.
- **Contexto:** Estrategia 16/11: las victorias de cada alumno tienen que estar a mano del closer cuando cobra o renueva. La Academia ahora pide una victoria con prueba en cada cierre del día del staff, de un alumno con el que trabajó. En Fulfillment las victorias ya llegaban por el expediente (`agent/ask`), pero mezcladas en «Últimos registros», cortados en 8, y sin la prueba.
- **Decisión:** el seguimiento del equipo trae `victorias` aparte: todas las del expediente, lo más nuevo primero, con qué logró, por qué cuenta, quién la registró, la fecha y los enlaces a la prueba (link y captura firmada de la Academia). Se muestran primero en el bloque «Seguimiento del equipo» («Victorias · N»). «Últimos registros» queda con acciones y observaciones.
- **Qué se pierde:** la captura es un enlace firmado de 30 minutos: con la ficha abierta más tiempo hay que recargar Fulfillment para abrirla. Las victorias llegan dentro de las últimas 100 observaciones del alumno (tope del expediente).
- **Consecuencias:** sin migración ni cambios de API: el expediente ya traía `victorias` con `link` y `captura`.

## ADR-W181: «Pedido a los devs», del dock al Inbox de Leadership

- **Fecha:** 2026-11-19 · **Subsistema:** Herramientas en ventana (`ventanas/herramientas.js`, `PedidoDevsVentana.jsx`) sobre Leadership rápido (`app/api/leadership_rapido.py`). Leadership 1430.
- **Contexto:** Reunión con Jean Carlo (19/11): necesita registrar cambios de la plataforma y consultas sobre funciones desde la misma interfaz. Leadership rápido ya permitía pasarle algo a otro, pero pide arquetipo, duración y responsable: demasiado para un pedido suelto.
- **Decisión:** herramienta «Pedido a los devs» para todos los roles: qué pedís (una línea) y un detalle opcional. Va como quick al Inbox de Leadership del dev (`/crear` con `para`), sin definir: el dev lo define. Los devs son los de `LEADERSHIP_DEVS` de Leadership, que ahora salen en `/opciones` (`devs`); con más de uno, se elige a quién. Se le fijó en el dock a Jean Carlo.
- **Qué se pierde:** no hay seguimiento desde la herramienta: lo pedido se ve en «Lo que pedí» de la ventana Leadership. Sin cuenta en Leadership no se puede mandar (la API pide la persona).
- **Consecuencias:** sin migración. Leadership suma `devs` a `GET /api/v1/rapido/opciones`.

## ADR-W182: franjas fijas en las agendas, de a sesión + margen

- **Fecha:** 2026-11-20 · **Subsistema:** Agendas 2.0, disponibilidad (`agendas_v2/nucleo/disponibilidad.py` y su port `frontend/src/pages/agendas_v2/core/disponibilidad.js`). Leadership 1432.
- **Contexto:** Revisión del inbox con setters (17/11): Marlon marcó que los leads agendan en horarios desalineados (14:15, 14:30) que bloquean el turno siguiente. Los inicios se encadenaban, pero cuando uno estaba ocupado se buscaba el siguiente de a 5 minutos y la cadena se corría desde ahí.
- **Decisión:** los inicios de cada closer son una grilla fija por franja de su horario: arranca al comienzo de la franja y avanza de a sesión + margen (los de ese closer en ese evento). Una franja ocupada o dentro de la antelación mínima se saltea; la siguiente sigue en la grilla. Es la cantidad máxima de sesiones que le entra al día, y siempre en los mismos horarios.
- **Qué se pierde:** un evento de Google o una agenda vieja fuera de la grilla tapa la franja entera aunque deje un hueco donde antes entraba una sesión corrida. Eventos con distinta duración + margen tienen grillas distintas para el mismo closer.
- **Consecuencias:** sin migración. La tabla de turnos (`TablaTurnos`) cuenta con la misma regla. La regla de las Momentum (los 30 minutos que siguen a una agenda, solo para otra Momentum) queda aparte.

## ADR-W183: el día con Momentum, la siguiente va pegada

- **Fecha:** 2026-11-20 · **Subsistema:** Agendas de la Academia en modo ventas (`app/api/external/agenda.py` `/agenda/horarios`, `agendas_v2/momentum.pegadas`). Sigue a ADR-W182.
- **Contexto:** Revisión del inbox con setters (17/11): Marlon, con una sugerencia de Jean Carlo, pidió un espacio fijo para las Momentum. Hoy cada Momentum que agenda Dari puede caer en cualquier hueco del closer, y las sueltas cortan sus sesiones de closing o se cruzan con otros eventos.
- **Decisión:** el día que el closer ya tiene una Momentum vigente, a las demás de ese día solo se les ofrece el horario pegado: cuando termina la anterior con su margen (con una a las 14:00 de 30 min y 15 de margen, solo las 14:45), si entra en su horario, respeta la antelación y está libre. Varias Momentum ese día dan un horario pegado cada una. Los días sin Momentum ofrecen las franjas fijas de siempre.
- **Qué se pierde:** si el horario pegado está ocupado o fuera de su horario, ese día no se ofrece ninguna otra Momentum, aunque el closer tenga huecos. Las Momentum que se agendan por una fecha acordada (fuera de `/horarios`) no siguen la regla.
- **Consecuencias:** sin migración. Solo cambia lo que devuelve `/agenda/horarios` en modo ventas.

## ADR-W184: el Inbox en el espacio del setter, con las fases del setting

- **Fecha:** 2026-11-20 · **Subsistema:** Inbox › Conversaciones (`pages/inbox/conversaciones/`, `app/automatizaciones/fases.py`, `api_fases.py`) y espacio del setter (`SetterEspacioPage`). Leadership 1435, 1434 y 1426. Mockup aprobado en `.mockups/inbox/` (local).
- **Contexto:** Social Selling (17/11): Mario pidió unificar el Inbox en el lugar de trabajo del setter, menos bloques para ver más chat y los filtros a la izquierda, junto a la asignación. Los setters necesitaban etiquetar varias conversaciones juntas. Mario pasó la estructura real de setting (apertura, conexión, dolor, consecuencia, compromiso, propuesta, link, confirmación, y la rama de no leads) y que las etapas sirvan para llenar solo el reporte del setter.
- **Decisión:**
  1. **Conversaciones es una sección del dock del setter** (la misma bandeja de /inbox, cargada aparte con sus estilos). /inbox sigue para flujos y campañas.
  2. **Fases del setting** dentro de las tres etapas: 1 Apertura (automática); 2 Conexión, 3 Dolor, 4 Consecuencia, 5 Compromiso, 6 Propuesta (manual); 7 Link, 8 Confirmación (agendamiento); y dos salidas, No lead e In-abrible. La marca el setter (desplegable en la tarjeta del lead y «Adelantar»); sin marcar, sale de lo que pasó y nunca queda detrás (si agendó, está en Confirmación). Cada cambio queda en `ig_fases` con quién y cuándo, para el reporte. La sub-etapa vieja se sigue llenando a partir de la fase. Al pasar a una fase con varios mensajes, el setter elige cuál pegar en la caja (el guión vive en `fasesSetting.js`); nada sale solo.
  3. **Tarjeta del lead** arriba de la columna derecha con lo que iba en la cabecera del chat: quién es, si califica, Instagram, a quién está asignada (tocarlo delega), el canal (Anuncios, Inbound, Bienvenida: lo usa el reporte), etiquetas, la etapa y el bot. Arriba del chat queda una línea: quién es, la fase, cuánto espera y cuánto queda para responderle (los 7 días de Instagram). Learnito sale de la ficha (se abre desde la caja); la ficha pliega Variables y Recorrido.
  4. **Lista:** buscador, asignación, filtro (dos columnas: cola; fase, etiquetas en subdesplegable, asignado, calificación, fechas, último mensaje con «El lead»), **Ordenar** (espera, cierre de la ventana, etapa, último mensaje, sin leer, tarea) y **Elegir** para etiquetar varias (`/etiquetas/masivo`). Los filtros se guardan con su orden y quedan como chips arriba de la lista.
  5. **Notas para la venta:** seleccionar parte de un mensaje del lead la anota (tipo y comentario) como `notes.kind = cita`. La ficha del lead › Comunicación las muestra como nota del setter, buscando la conversación por el Instagram del cliente.
  6. El Embudo pasa a una columna por fase.
- **Qué se pierde:** la sub-etapa deja de elegirse a mano (sale de la fase). Las citas de un lead sin cliente con Instagram no llegan a la ficha hasta que lo tenga. El guión es fijo en el código: cambiarlo es un deploy. El reporte todavía no se llena solo (entrega 2).
- **Consecuencias:** migración `e6a1c3f5b7d9` (`ig_contactos.fase` y `canal`, tabla `ig_fases`, `notes.payload`; idempotente). Endpoints nuevos: `PUT /conversaciones/<id>/fase` y `/canal`, `POST /conversaciones/<id>/citas`, `POST /etiquetas/masivo`. La lista trae `fase` y `canal`; el detalle, `canal`, `fases` y `citas`.

## ADR-W185: el reporte del setter, precargado con lo que contó el Inbox

- **Fecha:** 2026-11-20 · **Subsistema:** reporte diario del setter (`pages/setter/reporte/`, `app/api/public/setter.py` › prefill) e Inbox (`app/automatizaciones/reporte_inbox.py`). Entrega 2 de ADR-W184. Mockup aprobado en `docs/mockups/reporte-setter-auto/`.
- **Contexto:** Mario pidió que las fases del Inbox llenen solas el reporte y que al setter le quede revisar y escribir lo cualitativo. Desde el 17/10 (Kerwin) los entrantes los contaba el setter, porque ManyChat solo veía a quien escribía por primera vez; con el Inbox propio el sistema ve cada conversación. Comparado contra lo cargado a mano el 18 y 19/11: nuevos mensajes y cualificados en el mismo orden (Elias 32 contra 35, 24 contra 25), auditadas una por una; las aperturas respondidas no (12 contra 21), porque el setter cuenta otra cosa.
- **Decisión:**
  1. La precarga trae `inbox`: por canal, nuevos mensajes (primer mensaje del lead ese día, conversación asignada al setter), entrantes cualificados (contestaron algo, al bot o al equipo, sin in-abribles; incluye no leads, como el formulario), no leads (fase No lead o el bot no califica) e in-abribles (fase In-abrible). El día es el de la zona del setter.
  2. Embudo (llegó ese día por primera vez a Dolor 3–5, Oferta 6 o Link 7) y follow-ups (mensaje del equipo tras 12 h sin respuesta, por la etapa en que estaba; respondidos, los que el lead contestó) solo si el setter usa las fases: sin ningún cambio en `ig_fases`, no vienen y los carga él.
  3. **A confirmar:** aperturas (en entrantes y en dolor, y respondidas) y bienvenidas no se cuentan solas hasta acordar qué significan. Se cargan a mano con la marca «A confirmar».
  4. Cada número contado lleva «Inbox ›», que abre en un modal la lista de conversaciones que suma (usuario, fase, hora, «Abrir chat»). Si el setter lo cambia queda «Corregido · era N». Nunca se pisa lo que tocó.
  5. «Abrir chat» abre Conversaciones en esa conversación (`?step=conversaciones&c=<id>`).
- **Qué se pierde:** el setter ya no arranca en cero en entrantes (vuelve el número del sistema, ahora del Inbox propio). La fase de la lista es la marcada: sin marcar, sale vacía. Los mensajes del equipo no traen autor, así que cuenta todo lo que pasa en sus conversaciones, lo mande quien lo mande.
- **Consecuencias:** sin migración. `GET /public/setter-report/prefill` suma `inbox` (None si el usuario no es setter o si la cuenta falla, y el formulario sigue como antes).

## ADR-W186: el panel Cierre muestra el camino de la agenda a la venta y avisa los reportes faltantes

- **Fecha:** 2026-11-20 · **Subsistema:** dashboard comercial › Analizar › panel Cierre (`CierreComercial.jsx`, `PanelesLlamadas.jsx`, `comercial_analitica.bloque_closers`). Vista de la dirección comercial; los closers ven el mismo panel con sus números. Mockup aprobado en `docs/mockups/cierre-por-corte/`.
- **Contexto:** Mario (loom del 19/11) pidió el porcentaje de cierre por agenda, por llamada tomada y por presentación, por venta directa y por tipo de lead, y que los reportes de los closers estén completos («si no, no tenemos información»). El panel ya tenía por llamada y por presentación, directas contra triage y el filtro de segmento. Santi pidió que nadie pierda información: se actualiza el panel que ya existía, no se reemplaza ninguna vista.
- **Decisión:**
  1. **Aviso de agendas sin resultado** arriba del panel (sin reporte cuya hora ya pasó, o archivadas sin reporte), con cuántas tiene cada closer y un link a Revisar filtrado por esos estados. No cuentan como tomadas ni como presentadas, así que mientras falten el close rate es más bajo de lo real. Sin ninguna, no aparece.
  2. **El camino de la agenda a la venta** alrededor de la barra «Presentación»: agendas → se presentaron (show up sobre agendas) → presentación (igual que antes: cuenta y período comparado) → compraron (ventas sobre presentaciones). Muestra dónde se pierde la venta.
  3. **Close rate por agenda** como tercer anillo, primero (el orden de Mario: agenda, llamada, presentación), y como columna en directas contra triage. `cierres_canal` suma `agendas` por canal.
  4. Segmento A–D sigue por la barra de segmento, que filtra el panel entero; por closer, en Comparativas.
- **Qué se pierde:** nada de lo que se mostraba. El panel queda un poco más alto (el camino ocupa una fila más que la barra).
- **Consecuencias:** `bloque_closers` devuelve `sin_resultado` ({n, por_closer, filtros}) y `cierres_canal[*].agendas`. Sin migración.

## ADR-W187: por qué compran — el corte «Respuesta» en Segmentos y un panel nuevo en Analizar

- **Fecha:** 2026-11-20 · **Subsistema:** dashboard comercial › Analizar › Dashboard (`SegmentosPanel`, `CorteRespuesta`, `PorQueCompran`; `app/services/segmentos_respuestas.py`, `objeciones_categorias.py`, `formulario_respuestas.py`; `app/api/comercial_por_que.py`). Vista de la dirección comercial. Mockups aprobados en `docs/mockups/analizar-hoy-vs-propuesta/` y `docs/mockups/segmentos-por-respuesta/`.
- **Contexto:** Mario (loom del 19/11) pidió comparar a los que compran con los que no: características, problemas y objeciones, y si pesa el tipo de objeción o que se haya resuelto. El formulario de agenda lo llena todo el que agenda, compre o no; las ventas reales están en Work; el closer escribe la objeción al reportar «No cerró». El formulario de ingreso de la Academia solo lo llenan los que compraron (cualitativo). Lo que cruzaba respuestas con compras existía solo en un script (`ajuste_segmentos.py`).
- **Decisión:**
  1. **Segmentos suma el corte «Respuesta»**: por cada pregunta del formulario de agenda (inversión, quién decide, etapa, examen), una fila por opción con cuántos agendaron, cuántos compraron, la mezcla de segmentos y los puntos que hoy le da al segmento, con «coincide» o «revisar» (los puntos van para un lado y la compra para el otro, con al menos 40 personas). Compra = venta nueva entre 3 días antes y 60 después de la primera agenda, desde el 01/06 (el criterio del ajuste de los puntos); por eso no sigue el período del dashboard. La lista de personas de cada opción es solo de la dirección.
  2. **Panel nuevo «Por qué compran y por qué no»** debajo de Cierre: arriba, el cruce quién decide × puede invertir (hoy 17,6 % contra 6,9 %) con un link al corte; abajo, las objeciones de las llamadas que no cerraron en el período, agrupadas por palabras clave (lo paga otro, dinero, miedo, tiempo, cómo se llevó la llamada), y cada grupo abre los textos del closer.
  3. La lectura del formulario de agenda y las ventas nuevas pasan a la app (`formulario_respuestas`, `segmentos_respuestas.ventas_nuevas`); el backfill y el ajuste de los segmentos las importan de ahí.
- **Qué se pierde:** nada de lo que se veía. Las objeciones se agrupan por palabras: una frase rara puede caer mal (por eso cada grupo muestra sus textos). Lo que casi frenó a los que sí compraron todavía no está: el formulario de ingreso vive en la Academia y no hay endpoint para leerlo (siguiente paso).
- **Consecuencias:** endpoints `GET /api/comercial/segmentos/respuestas` (cache de 15 min), `/segmentos/respuestas/personas` y `/por-que-compran`. Sin migración. Los puntos que muestra el corte son los del formulario en producción (`sched_formularios`), no los del script.
## ADR-W188: el low ticket y lo que vende el triage salen del Closing y van al tablero de Triage

- **Fecha:** 2026-11-20 · **Subsistema:** dashboard comercial › Closing (`bloque_closers`, close rate real, Comparativas, ingresos por fuente, reporte diario, simulador y proyección) y tablero de Triage (`triage_service.metricas`). Nuevos `area_venta.py` y `triage_cobros.py`.
- **Contexto:** el director comercial vio en el Closing de la semana del 16/11 dos ventas, una de ellas el low ticket de 100 USD que Dari (triage) le vendió a Celia Salgado el 18/11. El Closing ya sacaba las llamadas de triage de la base (09/11) pero no sus ventas: la venta entraba arriba del close rate real y su llamada no, abajo. El equipo daba 20 % y Jean Carlo, el único que tomaba llamadas de venta, 11,1 %; el ticket bajaba de 360 a 230. El low ticket es un programa aparte, no una seña, y debe verse en el tracker de Triage y no en el de Closing.
- **Decisión:**
  1. Cada fila de venta lleva `area`: **Triage** si es del programa LT (la cargue quien la cargue) o la cargó alguien con rol triage; **Closing** todo lo demás (`area_venta.area_de`).
  2. Todas las cifras del Closing cuentan solo `Closing`: ventas, cash, close rate (por llamada y real), ticket, clientes nuevos y CAC, día por día, por programa, por país, ingresos por fuente, la fila «Equipo», el reporte diario, el simulador y la proyección (que además dejan afuera las agendas del triage, como Analizar). El Closing no menciona al triage.
  3. Revisar › Ventas sigue listando todos los cobros (Operaciones los corrige ahí) con la faceta nueva «Área». Cada número del Closing que abre Ventas la abre con «Área: Closing», así lista y número cierran.
  4. Las Comparativas de closers dejan de sumar a las personas de triage: revierte ADR-W062. Al triage se lo mide en su tablero.
  5. El tablero de Triage recibe `lt_cobrado` (bruto), `lt_neto` y `lt_ventas` en el total y por persona, por la fecha del cobro.
- **Qué se pierde:** el ranking de closers ya no compara al triage con los closers. Un cobro del área Triage que no cargó una persona de triage (un LT cargado por un closer) suma al total del Triage y a ninguna persona. Lo cobrado en el Triage es por fecha de pago y los cierres del low ticket por fecha de llamada: pueden no coincidir en un período (Celia: llamada el 10/11, pago el 18/11). El filtro de segmento no acota lo cobrado del Triage.
- **Consecuencias:** semana del 16/11 en prod: equipo 11,1 % y ticket 360 (igual que Jean Carlo); Comparativas sin Dari; Triage con 100 USD cobrados. Sin migración.

## ADR-W189: el cierre del low ticket se cuenta por cobro, como el close rate real del Closing

- **Fecha:** 2026-11-20 · **Subsistema:** tablero de Triage (`triage_cobros.py`, `triage_service.metricas`). Sigue a ADR-W188.
- **Contexto:** con el low ticket de Celia Salgado cobrado el 18/11, el Triage de esa semana decía 0 % de cierre: los cierres se contaban por el estado de las llamadas del período y la de Celia fue el 10/11 (lo pensó y pagó después). El director comercial: «esos $100 es un cierre, es una venta, es un ticket bajo».
- **Decisión:** el cierre principal del low ticket es por cobro: cada venta del área Triage cobrada en el período es un cierre y se rastrea hasta la llamada de triage en la que se presentó el low ticket (hasta 90 días antes). Si esa llamada es de antes del período suma arriba y abajo: `(del período + anteriores) ÷ (presentaciones + anteriores)`, la misma cuenta que `cierres_reales`. Las métricas suman `lt_del_periodo`, `lt_anteriores`, `lt_sin_llamada`, `lt_cierres`, `lt_base` y `lt_cierre_pct`, en el total y por persona. Los cuatro estados (cerró, no cerró, seguimiento, perdido) siguen siendo de las llamadas del período.
- **Qué se pierde:** la semana de la llamada ya no muestra el cierre si el pago llega después (9–16/11: estado «cerró» 1, cierre real 0 %). Una venta sin llamada de triage que la explique se cobra pero no entra en la tasa.
- **Consecuencias:** en prod, semana del 16/11 = 25 % (1 de 4), noviembre = 4,8 % (1 de 21). Sin migración.

## ADR-W190: el Filtro completo de Revisar también filtra Analizar, compartido entre las dos pantallas

- **Fecha:** 2026-11-20 · **Subsistema:** Analizar y Revisar de la dirección comercial (`DashboardComercial`, `filtroAnalizar/`, `comercial_analitica.resumen`). Mockup aprobado por Kerwin el 20/11.
- **Contexto:** reunión de preventa del 20/11: para analizar hacía falta mirar show up, close rate, cancelaciones, reprogramaciones y no show por fuente, segmento, país o closer sin armar filtros a mano en cada vista. El Filtro completo existía solo en Revisar › Agendas, y Analizar tenía dos barras sueltas (segmento y país).
- **Decisión:** un solo filtro de agendas para la dirección mirando closers, guardado por usuario y compartido entre Analizar y Revisar › Agendas (lo que se elige en una se ve en la otra). Segmento y País pasan a ser columnas del panel y se van las barras de esas dos vistas; el resto de las vistas toma de ahí el segmento y el país. Analizar pide las agendas del período y del comparado (`/comercial/tabla?previo=1`), las filtra con la misma función que Revisar (`filtroFacetas.aplicarFiltros`) y manda los ids por POST a `/comercial/resumen`: todo el tablero sale de esas agendas y de los cobros, deudas y fuentes de sus leads (por persona o cliente; los leads del período son los de las agendas filtradas del período y del comparado, para que entre la venta de una llamada del mes anterior); el CAC reparte el gasto por agendas, como con segmento. Arriba, una tira con agendas, % de cancelaciones, reprogramaciones y no show; debajo, «Seguimientos en curso» (por contacto 1–4 de la cadencia) y «Motivos», con «Copiar motivos para IA» (prompt sin nombre ni contacto del lead). Lo que trae un número clickeado a Revisar se suma al filtro sin volver a Analizar.
- **Qué se pierde:** los links con `seg`/`pa` en la URL ya no filtran la vista de la dirección (el filtro guardado manda). Con un filtro, los cobros de leads sin agenda en esos dos períodos (cuotas de clientes viejos) no entran en el cash: en octubre, con todas las agendas tildadas, el cash neto da $13.720 contra $17.490 sin filtro y el close rate real 18,2 % contra 19,1 %; las cifras de agendas (show up, close rate por llamada, destinos) dan iguales. Por qué compran, No cerradas, Segmentos y Por país siguen acotándose solo por segmento y país.
- **Consecuencias:** Analizar espera las filas antes de pedir el resumen cuando hay condiciones. Las filas de Agendas suman `en_seguimiento`, `seguimiento_intento`, `seguimiento_fecha` y `motivo_no_cierre`. Sin migración.
## ADR-W191: el closer da el motivo de las agendas que cancela en su Google Calendar

- **Fecha:** 2026-11-21 · **Subsistema:** cancelaciones detectadas en Google (`agendas_v2/movidas.py`, `cancelaciones_google.py`), mazo del closer, Revisar. Boceto aprobado por Kerwin el 21/11.
- **Contexto:** cuando el closer cancela o borra el evento en su Google Calendar, Work cancela la agenda con la nota «el closer canceló el evento en su Google Calendar (lo detectó Work)», que no dice por qué. De las 9 desde octubre, 5 no tenían ningún registro, 2 eran leads que se pasaron a otro closer y 1 un lead que pagó por otro lado.
- **Decisión:** Work le pide el motivo al closer: un mensaje en #📋-reportes que lo etiqueta en el momento en que detecta la cancelación, la línea «N canceladas en Google sin motivo» en el aviso diario de reportes pendientes, y la tarjeta «Canceladas en tu Google Calendar» arriba de su mazo (una línea por agenda; no bloquea el reporte del día). Elige una opción y suma un detalle: «Lo pidió el lead» y «Ya compró o pagó por otro lado» dejan la agenda cancelada con ese motivo; «La pasé a otro closer», «La reagendé por fuera» y «Error mío» la vuelven a pendiente. Entran las de noviembre en adelante; una agenda reasignada después de cancelarse no se pide. En Revisar la columna Motivo dice «Falta el motivo · canceló en Google», y «Copiar motivos para IA» no copia la nota automática.
- **Qué se pierde:** las de octubre quedan con la nota automática. Una agenda reabierta no recupera su evento en Google: el closer la tiene que reagendar.
- **Consecuencias:** `GET/POST /api/closer/canceladas-google`; las filas de Agendas marcan `motivo.falta`. Sin migración.
## ADR-W192: el Inbox de Talent elige la búsqueda (Asistentes o Closers) y los closers se revisan con la ficha de Asistente

- **Fecha:** 2026-11-21 · **Subsistema:** Learnation Talent (`HiringDashboardPage`, `components/closers/`, `lib/closers.js`, `GET /api/job-applications/<id>`), dock 2.0 (`dock2.css`).
- **Contexto:** Mario reabrió la búsqueda de Closer de ventas (institute.thelearnation.com/vacante) y no sabía dónde caían sus postulaciones. Caen en `job_applications` y se veían solo en la sección Closers del dock, con la pantalla vieja de Postulaciones (Tailwind), distinta del Inbox de Asistentes. Pidió poder ver en el mismo Inbox a los closers nuevos, separados de las asistentes, con la ficha de las asistentes.
- **Decisión:** al lado del título del Inbox, un desplegable (el `Select` estándar) con 1 · Asistentes y 2 · Closers y lo que espera en cada uno; la elección se recuerda por navegador. Con Closers, el Inbox muestra el próximo a revisar (mejor score sin votos), el porcentaje de preselección y reserva sobre lo decidido y una tabla con el estilo de Talent (conocimiento, cierre, inglés, video y llamada, WhatsApp, score), con las pestañas «Por revisar» (completas sin votos) e «Incompletas». La ficha reusa las tarjetas y el panel de la de Asistente: Cualitativo, Experiencia, Motivación y Archivos, el desglose del score por criterio de Clarity (el detalle suma `criterios`: valor y peso de cada uno) y las decisiones de siempre como votos (Preseleccionar, Reserva, Descartar; con la preselección, «Pasar a prueba»). La búsqueda de la cabecera busca closers cuando el Inbox está en Closers. En el dock, la envoltura del avatar pasa a fila: Talent pone ahí su gema y el avatar, y se apilaban.
- **Qué se pierde:** nada de la sección Closers (Analizados, Revisores, Estadísticas, Clarity), que sigue igual; el Inbox de Closers no tiene el menú Vista (filtros, columnas, agrupar) del de Asistentes ni borra postulaciones.
- **Consecuencias:** un pedido más al entrar a Talent (`/job-applications?filtro=todas` e `incompletas`) para las cuentas del desplegable y del dock. Sin migración.

## ADR-W193: las postulaciones de Closer se archivan por búsqueda y el rol `hiring_closers` ve Talent solo con Closers

- **Fecha:** 2026-11-21 · **Subsistema:** Learnation Talent (`job_applications`, `app/api/job_applications.py`, `HiringDashboardPage`, `components/closers/InboxCloser.jsx`, `lib/closers.js`), roles (`app/models/user.py`, `app/decorators.py`).
- **Contexto:** Mario arranca una búsqueda nueva de closers y quiere el Inbox de Closers en cero para ver solo a quienes postulan ahora. Las 682 postulaciones anteriores (septiembre a noviembre) quedaron pasadas a una base aparte (artifact «Base de Closers»). Además pidió que Marlon (dirección comercial) revise closers sin ver a las candidatas a Asistente.
- **Decisión:** `job_applications.archivada_at` (migración `f7b9d1e3a5c7`). Una postulación archivada no entra en ninguna lista, cuenta, estadística ni revisor (`JobApplication.activas()`), pero queda en la base con sus votos. Al archivar se vacía `dedupe_key`, así quien vuelva a postular crea una fila nueva. Las archivadas se ven con `filtro=archivadas`, desde «Antiguos», un botón discreto al lado de las pestañas del Inbox de Closers, con su estado de entonces. Se archivan por tanda desde el servidor. Rol nuevo `hiring_closers` («Hiring · Closers»), que se suma como rol adicional: abre `/api/job-applications` (`hiring_closers_required`) y vota como revisor, pero no `/api/assistant-applications` ni `/api/hiring/*`. En Talent ve solo Inbox (fijo en Closers) y Closers, sin el desplegable de búsqueda, Forms, Stats, Analyze, Winners ni los ajustes. No saca a nadie de «closer de ventas» (`ROLES_CLOSER_DE_VENTAS`).
- **Qué se pierde:** nada; archivar no borra. Desarchivar es poner `archivada_at` en NULL (la `dedupe_key` vieja no vuelve).
- **Consecuencias:** un `count` más por pedido del Inbox de Closers. Migración idempotente.
- **Ampliación (27/11/2026):** Mario pide que Marlon revise y decida igual que él. `hiring_closers` ve Inbox (con el desplegable Asistentes / Closers), Analyze, Winners y Stats; abre la lectura y el veredicto de `/api/assistant-applications` (lista, ficha, `estado`, `stats`, pesos en lectura) y `GET /api/hiring/config`. Sigue sin Forms, sin la sección Closers, sin ajustes de Talent y sin eliminar postulaciones (esos endpoints quedan en `hiring_required`).

## ADR-W194: Darian confirma las agendas de todos los closers

- **Fecha:** 2026-11-21 · **Subsistema:** mazo, pestaña Confirmaciones (`/api/closer/deck`, `/deck/counts`, `confirma_por_todos.py`). Boceto aprobado por Kerwin el 21/11.
- **Contexto:** reunión de preventa del 20/11: el show up depende de la confirmación, así que Darian pasa a confirmar todas las llamadas y los closers se enfocan en tomarlas. Desde el 27/10 cada cuenta veía en Confirmaciones solo sus agendas (`closer_id`), aunque cualquier closer o triage ya podía confirmar cualquier agenda.
- **Decisión:** Darian (Dari González, persona fija, sin opción en Equipo) ve en Confirmaciones sus agendas y las de todos los closers que todavía no están confirmadas, de cualquier segmento; la tarjeta dice «A de Jean Carlo». Al confirmar una de otro closer sale de su tablero y sigue en el del closer, que la ve pasar de columna y puede confirmarla él como respaldo. Las sesiones de otras personas de triage no entran. El contador de la pestaña cuenta lo mismo.
- **Qué se pierde:** para cambiar de persona hay que tocar `NOMBRES` en el código. Dos personas pueden confirmar la misma agenda a la vez (Darian y su closer); gana la última.
- **Consecuencias:** sin migración ni cambio de permisos (`confirmar` ya incluía a triage). Revierte para Darian el «cada cuenta confirma solo sus agendas» del 27/10/2026.

## ADR-W195: el aviso de alumno nuevo en #onboardings lleva lo educativo, no la plata

- **Fecha:** 2026-11-22 · **Subsistema:** avisos a Discord (`app/services/discord_avisos/onboarding.py`, `venta.py`; ícono `telefono` en `templates/reports/_tarjeta.html`). Lo lee fulfillment (Dari) para contactar al alumno nuevo.
- **Contexto:** desde ADR-W121, #wins y #onboardings recibían la misma tarjeta de la venta: monto, método, saldo y plan de cuotas. En Edu: Sesiones 1 a 1 (17/11) Mario pidió que el onboarding no tenga el pago («son cosas de venta»), sino el examen, cuándo ingresó y las notas del closer; Andrés sumó los problemas principales. Dari no encontró el teléfono de una alumna porque está solo en el texto de arriba, no en la imagen.
- **Decisión:** #onboardings recibe su propia tarjeta, «Alumno nuevo»: programa, fecha de ingreso (la del pago) y aviso de seña sin completar; el teléfono (en rojo si falta), el closer y el origen; el examen, la etapa de formación y el problema que quiere resolver (del formulario de la agenda, si el pago no trae el examen), los dolores de la ficha y las notas del closer y del setter de la agenda donde se cerró la venta (`Sale.appointment_id`; si no hay, la última agenda del cliente con notas). Si la nota del closer no entra en la tarjeta, va completa en el texto. #wins no cambia.
- **Qué se pierde:** fulfillment ya no ve en el onboarding el monto ni el plan de cuotas (siguen en #wins).
- **Consecuencias:** sin migración. Las tarjetas sin examen o sin notas lo dicen («Sin cargar», «Sin notas»), para que se note si el closer no las cargó.

## ADR-W196: las notas de Meet sin agenda tienen su lista en Operaciones › Reuniones

- **Fecha:** 2026-11-22 · **Subsistema:** notas de Meet (`app/services/notas_meet/sin_agenda.py`, rutas `/api/notas-meet/sin-agenda` y `/api/notas-meet/notas/<id>` en `app/api/notas_meet.py`; `frontend/src/pages/operations/reuniones/`). Mockup: `docs/mockups/notas-sin-agenda/`.
- **Contexto:** las notas de Gemini solo se veían en la ficha de un lead (las que cuelgan de una agenda o de la persona). Las reuniones grupales y las sesiones con alumnos, más de la mitad de las 3.000 notas, no tenían dónde verse en Work. La Academia ya vincula las reuniones del equipo con sus notas (Academia ADR-208).
- **Decisión:** sección nueva «Reuniones» en el espacio del operador, con el armado de Conflictos: pestañas Grupales (`team`), Con alumnos (`student`) y Otras (el resto: 1:1, entrevistas, «[Plan]» sin agenda), búsqueda por título o invitado, filtro por serie y, al elegir una, el detalle al costado (resumen, nota completa, invitados, Doc, grabación y la ficha si es de una persona). Desde el detalle se cambia la categoría de la nota sola o de toda su serie (la misma regla de Integraciones › Categorías), así lo mal clasificado pasa a su pestaña. Solo notas sin `appointment_id`. Se ordena por `coalesce(meeting_at, drive_modified_at)`: las notas cuyo título no trae la hora quedan en su lugar con «Fecha del Doc».
- **Qué se pierde:** nada; las notas con agenda siguen solo en la ficha.
- **Consecuencias:** sin migración. Admin y operador (mismo permiso que Integraciones).

## ADR-W197: la Guía del setting, editable desde el Inbox, con opción A y B por paso

- **Fecha:** 2026-11-22 · **Subsistema:** Inbox de setters (`app/automatizaciones/guia.py`, `api_guia.py`, `guia_inicial.json`; `frontend/src/pages/inbox/guia/`; el guion y el «/» de `conversaciones/Composer.jsx` y `MenuRayo.jsx`). Mockup aprobado en `docs/mockups/guia-setting/`. Leadership 1436.
- **Contexto:** en Social Selling (17/11) Mario pidió, al lado de Flujos y Chats, un lugar donde el equipo configure los mensajes del «/» y las etapas, para no depender del documento de setting ni de un deploy. Desde ADR-W184 el guion de cada fase vivía fijo en `fasesSetting.js` y le faltaba parte del documento: quién es lead, los casos «Atención» de Conexión, los mensajes opcionales o que no se usan, la prueba de Dolor del 29/10, los ejemplos de Propuesta, los recursos de No lead según la respuesta y la oferta de mayo. Santi pidió que sea sencillo y que aproveche que casi siempre se trata de opción A y B.
- **Decisión:**
  1. Sección nueva «Guía» en el Inbox (entre Flujos y Campañas) y en el espacio del setter. Cada etapa es una lista de pasos; cada paso tiene atajo «/», «Cuándo se usa» (Siempre, Solo si… con la condición, Opcional, No se usa), una nota, si al mandarlo pasa a la etapa siguiente y una o más opciones: A y B, o una por respuesta del lead (No lead).
  2. Se edita un borrador y se publica entero como versión nueva (`guia_setting_versiones`); en el chat sigue lo publicado hasta publicar. Sin publicaciones rige `guia_inicial.json`, el documento completo. Si otro publicó mientras tanto, 409. El historial deja volver a una versión (dirección comercial).
  3. El setter publica pasos y textos sin aprobación, como «Editar mensajes» en Flujos. «Quién es lead» y las etapas mismas (cuáles hay, su orden y su cuenta del reporte, que siguen en `fases.py`) se proponen (`guia_setting_propuestas`) y los responde la dirección comercial.
  4. El chat usa la Guía: al pasar de etapa se elige paso y opción (con uno solo se pega directo), y el «/» muestra los pasos de la etapa del lead o, escribiendo un atajo, los de todas. Lo pegado completa `{nombre}` y `{link de agenda}` (el primer link del setter); no sale con `[corchetes]` sin completar; una línea en blanco lo manda en varios mensajes; si el paso pasa a la siguiente, el lead cambia de etapa al salir.
  5. Para saber qué opción responde más, el primer mensaje lleva `ig_mensajes.guia` (`etapa:paso:opción`). Respondió si el lead escribió antes del próximo mensaje de la Guía en esa conversación. Cada opción muestra el % de los últimos 14 días y la que más responde se marca.
- **Qué se pierde:** el guion deja de estar en el código: un cambio en la Guía llega a todos al publicar, sin revisión previa (queda en el historial). Las etapas no se crean ni se renombran desde la pantalla: es una propuesta y después código. Lo que se mandaba antes de hoy no tiene marca, así que las cifras arrancan en cero.
- **Consecuencias:** migración `a8c2e4f6b1d3` (`ig_mensajes.guia`, `guia_setting_versiones`, `guia_setting_propuestas`; idempotente). Endpoints `GET/PUT /api/inbox/guia`, `/guia/historial`, `/guia/versiones/<id>/restaurar`, `/guia/propuestas` (GET, POST, PUT). `POST /conversaciones/<id>/escribir` acepta `guia`. `fasesSetting.js` queda solo con las fases.

## ADR-W198: el mínimo diario de una estrategia admite varios closers

- **Fecha:** 2026-11-23 · **Subsistema:** Agendas 2.0, asignación (`app/agendas_v2/nucleo/asignacion.py` `con_minimo` y su espejo `frontend/src/pages/agendas_v2/core/asignacion.js`; `normalizar` en los dos; pantalla Team › Estrategias, `secciones/team/Grupos.jsx`).
- **Contexto:** con la salida de Jean Carlo (21/11), Mario pidió que los leads C también los tomen él y Marlon, con el tope que tenía Jean (5 agendas por día). El mínimo diario (14/11) admitía un solo closer, así que los C quedaron solo con Dari.
- **Decisión:** `minimo` pasa de `{p, n}` a `{ps: [persona], n}`: cada closer de la lista suma sus horarios los días en que tiene menos de n agendas. A igual hora gana el closer del mínimo sobre la estrategia, y entre dos del mínimo el primero de la lista. El `{p, n}` viejo se lee como `ps = [p]`. En Estrategias, los closers del mínimo son etiquetas con su botón para quitar y un selector «Sumar otro».
- **Qué se pierde:** nada; con un solo closer funciona igual que antes.
- **Consecuencias:** sin migración (los grupos se renormalizan al leerlos). Segmento C queda con Marlon y Mario, 5 por día cada uno.

## ADR-W199: el lead que ya agendó puede avisar que ningún horario le sirve

- **Fecha:** 2026-11-23 · **Subsistema:** Agendas 2.0, página pública (`app/agendas_v2/sin_horario.py`, `POST /api/agendas-v2/publico/reservas/sin-horario`; `frontend/src/pages/agendas_v2/reserva/NingunHorario.jsx` en `PasoListo`) y tarjeta del closer y del triage (`CloserWorkflowPage.jsx`).
- **Contexto:** Marlon (19/11, Leadership 1465) pidió que el lead pueda decir «ningún horario me sirve». La asistencia de los A y B cayó al 41 % (Sales Team 21/11). Si el lead no agenda porque ningún horario le sirve, la llamada se pierde. Si agenda uno que no le sirve, lo más probable es que no se presente.
- **Decisión:** la opción aparece solo después de agendar, en la confirmación. El lead escribe qué días y horarios le quedan bien. La agenda no se cancela: se marca en `agenda_payload.sin_horario = {texto, en}` y la tarjeta del deck (closer y triage) lleva la etiqueta «Reagendar: ningún horario le sirve», con lo que escribió el lead. La página conoce la agenda por un token firmado (un mes) que devuelve `POST /reservas`; con el id solo no se puede escribir.
- **Qué se pierde:** nada. Quien no agenda sigue sin dejar rastro de por qué.
- **Consecuencias:** sin migración (`agenda_payload` ya es JSON). No avisa por Discord ni por WhatsApp: se ve al abrir el deck.

## ADR-W200: el triage confirma todas las agendas de los closers

- **Fecha:** 2026-11-23 · **Subsistema:** mazo, pestaña Confirmaciones (`/api/closer/deck`, `/deck/counts`, `app/services/confirma_por_todos.py`). Extiende ADR-W194.
- **Contexto:** desde ADR-W194 solo Darian (persona fija por nombre) veía en Confirmaciones las agendas de los closers, y solo las que faltaban confirmar: al confirmar una salía de su tablero. Revisando el 23/11, Santi no veía en el tablero de Dari las de Marlon que ella ya había confirmado. Se decide que la confirmación de las llamadas de closing es tarea del rol triage, completa.
- **Decisión:** toda cuenta con el rol triage ve en Confirmaciones todas las agendas con closer, confirmadas o no, de cualquier segmento y de cualquier closer (incluidas las de otras personas de triage). Las de otros closers llevan «A de <closer>»; las confirmadas quedan en la columna «Confirmado». El contador de la pestaña cuenta lo mismo. Se quita la lista fija de nombres.
- **Qué se pierde:** no se puede dar el rol triage sin que esa persona vea todas las agendas de closing. El tablero de triage es más largo. Varias personas pueden confirmar la misma agenda a la vez; gana la última.
- **Consecuencias:** sin migración ni cambio de permisos (`confirmar` ya incluía a triage). Para sumar o sacar a alguien de las confirmaciones se cambia su rol en Equipo. Hoy la única cuenta triage activa es Dari González.

## ADR-W201: Confirmar con vistas personalizables (tablero, lista y semana)

- **Fecha:** 2026-11-23 · **Subsistema:** mazo, pestaña Confirmaciones (`frontend/src/pages/closer/confirmar/`, `CloserWorkflowPage.jsx`). Mockup aprobado por Santi el 23/11 (`docs/mockups/confirmaciones/index.html`). Sigue a ADR-W200.
- **Contexto:** con ADR-W200 el triage ve todas las agendas de closing, y el tablero de tres columnas por etapa se alarga y mezcla closers. La confirmación depende de cuánto falta para la llamada, y eso el tablero no lo ordena. Santi pidió poder armar su propia vista, como en Notion: elegir qué propiedades y respuestas del formulario ver y alternar entre tablero, lista y calendario semanal.
- **Decisión:** Confirmar tiene vistas guardadas, como pestañas en la misma fila que el título; a la derecha, Filtro (closer, etapa, segmento), Ordenar (hora, puntos, etapa, nombre), Agrupar (urgencia, etapa, closer, día, segmento) y Propiedades (las de la agenda y cada pregunta del formulario que respondieron los leads del tablero, con orden por arrastre). Tres tipos: Tablero (las tarjetas de siempre, que muestran solo las propiedades elegidas; por etapa se sigue arrastrando), Lista (tabla agrupada, por urgencia de fábrica, con WhatsApp y el botón a la etapa siguiente) y Semana (el `Calendar` estándar, coloreado por etapa, con «confirmadas/total» por día). De fábrica hay tres vistas para triage y closer, y la primera es el tablero por etapa con lo mismo que mostraba la tarjeta: al entrar no cambia nada. Siempre se entra a la primera. Las vistas se guardan en la cuenta, en `dock_prefs.confirmar` (como el dock, ADR-W164), con copia en el navegador; hasta 8 por persona.
- **Qué se pierde:** el panel lateral del mockup no se hizo: tocar una agenda abre la ficha, como antes. El «quién la movió y a qué hora» del mockup no se muestra: la agenda no guarda ese dato. Las vistas no se comparten entre personas. La Semana supone llamadas de 45 minutos.
- **Consecuencias:** sin migración ni cambio de backend: todo sale de `/closer/deck?step=confirmations`, que ya trae el formulario. La regla de etapa (`etapaDeConfirmacion`) pasó a `confirmar/etapas.js`.

## ADR-W202: el triage no confirma las Momentum, y una cancelada en Google no pide motivo si el lead siguió en otra agenda

- **Fecha:** 2026-11-23 · **Subsistema:** mazo, Confirmaciones (`app/services/confirma_por_todos.py`) y «Canceladas en tu Google Calendar» (`app/services/cancelaciones_google.py`). Extiende ADR-W200 y ADR-W191.
- **Contexto:** desde ADR-W200 Darian veía en Confirmaciones todas las agendas de los closers, Momentum incluidas (7 de 27 en la semana del 23/11). Pidió no verlas: son sesiones del closer con su alumno y las confirma él. Además le apareció «Gerardo Morales · 06 nov · Escribir motivo» con la llamada ya reportada (Show up, no califica). La movida del 05/11 había dejado dos filas del mismo lead (#7109 y #7133): siguió y reportó #7133, y #7109 se canceló sola al desaparecer su evento.
- **Decisión:** 1) el triage ve en Confirmaciones las agendas de los closers menos las Momentum de otros (origen que contiene «momentum»: `Momentum` y `momentum-sessions`); las suyas sí. 2) una agenda cancelada por Work al desaparecer su evento no pide motivo si el mismo lead tiene otra agenda más adelante que no está cancelada.
- **Qué se pierde:** las Momentum quedan solo en el tablero del closer: si no las confirma él, nadie las confirma. Una cancelación seguida de otra agenda del mismo lead ya no pide motivo, aunque la nueva sea por otra cosa.
- **Consecuencias:** sin migración. El contador de la pestaña sigue la misma regla. Sale de la lista de motivos también la de Cristina Mayhuasca (Momentum de Jean Carlo, que sigue con Marlon el 27/11).

## ADR-W203: Reporte único: el día se cierra solo a las 10:00

- **Fecha:** 2026-11-23 · **Subsistema:** reporte del día de closer, setter y triage (`app/reporte_dia/`, `/api/reporte`, tabla `daily_closes`, job `reporte_cierre` en `reminder_scheduler`, aviso `discord_avisos/reportes_faltantes.py`). Plan: `docs/plan_reporte_unico.md`; mockup aprobado: `docs/mockups/cierre-del-dia/seccion.html`.
- **Contexto:** cada rol tenía su propio reporte: «Cerrar el día» en el mazo del closer, el formulario v2 del setter y `/triage/report`. Cada uno con su botón de enviar, su forma de contar y su propio criterio de «faltante». El aviso de reportes faltantes medía al triage contra el reporte del closer y lo marcaba siempre como faltante. El closer no podía mandar un día más viejo que ayer.
- **Decisión:** una sola sección Reporte para los tres roles. Todo se guarda al escribir; no hay botón de enviar. Lo común (victoria, «qué harías mejor mañana», la traba de la plataforma, el flujo del setter, no laborable, estado) va a `daily_closes`, única por persona y día. Esa tabla también guarda, en `data`, lo cargado a mano (con quién y cuándo) y las correcciones de los números automáticos. Los números se siguen guardando en la tabla de cada rol (`closer_daily_reports`, `setter_daily_stats` con `setter_reporte_v2.escribir`, `triage_daily_reports` por `username`), así Discord, estadísticas y el tablero del director leen lo mismo que antes. El día se cierra solo a las 10:00 (hora local de cada persona) del día siguiente. Lo cierra un job cada 15 minutos, en el proceso líder: completo (victoria + «mañana» + sin agendas sin resultado ni datos a mano vacíos; no laborable cuenta como completo) o incompleto. Al cerrarlo guarda los números y manda a Discord con los triggers de siempre. Los días anteriores se editan siempre; editar un día cerrado recalcula su estado y sus números, sin volver a Discord. El aviso de las 10:00 pasa a avisar los días incompletos. La traba de la plataforma, cuando cambia a un texto nuevo, entra como reporte de bug. El job se registra aunque el scheduler arranque sin avisos ni Academia; en ese caso es el único job.
- **Qué se pierde:** no hay momento de «subir»: la persona no elige cuándo sale su reporte. Discord sale a las 10:00 del día siguiente y no al enviar. La prueba (captura o link) y el «por qué es una victoria» pasan a ser opcionales. Un día sin trabajo que nadie tocó (un domingo sin agendas) queda incompleto en la tira. No sale a Discord ni al aviso de faltantes. Los reportes del flujo viejo entran como días «legado»: cerrados, completos, con sus números tal cual, sin recalcular.
- **Consecuencias:** migración `b3d5f7a9c2e4` (tabla `daily_closes`, idempotente). Los endpoints viejos siguen andando. Un reporte mandado por el flujo viejo hace que el job cierre ese día como legado, sin mandarlo dos veces. La fila del rol se crea con el primer guardado del día, y lo que la leía como «ya enviado» (el GET viejo del closer) la ve antes. El conteo del prefill de triage pasó a `app/services/triage_reporte_service.py`, que usan el endpoint viejo y el reporte nuevo.

## ADR-W204: Embudos en el Inbox: flujos, Guía y seguimientos por fase en un solo lugar

- **Fecha:** 2026-11-24 · **Subsistema:** Inbox de Instagram (`app/automatizaciones/`: `embudos.py`, `cadencias.py`, `simulacion.py`, `api_embudos.py`, `guia.py`; frontend `pages/inbox/embudos/`). Sale de la reunión de Estrategia del 23/11 (proyecto #195 de Leadership: seguimientos que invitan al workshop). Mockups: `docs/mockups/seguimientos-workshop/` y `docs/mockups/embudo-unificado/`.
- **Contexto:** lo que se le manda al lead estaba en tres lugares: Flujos (el bot), Guía (el setter, por fase) y los seguimientos programados a mano en el chat (ADR-W148), que nunca se usaron. Mario pidió seguimientos que inviten al workshop según la etapa (cualificación en el 2.º, dolor y oferta en el 3.º). Los datos de producción mostraron dos cosas: los setters escriben desde Kommo, así que Work casi nunca sabe la fase (389 de 390 leads sin marcar), y entre un seguimiento y el siguiente pasan 17 a 29 horas, cuando un bot solo puede escribir dentro de las 24 horas.
- **Decisión:** una sección nueva, **Embudos**, reemplaza a Flujos y Guía (en el Inbox y en el espacio del setter). Puede haber varios embudos: Conversión es el de siempre (las fases de `fases.py`, el único que alimenta el reporte del setter) y se pueden crear otros (por ejemplo, un lead magnet) con sus propias fases. Cada fase tiene tres bloques. A: lo que manda el bot, que son los flujos de esa fase (un flujo ahora tiene `embudo_id` y `fase`, y al arrancar deja al lead en ese embudo). B: lo que manda el setter (la Guía de esa fase). C: «Si no contesta», la cadencia de seguimientos. Cada seguimiento sale a X horas del último mensaje del lead y lo manda un setter (le aparece «toca seguimiento N» en la fila y en el chat) o el motor (texto, y un botón con link si tiene). Un automático no puede pasar de 23,5 h, por la regla de Instagram. Las variables del embudo (`{workshop_fecha}`, `{workshop_link}`) completan los textos, así cambiar el workshop no obliga a tocar los mensajes. La Guía es una por embudo, se publica entera como antes y lleva los seguimientos adentro. El setter no puede cambiar los automáticos. Los seguimientos de cada embudo tienen un interruptor y arrancan apagados. Prenderlos guarda la fecha (`seguimientos_desde`) y desde ahí solo cuentan las conversaciones nuevas: un lead que escribió por primera vez después, o uno que volvió a entrar por un flujo. Las conversaciones de antes nunca reciben la cadencia (pedido de Santi, 24/11); apagar y volver a prender corre la fecha. «Simular conversación» corre el motor de verdad (flujos publicados, campañas, reparto) con el borrador de la Guía, sobre un lead de prueba, dentro de un SAVEPOINT que se deshace: no sale nada ni queda nada guardado.
- **Reglas de la cadencia:** solo cuenta como silencio si lo último de la conversación es nuestro. Cada paso sale una vez por silencio (`aut_seguimientos.cadencia` + `ciclo`). `unaVez` lo limita a una vez en la vida del lead. Solo se mira el último paso vencido, y si venció hace menos de 2 h: al prender no se les escribe a los silencios viejos. No sale a No lead ni In-abrible, ni a quien está en medio de un flujo que todavía va a mandar algo solo. Se revisa como mucho una vez por minuto.
- **Qué se pierde:** mientras los setters sigan en Kommo, la fase de Conversión es la que se deduce (con el bot → Apertura; con un setter → Conexión), así que Dolor, Consecuencia y Oferta casi no se distinguen. El mensaje de dolor va en Conexión hasta que trabajen en el Inbox (#193). El chat todavía muestra las fases y el «/» de Conversión aunque el lead esté en otro embudo. Las fases de los otros embudos no entran al reporte del setter. La simulación no prueba flujos sin publicar.
- **Consecuencias:** migración `e8f0a2c4b6d1` (idempotente; primero salió con un ID repetido y el deploy falló, ver d18cab5f): tabla `aut_embudos` con Conversión, `embudo_id` en `aut_flujos`, `ig_contactos` y `guia_setting_versiones`, `fase` en `aut_flujos`, y `cadencia`/`ciclo` en `aut_seguimientos`. Las versiones de la Guía de antes quedan como la de Conversión. La sección Guía (`GuiaSetting.jsx`) se borra. `EditorEtapa`, `HistorialGuia` y `Flujos` se reusan dentro de Embudos. `motor.despertar_vencidas` acepta un contacto (para la simulación).

## ADR-W205: el triage recibe por WhatsApp el aviso de cada agenda de los closers

- **Fecha:** 2026-11-24 · **Subsistema:** Agendas 2.0, aviso de agenda por WhatsApp (`app/agendas_v2/operacion.py`, `avisar_whatsapp` y `_copia_al_triage`). Extiende ADR-W200 y ADR-W202.
- **Contexto:** desde ADR-W200 Darian confirma las agendas de todos los closers, pero el WhatsApp de cada agenda nueva (plantilla 414407 de Whatchimp) le llegaba solo al closer. Kerwin pidió que le llegue también a ella, el mismo mensaje con el nombre del closer.
- **Decisión:** después de avisar al closer, el mismo aviso sale a cada cuenta activa con el rol triage y el WhatsApp confirmado. No se copia la agenda de la propia persona de triage (ya la recibió) ni las Momentum (origen con «momentum»), que confirma el closer. La hora «(tuya)» va en la zona de quien lo recibe: Mario está en São Paulo y Dari en Caracas. Si el aviso al closer falla, no se copia.
- **Qué se pierde:** nada para el closer. Toda cuenta triage recibe todas las agendas de closing; hoy es solo Dari González.
- **Consecuencias:** sin migración ni plantilla nueva. Sale por la API vieja de Whatchimp, como el resto: hay que revisarla con el cambio de plataforma del 30/11. Los abandonos siguen solo en Discord.

## ADR-W206: WhatsApp propio para los broadcasts, con los flujos y el Inbox de Instagram

- **Fecha:** 2026-11-24 · **Subsistema:** `app/whatsapp/` (cliente, difusiones, entrantes, `flujos.py`, `transporte.py`), webhook `/api/webhooks/whatsapp`, motor de flujos (`servicio._motor`), Inbox (`pages/inbox/conversaciones/`: `IconoCanal`, `colas.js`, `ventana.js`). Sale de la reunión de Estrategia del 23/11 (proyecto #192 de Leadership, R1, y #196, referidos del workshop).
- **Contexto:** Mario quiere mandar entre 150 y 250 mensajes por día, uno a uno, a los números de los grupos de workshops viejos, y que las respuestas les lleguen a los setters con el origen medido. El portfolio «Mario Bühler Aprendizaje Negocio» tiene WhatsApp deshabilitado para siempre (2/6/2026), Whatchimp usa el +55 41 9744-6766 para los avisos de agenda y el número de Dari está en coexistence fuera de nuestro portfolio.
- **Decisión:** una app interna de Meta, «Learnation Contacts», en el portfolio Neurocogniciones LLC (sin App Review). Manda desde el +54 9 387 547-2662 (WABA «Neurocogniciones»). Un broadcast es una `WaDifusion`: una plantilla aprobada, una lista de números y un tope diario (arranca en 30 y llega hasta 250, el límite de un negocio sin verificar). Sale de a 3 por vuelta del reloj del motor, de 9 a 21 h de Argentina, y no le manda dos difusiones en la misma semana al mismo número. Mandar no crea contactos: en el Inbox aparecen solo los que contestan, como contactos `IgContacto` con `igsid = 'wa:<número>'`, marcados con la difusión y `origen=broadcast`, y asignados al setter con menos WhatsApp nuevos en 24 h. El motor de flujos es el mismo: `TransporteMixto` manda lo de un contacto `wa:` por WhatsApp (traduce botones a mensajes interactivos, hasta 3 botones o una lista de 10). Una difusión puede tener un flujo (`flujo_id`). La plantilla es el primer mensaje de ese flujo: su nodo de inicio no se manda, y tocar un botón de la plantilla sigue por el botón del inicio que tiene el mismo título. WhatsApp no pasa por las campañas por palabra clave ni por la campaña por defecto de Instagram. Lo que el flujo no consume (texto libre) queda para el setter, en «Esperan respuesta». Cuando un setter escribe, el bot se pausa como en Instagram. El webhook guarda y despierta al reloj; los eventos se procesan con el candado del motor. En el Inbox, cada conversación lleva el ícono de su red y la ventana de WhatsApp es de 24 h (avisa en las últimas 3 h).
- **Qué se pierde:** WhatsApp no tiene la respuesta humana de 7 días: pasadas 24 h sin que el lead escriba, solo se le puede mandar una plantilla, también desde el Inbox. Un flujo de WhatsApp no puede tener más de 10 opciones por mensaje, y cada botón se corta en 20 caracteres. Si Mario cambia el texto de una plantilla aprobada, hay que crear otra (`_v2`) y esperar la aprobación. Los botones de la plantilla valen una vez por envío.
- **Consecuencias:** migraciones `d1a3c5e7f9b2` (eventos del webhook), `f3b5d7e9a1c4` (difusiones) y `a7c9e1f3b5d8` (`flujo_id`), todas idempotentes. Variables de entorno `WA_ACCESS_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_WABA_ID`, `WA_APP_SECRET`, `WA_WEBHOOK_VERIFY_TOKEN`. Las cadencias de Embudos no les escriben a los contactos `wa:`. Las difusiones se cargan por `/api/whatsapp` (solo admin); la pantalla para administrarlas queda para después.

## ADR-W207: el aviso de agenda en Discord etiqueta también al triage que la confirma

- **Fecha:** 2026-11-24 · **Subsistema:** Agendas 2.0, avisos al canal de agendas de Discord (`app/agendas_v2/avisos_discord.py`, `ETIQUETA` y `_triage_que_confirma`). Extiende ADR-W200, ADR-W202 y ADR-W205.
- **Contexto:** Darian confirma las agendas de los closers (ADR-W200), pero el aviso «Nueva agenda» de Discord etiquetaba solo al closer y al setter. El 24/11 Paula preguntaba en el canal si alguien había contactado a Valeria Cáceres y a Christian Rodas, y Marlon tuvo que etiquetar a Darian a mano. Mario pidió que el aviso la etiquete.
- **Decisión:** los avisos de agenda nueva, reprogramada y pase de triage a closing etiquetan además a cada cuenta activa con el rol triage que tenga su ID de Discord. No en las Momentum (las confirma el closer) ni en la agenda de la propia persona de triage, que ya va etiquetada como closer. Una cuenta triage sin ID de Discord no se etiqueta y no dispara @everyone.
- **Qué se pierde:** nada. El canal suma una mención por aviso.
- **Consecuencias:** sin migración. Los abandonos ya etiquetaban al triage y no cambian.

## ADR-W208: Work como conector MCP de claude.ai para la tabla de Testeo de Learnation Marketing

- **Fecha:** 2026-11-25 · **Subsistema:** Marketing (`app/api/mcp_publicacion.py`, `app/services/publicacion_metricas_service.py`, `workshop_metrics_service.resumen_periodo`) · **Estado:** implementado.
- **Contexto:** Mario mira lo publicado desde el artifact Learnation Marketing (pestañas Testeo, Escalado y Apagado) y necesita junto a los números de Meta lo que solo sabe Work: clics al grupo de WhatsApp, agendas, ventas y cobrado. Un artifact no puede llamar a work.thelearnation.com; solo habla con los conectores de claude.ai. Se descartó dejar un archivo en Drive cada hora (Mario no lo quiere: otra pieza y datos viejos).
- **Decisión:** Work expone un servidor MCP mínimo (HTTP, respuestas JSON, sin SSE) en `/api/mcp/<MCP_PUBLICACION_TOKEN>` con una sola herramienta de lectura, `metricas_publicacion(desde, hasta, zona)`: visitas y clics a WhatsApp por anuncio de Meta (`utm_content`), los números del embudo de DM por campaña (`anuncios_service.tablero`) y las agendas, ventas y cobrado neto del workshop del período. Se agrega en claude.ai como conector propio «Learnation Work»; la página lo llama al entrar y con Actualizar.
- **Qué se pierde:** las agendas y ventas del workshop no se parten por anuncio ni por campaña (el lead de la landing es anónimo hasta que agenda): con dos campañas de workshop a la vez van solo al total. El secreto va en la dirección, no en una cabecera (claude.ai no manda cabeceras a un conector sin OAuth).
- **Consecuencias:** variable nueva `MCP_PUBLICACION_TOKEN` (20+ caracteres) en Railway; sin ella la ruta responde 503 y con otro secreto, 401. Cambiar el secreto obliga a volver a cargar el conector en claude.ai.

## ADR-W209: Confirmación con jerarquía de botones y reprogramar en tres pasos con los horarios de todo el grupo

- **Fecha:** 2026-11-25 · **Subsistema:** Ficha, pestaña Confirmación (`TabConfirmacion.jsx`, `confirmacion/SubReprogramar.jsx`, `PasoPersona.jsx`, `PasoHorario.jsx`, `reprogramar.js`, `reprogramar.css`), `GET /api/ficha/<id>/reprogramar/opciones`, `a_triage.horarios_de_varios` · **Estado:** implementada
- **Contexto:** Mario (25/11) marcó que en Confirmación los cinco botones pesaban igual y no se entendía cuál era el principal, y que reprogramar era confuso: había que elegir una persona en un desplegable (mezclando closers y triage), después un día y una «Hora en tu zona» que decía «Primero el día», sin ver todas las opciones de una ni poder ofrecerle al lead el horario de cualquier closer.
- **Decisión:** el pie deja solo «Seguir después» y el CTA «Listo · 100% confirmado», más grande. Arriba, «¿Cambió algo con la llamada?» con tres tarjetas iguales que dicen qué hace cada una (Reprogramar, Canceló, Descalificado); «Eliminar lead» pasa a un link chico. Reprogramar es un asistente de tres pasos (con quién → día y hora → motivo): grupo Closers/Triage (por defecto el de quien tiene la llamada), y una persona o «Cualquiera» con sus horarios libres contados. Los días y las horas se tocan (sin desplegables), en la hora del lead, con la tuya debajo, agrupadas en mañana/tarde/noche y de a 30 min (se pueden ver los :15 y :45). «Con al menos» fija la anticipación mínima (15 min, 1 h, 2 h, 4 h o 1 día; 1 h por defecto, se recuerda en el navegador): el servidor manda desde 15 min y la pantalla filtra, así las cuentas del paso 1 también la respetan. Con «Cualquiera» la llamada queda con la persona actual si está libre; si no, con la que tiene más horarios libres, y se puede cambiar entre las libres a esa hora. El endpoint devuelve los horarios por persona de todo el grupo con una sola lectura de ocupación.
- **Qué se pierde:** el endpoint ya no acepta `persona_id` ni devuelve `horarios` sueltos (su único consumidor era esta pantalla). Las horas :15/:45 quedan a un clic.
- **Consecuencias:** sin migración. `reprogramar` (escritura) no cambia: recibe `inicio`, `persona_id` y `motivo` como antes, y vuelve a comprobar el horario al guardar.

## ADR-W210: Confirmación sin «Descalificado» ni «Seguir después», con «No show», y pestañas de la ficha a todo el ancho

- **Fecha:** 2026-11-25 · **Subsistema:** Ficha (`TabConfirmacion.jsx`, `confirmacion/SubNoShow.jsx`, `FichaTabs` en `ficha.css`), `POST /api/ficha/<id>/no-show` (`ficha_acciones_service.no_show`). Sigue a ADR-W209 · **Estado:** implementada
- **Contexto:** al ver ADR-W209 en producción, Mario pidió: las pestañas amontonadas a la izquierda dejaban medio ancho vacío; «Seguir después» no ayudaba; el CTA quedaba corrido con mucho espacio a la derecha; las descripciones de las tarjetas sobraban; ninguna llamada se descalifica desde la confirmación; y faltaba marcar al lead que no contesta nada ni aparece.
- **Decisión:** las tarjetas son Reprogramar, Canceló y No show, sin descripción. «No show» pide el motivo (ADR-W066) y, en «Sí» por defecto, la fecha para volver a escribirle; deja la cita en «No Show» por `process_agenda` (mismo permiso que cancelar: `reportar`). «Listo · 100% confirmado» va solo y a todo el ancho; ya confirmado, queda «Deshacer confirmación». Se sacan «Seguir después» y «Descalificado» (y `SubDescalificar.jsx`). En pantalla ancha las pestañas de la ficha se reparten el ancho, centradas.
- **Qué se pierde:** descalificar desde la confirmación. La ruta `/descalificar` queda en el servidor por si se vuelve a usar desde otro lado.
- **Consecuencias:** sin migración.

## ADR-W211: la ficha en modo enfoque durante una sub-vista y reprogramar con calendario (día → hora) y de quién es cada horario

- **Fecha:** 2026-11-25 · **Subsistema:** Ficha (`FichaLeadModal.jsx` `enfoque`, `SubVista` `extra`, `confirmacion/SubReprogramar.jsx`, `PasoPersona.jsx`, `PasoHorario.jsx`, `CalendarioDias.jsx`, `reprogramar.css`, `.fi-pie` en `ficha.css`), `a_triage.personas_que_atienden` (`tz`). Sigue a ADR-W209 y W210 · **Estado:** implementada
- **Contexto:** Mario (25/11) vio que al reprogramar seguían a la vista las pestañas (Resultado, Historial, Bitácora…) y la barra de guardado, que el paso de día y hora mostraba todo junto (una tira de días y una grilla de horas), y que «la tuya» no decía de quién era cada horario ni qué hora era para el closer.
- **Decisión:** con una sub-vista de Confirmación abierta (reprogramar, canceló, no show, eliminar), la ficha muestra solo la cabecera del lead y esa tarea; «Volver» trae las pestañas. Reprogramar: título y pasos conectados en una fila; personas en tarjetas con su cuenta de horarios y su ciudad; el paso 2 es primero un calendario del mes (solo se tocan los días con horarios, con cuántos) y después la lista de horas de ese día: la hora grande es la del lead y al lado cada persona libre con su hora y su ciudad («Marlon · 10:30 en Bogotá»). Con varias libres se elige con quién en la misma fila. El paso 3 es un resumen (día, hora del lead, quién y su hora) y el motivo. Entradas con movimiento (pasos que entran desde el costado según la dirección, tarjetas y horas escalonadas), nada con `prefers-reduced-motion`. El pie de las sub-vistas deja de reservar el hueco del botón de bugs en pantallas de 1430 px o más, donde el modal no llega hasta él.
- **Qué se pierde:** la hora de quien reprograma ya no se muestra (se muestra la de la persona que toma la llamada, que es la que importa).
- **Consecuencias:** sin migración. `personas` de `reprogramar/opciones` suma `tz` (la de Team; por defecto `TZ_DEF`).

## ADR-W214: Confirmar con Calendario de 1, 2, 3 o 7 días, barra siempre pegada y llamadas que dicen su estado

- **Número:** se subió como ADR-W212, que otra entrada tomó al mismo tiempo; se renumeró el 25/11/2026.
- **Fecha:** 2026-11-25 · **Subsistema:** mazo, pestaña Confirmaciones (`frontend/src/pages/closer/confirmar/`, `app/api/closer.py`). Extiende ADR-W201.
- **Contexto:** Mario, simulando a Darian en `/triage/deck`: la fila de vistas «a veces» quedaba pegada y a veces no (no era sticky: la Semana tenía su propio scroll de 680 px dentro de una página que también scrollea, y la fila de días se iba). Las llamadas eran un color y un nombre cortado («12:00 Sh…»), solo se veía la semana, y el filtro mezclaba a Darian (triage) con Marlon y Mario (closers). Pidió el calendario como Planning de Leadership, mejor diseñado.
- **Decisión:** 1) la fila de Confirmar (vistas y controles) queda pegada debajo del header en todas las vistas; el calendario es una sola caja del alto de la pantalla con la fila de días pegada arriba, y al abrir se ubica una hora antes de ahora (o de la primera llamada). 2) La vista «Semana» pasa a «Calendario» (la clave `semana` queda por las vistas guardadas) con una segunda fila: Hoy, anterior/siguiente, Día · 2 días · 3 días · Semana y zoom −/+; la vista guarda `dias` y `alto`. 3) Cada llamada muestra la hora, el nombre, la etapa en texto y las propiedades prendidas como etiquetas (tipo de llamada, closer, decide, invierte, ingresos, segmento, respuestas del formulario); las que se pisan se escalonan y, si empiezan juntas, van lado a lado. Hora entera con línea, media hora más tenue, finde apenas marcado y hoy en magenta. 4) Propiedades nuevas: «Tipo de llamada» (Triage o Closing, con 2ª o Momentum) e «Ingresos» (de la pregunta del formulario que hable de ingresos o sueldo). 5) El filtro separa Triage de Closing, cada grupo con «Solo …».
- **Qué se pierde:** el «Custom» de Planning (rango libre) no se hizo: 1, 2, 3 o 7 días. Ordenar no aparece en el calendario (el orden lo da la hora). Las llamadas siguen suponiendo 45 minutos.
- **Consecuencias:** sin migración. El mazo de confirmaciones suma `closer_role` (rol de quien toma la llamada); sin ese dato (versión vieja del backend) una llamada del propio triage cuenta como Triage. Una «Semana» de fábrica guardada se renombra sola a «Calendario» y, si tenía solo closer y etapa, toma las propiedades nuevas.

## ADR-W212: reprogramar con un color por persona, todos los horarios en grilla y banderas; tarjetas, pestañas y CTA con movimiento

- **Fecha:** 2026-11-25 · **Subsistema:** Ficha (`confirmacion/PasoPersona.jsx`, `PasoHorario.jsx`, `CalendarioDias.jsx`, `Bandera.jsx`, `SubReprogramar.jsx`, `reprogramar.css`; `FichaTabs.jsx` y `ficha.css`), `reprogramar/opciones` (`zonas[].pais`, `zona_lead.codigo`). Sigue a ADR-W211 · **Estado:** implementada
- **Contexto:** Mario (25/11) pidió menos texto y más íconos, color y movimiento; ver todos los horarios de una (no solo en punto y media), más chicos y en varias por fila; saber de un vistazo de quién es cada horario y cuándo se superponen; las tarjetas del paso 1 sin espacio vacío a la derecha; y más calidad en las tarjetas de acción, las pestañas y el CTA.
- **Decisión:** cada persona tiene un color fijo (por id; el rosa queda para lo elegido), en su avatar, en los puntos de cada día del calendario y en cada hora. Las horas van todas, en una grilla de chips por franja (mañana/tarde/noche con su ícono); un chip con dos o más libres lleva la marca de superpuesto y la cabecera del día cuenta cuántos hay. Al elegir una hora aparece abajo «hora del lead → persona y su hora» con banderas, y ahí se elige con quién si hay varias. Banderas (las SVG de Thalamus) en la zona del lead, en cada persona y en el resumen. Paso 1: grupo con ícono, tarjetas que llenan el ancho, sin descripciones («Actual» como etiqueta). Cabecera: ícono, «Reprogramar» y pasos con íconos. Confirmación: tarjetas con ícono en insignia y un gesto propio al pasar el mouse, pestañas con fondo que se desliza e ícono que salta, CTA con degradado, brillo periódico y check animado. Todo quieto con `prefers-reduced-motion`.
- **Qué se pierde:** el filtro «solo en punto y media». La hora de cada persona ya no está en cada horario (está en el tooltip y en el detalle al elegir).
- **Consecuencias:** sin migración.

## ADR-W213: Configuración más ancha, Disponibilidad y Sesiones separadas, y los cupos libres de los próximos 7 días

- **Fecha:** 2026-11-25 · **Subsistema:** Configuración (`sesion/Configuracion.jsx`, `ventanas/herramientas.js`), `conf/disponibilidad.jsx` (nuevo), `conf/Cupos.jsx` (nuevo), `conf/cuenta.jsx` (Google Calendar y WhatsApp), `team/Horario.jsx`, `POST /api/auth/me/disponibilidad/cupos` (`app/agendas_v2/cupos.py`), `guardar_disponibilidad` · **Estado:** implementada
- **Contexto:** Mario (25/11) vio la Disponibilidad angosta, con descripciones que ocupaban lugar, el «Vaciar» que no usa y Mis sesiones mezclado abajo. En Integraciones la lista de calendarios no entraba en una pantalla y mezclaba activos con inactivos. Al cambiar el horario o los calendarios no sabía qué efecto tenía. Además el tope por semana de la Configuración no se guardaba (el servidor solo leía horario y zona).
- **Decisión:** la ventana de Configuración abre a 1240 px (o el ancho de la pantalla) y el horario va en 7 columnas desde 760 px. Disponibilidad: sin tarjeta de título ni descripción; arriba los cupos libres; la barra lleva zona, tope semanal, «L a V 9–18» y Guardar; se saca «Vaciar» (también en Team). Sesiones pasa a su propia pestaña (closer y triage). Google Calendar: los calendarios que bloquean arriba y los que no se revisan abajo, en dos columnas, con los cupos en el medio; WhatsApp en una fila. Los cupos son los inicios que el motor le ofrecería a un lead en los próximos 7 días (su sesión, su margen, sus agendas y lo marcado como Ocupado en sus calendarios de conflicto; lo «Disponible» no bloquea), contra los que tendría con solo su horario, por día; con el horario sin guardar se recalculan mientras edita y al cambiar un calendario se vuelve a leer Google. Muestran cuánto subió o bajó.
- **Qué se pierde:** «Vaciar» el horario de un toque. Los cupos no aplican el tope semanal (lo informa aparte) ni la prioridad entre closers: son lo que podría recibir, no lo que va a recibir.
- **Consecuencias:** sin migración. `PUT /auth/me/disponibilidad` acepta `llamadas_semana` y el GET lo devuelve.

## ADR-W215: sidebar chico a la derecha en el Workspace y llamadas del calendario con etiquetas de color

- **Fecha:** 2026-11-25 · **Subsistema:** Workspace del closer y del triage (`CloserWorkflowPage.jsx`, `sidebar-v6.css`, `components/TarjetaAnillo.jsx`) y Confirmar (`confirmar/`). Extiende ADR-W214.
- **Contexto:** Mario, mirando Confirmar: las tres tarjetas de arriba (Tu siguiente paso, Confirmación, Comisión) ocupaban media pantalla con mucho texto, la palabra «Confirmar» se repetía (dock y barra), y en el calendario «no se ve lo que le puse»: las llamadas eran un nombre cortado y una línea gris.
- **Decisión:** 1) las tres tarjetas pasan a un sidebar de 236 px a la derecha, pegado al scrollear: «Siguiente» con nombre y CTA corto (sin origen ni @), un anillo animado con el porcentaje, la cuenta (7/11), la racha y chips (pendientes, 2ª, Momentum, XP), y la comisión con cifra grande y una línea. Debajo de 1100 px vuelve a ser una fila arriba. En «Cerrar el día» no hay sidebar, como antes. 2) La barra de Confirmar ya no repite el título: arranca con las pestañas. 3) Cada llamada del calendario lleva etiquetas de color con ícono que entran escalonadas: etapa (punto que late si está por contactar), segmento con puntos, inversión corta (verde, o roja si no puede invertir), decisor (verde) o no decisor (ámbar), tipo, closer y el resto neutras; al pasar el mouse la llamada se abre entera. De fábrica: etapa, segmento, decisor e inversión; los calendarios guardados los suman sin sacar lo que ya tenían. 4) Teclas en el calendario: 1, 2, 3 y 7 eligen los días; ← y → se mueven; T vuelve a hoy (no con el foco en un campo ni con la ficha abierta). 5) `inversionCorta` y el resumen del decisor pasan a `confirmar/propiedades.js` (`decisorCorto`): tablero y calendario dicen lo mismo.
- **Qué se pierde:** el sidebar le quita 258 px al contenido en todas las vistas del Workspace salvo Cerrar el día; el contenedor pasa de 1280 a 1440 px para compensar. La línea «origen · @instagram» del siguiente paso ya no se ve.
- **Consecuencias:** sin backend ni migración.

## ADR-W216: horario en vista Calendario (arrastrar), Google Calendar y WhatsApp en pestañas propias, y más movimiento

- **Fecha:** 2026-11-25 · **Subsistema:** Horario (`team/HorarioCalendario.jsx` nuevo, `team/Horario.jsx`), Configuración (`sesion/Configuracion.jsx`, `ConfiguracionContext.jsx`), `conf/cuenta.jsx` (WhatsApp), `conf/Cupos.jsx`, `thalamus.css`. Sigue a ADR-W213 · **Estado:** implementada
- **Contexto:** al ver ADR-W213, Mario (25/11) marcó que en cada día la ×, el + y copiar quedaban en líneas distintas y no se entendía de qué eran; pidió poder marcar el horario en un calendario arrastrando, separar Google Calendar y WhatsApp en dos pestañas, y más movimiento, aura y color.
- **Decisión:** el editor de horario tiene dos vistas (Calendario por defecto, Lista; se recuerda en el navegador), en la Configuración y en Team. Calendario: una columna por día de 6 a 24 h (antes si hay horarios antes), de a 30 min; arrastrar sobre lo vacío marca un horario y, si se cruza a otros días, lo marca en todos; arrastrar un bloque lo mueve; sus bordes cambian inicio y fin; la × lo quita; copiar el día está en su cabecera. Lo que se pisa o se toca en un día queda unido. Cada día tiene su tono (de rosa a violeta). Lista: la ×, el + y copiar en una sola fila. Todo botón de solo ícono dice qué hace al pasar el mouse (se monta `Tooltip` en la Configuración, que no lo tenía: el detalle de los cupos tampoco se veía). Integraciones se parte en Google Calendar y WhatsApp; el tab viejo `integraciones` abre Google Calendar. WhatsApp muestra sus tres pasos (número, prueba, confirmado) con el actual latiendo, aura verde al quedar confirmado y «Mandarme otra prueba». Los cupos cuentan hasta el número nuevo, llevan aura y barras con el tono de cada día, y la primera dice «Hoy».
- **Qué se pierde:** nada de lo que había: la Lista sigue igual de completa.
- **Consecuencias:** sin migración ni cambios de servidor.

## ADR-W217: el Workspace con riel derecho a toda la altura y la barra de vistas pegada al header

- **Fecha:** 2026-11-25 · **Subsistema:** Workspace del closer y del triage (`CloserWorkflowPage.jsx`, `sidebar-v6.css`, `useAltoHeader.js`, `components/RailResumen.jsx`, `confirmar/ChipsLead.jsx`). Reemplaza el sidebar de tarjetas de ADR-W215.
- **Contexto:** Mario vio el sidebar de ADR-W215 en producción: tres tarjetas flotando arriba a la derecha con un hueco enorme abajo, la barra de vistas separada del header por un margen y metida en una caja, y el tablero cortado a media pantalla.
- **Decisión:** 1) debajo del header, dos paneles a toda la altura: el contenido y un riel de 288 px separado por una línea (no tarjetas), pegado y con scroll propio. 2) El riel: el siguiente lead con sus etiquetas (etapa, segmento, decisor, inversión) y el CTA; el progreso de la sección con una barra por etapa que crece animada y su leyenda; «Hoy», con lo que falta en Confirmar, Reportar y Seguir (cada fila lleva a su sección), la racha y los XP; las próximas 5 llamadas en línea de tiempo (abren la ficha); y la comisión al pie. 3) La barra de vistas va pegada justo debajo del header, de borde a borde del panel, con la pestaña activa subrayada en magenta sobre la línea. 4) El tablero llena el alto hasta el dock y el calendario también. 5) El header se alinea con el contenido. 6) Sin anillos ni emoji: íconos de lucide. 7) Debajo de 1100 px el riel es una franja arriba del contenido.
- **Qué se pierde:** el anillo de ADR-W215. El riel le quita 288 px al contenido en todas las vistas menos «Cerrar el día».
- **Consecuencias:** sin backend. `--ws-top` (alto del header) lo mide la página y lo usan la barra y el riel; Confirmar ya no lo mide por su cuenta.


## ADR-W218: Novedades del Workspace con portada a pantalla completa y recorrido por los lugares reales de Work

- **Fecha:** 2026-11-25 · **Subsistema:** Workspace del closer y del triage (`pages/closer/novedades/`: `contenido.js`, `Novedades.jsx`, `Recorrido.jsx`, `Mocks.jsx`, `novedades.css`; `CloserWorkflowPage.jsx`; `data-tipo` en las pestañas de `confirmar/BarraVistas.jsx`) · **Estado:** implementada
- **Contexto:** Mario (25/11) quiso que closers y triage se enteren de todo lo que cambió hoy (riel, calendario de Confirmar, tarjetas, Confirmación, Reprogramar, horario) con un aviso que aparezca solo y los lleve por cada cambio («abrí por acá»), no con un mensaje aparte. El `OnboardingTour` viejo (MainLayout) no llega al Workspace, que no usa MainLayout, y tiene el estilo anterior.
- **Decisión:** la primera vez que alguien entra al Workspace después de una tanda (`VERSION`) ve una portada a pantalla completa tipo estreno (humo, título grande, los seis cambios en íconos, «Mostrame» y «Después»), con el lenguaje de la presentación de Pareto en Leadership. «Mostrame» arranca un recorrido de ocho pasos: oscurece la pantalla menos el lugar real del cambio (aro magenta que late), y al lado una tarjeta con una escena animada del cambio, título y una línea. Work se mueve solo a donde hace falta (Confirmar, la vista Tablero o Calendario); en «Nuevo: Calendario» la pestaña se puede tocar y tocarla avanza. Si el lugar no está (sin llamadas), la tarjeta va al centro y la escena lo explica igual. El último paso ofrece «Abrir mi horario» (Configuración › Disponibilidad). Se vuelve a ver desde Herramientas › Novedades o con `?novedades=1`. Teclas: ← →, Esc cierra.
- **Qué se pierde:** lo visto se guarda en el navegador (por usuario), no en la cuenta: en otra computadora la portada aparece de nuevo. «Después» la pospone solo hasta la próxima visita.
- **Consecuencias:** sin backend ni migración. Para la próxima tanda se cambian `VERSION` y `PASOS` en `contenido.js` (y las escenas en `Mocks.jsx` si hacen falta); el resto no cambia.

## ADR-W219: las Novedades del Workspace, otra vez para todos y obligatorias

- **Fecha:** 2026-11-25 · **Subsistema:** Workspace (`pages/closer/novedades/`). Sigue a ADR-W218 · **Estado:** implementada
- **Contexto:** Mario pidió que el recorrido vuelva a salir también a quien ya lo vio (él incluido) y que sea obligatorio completarlo.
- **Decisión:** `VERSION` pasa a `2026-11-25-2`, así le aparece a todos de nuevo. Mientras no lo terminó, no hay cruz, «Después» ni Esc en la portada ni en el recorrido; queda visto recién al tocar «Listo» o «Abrir mi horario» en el último paso (si recarga a la mitad, vuelve a empezar). Ya visto, abrirlo desde Herramientas › Novedades o con `?novedades=1` deja cerrarlo.
- **Qué se pierde:** posponerlo. Sigue guardado por navegador: en otra computadora se vuelve a pedir.
- **Consecuencias:** sin backend.

## ADR-W220: Propiedades de Confirmar con filas quietas, orden arrastrando cualquier fila y la hora del calendario que se apaga

- **Fecha:** 2026-11-25 · **Subsistema:** Confirmar (`confirmar/PopoverPropiedades.jsx` nuevo, `PopoverVista.jsx`, `VistaCalendario.jsx`, `vistasConfirmar.js`, `confirmar.css`). Sigue a ADR-W201 y W214 · **Estado:** implementada
- **Contexto:** Mario (25/11), en el calendario de Confirmar: apagar y prender Hora no cambiaba nada; Teléfono sí, pero Etapa, Segmento y las demás «no»; y no se podían ordenar arrastrando. Probado: el cambio sí se guardaba, pero las prendidas se dibujaban primero, así que la fila tocada saltaba abajo y bajo el mouse quedaba otra todavía prendida (Teléfono no saltaba porque ya estaba justo debajo de las prendidas). La hora del calendario se mostraba siempre. El arrastre era el nativo del navegador y solo ordenaba entre las prendidas.
- **Decisión:** la lista tiene un orden fijo que se guarda en la vista (`ordenProps`); prender o apagar no mueve nada. Se ordena arrastrando cualquier fila, prendida o no (dnd-kit, con 4 px antes de arrancar para que el switch se siga tocando), dentro de su sección; lo prendido se guarda en ese orden y las etiquetas salen así. En el calendario la hora del título se ve solo con Hora prendida; los calendarios guardados (versión `cal` 3) la suman prendida, así nadie la pierde.
- **Qué se pierde:** las prendidas ya no se juntan arriba solas.
- **Consecuencias:** sin backend; las vistas suman `ordenProps` y `cal: 3`.

## ADR-W221: en el recorrido de Novedades se puede probar todo

- **Fecha:** 2026-11-25 · **Subsistema:** Workspace (`pages/closer/novedades/`). Sigue a ADR-W218 y W219 · **Estado:** implementada
- **Contexto:** Mario: durante el recorrido había cosas que no dejaba abrir (la llamada para ver Confirmación, el calendario); tiene que dejar experimentar todo.
- **Decisión:** el lugar iluminado siempre se puede tocar. Cada paso con algo para usar tiene «Probalo»: en Confirmación abre la primera llamada en su pestaña Confirmación; en Reprogramar, además toca Reprogramar; en Tu horario abre Configuración › Disponibilidad; en el resto deja usar lo iluminado. Al probar (con «Probalo» o tocando el lugar) el velo y la tarjeta se van y queda abajo a la izquierda «Probando · <paso>» con «Seguir el recorrido», que vuelve al mismo paso. Mientras se prueba, el recorrido no toma ninguna tecla (Esc cierra la ficha, ← → mueven el calendario). Sigue siendo obligatorio: el botón no se puede cerrar.
- **Qué se pierde:** «Abrir mi horario» ya no cierra el recorrido; ahora es «Probalo» y el último paso se termina con «Listo».
- **Consecuencias:** sin backend. Los pasos suman `probar(ctx)` en `contenido.js`.

## ADR-W222: las preferencias del dock se guardan aunque las vistas sean grandes, y el changelog vuelve a salir con cada cambio

- **Fecha:** 2026-11-25 · **Subsistema:** Confirmar (`confirmar/PopoverPropiedades.jsx`), dock (`sesion/dockServidor.js`, `PUT /auth/me/dock` en `app/api/auth.py`), Novedades (`novedades/Novedades.jsx`). Sigue a ADR-W220 y W221 · **Estado:** implementada
- **Contexto:** Mario: en el tablero las propiedades «no andan» (prender o apagar no queda). En el navegador funcionan (probado con clics reales); pero `PUT /auth/me/dock` rechaza más de 20 000 caracteres y el error se tragaba: el cambio quedaba solo en el navegador y al recargar ganaba lo de la cuenta. ADR-W220 lo empeoró guardando en cada vista el orden de todas las propiedades, con el texto entero de cada pregunta del formulario. Además pidió que, si cambia el changelog, le vuelva a aparecer a todos, él incluido, al recargar.
- **Decisión:** el tope pasa a 100 000 y un rechazo queda en el log del servidor y en la consola. Prender o apagar ya no guarda el orden; las filas quedan en el orden del catálogo (o el arrastrado) y no se mueven. Al arrastrar se guarda `ordenProps` sin las preguntas del formulario, salvo que se haya ordenado una. Novedades: lo visto se compara contra `VERSION` más una huella del código de `contenido.js`, `Mocks.jsx` y `Recorrido.jsx`; cualquier cambio en el recorrido lo vuelve a mostrar (obligatorio) a todos sin tocar `VERSION`.
- **Qué se pierde:** las prendidas ya no aparecen primero en la lista de Propiedades. Un arreglo chico en el recorrido también lo vuelve a mostrar.
- **Consecuencias:** sin migración. El bundle suma el texto de esos tres archivos (~10 KB comprimido) para la huella.

## ADR-W223: «Mi sueldo», la composición del sueldo del mes en una herramienta del dock

- **Fecha:** 2026-11-25 · **Subsistema:** Nómina comercial (`app/services/mi_sueldo_service.py`, `GET /api/mi-sueldo` en `app/api/mi_sueldo.py`), herramientas en ventana (`ventanas/herramientas/miSueldo/`, `ventanas/herramientas.js`, grupo «Mi cuenta» en `catalogoHerramientas.js`). Mockup: `docs/mockups/composicion-salarial/` · **Estado:** implementada
- **Contexto:** Marlon pidió ver la composición salarial del equipo: tomar un mes y entender cuánto sale de cada cosa. Payroll ya muestra base, comisión y descuentos por persona, pero no separa de dónde sale la comisión, no tiene los bonos ni la comisión escrita a mano de Finanzas, y solo lo ve quien entra a Finanzas.
- **Decisión:** una herramienta «Mi sueldo» en el dock de setters, closers y el director comercial (y admin/operador). Ventana de dos columnas. A la izquierda: el mes (‹ ›), el total con su estado (mes en curso, pendiente, en camino, pagado, en revisión), una barra con la parte de cada cosa, los conceptos (sueldo base; la comisión por tipo de pago —primer pago, cuotas, renovaciones, upsells— o, para el director, por partida —ventas propias y como director—; ajuste manual si la comisión se escribió a mano en Finanzas; bonos; descuentos por transferencia recibida) y los últimos 4 meses en barras apiladas. A la derecha: los pagos del mes que dan comisión, todos o los del concepto tocado, con neto, bruto, %, comisión y las marcas de verificación y exclusión. «Cómo se calcula» va en un «?» al pasar el mouse. Cada uno ve lo suyo; el director, admin y operador eligen a cualquiera de la nómina comercial. No calcula nada propio: la comisión es la de `comisiones_del_rango` y base, bonos, comisión manual y estado, los de `MonthlyPayroll`, así dice lo mismo que Payroll y Finanzas.
- **Qué se pierde:** Fulfillment no está (su % es por programa y fuente; queda en Payroll). Los bonos no dicen por qué se dieron (Finanzas guarda solo el monto). El sueldo base del mes en curso es el del mes entero, no prorrateado.
- **Consecuencias:** sin migración. Cada pedido calcula la nómina de 4 meses (`comisiones_del_rango` una vez, sobre el rango entero).

## ADR-W224: «días hábiles» van de lunes a sábado

- **Fecha:** 2026-11-25 · **Subsistema:** Agendas 2.0 (`app/agendas_v2/nucleo/disponibilidad.py`, `frontend/src/pages/agendas_v2/core/disponibilidad.js`) · **Estado:** implementada
- **Contexto:** a Mario le agendaron un miércoles para el lunes siguiente con «Sesión de Aceleración» (3 días hábiles). «Hábiles» salteaba sábado y domingo: el lunes era el tercer día y el sábado no se ofrecía nunca, aunque los closers y el triage atienden ese día y el panel Turnos lo muestra con lugar.
- **Decisión:** «días hábiles» cuenta y ofrece de lunes a sábado; solo el domingo queda afuera. Desde un miércoles, 3 hábiles son jueves, viernes y sábado.
- **Qué se pierde:** no hay forma de pedir «solo lunes a viernes» con este modo; si hace falta, se usa el horario de cada persona (sin franjas el sábado).
- **Consecuencias:** sin migración. Cambia en todos los eventos con «hábiles» (Sesión de Aceleración, Sesión diagnóstica, Consultoría): la ventana se acorta un día de calendario cuando la cruza un sábado y aparecen los horarios del sábado.

## ADR-W225: «Después» en las novedades, con un plazo de 3 días

- **Fecha:** 25/11/2026 · **Estado:** aceptada
- **Contexto:** El changelog (ADR-W218, W222) era obligatorio apenas aparecía: quien entraba con una llamada encima no podía dejarlo para más tarde. Mario pidió poder aplazarlo hasta 3 días y que después ya no se pueda.
- **Decisión:** Mientras el recorrido no esté terminado, la portada ofrece «Después» con los días que quedan; lo deja hasta el día siguiente (medianoche local). El plazo corre desde la primera vez que aparece cada tanda (huella `VISTA`) y vive en `localStorage` (`ln_novedades_<id>_aplazo`). Vencidos los 3 días vuelve a ser obligatorio: sin cruz, «Después» ni Esc. La cruz del recorrido también aplaza dentro del plazo.
- **Qué se pierde:** El plazo es por navegador: en otro equipo arranca de nuevo. Se aceptó por simple; si hiciera falta, pasa a la cuenta como el dock.
- **Consecuencias:** El cambio está en `Novedades.jsx`, que no entra en la huella: quien ya terminó el recorrido no lo vuelve a ver por esto.

## ADR-W226: Turnos muestra lo que ve el lead y deja cambiar los días del link

- **Fecha:** 2026-11-25 · **Subsistema:** Agendas 2.0, herramienta Turnos (`app/agendas_v2/turnos_lead.py`, `GET /turnos-lead` y `PUT /eventos/<id>/dias` en `api_admin.py`, `secciones/team/LoQueVe.jsx`, `GrillaLead.jsx`, `useLoQueVe.js`, `ventanas/herramientas/TurnosVentana.jsx`). Mockup: `docs/mockups/turnos-ventana/` · **Estado:** implementada
- **Contexto:** Santi veía en Turnos números distintos de los que ofrecía el link: la tabla suma la capacidad de la semana por grupo, sin la antelación ni la ventana de días del evento, y no dice hasta qué día puede agendar el lead. Pidió verlo por link y por segmento (A, B, C, D), sacar los links desde ahí y cambiar rápido los días si son muchos o pocos.
- **Decisión:** Turnos abre en «Por link»: una tarjeta por link publicado con segmentación (Workshop, Setting, Academy Web) con 10 días desde hoy en dos filas, closers (segmentos que toman la sesión del link) y triage (los que toman otra, C/D), marcando lo que el lead ve, lo que hay fuera de la ventana y los días de la ventana sin horarios; al tocar un día, sus horarios y de quién son. «Por segmento»: se elige el link y hay un bloque por segmento. Los horarios los calcula el backend con el mismo núcleo que la página pública (versión publicada, personas elegibles, agendas, Google, mínimo diario, la sesión de la regla del segmento). Los días se cambian con − / + y hábiles/corridos: se escriben en el borrador y en lo publicado a la vez, sin pasar por Publicar, y los puede cambiar también el setter. «Copiar link» le pone al setter su código. La tabla de antes queda como «Semana del equipo».
- **Qué se pierde:** cambiar los días no deja el paso por Publicar como control: lo cambia cualquiera de la dirección o un setter y queda en vivo. La ventana se edita por link, no por segmento (es del evento que abre el lead). No se desplazan agendas C/D al calcular lo que vería un A/B.
- **Consecuencias:** sin migración. Cada lectura corre la asignación 2 veces por segmento y link (~30) con la ocupación leída una vez; se refresca cada 60 s con la ventana visible.

## ADR-W227: los setters configuran Agendamiento

- **Fecha:** 2026-11-25 · **Subsistema:** Agendas 2.0 (`app/agendas_v2/api_admin.py`, `frontend/src/utils/areas.js`) · **Estado:** implementada
- **Contexto:** desde el 10/10/2026 el setter entraba a Thalamus en solo lectura, y sin tarjeta en el Portal no llegaba. Mario pidió que Eli y Paula (setters) vean Agendamiento y puedan modificarlo.
- **Decisión:** el rol setter tiene la tarjeta Agendamiento en el Portal y el mismo acceso que la dirección comercial en `/api/agendas-v2`: `ROLE_SETTER` pasa a `ROLES_CON_ACCESO` y `ROLES_DE_LECTURA` queda vacío. `/estado` le devuelve `solo_lectura: false`, así que la pantalla no bloquea nada, y recibe los datos completos (emails de Team, contacto de las reservas).
- **Qué se pierde:** el resguardo de que solo la dirección cambie lo que es de todos: un setter puede borrar un funnel o un evento y dejar sin agendas al equipo, y ve los datos de leads de otros setters.
- **Consecuencias:** sin migración. El mecanismo de solo lectura (`ROLES_DE_LECTURA`, `ui/soloLectura.js`) queda para volver a usarlo si hiciera falta.

## ADR-W228: el Workspace de closers y triage en el teléfono

- **Fecha:** 25/11/2026 · **Estado:** aceptada
- **Contexto:** Mario, con capturas del celular: «se ve muy mal todo». El riel (ADR-W217) se dibujaba debajo del tablero: con `overflow:auto` la grilla le daba a su fila 33 px. La barra de vistas ocupaba cuatro renglones, el tablero apilaba las etapas, el calendario mostraba una semana en 390 px, la ficha llenaba la pantalla con la cabecera y el dock dejaba ver las secciones a través de Herramientas. La barra «Probando» del recorrido medía 172 px (tomaba el relleno del contenido; en la compu también).
- **Decisión:** Hasta 720 px: el riel es una tira de tarjetas que se desliza de costado (progreso, Hoy, comisión) y el área va en columna; hasta 1100 px el riel ya no scrollea por dentro. Las vistas y los controles van en dos filas que se deslizan, y los menús se abren a lo ancho. Las etapas del tablero se deslizan de costado, una por pantalla. La lista deja el nombre fijo a la izquierda. El calendario del teléfono guarda sus propios días (`diasTel`, 3 de entrada) para no tocar los de la compu. La ficha es una hoja a pantalla completa, con los botones arriba y los datos de a dos (`ficha-telefono.css`). En el dock, Herramientas tapa con fondo opaco. En el recorrido, el primer paso dice «Tu día, siempre arriba» (se cambia en `Novedades.jsx`, fuera de la huella, para no volver a mostrarlo a todos).
- **Qué se pierde:** En el teléfono el tablero muestra una etapa a la vez y la comisión queda en la tercera tarjeta del riel.
- **Consecuencias:** Los cortes son 720 px (teléfono), 520 px (ficha) y 1100 px (riel arriba). Las capas de Novedades quedan fuera del relleno de `.ws-area`.

## ADR-W229: el broadcast de WhatsApp se manda a mano desde una herramienta, con una sola tabla

- **Fecha:** 2026-11-25 · **Subsistema:** WhatsApp propio (`app/whatsapp/envios.py`, `historial.py`, `api.py`; modelo `WaEnvio`), herramienta en ventana (`ventanas/herramientas/broadcastWa/`). Mockup: `docs/mockups/difusiones-whatsapp/` · **Estado:** implementada
- **Contexto:** las difusiones de ADR-W206 salían solas a lo largo del día (dos tablas: la difusión y sus destinos, con tope y flujo por difusión). Para la reactivación de los grupos viejos (#192) se quiere controlar el proceso: elegir cuándo y a cuántos se manda, con un CSV. Los botones de la plantilla no llevan flujo: al tocar uno, el setter sigue el setting a mano.
- **Decisión:** una herramienta «Broadcast de WhatsApp» (Herramientas › Crear, admin y operador). Se carga el CSV (dice cuántos hay para mandar, cuántos ya recibieron, repetidos e inválidos), se elige una plantilla aprobada (se ve como le llega a la persona) y se manda a los próximos N. Salen de a 10 por minuto en el reloj del motor; «Frenar» saca lo que no salió. El tope es de 100 por día para el número, sumando plantillas (lo enviado hoy en Argentina más lo pendiente). «Historial» muestra cada envío con enviados, entregados, leídos, respondieron y fallaron; tocando uno, sus números con el botón que tocaron, su chat y el setter, y se descarga en CSV. Todo vive en una tabla, `wa_envios` (una fila por número, agrupadas por `lote`); el CSV no se guarda. Un número va una sola vez. Los que responden entran al Inbox asignados a un setter, con `variables.origen = 'broadcast'`.
- **Qué se pierde:** el envío automático y el flujo por difusión (`flujo_id`, el botón de la plantilla como inicio de un flujo, de ADR-W206). Un número que falló (por ejemplo, sin WhatsApp) no se reintenta. Sin horario: sale cuando alguien toca «Enviar».
- **Consecuencias:** migración `e3a1c5f7b9d2`: crea `wa_envios` y borra `wa_difusiones` y `wa_difusion_destinos` (vacías en producción). Para otra lista con los mismos números (por ejemplo, alumnos para #196) habrá que revisar la regla de «una sola vez».

## ADR-W230: No lead e In-abrible salen de la bandeja del Inbox

- **Fecha:** 25/11/2026 · **Subsistema:** Inbox (`app/automatizaciones/fases.py` `cerradas`, `api.py`; `pages/inbox/conversaciones/colas.js`) · **Estado:** aceptada
- **Contexto:** Mario: «si es un no lead, que desaparezca del inbox; solo aparece lo pendiente». Paula no tenía cómo sacar chats ya cerrados: seguían en «Esperan respuesta» y tapaban los importantes. No había ninguna forma de cerrar o archivar.
- **Decisión:** un chat marcado No lead o In-abrible no aparece en ninguna cola de la lista. Si el lead escribe por DM después de la marca, vuelve solo. Se ven pidiendo esa etapa en el filtro, y el Embudo los sigue mostrando en su columna. Marcar la salida es la forma de cerrar un chat; no hay un «archivar» aparte.
- **Qué se pierde:** verlos de un vistazo en la lista: quien busca uno cerrado tiene que filtrar por esa etapa (el buscador tampoco los muestra sin ese filtro).
- **Consecuencias:** sin migración: la marca sale de `ig_fases` (la última salida) contra `ultimo_entrante_en`. La lista recibe `cerrada` por conversación.

## ADR-W231: el bot contesta en público el comentario que dispara un flujo

- **Fecha:** 25/11/2026 · **Subsistema:** Motor de Instagram (`app/automatizaciones/respuesta_publica.py`, `motor.py` `_iniciar`, `transporte.py` `responder_comentario`) · **Estado:** implementada
- **Contexto:** un setter avisó que no se activaba la respuesta automática a los comentarios. El motor mandaba solo la respuesta privada (el DM). ManyChat además contestaba debajo del comentario, y eso le manda una notificación al lead, que así abre más el DM.
- **Decisión:** cuando un comentario arranca un flujo y la respuesta privada sale, el bot contesta el comentario en público con una frase corta que avisa del DM. Elige al azar entre cinco frases fijas para que Instagram no lo tome como spam. Si Meta la rechaza, queda en el log y el flujo sigue igual.
- **Qué se pierde:** las frases no se eligen por flujo ni por campaña: son las mismas para todos y se cambian en el código.
- **Consecuencias:** sin migración. Hace falta el permiso de comentarios del token (`instagram_business_manage_comments`, el mismo que ya trae los comentarios por webhook). La respuesta pública no se guarda como mensaje del chat.

## ADR-W232: el broadcast reparte al azar entre plantillas para compararlas

- **Fecha:** 2026-11-25 · **Subsistema:** herramienta «Broadcast de WhatsApp» (ADR-W229: `app/whatsapp/envios.py`, `historial.py`, `ventanas/herramientas/broadcastWa/`) · **Estado:** implementada
- **Contexto:** la reactivación (#192) tiene tres textos aprobados (reactivacion_a, b y c) y la idea es ver cuál responde mejor.
- **Decisión:** con más de una plantilla aprobada, la herramienta arranca en «Al azar entre N» (se pueden desmarcar). En cada «Enviar» los números se reparten en partes iguales y en orden al azar. El historial muestra, por plantilla, cuántos se enviaron, qué porcentaje leyó y qué porcentaje respondió (sobre los entregados); cada número dice qué plantilla recibió, también en el CSV descargado.
- **Qué se pierde:** con envíos chicos (100 por día, unos 33 por plantilla) la diferencia entre plantillas puede ser azar; hay que juntar varios días antes de elegir.
- **Consecuencias:** sin migración: la plantilla ya se guardaba por número. El POST /envios pasa a recibir `plantillas: [{nombre, idioma}]`.

## ADR-W233: Work sigue la movida en Google de una agenda que ya pasó sin reportar

- **Fecha:** 25/11/2026 · **Subsistema:** Agendas 2.0, seguimiento del Calendar (`app/agendas_v2/movidas.py`) · **Estado:** implementada
- **Contexto:** Dari (triage) movió en su Google Calendar la llamada de Melanie Rivera al domingo 29/11, dos días después de que la del sábado 21/11 no se diera. Work la seguía mostrando en «Atrasadas» («1ª llamada hace 3 días 19 h»): solo revisaba las agendas que empezaban desde 2 h atrás, así que una movida hecha después de la llamada no llegaba.
- **Decisión:** se revisan también las agendas sin reportar de los últimos 14 días. En las que ya pasaron hace más de 2 h, Work sigue la movida solo si el evento quedó en una hora futura: es una reagenda. Las cancelaciones no cambian: un evento borrado o cancelado después de la llamada no cancela nada en Work.
- **Qué se pierde:** una agenda vieja cuyo evento se corrió a otra hora también pasada (por ejemplo, para dejar anotada la hora real) no se toca: eso lo sigue reportando el closer. Más allá de 14 días, una movida no se sigue.
- **Consecuencias:** sin migración. La lectura del Calendar de cada closer cubre 14 días más hacia atrás. El 25/11 el ensayo sobre producción (solo lectura) encontró una sola agenda en ese caso, la de Melanie.

## ADR-W234: las plantillas de WhatsApp se gestionan desde el broadcast y cada botón puede contestar solo

- **Fecha:** 25/11/2026 · **Subsistema:** herramienta «Broadcast de WhatsApp» (ADR-W229: `app/whatsapp/api_plantillas.py`, `respuestas.py`, `ventanas/herramientas/broadcastWa/`) e Inbox · **Estado:** implementada (mockup `docs/mockups/plantillas-whatsapp/`, aprobado por Santi)
- **Contexto:** la estrategia de referidos de Mario (prueba 50/50 con la de Marlon) manda una plantilla con dos botones: «¿Qué beneficios tengo?» contesta con Learnation Fellows y «Sí, conozco a alguien» manda el link del grupo, y todo cae en Dari con la etiqueta «Estrategia Mario». Las plantillas se creaban por API, sin ver su estado, y tocar un botón quedaba siempre para el setter (ADR-W229).
- **Decisión:** un botón «Plantillas» al lado de «Historial»: lista las de Meta con su estado (y el motivo si la rechazan), las crea con botones de respuesta rápida, las duplica (editar una aprobada la vuelve a revisión) y las borra. Cada botón de una plantilla puede tener una respuesta (`wa_respuestas_boton`): el mensaje que sale solo, sus botones (hasta 3, de 20 caracteres: cada uno sigue la respuesta de otro botón de la plantilla o queda para el setter), a quién se asigna y qué etiqueta lleva. Vive en Work: se cambia sin pasar por Meta. Para que Dari atienda, triage entra al Inbox como un setter y se le pueden asignar conversaciones, sin entrar al reparto de las campañas.
- **Qué se pierde:** no va por el motor de flujos: su límite de botones es el de Instagram (20) y no asigna ni etiqueta. Una respuesta es un solo mensaje, sin esperas ni condiciones. La plantilla de un toque se saca del broadcast que recibió ese número (cada número recibe uno solo); si se manda la misma plantilla por otra vía, su botón no se reconoce.
- **Consecuencias:** migración `f4b2d6a8c0e3`. Un toque sin respuesta configurada sigue igual que antes. Los botones de la respuesta de referidos no pueden decir «Sí, conozco a alguien» (21 caracteres): van con un texto de hasta 20.

## ADR-W235: «No requiere respuesta» saca un chat de «Esperan respuesta» hasta que el lead vuelva a escribir

- **Fecha:** 25/11/2026 · **Subsistema:** Inbox (`app/automatizaciones/api_trabajo.py` `marcar_resuelta`, `ig_contactos.resuelta_en`; `pages/inbox/conversaciones/colas.js` `resuelta`, `Detalle.jsx`) · **Estado:** implementada
- **Contexto:** Paula y Elias (reporte #26) tenían en «Esperan respuesta» leads que ya agendaron y mandaron el último mensaje («gracias», «listo»). No hay nada que contestarles, y la única forma de cerrar un chat (ADR-W230) era marcarlo No lead o In-abrible, que no aplica a quien agendó.
- **Decisión:** arriba del chat, cuando lo último lo escribió el lead, un botón «No requiere respuesta». La conversación deja de esperar (sale de «Esperan respuesta», «Esperan más de 1 h», del contador de espera de la fila y de «Tuyas esperando»), pero sigue en la bandeja y en «Todas». Si el lead escribe de nuevo, vuelve a esperar sola. El mismo botón deshace la marca, y cada cambio deja un evento en el chat.
- **Qué se pierde:** no se cierra sola por etapa (por ejemplo, Agendó): un agendado que pregunta algo tiene que seguir apareciendo. Hay que marcar cada chat a mano. La marca no cuenta para la mediana de respuesta.
- **Consecuencias:** migración `a2c4e6f8b0d1` (columna `resuelta_en`, idempotente). El setter puede marcarla (`inbox.marcar_resuelta`).

## ADR-W236: la respuesta a un botón de WhatsApp puede esperar y llevar el nombre del lead

- **Fecha:** 26/11/2026 · **Subsistema:** herramienta «Broadcast de WhatsApp», respuesta por botón (ADR-W234: `app/whatsapp/respuestas.py`, `ventanas/herramientas/broadcastWa/Respuestas.jsx`) · **Estado:** implementada
- **Contexto:** los textos de Marlon para no cerrados y referidos piden «delay de 1 minuto» y saludan por el nombre («como va, nombre? soy mario no el bot»). Una respuesta que llega en un segundo delata al bot.
- **Decisión:** cada respuesta elige cuándo sale (al instante, 1, 2 o 5 minutos). Con espera, queda en `wa_respuestas_pendientes` y la manda el reloj del motor; asignar y etiquetar se hacen en el momento del toque. `{nombre}` en el texto pasa a ser el primer nombre: el del CSV del broadcast y, si no hay, el del perfil de WhatsApp; sin ninguno se borra con la coma de antes. Un toque nuevo reemplaza la respuesta que esperaba.
- **Qué se pierde:** el reloj corre una vez por minuto: «1 minuto» sale entre 1 y 2 minutos después. Mientras espera, el setter no ve en el chat qué va a salir.
- **Consecuencias:** migración `b3d5f7a9c1e2` (columna `demora_segundos` y tabla `wa_respuestas_pendientes`).

## ADR-W237: el chat de WhatsApp muestra a qué mensaje responde el lead y los stickers, fotos y audios que manda

- **Fecha:** 26/11/2026 · **Subsistema:** Inbox, chat de WhatsApp (`app/whatsapp/medios.py`, `app/automatizaciones/api_medios.py`, `pages/inbox/conversaciones/Whatsapp.jsx`, `Feed.jsx`) · **Estado:** implementada
- **Contexto:** Mario (26/11) vio respuestas sueltas como «De este» o «Por ahora no» que en el teléfono citan un mensaje del setter; en Work no se sabía a cuál. Los stickers, fotos y audios se veían como «Sticker» o «📷 Imagen». El webhook ya guardaba todo (`contenido.whatsapp`): el `context.id` del mensaje citado y el id de Meta del archivo.
- **Decisión:** la conversación devuelve, por mensaje, `responde_a` (el mensaje citado por `mid`, también el de una reacción) y `medio` (tipo, leyenda y una ruta del Inbox que baja el archivo de Meta con el token). Arriba de la burbuja va «Respondió a tu mensaje» con dos líneas del citado; tocarlo lleva a ese mensaje y lo resalta. El sticker se ve sin burbuja; la foto, el audio, el video y el documento, en la burbuja. El navegador guarda el archivo una semana y el servidor lo último que bajó (hasta 2 MB por archivo).
- **Qué se pierde:** Meta guarda los archivos 30 días: después el chat avisa que hay que mirarlo en el teléfono. Si el mensaje citado se mandó desde el teléfono y no está en Work, la cita dice que no está acá. Instagram queda igual: su webhook no guarda el `reply_to`.
- **Consecuencias:** sin migración. Lo viejo se ve también, porque el dato ya estaba guardado.

## ADR-W238: el panel del lead y la línea de arriba del chat, con menos texto: íconos, barras y un anillo

- **Fecha:** 26/11/2026 · **Subsistema:** Inbox, conversación abierta (`TarjetaLead.jsx`, `FichaLead.jsx`, `Indicadores.jsx`, `Detalle.jsx`, `Fila.jsx`, `Embudo.jsx`; `app/automatizaciones/cliente_del_contacto.py`) · **Estado:** implementada
- **Contexto:** Mario (26/11) vio la columna derecha desordenada: un «👻» sin saber quién es, «Vos» suelto, «Manual» más grande que todo, tareas y notas con frases enteras. Arriba del chat, tres puntos que no se entendían, «2 Conexión» cortado y «quedan 23 h 51 min para responder».
- **Decisión:** la tarjeta muestra el nombre del `Client` de Work que coincide con el número (o el @), con el número debajo y el canal en el avatar, y su última agenda en una línea. Asignado, canal y bot van en una línea de pastillas iguales; la etapa dice la fase («Conexión») con la etapa chica debajo, una barra de avance por fase y «Adelantar» al lado. La ficha son cuatro filas con ícono y cuenta; lo explicativo pasa al tooltip. Arriba del chat y en la lista: la etapa como barrita con su nombre corto (y un bot rojo o ámbar si el bot falló o está en pausa), la espera como reloj y la ventana para responder como un anillo que se vacía. Arriba del chat no va la etapa: está en la tarjeta.
- **Qué se pierde:** los tres puntos decían el estado de las tres etapas a la vez; ahora se ve solo la fase y, del bot, solo si falló o está en pausa. Los textos de ayuda ya no están a la vista: van en el tooltip. Un lead sin `Client` con su número o su @ sigue con el nombre del perfil.
- **Consecuencias:** sin migración. La conversación devuelve `cliente` (`{id, nombre, email, agenda}`); al 26/11 lo encuentra en 19 de 30 chats de WhatsApp.

## ADR-W239: la línea de arriba del chat pasa a la tarjeta del lead, la caja gana ancho y la bandeja no se mete bajo el dock

- **Fecha:** 26/11/2026 · **Subsistema:** Inbox (`Ahora.jsx`, `TarjetaLead.jsx`, `Composer.jsx`, `Fila.jsx`, `useAltoLibre.js`, `cliente_del_contacto.nombres`), espacio del setter (`SetterEspacioPage.jsx`) y Confirmar del closer (`confirmar.css`) · **Estado:** implementada
- **Contexto:** sobre ADR-W238, Mario (26/11) pidió: la tarjeta agrupada y no apilada; arriba del chat nada (el número, la espera y la ventana a la tarjeta), para darle alto al chat; las herramientas de la caja al lado de Chat/Nota/Tarea con Learnito resaltado y «Pausar el bot» en la tarjeta; No lead e In-abrible a un toque; la fila de la bandeja en dos líneas con el nombre real; «Volver a mi sesión» chico; y que el dock no tape el chat. También el recuadro oscuro detrás de la barra de Conversaciones: venía de `confirmar.css`, que usa las mismas clases (`.cv`, `.cv-barra`, `.cv-lista`…) sin acotar y, una vez cargada, pintaba la barra del Inbox con su fondo fijo.
- **Decisión:** la tarjeta va en bloques: quién es (nombre real, número que se copia, examen, última agenda) · ahora y bot (espera, anillo, «No requiere», el flujo y el interruptor «Pausar», que la caja usa al enviar) · asignación y etiquetas · etapa con «Adelantar» y los botones No lead / In-abrible (con «Deshacer»). La línea de arriba del chat se va. La caja pone rápidas, audios, seguimiento y Learnito (con brillo) en la fila de los modos y el texto a todo el ancho. La fila de la bandeja: nombre, examen, espera y hora; debajo, la vista previa y en íconos la etapa, la ventana, tareas, seguimientos, etiquetas (puntos) y el asignado; la lista trae `nombre_real` en una consulta por canal. El alto de la bandeja se mide en vivo hasta lo fijo de abajo (el dock). En `confirmar.css` las clases que comparte con el Inbox llevan `:not(:where(.inbox *))` (sin cambiar su peso), y las animaciones nuevas del Inbox usan el prefijo `ib-`. «Volver a mi sesión» es una pastilla ámbar al lado del saludo.
- **Qué se pierde:** el estado del bot ya no está en una pastilla de la línea de asignación, sino en su bloque. En la fila, la etapa se ve sin su nombre (va en el tooltip) y las etiquetas como puntos de color. «Pausar el bot» ya no está al lado del botón de enviar.
- **Consecuencias:** sin migración. Al 26/11, 36 de las últimas 500 conversaciones tienen nombre real en Work.

## ADR-W240: el reporte de una agenda movida en Google va a la que la reemplazó

- **Fecha:** 26/11/2026 · **Subsistema:** Ficha › Resultado y reporte de triage (`app/api/ficha/escritura.py`, `app/agendas_v2/reagenda.py` `vigente_tras_movidas`) · **Estado:** implementada
- **Contexto:** Dari movió en su Google Calendar la llamada de Fernando Sánchez de las 12:00 a las 10:15. Work la siguió (ADR-W233): cerró la de las 12:00 como «Reagendado» y creó una a las 10:15. Dari tenía abierta la de las 12:00 y la reportó (Show up y pase a Marlon): el reporte pisó la cerrada y la de las 10:15 quedó pendiente, como un duplicado en su tablero.
- **Decisión:** si se reporta (Resultado o triage) una agenda que Work reemplazó por una movida en Google, el reporte se aplica a la que la reemplazó, siguiendo la cadena, mientras esa siga sin reportar. Una reagenda hecha en Work no se redirige: reportar la vieja ahí puede ser una corrección. No hay botón para marcar duplicadas (Kerwin, 26/11: «mejor sin ese botón, arreglemos lo que salga mal»).
- **Qué se pierde:** un reporte que de verdad era para la agenda vieja después de una movida en Google ya no puede caer ahí.
- **Consecuencias:** sin migración. La cadena se lee de `agenda_payload` (`reagenda_de`, `movida_en_google`): solo cubre agendas de Agendas 2.0.

## ADR-W241: «Seguir» de triage es una bandeja que se vacía cada día, y la reagenda sin fecha existe en triage

- **Fecha:** 26/11/2026 · **Subsistema:** Workspace de triage, seguimientos (`app/services/triage_seguir_service.py`, `app/api/triage_seguir.py`, `pages/closer/components/seguirTriage/`, `components/ficha/triage/recorrido.js`) · **Estado:** implementada (mockup `docs/mockups/seguimientos-triage/`, aprobado por Santi)
- **Contexto:** reunión de ventas del 25/11. En «Seguir», Dari veía solo los cobros (que no hace) y sus «lo va a pensar» quedaban detrás de un «ver»; un seguimiento se abría en el resumen del reporte y no en el contacto; cerrar uno en negativo eran 7 pasos y guardaba «Lead Perdido» encima del Show up del triage. En triage, «Reagenda» exigía una fecha: si el lead no la daba, la llamada quedaba en Atrasadas y trababa el reporte, o se marcaba como cancelación. Mario quiere la bandeja de seguimientos en cero cada día.
- **Decisión:** para triage, «Seguir» es una bandeja con tres pestañas: **Hoy** (atrasados y los del día, más los no show y cancelaciones que nunca tuvieron seguimiento), **Esperan fecha** (los que dijeron «te aviso») y **Hechos hoy**, con la cuenta de pendientes hacia cero. Cada fila se resuelve ahí: «No respondió» (siguiente contacto de la cadencia 0, 3 y 7 días; en el último pregunta si se cierra) y «Contestó» con cinco salidas (agendó, pasa a closing, low ticket, más adelante, no le interesa); cada acción se puede deshacer desde el aviso. «No le interesa» cierra el seguimiento con su motivo sin tocar el resultado ni la calificación de la llamada. Closing y low ticket abren la ficha en Resultado (es volver a reportar la llamada). En el reporte de triage, «Reagenda → ¿Dejó una fecha? → No, va a avisar» guarda Reagendado con «Reprogramó sin fecha» y, si el lead dijo un momento, esa fecha aproximada; la tarjeta de Atrasadas tiene la misma acción sin abrir la ficha. La ficha abierta desde un seguimiento arranca en el contacto.
- **Qué se pierde:** para triage, los Show up ya calificados (pasaron al closer o al low ticket) dejan de aparecer como seguimientos derivados: no eran trabajo de triage. La meta de 50 hechos del closer no se muestra a triage. El closer y sus cobros no cambian.
- **Consecuencias:** sin migración: usa las columnas de seguimiento de `Appointment`; «esperan fecha» es `seguimiento_sub` que empieza con «Reprogramó sin fecha». Al estrenarlo, Dari tiene 26 pendientes (13 atrasados, sobre todo low ticket en seguimiento, y 13 no show sin seguimiento). La fila vieja de Seguir dice «de 3» (la cadencia es de 3 contactos; decía «de 4»).

## ADR-W242: una herramienta con pendientes queda fijada en el dock hasta resolverse

- **Fecha:** 26/11/2026 · **Subsistema:** dock y Herramientas (`sesion/fijadas.js`, `pages/comercial/components/DockFijadas.jsx`, `ventanas/BotonHerramientas.jsx`) e Inbox (`app/automatizaciones/api_pendientes.py`) · **Estado:** implementada (mockup `docs/mockups/dock-pendientes/`, aprobado por Santi)
- **Contexto:** una herramienta con algo pendiente (conversaciones sin contestar, avisos sin leer) solo se veía si la persona la había fijado o si abría Herramientas: se podía ignorar. Pedido de Santi a partir de Dari, que no veía su Inbox.
- **Decisión:** Inbox, Avisos, Conflictos, Mis reportes y Playbook, con su cuenta en más de 0, van solos a la isla de fijadas, primero y con un borde; en Herramientas su pin pasa a un candado («Se queda fijada hasta que la resuelvas»). En 0 vuelven a lo que eligió la persona. El Inbox se suma a Herramientas para setters y triage, con la cuenta de sus conversaciones asignadas que esperan respuesta (la misma regla de la bandeja, de los últimos 30 días), que se pide cada minuto.
- **Qué se pierde:** mientras haya pendientes no se puede sacar del dock. Las secciones del Workspace (Confirmar, Reportar, Seguir) no entran: ya muestran su cuenta en el medio del dock.
- **Consecuencias:** sin migración. Nueva ruta `GET /api/inbox/mis-pendientes`. Al estrenarlo, los setters tienen entre 40 y 50 conversaciones esperando y Dari, 3.

## ADR-W243: las aperturas en entrantes del setter las cuenta el Inbox

- **Fecha:** 26/11/2026 · **Subsistema:** reporte del setter (`app/reporte_dia/setter.py`, `setter_detalle.py`) e Inbox (`app/automatizaciones/reporte_inbox.py`) · **Estado:** implementada. Sigue a ADR-W185, que las dejó «A confirmar».
- **Contexto:** desde el 24/11 Elias y Paula trabajan en el Inbox: el 26/11, 227 de 248 mensajes del equipo salieron desde Work con autor, y marcan las fases (dolor, propuesta, link, no lead, in-abrible). Ese mismo día dejaron de cargar las aperturas a mano (0 en entrantes, respuestas vacías), así que el KPI «Respuesta» del reporte quedó en 0. Lo demás ya lo aceptaban tal como lo contaba el Inbox. Comparado contra lo que cargaron a mano del 18 al 23/11, «la primera vez que el equipo le escribe a mano a la conversación, ese día» da las aperturas en el mismo orden (Elias 22 contra 25 y 12 contra 13; Paula 14 contra 13 y 9 contra 8). Las respuestas dan por debajo, porque ellos contaban a todos los que contestaron ese día.
- **Decisión:**
  1. **Aperturas en entrantes**, por canal: conversaciones del setter cuyo primer mensaje manual del equipo (el bot no cuenta) cae ese día. **Respondieron**: de esas, las que el lead contestó después. Pasan de «a mano» a automáticas y corregibles, con su lista «Inbox ›», como los nuevos mensajes.
  2. Con el autor que guarda el Inbox (`ig_mensajes.autor_id`), en aperturas y follow-ups cuentan los mensajes del setter y los que no tienen autor (Kommo o la app de Instagram). Lo que mandó otra persona del equipo desde el Inbox en una conversación del setter deja de contar para él.
  3. Las aperturas en dolor y las bienvenidas siguen a mano: nunca tuvieron otro valor que 0 y el Inbox no tiene cómo distinguirlas.
- **Qué se pierde:** la respuesta a las aperturas queda más baja que la que cargaban a mano (la de antes no es comparable). Corregir el número sigue siendo posible y queda «Corregido · era N».
- **Consecuencias:** sin migración. Los días ya cerrados no cambian; un día cerrado que se edita recalcula con la regla nueva. El formulario viejo (`/public/setter-report/prefill`) no cambia.

## ADR-W244: el dock con tooltip de nombre y descripción, y lo pendiente con aura en vez de borde

- **Fecha:** 26/11/2026 · **Subsistema:** dock (`pages/comercial/components/DockTip.jsx`, `DockFijadas.jsx`, `DockSecciones.jsx`, `comercial.css`, `dock2.css`) e Inbox (`useAltoLibre.js`) · **Estado:** implementada. Sigue a ADR-W242.
- **Contexto:** Mario: los botones del dock solo tenían el `title` del navegador, que se cortaba («esperan tu…»), mientras que Stats del Inbox muestra nombre y una línea que explica qué es. Las fijadas con pendientes llevaban un borde rosa que se veía feo y las separaba de las otras. Y la bandeja del Inbox seguía terminando debajo del dock: el dock entra animado desde abajo y la medición lo encontraba fuera de lugar o todavía sin montar.
- **Decisión:**
  1. Un solo tooltip para todo el dock (`DockTip`): cualquier botón con `data-dock-tip="Nombre|Qué es"` lo muestra arriba de él, en un portal. La descripción sale del catálogo de Herramientas (o de lo que dice la opción: «47 conversaciones esperan tu respuesta»). Lo usan las fijadas, Herramientas y las secciones.
  2. Las fijadas con pendientes ya no llevan borde: un aura suave de su color (Inbox rosa, Avisos ámbar, Playbook verde) que respira despacio, el ícono y el globito de ese color.
  3. `useAltoLibre` lee dónde empieza el dock de su CSS (`bottom` + alto sin transformar), vuelve a medir cada 1,5 s y, si no lo encuentra, igual reserva 112 px abajo.
- **Qué se pierde:** el `title` nativo en esos botones (el lector de pantalla sigue con su `aria-label`).
- **Consecuencias:** sin migración. Los tonos son los de Herramientas (`--herr-*`).

## ADR-W245: contador de espera en vivo, reacción al responder y «Activo / Inactivo» del setter

- **Fecha:** 26/11/2026 · **Subsistema:** Inbox (`conversaciones/Cronometro.jsx`, `reloj.js`, `ReaccionRespuesta.jsx`, `Actividad.jsx`, `Stats.jsx`; `app/automatizaciones/actividad.py`, `api_actividad.py`, `bandeja.py`) · **Estado:** implementada.
- **Contexto:** Mario quiere que la espera se vea correr (minutos y segundos) para dar urgencia, que el setter reciba un festejo al responder rápido y un aviso al tardar, y poder separar la demora de cuando el setter está atendiendo de cuando no.
- **Decisión:**
  1. **Contador** en la fila de la bandeja y en la tarjeta del lead: m:ss (h:mm:ss desde la hora), un anillo que se llena hacia el próximo corte y una aguja que gira cada minuto. Verde hasta 5 min, ámbar hasta 30, rojo y latiendo después. Un solo reloj por segundo para toda la pantalla.
  2. **Al responder** a un lead que esperaba: menos de 5 min, «¡Respondiste en 3:12!» con papelitos; más de 30 min, «Tardaste 42:10… guarda». Entre medio, nada.
  3. **Activo / Inactivo**: un botón en la barra de arriba. Prenderlo abre un rato en `setter_actividad`, apagarlo lo cierra; un rato abierto más de 12 h se cierra solo en ese tope. Stats muestra la mediana propia respondiendo activo e inactivo y el tiempo activo de las últimas 24 h.
- **Qué se pierde:** el chip «49 min» de la espera (lo reemplaza el contador). La demora sigue contándose al setter asignado, no a quien escribió.
- **Consecuencias:** migración `dc9f7bf7cfe1` (tabla `setter_actividad`). Nueva ruta `GET/PUT /api/inbox/actividad`. Lo de antes del 26/11 cuenta como inactivo.

## ADR-W246: la tarjeta del lead con origen arriba, «Transferir» y «Tus números»

- **Fecha:** 26/11/2026 · **Subsistema:** Inbox (`conversaciones/TarjetaLead.jsx`, `Origen.jsx`, `Transferir.jsx`, `MisStats.jsx`, `tarjeta.css`; `bandeja.entrada`, `GET /api/inbox/mis-stats`) · **Estado:** implementada.
- **Contexto:** Mario: la pastilla «Vos» para delegar no se entendía y dejaba pasar a cualquiera; «Anuncios» no decía la palabra clave con que entró el lead; los botones se veían planos; y quería sus números a mano en la columna del lead.
- **Decisión:**
  1. **Origen**, arriba del nombre: el ícono del canal (anuncio, inbound, bienvenida; tocarlo lo cambia) y la palabra clave del recorrido con que entró (`AutEjecucion.clave`). Si no tiene, «Configurar palabra clave» la guarda en la variable `palabra_clave`.
  2. **Transferir** (antes «Delegar»), al lado de No lead e In-abrible: un setter solo ve a los otros setters (Paula → Eli, no a Dari) y triage a triage; la dirección ve a todos y «Sin asignar». `/asignables` manda el rol.
  3. **Tus números**, al pie de la ficha: mediana de respuesta activo e inactivo (24 h), agendas cargadas hoy (en la zona del setter) y promedio diario de 30 días (`Appointment.setter_id`, `created_at`).
  4. Botones con vidrio y aura de su color (Transferir azul, salidas rojo, Adelantar con degradé).
- **Qué se pierde:** ver de un vistazo a quién está asignada (queda en el tooltip de Transferir y en la fila de la bandeja).
- **Consecuencias:** sin migración.

## ADR-W247: un solo «Filtro» arriba, la lista sin filtros a la izquierda y los botones de la derecha en un grupo

- **Fecha:** 26/11/2026 · **Subsistema:** Inbox (`Conversaciones.jsx`, `conversaciones/MacroFiltro.jsx`, `VistasFiltro.jsx`, `ListaCab.jsx`, `barra.css`) y espacio del setter (`SetterEspacioPage.jsx`, `setterEspacio.css`) · **Estado:** implementada. Sigue a ADR-W184.
- **Contexto:** Mario: había dos lugares para filtrar (el desplegable «Míos sin respuesta» arriba y, a la izquierda, «Asignadas a…», el filtro, ordenar y Elegir); la línea «5 conversaciones · por último mensaje · 1 sin leer» era texto plano; Tálamus sobraba (ya está Turnos) y los botones de la derecha iban sueltos.
- **Decisión:**
  1. **Filtro** en la barra de arriba: un botón con el número de conversaciones que deja y un punto por filtro puesto. Adentro, arriba, las vistas en tarjetas (Todos, Míos recientes, Míos sin respuesta, Todos los míos, Sin asignar y las guardadas ★, cada una con su número) y debajo todos los filtros de siempre (cola, canal, etapa, etiqueta, asignado, calificación, fechas) y Guardar. Ordenar y Elegir van pegados al Filtro.
  2. A la izquierda queda solo el buscador. La cabecera de la lista: el número grande, cómo está ordenada, una barrita de las que esperan (verde < 5 min, ámbar 5-30, rojo > 30) y las sin leer latiendo.
  3. Tareas · Avisos · Stats y Links · Turnos · Volver forman una sola cápsula de botones. Sale Tálamus.
- **Qué se pierde:** el desplegable «A quién está asignada» a la vista (queda en el Filtro y en sus vistas) y los chips de filtros guardados arriba de la lista (ahora son vistas del Filtro).
- **Consecuencias:** sin migración. Se borran `FiltrosGuardados.jsx` y `ChipsGuardados.jsx` del Inbox.

## ADR-W248: las bienvenidas del setter las cuenta el Inbox, y lo que empieza el equipo no es un entrante

- **Fecha:** 26/11/2026 · **Subsistema:** reporte del setter (`app/reporte_dia/setter.py`, `setter_detalle.py`) e Inbox (`app/automatizaciones/reporte_inbox.py`) · **Estado:** implementada. Sigue a ADR-W243.
- **Contexto:** Santi pasó la definición: una bienvenida es un nuevo seguidor al que el setter le hace una apertura, o sea una conversación que empieza el setter. Se cargaban a mano y siempre en 0. Instagram no avisa de un seguidor nuevo, pero el Inbox sí sabe quién mandó el primer mensaje. Al revisarlo apareció además que las conversaciones de WhatsApp que empieza el setter (el 26/11, 10 de Elias y 11 de Paula, reactivaciones de gente de las clases) entraban como entrantes de Inbound en cuanto el lead contestaba. La apertura en dolor sigue sin definición (Marlon todavía no está seguro).
- **Decisión:**
  1. Una conversación cuyo primer mensaje es del equipo, a mano (antes que el lead y que el bot), no es un entrante: no suma a nuevos mensajes, cualificados ni aperturas en entrantes. Tampoco las marcadas en el canal Bienvenida.
  2. En Instagram, esas conversaciones son **bienvenidas**: hechas (el primer mensaje del setter cae ese día), respondidas (el lead contestó), aperturas (el setter volvió a escribir después de esa respuesta) y respondieron (el lead contestó a eso). Automáticas, corregibles y con su lista. El bloque pasa a la forma de Seguimientos: enviadas, respondieron y el porcentaje de respuesta.
  3. En WhatsApp no se cuentan en el reporte.
  4. La apertura en dolor sigue a mano; es lo único numérico que queda a mano.
- **Qué se pierde:** el embudo de pasos de las bienvenidas: ahora son dos filas con su respuesta. Las reactivaciones de WhatsApp no aparecen en el reporte. No se puede saber si el seguidor es nuevo: cuenta cualquier conversación de Instagram que empieza el setter.
- **Consecuencias:** sin migración. Los días ya cerrados no cambian.

## ADR-W249: la caja de escribir con Enviar arriba y el menú «/» con íconos y vista previa

- **Fecha:** 26/11/2026 · **Subsistema:** Inbox (`conversaciones/Composer.jsx`, `MenuRayo.jsx`, `composer.css`) · **Estado:** implementada.
- **Contexto:** Mario: Enviar al lado de la caja le quitaba ancho para escribir; «Escribile al lead · Enter envía · / respuestas rápidas» era mucho texto; el anillo azul al escribir y la barra de desplazamiento se veían mal; el menú «/» era una lista de texto difícil de leer (pidió algo como el de Notion).
- **Decisión:**
  1. Enviar (o Guardar, en Nota) va arriba, a la derecha de Chat · Nota · Tarea y las herramientas. La caja queda a todo el ancho, dice «Escribir…», sin anillo azul y con una barra finita.
  2. El menú «/»: secciones con ícono y color (Guía, Variables, Links de agenda, Respuestas rápidas, Audios, Pasos), cada opción con su ícono, el título, el atajo como tecla y la variante (A/B) como chip; a la derecha, la vista previa de la opción bajo el mouse con el texto entero y qué hace.
- **Qué se pierde:** la ayuda «Enter envía» a la vista (queda en el tooltip de Enviar).
- **Consecuencias:** sin migración. También: si una pestaña vieja pide un archivo de una versión anterior después de un deploy, la página se recarga sola una vez (`main.jsx`, `vite:preloadError`); antes el botón de Learnito «no hacía nada».

## ADR-W250: la tarjeta del lead entra entera y con botones sobrios

- **Fecha:** 26/11/2026 · **Subsistema:** Inbox (`conversaciones/TarjetaLead.jsx`, `Origen.jsx`, `Ahora.jsx`, `FichaLead.jsx`, `MisStats.jsx`, `tarjeta.css`) · **Estado:** implementada. Sigue a ADR-W246.
- **Contexto:** Mario: la columna derecha no entraba sin desplazarse y los botones (degradés, brillos, muy redondeados) se veían «de IA», no profesionales.
- **Decisión:** el contador de espera, la ventana y «No requiere» (solo ícono) suben a la fila de la palabra clave; «Tus números» va arriba de Tareas en una fila de cuatro; Transferir, No lead, In-abrible, Adelantar, la etapa y las pastillas pasan a rectángulos de 6-8 px de radio, fondo neutro y el color solo en el ícono.
- **Qué se pierde:** el texto «No requiere» a la vista (queda en el tooltip).
- **Consecuencias:** sin migración.

## 🏛️ ADR-W251: Learnito con sus conversaciones al costado (fijar y renombrar en Work) y calificación con «Enviar»

- **Fecha:** 2026-11-26 · **Subsistema:** Learnito (modal)
- **Contexto:** Mario pidió ver todas las conversaciones con Learnito, abrir una nueva, fijar y renombrar, y un modal más ancho. Al calificar, tocar una cara no confirmaba nada: no se sabía si se había mandado.
- **Decisión:** el modal pasa a 1040 px con un sidebar: «Nueva conversación» arriba y la lista de la Academia (`/learnito/historial`), con las fijadas primero. Tocar una la abre entera (`/learnito/historial/<id>`) y se sigue escribiendo en ella. Fijar y renombrar se guardan en Work (tabla `learnito_conversaciones`: user_id, conversacion_id, titulo, fijada; `PATCH /learnito/historial/<id>`), porque es de la pantalla de cada uno y no cambia el contrato con el cerebro. La calificación se elige con una cara, admite una nota opcional (el `nota` que ya aceptaba `rate`) y se manda con «Enviar»; después queda «Calificación enviada» con «Cambiar».
- **Qué se pierde (nombrado):** el nombre y el pin no viajan a la Academia (en su pantalla se ve el título automático). Debajo de 760 px el sidebar se oculta.
- **Consecuencias:** migración `e7a2c4f6b8d1` (idempotente). Sin cambios en la Academia.

## 🏛️ ADR-W252: Learnito: archivos, borrar conversaciones y un redactor de un solo cuadro

- **Fecha:** 2026-11-26 · **Subsistema:** Learnito (modal)
- **Contexto:** Mario pidió subir archivos y pegar capturas para que Learnito los analice, borrar conversaciones, encontrar fácil el fijar, y ordenar la parte de abajo (el placeholder largo, el micrófono y «Enviar» sueltos, la calificación y el uso apilados). Además, al abrir una conversación del sidebar no se podía bajar.
- **Decisión:** el redactor es un cuadro: arriba las fichas de los archivos, el texto («Preguntale a Learnito…») y abajo adjuntar (clip), la pista «@ nombra · / acciones», dictar y un botón redondo de enviar. Se adjunta con el clip, pegando (Ctrl+V) o arrastrando: imagen, PDF, texto o CSV, hasta 3 de 5 MB (`useAdjuntos.js`); viajan en base64 a la Academia (su ADR-248), que los lee con el modelo. Debajo, en una línea, la calificación y el uso. Cada conversación del sidebar tiene «⋯» con Fijar, Renombrar (también con doble clic) y Borrar (pide un segundo toque); borrar la archiva en la Academia (`DELETE /learnito/historial/<id>`). La lista de mensajes baja con su propio scroll: `scrollIntoView` corría también el modal y después no se podía bajar.
- **Qué se pierde (nombrado):** los archivos no se guardan; al reabrir la conversación queda su nombre, no el archivo. Borrar no libera el uso del mes.
- **Consecuencias:** sin migraciones en Work. Depende del deploy de la Academia con ADR-248.

## 🏛️ ADR-W253: El Learnito del chat lee la conversación y pregunta qué querés

- **Fecha:** 2026-11-26 · **Subsistema:** Inbox (redactor) · Learnito
- **Contexto:** el botón Learnito del chat mandaba siempre la misma pregunta («qué info del programa me sirve», ADR-W150, que pedía no redactar el mensaje) con los últimos 20 mensajes. Mario pidió que primero lea toda la conversación y pregunte qué hace falta: algo puntual, una respuesta o un seguimiento.
- **Decisión:** el botón abre un panel (`LearnitoLead.jsx`) con cuatro opciones (sugerir una respuesta, sugerir un seguimiento, resumir la conversación, qué info sirve) y un campo para preguntar algo de esa conversación. Cada opción va con su `intencion` a `/inbox/conversaciones/<id>/learnito` (`learnito_inbox.INTENCIONES`), que arma la pregunta con lo que se sabe del lead, las notas y hasta 80 mensajes, y abre el modal de Learnito. «Sugerir una respuesta» da dos opciones del próximo mensaje: Mario cambia la regla de ADR-W150 (no redactar); el setter elige, copia o edita.
- **Qué se pierde (nombrado):** un clic más para la pregunta de antes («Qué info me sirve»). La conversación larga cuesta más tokens (Rápido, centavos de centavo).
- **Consecuencias:** sin migraciones. Sin cambios en la Academia.

## ADR-W254: el Filtro del Inbox por secciones, con Rápidos primero y los seguimientos hechos por etapa

- **Fecha:** 26/11/2026 · **Subsistema:** Inbox › Conversaciones (`MacroFiltro.jsx`, `seccionesFiltro.jsx`, `piezasFiltro.jsx`, `VistasFiltro.jsx`, `filtros.js`, `colas.js`, `Fila.jsx`; `app/automatizaciones/seguimientos_hechos.py`, `api.py`, `reporte_inbox.py`) · **Estado:** implementada (mockup `docs/mockups/filtros-inbox/`, aprobado por Santi). Sigue a ADR-W247.
- **Contexto:** los setters querían filtrar por cuántos seguimientos le hicieron a un lead en una etapa («los de Dolor con 2 seguimientos»). El Filtro era una sola columna con todo junto y no sabía nada de los seguimientos ya hechos (solo del que toca por la cadencia).
- **Decisión:**
  1. El panel del Filtro va por **secciones** a la izquierda: Rápidos y guardados, Estado, Etapa del setting, Seguimientos, Quién y de dónde, Fechas y Etiquetas. Debajo del nombre de cada sección se lee lo que tiene elegido, y al lado, cuántos filtros. Dentro de una sección las opciones se suman; entre secciones se cumplen todas. Cada opción dice cuántas conversaciones quedarían con ella puesta.
  2. **Rápidos y guardados** es la primera sección: las tarjetas que estaban arriba del panel, con una línea que dice qué es cada una. Se suman Esperan más de 1 h, Se cierra la ventana, Toca seguimiento, Dolor sin seguimiento y Link sin respuesta; «Míos recientes» pasa a llamarse «Nuevos de hoy». Abajo, los guardados de cada uno.
  3. **Seguimientos**: la etapa no se elige ahí, sale de Etapa del setting (sin etapa, cuentan todos). Primero «Ninguno» o «Al menos uno»; con «Al menos uno» aparecen la cantidad (1, 2, 3, 4 o más) y cuándo fue el último. Además, si contestó el último y «Toca seguimiento ahora».
  4. Un seguimiento hecho es la regla del reporte: un mensaje del equipo después de 12 h sin respuesta, en la fase en que estaba la conversación (sin marca, Conexión). La regla vive en `seguimientos_hechos.py` y la usan la lista y el reporte del setter, así dan lo mismo. La lista trae `seguimientos_hechos` por fase (cuántos, cuándo el último y si lo contestó), y la fila muestra cuántos lleva en las fases filtradas.
  5. «Ayer» pasa a «Desde ayer» (ayer y hoy) y se suma «Esta semana» (los últimos 7 días), en todas las fechas del filtro.
  6. Se suma el filtro de **origen** (Anuncios, Inbound, Bienvenida).
- **Qué se pierde:** «Ayer» solo (sin hoy) ya no existe; se pide con Personalizado. Un filtro guardado con «Ayer» ahora incluye hoy. Los seguimientos de antes del 24/11 casi todos caen en Conversión (las fases no se marcaban), así que filtrar Dolor u Oferta solo encuentra lo de estos días. La etiqueta se elige en su sección, sin subdesplegable.
- **Consecuencias:** sin migración. Lo que mandó otra persona del equipo cuenta en la lista (es lo que vio el lead) y no en el reporte del setter, como antes. Medido en producción: 500 conversaciones en 0,03 s; el reporte de Elias y Paula del 23 al 26/11 da lo mismo que antes del cambio.

## ADR-W255: marcar a mano un mensaje como seguimiento, y el recorrido que lo explica

- **Fecha:** 26/11/2026 · **Subsistema:** Inbox › Conversaciones (`MarcaSeguimiento.jsx`, `Composer.jsx`, `Feed.jsx`; `app/automatizaciones/seguimientos_hechos.py`, `reporte_inbox.py`, `api_escribir.py`, `api_seguimientos.py`, `api.py`), recorrido (`pages/inbox/tour/`, `closer/novedades/Novedades.jsx` y `Recorrido.jsx`) · **Estado:** implementada (mockup `docs/mockups/seguimientos-inbox/`, aprobado por Santi). Sigue a ADR-W254.
- **Contexto:** el equipo pidió una guía de cómo hacer seguimientos y poder marcar los que hace a mano. El Inbox tenía tres piezas que siguen: la cadencia por fase (ADR-W204, cargada pero apagada), el seguimiento programado del reloj (ADR-W148, usado una vez) y la regla de las 12 h que cuenta el filtro y el reporte (ADR-W254). Un mensaje mandado a las 6 h sin respuesta no contaba, y no había cómo decir que sí. Santi pidió no perder ninguna función ni hacer el Inbox «de seguimientos»: solo un lugar para la marca.
- **Decisión:**
  1. Cada mensaje del equipo puede llevar una marca (`ig_mensajes.seguimiento`): `True` es seguimiento, `False` no lo es aunque pasen 12 h, `None` decide la regla de siempre. La regla vive en `seguimientos_hechos.es_seguimiento` y la usan la lista, el filtro y el reporte, así dan lo mismo.
  2. Antes de mandar: una casilla «Seguimiento» al lado de Enviar, solo en modo Chat. Viene tildada sola cuando lo último de la conversación es del equipo y el lead no contesta hace más de 1 h, y dice qué número sería («Seguimiento 2», contando desde la última respuesta del lead, como la cadencia). Tocarla la cambia. Sin tocar y sin sugerir, el mensaje va sin marca. En los mensajes de la Guía que salen de a varios, la marca va solo con el primero.
  3. Después de mandar: al pie de cada mensaje del equipo, «Seguimiento N» si cuenta (tocarlo lo desmarca), o un ícono que aparece al pasar el mouse para marcarlo. `POST /api/inbox/mensajes/<id>/seguimiento`, abierto al setter.
  4. El recorrido: la portada y el recorrido de las Novedades del Workspace (ADR-W218) con una tanda propia para el Inbox, en 6 pasos sobre la pantalla de verdad (la casilla, el pie del mensaje, el reloj, «Toca seguimiento», el Filtro y Stats). Sale a quien abre el Inbox, se aplaza hasta 3 días y después es obligatorio, como allá. Se vuelve a abrir con el «?» al lado de la casilla o con `?tour=1`. `Novedades.jsx` recibe la tanda (`tanda`) y `Recorrido.jsx` las escenas (`Escena`).
- **Qué se pierde:** nada de lo de antes: el reloj, el chip de lo programado, la cadencia y la regla de las 12 h siguen igual. La huella del changelog de closers ya no incluye `Recorrido.jsx`, así un cambio del recorrido para el Inbox no les reabre el changelog; quien ya había terminado la tanda del 25/11 la sigue teniendo vista (`VISTA_ANTERIOR`, solo mientras el contenido no cambie). Un mensaje mandado desde Kommo no se puede marcar antes de mandarlo, solo después.
- **Consecuencias:** migración `f4b6d8a0c2e5` (idempotente): columna `seguimiento` en `ig_mensajes`. El chat trae `seguimiento` (el número) y `marca` por mensaje. Lo marcado entre 1 y 12 h ahora suma en los follow-ups del reporte del setter.

## ADR-W256: en el Workspace del triage, Compartidos, Abandonos, Métricas, Mis datos y Mi cartera pasan a Herramientas

- **Fecha:** 26/11/2026 · **Subsistema:** dock del Workspace (`CloserWorkflowPage.jsx`, `ventanas/navegacionDock.js`, `DockSecciones.jsx`, `sesion/fijadas.js`, `ventanas/catalogoHerramientas.js`, `triage/components/TriageAbandonos.jsx`). Sigue a ADR-W242.
- **Contexto:** el dock del triage tenía nueve secciones: las tres de trabajo (Confirmar, Reportar, Seguir), el Reporte y cinco que se usan de vez en cuando. Santi pidió que Compartidos y Abandonos funcionen como herramientas que aparecen solo cuando hay algo nuevo, y que Métricas, Mis datos y Mi cartera queden ocultas de fábrica.
- **Decisión:**
  1. Una sección puede venir **oculta de fábrica** (`ocultaDeFabrica`). Sale del medio del dock y queda en Herramientas, como cualquier sección oculta. Si la persona la vuelve a mostrar en Editar navegación, queda guardado (`mostrados`) y no se vuelve a ocultar; «Restablecer» la oculta de nuevo.
  2. Para el triage: Compartidos, Abandonos, Métricas, Mis datos y Mi cartera vienen ocultas. En el dock quedan Confirmar, Reportar, Seguir y Reporte.
  3. Una sección oculta puede traer `pendientes`. Con alguno, se comporta como las herramientas con pendientes (ADR-W242): va a la isla de fijadas, primero, con su cuenta, y su pin pasa a candado hasta que llega a 0. Compartidos cuenta los leads compartidos sin leer; Abandonos, los que faltan contactar (últimas 48 h, cada minuto).
  4. En Herramientas: Compartidos y Abandonos van en Pendientes, y las otras tres en Secciones ocultas, cada una con su descripción.
- **Qué se pierde:** el triage ya no ve Métricas, Mis datos y Mi cartera en el dock sin abrir Herramientas, salvo que las vuelva a mostrar. Quien ya había ocultado o mostrado secciones a mano conserva lo suyo. El closer no cambia.
- **Consecuencias:** sin migración ni backend: `/triage/abandonos` ya existía. La configuración del dock suma `mostrados` (viaja a la cuenta con el resto, `dockServidor`).

## ADR-W257: Herramientas del triage, solo con lo suyo

- **Fecha:** 26/11/2026 · **Subsistema:** Herramientas del dock (`DockSecciones.jsx`, `ventanas/herramientas.js`, `ventanas/catalogoHerramientas.js`, `CloserWorkflowPage.jsx`). Sigue a ADR-W256.
- **Contexto:** Herramientas junta lo de la pantalla, lo de la cuenta y lo de todas las pantallas, y al triage le llegaban opciones de otros roles: registrar un pago y declarar una venta (Dari tiene una venta en toda su historia), Pedido a los devs y «Quiero procrastinar», que agarra un seguimiento de closer cuando el triage tiene su propio Seguir. Con eso no encontraba lo propio.
- **Decisión:** para el rol triage salen Registrar un pago, Declarar una venta, Pedido a los devs (`sinRoles` en `herramientas.js`: una herramienta para todos menos esos roles) y Quiero procrastinar. Sin pago ni venta, «Nuevo» solo tenía «Reportar o pedir algo»: no se muestra, y Reportar va suelto en Herramientas › Crear. Quedan Buscar lead, Turnos, Learnito, Inbox, Chat, Leadership, Novedades, los pendientes (Avisos, Mis reportes, Conflictos, Playbook, Compartidos, Abandonos), las secciones ocultas y lo de la cuenta.
- **Qué se pierde:** si un triage alguna vez cierra una venta, la declara desde la ficha del lead o le pide a un closer; no tiene el atajo. Un «Nuevo» que el triage tuviera fijado en el dock deja de dibujarse.
- **Consecuencias:** sin backend. Los demás roles no cambian.

## ADR-W258: dos recorridos nuevos, el del triage y el del Filtro de setters, sobre la misma pieza de Novedades

- **Fecha:** 26/11/2026 · **Subsistema:** recorridos (`closer/novedades/Novedades.jsx`, `closer/tourTriage/TourTriage.jsx`, `inbox/tour/TourFiltros.jsx`, `components/recorrido/EscenaGenerica.jsx`). Sigue a ADR-W255.
- **Contexto:** Santi pidió un recorrido con lo nuevo del triage del 25 y 26/11 (sobre todo Seguir, sin lo que hizo Mario, que ya tiene sus Novedades) y otro del Filtro del Inbox (ADR-W254), que a los setters no se les explicó bien. Los dos con link para mandar.
- **Decisión:**
  1. **Triage** (`/triage/deck?tour=triage`, 8 pasos): Seguir como bandeja (Hoy, Esperan fecha, Hechos hoy), Atrasados primero y la cadencia de 3 contactos, un toque por lead, Deshacer, Reprogramó sin fecha, lo pendiente que se fija solo, el dock más corto con Herramientas propias y los referidos en el Inbox. Sale solo al rol triage, después de las Novedades del Workspace; se reabre en Herramientas › Lo nuevo del triage.
  2. **Filtro** (`/inbox?tour=filtros`, 8 pasos): abre el panel de verdad y va por Rápidos, secciones, Etapa, Seguimientos, Quién y de dónde, Fechas y Guardar. Sale solo a los setters, después del de seguimientos.
  3. La pieza de Novedades suma `valor` (qué valor del parámetro abre esa tanda), `espera(user)` (otra tanda va primero, así no se abren dos juntas) y no abre sola ninguna tanda si el link pide otra. `tandaVista` y `novedadesVistas` dicen si alguien ya terminó una.
  4. `EscenaGenerica`: la escena de un paso armada con datos (ícono, chips, filas, un número, una nota), para no dibujar cada escena a mano.
- **Arreglo de paso:** `abrirNovedades` desde un `onClick` recibía el evento del clic y, desde ADR-W255, lo tomaba como el nombre de la tanda; ahora un argumento que no es texto abre las del Workspace. El texto de ayuda de Seguimientos del Filtro suma «o el que marcaste como seguimiento» (ADR-W255).
- **Qué se pierde:** nada. Quien entra por un link de recorrido no ve ese día otro recorrido pendiente; le sale en la próxima entrada.
- **Consecuencias:** sin backend. El triage puede ver tres recorridos seguidos en días distintos (Novedades, el suyo y, si entra al Inbox, el de seguimientos).

## ADR-W259: el broadcast de cada taller se arma en Planificar, con audiencia etiquetada y recordatorios programados

- **Fecha:** 26/11/2026 · **Subsistema:** WhatsApp propio (`app/whatsapp/taller.py`, `audiencia.py`, `api_taller.py`, `envios.py`, `entrantes.py`; modelos `WaPlanTaller`, `WaPasoTaller` y tres columnas de `WaEnvio`), ventana «Broadcast del taller» (`ventanas/herramientas/broadcastTaller/`), Planificar › Próximos talleres e Inbox (`Canales.jsx`). Mockup: `docs/mockups/broadcast-workshop/` (aprobado por Mario) · **Estado:** implementada
- **Contexto:** los recordatorios de cada taller se mandan a mano (las tareas de ADR-W022 en Leadership) y la herramienta «Broadcast de WhatsApp» (ADR-W229) manda una plantilla por vez a un CSV, un número una sola vez y con un tope de 200 mensajes por día. Mario quiere configurar y programar desde Planificar el broadcast de cada taller, como en ManyChat: ver a cuántos se les puede mandar, cargar una lista con una etiqueta para saber a quién se le mandó (y mandarle otra cosa al mismo grupo), crear y ver las plantillas y armar el flujo de recordatorios. Las respuestas van al Inbox, con WhatsApp separado de Instagram y por broadcast.
- **Decisión:**
  - Cada taller tiene un plan. Su **audiencia** son los contactos `wa:` con la etiqueta del plan («WS 26/11»): cargar un CSV, los que agendaron y no cerraron en un taller (sin venta ni seña) o los de otra etiqueta crea el contacto (sin setter: se asigna cuando responde) y le pone la etiqueta. Un contacto sin mensajes no aparece en el Inbox. Al mandar se descartan, con un interruptor cada uno, los que ya agendaron, los clientes y los alumnos vigentes (por los últimos 8 dígitos del teléfono); las **bajas** (responden «baja» o «stop», etiqueta «Baja WhatsApp») siempre.
  - El **flujo** son pasos: cuándo (al programar, minutos antes o después del inicio, o un día a una hora de Argentina), qué plantilla aprobada y qué va en cada variable ({{1}} nombre, hora, día, Meet, grupo o un texto fijo), a quién (todos, los que no respondieron, los que tocaron un botón, una etiqueta) y a quién no (etiquetas). Las **ramas** son las respuestas por botón de ADR-W234/W236, editables desde el paso. «Programar» deja los pasos en manos del reloj del motor, que en su momento arma la lista y deja un lote en `wa_envios`. Un taller nuevo arranca con la copia del flujo «estándar» (el último guardado como tal).
  - Cada fila de un paso **vence** (antes del taller, a las 6 h o al inicio; después, a las 24 h): un recordatorio que no salió a tiempo no sale. Salen hasta 40 por vuelta (antes 10), primero lo que vence antes.
  - El **tope** del número pasa a contar personas distintas en 24 h, como Meta, y no mensajes del día: el segundo recordatorio a la misma persona no suma. Sigue en 200 (margen sobre 250). Una persona nueva espera si el tope está lleno.
  - «Un número va una sola vez» (ADR-W229) queda solo para el broadcast a mano, y los recordatorios de un taller no cuentan para esa regla.
  - Las plantillas (verlas, crearlas, sus respuestas) pasan a admitir también al director de marketing (`workshop_required`); borrar sigue siendo de admin y operador. Una plantilla nueva puede tener {{1}}, {{2}}, {{3}}… con ejemplos.
  - En el Inbox, la lista tiene Todos · Instagram · WhatsApp a la vista y, en WhatsApp, el broadcast al que respondió cada uno (`broadcast`: la etiqueta del taller o «Broadcast»).
- **Qué se pierde:** un paso que ya salió no se cambia. Las ramas valen para todos los envíos de una plantilla, no por paso (para ramas distintas, otra plantilla). «Tocaron» reconoce el texto del botón desde el primer paso del taller: si dos plantillas tienen un botón igual, cuentan los dos. Con 236 personas y 200 de tope, la bienvenida no le llega a todos el mismo día. La regla de no mandarle a quien ya recibió un broadcast a mano deja de mirar los recordatorios.
- **Consecuencias:** migración `c4e6a8b0d2f3` (idempotente): `wa_planes_taller`, `wa_pasos_taller` y `paso_id`, `parametros` y `vence_en` en `wa_envios`. Las tareas de rituales de ADR-W022 siguen creándose en Leadership: sacarlas queda para cuando el broadcast del taller corra solo.

## ADR-W260: botón con link, opción única y espera en segundos en las respuestas por botón de WhatsApp

- **Fecha:** 27/11/2026 · **Subsistema:** respuestas por botón del broadcast (`app/whatsapp/respuestas.py`, `api_plantillas.py`, modelo `WaPlantillaConfig`, `ventanas/herramientas/broadcastWa/Respuestas.jsx`) · **Estado:** implementada
- **Contexto:** Mario arma el flujo del próximo taller y quiere que un botón abra el link de Drive de un recurso, como en ManyChat. Los botones de una respuesta (ADR-W234) solo contestan en el chat. Con tres botones que llevan a tres caminos, la persona podía recorrer los tres. La espera (ADR-W236) era al instante, 1, 2 o 5 minutos, y 1 minuto es mucho para un «hola» después del toque.
- **Decisión:**
  - Un botón de la respuesta puede **abrir un link**: sale un mensaje `cta_url` de WhatsApp con el texto y ese botón. Va solo (WhatsApp no lo mezcla con botones de respuesta). No pasa por Meta: se manda dentro de la ventana de 24 h que abre el toque.
  - **Opción única** por plantilla (`wa_plantillas_config`): después de elegir un botón de un mensaje (la plantilla de un envío o una de sus respuestas), tocar otro del mismo mensaje no sigue y contesta un texto editable («Ya elegiste «{opcion}» 🙌»). Tocar el mismo otra vez repite su respuesta. La elección queda en las variables del contacto por envío y por mensaje de origen (el `id` de los botones de una respuesta suma el botón de origen). Sin activar, se pueden recorrer todos, como antes.
  - La **espera** se escribe en segundos o minutos (hasta 60 min). Una espera de hasta 90 s la manda un hilo a su hora; el reloj del motor (una vuelta por minuto) queda de respaldo si el proceso se reinicia, y la fila se borra antes de mandar para que no salga dos veces.
- **Qué se pierde:** un mensaje con link no lleva otros botones. La opción única vale para toda la plantilla, no por botón. Los botones de respuestas mandadas antes de este cambio no traen su origen: con opción única cuentan juntos.
- **Consecuencias:** migración `e6a8c0d2f4b5` (idempotente). Endpoint `PUT /api/whatsapp/plantillas/<nombre>/config`. Borrar una plantilla borra también su configuración.
## ADR-W261: al abrir el link de una respuesta de WhatsApp sale otro mensaje, como en ManyChat

- **Fecha:** 27/11/2026 · **Subsistema:** respuestas por botón (`app/whatsapp/respuestas.py`, `links.py`, ruta `GET /api/webhooks/whatsapp/l/<token>`, `WaRespuestaPendiente.cual`, `broadcastWa/Despues.jsx`, `Espera.jsx`) y ramas del flujo de un taller (`broadcastTaller/Flujo.jsx`) · **Estado:** implementada
- **Contexto:** en el flujo del próximo taller, «Darme acceso» manda la guía con un botón con link (ADR-W260). En ManyChat, abrir ese link manda otro mensaje para agregar el evento a Google Calendar. Mario lo intentó con un paso del flujo, pero un paso es un envío programado y pide plantilla. WhatsApp no avisa cuando alguien toca un botón con link. Además, las ramas del flujo decían «Queda para el setter» para un botón que ya tenía respuesta: la lista se pedía una vez y no se enteraba de lo guardado después.
- **Decisión:**
  - El botón con link de una respuesta puede tener **«Cuando abre el link»**: un mensaje con su espera (segundos o minutos) y, si se quiere, su propio botón con link. Con eso activado, el botón no apunta al destino sino a `/api/webhooks/whatsapp/l/<token>` (contacto y regla firmados con la clave de la app): la ruta anota la apertura en el contacto (`variables.links_abiertos`), deja el mensaje (solo la primera vez) y redirige al destino, que sale siempre de la regla. El mensaje con espera queda en `wa_respuestas_pendientes` con `cual='despues'` y sale como una respuesta (hilo para las cortas, reloj de respaldo).
  - Las **ramas** del flujo se ponen al día con lo que se guarda en el editor de respuestas y dicen lo mismo que el editor («Manda el link a los 5 s · al abrirlo, otro mensaje · Etiqueta…»).
  - El editor del paso aclara que un paso va con plantilla y que lo que sale al tocar un botón o abrir un link se arma en las ramas.
- **Qué se pierde:** el link de un botón con «después» muestra la dirección de Work un instante antes de llegar al destino. El mensaje de después sale una sola vez por contacto y regla, aunque abra el link de nuevo. Si alguien reenvía el mensaje, la apertura de otra persona cuenta como la del contacto.
- **Consecuencias:** migración `a8c0e2f4b6d7` (idempotente). La ruta es pública (sin sesión) y solo redirige a links guardados en reglas.
## ADR-W262: el flujo del taller se arma en un lienzo de nodos y cables, como ManyChat

- **Fecha:** 27/11/2026 · **Subsistema:** ventana «Broadcast del taller», pestaña Flujo (`broadcastTaller/Flujo.jsx`, `Lienzo.jsx`, `Nodos.jsx`, `PanelNodo.jsx`, `PasoEditor.jsx`; `broadcastWa/Respuestas.jsx` exporta `Editor` por partes y `OpcionUnica`). Mockup: `docs/mockups/flujo-taller-lienzo/` (aprobado por Mario) · **Estado:** implementada
- **Contexto:** los pasos se veían en una línea horizontal y todo lo de los botones (respuestas, link, mensaje al abrirlo, opción única) se editaba en el panel de la derecha, que crecía hacia abajo con cada botón. Mario quiere ver el flujo en el lienzo, una cosa saliendo de otra, y tocar el nodo que quiere editar.
- **Decisión:** el lienzo pone cada paso en una fila (el siguiente paso, debajo) y lo que sale de él crece hacia la derecha: de cada botón de la plantilla sale un cable a su respuesta, del botón con link un cable verde a «Al abrir el link» y de un botón que «Sigue «X»» un cable a la respuesta de X. Un botón sin respuesta muestra un nodo punteado para armarla. Tocar un nodo (o un botón dentro de él) abre en el panel solo ese nodo: el paso (cuándo, plantilla, a quién, lista de botones y opción única), la respuesta del botón o el mensaje al abrir su link. Los cables se miden del DOM; el lienzo se arrastra y tiene zoom (60–115 %).
- **Qué se pierde:** cambiar de nodo descarta lo que no se guardó en el que se dejó. Las respuestas siguen siendo de la plantilla: si dos pasos usan la misma, sus nodos de respuesta son los mismos y se ven en las dos filas.
- **Consecuencias:** sin migración ni cambios de API. La pestaña Plantillas sigue con la lista de botones de siempre (`Respuestas`, con todo junto).
## ADR-W263: los recorridos se pueden dejar para después, se retoman donde quedaron y tienen un recordatorio fijo

- **Fecha:** 27/11/2026 · **Subsistema:** recorridos de novedades (`closer/novedades/Novedades.jsx`, `Recorrido.jsx`, `Recuerda.jsx`, `novedades.css`), que usan el Workspace de closers y triage y el Inbox (`inbox/tour/`) · **Estado:** implementada
- **Contexto:** en el Inbox, la tarjeta del recorrido de seguimientos se veía rota: el estilo general de la pantalla (`.dc-shell button{background:none;border:0;padding:0}`) le ganaba a los botones, así que «Probalo» quedaba sin borde y pegado a «Siguiente», que perdía su color. Para salir había solo una cruz, que aplazaba sin decirlo. Después de cerrarlo no quedaba nada a la vista que recordara que faltaba terminarlo. Mario pidió además una explicación más clara de los seguimientos.
- **Decisión:**
  - Los estilos de los botones del recorrido se escriben con `:is(.nv-portada, .nv-rec, .nv-probando)` y le ganan al estilo general de cualquier pantalla.
  - Mientras queden días del plazo (ADR-W225), arriba de la tarjeta dice **«Ver después»** en vez de la cruz. La portada también dice «Ver después». Ya visto, vuelve la cruz.
  - El paso donde quedó se guarda (`<clave>_paso`). El recordatorio retoma desde ahí sin pasar por la portada.
  - **Recordatorio:** mientras no lo termine, aparece un botón redondo chiquito con un aro que gira lento (más lleno cuanto más avanzó) y un punto que respira. Va en el lugar que reserva cada pantalla (`data-nv-recuerda`): en el Inbox, el grupo Tareas · Stats; en el Workspace, al lado del título. Al pasar el mouse dice cuántos pasos faltan. Si otra tanda va primero (`espera`), aparece el de esa.
  - Los textos del recorrido de seguimientos se reescribieron: qué es un seguimiento, qué hacer y dónde. Quien ya lo había terminado con los textos de antes no lo vuelve a ver (`anterior`).
- **Qué se pierde:** el plazo de 3 días vuelve a contar para quien lo tenía a medias, porque los textos cambiaron. El recordatorio no aparece en pantallas que no reservan su lugar.
- **Consecuencias:** sin cambios de API. El código del recorrido no entra en la huella (ADR-W255), así que estos cambios no le vuelven a abrir las novedades a nadie.

## ADR-W264: los costados del Inbox se mueven con una manija y tienen aura

- **Fecha:** 27/11/2026 · **Subsistema:** Inbox, vista Conversaciones (`Conversaciones.jsx`, `conversaciones/Tirador.jsx`, `Detalle.jsx`, `ListaCab.jsx`, `sidebar.css`, `inbox.css`) · **Estado:** implementada
- **Contexto:** a Mario le gusta el orden de la lista y de la columna del lead (tarjeta, Estadísticas, Seguimiento), pero quiere un diseño mejor: más motion, un poco menos de texto y más aura. Además, quiere poder mover un poco cada costado a la izquierda o a la derecha.
- **Decisión:**
  - **Manijas:** una en el borde de la lista que da al chat y otra en el de la columna del lead. Aparecen al pasar el mouse por la bandeja; al arrastrarlas crecen y brillan. La lista va de 260 a 440 px (360 de base); la columna del lead, de 260 a 380 (290 de base). Doble clic o Inicio vuelve al ancho de base; las flechas mueven de a 16 px. El ancho se guarda en este navegador (`cv_ancho_izq` y `cv_ancho_der`) y la grilla lo lee de `--cv-izq` y `--cv-der`. En pantallas medianas ese ancho tiene tope (ADR-W263 y su arreglo responsive).
  - **Aura:** humo magenta y violeta que se mueve lento adentro de la lista y de cada panel de la columna del lead, cada uno con su ritmo.
  - **Motion:**
    - El chat elegido tiene una barrita con brillo que crece.
    - Las filas de la lista se corren un poco al pasar el mouse.
    - Los paneles de la columna del lead entran de a uno.
    - Las cifras de Estadísticas se levantan con su color.
  - **Menos texto:** el orden de la lista («por último mensaje») y los atajos de teclado pasan a íconos que lo dicen al pasar el mouse.
- **Qué se pierde:** el orden ya no se lee sin pasar el mouse. El ancho no viaja con la cuenta: en otra compu arranca en el de base.
- **Consecuencias:** sin cambios de API. Con movimiento reducido no hay aura animada ni entradas.

## ADR-W265: la respuesta a un botón pone y saca etiquetas, y el link va junto a otros botones

- **Fecha:** 27/11/2026 · **Subsistema:** respuestas por botón (`app/whatsapp/respuestas.py`, `tags_service.sacar_por_nombre`, `WaRespuestaBoton.etiquetas`/`.quitar`), editor (`broadcastWa/Respuestas.jsx`, `Despues.jsx`) y lienzo del flujo (`broadcastTaller/Nodos.jsx`, `Lienzo.jsx`) · **Estado:** implementada
- **Contexto:** a la misma persona le pueden llegar varios envíos y elegir «Darme acceso» en uno y «Darme de baja» en otro, o al revés. Con una sola etiqueta que se pone, quedaban las dos. En ManyChat cada botón pone una etiqueta y saca la contraria. Además, un botón con link (ADR-W260) iba solo, y en el mensaje con el link de Google Calendar Mario quiere sumar botones que lleven a otros caminos.
- **Decisión:**
  - Cada respuesta tiene **etiquetas que pone y etiquetas que saca** (varias, separadas por coma). Primero saca y después pone; sacar una que no tiene no hace nada. `etiqueta` queda con la primera de las que pone, para lo que ya la leía.
  - Un mensaje puede llevar **un botón con link y hasta 3 de respuesta**, también el que sale al abrir el link. WhatsApp no los mezcla en un mensaje: sale el texto con el link y, justo debajo, un segundo mensaje («👇») con los botones de respuesta. Los botones del mensaje de «al abrir el link» siguen la respuesta de un botón de la plantilla y cuentan como un mensaje aparte para la opción única (origen «<botón>>link»).
  - En el lienzo, la respuesta muestra «+ etiquetas» y «− etiquetas», y de los botones de «Al abrir el link» salen cables a la respuesta que siguen.
- **Qué se pierde:** con link y botones de respuesta, a la persona le llegan dos mensajes y los botones quedan en el segundo, con «👇» como texto. Si el primero falla, el segundo no sale.
- **Consecuencias:** migración `c1e3a5b7d9f2` (idempotente). La API de respuestas acepta `etiquetas` y `quitar` (listas); `etiqueta` sola se sigue aceptando.
## ADR-W266: un paso del flujo del taller puede ser un mensaje común dentro de la ventana de 24 h

- **Fecha:** 27/11/2026 · **Subsistema:** flujo del taller (`app/whatsapp/taller.py`, `envios.py`, `entrantes.py`, `respuestas.con_nombre`; `WaPasoTaller.tipo`/`.mensaje`, `WaEnvio.mensaje`; `broadcastTaller/PasoEditor.jsx`, `Nodos.jsx`) · **Estado:** implementada
- **Contexto:** los recordatorios del taller (5 h antes, 4 h antes, al empezar, después) en ManyChat son mensajes comunes a quien ya interactuó, no plantillas. En Work cada paso exigía una plantilla aprobada. Revisando el flujo del 28/11 aparecieron dos errores: el paso de la plantilla con {{1}} se había guardado sin parámetros (el editor mostraba «Primer nombre» pero no lo guardaba, y Meta habría rechazado cada envío) y el mensaje de «al abrir el link» decía «Listo {{1}}», que en un mensaje común salía literal.
- **Decisión:**
  - Cada paso elige **qué sale**: «Plantilla · fuera de las 24 h» (como hasta ahora) o «Mensaje · dentro de las 24 h»: un texto con {nombre}/{{1}}, {hora}, {fecha}, {meet} y {grupo}, y opcionalmente un botón con link. Al lanzarse, el mensaje solo se manda a quien escribió o tocó un botón en las últimas 24 h; al resto no se le intenta. El cuándo, el a quién y el excluir son los mismos.
  - El mensaje sale como texto (o `cta_url`) y queda en el chat del Inbox. Una respuesta a ese mensaje no cambia cuál es la última plantilla de la persona: los botones de la plantilla que toque después siguen funcionando.
  - Elegir una plantilla con {{1}} guarda «nombre» en esa variable. Al programar, Work lee las plantillas de Meta y completa {{1}} con el nombre si no se eligió, o frena si falta otra variable.
  - En los mensajes que no son plantilla, `{{1}}` vale lo mismo que `{nombre}`.
- **Qué se pierde:** un mensaje común no llega a quien no interactuó en las últimas 24 h, y el número que se ve al armarlo es el de la audiencia, no el de quienes tendrán la ventana abierta en ese momento. Un paso de mensaje no tiene botones de respuesta (para eso, una plantilla).
- **Consecuencias:** migración `e3a5c7d9f1b4` (idempotente). `WaEnvio.plantilla` vale `(mensaje)` para estas filas.
## ADR-W267: «Les escribiste y no contestaron», con los seguimientos contados desde su última respuesta

- **Fecha:** 27/11/2026 · **Subsistema:** Inbox, filtro y seguimientos (`seguimientos_hechos.resumen` y `racha`, `api.listar_conversaciones`, `filtros.js`, `colas.js`, `seccionesFiltro.jsx`, `VistasFiltro.jsx`, `Fila.jsx`, `RachaLead.jsx`, `Stats.jsx`) · **Estado:** implementada
- **Contexto:** Mario quiere encontrar a quienes les escribió y no contestaron, ordenarlos por etapa y ver cuántos seguimientos van. Los seguimientos del filtro (ADR-W254) cuentan toda la historia por fase. Así, un lead que contestó un seguimiento viejo pero no el último aparecía «con un seguimiento» aunque al último mensaje no se le hubiera hecho ninguno. También quiere ver en el lead cuándo fue el último mensaje (hoy, ayer, hace N días) y el promedio de seguimientos por lead.
- **Decisión:**
  - **Racha:** por conversación, lo que le escribió el equipo (sin el bot) desde la última respuesta del lead: `{n, desde, ultimo}`. `n` son los seguimientos desde esa respuesta, con la misma regla de siempre (marcado, o más de 12 h sin respuesta). El primer mensaje no cuenta: es el que espera respuesta. Si lo último es del lead, no hay racha. La lista la trae en `racha` y se calcula en la misma lectura de mensajes que `seguimientos_hechos`.
  - **Filtro:** `sinResp` puede valer todos, sin seguimiento, 1, 2 o 3 o más. Va en la sección Seguimientos y en dos Rápidos: «Les escribiste» y «Sin seguimiento», los dos tuyos y ordenados por etapa.
  - **Órdenes nuevos:** «Sin respuesta» (tu último mensaje más viejo primero) y «Seguimientos» (menos primero).
  - **Fila:** muestra los seguimientos de la racha y hace cuánto fue tu último mensaje (rojo si no hay ninguno). Sin racha sigue la marca de antes.
  - **Tarjeta del lead:** hace cuánto le escribiste, en qué seguimiento vas («Segundo seguimiento», con puntitos) y el total de seguimientos de la conversación. Sale de los mensajes del chat.
  - **Stats:** muestra de tus conversaciones cuántas no contestaron, cuántas no tienen seguimiento, el promedio de seguimientos por lead (desde su última respuesta y en toda la conversación) y una barra por cantidad.
  - **Caja de escribir:** Enviar es un botón redondo con la flecha, así todo entra en una línea. Si el chat es angosto, Learnito y Seguimiento quedan solo con su ícono.
- **Qué se pierde:** la racha cuenta los mensajes del equipo sin mirar qué setter los mandó. Las Stats miran solo las conversaciones cargadas en la lista (hasta 500 por vez).
- **Consecuencias:** sin migración. `por_fase` sigue igual por encima, ahora sobre `resumen`.

## ADR-W268: cada setter ve solo sus seguimientos

- **Fecha:** 27/11/2026 · **Subsistema:** Inbox, seguimientos (`seguimientos_hechos.resumen`, `api.listar_conversaciones`, `RachaLead.jsx`) · **Estado:** implementada
- **Contexto:** con ADR-W267, la racha y los seguimientos de la lista contaban los mensajes de cualquiera del equipo. Mario: «en el perfil de Eli tiene que aparecer solamente lo de Eli; en el de Paula, lo de Paula. Cada quien gestiona sus propios seguimientos».
- **Decisión:**
  - Si quien mira es setter, la racha, los seguimientos por fase (filtro, fila y Stats) y la franja de la tarjeta del lead cuentan solo sus mensajes y los sin autor (Kommo, la app de Instagram). Es la regla del reporte del setter.
  - Los mensajes de otro setter no existen para ese cálculo: no abren racha ni cortan la cuenta de 12 h.
  - Quien no es setter (admin, manager) sigue viendo los de todo el equipo.
  - El chat trae `autor_id` en cada mensaje para que la tarjeta haga la misma cuenta que el servidor.
- **Qué se pierde:**
  - Un mensaje sin autor cuenta para cualquier setter que mire esa conversación.
  - Las etiquetas «Seguimiento N» de los mensajes del chat siguen numerando a todo el equipo.
- **Consecuencias:** sin migración.

## ADR-W269: seguimientos solo para quien todavía puede agendar, con su tiempo y sus cifras

- **Fecha:** 27/11/2026 · **Subsistema:** Inbox, seguimientos (`colas.esperaSeguimiento`, `RachaLead.jsx`, `MisStats.jsx`, `seguimientos_hechos.del_setter`, `/inbox/mis-stats`) · **Estado:** implementada
- **Contexto:** Mario, sobre «Les escribiste y no contestaron» (ADR-W267/W268):
  - Los que ya agendaron no hacen falta; solo cuentan los que todavía pueden agendar.
  - En el lead quiere ver cuánto lleva sin contestar y cuánto tiempo queda para el seguimiento.
  - En Estadísticas quiere los seguimientos de hoy y el promedio.
- **Decisión:**
  - **Quiénes entran:** el filtro, la marca de la fila y las Stats de seguimientos dejan afuera Confirmación (ya agendó) y las salidas (No lead, In-abrible). Link queda: todavía puede agendar. En esas etapas, la tarjeta muestra solo el total.
  - **Tarjeta del lead:** «hace» cuánto no contesta, en minutos, horas o días, y cuánto queda para escribirle antes de que se cierre la ventana de Instagram o WhatsApp. Si la ventana ya se cerró, lo dice en rojo.
  - **Estadísticas:** «Seguim. hoy» y «Seguim. por día» (promedio de los 30 días anteriores; al pasar el mouse, cuántos por lead). Salen de las conversaciones asignadas al setter, con sus mensajes y los sin autor, la base del reporte. Se guardan 5 minutos por setter.
- **Qué se pierde:** el promedio por día mira las conversaciones asignadas hoy: si un lead cambió de setter, sus seguimientos viejos cuentan para quien lo tiene ahora (solo los sin autor o los propios). La cifra de hoy puede tardar hasta 5 minutos en moverse.
- **Consecuencias:** sin migración.

## ADR-W270: el flujo del taller se desactiva entero o paso por paso

- **Fecha:** 27/11/2026 · **Subsistema:** flujo del taller (`app/whatsapp/taller.py` `activar_paso`, `POST /api/whatsapp/talleres/<id>/pasos/<p>/estado`; `broadcastTaller/Flujo.jsx`, `PasoEditor.jsx`, `Nodos.jsx`) · **Estado:** implementada
- **Contexto:** Mario quiere poder frenar el broadcast de un taller si decide no mandarlo. «Pausar» existía pero solo aparecía cuando todos los pasos estaban programados, y no había forma de frenar uno solo.
- **Decisión:** «Desactivar todo» aparece siempre que haya algo programado y devuelve los programados a desactivado. Cada paso tiene su interruptor «Activo / Desactivado» en su panel: activarlo hace las mismas revisiones que «Programar» (plantilla o mensaje, variables, hora del taller). En el lienzo, un paso sin programar se ve «Desactivado» en lugar de «Borrador».
- **Qué se pierde:** un paso con cambios sin guardar no se puede activar hasta guardar el flujo.
- **Consecuencias:** sin migración.
## ADR-W271: a cada uno se le escribe con su nombre de WhatsApp, y sin nombre el texto se acomoda

- **Fecha:** 27/11/2026 · **Subsistema:** WhatsApp (`audiencia.nombre_de`, `entrantes._contacto`, `respuestas.con_nombre`, `envios._primer_nombre`, `taller.lanzar`) · **Estado:** implementada
- **Contexto:** en la prueba del flujo del 28/11 los mensajes decían «Prueba», el nombre con que se había cargado el número. Los CSV de los talleres traen solo teléfonos (y quizá una etiqueta), no nombres. Mario quiere que se use el nombre del perfil de WhatsApp y, si no hay, que el mensaje vaya sin nombre. Sin nombre, «{nombre}, en 5 horas…» salía «, en 5 horas…» y una plantilla con {{1}} decía «Hola hola,».
- **Decisión:** el nombre de un contacto es el de su perfil de WhatsApp (`variables.nombre_whatsapp`, se guarda y se actualiza con cada mensaje que manda) y, si todavía no escribió, el de la carga. Sin ninguno, en los mensajes comunes y las respuestas el nombre se saca y el texto se acomoda («En 5 horas…», «Hola, …»). Una plantilla no acepta una variable vacía: su {{1}} sin nombre va «👋» («Hola 👋, cómo va?»).
- **Qué se pierde:** el primer mensaje (la plantilla) nunca tiene el nombre de WhatsApp, porque la persona todavía no escribió: para que no lleve «👋», la plantilla tiene que estar escrita sin {{1}}. Un nombre de perfil raro (emojis, un negocio) sale tal cual.
- **Consecuencias:** sin migración.
## ADR-W272: los botones de un paso de mensaje común funcionan como los de una plantilla

- **Fecha:** 27/11/2026 · **Subsistema:** flujo del taller (`app/whatsapp/taller.py` `_validar_mensaje`/`_sincronizar_link`, `respuestas.partes_de_paso`, `envios._mandar_uno`, `api_plantillas._botones_de`; `broadcastTaller/PasoEditor.jsx`, `Lienzo.jsx`, `Nodos.jsx`, `PanelNodo.jsx`, `Flujo.jsx`) · **Estado:** implementada
- **Contexto:** un paso de mensaje común (ADR-W266) solo podía llevar un botón con link, sin nada después. Mario quiere que, al poner un botón en un paso, pueda decidir qué pasa cuando la persona lo toca, igual que con los botones de una plantilla. En el camino se armó un nodo aparte «Cuando agenda» (disparado por la reserva de Agendas 2.0); Mario pidió lo más simple y no se subió.
- **Decisión:** un paso de mensaje común lleva, además del botón con link, hasta 3 botones de respuesta. Lo que pasa al tocarlos son reglas de respuesta como las de una plantilla, guardadas con la clave `paso:<id>` (mismo editor, mismas ramas en el lienzo, opción única propia). El link del paso también es una regla (`paso:<id>` / `__link__`), así tiene su «al abrir el link» con el mismo editor y la misma ruta de Work. Link y botones de respuesta salen en dos mensajes seguidos. El origen de esos botones es el paso, así su opción única no se mezcla con la de la plantilla.
- **Qué se pierde:** un paso nuevo tiene que guardarse antes de armar lo que pasa al tocar sus botones (sus reglas necesitan su id). Las reglas de un paso borrado quedan sin usar.
- **Consecuencias:** sin migración.
## ADR-W273: Talent sigue a la búsqueda elegida en todas sus secciones y la ficha de Closer se lee como documento

- **Fecha:** 2026-11-27 · **Subsistema:** Learnation Talent (`HiringDashboardPage`, `components/closers/InboxCloser.jsx`, `components/closers/FichaCloser.jsx`, `HiringCandidateModal.dimensionesPanel`).
- **Contexto:** Mario y Marlon revisan closers. Analyze, Winners y Stats mostraban solo Asistentes aunque el Inbox estuviera en Closers, y la ficha de Closer heredaba la de Asistente: tarjetas por sección que no entraban, Archivos repetía el video y la llamada de la cabecera, los botones se veían apagados (index.css fuerza peso regular en botones fuera de unas pocas cajas) y el pie quedaba debajo del dock.
- **Decisión:** el desplegable Asistentes / Closers va al lado del título en Inbox, Analyze, Winners y Stats y manda en las cuatro. Con Closers: Analyze por veredicto (Seleccionadas, Reserva, A decidir, Descartadas; Antiguas suma las archivadas), Winners (En prueba, Baja) y Stats de Postulaciones. La ficha de Closer pasa a dos zonas: las respuestas abiertas en acordeón a la izquierda y, a la derecha, el score con su desglose, los datos medibles y las decisiones fijas abajo en baldosas de color. Ninguna ficha de Talent va debajo del dock (`RESERVA_DOCK`).
- **Qué se pierde:** la ficha de Closer deja de verse igual que la de Asistente; la sección Archivos desaparece (video y llamada siguen en la cabecera).
- **Consecuencias:** la sección Closers del dock sigue como estaba. Los pesos de la ficha de Closer se fuerzan con `:is(#id, …)` para ganarle al reset global.

## ADR-W274 · Inbox: cerrar varias conversaciones juntas (leídas o «No requieren respuesta»)
- **Estado:** aceptada · 27/11/2026
- **Contexto:** en la reunión el equipo pidió cerrar o marcar del todo los chats inactivos o sin leer. «No requiere respuesta» (ADR-W235) y «leído» se hacían de a una conversación, y a los setters les quedaban decenas esperando que no pedían nada.
- **Decisión:** la barra de «Elegir» (la de etiquetar varias) suma «Todas» (las que deja el filtro), «Leídas» y «No requieren». `POST /api/inbox/conversaciones/masivo {contactos, accion: leido|resuelta}`, hasta 500, también para el setter. «No requieren» además las deja leídas y anota el evento en cada chat. Vale hasta que el lead vuelva a escribir, como la de a una.
- **Qué se pierde:** nada; no hay un «cerrar» definitivo: si el lead escribe, vuelve a la espera.
- **Consecuencias:** se elige con el Filtro (por ejemplo, «Esperan respuesta» de hace más de 7 días) y se cierran de un toque. Lo del audio mandado desde la app de Instagram no necesitó cambio: los ecos de audio se guardan desde el 16/10 y no queda ninguna conversación esperando por eso.

## ADR-W275: «Pedir actualización» en la ficha, para quien confirma (Dari), con audio dictado

- **Fecha:** 2026-11-27 · **Subsistema:** Ficha › Confirmación y avisos (`app/models/update_request.py`, `app/services/pedido_actualizacion_service.py`, `app/api/ficha/pedidos.py`, `GET /api/avisos/urgentes`; `components/ficha/pedidos/`, `CentroDeAvisos.jsx`) · **Estado:** implementado.
- **Contexto:** desde el 27/11/2026 Dari confirma todas las sesiones (las de los closers y las de triage). Mario necesita pedirle cómo viene una sesión sin salir de la ficha y ver ahí mismo la respuesta.
- **Decisión:** arriba de la pestaña Confirmación, «Pedir actualización» abre una caja con texto opcional y micrófono. Grabar deja el audio y, a la vez, lo escribe con el dictado del navegador (Web Speech API, como Learnito). El pedido va a la persona activa con rol triage que se llama Dari, o a todo triage si no la encuentra, con un aviso obligatorio `pedido_actualizacion`. Ella responde (texto y/o audio) desde la misma tarjeta y quien pidió recibe `respuesta_actualizacion`. Los dos avisos, además de la campanita, salen en un toast a los 15 s como mucho (`/api/avisos/urgentes`, solo los del último día), y tocarlo abre la ficha en Confirmación. La tarjeta se refresca cada 20 s con la ficha abierta, y abrirla marca leídos esos avisos. Un pedido tiene una sola respuesta: para seguir, otro pedido. Los audios (hasta 8 MB, 5 min) viven en la base, como `AudioClip`.
- **Qué se pierde:** no se transcribe en el servidor: en Safari y Firefox el audio se graba igual, pero sin texto. A quién va el pedido se resuelve por nombre: si cambia quien confirma, hay que cambiar `NOMBRE_CONFIRMA`.
- **Consecuencias:** tabla `update_requests` (migración `b8d2f4a6c1e7`). Quien tiene rol triage no ve el botón de pedir; responde quien recibió el pedido, cualquiera de triage o un admin.

## ADR-W276: toda Momentum se reporta como alumno (cómo quedó, cortar acceso) y no cuenta en show up ni closing

- **Fecha:** 2026-11-27 · **Subsistema:** Ficha › Resultado (`arbolResultado.preguntas.js`, `arbolResultado.momentum.js`, `arbolResultado.payload.js`, `tabs/AccesoMomentum.jsx`), `momentum_reporte`, `momentum_academia`, `momentum_acceso`, métricas (`ComercialService.totales_agendas`, `bloque_closers`, `comercial_llamadas`, `manual.tipo_de_llamada` y los tableros del closer) · **Estado:** implementado. Cambia ADR-W129.
- **Contexto:** solo las Momentum agendadas desde la Academia se reconocían como tales. Las del link `momentum-sessions` y las manuales iban por el árbol de venta, con la pregunta del decisor, y todas contaban en el show up y el closing aunque son otro funnel (alumnos). Mario definió la estructura.
- **Decisión:** es Momentum toda agenda cuyo origen contiene «momentum». Arriba del reporte se ve el acceso del alumno: cuántos días le quedan o hace cuánto venció (su suscripción; sin ella, ingreso + 4 meses). Asistió → «¿Cómo quedó?»: Pagó (venta), Plan de cuotas, Lo está pensando (objeción y seguimiento) o No pagó (objeción y después Seguimiento o Cortar acceso). No asistió → Seguimiento, Reagendar (fecha y hora) o Cortar acceso. Canceló → Seguimiento o Cortar acceso. Reagenda → fecha nueva. Cortar acceso pide el motivo (mínimo 10 caracteres) y, con el reporte ya guardado, hace vencer hoy el acceso (`ficha_academia.quitar`); si la Academia no lo deja, el reporte queda y se avisa. Sin decisor: ya no se marca «con decisor» sin preguntar. A la Academia, «No pagó» con seguimiento viaja como `pensando`; solo cortar el acceso es `no_sigue`. En los números, las Momentum siguen contando como agenda, pero no en show up, asistencias, ventas por llamada, presentaciones ni close rate.
- **Qué se pierde:** la pregunta «¿Sigue en el programa?» / «¿Hace el upsell?» se reemplaza por «¿Cómo quedó?»; «No asistió» y «Canceló» de una Momentum ya no ofrecen descartar el lead ni marcar No Lead. Los close rate históricos bajan o suben un poco al sacar las Momentum.
- **Consecuencias:** sin migración. `totales_agendas` suma la cuenta `momentum`.

## ADR-W277: «Antiguos» de Closers como una pestaña con filtro combinable y CSV

- **Fecha:** 2026-11-27 · **Subsistema:** Talent › Closers (`components/closers/ControlesAntiguos.jsx`, `MenuAntiguos.jsx`, `AntiguosCloser.jsx`, `lib/antiguos.js`) · **Estado:** implementado. Amplía ADR-W193.
- **Contexto:** Mario usa «Antiguos» para armar a quién volver a escribirle. Las pestañas por estado dejaban ver uno a la vez y no servían para sacar a quien ya volvió a postular, no terminó o no dejó WhatsApp.
- **Decisión:** «Antiguos» es una sola pestaña que entra y sale. Adentro, un filtro combinable: estados (ninguno marcado = todos), sacar repostulados / incompletos / sin WhatsApp / sin video, y cierre mínimo (20, 30, 50 %). Repostulado = su email o los últimos 8 dígitos de su WhatsApp aparecen en otra postulación más nueva (activa o archivada); `dedupe_key` no sirve porque se vacía al archivar. El filtro se guarda en `localStorage`. «CSV» baja la lista visible (con la búsqueda), separada por comas y con BOM para que Excel lea los acentos.
- **Qué se pierde:** el conteo por estado ya no está siempre a la vista: está en el menú del filtro.
- **Consecuencias:** sin cambios de backend; todo sale de `filtro=archivadas`.
## ADR-W278: Learnation Marketing (el artifact de claude.ai) dentro de Work, en /ops/dashboard

- **Fecha:** 2026-11-27 · **Subsistema:** Learnation Marketing (`app/marketing_app/`, `app/models/marketing_app.py`, migración `c7e1a9d3b5f2`; `frontend/src/pages/operations/marketing/PanelMarketing.jsx`, `OperadorEspacioPage.jsx`) · **Estado:** implementado.
- **Contexto:** Learnation Marketing (Copywriting, Grabación, Edición, Testeo y Publicar en Meta) vivía como artifact de claude.ai, con su base, Learnito y los conectores Meta Ads, Google Drive y Learnation Work de cada uno. Mario lo pidió completo dentro de Work, para él, Marlon, Santi y Kerwin.
- **Decisión:** el HTML del artifact va tal cual (`pagina.html`, solo cambian el link «copiar link» y el aviso de sesión) en un iframe `srcdoc` de la sección «Marketing» del dock de `/ops/dashboard`. `puente.js` le da el mismo `window.claude.use()` que tenía en claude.ai, atendido por Work: `db` (tabla `marketing_app_docs`, misma semántica de set/update/delete; los `onSnapshot` miran cada 2,5 s), `assets` (`marketing_app_assets`, servidos en `/_blob/<id>`), `sample` (Learnito con `ClaudeService`, función `learnation_marketing`; las herramientas de la página corren en el navegador), `downloads`, `user` y `mcp`. Los conectores: «Learnation Work» llama directo a `publicacion_metricas_service`; «Google Drive» usa una autorización aparte (`drive_marketing`, scope `drive`, ver `google_aparte.py`); «Meta Ads MCP» va por la Graph API con `META_ADS_WRITE_TOKEN` (o `META_ADS_TOKEN` para leer) y contesta con la misma forma que el conector. La base del artifact se exportó el 27/11/2026 (`semilla.json`: 31 creativos, 157 piezas, 247 anuncios, 14 criterios, 25 historias) y la migración la carga si la tabla está vacía. Entran por mail (`acceso.py`, más `MARKETING_APP_EMAILS`), no por rol; quien no es operador ni admin ve solo esa sección.
- **Qué se pierde:** el borrador del Administrador de anuncios no existe en la Graph API: «pausado = borrador» (decisión de Mario). La campaña, sus conjuntos y anuncios se crean en Meta en PAUSA y «Publicar» los activa; lo que la página lee como borrador sale de un registro propio (`__meta_borradores`) con lo mandado a Meta. «Descartar borrador» no existe (se borra en el Administrador). Con el scope `drive` Work puede renombrar y mover también los videos que subieron los editores: el artifact hacía una copia porque el conector no podía. Lo que se edite en el artifact de claude.ai después de la exportación no pasa solo a Work.
- **Consecuencias:** sin `META_ADS_WRITE_TOKEN` con `ads_management` sobre la cuenta publicitaria, Testeo lee pero Publicar falla con el mensaje de Meta. Sin la cuenta de Drive conectada, Links y Preparar videos piden conectarla con un link firmado (`/google/drive_marketing/conectar/<firma>`). `/api/auth/me` y el login devuelven `marketing_app`.

## ADR-W279 · Broadcast de WhatsApp a mano: se saltean los que agendaron o son clientes
- **Estado:** aceptada · 27/11/2026
- **Contexto:** para seguir con la lista de los 3.153 que pasaron por los grupos viejos del taller, el pedido fue no repetir a nadie ya contactado: ni a quien recibió un broadcast ni a quien agendó, comprara o no. La herramienta a mano (ADR-W229) solo salteaba a quien ya recibió uno y a los alumnos vigentes.
- **Decisión:** el CSV también saltea por defecto a los que agendaron alguna vez o son clientes, con los mismos grupos que el broadcast del taller (`audiencia.grupos_descartables`, por los últimos 8 dígitos). Se ve en la lectura de la lista («N agendaron o son clientes (se saltean) · Incluirlos») y se apaga con «Incluirlos», como los alumnos. `sin_agendados` en `/envios/revisar` y `/envios`.
- **Qué se pierde:** un broadcast que apunta justo a los agendados (los no cerrados) tiene que tocar «Incluirlos».
- **Consecuencias:** de la lista de 3.153 quedan 2.484 para mandar (352 repetidos, 91 ya recibieron, 211 agendaron, 15 clientes); a 199 por día por el tope del número.

## ADR-W280: el formulario de Closer se edita desde Talent › Forms

- **Fecha:** 2026-11-27 · **Subsistema:** Talent › Forms y Closers (`app/services/hiring_forms_closer.py`, `hiring_forms.py`, `app/api/hiring_forms.py`, `app/api/public/job_applications.py`, `components/forms/`, institute-site `formulario/` y `vacante/`) · **Estado:** implementado. Amplía ADR-W193.
- **Contexto:** los formularios de Asistente se editan en Forms y la página los lee de Work; el de Closer tenía las preguntas y la fecha de cierre fijas en el HTML de institute-site, y cambiar algo era editar código y subirlo por FTP. Mario lo quiere en Forms, conectado igual que los otros.
- **Decisión:** `HiringForm.puesto` ('asistente' | 'closer'). Hay un solo formulario de Closer, sin slug, que se crea solo (activo, con las 21 preguntas que tenía la página y el cierre de la reapertura). El editor le ofrece los tipos que dibuja /formulario/ (más `pais` y `porcentaje`, propios de esa página) y no le muestra excluyentes ni puntaje por pregunta: su score sigue siendo Clarity sobre las columnas. `GET /api/public/closer-form` da las preguntas prendidas y el cierre; la página las adapta a su forma (condiciones `si`, links, países) y, si Work no responde, usa las que trae escritas. `JobApplication` suma `form_id` y `respuestas_extra` para las preguntas nuevas. Apagar el formulario muestra la búsqueda cerrada.
- **Qué se pierde:** el de Closer no se duplica ni se borra, y su link no se cambia. Una pregunta original apagada deja su columna vacía (Clarity la cuenta como sin respuesta).
- **Consecuencias:** migración `d4f6a8c0e2b1`. Lo que la página no sabe dibujar (número, dinero, bienvenida) no se ofrece para Closer.

## ADR-W281 · Ventana de Instagram de 24 h hasta que Meta apruebe Human Agent
- **Fecha:** 2026-11-27 · **Subsistema:** Inbox (`app/automatizaciones/escribir.py`, `seguimientos.py`, `api.py`; `frontend/src/pages/inbox/conversaciones/ventana.js`, `colas.js`, `Indicadores.jsx`, `Composer.jsx`) · **Estado:** implementado.
- **Contexto:** en la reunión con Paula y Elías (27/11) los seguimientos de más de 24 h fallaban con «para usar esta etiqueta la app tiene que ser revisada y aprobada». Work manda con `HUMAN_AGENT` entre 24 h y 7 días (ADR-W146), pero la app «Learnation Inbox-IG» nunca pasó la App Review: el 14/10 se salteó porque somos desarrolladores directos, y eso alcanza para recibir y escribir dentro de las 24 h, no para la etiqueta. El Inbox prometía 7 días («quedan 5 días») y Meta rechazaba.
- **Decisión:** la variable `IG_HUMAN_AGENT` (apagada) dice si Meta aprobó la función. Apagada, la ventana de Work es de 24 h: pasadas, `escribir.ventana` da `'instagram'`, el mensaje no se intenta y la caja dice «Mandalo desde Instagram y marcalo como seguimiento» con el link `ig.me/m/<usuario>`. El anillo, la cola «Se cierra la ventana» (aviso a las 3 h) y el orden por cierre cuentan 24 h. No se programa un seguimiento para después del cierre. La bandeja recibe `human_agent` y el front ajusta todo. Si Meta rechaza la etiqueta con la variable prendida, sale el mismo aviso.
- **Qué se pierde:** hasta la aprobación, el tercer o cuarto seguimiento se manda desde la app de Instagram (el eco entra al chat y se marca ahí).
- **Consecuencias:** con la aprobación de Human Agent (App Review de `instagram_business_manage_messages` + Human Agent) se pone `IG_HUMAN_AGENT=1` en Railway y vuelven los 7 días sin tocar código.

## ADR-W282 · Los seguimientos programados salen solo dentro de las 24 h
- **Fecha:** 2026-11-27 · **Subsistema:** Inbox (`app/automatizaciones/seguimientos.py`, `escribir.py`; `frontend/src/pages/inbox/conversaciones/Seguimientos.jsx`) · **Estado:** implementado.
- **Contexto:** al preparar la App Review de Human Agent (ADR-W281): Meta permite `HUMAN_AGENT` solo para una persona que contesta a mano. Un seguimiento programado lo escribe una persona, pero sale solo a la hora elegida: con la etiqueta, Meta lo puede leer como automatización, que es la causa más común de rechazo y de restricciones a la cuenta. El modal ofrecía 24 h, 2 y 3 días, todo fuera de las 24 h.
- **Decisión:** un seguimiento programado tiene que salir dentro de las 24 h del último mensaje del lead, y nunca lleva `HUMAN_AGENT` (`escribir.enviar(a_mano=False)`). El modal ofrece 1, 3, 6, 12 y 18 h, solo las que caen antes del cierre (con 15 min de margen). Pasadas las 24 h escribe la persona en el momento, con la etiqueta una vez aprobada.
- **Qué se pierde:** programar «si no responde en 2 días». Para eso queda el aviso «Toca seguimiento» de la cadencia de la fase, que la persona manda a mano.
- **Consecuencias:** lo que ya estaba programado para después de las 24 h queda en «No salió» con el motivo.
## ADR-W283 · Un seguimiento programado pasadas las 24 h avisa y lo manda la persona con un clic
- **Fecha:** 2026-11-27 · **Subsistema:** Inbox (`app/automatizaciones/seguimientos.py`, `api_seguimientos.py`; `frontend/src/pages/inbox/conversaciones/Seguimientos.jsx`, `Composer.jsx`, `Fila.jsx`) · **Estado:** implementado. Reemplaza el «Qué se pierde» de ADR-W282.
- **Contexto:** ADR-W282 dejó programar solo dentro de las 24 h, porque un mensaje que sale solo no puede llevar `HUMAN_AGENT`. Los setters programan seguimientos a 2 o 3 días («Holaa, ¿pudiste ver el mensaje?») y perdían esa comodidad.
- **Decisión:** se vuelve a poder programar hasta los 7 días (WhatsApp, solo dentro de las 24 h). Si a la hora elegida no pasaron 24 h desde el último mensaje del lead, sale solo como antes. Si pasaron, no sale: queda como aviso (`estado = aviso`, sin `cadencia`, con su `ciclo`), entra en el filtro «Toca seguimiento» y en la caja aparece con su texto y «Mandar». «Mandar» (`POST /inbox/seguimientos/<id>/mandar`) lo manda la persona en ese momento, con `HUMAN_AGENT` si está aprobada, y lo marca como seguimiento. Sin la aprobación, en vez de «Mandar» va el link al chat de Instagram. El aviso se va si el lead responde o si alguien del equipo le escribe.
- **Qué se pierde:** pasadas las 24 h hay que tocar «Mandar»; no sale de noche ni sin nadie en la bandeja.
- **Consecuencias:** `seguimientos.avisos` devuelve el porqué de cada aviso (la cadencia o quién lo programó), y la fila lo muestra en el tooltip.
## ADR-W284 · Broadcast de WhatsApp a mano: los números del equipo se saltean
- **Estado:** aceptada · 27/11/2026
- **Contexto:** Jean Carlo (closer) recibió la plantilla reactivación C del broadcast a la lista de los grupos viejos del taller: el equipo también estaba en esos grupos. Fue un solo mensaje, no doble, pero no le tenía que llegar.
- **Decisión:** el CSV saltea por defecto los números de las cuentas de Work (`users.two_chat_number`, por los últimos 8 dígitos). «Incluirlos (prueba)» los suma, para la prueba con el equipo que se hace antes de cada broadcast. `sin_equipo` en `/envios/revisar` y `/envios`.
- **Qué se pierde:** la prueba con el equipo necesita un toque más.
- **Consecuencias:** solo cubre a quien cargó su WhatsApp en Work (12 cuentas); un número personal distinto del cargado no se reconoce.

## ADR-W285 · Las novedades vistas se guardan en la cuenta y una tanda vista no vuelve
- **Fecha:** 2026-11-28 · **Subsistema:** Novedades y recorridos (`frontend/src/pages/closer/novedades/vistasCuenta.js`, `Novedades.jsx`; `frontend/src/sesion/dockServidor.js`, `versionNueva.js`; `frontend/src/contexts/AuthContext.jsx`; `app/api/auth.py`) · **Estado:** implementado. Cambia ADR-W222 (la huella ya no reabre).
- **Contexto:** a Dari le seguía saliendo el recorrido de setters que ya había visto, y a Eli no le salía el changelog que sí aparecía simulándolo. Lo visto, el aplazo y el paso vivían solo en el navegador: otra compu, otro navegador o el celular empezaban de cero, y simulando se leía el navegador de quien simula. Además cualquier retoque de un texto cambiaba la huella y reabría la tanda a quien ya la había terminado. Y `dock_prefs` solo llegaba con el login: otra compu seguía con lo de ese día. Una pestaña abierta desde antes de un deploy seguía con el código viejo, sin el changelog nuevo.
- **Decisión:** lo visto, los aplazos y el paso donde quedó van a la cuenta como una parte más del dock (`dock_prefs.novedades`). Al juntar la cuenta y el navegador no se pierde nada: lo visto se suma, el plazo de 3 días cuenta desde la primera vez y el paso es el más avanzado. Una tanda vista es su VERSION (no la huella): cambiar un texto no la reabre; para mostrar algo nuevo a todos se cambia VERSION. `/auth/me` devuelve `dock_prefs` y la sesión guardada se actualiza con cada guardado. Simulando se lee la cuenta de la persona y no se guarda nada. Sigue siendo obligatoria hasta el último paso. Una pestaña vieja se recarga sola cuando hay versión nueva: al volver a la pestaña o tras 10 minutos sin tocar nada, nunca con algo escrito en el campo activo.
- **Qué se pierde:** un retoque de texto ya no se le muestra a quien terminó la tanda.
- **Consecuencias:** lo que cada uno ya había visto en su navegador se sube a la cuenta la primera vez que entra.

## ADR-W286 · Seguimientos de Instagram pasadas las 24 h: con un toque, antes del cierre y camino a Human Agent
- **Fecha:** 2026-11-28 · **Subsistema:** Inbox (`app/automatizaciones/token_ig.py`, `api_instagram.py`, `seguimientos.py`, `api_seguimientos.py`, `motor.py` `_eco`, `servicio.py` `tick`, `transporte.py`; `frontend/src/pages/inbox/ConexionInstagram.jsx`, `conversaciones/PorInstagram.jsx`, `Seguimientos.jsx`, `Composer.jsx`, `Conversaciones.jsx`) · **Estado:** implementado. Sigue a ADR-W281 y ADR-W283.
- **Contexto:** pasadas 24 h desde el último mensaje del lead, Meta solo deja escribirle a una persona con `HUMAN_AGENT`, y eso necesita la App Review. Sin la aprobación, el segundo seguimiento (y cualquiera después de las 24 h) había que hacerlo entrando a Instagram lead por lead. A la App Review le faltaba el botón «Conectar Instagram», y el token de `IG_ACCESS_TOKEN` vence a los 60 días sin que nadie lo renueve (se cortaba todo el Inbox).
- **Decisión:**
  - **Seguimiento por Instagram con un toque:** con la ventana cerrada, «Copiar y abrir Instagram» copia lo escrito en la caja (o el texto del «Toca seguimiento») y abre el chat del lead en la app. Queda anotado (`AutSeguimiento` en estado `instagram`, sin migración): cuando llega el eco de ese mensaje en los 45 minutos siguientes, queda marcado como seguimiento y a nombre de quien lo abrió, y se cierra el «Toca seguimiento» de ese silencio. «Siguiente» pasa a la conversación de abajo en la lista del filtro puesto.
  - **Antes del cierre:** al programar un seguimiento, la opción por defecto sale sola 23 h 30 min después del último mensaje del lead, el último momento en que todavía se puede sin Human Agent.
  - **Token y Conectar Instagram:** el token vive en `integrations` (`instagram_token`) y, si no hay, se usa `IG_ACCESS_TOKEN`. El reloj del motor lo renueva cada 7 días (si falla, reintenta en 6 h y deja el motivo). «Conectar Instagram» en la cabecera del Inbox (admin, operador y dirección comercial) hace el login con Instagram y guarda el token largo. La vuelta es `/api/inbox-publico/instagram/vuelta` (o `IG_REDIRECT_URI`) y quien la pidió viaja firmado en `state`.
- **Qué se pierde:** nada de lo de antes. Lo que salga desde Instagram sin pasar por el botón no queda a nombre de nadie (cuenta igual por la regla de las 12 h).
- **Consecuencias:** hay que cargar la URL de vuelta en la app de Meta (Instagram › Configuración de la API › Login empresarial) para que «Conectar Instagram» funcione. Con Human Agent aprobado (`IG_HUMAN_AGENT=1`) el botón de Instagram deja de aparecer y vuelve «Mandar» desde Work.

## ADR-W287 · El Inbox muestra si el lead vino de Lead Magnet o de Direct Sale
- **Fecha:** 2026-11-28 · **Subsistema:** Inbox (`app/automatizaciones/bandeja.py` `funnels`, `api.py`; `frontend/src/pages/inbox/conversaciones/Funnel.jsx`, `Origen.jsx`, `Fila.jsx`, `tarjeta.css`) · **Estado:** implementado.
- **Contexto:** los anuncios de setting van en campañas de dos funnels: «Lead Magnet | Gral», «Lead Magnet | US» y «Direct Sale | Gral». El setter veía la palabra clave (p. ej. RETENER) pero no de qué funnel venía el lead, y el de venta directa llega con más intención: conviene verlo de un vistazo para priorizar y calibrar la conversación.
- **Decisión:** el funnel sale del nombre de la campaña de Meta (`MetaAnuncio.campana`, de la sincronización) del anuncio de la entrada más nueva que trajo `meta_ad_id`: «direct sale» o «venta directa» → `direct`; «lead magnet» → `lead_magnet`; otro nombre, nada. Una consulta para toda la bandeja (`bandeja.funnels`) y el dato va en cada fila (`funnel`) y en `entrada.funnel` de la conversación. En la tarjeta, una pastilla «Direct Sale» (cálida, con un punto que respira) o «Lead Magnet» (fría) al lado de la palabra clave; en la lista, «DS» o «LM» en mini al lado del examen, con el nombre completo en el tooltip.
- **Qué se pierde:** nada.
- **Consecuencias:** sin anuncio (orgánico, inbound, WhatsApp, un DM sin la referencia del anuncio) no sale nada. Si una campaña nueva no dice «Lead Magnet» ni «Direct Sale» en el nombre, tampoco: el funnel depende de cómo se nombran las campañas.

## ADR-W288 · Las novedades son obligatorias desde la primera vez
- **Fecha:** 2026-11-28 · **Subsistema:** Novedades y recorridos (`frontend/src/pages/closer/novedades/Novedades.jsx`) · **Estado:** implementado. Reemplaza el plazo de 3 días de ADR-W225.
- **Contexto:** a Eli (setter) no le salían los recorridos del Inbox aunque simulándolo sí aparecían. Con «Ver después» la tanda quedaba oculta hasta el día siguiente, durante 3 días; la simulación no guarda ese aplazo, por eso ahí salía. Mario: «que aparezca sí o sí».
- **Decisión:** sin plazo. Una tanda sin terminar se abre al entrar y es obligatoria hasta el último paso: sin «Ver después», cruz ni Esc. Los aplazos que ya había se ignoran. Ya vista (ADR-W285) no vuelve, y desde Herramientas › Novedades se puede reabrir y cerrar.
- **Qué se pierde:** posponerla para otro momento del día.

## ADR-W289 · Los WhatsApp internos al equipo salen por la API propia; Whatchimp queda de respaldo
- **Estado:** aceptada · 28/11/2026
- **Contexto:** el 27/11 Whatchimp rechazó el aviso de la agenda #7294 («Bot owner account is disabled»): no le llegó a Mario ni a Dari (triage), y con eso caen todos los avisos de agenda y los recordatorios de seguimiento.
- **Decisión:** el aviso de agenda (closer, copia al triage, Academia y la prueba de Configuración) y el recordatorio de seguimiento salen primero por la Cloud API propia, con dos plantillas de utilidad: `aviso_agenda` (las mismas 8 variables que la 414407 de Whatchimp) y `recordatorio_seguimiento` (4). Si la API propia falla, se prueba Whatchimp; si fallan los dos, el error lleva los dos motivos. Código: `app/whatsapp/avisos_equipo.py`, llamado desde `whatchimp_service`.
- **Qué se pierde:** los avisos salen del mismo número que el broadcast (+54 9 387 547-2662): si Meta le baja la calidad o lo bloquea por el broadcast, también caen los avisos.
- **Consecuencias:** hasta que Meta apruebe las dos plantillas, la API propia falla y se usa Whatchimp (hoy caído). Cuando haya un segundo número en la API propia, los avisos internos pasan a ese.

## ADR-W290 · Closers: cada revisor ve su propio Inbox y los votos distintos van a «A decidir»
- **Fecha:** 2026-11-28 · **Subsistema:** Hiring › Closers (`app/models/job_application.py` `veredicto`, `app/api/job_applications.py`; `frontend/src/pages/admin/hiring/components/closers/FichaCloser.jsx`) · **Estado:** implementado. Cambia la regla de votos de ADR-W193.
- **Contexto:** el veredicto era uno solo para todos: alcanzaba con que Mario votara para que la postulación saliera del Inbox de Marlon y apareciera en Seleccionadas o Reserva, aunque Marlon no hubiera analizado ninguna. Además, preseleccionar contra reserva contaba como preseleccionada sin pasar por «A decidir».
- **Decisión:** el veredicto se calcula para quien mira. Lo que un revisor no votó está en SU Inbox, aunque otro ya lo haya votado. Con votos iguales va a esa pestaña; con cualquier diferencia (también preseleccionar contra reserva), a «A decidir». Ahí decide Mario: en su ficha los botones resuelven (`resolucion` `preseleccionada`, `en_reserva` o `descartado`) en vez de votar, se ven los votos de todos, y tocar la resolución puesta la deshace. El rol `hiring_closers` sigue votando, pero no puede poner ni sacar esas resoluciones (403). «En prueba» y «Baja» se ven igual para todos.
- **Qué se pierde:** la preselección ya no gana sola contra una reserva.
- **Consecuencias:** a Marlon le aparecen en el Inbox todas las que no votó. Lo que hoy está en Seleccionadas con un voto `pre` y otro `res` pasa a «A decidir». Las estadísticas y el resumen de revisores siguen con el veredicto de todos los votos.

## ADR-W291 · Inbox: la lista no salta cuando escribe el equipo
- **Fecha:** 2026-11-28 · **Subsistema:** Inbox › Conversaciones (`frontend/src/pages/inbox/conversaciones/ordenEstable.js`, `Conversaciones.jsx`) · **Estado:** implementado
- **Contexto:** en la reunión con los setters del 27/11, Paula y Elías contaron que al mandar un seguimiento la conversación salta arriba de todo (el orden por último mensaje toma el mensaje propio). Recorriendo 20 seguimientos seguidos, se pierden.
- **Decisión:** mientras no cambien el filtro, el orden o la búsqueda, lo que ya estaba en la lista mantiene su lugar. Solo se reacomoda lo que entra nuevo y lo que tiene un mensaje nuevo del lead, y va donde lo ubica el orden elegido. Lo que deja de cumplir el filtro sale igual que antes.
- **Qué se pierde:** mientras no se toque el filtro, el orden en pantalla puede quedar desfasado del orden real (por ejemplo, por espera). Se reordena todo al cambiar el filtro, el orden o la búsqueda, o al recargar la página.
- **Consecuencias:** ↑↓ y «Siguiente» recorren la lista en el orden que se ve.

## ADR-W292 · Inbox: abrir el chat no lo marca leído; el pendiente queda hasta que alguien contesta
- **Fecha:** 2026-11-28 · **Subsistema:** Inbox › Conversaciones (`frontend/src/pages/inbox/conversaciones/Detalle.jsx`, `app/automatizaciones/api_trabajo.py`) · **Estado:** implementado
- **Contexto:** en la reunión con los setters del 27/11, Elías contó que, al abrir un chat para mirarlo, el pendiente (el número de sin leer) desaparece aunque nadie haya contestado, y después se le pierde. Lo que importa es si se le contestó, no si se leyó.
- **Decisión:** abrir la conversación ya no la marca como leída. El número se va cuando le escribe alguien del equipo o el bot (eso ya lo calculaba `progreso._sin_leer`), con «No requiere respuesta» (ahora también la marca leída) o con «Marcar leídas» de Elegir.
- **Qué se pierde:** «Sin leer» ya no separa lo que nadie miró de lo que se miró y quedó sin contestar. El título de la pestaña y el filtro «Sin leer» cuentan las dos cosas.
- **Consecuencias:** el endpoint `POST /conversaciones/<id>/leido` queda en la API, pero la pantalla ya no lo llama.

## ADR-W293: en el embudo de Marketing, «Ventas» son las personas del show up que compraron

- **Fecha:** 2026-11-28 · **Subsistema:** Marketing › Todos (embudo normalizado, tarjeta Show → venta), `fuentes_service.ventas_de_asistentes`, `marketing_formulas` (`pct_show_venta`), `fuentes_registros_service` (listas `ventas_asistieron` y `ventas_fuera`) · **Estado:** implementado.
- **Contexto:** Setting, 22–28/11 por fecha de alta, mostraba 5 ventas de 4 asistencias (125%). Las ventas eran todos los pagos de venta nueva del período, por fecha de pago, y el show up, las agendas creadas en el período. Fernanda Nova, Ale Lagla y Tania Chavarro pagaron esa semana, pero habían agendado el 19, 20 y 21/11: sus ventas entraban y su asistencia no.
- **Decisión:** el paso Ventas del embudo y el «Show → venta» dividen las personas del show up de la fuente (misma base, alta o reunión) que tienen un pago de venta nueva en el período por los que asistieron. Se cruzan por persona y, en reunión, también por cliente. El resto de las ventas va debajo, como «+N ventas fuera de este show up», con su lista. Para eso `num` de `FORMULAS` acepta una lista, como `den`. Con un segmento elegido no se parte y vuelve a la cuenta anterior.
- **Qué se pierde:** el porcentaje ya no cuenta las ventas de llamadas de otros períodos, ni las de alguien cuya llamada fue de otra fuente. Esas siguen en el total de Ventas, el New Cash, el costo por venta y el ROAS, que no cambian.
- **Consecuencias:** sin migración. Producción, Setting 22–28/11: por alta, 2 de 4 (50%) y +3 fuera; por reunión, 4 de 10 (40%) y +1 fuera (Tania: su llamada es de Workshop). Noviembre, Setting 4 de 40 (10%) y +3; Workshop 2 de 17 (11,8%).

## ADR-W294 · Inbox: el buscador «#texto» muestra lo encontrado, sin tildes, y abre el chat en ese mensaje
- **Fecha:** 2026-11-28 · **Subsistema:** Inbox › Conversaciones (`app/automatizaciones/busqueda.py`, `api.py`; `frontend/src/pages/inbox/Conversaciones.jsx`, `conversaciones/Fila.jsx`, `conversaciones/Feed.jsx`) · **Estado:** implementado
- **Contexto:** en la reunión con los setters del 27/11, Paula y Elías contaron que «#palabra» no anda. Lo usan para encontrar una devolución que ya dieron (por ejemplo, «resúmenes») y copiarla. El servidor sí encontraba los chats, pero el filtro de la bandeja (por defecto, «Esperan respuesta» y asignadas a mí) los escondía. Además, la búsqueda distinguía tildes: «resumenes» no encontraba «resúmenes».
- **Decisión:** mientras hay algo en el buscador, la lista muestra todo lo que encontró, sin los filtros de la bandeja (con un aviso arriba). La búsqueda no distingue tildes ni mayúsculas, ni por nombre ni por «#texto». Con «#texto», la fila muestra el último mensaje del equipo que coincide, en lugar del último mensaje. Al abrir el chat, baja hasta ese mensaje, lo resalta y ofrece «Copiar».
- **Qué se pierde:** no se puede buscar dentro de un filtro (por ejemplo, solo mis asignadas). `%` y `_` en lo buscado funcionan como comodines.
- **Consecuencias:** en producción, «resumen» pasa de 133 a 164 chats. La búsqueda sigue solo en lo que escribió el equipo, no el lead.

## ADR-W295 · WhatsApp pasadas las 24 h: el setter manda una plantilla de seguimiento desde el chat
- **Fecha:** 2026-11-28 · **Subsistema:** Inbox (`app/whatsapp/plantilla_inbox.py`, `app/automatizaciones/api_escribir.py`; `frontend/src/pages/inbox/conversaciones/PorPlantilla.jsx`, `Composer.jsx`) · **Estado:** implementado.
- **Contexto:** Elías (setter) no podía seguir con una lead de WhatsApp que había avanzado: pasadas 24 h desde el último mensaje del lead, WhatsApp solo deja escribir con una plantilla aprobada, y el chat del Inbox no tenía forma de mandarla (solo el broadcast). La caja decía «solo con una plantilla» y no ofrecía nada.
- **Decisión:** con la ventana cerrada en WhatsApp, al lado del aviso aparece «Mandar plantilla». Abre las plantillas aprobadas que se llaman `seguimiento_…`, de texto y con a lo sumo `{{1}}`, que sale con el primer nombre del lead. Sale del número del Inbox a nombre de quien la manda (`POST /inbox/conversaciones/<id>/plantilla`), queda en el chat con su texto y lleva la casilla Seguimiento como cualquier mensaje. Las de campaña (reactivación, Black Friday, referidos) no aparecen: son del broadcast.
- **Qué se pierde:** nada. Cada plantilla se paga por mensaje entregado, y una plantilla nueva tarda lo que tarde Meta en aprobarla.
- **Consecuencias:** para sumar una al chat basta con crearla en Meta con el prefijo `seguimiento_`, sin tocar código. No cambia nada en Instagram: ahí sigue «Abrir Instagram» hasta que se apruebe Human Agent (ADR-W286).

## ADR-W296 · Human Agent solo para algunos usuarios, para la App Review en producción
- **Fecha:** 2026-11-30 · **Subsistema:** Inbox (`app/automatizaciones/escribir.py`, `api.py`) · **Estado:** implementado. Sigue a ADR-W281 y ADR-W286.
- **Contexto:** revisando la App Review de Human Agent (Resultad-OS del 28/11) apareció un problema: con `IG_HUMAN_AGENT` apagada, el revisor de Meta ve «Copiar y abrir Instagram» pasadas las 24 h y nunca ve la función que pedimos. Grabar en el servidor de prueba tampoco sirve: los mensajes de Instagram solo le llegan a producción. Prender `IG_HUMAN_AGENT` en producción antes de la aprobación haría que a todos los setters se les rechace el envío.
- **Decisión:** `IG_HUMAN_AGENT_USUARIOS` (ids de usuario de Work separados por coma) prende la ventana de 7 días solo para esos usuarios: el del revisor y quien graba. La bandeja le avisa al frontend con `human_agent` según quién mira, y el envío usa la etiqueta solo si lo manda a mano uno de ellos. `IG_HUMAN_AGENT=1` sigue prendiéndola para todos.
- **Qué se pierde:** nada para los setters: sin la variable, todo sigue igual.
- **Consecuencias:** sin migración. Con la aprobación de Meta se pone `IG_HUMAN_AGENT=1` y se borra `IG_HUMAN_AGENT_USUARIOS`. Guía actualizada en `docs/meta_app_review_human_agent.md`.

## ADR-W297 · Los WhatsApp al equipo salen solo por la API propia: se saca Whatchimp
- **Fecha:** 2026-11-30 · **Subsistema:** Avisos al equipo (`app/whatsapp/avisos_equipo.py`; se borra `app/services/whatchimp_service.py`) · **Estado:** implementado. Sigue a ADR-W289.
- **Contexto:** en el Resultad-OS del 28/11 Mario pidió cancelar Whatchimp: con las plantillas propias ya no hace falta. Meta aprobó `aviso_agenda`, `aviso_seguimiento` y `recordatorio_seguimiento`, y Whatchimp quedaba solo de respaldo. Además Whatchimp cambia de plataforma el 30/11, y su API vieja podía dejar de andar.
- **Decisión:** el aviso de agenda nueva, la copia al triage, el aviso de sesión de la Academia, el mensaje de prueba del número y el recordatorio de seguimiento salen solo por la Cloud API propia. `AvisoDeAgenda` y `recordatorio_seguimiento` viven en `avisos_equipo`, y los números se normalizan con `whatsapp.cliente.normalizar`.
- **Qué se pierde:** el respaldo. Si la API propia falla, el aviso no sale: queda en el log, como antes cuando fallaban los dos.
- **Consecuencias:** se puede cancelar la suscripción de Whatchimp y borrar `WHATCHIMP_API_KEY` de Railway. Un número inválido (menos de 8 o más de 15 dígitos) se rechaza igual que antes.

## ADR-W298 · La venta que cierra en otra agenda cuenta para el setter que agendó a la persona
- **Fecha:** 2026-11-30 · **Subsistema:** Dashboard comercial, tablero de setters (`app/services/cierre_posterior.py`, `ComercialService.generadas`) · **Estado:** implementado.
- **Contexto:** el director comercial no veía en el tablero de Paula la venta de Tania Chavarro. Paula la agendó el 18/11, Tania no se presentó, volvió a agendar sola por el workshop el 21/11 y compró en esa llamada. La agenda de Paula quedaba «pendiente» y su noviembre no contaba esa venta, aunque Ingresos por fuente ya le daba el cobro. Se decidió que la venta es de quien agendó a la persona.
- **Decisión:** en «Agendas generadas», si la fila del setter no cerró y la persona tiene una llamada posterior sin setter (workshop, VSL, landing, directa) con venta o seña, creada hasta 60 días después (`REAGENDA_DIAS`, la misma vuelta del lead de ADR-W115), la fila toma el resultado de esa llamada: cuenta en asistieron, ventas y cierre. La agenda sigue siendo la del setter y `cierre_en` dice en qué llamada compró. Una llamada posterior de otro setter no entra: esa venta ya le cuenta a quien la generó.
- **Qué se pierde:** la misma venta cuenta en el tablero del setter y en la fuente de la agenda que cerró (Workshop, en Marketing), así que los dos tableros no se pueden sumar entre sí. El show up del setter incluye una asistencia a una llamada que él no reservó.
- **Consecuencias:** sin migración. De julio a noviembre de 2026 cambia una sola fila: Paula en noviembre pasa de 1 a 2 ventas, de 16 a 17 asistieron, show up de 47,1% a 50,0% y cierre de 6,2% a 11,8%; el equipo, de 5 a 6 ventas. Lo leen todas las pantallas que usan `generadas` (Analizar, Variabilidad, Revisar, Segmentos, reporte del día). Queda abierto, aparte: Ingresos por fuente compara la hora local del pago con la hora UTC de la agenda, y por eso le dio este cobro a Paula; con las dos en el mismo reloj se lo daría al workshop.

## ADR-W299 · Editor de flujos nuevo: lienzo por macroetapas, de la palabra clave a la llamada
- **Fecha:** 2026-11-30 · **Subsistema:** Inbox › Flujos (mockup `docs/mockups/flujos-v2/`) · **Estado:** propuesta. Proyecto P204 de Leadership («Embudos que configuran los setters»).
- **Contexto:** hoy el flujo del bot (grafo de `AutFlujo`), la guía del setter y los seguimientos de cada fase (`guia_setting_versiones`) se editan en pantallas distintas. Los setters no ven el proceso entero, cada campaña aparece como un disparador aparte, y una caja se repite por cada saludo o recurso. El objetivo de P204 es que los setters cambien tiempos, textos y disparadores sin ayuda.
- **Decisión:** una sola pantalla, con columnas por etapa agrupadas en macroetapas: Apertura; Dolor (Conexión, Dolor, Consecuencia); Preagenda (Compromiso, Propuesta); Agenda (Link, Confirmación, Llamada).
  - **Disparador:** uno solo, con las palabras activas de todas las campañas del flujo y los canales mensaje directo, respuesta a historia y comentario (con su respuesta pública). La campaña queda como variable (`{campaña}`, `{origen}`, `{palabra}`).
  - **Seguimientos:** pasan a ser un pie estándar en cada caja que espera respuesta («Si no contesta»), con plantillas compartidas.
  - **Eventos especiales:** cancelar, reprogramar, pagar y pedir que no le escriban viven fuera del camino. Cortan el flujo donde esté el lead.
  - **Detección con Thalamus:** reservó, descalificado, no show y completada son salidas de cajas «Detecta en Thalamus».
  - **Barra:** un desplegable con «Ver» (una macroetapa, que muestra solo esas columnas) y «Resaltar» (tipos de caja), más íconos para eventos, Learnito, historial y vista previa.
  - **Antes de publicar:** una revisión avisa de la ventana de 24 h, variables fuera de lugar, palabras que chocan con otro flujo y cajas sin salida.
  - **Fuente de cada parte:** la Apertura sale del grafo de cada flujo. Dolor, Preagenda y Agenda salen de la guía del embudo, que comparten todos los flujos que apuntan a él. No se fusionan las dos estructuras.
  - **Aprobaciones:** siguen como están (`AutPropuesta`, `GuiaPropuesta`), y admin y setter ven la misma pantalla.
  - **Etapas nuevas:** una etapa agregada aparece como columna nueva en el reporte de los setters.
  - **Cruce chat ↔ agenda:** el link de agenda lleva un código del chat; sin él, se cruza por usuario de Instagram, como hoy.
  - **Recordatorios de la llamada:** salen por WhatsApp con plantilla aprobada.
  - **Learnito:** chat para consultar o editar el flujo (propone y se confirma) y respuesta por franja. En la franja solo se eligen las etapas y los horarios; qué responde lo define el equipo técnico.
  - **Primera entrega:** editor, revisión e historial. Agenda automática y Learnito, después.
- **Qué se pierde:** el editor de React Flow por posición libre: las cajas se ubican solas por etapa. Una etapa nueva deja columnas vacías en las semanas anteriores del reporte.
- **Consecuencias:** las fases de Conversión, hoy fijas en `fases.py`, pasan a `aut_embudos.fases`. Hay que validarlo con Mario y Marlon (tarea T1554) antes de implementar (T1555 y T1556).

## ADR-W300 · Learnito de Work: Opus, topes del doble y el rendimiento de los anuncios como habilidad
- **Fecha:** 2026-11-30 · **Subsistema:** Learnito (`app/services/habilidad_anuncios.py`, `habilidades.py`; en la Academia, `config/learnito.php` y `StaffAssistant`)
- **Contexto:** Mario preguntó «los mejores anuncios corriendo, por costo por resultado en setting» y Learnito respondió «No pude armar un plan». El costo por resultado cruza dos fuentes (gasto de Meta ÷ leads o agendas) y el motor mide una por plan; el plan lo armaba Rápido y, sin plan, el cerebro cortaba. Mario pidió además «potencia»: Opus en Work.
- **Decisión:**
  - Habilidad `rendimiento_anuncios(dias, orden, solo_activos)`: lee `anuncios_service.tablero` (las mismas cuentas del tablero de Marketing) y lista los anuncios de Setting con gasto, del mejor al peor por costo por agenda, CPL, costo por calificado, costo por venta, ROAS o gasto. Solo admin y dirección de Marketing, como el tablero.
  - En la Academia: Work responde y arma el plan de sus Investigaciones con Potente (Opus 5.5); topes de Work del doble (mes US$ 40, persona US$ 16, conversación US$ 1). Una Investigación sin plan sigue como Pregunta con todas las herramientas.
- **Qué se pierde:** cada respuesta de Work cuesta unas 2 veces lo de Equilibrado; el presupuesto global del equipo (US$ 60) no cambió, y desde su 80 % todo vuelve a Rápido.
- **Consecuencias:** sin migración. Paridad en `docs/MODELO/LEARNITO.md` §8 (potencia y topes por sistema).

## ADR-W301 · Editor de flujos por macroetapas: primera entrega (implementa ADR-W299)
- **Fecha:** 2026-11-30 · **Subsistema:** Inbox › Embudos (`app/automatizaciones/embudos.py`, `revision.py`, `api_lienzo.py`; `frontend/src/pages/inbox/embudos/Embudos.jsx`, `embudos/lienzo/`) · **Estado:** implementado. Implementa la primera entrega de ADR-W299.
- **Contexto:** ADR-W299 dejó el diseño. La primera entrega es el editor, la revisión antes de publicar y el historial. La agenda automática, los eventos especiales, agregar etapas y Learnito quedan para después.
- **Decisión:**
  - **Macroetapas:** `aut_embudos.grupos` (`[{id, nombre, fases}]`). Vacío, Conversión usa Apertura / Dolor (Conexión, Dolor, Consecuencia) / Preagenda (Compromiso, Propuesta) / Agenda (Link, Confirmación); los demás embudos, un solo grupo. Se cambian por `PUT /embudos/<slug>` y tienen que tomar todas las fases, una vez y en orden.
  - **Lienzo:** la sección Embudos pasa a ser un lienzo. Tiene una banda por macroetapa y una columna por etapa. La etapa donde arranca el bot se abre en el disparador y los pasos del flujo elegido; el camino principal va en una línea. Después vienen las etapas del setter con sus pasos de la Guía y el pie «Si no contesta».
  - **Disparador:** una sola caja con las palabras de las campañas vigentes que apuntan al flujo. Se agregan y se sacan desde el panel.
  - **Barra:** un desplegable «Ver» (todo o una macroetapa: muestra solo esas columnas) y «Resaltar» (bot, setter, con seguimiento).
  - **Panel lateral:** usa los editores de siempre, la Guía y los seguimientos. Un paso del bot abre sus textos o el flujo entero; el setter propone, como antes.
  - **Revisión antes de publicar:** `GET /flujos/<id>/revision` revisa que se pueda publicar, que haya por dónde entrar, que las palabras no choquen, que cada respuesta tenga adónde seguir, que todos los pasos tengan cómo llegar y que las variables existan. Junto con eso muestra lo que cambió en la Guía.
  - **Historial:** `GET /flujos/<id>/versiones` trae las versiones y propuestas del flujo; el de la Guía se abre desde ahí.
  - **Lista de flujos:** la vista «Flujos» sigue para crear, pausar o clonar flujos.
- **Qué se pierde:** el mapa de fases de arriba (`MapaFases.jsx`, borrado): el lienzo lo reemplaza. Mover cajas a mano dentro del lienzo: se ubican solas.
- **Consecuencias:** migración `e1a3c5b7d9f2`, solo agrega la columna. Los canales (mensaje directo, historia o comentario) y la respuesta pública al comentario siguen como hoy: no se configuran desde el lienzo todavía.

## ADR-W302 · Learnito 1.1: capacidades sin IA, escalera de gasto e iniciativa
- **Fecha:** 2026-11-30 · **Subsistema:** Learnito (conector de Work y cerebro de la Academia) · **Estado:** propuesta
- **Contexto:** el diagnóstico del 30/11 ([learnito_diagnostico.md](learnito_diagnostico.md)): unas 20 conversaciones reales en 5 semanas, «Elegí cuál» 12 veces en 44 y todas las preguntas al modelo (desde ADR-W300, a Opus), aunque las más comunes son datos y acciones que Work ya tiene. Santi: «no se requiere un modelo, el sistema ya lo sabe; el chat tiene que saber cuándo gastar y presentarlo de forma intuitiva», y que Learnito tome la iniciativa (recordar las agendas al empezar el día, proponer una victoria).
- **Decisión:** plan en [plan_learnito_1_1.md](plan_learnito_1_1.md).
  - **Capacidades:** el conector de Work declara lo que sabe consultar y hacer (frases, parámetros, roles, tarjeta) y lo ejecuta con sus servicios; reemplaza a las acciones simples y a las habilidades.
  - **Escalera de gasto:** botón o regla (0), Haiku que elige la capacidad, y recién después Opus o Sonnet. Una capacidad que cubre la pregunta responde y ofrece la alternativa como botón, sin «Elegí cuál».
  - **Tarjetas:** la respuesta trae una tarjeta (lista, número, ficha, acción) que Work dibuja con sus componentes.
  - **Iniciativa:** momentos al empezar, pasado el 70 % y al cerrar la jornada, calculados por Work sin IA, en una sección Hoy de la ventana.
- **Qué se pierde:** el contrato del conector cambia en los dos lados (Academia y Work); mientras dura la transición conviven las acciones simples y las capacidades. La iniciativa queda solo en Work por ahora (distinto en la tabla de paridad).
- **Consecuencias:** primero el mockup (`docs/mockups/learnito-1-1/`), que aprueba Mario. Al implementar cada etapa, entrada nueva que nombre esta y `docs/MODELO/LEARNITO.md` al día.

## ADR-W303 · Marketing: el anuncio publicado se abre para leer su texto
- **Fecha:** 2026-11-30 · **Subsistema:** Learnation Marketing en Work (`app/marketing_app/pagina.html`, tabla de Testeo, Escalado y Apagado)
- **Contexto:** la tabla de lo publicado muestra qué anuncio gana, pero para leer su copy había que ir al Administrador de anuncios.
- **Decisión:** la fila del anuncio se toca y abre una ventana con el texto principal, el título, la descripción y el botón, más sus cifras y la miniatura. Se lee del creativo en Meta (`ads_get_ad_entities` → `creative_id` → `ads_get_creatives`), no de lo escrito en la app, porque el anuncio pudo cambiar después de publicarse. Cada bloque se copia solo o todo junto.
- **Qué se pierde:** nada; campaña y conjunto se siguen desplegando igual. El texto se pide a Meta al abrir cada anuncio (queda guardado mientras la página esté abierta).
- **Consecuencias:** sin migración ni cambios en el servidor: el puente ya respondía las dos lecturas.

## ADR-W304 · Marketing: período personalizado y «Solo activos» en lo publicado
- **Fecha:** 2026-11-30 · **Subsistema:** Learnation Marketing en Work (`app/marketing_app/pagina.html`, tabla de Testeo, Escalado y Apagado)
- **Contexto:** el período tenía cinco opciones fijas y no se podía elegir un tramo (por ejemplo, los últimos 3 días o del 10 al 20). Tampoco se podía ver solo lo que está corriendo.
- **Decisión:**
  - El botón del período abre un calendario como el de Meta: a la izquierda los rápidos (hoy, ayer, últimos 3, 7, 14, 28 y 30 días, esta semana, la semana pasada, este mes, el mes pasado, máximo), que se aplican con un toque; a la derecha dos meses donde se marca desde y hasta, y «Aplicar». La semana empieza el lunes. El tramo elegido queda guardado.
  - «Solo activos», al lado del período, deja en la tabla y en las cifras solo los anuncios con `effective_status = ACTIVE` en Meta. Las campañas y conjuntos sin anuncios activos desaparecen.
- **Qué se pierde:** en Setting, con «Solo activos», entrantes, calificados, agendas y ventas siguen siendo de toda la campaña (Work no los parte por anuncio); la tabla lo avisa.
- **Consecuencias:** sin migración ni cambios en el servidor.

## ADR-W305 · Marketing: el anuncio abre su guion, filtros por nivel y comparar en el calendario (corrige ADR-W303 y ADR-W304)
- **Fecha:** 2026-11-30 · **Subsistema:** Learnation Marketing en Work (`app/marketing_app/pagina.html`, tabla de Testeo, Escalado y Apagado)
- **Contexto:** Mario aclaró que «el copy» es el guion escrito en la app, no el texto del anuncio en Meta. «Solo activos» filtraba solo anuncios y no dejaba elegir por campaña o conjunto. La cabecera se partía en dos renglones.
- **Decisión:**
  - Tocar un anuncio abre primero su **Guion**: el hook que usa, cada body con lo que ese hook pone en los huecos y la CTA de cada tramo (`hookId`, `ctaIds`). «Texto en Meta» queda como segunda pestaña, y un lápiz abre el creativo.
  - **Filtros** en un solo botón con su número: estado (Todos, Activos, Apagados) por campaña, conjunto y anuncio; solo lo que gastó en el período; buscar por nombre (con búsqueda, todo se despliega). El estado de campañas y conjuntos se pide a Meta; si no llega, se deduce del anuncio. Campañas y conjuntos muestran su punto de estado.
  - **Comparar** pasa también al calendario del período.
  - La cabecera entra en un renglón: Filtros es un ícono y el período pierde la flecha cuando el ancho queda justo.
- **Qué se pierde:** la pastilla «Solo activos» con su número de anuncios.
- **Consecuencias:** sin migración ni cambios en el servidor.

## ADR-W306 · Learnito 1.1: Work tiene su propio motor sin IA
- **Fecha:** 2026-11-30 · **Subsistema:** Learnito (Work) · **Estado:** propuesta · Ajusta ADR-W302
- **Contexto:** ADR-W302 ponía la escalera (reglas y repartidor) en el cerebro de la Academia y el catálogo de capacidades en el conector. La Academia ya tuvo su motor sin IA para Learnito (avisos por rol, sugerencias primero, buscador sin modelo; su `LEARNITO.md` §2) y Santi pidió lo mismo para Work: «tener nuestro propio motor que haga eso».
- **Decisión:** un motor de Learnito en Work (`app/services/learnito_motor/`) que recibe cada mensaje antes que el cerebro: reconoce la capacidad (botón, «/» o frases del catálogo, con el umbral y las 2–3 más cercanas del buscador de la Academia), la corre con los servicios de Work y devuelve su tarjeta. También es dueño del proveedor de candidatos por rol (la iniciativa), con el formato de los avisos de la Academia. Al cerebro va solo lo que necesita un modelo, con la última tarjeta como contexto. El repartidor de Haiku queda para después de medir. Plan: [plan_learnito_1_1.md](plan_learnito_1_1.md) §7.
- **Qué se pierde:** los turnos que resuelve el motor quedan en Work y no en la conversación de la Academia (viajan como contexto al subir). Un motor por sistema en vez de uno compartido: cada mejora del reconocimiento se hace en cada lado, con el mismo formato.
- **Consecuencias:** el contrato del conector casi no cambia. Tabla de paridad: «Motor propio sin IA» (cada sistema el suyo) e «Iniciativa» (solo Work por ahora).

## ADR-W307 · Editor de flujos: agregar etapas a Conversión y editar macroetapas (segunda entrega de ADR-W299)
- **Fecha:** 2026-11-30 · **Subsistema:** Inbox › Embudos y reporte del setter (`app/automatizaciones/fases.py`, `embudos.py`, `reporte_inbox.py`; `app/services/setter_reporte_v2.py`; `frontend/src/pages/inbox/embudos/EstructuraEmbudo.jsx`, `conversaciones/fasesSetting.js`, `pages/setter/reporte/modelo.js`) · **Estado:** implementado. Segunda entrega de ADR-W299, después de ADR-W301.
- **Contexto:** las fases de Conversión estaban fijas en `fases.py` y en el frontend. Santi decidió (30/11) que una etapa nueva desde el editor sale como columna nueva en el reporte de los setters.
- **Decisión:**
  - **Etapas agregadas:** Conversión guarda su lista entera en `aut_embudos.fases` (vacío = las ocho de siempre). Las de siempre van todas y en su orden, sin cambiar nombre ni tramo: lo que pasó (agenda, link) y las columnas viejas del reporte se cuentan con ellas. Las agregadas van entre ellas, con id `c-…` que no repite ninguno de otro embudo, y tramo manual o agendamiento. Sacar una agregada con leads adentro se rechaza.
  - **Orden dinámico:** `fases.orden()`, `todas()`, `lista()` y `del_reporte()` reemplazan a las constantes donde se ordena o se cuenta (fase efectiva, follow-ups hechos, mover de fase, simulador). Se guardan 30 s por proceso, porque la bandeja los pide por cada lead.
  - **Reporte:** cada etapa agregada es una columna del embudo y de los follow-ups, ubicada donde cae en el embudo. Se cuenta igual que las de siempre (`reporte_inbox`), se guarda en `setter_daily_stats.extra_stages` y `leer` y `sumar` la devuelven junto a las otras. `GET /public/setter-report` trae `columnas` y el formulario las arma con eso.
  - **Chat:** `/inbox/estado` trae `fases_conversion`, y `fasesSetting.js` deja la lista de fases del chat con las agregadas (ficha, filtros, indicadores).
  - **Ajustes del embudo:** una lista con las macroetapas como encabezados y sus etapas debajo. Se agrega una etapa al final de una macroetapa; subirla o bajarla por encima de un encabezado la cambia de macroetapa; las tijeras empiezan una macroetapa en esa etapa y «Unir» saca el corte. Sirve para todos los embudos. Las etapas nuevas viajan con su id, así entran en su macroetapa en el mismo guardado (si el id choca, el servidor da otro y lo traduce en las macroetapas). Cambiar etapas o macroetapas lo hacen admin, operador y dirección comercial.
- **Qué se pierde:** nada de lo guardado. Las vistas que leen las columnas fijas de `setter_daily_stats` (Vista General de /admin/ventas, Comparativas, reporte del día) no muestran las etapas agregadas: las ven el formulario del setter y lo que lee con `leer` y `sumar`.
- **Consecuencias:** migración `f2b4d6e8a0c3`, solo agrega la columna. Quedan para las próximas entregas los eventos especiales, la detección con Thalamus, los canales y la respuesta pública por flujo, y Learnito.

## ADR-W308 · El cobro es de la agenda donde la persona compró, con la hora del pago en UTC
- **Fecha:** 2026-11-30 · **Subsistema:** Atribución de cobros (`app/services/attribution_service.py`): Ingresos por fuente, Revisar › Ventas del setter, comisiones y nómina · **Estado:** implementado
- **Contexto:** `AttributionService` da cada cobro a la agenda más reciente de la persona hasta el pago, pero comparaba `FinancialSale.date` (hora local de quien declaró la venta: -4 h, -6 h…) con `FinancialAgenda.date` (UTC). Un pago hecho en una llamada de la tarde o la noche quedaba «antes» de esa llamada y caía en la agenda anterior. Caso: Tania Chavarro pagó el 23/11 20:08 hora local (24/11 00:08 UTC) en la llamada de workshop del 23/11 23:00 UTC, y el cobro se le dio a la agenda anterior, la de Paula. Kerwin decidió (30/11) que el cobro es de la última fuente registrada: la agenda donde compró.
- **Decisión:** se mantiene la regla (agenda más reciente hasta el pago) y se corrige el reloj. `momento_utc(venta)` usa `created_at` (UTC) cuando difiere de `date` en horas enteras de 1 a 14, que es la venta declarada en el momento; si no (importada, cargada a mano), sigue con `date`.
- **Qué se pierde:** el cobro de quien re-agenda por otro lado ya no queda en el setter que lo agendó primero. El tablero de setters sigue contando esa venta para él (ADR-W298): las dos vistas responden preguntas distintas (quién generó la oportunidad, de dónde vino la plata).
- **Consecuencias:** medido en prod (solo lectura) sobre todos los pagos: cambia de fuente uno solo, el de Tania Chavarro (750, Paula → En vivo), y con él la comisión de setter de Paula de noviembre (208,65 → 154,07). Como el cobro le había quedado por un error del sistema, Kerwin pidió que no lo pierda: los 54,58 de diferencia van como bono en su nómina de noviembre. Sin migración.

## ADR-W309: «Aceptó, paga después» en el reporte, y la confirmación borra solo la agenda

- **Fecha:** 2026-12-01 · **Subsistema:** Ficha › Resultado (`arbolResultado.preguntas.js`, `arbolResultado.payload.js`, `ficha_acciones_service._no_cerro`, aviso de Discord) y Ficha › Confirmación (`SubEliminar`) · **Estado:** implementado.
- **Contexto:** Jean Carlo tenía dos agendas vencidas sin reportar. Adrián Arboleda aceptó el upsell pero paga el 5: «¿Se cerró la venta?» solo ofrecía «Sí» (pide el pago) o «No cerró» (pide objeción). Sadid Ayma, alumna activa, agendó un workshop por error: la única papelera que encontró fue la de la cabecera, que borra el lead con pagos y venta. El botón chico de Confirmación ya borraba solo la agenda, pero decía «Eliminar lead… y todo su historial».
- **Decisión:** (1) tercera opción «Aceptó, paga después» (`cierre = 'paga_despues'`): pide la fecha de pago (obligatoria), aviso por WhatsApp y qué acordaron; guarda Show up con oferta presentada, sin venta y con seguimiento `tomada` a esa fecha («Aceptó · paga el 5 dic»). El backend no la toma por «No cerró» (`_no_cerro`), así que no exige objeción; Discord dice «Aceptó · paga después». El pago se registra desde el seguimiento con «Cerró la venta». (2) El botón de Confirmación pasa a «Eliminar esta agenda», va por `eliminar_agenda` (si quedan otras, la ficha sigue en la más reciente) y su aviso dice qué se queda. La papelera de la cabecera sigue borrando el lead entero.
- **Qué se pierde:** nada. Hasta que pague, la llamada cuenta en «No cerradas» (show up sin venta) sin objeción registrada.
- **Consecuencias:** sin migración. La Momentum no cambia (tiene su propio «¿Hace el upsell?»).

## ADR-W310 · Marketing: el ojo va en el creativo y abre el guion entero con las cifras de cada pieza (corrige ADR-W305)
- **Fecha:** 2026-12-01 · **Subsistema:** Learnation Marketing en Work (`app/marketing_app/pagina.html`, tabla de Testeo, Escalado y Apagado)
- **Contexto:** el ojo estaba en cada anuncio, que es una combinación de hook y CTA del mismo creativo. Mario quiere abrir el creativo completo.
- **Decisión:**
  - Dentro del conjunto, los anuncios se agrupan por creativo. Si el conjunto tiene uno solo, el ojo va en la fila del conjunto; con varios, cada creativo es una fila desplegable con su ojo y sus anuncios abajo. Las filas de anuncio ya no se abren.
  - El ojo abre el guion entero: todos los hooks, los bodies con las variantes de cada hook y todas las CTAs de cada tramo. Al lado de cada hook y cada CTA van el gasto, los resultados y el costo por resultado de los anuncios de ese conjunto que la usan; la más barata lleva «Gana». Se copia por pieza o entero, y el lápiz abre el creativo para editar.
- **Qué se pierde:** la pestaña «Texto en Meta» (el texto publicado por anuncio).
- **Consecuencias:** sin migración ni cambios en el servidor.

## ADR-W311 · Marketing: el creativo abierto en tres columnas, con retención por pieza, y ventanas que no tapan los docks (corrige ADR-W310)
- **Fecha:** 2026-12-01 · **Subsistema:** Learnation Marketing en Work (`app/marketing_app/pagina.html`, `app/marketing_app/meta_lectura.py`)
- **Contexto:** el creativo abierto era una lista vertical larga; Mario prefiere leerlo como en el editor, de costado, y quiere saber la retención de cada parte. Además las ventanas grandes quedaban debajo de los docks de Work (abajo a la izquierda y a la derecha).
- **Decisión:**
  - El creativo se abre en tres columnas (Hook · Body · CTA), cada una con su scroll. Cada pieza muestra número, etiqueta de estructura, texto y una línea de cifras: costo por resultado (y «Gana» en la más barata), gancho del hook y cuántos llegan a esa parte y cuántos se van durante ella, con una barra al pie.
  - Retención por pieza: Meta da las reproducciones al 25, 50, 75, 95 y 100 % del video (`video_p*_watched_actions`, `video_play_actions`). La posición de cada pieza en el video se estima por palabras del guion de ese anuncio (su hook y sus CTAs) y se lee la curva en ese punto, promediada por reproducciones entre los anuncios que la usan. Gancho = reproducciones de 2 s seguidos ÷ impresiones. Arriba van también ThruPlay y el tiempo visto promedio. Se pide al abrir, con el período de la tabla.
  - El puente de Meta de Work (`meta_lectura.py`) lee esas métricas de video con los mismos nombres del conector.
  - Todas las ventanas (hoja del creativo, pop-ups, Publicar, laterales) se acortan `--docks` (88 px) y quedan centradas en lo que sobra.
- **Qué se pierde:** la retención por pieza es una estimación: supone que el video avanza parejo con las palabras del guion (no mide pausas ni cortes de edición). Las ventanas tienen 88 px menos de alto.
- **Consecuencias:** sin migración.

## ADR-W312 · Marketing: las características vacías se esconden solas y «Elegir» oculta varias de una vez
- **Fecha:** 2026-12-01 · **Subsistema:** Learnation Marketing en Work (`app/marketing_app/pagina.html`, panel Características del creativo)
- **Contexto:** el panel mostraba todas las características usadas alguna vez, aunque en ese creativo estuvieran vacías, y para ocultar había que ir una por una desde el nombre.
- **Decisión:**
  - Por defecto, una característica sin valor (incluidas Campaña, Funnel, Editor, Idea, Entrega y Publicar) no se muestra. Abajo, «Ver N vacías · M ocultas» las trae; «Esconder» las vuelve a guardar.
  - «Elegir», al lado del título, muestra todas las características posibles con un ojo en cada fila: se tocan varias seguidas para ocultarlas o mostrarlas, y «Listo» cierra. Ahí mismo, «Ocultar vacías» apaga o prende lo de esconder las vacías (queda guardado).
- **Qué se pierde:** en un creativo nuevo casi todo arranca escondido; para poner Campaña o Funnel hay que tocar «Ver vacías».
- **Consecuencias:** sin migración. La preferencia vive en `prefs.ocultarVacias`.

## ADR-W313 · Embudos: el lienzo como el mockup (variantes en una caja, títulos por columna, avisos por caja) y Agenda automática
- **Fecha:** 2026-12-01 · **Subsistema:** Inbox › Embudos (`frontend/src/pages/inbox/embudos/lienzo/`, `app/automatizaciones/agenda_auto.py`). Implementa lo que quedaba de ADR-W299 salvo canales por flujo, respuesta pública editable y Learnito.
- **Contexto:** el lienzo publicado no se parecía al mockup: dibujaba el flujo nodo por nodo (una condición «Saludo según setter» y dos cajas casi iguales), las sub-columnas del bot no tenían título, «Si no contesta» era una salida más y la macroetapa Agenda no tenía nada automático: el setter mandaba /agendo a mano y nadie le recordaba la llamada al lead.
- **Decisión:**
  - Variantes: las cajas parecidas (mismo tipo y mismas salidas) a las que solo se llega desde el mismo paso se ven como una caja con pestañas. Si el paso es una condición de dos ramas, la condición desaparece del dibujo (pestañas «Paula / Resto»). Solo cambia el dibujo: el grafo guardado no se toca y el editor del flujo sigue igual (`variantes.js`).
  - Cada columna tiene título y detalle («Bot · Perfil», «2 caminos», «Setter · Dolor · 5 pasos»); la banda dice «Compartida · N flujos» (etapas del setter, comunes a los flujos del embudo) o «Propia de este flujo» (donde está el bot).
  - «Si no contesta» del bot va al pie de la caja, con su tiempo; las variables se resaltan; cada caja lleva ⚠ con los problemas de la revisión (cargada una vez en `useLienzo`); al final del lienzo, «+ Agregar etapa» abre los Ajustes; al abrir, el lienzo se encuadra al ancho del embudo.
  - Agenda automática (Conversión): `aut_embudos.agenda` guarda la configuración y `aut_agenda_envios` lo que salió, una vez por llamada y tipo. El reloj del motor mira las agendas de Thalamus cada vuelta (no hay ganchos en agendas_v2):
    - «Agendó»: el bot le escribe por Instagram (era /agendo) y pasa la conversación a Confirmación.
    - Recordatorios 24 h y 1 h antes: por WhatsApp con plantilla aprobada (`{{1}}` nombre, `{{2}}` hora o link de la llamada).
    - «No vino» cuando el closer marca No Show: por Instagram con el link para reagendar, o por plantilla de WhatsApp si la ventana está cerrada.
    - Cancelada o reagendada, la llamada no recibe más recordatorios y la nueva trae los suyos.
    - La conversación se encuentra por la que ya tiene la agenda o por el usuario de Instagram del formulario.
  - Apagada por defecto. Al prenderla, solo cuentan las agendas creadas desde ese momento (el candado de los seguimientos). Se configura tocando las cajas de Agenda del lienzo.
- **Qué se pierde:** las variantes no se editan desde la caja agrupada (cada pestaña abre su paso en el flujo). Sin la conversación de Instagram o con la ventana de 24 h cerrada, «Agendó» no sale y queda anotado como «sin enviar». Los recordatorios necesitan dos plantillas nuevas aprobadas en Meta (`recordatorio_llamada_24h`, `recordatorio_llamada_1h`); hasta entonces quedan como «sin enviar».
- **Consecuencias:** migración `a7c9e1f3b5d2` (columna `aut_embudos.agenda` y tabla `aut_agenda_envios`). Los eventos «Canceló» y «Reprogramó» con mensaje propio quedan para después.

## ADR-W314 · Learnito 1.1: el motor de Work, primera entrega (implementa ADR-W306)
- **Fecha:** 2026-12-01 · **Subsistema:** Learnito (Work) · **Estado:** implementada · Implementa ADR-W306, etapa 2 del [plan](plan_learnito_1_1.md)
- **Contexto:** hoy el 100 % de las preguntas de Work va al cerebro de la Academia, con Opus (ADR-W300), aunque muchas las responde un servicio de Work sin pensar («mis agendas», «quién me debe»).
- **Decisión:** `app/services/learnito_motor/` recibe cada pregunta escrita antes que el cerebro. Reconoce la capacidad por «/clave» o por las frases del catálogo, con el método del buscador de la Academia: la frase contenida vale 100; si no, coincidencia por palabras con errores de tipeo; desde 65 responde, entre 35 y 65 ofrece las 2–3 más cercanas y «Analizar con IA», abajo va al cerebro. Lo que pide interpretar («por qué», «compará», «conviene»…) o una pregunta de más de 12 palabras va directo al cerebro. Un «por X» que la capacidad no sabe agrupar («show up por closer») también. Sin capacidades nuevas: las del closer (mis agendas, quién me debe, deuda de un cliente; para closer, director comercial y admin) y las habilidades (cuotas que vencen, estado de pagos, ventas, agendas por estado, anuncios). Comentario y aviso se reconocen pero los sigue armando el cerebro, que es donde se confirman. Lo que el rol no puede ver se dice. Cada turno queda en `learnito_motor_turnos` (motor, cercanas, rol o cerebro); si la pregunta siguiente sube al cerebro antes de 15 minutos, lleva lo último que mostró el motor como contexto en la pregunta. En la pantalla, la respuesta del motor lleva «⚡ Al instante · sin IA», sus sugerencias son preguntas nuevas y «Analizar con IA» manda `ia: true`, que saltea el motor. El menú «/» lista las capacidades que la persona puede usar (⚡ las que salen sin IA).
- **Qué se pierde:** los turnos del motor no están en la conversación de la Academia: no aparecen en el historial ni se califican (una conversación solo con el motor no muestra la calificación). La respuesta todavía es texto con titular y lista, no la tarjeta con botones (etapa 3). El contexto viaja dentro de la pregunta, así que la Academia lo guarda como parte del mensaje.
- **Consecuencias:** el contrato con la Academia no cambia. Se mide con `learnito_motor_turnos` el porcentaje sin modelo (meta del plan: la mitad a las dos semanas). Las frases se ajustan con las preguntas reales que fueron al cerebro.

## ADR-W315 · Learnito: material del programa y avance de un alumno, desde la Academia y sin IA
- **Fecha:** 2026-12-01 · **Subsistema:** Learnito (Work) · **Estado:** implementada · Suma al motor de ADR-W314
- **Contexto:** un setter necesita qué enseña el programa para responderle a un lead («me siento ansioso por el examen») y el equipo pregunta «¿cuántas sesiones avanzó Fulano?». Las dos cosas son de la Academia y hoy pasan por el cerebro con IA. En la Academia, el buscador de material (`buscar_material`, FULLTEXT) y el expediente (`agent/ask` con `expediente`) no usan modelo; lo que no existe es traducir una emoción a la competencia del programa: eso lo hacía el modelo.
- **Decisión:** dos capacidades del motor (`learnito_motor/academia.py`). **Material:** una lista de situaciones de Work traduce la frase a la competencia de la taxonomía de la Academia (ansiedad, nervios, estrés → regulación emocional; procrastinar, no arranca, foco → ejecución y foco; motivación, frustración → motivación e identidad; «examen» → contexto examen) y corre `buscar_material` por su conector; responde con los recursos y sus links, y «Redactar la respuesta con IA» sube al cerebro con ese material. Va antes de la regla de «interpretar» («qué le digo a…» es material). **Avance:** el cliente nombrado (con @ o por nombre, con el alcance de Work) → su expediente por email → solo sesiones (hechas de total, cuáles y con quién, la próxima, atraso), lecciones y Pulso. Contacto, notas, formularios y bitácora del expediente no se muestran. Caché de 10 minutos para los dos.
- **Permisos:** el avance lo ve la dirección de cualquier alumno y el resto, de sus clientes (con los que tuvo una agenda como closer o setter), el mismo alcance de Work para clientes. Hasta hoy los datos de la Academia eran solo de la dirección; se abre únicamente el avance, no el expediente.
- **Qué se pierde:** sin modelo no hay respuesta redactada ni empática, solo el material ya escrito; la lista de situaciones es fija y se ajusta con las preguntas reales. El expediente se pide entero y Work recorta (la Academia no tiene un modo de solo avance en `agent/ask`, y sus planes de `alumno` no exponen las sesiones).
- **Consecuencias:** el contrato con la Academia no cambia. Fila de paridad «Datos de un alumno»: Work muestra el avance a closers y setters de sus clientes.

## ADR-W316 · WhatsApp con más de un número: el +55 pasa a ser el de Dari
- **Fecha:** 2026-12-01 · **Subsistema:** WhatsApp (`app/whatsapp/cliente.py`, `entrantes.py`, `audiencia.py`, `transporte.py`, `respuestas.py`, `plantilla_inbox.py`; `app/models/whatsapp.py` `WaLinea`) e Inbox · **Estado:** implementada (primera entrega)
- **Contexto:** reunión de estrategia del 30/11: Dari hace el 100% de las confirmaciones desde su teléfono y Mario quiere que confirme, recuerde y chatee desde un número dentro de Work, para medirla como a los setters y que más adelante los closers tengan el suyo. Work tenía un solo número (el +54 del broadcast, `WA_PHONE_NUMBER_ID`). El +55 41 9744-6766 ya estaba en la Cloud API y la app también recibía sus mensajes, pero los trataba como del +54: entraban al reparto de setters y se contestaban desde el +54.
- **Decisión:** tabla `wa_lineas` (clave, nombre, número, `phone_number_id`, `waba_id`, dueño, activa) para los números además del principal; la primera es `dari` (+55). La conversación con una línea es `wa:<número>@<clave>`: el mismo lead puede hablar con los dos números sin mezclarse. El webhook reconoce la línea por `metadata.phone_number_id`; lo que entra a una línea va a su dueño (no al reparto) y no toca el broadcast. Todo lo que sale de una conversación (chat, audio, plantilla de seguimiento, respuestas de botón, motor) usa `cliente_de(igsid)`, que escribe desde su número; si la línea está apagada no escribe (salir por otro número confundiría al lead). Las plantillas del chat son las de la cuenta (WABA) de ese número. En el Inbox, el ícono de WhatsApp dice de qué número es.
- **Qué se pierde:** el lead que tenga conversación con los dos números aparece dos veces en el Inbox. El nombre que muestra el +55 es «Mario Bühler» hasta que se cambie en Meta. Las plantillas del +55 son otras: las de confirmación y recordatorio hay que aprobarlas en su cuenta.
- **Consecuencias:** migración `c4e6a8b0d2f1` (crea `wa_lineas` y carga la línea de Dari, usuario por su correo). Las conversaciones del +55 que ya entraron siguen como del +54. Whatchimp sigue suscripto al +55 hasta que venza: los dos reciben. Lo que sigue: confirmación automática y recordatorios desde el número de Dari con variantes y porcentaje de respuesta, «Confirmada» desde el chat, y su broadcast.

## ADR-W317: Botón con link en los mensajes del bot, y {{primer_nombre}}
- **Fecha:** 2026-12-01 · **Subsistema:** Inbox, automatizaciones (`app/automatizaciones/nucleo/grafo.py`, `nucleo/mensajes.py`, `motor.py`; editor `PanelMensaje`) · **Estado:** implementada
- **Contexto:** Mario arma automatizaciones de historia (responden con IRVING y reciben el link de una entrevista) y quiere el link en un botón «Ver entrevista», no pegado en el texto. Los botones del nodo «mensaje» eran solo postback (salidas del flujo); el web_url existía solo en las cadencias. `{{nombre}}` trae el nombre completo de Instagram.
- **Decisión:** el nodo «mensaje» acepta `link` {titulo, url}: un botón web_url al final de la plantilla de botones del último texto. No es una salida ni hace esperar: el flujo sigue igual que sin él. Se puede combinar con botones postback (hasta 3 en total), no con respuestas rápidas. En el editor, «+ Botón con link» debajo del contenido; en el lienzo, la caja dice qué botón abre un link. Nueva variable `{{primer_nombre}}` (la primera palabra del nombre, como ya hacían las cadencias).
- **Qué se pierde:** Instagram no avisa cuando alguien toca un web_url: no se sabe quién abrió el link. Un solo link por mensaje.
- **Consecuencias:** sin migración (vive en el grafo). Los flujos publicados no cambian hasta que se les agregue el link.

## ADR-W318: La respuesta a una historia con palabra clave siempre arranca su flujo
- **Fecha:** 2026-12-01 · **Subsistema:** Inbox, automatizaciones (`nucleo/eventos.py`, `motor.py`) · **Estado:** implementada
- **Contexto:** Mario respondió una historia con OLVIDO (el flujo termina preguntando a qué examen apunta) y después otra historia con IRVING. El motor tomó «Irving» como la respuesta a esa pregunta (`_sigue_la_conversacion`: si el flujo espera texto libre, lo que llega es la respuesta aunque sea la palabra de otra campaña) y IRVING nunca arrancó. Work no leía `reply_to.story`, el dato de Instagram que dice que el DM es una respuesta a una historia.
- **Decisión:** el webhook marca el evento como respuesta a una historia (`Evento.historia`, `historia_id`) y se guarda en el entrante (`contenido.historia`). Si una respuesta a una historia trae la palabra de una campaña vigente, es una entrada nueva: arranca su flujo y cancela lo abierto, aunque el flujo abierto esperara texto o fuera de la misma campaña. Un DM común sigue igual: si el flujo espera una respuesta, la palabra cuenta como respuesta.
- **Qué se pierde:** quien responde la misma historia dos veces reinicia el flujo. Si alguien contesta la pregunta del bot respondiendo una historia, no cuenta como respuesta.
- **Consecuencias:** sin migración. El armado del contenido del entrante pasa a `eventos.contenido` (motor.py quedaba en 504 líneas).

## ADR-W330 · Learnito: los números del Dashboard comercial, sin IA y con la misma cuenta que la pantalla
- **Fecha:** 2026-12-01 · **Subsistema:** Learnito (Work) · **Estado:** implementada · Suma al motor de ADR-W314
- **Contexto:** Santi quiere que cualquier estadística de los dashboards se pueda consultar desde Learnito. El inventario (unas 300 estadísticas en 20 pantallas) mostró que la mayoría sale de pocos servicios de Python, y que el motor de tablas no da los mismos números (el show up del dashboard cuenta las sin reportar, ADR-W112).
- **Decisión:** primera parte, el Dashboard comercial. Un diccionario de métricas (`learnito_motor/metricas_dic.py`: nombre, tablero, dónde está el número en el resultado, formato, clave en Comparativas, frases) y `metricas.py`, que llama a `comercial_analitica.resumen` (Analizar › Dashboard) o a `comparativas` (con «ranking», «por closer», «quién tiene…»). El alcance es el del tablero (`alcance_de`): closer, triage y setter ven lo suyo; la dirección, el equipo, a quien nombre (con @ o por su nombre) o lo suyo con «mi». El período usa las claves del header (hoy, ayer, semana, 30 días, este mes por defecto, mes pasado, 90 días) o un mes por su nombre, y siempre compara contra el período anterior. Los roles sin acceso al tablero reciben el aviso. «/metricas» lista las que puede pedir cada uno. Caché de 5 minutos.
- **Qué se pierde:** los filtros finos del tablero (segmento, país, canal, filtro completo) no se piden por chat todavía. Las métricas que el navegador calcula (Finanzas, totales de Workshop, Agendas v2, Hiring) quedan para cuando su cuenta pase al backend.
- **Consecuencias:** sumar una métrica es una entrada en el diccionario. Siguen, por el mismo camino: reporte del día, Mi sueldo, dashboard del closer, Triage, Marketing y Workshop.

## ADR-W331 · Learnito: Mi sueldo, el reporte del día y las métricas de Triage, sin IA
- **Fecha:** 2026-12-01 · **Subsistema:** Learnito (Work) · **Estado:** implementada · Segunda parte de ADR-W330
- **Contexto:** después del Dashboard comercial, lo que cada uno mira de lo suyo: cuánto va a cobrar, cómo va su reporte y, para el triage, su tablero.
- **Decisión:** tres capacidades en `learnito_motor/equipo.py`, cada una con el servicio y la regla de su pantalla. **Mi sueldo** (`mi_sueldo_service.composicion`): total, base, comisión por concepto, bonos y descuentos de un mes (por nombre, «mes pasado» o el actual); cada uno el suyo y la dirección comercial, admin y operador, de quien nombren. **Reporte** (`reporte_dia.dia.armar` y `historial.armar`): el de hoy o ayer, qué falta, sus números, tasas y avisos; o la semana y el mes. **Triage** (`triage_service.metricas`, con `triage_alcance.solo_de` para la triage): agendas, asistencia, calificados, cierre low ticket y pases al closer, con los porcentajes calculados como la pantalla (`triageDatos.js`), y por persona para la dirección. Se reconocen antes que las métricas del dashboard («asistencia de triage» es Triage).
- **Qué se pierde:** el detalle fila por fila (los pagos del sueldo, los leads del triage) sigue en cada pantalla. El dashboard del closer queda sin sumar: casi todo lo suyo ya sale del Dashboard comercial; faltan confirmación, slots y deuda.
- **Consecuencias:** los porcentajes de Triage viven en dos lugares (la pantalla y el motor) hasta que pasen al backend.

## ADR-W319 · Marketing: con una ventana abierta, los docks de Work se esconden (corrige ADR-W311)
- **Fecha:** 2026-12-01 · **Subsistema:** Learnation Marketing en Work (`app/marketing_app/puente.js`, `pagina.html`, `frontend/src/pages/operations/marketing/PanelMarketing.jsx`)
- **Contexto:** en ADR-W311 las ventanas se acortaron 88 px para no quedar debajo de los docks de Work. Mario prefiere lo contrario: que la ventana sea larga y tape los docks.
- **Decisión:** las ventanas vuelven a su alto completo (`--docks: 0`). El puente mira si hay una ventana abierta (hoja del creativo, pop-ups, Publicar, visor, teleprompter, recorte) y le avisa a Work con `postMessage` (`lm-ventana`); Work esconde sus docks y pone el iframe a pantalla completa mientras dure. Al cerrarla, vuelven.
- **Qué se pierde:** con un creativo abierto no se ven los avisos ni Learnito de Work; hay que cerrarlo para usarlos.
- **Consecuencias:** sin migración. Solo aplica en la sección Marketing (`.operador-espacio--marketing`).

## ADR-W320 · Marketing: Testeo reconoce los anuncios creados fuera de la app
- **Fecha:** 2026-12-01 · **Subsistema:** Learnation Marketing en Work (`app/marketing_app/pagina.html`, tabla de Testeo)
- **Contexto:** la tabla solo mostraba anuncios creados desde la app. Las campañas armadas por consola o en el Administrador con los mismos creativos (p. ej. «SETTING | ROAS MAX 2 | WINNERS», «TEST LANDINGS | USMLE | LEADS | US») no aparecían.
- **Decisión:** al abrir Testeo se leen todos los anuncios de la cuenta (`ads_get_ad_entities`, nivel anuncio, paginado) y se reconocen por el nombre, que la app arma como `CREATIVO | H## | FORMATO`: el primer segmento (o cualquiera) que coincida con el nombre de un creativo, sin mayúsculas ni signos; `H##` da el hook y `C##` la CTA. Los que coinciden entran en Testeo con su campaña y conjunto de Meta, marcados «Meta», con métricas, filtros y el ojo del creativo. Los archivados o borrados y los que no coinciden con ningún creativo quedan afuera. Se vuelve a leer cada 10 minutos o al tocar la luz; si cambian los creativos, se reconoce de nuevo sin volver a pedir.
- **Qué se pierde:** no se guardan en la base: si un anuncio se renombra en Meta y deja de coincidir, sale de la tabla. Un anuncio externo no tiene estado propio (no pasa a Escalado ni a Apagado).
- **Consecuencias:** sin migración. Una lectura más a Meta por cada apertura de Testeo (como mucho una cada 10 minutos).

## ADR-W321 · Marketing: Apagado es lo que no corre en Meta
- **Fecha:** 2026-12-01 · **Subsistema:** Learnation Marketing en Work (`app/marketing_app/pagina.html`, pestaña Apagado de Publicación)
- **Contexto:** Apagado solo mostraba los anuncios que se movían a mano a ese estado en la app (ninguno), aunque en Meta hay conjuntos y anuncios pausados con creativos que interesa revisar.
- **Decisión:** Apagado toma todo lo publicado (anuncios de la app en Testeo, Escalado o Apagado, y los reconocidos de afuera, ADR-W320), pide su estado a Meta y deja los que no están activos: `effective_status` distinto de ACTIVE, que ya incluye conjunto o campaña pausados (ADSET_PAUSED, CAMPAIGN_PAUSED). Los marcados Apagado en la app entran siempre. Se ve con la misma tabla, métricas, fechas y ojo del creativo. Los filtros de estado no cuentan en esta pestaña.
- **Qué se pierde:** el número de la pestaña sigue contando solo lo marcado en la app. Testeo sigue mostrando también lo pausado (con «Solo activos» en los filtros se separa).
- **Consecuencias:** sin migración.

## ADR-W322: El reloj del motor suelta el candado entre tramos
- **Fecha:** 2026-12-02 · **Subsistema:** Inbox, automatizaciones (`app/automatizaciones/servicio.py`) · **Estado:** implementada
- **Contexto:** Paula no pudo mandar mensajes desde el Inbox la noche del 01/12: «El motor está ocupado». Escribir, mandar plantilla y las acciones del chat esperan el candado del motor 3 s (6 × 0,5 s). El reloj lo retenía la vuelta entera: eventos, recuperación de DMs por la API, seguimientos, cadencias, Agenda y lo de WhatsApp (broadcast incluido), todo con llamadas a Meta. A esa hora entraban unos 280 eventos por hora y cada evento despierta al reloj: el candado casi nunca quedaba libre.
- **Decisión:** el reloj toma el candado por tramo (cada evento del webhook, despertar, seguimientos, cadencias, Agenda y cada parte de WhatsApp), guarda y lo suelta; la recuperación de DMs y la renovación del token van sin candado (no tocan el motor). Antes de procesar un evento lo relee: si otro proceso ya lo procesó mientras esperaba, lo salta. El Inbox espera hasta 20 s y el reloj hasta 2 min. Un tramo que retiene el candado más de 5 s deja `[MOTOR IG] El tramo «…» retuvo el candado N s` en el log.
- **Qué se pierde:** dos relojes (en el cruce de un deploy) ya no se excluyen la vuelta entera, solo tramo a tramo: pueden intercalar tramos. Es seguro porque cada tramo guarda antes de soltar y los eventos se releen. Si un solo tramo tarda más de 20 s, el setter sigue viendo «ocupado».
- **Consecuencias:** sin migración. El aviso del log dice qué tramo frena al setter, si vuelve a pasar.

## ADR-W323: Campañas solo de historias: una palabra para el anuncio y otra respuesta para la historia
- **Fecha:** 2026-12-02 · **Subsistema:** Inbox, campañas (`campanas.py`, `motor.py`, `modelos.AutCampana.solo_historias`; `EditorCampana`) · **Estado:** implementada
- **Contexto:** Mario quiere que responder una historia con RETENER mande una secuencia propia (saludo, el link al diagnóstico de /free y la pregunta por la clase del sábado). RETENER ya era palabra de «Lead Magnet | Gral», la campaña de anuncios, y una palabra no podía estar en dos campañas vigentes. Desde ADR-W318 Work sabe si un DM es una respuesta a una historia.
- **Decisión:** la campaña tiene `solo_historias`. Sus palabras valen solo cuando el mensaje responde una historia; un DM común nunca entra por ella. Una palabra puede estar a la vez en una campaña de DM y en una de historias (los choques se miran entre campañas del mismo tipo). Ante una respuesta a una historia, `campana_de` prefiere la de historias; si no hay, sigue valiendo la de DM, como hasta hoy. Una campaña por defecto no puede ser solo de historias. En el editor, el interruptor «Solo respuestas a historias»; en la tarjeta, el chip «Historias».
- **Qué se pierde:** todas las historias comparten la campaña: no se distingue qué historia trajo la palabra (el id queda en el mensaje, `contenido.historia`). Quien responde con RETENER a una historia que en realidad promocionaba el lead magnet recibe la secuencia de historia.
- **Consecuencias:** migración `b7d3f9a1c5e2` (columna `aut_campanas.solo_historias`, falso por defecto: las campañas de hoy no cambian).

## ADR-W324: El «escribiendo…» del bot no retiene el candado del motor
- **Fecha:** 2026-12-02 · **Subsistema:** Inbox, automatizaciones (`servicio.py`, `motor.py`) · **Estado:** implementada · Sigue a ADR-W322
- **Contexto:** con el aviso de ADR-W322, el log mostró que un solo evento retenía el candado entre 6 y 25 s. El tiempo se iba en la pausa de «escribiendo…» (hasta 10 s por mensaje, `transporte.escribiendo`), que se dormía con el candado tomado. Con 20 s de espera, el setter todavía podía ver «El motor está ocupado».
- **Decisión:** durante la pausa, el reloj guarda lo que ya salió, suelta el candado y lo vuelve a tomar al terminar, esperándolo. Al retomarlo, relee lo que haya cambiado. El Motor recibe `soltar` (por defecto, nada). Solo suelta el reloj: una acción del Inbox no corta su propio candado. El aviso del log descuenta las pausas.
- **Qué se pierde:** un flujo puede guardarse a medias entre dos mensajes del mismo nodo. Si el proceso se corta ahí, lo que ya salió queda registrado, lo mismo o mejor que antes. Si el setter escribe durante la pausa, el bot igual manda el resto del mensaje.
- **Consecuencias:** sin migración. El candado lo retienen solo el trabajo y las llamadas a Meta.

## ADR-W325 · Workshop: un solo filtro para todas las pestañas, la frase «Estás viendo» y vistas guardadas
- **Fecha:** 2026-12-02 · **Subsistema:** Workshop (`frontend/src/pages/admin/workshop/analisis/`, `filtroTalleres.js`, `alcanceWorkshop.js`) · **Estado:** implementada (paso 1 de 4 de la propuesta del 02/12)
- **Contexto:** cada pestaña de Workshop tenía su filtro: Resumen elegía talleres y VS, Anuncios de Meta y Tráfico un período propio, Correlaciones «últimos N», Talleres ninguno. Al pasar de una a otra se perdía lo que se miraba y nada decía qué estaba filtrado. Se pidió analizar como en la Dirección comercial: un filtro potente, vistas guardadas y saber siempre qué se ve. La propuesta, con boceto, se aprobó el 02/12: (1) filtro compartido, frase y vistas; (2) filtros por agenda (país, closer, origen, segmento, resultado) y base de fecha; (3) gasto de Meta por país; (4) reordenar pestañas.
- **Decisión:** el filtro de talleres del Resumen (todos, últimos N, período, elegidos; URL `rf…ri`, VS `vs…vi`) pasa a la cabecera de la página y vale para todas las pestañas menos Planificar (`useFiltroWorkshop`). Resumen y Talleres usan esos talleres; Correlaciones los pide al backend (`/workshop/correlaciones` acepta `ids`); Anuncios de Meta y Tráfico miran la **ventana** de esos talleres: del día siguiente al taller anterior al más viejo elegido hasta el más nuevo, la misma regla de la inversión de cada taller (`workshop_meta_service.ventanas`), o las fechas de «Período». El VS solo se muestra donde compara (Resumen). Bajo la cabecera, «Estás viendo: …» dice qué talleres, qué días y contra qué. «Vistas» guarda el filtro con un nombre por usuario (`useEstadoGuardado('ws_vistas')`) y lo aplica con un clic; la vista que coincide con lo que se ve queda marcada. Un link viejo con `periodo/desde/hasta` (Todos › Workshop, pestaña recordada) se pasa a «Período» con las mismas fechas.
- **Qué se pierde:** Anuncios de Meta y Tráfico ya no tienen «Hoy», «Ayer» ni «Últimos 7 días»: se eligen con «Período». Una selección a mano con huecos mira también los días de los talleres salteados (la frase lo avisa). Las vistas viven en el navegador de cada usuario; para pasarlas a otra persona va el link.
- **Consecuencias:** sin migración. Los pasos 2 a 4 van en sus propias entradas.

## ADR-W326 · Workshop: pestaña Agendas con el filtro de la Dirección comercial
- **Fecha:** 2026-12-02 · **Subsistema:** Workshop (`frontend/src/pages/admin/workshop/agendasTab/`, `app/services/workshop_agendas_service.py`) · **Estado:** implementada (paso 2 de 4 de la propuesta del 02/12, ver ADR-W325)
- **Contexto:** desde Workshop no se podía mirar las agendas que generaron los talleres: cuántas por día, de qué país, con qué closer, por qué fuente y cómo terminaron. Se pidió filtrar como en la Dirección comercial (cosas específicas, guardar filtros, saber qué se ve) y por fecha de creación o de reunión.
- **Decisión:** pestaña nueva «Agendas», después de Talleres. Toma las agendas de los talleres que deja el filtro único (`GET /workshop/agendas?ids=`, las mismas filas de Revisar, una por persona) y las filtra con el **Filtro completo** de Revisar › Agendas (`PanelConfigurar`, `aplicarFiltros`): taller, embudo (en vivo o grabación), closer, fuente, origen, segmento, país, resultado, asistió y presentó. El backend suma `pais` y `segmento` a cada fila con la misma regla que Revisar (`paises_lectura`, `segmentos_lectura`). La fecha elige con qué día cae cada agenda: creación, reunión o el día de su taller. Muestra cuatro cifras (agendas, show up, ventas con su cierre, señas), las agendas por día apiladas por closer, fuente, embudo, país o resultado, y la tabla por closer. Toda cifra, cada día y cada celda de la tabla abren la lista de agendas que la suma, con la ficha del lead. El filtro de agendas, la fecha y el color van en la URL (`af`, `ab`, `ac`) y entran en las «Vistas» guardadas. Show up y cierre siguen la regla del panel Cierre: cierre = ventas (completo o split) ÷ asistieron, sin señas.
- **Qué se pierde:** se piden como mucho los 60 talleres más nuevos de la selección (límite del endpoint); con «Todos» y más de 60, la pantalla lo avisa. El día de creación y de reunión se toma de la fecha guardada, como en Revisar, sin pasar a la zona horaria del usuario.
- **Consecuencias:** sin migración. `CuerpoAgendasTaller` (el modal «N agendas») ahora usa la misma lista (`ListaAgendas`).

## ADR-W327 · Workshop: el filtro completo arriba y la pestaña Analizar primero
- **Fecha:** 2026-12-02 · **Subsistema:** Workshop (`agendasTab/`, `analisis/BarraAnalisis.jsx`, `alcanceWorkshop.js`) · **Estado:** implementada (corrige ADR-W326 para que quede como el boceto aprobado)
- **Contexto:** con ADR-W326 el filtro de país, segmento, closer y la fecha quedaron adentro de la pestaña Agendas; arriba solo se elegían talleres. Mario: el filtro tiene que permitir elegir qué se ve (países, fechas, talleres, segmento) para todo el análisis, como en el boceto. Así no servía.
- **Decisión:** la barra de arriba trae todo el filtro: Vistas, Talleres, **Fechas** (contar cada agenda por creación, reunión o su taller, y qué días entran; URL `ab`, `ad`, `ah`) y **Filtro** (el Filtro completo de la Dirección comercial: país, segmento, closer, fuente, origen, embudo, resultado, asistió, presentó; URL `af`). La pestaña Agendas pasa a llamarse **Analizar**, va primera y se abre por defecto: ahí se recalculan cifras, agendas por día y tabla por closer con todo el filtro, y las condiciones se ven como etiquetas que se quitan con un clic. «Estás viendo» las dice en palabras («las agendas de los últimos 4 talleres, creadas del 01/11 al 30/11, País: Colombia o México y Segmento: A»). Las vistas guardan también fechas y filtro. El menú de Vistas se abre hacia la derecha de su botón (antes salía corrido a la izquierda y tapaba la frase).
- **Qué se pierde:** Resumen, Talleres, Anuncios de Meta, Tráfico y Correlaciones suman cifras guardadas por taller o de Meta: el filtro de país, segmento o closer y las fechas no las cambian, y la frase lo avisa. El gasto de Meta por país es el paso 3. Analizar todavía no muestra cash ni ROAS (las filas de agenda no traen el monto).
- **Consecuencias:** sin migración. Un link o una pestaña recordada sin `tab` ahora abre Analizar en vez de Resumen.

## ADR-W328: Responder otra historia con la misma palabra no repite el flujo
- **Fecha:** 2026-12-02 · **Subsistema:** Inbox, automatizaciones (`motor.py`, `campanas.ya_entro`) · **Estado:** implementada
- **Contexto:** con ADR-W318 toda respuesta a una historia con palabra clave arrancaba su flujo. Mario respondió dos historias con RETENER y la secuencia salió dos veces.
- **Decisión:** si el contacto ya entró alguna vez por esa campaña (`AutEjecucion.campana_id`), responder otra historia con una palabra de la misma campaña no hace nada (`historia_repetida`), también con el bot pausado. Una palabra de otra campaña sí arranca su flujo, como en ADR-W318. Variantes de la misma campaña (RETENER, QUIERO RETENER) cuentan como la misma. El DM común no cambia.
- **Qué se pierde:** quien ya entró por una campaña de historia no la recibe de nuevo nunca, aunque pasen semanas; para repetirla hay que hacer otra campaña. Esa respuesta repetida tampoco cuenta como respuesta a la pregunta abierta del bot.
- **Consecuencias:** sin migración.

## ADR-W329 · Marketing: los creativos se minimizan al dock
- **Fecha:** 2026-12-03 · **Subsistema:** Learnation Marketing en Work (`app/marketing_app/pagina.html`, hoja del creativo y dock de la app)
- **Contexto:** para trabajar en varios creativos había que cerrar uno y volver a buscar el otro. Work ya tiene ventanas que se minimizan al dock (`frontend/src/ventanas`, de Santi), pero viven en React y no llegan adentro del iframe de Marketing.
- **Decisión:** se copia el mismo comportamiento dentro de la app: la hoja del creativo suma «−» (minimizar al dock) al lado de la X. El creativo queda como ficha en el dock de la app (iniciales; el nombre aparece al pasar), con una x para sacarlo. Tocar la ficha lo vuelve a abrir; si había otro abierto, ese también queda en el dock. Cerrar con la X o «Guardar y cerrar» lo saca; Escape devuelve al dock lo que vino del dock. Hasta 8 fichas, por app (anuncios u orgánico), guardadas en la pestaña (`sessionStorage`, como las ventanas de Work).
- **Qué se pierde:** no se ven dos creativos a la vez (es uno abierto y el resto en el dock), y las fichas no viajan a otra pestaña del navegador.
- **Consecuencias:** sin migración.

## ADR-W332 · Learnito: Marketing, Programas y cada Workshop, sin IA
- **Fecha:** 2026-12-03 · **Subsistema:** Learnito (Work) · **Estado:** implementada · Tercera parte de ADR-W330
- **Contexto:** después del Dashboard comercial (ADR-W330) y de lo de cada uno (ADR-W331), lo que mira Marketing: cuánto se gastó, qué trajo cada fuente y cada palabra clave, cómo rindió cada programa y cada taller.
- **Decisión:** tres capacidades en `learnito_motor/marketing.py`, cada una con el servicio y la regla de su pantalla. **Marketing** (`anuncios_service.tablero`, admin, operador y dirección de marketing): Setting, Workshop y Otras con leads, gasto, CPL, agendas, show up, ventas, New Cash, CAC y los dos ROAS; con una fuente nombrada, también los costos por agenda, asistencia y venta y los pasos del embudo; «palabras clave» da el ranking (por entrantes, agendas, ventas, ROAS, gasto, CPL o calificados) o una palabra con sus cifras; «segmento A» acota como el selector (sin costos ni ROAS, porque el gasto no se parte). Sin período dicho, los últimos 30 días, como la pantalla. **Programas** (`programas_analitica.resumen`, admin, operador y las dos direcciones): AL, RR y SI con ventas, clientes, New Cash, cash total, ticket, LTV y, si hay campañas etiquetadas, gasto, CAC y ROAS; sin período, este mes. **Workshop** (`WorkshopEvent.to_dict`, los roles de `workshop_required`): el embudo del último taller o del más cercano a la fecha dicha, o una línea por cada uno de los últimos N. Se reconocen antes que las métricas del dashboard («cac de setting» es Marketing, no el CAC de los closers).
- **Qué se pierde:** las correlaciones de Workshop piden interpretar: siguen yendo al cerebro. Los totales entre talleres los suma la pantalla: quedan para cuando esa cuenta pase al backend, con Finanzas, Hiring y Agendas v2. Los costos chicos se muestran con centavos y los grandes redondeados.
- **Consecuencias:** sin migración. Los ADR-W330 y W331 se habían numerado W316 y W317, que ya usaba otra sesión: se corrigieron en el registro, la bitácora y el código.

## ADR-W333 · Dari le escribe por WhatsApp desde su número, en Confirmar, Seguir y la ficha
- **Fecha:** 2026-12-03 · **Subsistema:** WhatsApp (`app/whatsapp/linea_escribir.py`, `api_linea.py`) y frontend (`components/whatsapp/`, Confirmar, Seguir de triage, cabecera de la ficha) · **Estado:** implementada · Primera tarea del proyecto «El número de Dari en Work» (sigue a ADR-W316, mockup `docs/mockups/numero-dari`)
- **Contexto:** reunión de estrategia del 30/11: Dari confirma desde su teléfono, fuera de Work. Con el +55 ya en la Cloud API (ADR-W316), faltaba que pudiera escribirle a un lead por confirmar sin salir de Work y que la conversación le quedara en el Inbox.
- **Decisión:** quien es dueño de una línea (Dari; admin y operador, también) ve, en Confirmar, en Seguir y en el teléfono de la ficha, «Escribirle por WhatsApp» en vez del link a wa.me. El modal lista las plantillas aprobadas de la cuenta de ese número, ya completas con los datos de la agenda (nombre, día y hora en la zona del lead, closer, link de la llamada), con `confirmacion_agenda` primero, y la manda desde el número. La conversación es la de la línea (`wa:<tel>@dari`), queda asignada a su dueño y guarda la agenda (`variables.agenda_id`). Qué dato va en cada `{{n}}` lo dice el ejemplo que Meta guarda de la plantilla (`#lead_name#`, `#dia_call#`, `closer`…): una plantilla con variables que Work no sabe completar (teléfono, grupo, fuente: los avisos al equipo) no se ofrece; sin ejemplo, un único `{{1}}` es el nombre.
- **Qué se pierde:** todavía no hay motivos ni porcentaje de respuesta: se ven todas las plantillas aprobadas del número (más de 30). Una plantilla cuyo ejemplo en Meta no use esos nombres no aparece hasta que se cree con ellos. El que no tiene número sigue abriendo su WhatsApp personal.
- **Consecuencias:** sin migración. Siguen, en el mismo proyecto: plantillas por motivo con su porcentaje, la tarjeta de la llamada en el chat, «Confirmo» que confirma solo, los recordatorios desde el +55 y las sugerencias de Dari.

## ADR-W334 · Los leads con agenda de Dari pasan a ella en el Inbox, por los dos números
- **Fecha:** 2026-12-03 · **Subsistema:** WhatsApp e Inbox (`app/whatsapp/linea_asignar.py`, vuelta de WhatsApp del reloj en `automatizaciones/servicio.py`) · **Estado:** implementada · Sigue a ADR-W316 y W333
- **Contexto:** Dari no tenía ninguna conversación asignada en el Inbox. Les escribe a sus leads desde los dos números (el principal y el +55), pero solo recibía lo que entraba al +55, y desde que su línea existe (01/12) no entró nada. Las conversaciones del principal van al reparto de setters aunque el lead ya esté en sus manos.
- **Decisión:** en cada vuelta del reloj, las conversaciones de WhatsApp (con el principal y con su línea, en cualquier forma del número) de los leads con una agenda en su Confirmar (todas las que tienen closer y no pasaron, ADR-W200) o en su Seguir (sus seguimientos de triage) quedan a su nombre. Antes de agendar el lead es del setter; desde la agenda, de Dari. Cada conversación se pasa una vez por agenda (`variables.agenda_de_linea`): si alguien la reasigna a mano, queda así hasta otra agenda. Vale para cualquier línea con dueño.
- **Qué se pierde:** el setter deja de ver la conversación de WhatsApp de su lead una vez que agenda. Las de Instagram no se tocan. Las tres conversaciones que entraron al +55 antes del 01/12 quedan como estaban (una es una prueba de Dari y otra ya se contestó desde el principal).
- **Consecuencias:** sin migración. Al subirlo, de las 45 agendas de Dari solo una tenía conversación de WhatsApp en Work: su Inbox se llena a medida que les escribe desde Work (ADR-W333) o le escriben a los números.

## ADR-W335 · Cargar links: sin Publicador, elegir entre videos del mismo lugar y cargar sólo algunos creativos
- **Fecha:** 2026-12-03 · **Subsistema:** Learnation Marketing (`app/marketing_app/pagina.html`, Cargar links) · **Estado:** implementada
- **Contexto:** al leer la carpeta de editados, Cargar links entraba también a Publicador (las copias que arma Preparar videos) y esas copias caían en «Sin ubicar» con «Otro video ya va a…», aunque el creativo ya estaba cargado. No se distinguía el nombre del anuncio (el de Meta) del nombre del archivo en Drive, y no había forma de cargar un solo creativo.
- **Decisión:** la carpeta Publicador no se lee. Si dos videos caen en el mismo lugar de un creativo, no van a «Sin ubicar»: se listan debajo del elegido con «Usar este»; gana el que elegiste, si no el que ya estaba cargado, si no el primero. Si el elegido ya está cargado, los otros quedan plegados («Ver»). Cada fila marca «Meta» (nombre del anuncio) y «Drive» (nombre del archivo). Cada creativo con videos nuevos tiene una casilla: destildado, «No se carga» y Cargar lo saltea.
- **Qué se pierde:** un video nuevo que alguien guarde adentro de Publicador no se ve en Cargar links. La elección de cuál video va dura mientras el cargador está abierto.
- **Consecuencias:** sin migración.

## ADR-W336 · «Se presentó y no cerró» también agenda una 2ª llamada
- **Fecha:** 2026-12-03 · **Subsistema:** Ficha, árbol de Resultado (`components/ficha/arbolResultado.preguntas.js`, `.payload.js`, `arbolResultado.js`) · **Estado:** implementada
- **Contexto:** pedido de Mario: cuando se presenta la oferta y no se cierra, muchas veces es porque el lead no decide solo y hay que volver a hablar con el decisor. El closer solo podía elegir «Programar seguimiento» o «Lead perdido»; la 2ª llamada existía únicamente si NO se presentaba la oferta.
- **Decisión:** «Agendar 2ª llamada» va primera en «Se presentó la oferta pero no se cerró. ¿Siguiente acción?» (no en Momentum). Lleva al mismo formulario (fecha, hora, qué falta cubrir) y guarda igual que la 2ª llamada sin oferta: vuelve a Por confirmar y la reagenda viaja como `segunda_llamada`. La objeción sigue siendo obligatoria antes.
- **Qué se pierde:** nada: las otras dos opciones siguen.
- **Consecuencias:** sin migración ni cambios de backend.

## ADR-W337 · Formulario dice «decide solo», la llamada dice «sin decisor»: qué fue
- **Fecha:** 2026-12-04 · **Subsistema:** Ficha › Resultado (`arbolResultado.preguntas.js`, `.payload.js`), backend (`app/services/decisor_contradice.py`, `ficha_acciones_service`), Analizar › Por qué compran (`comercial_por_que.py`, `PorQueCompran.jsx`) · **Estado:** implementada
- **Contexto:** pedido de Mario: hay leads que en el formulario ponen «No, depende 100% de mí» y en la llamada no está el decisor. No se sabía si era una objeción para no comprar o una situación real, ni cuántos eran.
- **Decisión:** si el closer marca «No, sin decisor» y el formulario decía que decide solo (`utils/decisorFormulario.js`, la misma lectura que la tarjeta de Confirmar), la pregunta siguiente es «En el formulario dijo que decide solo. ¿Qué fue?»: Objeción, Situación real u Otro, con comentario (obligatorio en Otro). Se guarda como `lead_event_logs` `decisor_contradice` (con la respuesta del formulario en el `payload`), también en una venta. Analizar › Por qué compran suma «Decía que decide solo»: cuántas de las llamadas con show up del período lo marcaron y el reparto por tipo, con los comentarios.
- **Qué se pierde:** los reportes anteriores no tienen esta respuesta: el bloque cuenta desde hoy. Si el formulario no se entiende (ni «sí» ni «no»), no se pregunta.
- **Consecuencias:** sin migración. La clave `decisor_contradice` solo viaja cuando hay contradicción: el contrato del reporte sin venta no cambia.

## ADR-W338 · «Pasar» dice Libre u Ocupado a la hora de la llamada, y deja pasarlo de todas formas con confirmación
- **Fecha:** 2026-12-04 · **Subsistema:** Ficha, cabecera (`piezas/PasarCloser.jsx`), backend (`app/services/ficha_pasar_closer.py`, `GET /ficha/<id>/closers-libres`, `reasignar`) · **Estado:** implementada
- **Contexto:** pedido de Mario: el desplegable «Pasar el lead a» decía «Libre» por no tener agendas hoy en Work, y al elegirlo el pase lo frenaba porque el closer tenía ese horario ocupado en su Google Calendar.
- **Decisión:** al abrir el desplegable se lee, para cada closer, su Google Calendar y sus agendas de Work en la ventana de esta llamada (lo mismo que `manual.verificar_horario`, sin bloquear): «Libre», «Ocupado a esa hora» o «Sin calendario conectado». Elegir a uno ocupado abre un aviso con «Pasarlo a otro closer», «Cancelar» o «Agendar de todas formas»; esto último pide confirmar que ese closer dijo que puede, y el pase va con `forzar` + `confirmado` (el backend exige los dos), queda anotado en la bitácora y el evento se crea en su calendario igual. El evento ya seguía al closer nuevo (`evento_sigue`): se crea en el calendario que tiene configurado, con Meet e invitación al lead.
- **Qué se pierde:** abrir el desplegable tarda lo que tarda leer el calendario de cada closer («Revisando…»). En una llamada que ya pasó queda la pista de siempre.
- **Consecuencias:** sin migración. El selector salió de `FichaHeader.jsx` a su pieza.

## ADR-W339 · 2ª llamada: el horario se revisa al elegirlo, el evento es opcional y hay mensaje para Dari
- **Fecha:** 2026-12-04 · **Subsistema:** Ficha › Resultado (`arbolResultado.preguntas.js`, `tabs/HorarioLibre.jsx`, `.payload.js`), backend (`app/services/segunda_llamada_opciones.py`, `GET /ficha/<id>/horario-libre`, `ficha_acciones_service`, `closer_service.process_agenda`, `manual.terminar`), Confirmar (tarjeta y pestaña Confirmación) · **Estado:** implementada
- **Contexto:** pedido de Mario: al agendar la 2ª llamada, el «El closer ya tiene algo a esa hora» aparecía recién al guardar el reporte, sin salida. Además a veces el evento ya lo creó a mano, y quiere poder pedirle algo a Dari (mandar material) para esa llamada.
- **Decisión:** con fecha y hora puestas, la pregunta revisa el Google Calendar y las agendas del closer en el momento («Libre», «Ocupado», «Sin calendario»); ocupado frena el paso hasta elegir otro horario o «Agendar de todas formas» (`reagenda.forzar`, solo para la hora revisada). La hora pasa a ser obligatoria. «No crear el evento (ya lo creé a mano)» (`reagenda.sin_evento`): no se crea evento ni invitación y, si se mueve la misma agenda, se suelta el evento viejo sin tocar Google. «Dejarle un mensaje a Dari» abre un texto obligatorio que queda en `agenda_payload['mensaje_confirmacion']` de la agenda de la 2ª llamada (con quién lo dejó) y en la bitácora; se ve en la tarjeta de Confirmar (etiqueta y texto) y arriba de la pestaña Confirmación.
- **Qué se pierde:** nada: sin marcar ninguna opción el pedido es el de siempre. La reagenda con fecha todavía no tiene estas opciones.
- **Consecuencias:** sin migración.

## ADR-W340
- **Fecha:** 2026-12-04 · **Subsistema:** Ficha › Resultado, 2ª llamada (`CampoArbol.jsx` tipo `interruptor`, `tabs/HorarioLibre.jsx`, `TabResultado.jsx`), backend (`segunda_llamada_opciones.hora_del_lead`, `avisos_discord` tipo `segunda`, `manual.terminar(avisar_discord)`).
- **Contexto:** pedido de Mario sobre ADR-W339: el aviso de horario ocupado se aplastaba en una columna, las opciones eran casillas en negativo («No crear el evento») y faltaba ver la hora del lead y poder avisar en Discord.
- **Decisión:** las opciones pasan a interruptores en un bloque (toda la fila se toca, dice Activado/Desactivado): «Evento en Google Calendar» y «Avisar en Discord» prendidos por defecto, «Mensaje para Dari» apagado. El aviso de ocupado va a todo el ancho. Debajo del horario, la misma hora en la zona del closer y en la del lead (la de su WhatsApp). Discord recibe la 2ª llamada como «2ª llamada agendada», también cuando la agenda se mueve en la misma fila (todos los closers, no solo Mario).
- **Qué se pierde:** nada; apagar Discord es lo único nuevo que hay que acordarse de hacer si no se quiere el aviso.
- **Consecuencias:** sin migración. El pedido manda `sin_discord` solo si se apaga.
## ADR-W341 · Aviso interno al confirmar una agenda y señas aparte de Por cobrar
- **Fecha:** 2026-12-04 · **Subsistema:** avisos (`avisos_service`, `ficha_acciones_service.confirmacion`) y Por cobrar (`CloserDashboardService._pending_collections`, `ComercialService._estado_cartera`, `PanelPorCobrar.jsx`) · **Estado:** implementada · Sale de la reunión de Ventas del 03/12/2026
- **Contexto:** Mario quería enterarse cuando Dari confirma una agenda; por WhatsApp cada plantilla cuesta. Y en Por cobrar el saldo de quien solo pagó la seña se sumaba como deuda (vencida o sin cronograma), aunque una seña es una promesa: inflaba lo que mira Marlon.
- **Decisión:** al marcar «Listo · 100% confirmado», la campanita avisa al closer de la agenda y a los admins (tipo nuevo `agenda_confirmada`, que cada uno puede apagar; quien confirma no se avisa a sí mismo). En Por cobrar, un cliente cuyos pagos de ventas vivas son todos señas sale del total, de vencido, por vencer y sin cronograma, y se muestra aparte («Aparte: $X en señas»), con su estado «Solo seña» en la tabla Clientes.
- **Qué se pierde:** el total de Por cobrar baja (ya no cuenta los saldos de seña) y deja de coincidir con la suma de deudas de todos los clientes. No hay aviso por WhatsApp ni push: solo la campanita.
- **Consecuencias:** sin migración.

## ADR-W342 · La campaña por defecto solo toma mensajes con forma de palabra clave
- **Fecha:** 2026-12-04 · **Subsistema:** Inbox, motor (`campanas.parece_palabra`, `motor._campana_por_defecto`) · **Estado:** implementada · Sale del reporte de Elías en #💰-sales (03 y 04/12/2026)
- **Contexto:** la campaña «Sin palabra clave (por defecto)» (ADR-W135) arrancaba Lead Magnet con el primer mensaje de cualquier contacto nuevo. En dos días fueron 14 flujos, la mayoría DMs para Mario: closers que se ofrecían, conocidos, links de spam. Mario tenía que escribir «soy Mario, no un bot».
- **Decisión:** la campaña por defecto solo toma un primer mensaje con forma de palabra clave: de 3 a 30 letras, hasta 3 palabras y sin links ni puntos. «COMPETENCIA» o «Comeptencia» siguen entrando; «Hola Mario, soy closer…» queda para una persona.
- **Qué se pierde:** un lead nuevo que escribe una frase larga («hola quiero info del curso») ya no recibe el flujo solo; lo atiende el setter.
- **Consecuencias:** sin migración. COMPETENCIA no está en ninguna campaña: entra por la de por defecto hasta que se sume a una.

## ADR-W343 · Seguimientos: los automáticos cuentan solos y el número va por etapa
- **Fecha:** 2026-12-04 · **Subsistema:** Inbox (`seguimientos_hechos.numerados/resumen`, `RachaLead.jsx`, `MarcaSeguimiento.jsx`) · **Estado:** implementada · Pedido de Paula en #💰-sales (02/12/2026)
- **Contexto:** los seguimientos que manda la cadencia (`nodo_id='seguimiento'`) no contaban ni se podían marcar. Y la ficha decía «5 seguimientos» sin separar por etapa; Paula los numera por etapa (cualificación 1, 2, 3; dolor 1, 2, 3) para saber cuál mandar.
- **Decisión:** los de la cadencia cuentan solos como seguimiento en la conversación (filtros, anillo, número del chat) y se ven con la etiqueta «Seguimiento N · auto», sin marcar. El número de cada seguimiento vuelve a 1 cuando el lead contesta o cuando cambia la etapa, y lleva la etapa («Seguimiento 2 · Dolor»). El anillo suma el desglose por etapa.
- **Qué se pierde:** el número ya no sigue corriendo al cambiar de etapa sin respuesta. Los automáticos no suman en las estadísticas del setter (`del_setter`) ni en su reporte: no los escribió él.
- **Consecuencias:** sin migración; la etapa se saca del historial de `ig_fases`.

## ADR-W344 · Un paso de la Guía que «pasa a la siguiente» mueve al lead cuando contesta
- **Fecha:** 2026-12-04 · **Subsistema:** Inbox, Guía (`guia_avance.py`, `motor.procesar`, `whatsapp/entrantes`, `Composer.jsx`, `PasoGuia.jsx`) · **Estado:** implementada · Pedido de Paula en #💰-sales (02/12/2026)
- **Contexto:** mandar un paso con `avanza` (por ejemplo «Método») pasaba la conversación a Dolor al salir, antes de que el lead respondiera, y con un paso de otra etapa la pasaba a la siguiente de esa etapa.
- **Decisión:** al mandar no se mueve nada. Cuando el lead contesta (Instagram o WhatsApp), si lo último que salió de la Guía antes de su respuesta es un paso con `avanza` de la etapa en la que está, pasa a la siguiente del embudo y queda el evento en el chat. En el editor de la Guía el selector dice «Cuando contesta».
- **Qué se pierde:** si el lead nunca contesta, la conversación queda en la etapa del paso (que es donde está de verdad).
- **Consecuencias:** sin migración.

## ADR-W345 · Finanzas › Procesadores: los cobros de Stripe y Hotmart en una lista, y el mes junto al título
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas (`procesadores_service.py`, `GET /public/finance/procesadores`, `VistaProcesadores.jsx`, `Titulo` de `piezas.jsx`, `conciliacion_csv.ALIAS`) · **Estado:** implementada · Pedido de Mario (04/12/2026)
- **Contexto:** Mario quería ver, por fecha, cada pago que entró por las plataformas, con nombre, correo, cuánto entró, cuánto descontó la plataforma y por cuál, y poder filtrarlo. Los cobros ya se guardaban al subir los CSV (`ConciliacionMovimiento`), pero solo se veían cruzados con las ventas en Diferencias y Cobros. Además, la píldora del mes no aparecía: el título de las vistas usaba la clase `.vt`, que es la de las ventanas flotantes (`position:fixed`), y quedaba encima de la barra tapándola. Y el export nuevo de Hotmart trae «Precio Total» en la moneda del comprador (MXN, CLP, COP), que se leía como el bruto en dólares.
- **Decisión:** nueva sección «Procesadores» en el dock de Finanzas: los cobros de los CSV del período, del más viejo al más nuevo, en la lista estándar (`ListaConfigurable`), con búsqueda por nombre o correo, filtro y agrupación por plataforma o persona, la fila de totales y el botón para subir CSV. Arriba: lo que entró, lo que se quedaron las plataformas (y su %) y el reparto por plataforma. Los montos son netos; el bruto no se muestra. El título pasa a `.fz-vt` y la píldora del mes va a la derecha del título de cada vista de la app de Finanzas (en Registros sigue en la barra). Hotmart toma «Precio Total Convertido» antes que «Precio Total», y «Estatus» cuenta como columna de estado (se omiten reembolsos y cancelaciones). El Dashboard muestra el signo de Diferencias una sola vez.
- **Qué se pierde:** nada de lo que había. Un CSV de Hotmart de ese formato que ya se haya subido antes de este cambio quedó con el bruto en moneda local: hay que borrar esa carga y volver a subirla (la clave lleva el bruto, así que si no se borra quedan las dos).
- **Consecuencias:** sin migración.
## ADR-W346 · Confirmación absorbe Comunicación: etapa vertical y dos hilos de notas con «@»
- **Fecha:** 2026-12-04 · **Subsistema:** Ficha › Confirmación (`tabs/TabConfirmacion.jsx`, `tabs/confirmacion/HiloNotas.jsx`, `NotaFija.jsx`, `useHilosNotas.js`, `confirmacion.css`), pestañas (`estadoFicha.js`, `FichaTabs.jsx`, `FichaLeadModal.jsx`), backend (`estado_lead.py`, `ficha_lead_secciones.notas`, `ficha_acciones_service.nota`, `lead_log_service.TEMAS_NOTA`) · **Estado:** implementada
- **Contexto:** pedido de Mario: la pestaña Confirmación repetía con un aviso verde «Lead 100% confirmado» lo que ya dice el stepper, y las notas del equipo estaban aparte, en Comunicación, sin separar lo de confirmar la llamada de lo que el closer necesita para hacerla. Las llena sobre todo el triage.
- **Decisión:** sin el aviso. El stepper (Por contactar → Contactado → Confirmado, mismo comportamiento) va de arriba abajo a la izquierda y, a la derecha, dos hilos: «Notas de confirmación» y «Notas para la llamada». En cada uno cualquiera escribe y etiqueta con «@» (`CampoConMenciones`), y a los nombrados les llega el aviso como antes (sin nombrar a nadie, al setter). Cada nota nueva guarda su hilo en `lead_event_logs.payload['tema']` (`confirmacion` | `llamada`); el GET la devuelve con `tema`, `tipo` y `agenda_id`. Las notas sin tema (las de antes, objeciones, motivos, la del triage al closer, las citas del Inbox) van en «Notas para la llamada»; los comentarios de la Academia, en «Notas de confirmación» (los anota Dari, que es quien confirma). La vieja «Nota para la llamada» queda fija arriba del hilo de la llamada, se edita con el lápiz (o se crea con el alfiler) y sigue escribiendo `nota_llamada` y `closer_notes`. «¿Cambió algo con la llamada?» y el CTA quedan abajo. La pestaña Comunicación desaparece: Confirmación se ve siempre (`estado.confirmable` dice si hay algo que confirmar); sin nada que confirmar se llama «Notas», va al final y muestra solo los hilos. El contador de notas pasa a esa pestaña y lo que abría Comunicación (campanita de notas, Compartidos conmigo, `pestanaInicial='com'`) abre Confirmación.
- **Qué se pierde:** el hilo único por fecha: lo viejo queda todo en «Notas para la llamada». El aviso verde de confirmado.
- **Consecuencias:** sin migración. El aviso de la campanita dice el hilo («Nota de confirmación · X», «Nota para la llamada · X»). Los tests que esperan la pestaña `com` (`test_estado_lead.py`, `estadoFicha.test.js`, `FichaLeadModal.test.jsx`) quedan por actualizar; `TabComunicacion.test.jsx` se fue con su componente.

## ADR-W347 · Finanzas › Diferencias: lo reportado contra lo que pagó, por tamaño de la diferencia
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas › Diferencias (`Diferencias.jsx`, `finanzas.css`) · **Estado:** implementada · Pedido de Mario (04/12/2026)
- **Contexto:** Mario quiere asegurarse de que se reportó el monto que la persona pagó; la comisión del procesador no es una diferencia (las comisiones se pagan sobre lo que queda). La tarjeta «Ingresado» mostraba el neto en grande, las filas se separaban por Stripe y Hotmart (que no le importa), los botones de cada fila eran íconos sin texto y lo que ingresó sin reporte o se reportó sin ingresar no decía con qué podía ir.
- **Decisión:** «Ingresado» muestra en grande lo que pagaron (el bruto) y debajo lo que se quedó la pasarela y lo que llegó; cada fila muestra la comisión aparte, que no cuenta. Sin el selector de pasarela: los filtros son Pendientes, Menos de $10, $10 o más, Ingresó sin reporte, Reportado sin ingreso, Coinciden, Revisadas y Todas (`UMBRAL_CHICA`, `tipoDe`); el estado de la fila dice «Diferencia chica/grande», «Sin reporte» o «No ingresó». Acciones con texto: «Usar ingresado» (principal, pone lo que pagó como lo reportado, con confirmación) y «Revisada» (en su lugar, con nota opcional). Las filas solas dicen qué pasó («Ingresó en Stripe y nadie lo reportó») y la pista del candidato libre que mejor las explica (misma persona por correo o nombre, mismo monto, la otra pasarela, a pocos días), que abre el detalle. «Subir CSV de procesadores» va arriba de la tabla. El cruce sigue siendo el de `conciliacion_service` (correo, ficha, correo cortado, nombre; 3 días; mismo monto, pago partido, misma persona).
- **Qué se pierde:** ver las filas y los KPIs de una sola pasarela (la pasarela sigue en cada fila y en el buscador).
- **Consecuencias:** sin cambios de backend ni migración. `Diferencias.test.jsx` espera el selector de pasarela y los textos viejos: queda por actualizar.

## ADR-W348 · Conciliación (antes Procesadores): pagos cargados a mano y el CSV de Hotmart que corrige lo que leyó mal
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas (`procesadores_service.py`, `api/public/procesadores.py`, `PagoManual.jsx`, `conciliacion_service.guardar_carga`, `conciliacion_csv.leer`) · **Estado:** implementada · Pedido de Mario (04/12/2026), sigue a ADR-W345
- **Contexto:** Mario quería sumar a la lista un pago por transferencia que no está en ningún CSV, y que la sección se llame «Conciliación» y vaya justo después del Dashboard. En noviembre decía «Entró $354 · se quedaron las plataformas $9.236»: un export de Hotmart subido antes de W345 se había leído con el bruto en pesos mexicanos, y volver a subirlo duplicaba los cobros en lugar de arreglarlos (la clave lleva el bruto).
- **Decisión:** la sección pasa a llamarse «Conciliación» y va segunda en el dock (el id sigue siendo `procesadores`, para no romper links ni el dock guardado; los títulos se renumeran). Botón «Agregar pago» (fecha, nombre, correo, monto, nota): se guarda como un cobro más con pasarela `transferencia`, entero y sin comisión, en su propia carga; se borra desde su fila. Los manuales quedan fuera de la conciliación de Diferencias, de su lista de cargas y del promedio de comisiones, que son solo de Stripe y Hotmart. Al subir un CSV, una fila que ya estaba con otro bruto (misma pasarela, hora, persona y neto) se corrige en su lugar (`corregidas`). El lector toma como bruto desconocido un Hotmart cuyo bruto pasa del doble de lo que llegó, y la lista no muestra la comisión de los que ya estaban así.
- **Qué se pierde:** un pago manual no se cruza con la venta reportada en Diferencias.
- **Consecuencias:** sin migración.

## ADR-W349 · Resultado › Proceso: el guion de discovery dentro de la ficha, personalizado y con Learnito
- **Fecha:** 2026-12-04 · **Subsistema:** Ficha › Resultado (`tabs/TabResultado.jsx`, `FichaLeadModal.jsx`, `ficha.css`, `proceso/`), backend (`api/ficha/proceso.py`, `proceso_llamada_service.py`, `ficha_lead_service.ficha`) · **Estado:** implementada · Pedido de Mario (04/12/2026)
- **Contexto:** los closers seguían el «Guion de Discovery» en un artifact aparte: copiaban el nombre, volvían a preguntar lo que el lead ya había contestado en el formulario, el triage o la confirmación, y lo anotado se perdía con la pestaña. El artifact es la fuente del contenido; el diseño tiene que ser el de Work.
- **Decisión:** en el progreso de Resultado, «Proceso» va entre Confirmado y Resultado. Al abrirlo la ficha pasa a casi pantalla completa (`fi-modal--amplia`, se achica con un botón y vuelve al salir). Una etapa por vez (0 a 10, con `#etapa-N` como ancla y para abrir desde un link) con «Siguiente», «Volver arriba» y el riel de etapas a la izquierda para saltar a cualquiera; cada frase se toca al decirla y la vista baja a la siguiente. Los `[huecos]` se llenan con lo que dijo (o se sugieren, pintados distinto) y las frases dinámicas del artifact (origen, motor, cuello de botella, ayuda previa, reframes, consecuencia…) se arman con sus palabras. A la derecha, «Lo central»: especialidad, puntaje y fecha, lo que lo mueve, dolores, problemas y objeciones (cada chip lleva a su etapa), el termómetro de «¿Entró?», Learnito y lo que Work ya sabía (formulario, confirmación, triage, setting, equipo). Ese contexto arranca el proceso: especialidad y autonomía vienen puestas y quedan «Ya lo dijo antes», y al lado de cada pregunta que ya contestó en otro lado aparece la respuesta con «Usar». El estado entero (frases dichas, respuestas, objeciones, reloj, notas) se guarda solo, 900 ms después del último cambio, en `agenda_payload['proceso_llamada']` por `PUT /api/ficha/<id>/proceso` (permiso `reportar`: dirección, closer, triage), sin recargar la ficha. La bitácora del lead recibe un evento al arrancar y otro al pasar el 90%. Learnito (el «Analizar con IA» del artifact) lee lo anotado y el contexto por `POST /api/ficha/<id>/proceso/lectura`, con `ClaudeService` (Haiku 5.5, `feature='proceso_llamada'`, salida por herramienta) y devuelve notas con la etapa donde repreguntar; se prende con un switch, lee solo unos segundos después de cada cambio y, sin clave (503), se apaga y queda la lectura por palabras clave. La objeción marcada en Proceso precarga la de Resultado si el closer no escribió otra.
- **Qué se pierde:** el artifact como lugar del guion para los closers (sigue siendo la fuente del contenido: un cambio de guion se copia a `proceso/guion.js` y `catalogos.js`). No se precargan «¿Decide solo?» ni «¿Se presentó la oferta?»: son preguntas de opciones del árbol y, puestas de antemano, el árbol las daría por contestadas. Del artifact no se portó la clasificación «individual / para otros» por renglón (queda el selector del caso en la etapa 8) ni las tarjetas «Anotar en Problemas».
- **Consecuencias:** sin migración ni variables nuevas. La ficha trae `proceso` (null si no se usó). No toca `agent/ask` ni las herramientas de Learnito: la tabla de paridad con la Academia no cambia. El modelo vigente queda en `docs/MODELO/PROCESO_LLAMADA.md`.

## ADR-W350 · Conciliación en dos pestañas y Diferencias centrada en lo que llegó, lo reportado y la diferencia
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas (`VistaConciliacion.jsx`, `NucleoDiferencias.jsx`, `Diferencias.jsx`, `conciliacion_service._nucleo`) · **Estado:** implementada · Pedido de Mario (04/12/2026), sigue a ADR-W347 y W348
- **Contexto:** Diferencias era una sección aparte con un puente (sistema → pasarelas → llegó) que nombraba a cada persona, cuatro tarjetas con cifras que no coincidían con el puente ni con Conciliación (el ingresado suponía que toda transferencia reportada había llegado y dejaba afuera las cargadas a mano) y una fila de nueve filtros. Mario quiere ver primero cuánto entró de verdad a los bancos, cuánto se reportó y la diferencia, y después ir bajando los pendientes.
- **Decisión:** Conciliación tiene dos pestañas junto al título y al mes: Procesadores y Diferencias (que sale del dock; los links a Diferencias abren esa pestaña). Arriba de Diferencias, en grande y después de comisiones: «Llegó a los bancos» (los cobros de los CSV más las transferencias cargadas a mano, lo mismo que suma Procesadores), «Se reportó» (las ventas por las pasarelas con CSV más las transferencias del sistema, menos la comisión que estima Finanzas) y la diferencia; debajo de cada una, la cifra antes de comisiones, y dos barras que comparan lo que llegó con lo reportado. Se van el puente y las cuatro tarjetas. La lista tiene una sola barra: el filtro en un desplegable (arranca en Pendientes) con su cuenta, el buscador y el ícono para subir los CSV.
- **Qué se pierde:** el desglose por persona del puente (Claudia, Flor) y los contadores de pendientes por tipo a la vista: quedan en el filtro.
- **Consecuencias:** sin migración. «Después de comisiones» de lo reportado es una estimación (`tasa_promedio`); «antes de comisiones» compara montos exactos. El KPI «Diferencias» del Dashboard sigue saliendo del puente de Cobros.

## ADR-W351 · Payroll en tres pestañas: Fijos, Comisiones y A pagar
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas (`VistaPayroll.jsx`, `PestanaFijos.jsx`, `PestanaComisiones.jsx` (antes `VistaComisiones.jsx`), `FinanzasApp.jsx`, `DashboardComercial.jsx`) · **Estado:** implementada · Pedido de Mario (04/12/2026)
- **Contexto:** Comisiones era su propia vista del dock y el sueldo base solo se tocaba en Registros › Nómina e integrantes. Mario quiere configurar lo fijo y las comisiones en Payroll y ver ahí lo que hay que pagar: bases más comisiones.
- **Decisión:** Payroll lleva tres pestañas junto al título, cada una con su monto (fijos + comisiones = a pagar): «Fijos», el sueldo base de cada persona por área, editable en borrador con «Guardar y aplicar» (en un mes actual o futuro se guarda en el integrante y en la nómina del mes; en un mes pasado, solo en ese mes); «Comisiones», los porcentajes (`EditorTasas`) y quién cobra cuánto; «A pagar», lo que era Payroll. Comisiones sale del dock: un link viejo (`?s=comisiones`) abre Payroll y `onIr('comisiones')` abre esa pestaña. Profit pasa a ser 03. La pestaña elegida queda guardada en el navegador (`finanzas.payroll.pestana`).
- **Qué se pierde:** Comisiones a un toque desde el dock.
- **Consecuencias:** sin backend nuevo ni migración (usa `PUT /public/finance/team-members/<id>` y el POST parcial de la nómina). Guardar un fijo crea la fila del mes del integrante si no estaba.

## ADR-W352 · Payroll › Comisiones: los porcentajes se configuran en una ventana por pasos, Fulfillment y después Ventas
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas › Payroll (`EditorTasas.jsx`, `editorTasas.css`) · **Estado:** implementada · Pedido de Mario (04/12/2026)
- **Contexto:** los porcentajes de comisión eran una tabla grande en la pestaña, con una pestaña por programa de Fulfillment y una de Ventas mezcladas en la misma fila; Mario quería configurar por un lado Fulfillment y por otro Ventas, en orden y más fácil.
- **Decisión:** en la pestaña queda un resumen por área (Fulfillment: lo que entró por programa y la comisión del período; Ventas: el % de cada persona) con «Configurar». La configuración se abre en una ventana (`Modal` estándar) con dos pasos: 1 Fulfillment (los programas como pestañas, la tabla persona × fuente de siempre) y 2 Ventas (Setting, Closing y Director en grupos). «Siguiente: Ventas», «Atrás» y al final «Guardar y aplicar», que guarda todo junto desde el mes elegido. Cerrar la ventana no pierde lo cambiado: el resumen dice cuántos cambios faltan guardar y deja guardar o descartar.
- **Qué se pierde:** ver la tabla de porcentajes sin abrir la ventana.
- **Consecuencias:** sin cambios de backend (`getTasas`/`guardarTasas` iguales).

## ADR-W353 · Payroll › Fijos: congelar o eliminar a alguien del equipo
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas (`EquipoFijos.jsx`, `PestanaFijos.jsx`, `api/public/finance_equipo.py`, DELETE de `team-members`) · **Estado:** implementada · Pedido de Mario (04/12/2026), sigue a ADR-W351
- **Contexto:** Mario quiere sacar a alguien del equipo (eliminarlo o, al menos, congelarlo). Borrar a un integrante borraba en cascada su nómina de meses cerrados, y a los variables (setters, closers) la nómina los vuelve a crear al abrirse.
- **Decisión:** cada tarjeta de Fijos tiene dos íconos al pasar el mouse. «Congelar» (`POST /public/finance/team-members/<id>/congelar`) deja al integrante inactivo y borra sus filas vacías (sin pago, sin movimientos, sin salida de plata) desde el mes elegido: sale de la nómina desde ese mes; si ese mes ya tiene algo pagado, sigue en ese mes y sale desde el siguiente. Los congelados van al final de Fijos con «Reactivar». «Eliminar» pide confirmación (con «Congelar» como alternativa) y el servidor lo frena con 409 si la persona tiene nómina guardada o es de los variables que se crean solos: a esos se los congela.
- **Qué se pierde:** eliminar desde Registros a alguien con pagos guardados (antes se borraba con su historial).
- **Consecuencias:** sin migración: usa `is_active`. Un mes pasado sin fila guardada deja de mostrar al congelado (la nómina incluye a los inactivos solo si tienen la fila del mes).

## ADR-W354 · Diferencias con dos lados, Equipo y Bancos, y un solo botón «Accionar» que resuelve fila por fila
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas (`Diferencias.jsx`, `diferencias/`, `VistaProcesadores.jsx`, `app/piezas.jsx`, `DashboardComercial.jsx`) · **Estado:** implementada · Pedido de Mario (04/12/2026), sigue a ADR-W350
- **Contexto:** la tabla de Diferencias no dejaba decidir: el estado era un chip en mayúsculas que se cortaba («DIFERENCIA GRA…»), cada fila tenía hasta cuatro botones (Usar ingresado, ficha, Revisada, editar) y el texto mezclaba dónde estaba cada cosa («Se reportó por Stripe y no está en su CSV»). El bloque «CSV subidos» repetía al pie lo que ya se sube desde Procesadores. Mario: «una cosa es el equipo, otra cosa es bancos».
- **Decisión:** los dos lados se llaman Equipo (lo reportado en el sistema) y Bancos (lo de los CSV de las pasarelas). Columnas: cliente, qué pasó («En bancos, no en equipo», «En equipo, no en bancos», «Montos distintos», «Diferencia chica», «Coincide»: punto y texto de color, entero), Equipo, Bancos, diferencia y un solo botón, «Accionar» (o «Ver» si ya está resuelta). Accionar abre la fila con los dos lados juntos, con qué otra fila suelta puede ir y las decisiones posibles, la sugerida primero (corregir equipo a lo de bancos, fue por la otra plataforma, editar a mano, cargar el pago en la ficha, ya lo revisé con nota). Al resolver se abre sola la siguiente pendiente y «Saltar» la deja para después. Las pistas suman a las del backend lo que se ve en el navegador entre lo suelto de los dos lados: correo parecido (lo de antes de la «@» igual, contenido o a dos letras), nombre parecido (una palabra de 4 letras o más, sin nombres de pila comunes) y mismo monto a 3 días o menos. «Es esta» une dos filas sueltas: quedan revisadas las dos, cada una con la nota de con cuál va. Los CSV subidos salen de Diferencias y se ven desde Procesadores con «Ver CSV» (con su borrar). En la cabecera de cada vista de Finanzas el mes va pegado al título y las pestañas contra la derecha, más grandes. Registros sale del dock; `?s=registros` sigue abriéndola.
- **Qué se pierde:** los atajos en la fila (Usar ingresado, Revisada, ficha) y los filtros por tipo como botones: todo pasa por Accionar y el filtro. Unir dos filas no las empareja en el backend: quedan revisadas con nota.
- **Consecuencias:** sin migración ni cambios de API. Diferencias pasa de 830 líneas a un archivo principal y cinco piezas en `finanzas/diferencias/` (`modelo.js`, `FilaDiferencia`, `Accionar`, `EditorVenta`, `carga`, `CargasCsv`). `Diferencias.test.jsx` quedó atrás del rediseño.

## ADR-W355 · Resultado › Proceso trae todo el artifact: tarjetas con acciones, individual o para otros y el riel con estados
- **Fecha:** 2026-12-04 · **Subsistema:** Ficha › Resultado › Proceso (`frontend/src/components/ficha/proceso/`) · **Estado:** implementada · Sigue a ADR-W349 · Pedido de Mario (04/12/2026: «tiene que pasar absolutamente todo»)
- **Contexto:** ADR-W349 dejó afuera la clasificación «individual / para otros» y las acciones de las tarjetas, y al revisar el artifact función por función faltaban más cosas: el riel sin estado a medias, el reloj que no arrancaba solo, el cuello de botella que no se llenaba con los problemas ya nombrados, el espectro de objeciones, textos de rótulos y atajos.
- **Decisión:** se porta todo lo que tiene sentido dentro de la ficha de un lead. Tarjetas «Profundizar lo que ya dijo» como en el artifact: van arriba de la etapa o ancladas (etapa 4 después de «Complemento», etapa 5 después de «Ayuda previa»), sin las objeciones ni lo dicho en la misma etapa, con la primera pregunta a la vista y «Ver las otras preguntas», «Otra pregunta» propia, «Anotar en Problemas» / «Anotar en Intentos pasados» (o «Anotado · ver»), el chip «Objeción» para marcarla, saltear y descartar. Las respuestas con varias cosas (porqué de la especialidad, objetivo, aclarar, concretar, origen, motor, placer, significado) y los renglones del objetivo emocional se marcan «Individual» o «Para otros» (`st.cl`); eso pinta «Lo mueve» en Lo central y sugiere el caso de la etapa 8. El riel muestra completa, incompleta (ámbar) o sin cubrir, la cuenta de frases y una burbuja con las tarjetas; un toque lleva a la primera frase que falta (o a las tarjetas) y la hace destellar, y un `[hueco]` sin llenar lleva a la respuesta que lo llena. Lo automático vive en `automaticos.js`: el cuello de botella se llena con los problemas nombrados y queda «Completada · ya lo dijo antes» hasta que el closer lo edita, «¿algo más que hayas ubicado?» se da por hecha con dos problemas, y el reloj arranca con la primera frase. Objeciones: aparecen cuando contestó si buscó ayuda, ordenadas por cuántas veces salieron, con la barra del espectro, «N veces», las que suenan en lo dicho en punteado y «No salieron en la llamada» abajo. Además: «Sugerida» en la pregunta de capa que conviene, la lista de capas con «Capa N», atajos de duración («desde el primer intento», «desde que se recibió»), escala 0-50-100, rótulos de ramas («Si dice «sí» · preguntale»), foco en lo que hay que anotar al elegir una rama, y el termómetro con su detalle en Lo central (más Alegrías y las objeciones con ×N).
- **Qué se pierde:** lo del artifact que solo existe porque era una página suelta no se porta: lista y base de leads, dashboard de KPIs, nuevo lead / roleplay, dock, guardado en el navegador o en la base compartida del artifact, tamaños y ocultar del riel y de Lo central, el cajón móvil de Lo central y el aura del encabezado. Lo que en el artifact era código muerto (los chips de «por qué no pasó», el «Marcar para trabajar» de tarjetas de objeción, que nunca se muestran) tampoco.
- **Consecuencias:** sin backend, migración ni variables nuevas; el estado suma `cl` (ya estaba reservado), `ses.st`, `sk_<nota>` y `nqo_<nota>`, y los procesos ya guardados siguen sirviendo. `docs/MODELO/PROCESO_LLAMADA.md` al día.

## ADR-W356 · Accionar más claro: quién vendió, monto, fecha y procesador en grande, análisis de pagos y cancelar la venta
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas › Diferencias (`diferencias/Accionar.jsx`, `diferencias/analisis.js`, `services/conciliacion_quien.py`, `api/public/conciliacion.py`) · **Estado:** implementada · Pedido de Mario (04/12/2026), sigue a ADR-W354
- **Contexto:** en la ventana de Accionar no se veía de quién era la venta, había mucha información con el mismo peso (correos, comisión) y lo importante (monto, fecha, procesador) no resaltaba. Las opciones no decían qué pasaba («Ya lo revisé») y no se podía cancelar una venta que no se pagó. Tampoco se buscaba si la persona tenía otro pago cerca (un pago partido en dos) ni qué unía a una sugerencia con la fila.
- **Decisión:** cada lado muestra en grande el monto y, abajo, fecha y procesador; el correo y la comisión, al pasar el mouse sobre el monto; «Pagó X» solo si pagó otra persona. Equipo dice el closer y el setter o, sin setter, el origen (setting, workshop, VSL…): el backend los agrega a cada venta de la conciliación con la misma cuenta de la nómina y de Procedencia. «Lo que encontré» (`analisisDe`) mira todas las filas y busca, a 5 días, pagos de la misma persona (misma persona en la base, correo igual o parecido, nombre parecido, de quien figura o de quien pagó): el cobro que completa lo que falta («partido en dos»), otra venta igual el mismo día («¿repetida?»), otros cobros o ventas. Cada sugerencia dice qué la une y qué no (mismo día o cuántos días antes o después, monto, procesador, correo, nombre) con tildes chicos; la fila de la lista suma el «mismo día / N días». Opciones nuevas: «Cancelar la venta» (`POST …/conciliacion/ventas/<id>/cancelar`: estado «Cancelada», sale de ingresos, conciliación y comisiones), «Fue por otro medio», «Todavía no pagó», «Cargar la venta» (en su ficha), «Excluir del payroll» (cuenta como ingreso, sin comisión) y, para un cobro que nadie reportó, «Suscripción o pago viejo» (queda resuelto, primero si es chico y no es de ningún cliente) y «No es una venta». El lado Equipo vacío dice a quién pertenece el cobro (el cliente de la base o «No es de ningún cliente») y avisa si el monto es chico, como la cuota de una suscripción vieja.
- **Qué se pierde:** el correo y la comisión a la vista.
- **Consecuencias:** sin migración. La conciliación tarda un poco más (corre la atribución una vez). Una venta cancelada desaparece de Diferencias; se vuelve a activar con `{cancelar: false}` (todavía sin botón). Cargar una venta de alguien que no es cliente sigue sin poder hacerse desde acá.
## ADR-W357 · Los avisos de Discord también al chat de la Academia, con Discord o sin él
- **Fecha:** 2026-12-04 · **Subsistema:** avisos al equipo (`app/services/discord_avisos/academia.py`, `envio.enviar` / `despachar` / `post_reporte`, `tarjeta.Aviso.para_academia`) · **Estado:** implementada · Va con Academia ADR-261 (la app del equipo con modo Chat)
- **Contexto:** el equipo deja Discord por el chat de la Academia, que ahora es una app con modo Chat y canales de Ventas. De los avisos de Work solo el resultado de la llamada llegaba al chat (`resultado.a_la_academia`); el resto (agendas, no califica, abandonos, llamadas del día, ventas, reportes) solo iba a Discord, y sin Discord configurado no salía nada.
- **Decisión:** un solo punto: todo lo que pasa por `envio` (y los reportes por `post_reporte`) se manda también a `POST /api/v1/chat/aviso` de la Academia, haya Discord o no. La tarjeta sale del `Aviso` cuando lo hay (`para_academia`, con chips, cajas y fichas), si no del embed de Discord, y si solo hay texto, como texto. Las menciones `<@id>` pasan a correos y a @nombre, `@everyone` a «todos» y las horas `<t:…>` a la hora de la empresa. Canales: agendas, no califica, abandonos y llamadas del día → Agendas de venta; ventas → Wins; reportes y reportes que faltan → Reportes de ventas; resultados → Agendas. El aviso de cancelación ya no depende de que Discord esté configurado.
- **Qué se pierde:** #onboardings no va al chat (el canal Onboarding de la Academia ya lo muestra desde su bitácora). Los reportes llegan como su texto, sin la imagen. Se quita `resultado.a_la_academia`: el resultado va por el mismo camino que el resto.
- **Consecuencias:** sin migración. Para apagar Discord alcanza con sacar sus variables: los avisos siguen llegando al chat.

## ADR-W358 · La comisión del Payroll se paga sobre lo que llegó a bancos, salvo que se elija lo de equipo
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas / Payroll (`base_comision_service.py`, `nomina_service.py`, `fulfillment_commission_service.py`, `commission_service.py`, Diferencias) · **Estado:** implementada · Pedido de Mario (04/12/2026)
- **Contexto:** la base de las comisiones era `cash_neto`: lo reportado menos la comisión promedio de la plataforma, salvo los pagos que Learnito verificó con comprobante. El CSV de las pasarelas no corrige las ventas (ADR-W107), así que una venta reportada que no entró, o que entró por otro monto, pagaba comisión sobre lo reportado. Mario: «las comisiones se pagan del monto real, de lo que está en los procesadores, no de lo que reportaron, siempre». Y la excepción: si por el tipo de cambio llegó 780 y se reportó 750, él puede elegir que valga lo de equipo y la comisión va sobre 750.
- **Decisión:** `base_comision_service.bases(ventas)` da la base de cada venta con el cruce de Diferencias (`conciliar`, guardado un minuto y renovado cuando entra o sale un cobro). Venta de Stripe o Hotmart cubierta por el CSV de su plataforma: el neto de su cobro en bancos, o 0 si no llegó. Sin CSV que la cubra todavía: lo reportado menos la comisión promedio (estimado). Transferencia u otro medio: lo reportado, como antes. Si en Accionar se elige «Tomar el de equipo» (montos distintos o «en equipo, no en bancos»), se guarda `raw_data['base_comision'] = {base: 'equipo'}` y la base es lo reportado menos la comisión promedio; «Volver a pendientes» la devuelve a bancos. La usan el Payroll de Ventas (setters, closers, director), el de Fulfillment y la comisión del setter en su panel; cada venta del Payroll trae `base_origen` (bancos · equipo · no_llego · estimado · reportado). Ingresos, Dashboard y Marketing siguen con `cash_neto`. Endpoint: `POST /public/finance/conciliacion/base-comision`.
- **Además:** arriba de Diferencias, lo conciliado y lo que falta (montos antes de comisiones, con la barra del avance y el desglose de lo que falta); en cada fila, closer y setter.
- **Qué se pierde:** una venta reportada que no llega a bancos ya no paga comisión hasta que aparezca o se elija equipo. El panel propio del closer («Ver mis datos») sigue con su cuenta de `CloserService`.
- **Consecuencias:** sin migración (la elección vive en `raw_data`). El Payroll hace el cruce de Conciliación del rango, una vez por minuto.

## ADR-W359 · Accionar fusiona de verdad una venta con un cobro, y toma la transferencia cargada a mano
- **Fecha:** 2026-12-04 · **Subsistema:** Finanzas (`conciliacion_union.py`, `conciliacion_service.py`, `Accionar.jsx`) · **Estado:** implementada · Pedido de Mario (04/12/2026), sigue a ADR-W354 y W358
- **Contexto:** «Va con esta» solo dejaba revisadas las dos filas con una nota: la venta seguía sin cobro y, con la comisión sobre bancos (ADR-W358), pagaba $0 aunque el cobro fuera suyo («el pago de Flor es de Juan»). Una venta reportada por Stripe que se pagó por transferencia (cargada a mano en Procesadores) no se veía en ningún lado de la fila. Y no se veía a qué hora se reportó cada cosa.
- **Decisión:** «Fusionar» guarda en la venta los ids de los cobros (`raw_data['conciliacion_movs']`) y `conciliar` los empareja antes que nada: la fila pasa a tener los dos lados (coincide o montos distintos) y la comisión va sobre ese cobro; «Separar» lo deshace. A una venta sin ingreso se le busca la transferencia cargada a mano de la misma persona a 3 días o menos: se ve en Bancos y la decisión sugerida es «Tomar el de bancos», que pasa la venta a transferencia por ese monto (pide a quién se le hizo). Equipo y Bancos muestran día y hora. Un cobro de Stripe o Hotmart cargado a mano desde su panel (clave `manual|…`) lo reemplaza el CSV cuando se sube, si coincide persona, bruto y la hora al minuto.
- **Qué se pierde:** nada: lo revisado con nota sigue igual para dos filas del mismo lado.
- **Consecuencias:** sin migración. `conciliacion_service.py` sigue arriba de 500 líneas (ya lo estaba); lo nuevo va en `conciliacion_union.py`.

## ADR-W360 · Dirección comercial › Analizar › Marketing: el marketing del período en una pantalla
- **Fecha:** 2026-12-04 · **Subsistema:** Marketing, Dirección comercial (`direccion_marketing_service.py`, `api/direccion_marketing.py`, `pages/direccion-marketing/`, `fuentes_registros_service.py`) · **Estado:** implementada · Pedido de Mario (Edu: Sesiones 1 a 1, 01/12/2026: «interfaz de marketing orgánico y estadísticas de setting con palabras clave»; Ventas, 03/12/2026: palabras clave y tráfico frío/caliente pasan a Marketing). Leadership 1607 y parte de 1494. Mockup `docs/mockups/direccion-marketing/`.
- **Contexto:** las cifras de marketing estaban repartidas entre Marketing › Todos, la tabla de palabras clave y Workshop › Talleres; el ranking de palabras clave lo armaba Kerwin a mano. La dirección no tenía una sola lectura del período.
- **Decisión:** una pestaña «Marketing» en Analizar, solo lectura, con el mismo período del header: cifras del período, embudo de Setting y Workshop con costo por paso, ranking de palabras clave ordenable, talleres frío contra caliente y costo por lead por día. No calcula nada propio: reordena `anuncios_service.tablero` y `fuentes_service`, y cada cifra abre la lista de `fuentes_registros_service` (con `clave`, acotada a la palabra; métrica nueva `calificados`). `Kpi` suma `valueText` para el contador animado.
- **Qué se pierde:** nada; Marketing › Todos sigue igual. El ranking no filtra por segmento (como la tabla de palabras clave).
- **Consecuencias:** sin migración. Blueprint nuevo `/api/direccion-marketing` (admin y las dos direcciones).

## ADR-W361 · Finanzas › Profit › Gastos: lo que hay que guardar y pagar, y lo que sobra

**Fecha:** 04/12/2026 · **Pedido:** Mario

Profit queda en una sola vista, sin pestañas (Mario lo pidió así después de verla con pestañas): a la izquierda **Profit** (con el % de lo disponible), al lado **Disponible** (las cuentas) y **Gastos**; abajo, una barra con cómo se reparte lo disponible. Saldos y gastos se editan en una ventana. Gastos lista lo que hay que guardar o pagar del mes: el payroll que falta (sale solo de Payroll, no se edita acá) y gastos editables con nombre, total del mes y lo ya gastado (ahorro del mes, anuncios — presupuesto menos lo gastado —, software…). Arriba, Disponible − Gastos = **Sobra**.

- Se guardan en la foto de saldos del mes: `finance_liquidity.expenses` = [{nombre, monto, gastado}] (migración `a9c2e4f6b8d0`). `null` = el mes no los armó: se proponen con lo que ya decía la foto (mes siguiente, anuncios) y software $150.
- Profit (y el del Dashboard) = Disponible − payroll que falta − gastos del mes (los guardados o los propuestos). «Anuncios gastado» y «Mes siguiente» salen del editor de Saldos: ahora son gastos.
- `PUT /public/finance/liquidez` cambia solo los campos que trae; la fecha de la foto (`taken_at`, la que congela el payroll) se mueve solo al cambiar las cuentas.

## ADR-W362 · El revisor de Meta conecta su Instagram sin cambiar la cuenta del Inbox, y se ve el perfil conectado
- **Fecha:** 2026-12-04 · **Subsistema:** Inbox (`token_ig.py`, `api_instagram.py`, `ConexionInstagram.jsx`) · **Estado:** implementada · Sigue a ADR-W286 y W296 (App Review de Human Agent)
- **Contexto:** las instrucciones de Meta para `instagram_business_basic` piden que el revisor conecte su propia cuenta profesional con las credenciales de la app y que el video muestre el perfil conectado (usuario, foto u otros datos). «Conectar Instagram» lo veían solo admin, operador y dirección comercial: `meta_reviewer` (setter) no lo veía. Y conectar reemplaza el token de todo el Inbox: si el revisor conectaba su cuenta, el equipo dejaba de recibir y mandar con @mario.buhler. Después de conectar solo se leía `@usuario` en el botón.
- **Decisión:** los usuarios de `IG_HUMAN_AGENT_USUARIOS` ven el botón aunque sean setters, y lo que conectan queda como **cuenta de prueba** (`payload_config['prueba']` de `instagram_token`): se guarda su perfil y no se toca el token del Inbox. Al conectar (cualquiera) se leen `username`, `name`, `profile_picture_url` y `account_type`; el botón muestra la foto, `@usuario · Nombre` y, en el tooltip, el tipo de cuenta. `/api/inbox/estado` trae `conecta_instagram`.
- **Qué se pierde:** mientras `IG_HUMAN_AGENT_USUARIOS` esté cargada, un admin que esté en esa lista no puede reconectar la cuenta real del Inbox (conecta de prueba). La foto de perfil es una URL de Meta que vence; sin ella se ven las iniciales.
- **Consecuencias:** sin migración. Al borrar `IG_HUMAN_AGENT_USUARIOS` tras la aprobación, el botón vuelve a ser solo de quien edita. La cuenta del Inbox muestra su foto recién cuando se reconecta una vez.

## ADR-W363 · Lo de marketing sale de Dirección comercial y la tarjeta de venta dice lo que ingresó
- **Fecha:** 2026-12-04 · **Subsistema:** Marketing › Todos (`TodosPage.jsx`), Dirección comercial (`DashboardComercial.jsx`), avisos de Discord (`discord_avisos/venta.py`, `reportes_faltantes.py`), Agendas 2.0 (`operacion._fuente`) · **Estado:** implementada · Reunión «Ventas» del 03/12/2026 (Mario y Santi), Leadership 1607
- **Contexto:** Mario, sobre el panel del director comercial: el ranking de palabras clave y los talleres frío contra caliente «no hacen falta para ventas, pasalo para marketing». La pestaña de ADR-W360 había quedado en Dirección comercial › Analizar. Sobre la tarjeta de venta de #wins: resaltaba el saldo y no cuánto ingresó ni por dónde, escribía closer y origen en vez de etiquetarlos y repetía datos (monto en chip y en caja). Pidió también saber en Discord cuántos reportes y seguimientos tiene atrasados cada closer, y no entendía la fuente «free» de una agenda.
- **Decisión:** la vista pasa a Marketing › Todos › «Dirección» (mismo componente y endpoint) y sale de Analizar. La tarjeta de venta titula «Venta · $X por método», la primera caja es «Ingresó» y el saldo va abajo con su plan («3 cuotas · próxima 15/12»); closer y setter van etiquetados (el setter, si su nombre es un usuario de Work; si no, el origen va como chip), sin teléfono ni cajas de nombres. El aviso diario de #📋-reportes suma los seguimientos atrasados de closers y triage (los de «Atrasados» de Seguir) y etiqueta a la dirección comercial al final. El origen de link `free` se guarda como «Diagnóstico /free» (el lead magnet de academy.thelearnation.com/free); las 3 agendas que ya decían «free» se corrigieron en producción.
- **Qué se pierde:** el teléfono en el texto del aviso de venta (está en la ficha). Quien busque en Discord por nombre del closer ya no lo encuentra escrito, solo etiquetado.
- **Consecuencias:** sin migración. Facundo y Jean Carlo siguen activos como closers en Work, así que el aviso diario los sigue nombrando hasta que se los desactive.

## ADR-W364 · Escribirle por WhatsApp sin plantilla cuando la ventana de 24 h está abierta
- **Fecha:** 2026-12-04 · **Subsistema:** WhatsApp (`linea_escribir.py`, `api_linea.py`, `components/whatsapp/EscribirWhatsapp.jsx`) · **Estado:** implementada · Reunión «Ventas» del 03/12/2026 (Mario y Santi), sigue a ADR-W333
- **Contexto:** el modal «Escribirle por WhatsApp» de Confirmar, Seguir y la ficha solo mandaba plantillas. Mario: si ya hay conversación, ¿hace falta una plantilla? Cada plantilla cuesta, y dentro de las 24 h del último mensaje del lead WhatsApp deja escribir libre.
- **Decisión:** `GET /linea/plantillas` devuelve `ventana_hasta` (24 h desde el último mensaje del lead a esa línea, `IgContacto.ultimo_entrante_en`) o null. Con la ventana abierta, el modal muestra arriba «Escribirle sin plantilla»; si se escribe algo, eso es lo que sale (`POST /linea/escribir` con `texto`) y las plantillas se esconden. El backend vuelve a mirar la ventana antes de mandar.
- **Qué se pierde:** nada; con la ventana cerrada el modal es el de siempre.
- **Consecuencias:** sin migración.

## ADR-W365 · Triage cobra su % de lo que venden los closers con sus pases
- **Fecha:** 2026-12-04 · **Subsistema:** Payroll (`triage_comision_service.py`, `nomina_service.py`, `comision_tasas_service.py`, `EditorTasas.jsx`, `PanelComision.jsx`) · **Estado:** implementada · Pedido: Mario
- **Contexto:** Dari tiene dos funciones: Engagement Specialist (Fulfillment, por programa y fuente) y triage. Por triage no cobraba nada. Mario: triage gana un % de las ventas de los leads que pasaron primero por ella y después por un closer.
- **Decisión:** nuevo grupo `triage` en los % de comisión (Dari, de fábrica; un juego guardado antes lo completa, así que vale desde noviembre de 2026). Una venta le cuenta si la cerró un closer con comisión, no es renovación (sí pago completo, split, cuota y seña) y su lead tuvo una llamada de triage de esa persona pasada a un closer (`agenda_triage_id`), de hasta 90 días antes del pago. La base es la de la nómina (lo que llegó a bancos, ADR-W358). En Payroll se suma a la comisión de Dari como segunda partida (`desglose`: fulfillment y triage); el detalle muestra cada cobro de triage con el closer que vendió. En la ventana de %, Ventas suma «Triage · sin renovaciones».
- **Qué se pierde:** las otras personas con rol triage no cobran (no están en `TRIAGE_CON_COMISION`). El low ticket que vende la propia persona de triage no entra.
- **Consecuencias:** sin migración.

## ADR-W366 · Triage primero: sin decidir solo, sin trabajo o en el rural, y sin poder invertir
- **Fecha:** 2026-12-05 · **Subsistema:** Agendas 2.0, segmentación del formulario «Sesión de Aceleración» (config en `sched_formularios`, `scripts/triage_primero.py`) · **Estado:** implementada · Pedido de Mario y Santi (05/12/2026)
- **Contexto:** el lead que no puede invertir caía en C o D por puntos. C va a triage, pero con el mínimo diario de los closers (5 por día cada uno, ADR-W198): si a un closer le faltaba volumen, le llegaban. La pregunta de trabajo («¿Trabajás?») no entraba en ninguna regla, y no decidir solo no mandaba a nadie a triage.
- **Decisión:** dos reglas nuevas al principio del formulario: necesita el apoyo de padres o pareja + («No inicié mi vida laboral o se pausó hace más de 6 meses» o «Servicio Rural / Social») + «podría conseguir ayuda» o «no estoy dispuesto». Van al grupo Segmento D (solo triage, sin mínimo) con la sesión diagnóstica. El segmento A/B/C/D que se guarda sigue saliendo de los puntos.
- **Qué se pierde:** los closers ya no completan su mínimo con estos leads.
- **Consecuencias:** solo configuración, sin código ni migración. Se ve y se cambia en Thalamus › Formularios › Segmentación (reglas «triage-primero-…»). Probado en producción con seis casos antes de guardar.

## ADR-W367 · Discord se apaga: un interruptor y todo sale solo al chat de la Academia
- **Fecha:** 2026-12-05 · **Subsistema:** avisos de Work (`app/services/discord_avisos/envio.py`), reportes de setter, closer y triage, `/api/external/academy/discord/aviso` · **Estado:** implementada · Pedido de Santi (05/12/2026). Sigue a ADR-W357; Academia ADR-266 y ADR-267.
- **Contexto:** el equipo pasa a usar el chat de la Academia (Team) y Discord se apaga el 05/12 a la noche. Sacar las variables de Discord no alcanzaba: los reportes de setter, closer y triage y los avisos que pide la Academia se cortaban antes si no había Discord, y con eso tampoco llegaban al chat.
- **Decisión:** `DISCORD_APAGADO=1` deja a todos los canales sin destino en Discord; cada aviso y cada reporte sale igual al chat de la Academia (`academia.publicar`). Los reportes ya no preguntan si hay Discord antes de armarse, y el endpoint de la Academia ya no responde 503 sin Discord.
- **Qué se pierde:** nada llega a Discord, que queda como archivo de solo lectura. Las imágenes de los reportes se siguen dibujando aunque nadie las use, hasta que se borren junto con el resto del código de Discord.
- **Consecuencias:** sin migración. Se vuelve atrás sacando la variable. Lo que queda del plan: borrar los envíos a Discord y las imágenes (`templates/reports/aviso.html`, `_tarjeta.html`, `setter_report`, `closer_report`).

## ADR-W368 · Edición sin «Enviar»: un solo botón y el editor presenta
- **Fecha:** 2026-12-05 · **Subsistema:** Learnation Marketing, pasos de Edición (`app/marketing_app/pagina.html`: `PASOS_ED`, `siguienteDe`, `ponerPaso`, `abrirPresentar`) · **Estado:** implementada · Pedido de Mario (05/12/2026)
- **Contexto:** en Editar la hoja del creativo mostraba dos botones grandes («Llegó la edición» y «Enviar a producción») y Edición tenía un paso «Enviar» que repetía lo que ya dice «Subir» de Grabación. El editor no tenía un camino para entregar: renombrar los videos con los códigos y cargarlos era otra pantalla (Links).
- **Decisión:** Edición queda en Editar → Revisar → Subir. «Material subido» en Grabación lo pasa directo a Editar y arranca la demora con el editor que tenga (si se cambia el editor mientras se edita, la vuelta pasa a ser del nuevo). En Editar hay un solo botón, «Presentar», que abre un asistente de tres pantallas: pegar la carpeta de Drive; renombrar (cada video con el nombre que le toca, que se copia con un toque; «Ya los renombré» vuelve a leer la carpeta y marca cuáles quedaron bien; los archivos se siguen por su id, así que renombrarlos no los pierde); revisar cada versión con su video y «Subir», que carga los links y pasa a Revisar. En Revisar el único botón es «Enviar a producción» (aprobar); volver a editar sigue siendo marcar versiones a corregir o elegir Editar en el paso. Sin anuncio todavía, el nombre de la versión suma «CTA n» cuando hay más de un recorrido, para que dos versiones no se llamen igual (también en el cargador de Links).
- **Qué se pierde:** el paso «Enviar» (los creativos que lo tenían guardado se leen como Editar) y el atajo de mandar a producción mientras se edita: si hace falta, Estado → Montaje sigue abriendo el envío. Orgánico y creativos sin hooks ni CTAs no tienen versiones: «Presentar» los pasa a Revisar directo.
- **Consecuencias:** sin migración. El renombre lo hace el editor a mano en Drive (el conector no puede renombrar archivos que él subió).

## ADR-W369 · Dari manda el broadcast del taller y el Inbox muestra a todos los que lo recibieron, contestaran o no

- **Fecha:** 05/12/2026 · **Subsistema:** WhatsApp propio (`app/whatsapp/plantilla_en_chat.py`, `envios.py`, `entrantes.py`, `api_taller.py`, `api.py`, `api_plantillas.py`), bandeja del Inbox (`app/automatizaciones/bandeja_broadcast.py`, `api.py`; `Conversaciones.jsx`, `Canales.jsx`, `Fila.jsx`, `Feed.jsx`, `filtros.js`), ventana «Broadcast del taller» (`ElegirTaller.jsx`, `BroadcastTallerVentana.jsx`, `Audiencia.jsx`, `herramientas.js`), `decorators.py`. Mockups: `docs/mockups/broadcast-dari/` (`index.html` el recorrido, `seccion.html` la sección del Inbox) · **Estado:** implementada
- **Contexto:** Mario pidió que el lunes salga un broadcast a los de los grupos del taller, que Dari (triage) lo pueda mandar y que los setters vean todos los mensajes de WhatsApp enviados y filtren por los que contestaron. Hasta ahora el broadcast del taller era de admin, operador y dirección de marketing y se abría solo desde Planificar. La plantilla entraba al chat recién cuando el lead contestaba, así que el Inbox no mostraba a los que la recibieron y no contestaron.
- **Decisión:**
  - Nuevo permiso `broadcast_taller_required` (los de Workshop y **triage**) para el broadcast del taller y las plantillas (ver, crear y sus respuestas). Borrar una plantilla y el broadcast a mano siguen siendo de admin y operador.
  - «Broadcast del taller» entra al menú de Herramientas. Abierto desde ahí, primero se elige el taller: los de las últimas 8 semanas y los próximos, con el de hoy resaltado (`GET /api/whatsapp/talleres/lista`). «Agendaron y no cerraron» usa la misma lista, porque triage no entra a Workshop.
  - La plantilla de un taller entra al chat **al salir**, con origen del sistema (MOTOR), así no cuenta como seguimiento del setter ni como respuesta del equipo. El contacto queda marcado con ese broadcast desde ese momento, y `broadcast_en` guarda cuándo le llegó el primer mensaje: un recordatorio del mismo taller no lo mueve. El chat la rotula «Broadcast». El broadcast a mano sigue igual (entra cuando contestan).
  - En el Inbox, WhatsApp › Broadcast lista también los broadcasts de taller de los últimos 30 días, aunque nadie haya contestado. Con uno elegido, la lista son **todos los que lo recibieron** (`?broadcast=<etiqueta>`) y aparece **Todos · Contestaron · Sin contestar**, con su cuenta. Los que no contestaron se ven en gris, sin setter, con «Entregado» o «Leído». Los que contestan se asignan como siempre al setter con menos chats nuevos. Los ve cualquier setter: lo decidió Santi sobre el mockup.
  - La bandeja de siempre (sin broadcast elegido y sin buscar) no muestra a los que nunca escribieron y solo recibieron un broadcast de taller, para no sumar cientos de filas por taller. Buscándolos por nombre o teléfono, aparecen.
- **Qué se pierde:** la fuente «Inscriptos del taller» del mockup no se hizo. La inscripción manda directo al grupo de WhatsApp y no guarda el teléfono (`WorkshopLead` no lo pide), así que los números siguen entrando por el CSV exportado del grupo. Con un broadcast elegido, la lista ignora los demás filtros de la bandeja (asignado, cola, etapa). «Contestó» quiere decir que escribió algo desde el primer mensaje de ese broadcast, aunque no responda al mensaje en sí. Un contacto que ya tenía conversación sube arriba de la bandeja cuando le sale el broadcast.
- **Consecuencias:** no hay migración. Los contactos que se marcaron con un broadcast antes de este cambio no tienen `broadcast_en` y cuentan como que contestaron, porque se marcaban recién al responder.

## ADR-W370 · Decide solo: primero Marlon, y Mario si ningún horario le sirve

- **Fecha:** 05/12/2026 · **Subsistema:** Agendas 2.0: asignación (`nucleo/asignacion.py` y `core/asignacion.js`, `con_respaldo`), normalización del grupo (`respaldo`), horarios y reserva públicos (`servicio.py`, `api_publico.py`), página del lead (`PasoCalendario.jsx`, `PantallaLead.jsx`, `proveedores.js`), Thalamus › Equipo › Estrategias (`Respaldo.jsx`) y `scripts/decide_solo_marlon.py`. Mockup: `docs/mockups/decide-solo-marlon/` (aprobado por Santi) · **Estado:** implementada
- **Contexto:** Mario pidió que los leads que deciden solos vayan primero a Marlon y que sus propios horarios aparezcan solo cuando el lead marca «No me sirve ningún horario». Los Segmentos Alfa, A y B reparten entre los dos. El «Ningún horario me sirve» que existía (ADR-W199) es para después de agendar: avisa y el triage reagenda.
- **Decisión:**
  - Cada estrategia puede tener closers en **«Si ningún horario le sirve»** (`respaldo: {ps}`). Sus horarios no se ofrecen al principio. Si hay más para sumar, el calendario muestra «Ningún horario me sirve» antes de agendar. Al tocarlo se suman, marcados en verde, y el lead no ve nombres. Si la estrategia no tiene ningún horario, los de respaldo se ofrecen directo. La reserva recalcula con la misma marca (`mas`), y la agenda es de quien tiene ese horario.
  - Estrategia nueva **«Decide solo»**: Marlon como closer y Mario en respaldo. Va en el lugar del Segmento Alfa, así el desborde sigue el mismo camino. Las reglas de los Segmentos Alfa, A y B con «depende 100% de mí» (alfa-1, a-1, a-3, a-5, a-7) pasan a ella. Las que no preguntan quién decide (a-4, a-8, b-2, b-6) suman una copia (`-solo`) para el que decide solo, delante de la original.
  - Decide solo = «depende 100% de mí», sin importar la respuesta de inversión: lo que lleva a triage lo siguen decidiendo las reglas de antes.
- **Qué se pierde:** el lead que decide solo y no encuentra horario de Marlon tiene que tocar el link para ver los de Mario. El segmento del lead no cambia, pero en Stats esas agendas pasan a la estrategia «Decide solo» y no a la de su segmento.
- **Consecuencias:** no hay migración: `respaldo` vive en los datos del grupo. El script corre después del deploy, porque la normalización anterior descartaría el campo.

## ADR-W371 · Pedidos: la lista con estado del equipo comercial, y cargarlos con Learnito

- **Fecha:** 05/12/2026 · **Subsistema:** reportes (`app/api/bug_reports.py`, `app/services/pedidos.py`; `BugReportHistory.jsx`, `PedidoTarjeta.jsx`, `useOpcionesDeReporte.js`) y Learnito (motor: `catalogo.py`, `reconocer.py`, `__init__.py`; `POST /api/copiloto/learnito/pedidos`; `PedidosLearnito.jsx`). Mockup: `docs/mockups/pedidos-learnito/` (aprobado por Santi) · **Estado:** implementada
- **Contexto:** Mario pidió una lista de pedidos con estado para setters, closers, triage y la dirección comercial, y poder cargar errores y pedidos desde Learnito, también por audio y en lista, viendo después su estado. «Mis reportes» mostraba solo lo propio, en una lista sin agrupar, y cada pedido se cargaba por separado en el chat de reporte.
- **Decisión:**
  - «Mis reportes» pasa a llamarse **Pedidos** y va en el mismo lugar del menú. Agrupa en tres columnas por estado (Pendiente, En revisión y Resuelto), con filtro por tipo y la última respuesta de los devs a la vista. Para el equipo comercial, la dirección y operaciones, suma **«Del equipo»** (`GET /bug-reports/equipo`): lo que pidieron setters, closers, triage y la dirección comercial en los últimos 90 días, sin captura ni datos técnicos. Solo el pedido propio abre su conversación.
  - **Learnito**: «cargá estos pedidos» con una lista, dictada o escrita, se reconoce antes que todo, aunque sea larga. El motor la parte por renglones, viñetas, números o números dichos («uno, … dos, …»), adivina el tipo y muestra una tarjeta para corregir, sacar alguno y Confirmar. Recién al confirmar se cargan, marcados como de Learnito. «Mis pedidos» o «¿cómo van mis pedidos?» responde el estado de los últimos 10. Todo sin IA, así que no gasta el tope.
  - El audio es el dictado del micrófono de Learnito, que ya existía (Web Speech API).
- **Qué se pierde:** una nota de voz grabada no se transcribe: no hay servicio de transcripción en Work. La separación por números dichos puede cortar mal una frase que diga «dos,» en medio; para eso está la tarjeta, que se corrige antes de confirmar. «Pedido a los devs» (a Leadership) sigue aparte y no aparece en Pedidos.
- **Consecuencias:** no hay migración. En `docs/MODELO/LEARNITO.md` se suman las capacidades y una fila «Solo Work» en la paridad.

## ADR-W372 · Palabras clave: costo por calificado, hasta dónde avanza la conversación y de qué países agendan

- **Fecha:** 05/12/2026 · **Subsistema:** Dirección comercial › Analizar › Marketing (`direccion_marketing_service.py`, `claves_avance_service.py` nuevo, `anuncios_service.tablero(detalle=True)`; `RankingClaves.jsx`) · **Estado:** implementada
- **Contexto:** Mario pidió, en el tablero de marketing, el costo por lead calificado y por agenda de cada palabra clave, qué palabra avanza más en la conversación y qué países avanzan o agendan con cada una. La tabla de palabras clave ya tenía el costo por agenda; el costo por calificado se calculaba pero no se mostraba.
- **Decisión:**
  - Tres columnas nuevas en la tabla de palabras clave: **$ por calificado**; **Avance**, con tres barras anidadas (cuántos llegaron a Dolor, a la Propuesta de agenda y al Link) y el % que llegó al Link; y **Países**, los dos que más agendan, con el resto y los países de los que llegaron al Link en el tooltip. Dos órdenes nuevos: por costo por calificado y por avance (% al Link).
  - El avance se mide sobre los leads de la palabra que tienen conversación en el Inbox propio (`Conversation` `ig:<IGSID>` ↔ `IgContacto`). Cuenta la fase más lejana que alcanzaron, la de hoy o cualquiera de su historial (`ig_fases`), por el orden del embudo de Conversión.
  - El país sale del teléfono de la persona (el principal o cualquiera de los suyos) con los códigos de Agendas (`pais_por_telefono`).
  - El tablero calcula una sola vez: con `detalle`, cada fila trae sus leads y las personas que agendaron, y el servicio nuevo los convierte en avance y países.
- **Qué se pierde:** los leads que entraron por ManyChat no tienen fase y quedan fuera del avance (el tooltip dice sobre cuántas conversaciones es). Un lead de Instagram casi nunca tiene teléfono antes de agendar, así que el país es sobre todo el de las agendas. Los de Link sin teléfono no suman país.
- **Consecuencias:** no hay migración. El tablero de Marketing (Anuncios) no cambia: `detalle` es solo para Dirección.

## ADR-W373 · Chats: el chat de la Academia como sección de todos los docks

- **Fecha:** 2026-12-05 · **Subsistema:** chat del equipo (`ventanas/chats/`, `DockSecciones`, `HostVentanas`, `app/api/chat.py` `entrada`). Academia: ADR-278. Pedido de Santiago: «se inspira en Discord: deben poder ver el canal general de Fulfillment, los de Equipo y los de Ventas; el objetivo es un mismo sistema de chat, podés usar literalmente el mismo chat que en Academy; una única forma de chatear; por ahora debe ser en la práctica igual que lo que ya hace Fulfillment».
- **Contexto:** la Academia sacó su modo Team y la cuenta solo chat pasó a escribir desde Work (Academia ADR-276). El chat de Work era una ventana con General · Equipo y directas por la API: sin áreas, Para vos, adjuntos, audios, tarjetas ni búsqueda en todo. Discord Ventas no se podía cortar porque desde Work no se veía el área Ventas.
- **Decisión:**
  - **Chats es una sección de todos los docks** de Work: `DockSecciones` la suma sola al final (se puede ordenar, renombrar u ocultar como las demás), con el número de lo que espera en el chat (`senal` de la bandeja). Elegirla abre el panel; elegir otra sección o ir a otra pantalla lo cierra.
  - **El panel muestra el chat de la Academia** (`/chat/embed`, el mismo de Fulfillment). Lo dibuja `HostVentanas`, que no se desmonta al navegar: se carga la primera vez y queda montado escondido.
  - **Entrada:** `GET /api/chat/entrada` pide a la Academia una URL firmada de un solo uso. Simulando no se abre (sería con la cuenta del simulado).
  - **Una única forma de chatear:** se retira la ventana Chat (sus 14 archivos). Mensajes de la tarjeta de sesión y las etiquetas de la campanita abren Chats.
  - **Discord Ventas convive hasta el lunes 07/12 a la noche**; después se corta como Fulfillment y Desarrollo.
- **Qué se pierde (nombrado):** Learnito al costado del chat y su conversación en la lista (Learnito sigue en su ventana y con @Learnito dentro del chat). La letra «W» de conectado solo aparece por la presencia de cada minuto. Una mención hecha en el chat avisa en la Academia, no en la campanita de Work. «Hacer tarea en Leadership» desde un mensaje no abre nada dentro de Work.
- **Consecuencias:** sin migraciones ni variables nuevas. Modelo vivo: `docs/MODELO/CHAT.md`.

## ADR-W374 · Menciones y directas del chat en la campanita, y tareas de Leadership desde un mensaje

- **Fecha:** 2026-12-05 · **Subsistema:** chat del equipo (`app/api/external/academy_chat.py`, `avisos_service` `chat_directa`, `ventanas/chats/ChatsPanel.jsx`, Leadership rápido). Academia: ADR-280. Sigue a ADR-W373. Pedido de Santiago: «vamos con los avisos y lo de Leadership».
- **Contexto:** con Chats, el chat es el de la Academia y sus avisos quedaban en la campana de allá. «Hacer tarea en Leadership» de un mensaje no hacía nada dentro de Work.
- **Decisión:**
  - **`POST /api/external/academy/chat/avisos`** (token de la Academia): recibe las menciones y directas juntas y crea avisos `chat_mencion` («X te etiquetó en Canal») y `chat_directa` («X te escribió»). Las directas de una conversación se juntan en un aviso sin leer que suma la cuenta y sube arriba. Quien no tiene cuenta activa en Work se ignora. Cada uno se puede apagar en Configuración › Notificaciones.
  - **Tocar el aviso** abre Chats en esa conversación (`payload.canal` → `abrirChats(canal)`, que pide una entrada nueva a ese canal).
  - **Leadership:** el chat avisa con `postMessage` (solo se acepta del origen de la Academia) y se abre Leadership rápido en «Definir» con el texto del mensaje.
- **Qué se pierde (nombrado):** quien usa también la Academia recibe el aviso en las dos campanas. Un mensaje común de un canal (sin mención) no avisa en Work, aunque en la Academia suene.
- **Consecuencias:** sin migraciones. Modelo vivo: `docs/MODELO/CHAT.md`.

## ADR-W375 · Leadership rápido: cada uno define lo que sabe
- **Fecha:** 2026-12-05 · **Subsistema:** Leadership rápido (`ventanas/herramientas/leadership/Definir.jsx`) y Pedido a los devs (`PedidoDevsVentana.jsx`). Va con Leadership ADR-046 y Academia ADR-283 (mockup `academy/.mockups/leadership-pedido`).
- **Contexto:** todo caía en Quick: el formulario arrancaba con Quick elegido y quien pedía tenía que poner el tipo, los minutos y el arquetipo sin saber cuánto dura. El Pedido a los devs mandaba solo el título, y no había dónde decir cuándo está listo.
- **Decisión:**
  1. «¿Quién la hace?» va arriba. Pedírsela a otro es un pedido: qué, «¿Cuándo está lista?» (obligatorio), para qué (opcional), qué tan importante (las cuatro de Leadership), para cuándo y qué devuelve; sin tipo, minutos ni arquetipo.
  2. Quien la hace ve el pedido al definirla y pone cuánto lleva y si tiene pasos; el arquetipo lo arma Leadership con la importancia y sus minutos (se puede cambiar).
  3. Para uno mismo no viene Quick elegido: los minutos lo sugieren (más de 2 h = Project) y se cambia con un toque.
  4. El Pedido a los devs suma «¿Cuándo está listo?» y la importancia.
- **Qué se pierde:** quien pide ya no fija la duración ni el arquetipo; sin «cuándo está lista» no se manda.
- **Consecuencias:** el proxy no cambia (pasa el cuerpo); sin migraciones.

## ADR-W376 · En el dock va solo lo que cada uno fijó
- **Fecha:** 2026-12-06 · **Subsistema:** dock (`pages/comercial/components/DockFijadas.jsx`, `sesion/fijadas.js`, `ventanas/BotonHerramientas.jsx`, `comercial.css`). Deja sin efecto la fijación forzada de ADR-W242 y el punto 3 de ADR-W256.
- **Contexto:** Avisos, Conflictos, Mis reportes, Playbook, Inbox y las secciones ocultas con pendientes se fijaban solas a la izquierda del dock y su pin pasaba a candado. El dock se llenaba de cosas que nadie eligió.
- **Decisión:** la isla de fijadas muestra solo lo que la persona fijó, en el orden en que lo fijó. Con pendientes, una herramienta fijada conserva su cuenta y el resaltado; una sin fijar se ve con su cuenta en Herramientas, y el pin siempre se puede poner o sacar. Vale para todas las cuentas.
- **Qué se pierde:** lo pendiente ya no salta al dock: se ve en el globito de Herramientas.
- **Consecuencias:** sin cambios de backend ni migraciones.

## ADR-W377 · «Tu día» solo donde se trabaja el mazo, y Chats tapa toda la ventana
- **Fecha:** 2026-12-06 · **Subsistema:** Workspace del closer (`pages/closer/CloserWorkflowPage.jsx`, `sidebar-v6.css`) y Chats (`ventanas/chats/chats.css`). Ajusta ADR-W217 y ADR-W373.
- **Contexto:** el riel derecho («Tu día», Hoy, comisión) salía en todas las vistas menos el Reporte: en Mis datos, Mi cartera y Chats achicaba el tablero sin aportar. Chats se abría en un recuadro que dejaba ver la pantalla de abajo entre el chat y el dock y en los bordes.
- **Decisión:**
  1. El riel va solo en Confirmar, Reportar, Seguir y Compartidos. En las demás vistas (Mis datos, Mi cartera, Métricas, Abandonos, Auditoría) el contenido usa todo el ancho en una columna.
  2. Chats cubre toda la ventana con el fondo de la app; el chat va en su marco, arriba del dock, sin que se vea la sección de abajo.
- **Qué se pierde:** fuera de esas cuatro vistas, el avance del día y la comisión no se ven sin cambiar de sección.
- **Consecuencias:** solo frontend; vale para todas las cuentas.

## ADR-W378 · Dashboard comercial: más aire, menos texto y gráficos que se explican
- **Fecha:** 2026-12-06 · **Subsistema:** Analizar del tablero comercial (`components/dashboardPulido.css`, `Analizar.jsx`, `PiezasAnalizar.jsx`, `CierreComercial.jsx`, `Embudo.jsx`, `VsPrevio.jsx`, `RepartoEstados.jsx`). Pedido de Mario, revisado sobre una vista previa con datos de ejemplo. Ajusta ADR-W186.
- **Contexto:** el tablero tenía tarjetas con huecos, títulos partidos en dos líneas, chips «=» sueltos, cajas «Período anterior» y tablas (Ahora/Antes, close rate por canal) donde alcanzaba un gráfico. En Show up y Close rate no se veía de cuántas llamadas salía la tasa.
- **Decisión:**
  1. **Aire:** más relleno en paneles y tiles, más separación entre tarjetas y más margen lateral en el Workspace sin riel.
  2. **Tiles de tasa:** debajo del número, la cuenta escrita con su barra («41 se presentaron de 58 agendas», «13 cierres de 41 llamadas»).
  3. **Embudo:** nombre y número en una línea, barras más altas que reparten el alto, sin la frase del pie cuando no hay «final».
  4. **Cierre:** el camino son cuatro tarjetas con la tasa del salto al lado del número; bajo cada anillo quedan la tasa y su cambio (sin columnas Ahora/Antes); el close rate por canal pasa de tabla a una tarjeta por canal (tasa por llamada, barra, «8 ventas de 30 llamadas» y las otras lecturas como pastillas).
  5. **Cash:** la cifra arriba y los días a todo el ancho llenando el alto; «Período anterior» es una línea («antes $28,050 ▲ 29%»).
  6. Sin cambio no se dibuja el chip «=». «Canceló» pasa a gris (en azul marino no se leía). Las tarjetas entran en cascada y el aura se mueve más rápido y con más recorrido.
- **Qué se pierde:** a la vista ya no están el valor de antes ni las fracciones de cada tasa del Cierre y de los canales: quedan en el title (al pasar el mouse). El cambio le llega también al tablero de la dirección y al de setters (comparten las piezas).
- **Consecuencias:** solo frontend. Los tests que esperaban el «=» o las columnas Ahora/Antes quedan por actualizar.

## ADR-W379 · El motivo de No asistió, Canceló y Reagenda: «Motivo», texto grande y botones a la derecha
- **Fecha:** 2026-12-07 · **Subsistema:** Resultado de la ficha (`tabs/TabResultado.jsx`, `arbolResultado.preguntas.js`, `acciones/CampoArbol.jsx`, `tabs/resultado.css`) y el reporte de triage del setter (`triage/PantallasTriage.jsx`, `tabs/ResultadoTriage.jsx`). Ajusta ADR-W066.
- **Contexto:** el paso del motivo repetía la pregunta tres veces («¿Por qué se reagenda?», «Queda anotado en Notas…», «Por qué se reagenda»), el cuadro de texto era de tres renglones a todo el ancho y los botones quedaban abajo con mucho hueco: escribir un motivo largo era incómodo.
- **Decisión:** el paso se titula «Motivo», sin ayuda ni rótulo. A la izquierda, el cuadro de texto de ocho renglones; a la derecha, los botones en columna («Continuar» arriba, «Anterior» y «Empezar de nuevo» debajo). En pantallas angostas va todo en una columna. Lo mismo en el reporte del setter.
- **Qué se pierde:** el aviso de que el motivo queda en Notas con el nombre de quien lo escribe (sigue pasando, ya no se dice).
- **Consecuencias:** solo frontend; el campo, el mínimo de 10 caracteres y lo que se guarda no cambian. Los modales que piden motivo en otros lados siguen con su pregunta.

## ADR-W380 · El paso «Motivo», rehecho: texto a tres cuartos y botones juntos al costado
- **Fecha:** 2026-12-07 · **Subsistema:** Resultado de la ficha y reporte de triage (`tabs/PasoMotivo.jsx`, `tabs/pasoMotivo.css`, `TabResultado.jsx`, `triage/PantallasTriage.jsx`). Corrige ADR-W379.
- **Contexto:** la primera versión chocó con una clase que ya existía (`.fi-motivo`, la del motivo de un fallo de Fathom, en flex y rojo): «Motivo» quedó al costado y en rojo, el texto angosto y los botones en una columna larga con mucho hueco.
- **Decisión:** un componente propio (`PasoMotivo`, clases `.fi-mot-*`) para el closer y el setter. «Motivo» arriba; el texto ocupa tres cuartos del ancho y es más bajo (5 renglones); los botones van juntos al costado, apoyados abajo: «Continuar» grande y, debajo, «Anterior» con «Empezar de nuevo» como ícono. La barrita del mínimo es el borde de abajo del campo y la cuenta («4/10» → «Listo») va dentro, abajo a la derecha. Entrada en cascada con desenfoque, la barrita se llena con resorte, «Continuar» se enciende con un pulso al alcanzar el mínimo, y ⌘/Ctrl + Enter continúa. Cada motivo tiene su ejemplo en el placeholder.
- **Qué se pierde:** «Empezar de nuevo» ya no se lee como texto: es un ícono con su nombre al pasar el mouse.
- **Consecuencias:** solo frontend; el campo, el mínimo y lo que se guarda no cambian. En pantallas angostas va todo en una columna.

## ADR-W381 · «Motivo» ocupa todo el alto y los tres botones son bloques
- **Fecha:** 2026-12-07 · **Subsistema:** Resultado de la ficha (`tabs/PasoMotivo.jsx`, `tabs/pasoMotivo.css`, `FichaLeadModal.jsx`). Ajusta ADR-W380.
- **Contexto:** debajo del paso quedaba una franja vacía, «Verificar guardado» ocupaba el pie de Resultado y «Empezar de nuevo» como ícono solo no se entendía.
- **Decisión:** el campo llena todo el alto que deja el progreso de la izquierda. Al costado, tres bloques redondeados que llenan ese alto, con ícono arriba y nombre abajo: «Continuar» (la mitad), «Anterior» y «Empezar de nuevo» (un cuarto cada uno). En angosto, los tres en fila debajo del campo. «Verificar guardado» ya no se muestra en la pestaña Resultado.
- **Qué se pierde:** verificar lo guardado desde Resultado; sigue en las demás pestañas y en Confirmación.
- **Consecuencias:** solo frontend.

## ADR-W382 · Cita movida en Google Calendar: Resultado pregunta si fue reagenda o 2ª llamada
- **Fecha:** 2026-12-07 · **Subsistema:** Resultado de la ficha (`arbolResultado.preguntas.js`, `arbolResultado.payload.js`, `tabs/TabResultado.jsx`) y movidas de Google (`app/agendas_v2/movida_decision.py`, `ficha_acciones_service.resultado`, `ficha_lead_service._resultado`). Sigue a ADR-W240.
- **Contexto:** cuando el closer mueve el evento en su Google Calendar, Work pasa la agenda a la hora nueva como reagenda (`reagenda.seguir_movida`). Pero mover el evento es también la forma rápida de dejar la 2ª llamada. Al reportar, Resultado no sabía nada de la movida: con «Reagenda» volvía a pedir la fecha y armaba otra reagenda encima de la que ya estaba.
- **Decisión:**
  1. La ficha trae `resultado.movida` ({desde, hasta}) cuando la agenda nació de una movida en Google y nadie dijo todavía qué fue: misma `calendar_evento_id` que una anterior que quedó 'Reagendado' (y, si tiene payload, con `movida_en_google`).
  2. En Resultado, la primera pregunta pasa a ser «Se movió en el calendario: ¿qué fue?», con el horario viejo y el nuevo, y dos tarjetas: Reagenda y Segunda llamada.
  3. **Reagenda:** solo pide el Motivo. Se deja como motivo de la reagenda en la agenda vieja; no se pregunta ni se mueve la fecha.
  4. **Segunda llamada:** sigue la rama «Asistió» (decisor, oferta, cierre, objeción) y el siguiente paso solo puede ser la 2ª llamada, que ya está en el calendario. El reporte se guarda en la agenda vieja, que pasa de 'Reagendado' a '2da call' (cuenta como show up); la movida queda como la 2ª llamada, sin crear otro evento.
  5. Lo decidido queda en el registro de eventos de la agenda (`movida_decidida`); una de n8n no tiene payload donde anotarlo.
- **Qué se pierde:** en «Segunda llamada» la copia del registro de agendas (FinancialAgenda) no pasa a «2TH Call» como en la 2ª llamada agendada desde Work.
- **Consecuencias:** backend y frontend. El aviso del resultado a Discord sale con la agenda movida. Los tests del árbol que esperaban `nopres_next` como lista fija quedan por actualizar.

## ADR-W383 · La movida en Google reportada avisa en Discord
- **Fecha:** 2026-12-07 · **Subsistema:** `app/agendas_v2/movida_decision.py`. Ajusta ADR-W382.
- **Contexto:** al reportar una cita movida en Google como reagenda no salía nada en Discord: `seguir_movida` no avisa y el reporte tampoco.
- **Decisión:** después de guardar, va el aviso al canal de agendas como una reagenda hecha en Work («Agenda reprogramada», con el horario anterior y el motivo en la tarjeta); en «Segunda llamada», el aviso de 2ª llamada con lo central de la llamada (decisor, oferta, objeción, notas). Una agenda de n8n sin payload arma el aviso con el de una reprogramada, sin guardarlo en la fila.
- **Qué se pierde:** nada.
- **Consecuencias:** solo backend. Si el aviso falla, el reporte queda guardado y el error va al log.

## ADR-W384 · El filtro de país va con el período, con buscador y «Quitar filtro»
- **Fecha:** 2026-12-07 · **Subsistema:** Dashboard comercial (`components/BarraPais.jsx`, `components/barraPais.css`, `DashboardComercial.jsx`). Ajusta el filtro de país (Kerwin, 04/11/2026).
- **Contexto:** la píldora «País: Todos los países» iba sola en una fila debajo de la barra, la lista no se podía buscar y, filtrando, no se notaba ni se quitaba rápido.
- **Decisión:** la píldora pasa a la barra, antes del período y la comparación, y dice solo «País». Filtrando, queda marcada con el país elegido y una X que quita el filtro. El menú trae un buscador (sin acentos), los elegidos arriba separados del resto, casillas y «Quitar filtro». La aclaración de qué acota pasa al title de la píldora; en las vistas sin país (el reporte del setter) el texto sigue abajo.
- **Qué se pierde:** la frase «Acota los KPIs…» a la vista mientras se filtra.
- **Consecuencias:** solo frontend. Los tests que buscaban «País: Todos los países» quedan por actualizar.

## ADR-W385 · El aviso de una reagenda en Discord: qué se movió, antes y después, y el motivo
- **Fecha:** 2026-12-07 · **Subsistema:** avisos de Agendas 2.0 (`app/agendas_v2/avisos_discord.py`, `app/templates/reports/agenda_v2.html`). Ajusta ADR-W383.
- **Contexto:** la tarjeta de «Agenda reprogramada» era la de una agenda nueva: nombre en grande, teléfono, segmento, closer, origen y las respuestas del formulario; el antes iba en un chip chico y el motivo no estaba.
- **Decisión:** en una reagenda la tarjeta dice el funnel (Workshop) y «Agenda reagendada» en grande, el lead chico debajo, el antes tachado → el ahora en grande (hora del lead, país y la del closer) y el motivo. Sin teléfono, segmento, closer ni formulario. El mensaje solo etiqueta, como en la 2ª llamada.
- **Qué se pierde:** en el aviso de una reagenda ya no están el teléfono, el segmento ni las respuestas del formulario (siguen en la ficha).
- **Consecuencias:** vale para toda reagenda que avisa (la del link del lead, la hecha en Work y la movida en Google).

## ADR-W386 · Tarjeta de reagenda: «Llamada reagendada», fuente, closer, segmento, examen e inversión
- **Fecha:** 2026-12-07 · **Subsistema:** `app/agendas_v2/avisos_discord.py`, `app/templates/reports/agenda_v2.html`. Ajusta ADR-W385.
- **Contexto:** la primera versión sacó de más: faltaban la fuente (setting o workshop), el closer, el segmento (y el color era fijo, no el del segmento), el examen y la inversión; y todo era muy grande.
- **Decisión:** se titula «Llamada reagendada»; arriba la fuente («Workshop», «Setting · setter»), el lead chico y el anillo del segmento; el color de la tarjeta es el del segmento. Antes → ahora más chico; debajo, Closer, Examen e Inversión en tres casillas, y el motivo.
- **Qué se pierde:** nada frente a ADR-W385.
- **Consecuencias:** solo backend.

## ADR-W387 · Payroll › A pagar: filtro por estado o método, sin título repetido y total chico
- **Fecha:** 2026-12-07 · **Subsistema:** `frontend/src/pages/comercial/components/finanzas/app/VistaPayroll.jsx`, `finanzasApp.css`.
- **Contexto:** Mario quería ver solo los pendientes o solo los de Mercury o AirTM; «Pagos del período / Quién cobra y cuánto» repetía lo obvio y el total del período ocupaba demasiado.
- **Decisión:** dos desplegables propios (`Select`) junto a las pestañas, solo en «A pagar»: uno por estado del pago y otro por medio de pago, que se combinan; cada opción dice cuántos hay con el otro filtro puesto. Filtran la lista de personas; el total y las franjas de arriba siguen siendo del período entero. Se quita el título de la tarjeta y el total queda del tamaño de las casillas.
- **Qué se pierde:** el título «Quién cobra y cuánto».
- **Consecuencias:** solo frontend. Los filtros no se guardan: al recargar vuelven a «Todos».

## ADR-W388 · El segmento pasa a la barra, al lado del país, como puntos de color
- **Fecha:** 2026-12-07 · **Subsistema:** Dashboard comercial (`components/BarraSegmento.jsx`, `components/barraPais.css`, `DashboardComercial.jsx`). Sigue a ADR-W384.
- **Contexto:** «Segmento A B C D Sin segmento» ocupaba una fila entera debajo de la barra, con rótulo y chips largos.
- **Decisión:** una píldora en la barra, antes del país: cinco puntos con la letra y su color (A, B, C, D, «–» sin segmento). Sin filtro se ven todos a media luz; el elegido se llena de color con un rebote y una onda, los demás se apagan; una X aparece para quitar el filtro. El nombre de cada punto va al pasar el mouse.
- **Qué se pierde:** el rótulo «Segmento» y «Sin segmento» escritos a la vista (quedan en el title).
- **Consecuencias:** solo frontend. Los tests de `FiltroSegmentos` en el dashboard quedan por actualizar.

## ADR-W389 · Todos los docks muestran el nombre de todas las secciones
- **Fecha:** 2026-12-07 · **Subsistema:** `pages/comercial/components/DockSecciones.jsx`. Extiende `siempreNombres` (08/10/2026) a todos los docks.
- **Contexto:** en el Workspace del closer y del setter solo se leía el nombre de la sección activa; el resto eran íconos con su cuenta.
- **Decisión:** `siempreNombres` pasa a ser lo de siempre: Confirmar, Reportar, Seguir, Compartidos, Dashboard, Cartera, Chats… se leen todos. Si no entran, el dock se aprieta (menos aire, letra un punto más chica) y, si ni así, scrollea de costado.
- **Qué se pierde:** el dock es más ancho; en una laptop chica puede tener que apretarse o scrollear.
- **Consecuencias:** solo frontend; vale para todas las cuentas. El test de `DockSecciones` que esperaba los nombres escondidos queda por actualizar.

## ADR-W390 · Tarjeta de reagenda: la fuente como casilla, íconos y el motivo entero
- **Fecha:** 2026-12-07 · **Subsistema:** `app/templates/reports/agenda_v2.html`, `app/agendas_v2/movida_decision.py`, `ReportImageService.generate_agenda_v2_card`. Ajusta ADR-W386.
- **Contexto:** la fuente iba como rótulo chico arriba, las casillas no tenían íconos y el motivo se cortaba a los 400 caracteres.
- **Decisión:** cuatro casillas con ícono, de a dos: Fuente («Workshop», «Setting · 2.eli»), Closer, Examen e Inversión. Antes y Ahora llevan su ícono. El motivo va entero y la tarjeta crece con el largo del texto.
- **Qué se pierde:** nada.
- **Consecuencias:** solo backend; el alto de las tarjetas de 2ª llamada también crece con el texto de sus filas.

## ADR-W391 · Payroll: área «Editores»
- **Fecha:** 2026-12-07 · **Subsistema:** `frontend/src/pages/comercial/components/finanzas/app/modelo.js` (`AREAS`, `areaDe`).
- **Contexto:** se suman editores de video a la nómina y caían en «Otros».
- **Decisión:** un área «Editores» entre Operaciones y Otros; todo rol que diga «edit» va ahí.
- **Qué se pierde:** nada.
- **Consecuencias:** solo frontend; vale también para la pestaña Fijos.

## ADR-W392 · Profit: «Por gastar» y «Ya gastado» separados
- **Fecha:** 2026-12-07 · **Subsistema:** `frontend/src/pages/comercial/components/finanzas/app/VistaProfit.jsx`, `modelo.js` (`profitDe`), `finanzasApp.css`.
- **Contexto:** con los saldos cargados después de pagar, la columna Gastos mostraba el Payroll y un pago ya hecho en $0 junto a lo que falta guardar: parecía un error aunque el Profit estaba bien.
- **Decisión:** la columna pasa a «Por gastar» y lista solo lo que resta (ahorros, lo que falta de anuncios, software, payroll pendiente). Debajo, «Ya gastado»: la nómina pagada antes de la foto, los gastos marcados como gastados y lo gastado de anuncios; se ve pero no resta. El KPI «Gastos» pasa a «Por gastar». El cálculo del Profit no cambia.
- **Qué se pierde:** nada.
- **Consecuencias:** solo frontend.

## ADR-W393 · Profit híbrido: Disponible − Comprometido = Profit, barras a escala y Ejecutado aparte
- **Fecha:** 2026-12-07 · **Subsistema:** `frontend/src/pages/comercial/components/finanzas/app/VistaProfit.jsx`, `finanzasApp.css`. Reemplaza la vista de ADR-W392; el cálculo (`profitDe`) no cambia.
- **Contexto:** Mario pasó un diseño («Híbrido A + C») porque las tres columnas con listas no dejaban leer la cuenta.
- **Decisión:** arriba la ecuación (Disponible y Comprometido con su lápiz, Profit en rojo o verde con la cobertura). Debajo, dos barras a la misma escala con un tramo por cuenta y por gasto; el déficit va rayado en la de Disponible y el excedente en la de Comprometido; los tramos chicos y las cuentas en cero van en la línea de abajo. A la derecha, Ejecutado (lo que ya salió, con su %) y el presupuesto de publicidad (el gasto cuyo nombre dice anuncios o publicidad). Un gasto toma el color de la cuenta que nombra. La animación se repite con un botón junto a la fecha de los saldos.
- **Qué se pierde:** el anillo de % y la barra del reparto.
- **Consecuencias:** solo frontend.

## ADR-W394 · Tarjeta de 2ª llamada con el armado de la reagenda
- **Fecha:** 2026-12-07 · **Subsistema:** `app/templates/reports/agenda_v2.html`, `avisos_discord.datos_de_agenda`, `segunda_llamada_opciones.resumen_para_discord`. Ajusta ADR-W390.
- **Contexto:** la tarjeta de 2ª llamada repetía el teléfono, el origen y todas las respuestas del formulario; lo central (cuándo fue la 1ª, cuándo es la 2ª) no se veía.
- **Decisión:** el mismo armado que la reagenda. Arriba el título, el lead y el segmento; después 1ª llamada → 2ª llamada (la 1ª no se tacha); las casillas Fuente, Closer, Examen e Inversión; las marcas (decisor, oferta presentada o no) y las notas de la llamada. Sin teléfono, sin email y sin las demás respuestas del formulario. `resumen_para_discord` lleva `primera`, la hora de la 1ª, tomada antes de mover la agenda.
- **Qué se pierde:** las respuestas del formulario que no son examen ni inversión ya no van en la tarjeta de la 2ª; siguen en la ficha.

## ADR-W395 · Profit › Mes actual: cómo viene el mes antes de cerrarlo
- **Fecha:** 2026-12-07 · **Subsistema:** `frontend/src/pages/comercial/components/finanzas/app/MesActual.jsx`, `profitPiezas.jsx`, `VistaProfit.jsx`; `finance_liquidity.plan` (migración `d3a7c1e9f5b2`), `app/api/public/finance_liquidez.py`.
- **Contexto:** Profit mira un mes cerrado (saldos cargados después de pagar). Mario quiere ver, durante el mes, cuánto va entrando contra lo que el mes tiene que dejar listo para el siguiente.
- **Decisión:** tercera pestaña «Mes actual», entre Profit y Simulador, con el mismo diseño híbrido. Ingresado (ventas reportadas del mes, netas, por tipo de pago; más el sobrante del mes anterior si su Profit dio positivo) − Necesario (el déficit del mes anterior si su Profit dio negativo, la nómina fija con bonos, las comisiones que van sumando y el plan) = Falta o Sobra, con el % cubierto. A la derecha, el ritmo por día, la proyección al cierre y cuánto hace falta por día; y la nómina partida en fija y comisiones. El plan (retiro, anuncios, software; por defecto 3.000, 4.500 y 150) se edita con el lápiz y se guarda en la foto del mes (`plan`). Como la foto puede existir solo con el plan, Profit y el Dashboard piden saldos cargados (`tieneSaldos`) en lugar de que exista la foto. Las piezas compartidas de Profit pasan a `profitPiezas.jsx`.
- **Qué se pierde:** nada.
- **Consecuencias:** columna nueva en `finance_liquidity`. Lo ingresado es lo reportado, no lo que llegó a bancos.

## ADR-W396 · El motor retoma los mensajes que se cortaron a la mitad
- **Fecha:** 2026-12-07 · **Subsistema:** motor de automatizaciones de Instagram (`app/automatizaciones/cortadas.py`, `motor.py`, `transporte.py`, `servicio.despertar`). Tarea de Leadership #1625 (Paula, #sales 04/12: «cerebro» no manda el primer mensaje).
- **Contexto:** desde el 02/12, 217 de 220 leads que escribieron «cerebro» recibieron el primer mensaje. Los tres que no: dos del 04/12 coinciden con deploys (15:42 y 16:28–16:32): el reloj guarda el recorrido y suelta el candado durante el «escribiendo…» (ADR-W324); el deploy mató el proceso en esa pausa y la ejecución quedó «en curso» en el primer mensaje, sin que nada la retomara, hasta que un setter escribió a mano dos horas después. El tercero (02/12) fue un «Service temporarily unavailable» de Meta, que cerraba la ejecución como error sin reintentar.
- **Decisión:**
  1. Un error de Meta pasajero (HTTP 5xx, `is_transient`, códigos 1 y 2, o sin respuesta de la red) es `ErrorDeEnvio(temporal=True)`: la ejecución queda en curso en ese paso, con el motivo en `detalle`.
  2. En cada vuelta del reloj, `cortadas.retomar` toma las ejecuciones en curso sin cambios hace más de 2 minutos y corre de nuevo desde su mensaje, salteando las partes que ya salieron (las cuenta en `ig_mensajes` por ejecución y nodo).
  3. Pasada media hora desde el corte se cierran como error («no se contesta tarde»); si el bot está pausado (escribió el equipo), se cancelan. En curso no usaba `despertar_en`: ahí queda desde cuándo está cortada.
- **Qué se pierde (nombrado):** un lead cortado recibe el mensaje hasta 2–3 minutos tarde. Si Meta aceptó una parte pero la respuesta no llegó (timeout), esa parte puede salir dos veces.
- **Consecuencias:** sin migraciones. Al subir, las ejecuciones viejas que quedaron en curso se cierran como error en la primera vuelta. La elección de la campaña por defecto pasa de `motor.py` a `campanas.por_defecto_para` (límite de 500 líneas).

## ADR-W397 · Tarjeta «De Triage a Closing» con el armado de la reagenda
- **Fecha:** 2026-12-07 · **Subsistema:** `app/templates/reports/agenda_v2.html`, `avisos_discord._datos_de_pase`. Sigue a ADR-W390 y W394.
- **Contexto:** la tarjeta del pase repetía teléfono y respuestas del formulario, y la nota del triage salía cortada en una ficha chica.
- **Decisión:** «De Triage a Closing» de título y el lead abajo; la fecha de la llamada de closing; Closer, Presupuesto (más de 500 USD: es lo que confirma el triage al calificar), Fuente y Examen; la nota del triage entera. El segmento es el con que pasa (C→A, D→B). El mensaje solo etiqueta.
- **Qué se pierde:** el teléfono y las demás respuestas del formulario en la tarjeta; siguen en la ficha.

## ADR-W398 · Filtro de la bandeja por cuánto hace que escribió el lead
- **Fecha:** 2026-12-07 · **Subsistema:** Inbox, Filtro › Fechas (`colas.js`, `filtros.js`, `seccionesFiltro.jsx`). Amplía ADR-W254.
- **Contexto:** para el video de App Review de HUMAN_AGENT (#1534) y para los seguimientos hace falta encontrar leads cuya ventana de 24 h ya se cerró pero siguen dentro de los 7 días. «Último mensaje enviado» mira lo último de la conversación, sea de quien sea, y no sirve para eso.
- **Decisión:** opción nueva «El lead escribió por última vez» sobre `ultimo_entrante_en`, en los tramos de la ventana de Instagram: menos de 24 h · entre 24 h y 7 días · más de 7 días. Cada tramo muestra su cuenta, como el resto del Filtro, y se puede guardar.
- **Qué se pierde:** no hay rango libre de horas; los tramos son los de la ventana. Cuenta sobre las conversaciones cargadas en la bandeja (las más viejas entran con «Cargar más»).
- **Consecuencias:** sin cambios en el backend (la lista ya trae `ultimo_entrante_en`). Los filtros guardados antes lo toman vacío.

## ADR-W399 · La 2ª llamada crea otro evento de 30 minutos, para todos
- **Fecha:** 2026-12-07 · **Subsistema:** `ficha_acciones_service._segunda_en_agenda_nueva`, `CloserService.process_agenda` («2da call»).
- **Contexto:** la 2ª llamada desde la ficha iba en una agenda nueva solo si quien reportaba era Mario; actuando en nombre de un closer (o cualquier otro closer) se movía la misma agenda y su evento, como una reagenda. Además la nueva heredaba la duración de la primera.
- **Decisión:** la reagenda mueve el evento; la 2ª llamada siempre crea una agenda y un evento nuevos y la primera queda donde estaba. La 2ª dura 30 minutos (`DURACION_SEGUNDA_MIN`).
- **Qué se pierde:** nada.

## ADR-W400 · «Pasar» de la ficha: Closing y Triage, solo el reparto
- **Fecha:** 2026-12-07 · **Subsistema:** `PasarCloser.jsx`, `ficha_pasar_closer.disponibilidad`, `ficha_vocabulario.closers_disponibles`, `a_triage.pasar`.
- **Contexto:** el desplegable listaba a todos los closers activos (Facundo, Jean Carlo, Santiago) y Triage solo aparecía si la llamada no había empezado; no se podía elegir a quién del triage.
- **Decisión:** dos grupos, Closing y Triage. En Closing, solo quienes están en un grupo de reparto de Team (hoy Mario y Marlon; sin grupos, todos). En Triage, cada persona del triage del reparto (hoy Dari) con Libre u Ocupada; elegirla manda `triage_id`. Una llamada que ya pasó sin reportar (un no show) también se pasa al triage: sin mirar el horario ni tocar Google.
- **Qué se pierde:** pasar desde la ficha a un closer que no está en el reparto; se lo suma a un grupo de Team.

## ADR-W401 · La tarea que sale de un mensaje del chat vuelve al mensaje
- **Fecha:** 2026-12-07 · **Subsistema:** Chats (`ChatsPanel.jsx`) y Leadership rápido (`LeadershipVentana.jsx`). Sigue a ADR-W374. Del lado de la Academia es su ADR-286; de Leadership, su ADR-047.
- **Contexto:** con el chat del equipo dentro de Work, «Hacer tarea en Leadership» de un mensaje abría Leadership rápido de Work con el texto, pero la tarea creada no quedaba en el mensaje. En la Academia ahora el mensaje muestra «Tarea creada» con su seguimiento.
- **Decisión:** el aviso de la Academia trae `mensaje` y `canal`; Leadership rápido de Work los manda como `chat` al crear y, con la `captura` que devuelve Leadership, avisa al chat (`postMessage` `leadership-tarea-creada` al iframe, solo al origen de la Academia). La Academia verifica en Leadership que la captura salió de ese mensaje antes de guardarla.
- **Qué se pierde:** nada.
- **Consecuencias:** sin cambios en el backend de Work: el proxy de Leadership rápido pasa `chat` tal cual.

## ADR-W402 · Un número de WhatsApp para ventas y otro para fulfillment
- **Fecha:** 2026-12-07 · **Subsistema:** WhatsApp (`app/whatsapp/linea_escribir.py`, `api_linea.py`, `linea_asignar.py`; `app/models/whatsapp.py` `WaLinea`) · **Estado:** implementada · Sigue a ADR-W316, W333 y W334. Pedido de Santi (07/12): los números son de la empresa y se les prestan a las personas.
- **Contexto:** Work tenía dos números: el principal (+54 9 387 547-2662: broadcast, setters y avisos al equipo) y el +55 41 9744-6766, la «línea de Dari», desde donde confirma las llamadas de triage. Fulfillment quiere escribirles a los alumnos desde Contacto de la Academia, con su conversación y su respuesta registradas (ADR-W403). La cuenta del +55 ya tiene las plantillas de alumnos de cuando se usaba con Whatchimp (`onboarding`, `recuperation_*`, `vencidos`, `students_invitation`…).
- **Decisión:**
  - **Ventas = el principal (+54).** Triage, admin y operador les escriben a los leads desde ese número en Confirmar, Seguir y la ficha (`linea_de` devuelve `VENTAS`, la forma de una línea sin clave: la conversación es `wa:<número>`). Se crearon `confirmacion_agenda` y `call_confirmation` en su cuenta (WABA 412127238640522), con el mismo texto que en la del +55. La conversación queda a nombre de quien escribe si no tenía a nadie.
  - **Fulfillment = el +55.** La `WaLinea` pasa a llamarse «Fulfillment» y su `usuario_id` es a quién se presta (Dari). La clave sigue siendo `dari` porque está en el `igsid` de las conversaciones que ya existen.
  - **La asignación de ADR-W334 va por persona de triage**, no por dueño de una línea: cada persona activa con el rol triage recibe la conversación de sus leads con agenda, con el principal y con cada línea (así, quien confirmó desde el +55 estos días sigue con ella hasta su llamada).
- **Qué se pierde:** el lead que confirmó desde el +55 y vuelve a tener agenda recibe la confirmación nueva desde el +54: dos conversaciones con el mismo lead. Un problema de calidad del +54 por el broadcast ahora también afecta las confirmaciones (ya afectaba a los avisos al equipo); a cambio, fulfillment queda aparte.
- **Consecuencias:** sin migración. El nombre de la línea se cambia en la base. El nombre visible en WhatsApp del +55 sigue siendo «Mario Bühler» hasta que se cambie en Meta.

## ADR-W403 · Contacto de la Academia escribe y recibe por el número de fulfillment
- **Fecha:** 2026-12-07 · **Subsistema:** WhatsApp (API externa para la Academia, aviso de entrantes y estados) · **Estado:** propuesta · Mockup en la Academia: `.mockups/contacto-whatsapp/` (su ADR-288). Sigue a ADR-W402.
- **Contexto:** en Contacto de la Academia los protocolos arman los contactos con alumnos, pero el contacto sale por `wa.me` desde el teléfono de Dari y la respuesta se carga a mano. Work ya tiene el número de fulfillment en la Cloud API, con webhook, plantillas y conversaciones.
- **Decisión:** WhatsApp sigue viviendo en Work (una app de Meta tiene un solo webhook) y la Academia lo usa por API, como Work usa el chat de la Academia:
  - `GET/POST /api/external/academy/whatsapp/…`: plantillas de la línea de fulfillment, escribir (plantilla o texto con la ventana abierta) y la conversación de un alumno, por su teléfono y su `work_uuid`.
  - Work le avisa a la Academia cada entrante y cada estado (entregado, leído, falló) de lo que salió por esa línea.
  - Lo que entra al +55 de un alumno con programa vigente va a la Academia, no al Inbox: el equipo lo maneja en Chats → Estudiantes, donde se junta con el hilo de la plataforma de ese alumno (`chats.html` del mockup), y con Contacto. Lo de un número que no es de ningún alumno queda en «Sin identificar» de la Academia, y si es un lead se pasa al Inbox de triage.
- **Qué se pierde:** nada todavía (propuesta).
- **Consecuencias:** a definir al implementarla.

## ADR-W404 · El número de fulfillment conectado con la Academia (implementa ADR-W403)
- **Fecha:** 2026-12-07 · **Subsistema:** WhatsApp (`app/whatsapp/academia.py`, `academia_escribir.py`, `app/api/external/academy_whatsapp.py`) · **Estado:** implementada. En la Academia, ADR-289.
- **Decisión:**
  - **Lo que entra al +55 pasa a la Academia** (`POST /api/v1/whatsapp/entrante`), salvo el de un lead de triage (su conversación tiene agenda, o la Academia dijo `lead`). El mensaje queda marcado (`contenido.academia = pendiente`) y lo manda la vuelta del reloj (`wa_academia`): si la Academia no responde, se reintenta durante 3 días.
  - **La Academia contesta qué es** (`alumno` o `desconocido`) y queda en `variables.academia`: esas conversaciones salen del Inbox (no al buscar). `POST /whatsapp/destino` lo cambia (`lead` vuelve al Inbox).
  - **La Academia manda por el +55** (`GET /whatsapp/plantillas`, `POST /whatsapp/escribir`): plantillas aprobadas que se completan con el nombre, o texto con la ventana de 24 h abierta. Queda en la conversación del +55 con `contenido.academia_autor`; sus estados (entregado, leído, falló) también pasan a la Academia, sin que uno viejo pise a uno nuevo.
- **Qué se pierde:** lo que escriben los alumnos al +55 ya no se ve en el Inbox de Dari en Work (se maneja en Chats de la Academia). Las conversaciones del +55 de antes de hoy siguen en el Inbox hasta que el alumno vuelva a escribir.
- **Consecuencias:** sin migración. Usa el token de siempre en las dos direcciones (`ACADEMY_API_TOKEN` hacia la Academia, `ACADEMY_INBOUND_API_TOKEN` desde ella). `WA_LINEA_FULFILLMENT` (por defecto `dari`) dice cuál es la línea.

## ADR-W405 · Thalamus: una agenda sin evento propio en Google bloquea siempre
- **Fecha:** 2026-12-07 · **Subsistema:** Agendas 2.0, ocupación (`app/agendas_v2/servicio.sigue_en_google`). Tarea de Leadership #1484 (reparto de Mario y Marlon sin superposiciones).
- **Contexto:** revisando las agendas de Mario y Marlon desde el 16/11 aparecieron dos superposiciones. Una: la 2ª llamada cargada a mano a Mario para el 08/12 00:00 UTC no crea evento de NeurOPS; quedó enganchada por el email del lead a un evento de otro calendario que Google no da como ocupado, así que Thalamus la tomó por libre y le dio a un lead del workshop las 00:30. La otra (Marlon, 06/12 22:00) tenía evento propio y Google no la mostraba ocupada a esa hora: no se puede confirmar el porqué desde Work.
- **Decisión:** Google decide que una agenda vigente ya no ocupa solo si el evento es de NeurOPS (`google_event_id`). Una agenda sin evento propio (2ª llamada, vinculada por email) bloquea siempre su rato.
- **Qué se pierde:** si se cancela en Google el evento de una agenda sin evento propio, el horario sigue bloqueado hasta que se marque en Work. Hoy es una sola agenda futura.
- **Consecuencias:** sin migraciones. La 2ª llamada sigue sin crear evento en el calendario del closer.

## ADR-W406 · Cada reporte de llamada del closer a #📋-reportes
- **Fecha:** 2026-12-07 · **Subsistema:** `app/services/discord_avisos/reporte_llamada.py`, `resultado.avisar_resultado`, `templates/reports/agenda_v2.html` (tipo «reporte»).
- **Contexto:** desde el 25/11/2026 solo las Momentum avisaban su resultado (a fulfillment); los reportes de las llamadas de venta no llegaban a ningún lado.
- **Decisión:** todo reporte de una llamada de venta (ficha o mazo) va a #📋-reportes de adquisitions, con la tarjeta de Agendas 2.0: qué pasó de título y el lead abajo; el seguimiento (día, hora y si avisa por WhatsApp) o la fecha nueva de una reagenda o 2ª llamada; Fuente, Closer, Examen, Inversión; decisor y oferta; la objeción o el motivo, la contradicción del decisor y el ángulo, enteros. El mensaje no etiqueta. La venta sigue en #wins y las Momentum en fulfillment; el triage no se avisa acá.
- **Qué se pierde:** nada.

## ADR-W407 · Reporte de llamada: etiqueta a closer y setter, tipo de lead y qué llamada fue
- **Fecha:** 2026-12-07 · **Subsistema:** `discord_avisos/reporte_llamada.py`, `agenda_v2.html`, `CloserService.process_agenda` («2da call»). Sigue a ADR-W406.
- **Decisión:** el mensaje etiqueta al closer y al setter y dice 1ª o 2ª llamada, el segmento y el seguimiento. La tarjeta suma dos casillas: la llamada (1ª/2ª con día y hora) y el tipo de lead (segmento, del payload o de la agenda). La 2ª llamada nueva hereda el setter de la primera; para las que ya existen, el reporte lo busca en la agenda anterior del lead.
- **Qué se pierde:** nada.

## ADR-W408 · #📋-reportes: el texto solo etiqueta, y las ventas también llegan ahí
- **Fecha:** 2026-12-07 · **Subsistema:** `discord_avisos/reporte_llamada.py`, `tarjeta.Aviso.encabezado`, `venta.canales`.
- **Decisión:** el mensaje de cada reporte es «📋 Reporte de llamada · @closer @setter»; todo lo demás va en la tarjeta. Cada pago que llega a #wins llega también a #📋-reportes, con la misma tarjeta y ese texto.
- **Qué se pierde:** el nombre, la llamada, el segmento y el seguimiento en el texto (siguen en la tarjeta).

## ADR-W409 · Puntualidad del reporte de llamada en la tarjeta
- **Fecha:** 2026-12-07 · **Subsistema:** `discord_avisos/reporte_llamada._puntualidad`, `agenda_v2.html`.
- **Decisión:** arriba, al lado del segmento, la tarjeta del reporte dice «A tiempo» (verde) si se reportó dentro de la hora siguiente al fin de la llamada (inicio + duración de la sesión), o cuánto se pasó de esa hora: ámbar hasta 3 h, rojo después. Debajo, a qué hora reportó (zona del closer).
- **Qué se pierde:** nada.

## ADR-W410 · Tarjeta de venta propia: tipo de pago, avance, cuotas y quién la trajo
- **Fecha:** 2026-12-07 · **Subsistema:** `discord_avisos/venta.py`, `venta_tarjeta.py`, `templates/reports/venta.html`, `tarjeta.Aviso.plantilla`.
- **Contexto:** en la tarjeta genérica una seña no se distinguía de un pago completo («Completada» parecía «pagó todo»), no decía quién era el closer ni de dónde vino el lead, y el plan era una línea («3 cuotas · próxima 11/12»).
- **Decisión:** las ventas tienen tarjeta propia. Arriba: un sello con el ícono del tipo de pago (seña = apretón de manos, completo, primer pago, cuota, upsell, renovación), el programa y el segmento del lead. Al centro: lo que entró, en grande, con el medio de pago, y una barra de lo pagado contra el total acordado. Debajo: la línea de cuotas (hoy hecho, y cada cuota con fecha, monto y en cuántos días; más de 4 van como «+N»). Al pie: closer, setter, triage (si la agenda salió de un pase de triage) y fuente (workshop, setting · setter, o el origen escrito). Se etiqueta a closer, setter y triage. El estado solo se muestra si no es «Completada».
- **Qué se pierde:** el estado «Completada» en la tarjeta.

## ADR-W411 · Las ventas van solo a #wins, no a #📋-reportes
- **Fecha:** 2026-12-07 · **Subsistema:** `discord_avisos/venta.canales`. Revierte la segunda mitad de ADR-W408.
- **Decisión:** cada pago se avisa en #wins (y en #onboardings si entra un alumno nuevo). #📋-reportes queda para los reportes de llamada.
- **Qué se pierde:** la copia de la venta en #📋-reportes.

## ADR-W412 · El seguimiento hecho no es un reporte de llamada
- **Fecha:** 2026-12-07 · **Subsistema:** `discord_avisos/reporte_seguimiento.py`, `reporte_llamada.datos_del_reporte`, `agenda_v2.html`.
- **Contexto:** al reportar un seguimiento de la cadencia (la ficha pregunta «¿Qué pasó con este contacto?»), #📋-reportes lo mostraba como reporte de llamada: el título era el resultado viejo de la llamada («Asistió») y la puntualidad se medía contra el fin de la llamada, así que salía horas tarde.
- **Decisión:** si lo reportado trae `contacto_result` y no un resultado de llamada, el mensaje es «🔁 Seguimiento hecho · @closer @setter» y la tarjeta dice «Seguimiento hecho». La casilla de la llamada pasa a ser «Contacto N de 3», con cómo fue (contestó, no respondió…) y por dónde (mensaje, llamada). Muestra el próximo seguimiento y la nota «Qué le dijo y qué respondió»; si se cerró la cadencia, el motivo. Sin las marcas de decisor y oferta, que son de la llamada. La puntualidad se mide contra el seguimiento que estaba programado (el del reporte anterior): a tiempo hasta una hora después de su hora, o en el día si no tenía hora.
- **Qué se pierde:** nada.

## ADR-W413 · Seguir: atrasados y para hoy en tarjetas, el pool en el riel y el riel cerrable
- **Fecha:** 2026-12-07 · **Subsistema:** `pages/closer/components/SeguimientosPane.jsx`, `seguimientosPiezas.jsx`, `seguimientos-v7.css`, `CloserWorkflowPage` (riel), `sidebar-v6.css`. Revierte el «solo cobros» del 29/09/2026.
- **Contexto:** «Asignados para hoy» mostraba solo los cobros: con 10 seguimientos de llamadas pendientes decía «Todos los seguimientos de hoy están resueltos». Los atrasados no tenían lugar propio, la lista era de filas y el riel repetía datos que en Seguir no se usan.
- **Decisión:** Seguir muestra todos los asignados hasta hoy, de los tres tipos, en tarjetas: primero «Atrasados» (del más viejo al más nuevo, traban el reporte) y después «Para hoy». Cada tarjeta lleva el color y el ícono de su tipo, el retraso, el nombre, el estado, la fuente y lo que puede dejar. En Seguir el riel muestra los botones del pool sin fecha en lugar del resumen del día y la comisión; el pool elegido se abre arriba, también en tarjetas, con los filtros en `Select`. El riel se cierra con un botón y se vuelve a abrir con otro fijo arriba a la derecha (se recuerda en el navegador); cerrado, el pool va arriba de los seguimientos.
- **Qué se pierde:** en Seguir, el resumen del día y la comisión del riel (siguen en Confirmar, Reportar y Compartidos).

## ADR-W414 · Panel Cierre con el diseño «Cierre híbrido»
- **Fecha:** 2026-12-08 · **Subsistema:** `pages/comercial/components/CierreComercial.jsx`, `cierreHibrido.css`, `PanelesLlamadas.PanelCierre`. Reemplaza el armado de ADR-W186/W378 y la tabla de ADR-W144 (`CierrePorLlamada`, borrada).
- **Decisión:** el panel Cierre del dashboard comercial pasa al diseño que trajo Mario: una tarjeta oscura con auras; arriba ventas, señas y no cerradas sobre la base de agendas, cada una con «antes N»; la tira de oferta (presentaciones sobre llamadas con show up, con su cambio); la tasa de cierre en tres anillos dobles (por agenda, por llamada, por presentación; adentro ventas en azul, afuera ventas + señas en rosa); y abajo Origen (directas / desde triage) y Llamada (1ª / 2ª o más / Momentum si hubo) con barras apiladas. Entra animado (números que cuentan, barras y arcos que crecen) y «Repetir» lo vuelve a correr. Las cifras siguen abriendo sus listas y el aviso de agendas sin resultado queda arriba.
- **Qué se pierde:** el camino agendas → se presentaron → presentación → compraron (la tasa de show up ya no se ve en este panel) y la tabla de 1ª/2ª con columnas de asistieron y ventas (quedan en el título de cada fila).

## ADR-W415 · Seguir agrupado por tipo con filtro de mes; Cierre integrado en su tarjeta
- **Fecha:** 2026-12-08 · **Subsistema:** `SeguimientosPane.jsx`, `seguimientosPiezas.jsx` (`ORDEN_TIPOS`, `enMes`), `seguimientos-v7.css`; `CierreComercial.jsx`, `cierreHibrido.css`, `PanelesLlamadas.PanelCierre`. Ajusta ADR-W413 y ADR-W414.
- **Decisión:** en Seguir, dentro de «Atrasados» y «Para hoy» las tarjetas van agrupadas por tipo con su rótulo y cuenta: llamadas no tomadas, tomadas y cobros (antes cobros primero); adentro, el más atrasado primero. Un `Select` filtra por el mes de la llamada (todas, este mes, mes pasado, más viejas) y se recuerda en el navegador. En Cierre, el título, la ayuda, la base, «Repetir» y el «vs» van dentro de la tarjeta aura y el panel deja de dibujar su caja alrededor; las cajas que abren lista (botones) recuperan borde y fondo, que les quitaba `.dc-shell button`.
- **Qué se pierde:** el orden «cobros primero» de la lista de Seguir (el botón «Tu siguiente paso» sigue priorizando cobros).

## ADR-W416 · Revisar › Agendas: la tira cuenta por persona, con show up de 1ª y 2ª llamada aparte
- **Fecha:** 2026-12-08 · **Subsistema:** `pages/comercial/components/tiraAgendas.js` (nuevo), `Revisar.jsx` (totales), `RevisarLista.jsx` (celda Cliente). Ajusta la tira de ADR-W112.
- **Contexto:** la tira contaba agendas: la 1ª llamada, la 2ª y el seguimiento de un mismo lead sumaban tres, y el show up mezclaba primeras con segundas (Mario, 08/12: 4 personas, todas se presentaron a la 1ª, pero la tira no lo mostraba).
- **Decisión:** el primer número son las personas (persona o cliente) con las agendas en la bajada. El show up va aparte para la 1ª y la 2ª llamada, cada uno sobre su base de ADR-W112 (presente, canceló, reprogramó o no show). Presentación y close rate son por persona: se le presentó en alguna llamada; compró en alguna; las señas van en la bajada. Seguimiento cuenta personas cuya última llamada quedó en seguimiento. No show y pendientes siguen siendo agendas (son hechos de cada llamada); el no show dice cuántos son de 2ª. La tira de la tabla del setter sigue abriendo con las agendas. En la lista, la fila de una 2ª llamada lo dice debajo del nombre.
- **Qué se pierde:** el show up único sobre todas las agendas y el close rate por agenda en esta tira (el panel Cierre de Analizar sigue mostrándolos por agenda y por llamada).

## ADR-W417 · Mazo del closer: Llamadas en el centro, sin Confirmar ni Compartidos
- **Fecha:** 2026-12-08 · **Subsistema:** `pages/closer/CloserWorkflowPage.jsx` (dock, paso por defecto, tarjeta), `confirmar/estadoLlamada.js` (nuevo), `clarity-v6.css`; links a `/closer/deck` en `roleLanding`, `areas`, `useDockNavigation`, `DashboardComercial` y el aviso de cancelación de Google.
- **Contexto:** Mario (08/12): el centro del trabajo del closer es reportar la llamada; Confirmar y Compartidos ya no se usan.
- **Decisión:** el dock pierde Confirmar y Compartidos. Reportar pasa a llamarse «Llamadas» y es el paso por defecto: entrar al mazo, o un link viejo a `step=confirmations`, abre Llamadas. La tarjeta de una llamada sin reportar suma, primero en su línea de datos y en su color, el estado de confirmación con la misma regla que la ficha (`etapaDeConfirmacion`): Confirmada, En confirmación o Sin contactar. Vale para closers y triage.
- **Qué se pierde:** el tablero de Confirmar (Por contactar · Contactado · Confirmado, con arrastre y sus vistas) y la lista de leads compartidos por «@» dejan de tener entrada; el código queda, sin acceso desde el dock.

## ADR-W418 · Ficha › Historial: solo lo que pasó
- **Fecha:** 2026-12-08 · **Subsistema:** `components/ficha/tabs/TabHistorial.jsx`, `historial/FilaAgenda.jsx`, `historial/ObjecionDeAgenda.jsx`, `ficha.css`; `ficha_lead_secciones` (manda `tipo_llamada` por agenda).
- **Contexto:** Mario (08/12): el historial tenía demasiado (plan de cuotas «Sin plan», pagos «Sin pagos», registro de eventos) y se leía mal: «2da llamada» en la fila de la 1ª parecía que esa era la segunda, «próxima» marcaba una llamada ya pasada y la 2ª cancelada decía «Sin confirmar».
- **Decisión:** se quita la sección Registro de eventos (el log sigue guardándose). Plan de cuotas y Pagos aparecen solo si el lead es cliente (tiene pagos, cuotas, total o programa) o si se abrió la ficha en Pagos. Confirmación resume la etapa sola. Agendas cuenta llamadas y dice «próxima» o «última» según la fecha. Cada fila dice qué llamada fue (1ª, 2ª, Momentum); en sus desplegables el resultado «2da llamada» se lee «Agendó 2ª llamada»; una llamada cancelada no muestra el pre call. La objeción va en una línea con rótulo, autor, fecha y un lápiz, y el texto debajo.
- **Qué se pierde:** ver, reescribir, borrar y agregar eventos del registro a mano desde la ficha (ADR del 29/09/2026).

## ADR-W419 · Dashboard de closers: show up de la 1ª llamada, la 2ª aparte; Cierre a todo el ancho
- **Fecha:** 2026-12-08 · **Subsistema:** `comercial_analitica` (`_show_up_por_llamada`), `Analizar.DashboardClosers`, `dashboardPulido.css`, `cierreHibrido.css`. Ajusta el tile de ADR-W112 y el armado de ADR-W414.
- **Contexto:** Mario (08/12): el tile decía «5 se presentaron de 7 agendas» (71%) cuando las 4 personas que tomó se presentaron a su 1ª llamada; el no show y la cancelación eran de 2ª llamada. El Cash, al lado del Cierre nuevo (más alto), se estiraba y el gráfico de días quedaba gigante.
- **Decisión:** `show_up` del bloque de closers pasa a ser el de las primeras llamadas (presentes sobre sus cuatro destinos, ADR-W112) y se agregan `show_up_2` y las cuentas de cada una; el tile dice «N se presentaron de M primeras llamadas» y abajo «2ª llamada: X% · a de b». `asistieron` y `base_show_up` siguen siendo de todas las agendas (embudo, Cierre). El Cierre va a todo el ancho y el Cash debajo, con la cifra a la izquierda y los días a la derecha en un alto fijo.
- **Qué se pierde:** el show up único sobre todas las agendas en el tile y su comparación con períodos anteriores medidos así (el «antes» ahora también es de primeras llamadas).

## ADR-W420 · 2ª llamada de presentación o de seguimiento
- **Fecha:** 2026-12-08 · **Subsistema:** `app/services/segunda_llamada.py` (nuevo), `comercial_agendas.filas_de_citas`, `comercial_llamadas` (`marcar`, `cierres_por_llamada`, `registros`), `ficha_lead_secciones`; `CierreComercial.jsx`, `RevisarLista.jsx`, `TabHistorial.jsx`.
- **Contexto:** Mario (08/12): una 2ª llamada puede ser para presentar la oferta que en la 1ª no se presentó (Mark) o para hacer seguimiento de una oferta ya presentada y ver si decide (Claudia, Manuela). Mezcladas, la 2ª no dice nada.
- **Decisión:** se deduce sin marca nueva: una 2ª es «de seguimiento» si alguna llamada anterior del mismo lead en los 90 días de antes tiene `offer_presented`; si no, «de presentación». Las filas llevan `segunda_de`. Revisar y el historial de la ficha lo dicen («2ª de presentación» / «2ª de seguimiento»); el panel Cierre parte la fila de la 2ª en las dos, con su comparación y su lista (`llamada=segunda:presentacion|seguimiento`).
- **Qué se pierde:** nada; si el closer no marcó la presentación en la 1ª, su 2ª se lee como de presentación.

## ADR-W421 · Dashboard de closers contado por persona
- **Fecha:** 2026-12-08 · **Subsistema:** `app/services/personas_closing.py` (nuevo), `comercial_analitica.bloque_closers`; `Analizar.jsx`, `destinos.PASOS_CLOSER`, `CierreComercial.jsx`, `PanelesLlamadas.jsx`. Sigue a ADR-W416 (Revisar) y ADR-W419 (show up).
- **Contexto:** Mario (08/12): con 1ª, 2ª y seguimiento del mismo lead, el dashboard contaba 8 agendas, 5 asistencias y 4 presentaciones cuando eran 5 personas, 4 que se presentaron y 4 con oferta. Pidió que todo el dashboard (y el de todos los closers) cuente así.
- **Decisión:** el bloque de closers agrupa las agendas de closing por persona (persona o cliente). Embudo: Personas → Se presentaron (el % es el show up de la 1ª) → Presentación → Ventas. Cierre: ventas, señas y no cerradas sobre personas; la tira de oferta y los anillos son por persona (Por persona · Se presentaron · Por presentación); Origen por persona; la fila Llamada sigue por llamada (1ª, 2ª de presentación, 2ª de seguimiento). `close_rate`, `presentacion_rate`, `close_presentacion` y la base del close rate real pasan a personas, así que las Comparativas y el ranking también. «Destino de las agendas» sigue por agenda (es lo que pasó con cada llamada) y abre en 1ª llamada. `agendas` y `agendas_asistidas` quedan en el bloque.
- **Qué se pierde:** las tasas por agenda en el dashboard (siguen en Destino «Todas» y en Revisar), y la comparación con períodos anteriores medidos por agenda.

## ADR-W422 · Tiles de closers: show up promedio, close rate / call y revenue
- **Fecha:** 2026-12-08 · **Subsistema:** `comercial_analitica.bloque_closers` y `_show_up_por_llamada`, `app/services/revenue_comercial.py` (nuevo), `comercial_ventas._fila_venta` (`sale_id`); `Analizar.jsx`, `PanelesLlamadas.jsx`. Sigue a ADR-W419 y ADR-W421.
- **Contexto:** Mario (08/12): el tile Show up tenía que ser el promedio de todas las llamadas, no el de la 1ª; el segundo tile, el close rate por llamada con el cierre contando señas debajo; y además del cash, el revenue (una seña de 150 por un programa de 1.500 es 1.500 vendido). «No cerradas» abría un modal en vez de la lista, como Señas.
- **Decisión:** `show_up` pasa a ser (asistieron 1ª + 2ª) / (base 1ª + 2ª); el de la 1ª queda en `show_up_1` y es el % del paso «Se presentaron» del embudo. Tiles: Show up (promedio, debajo 1ª y 2ª), Close rate / call (ventas sobre personas que se presentaron, debajo «Con señas» = `close_rate_senas`), Cash collected (neto, bruto debajo) y Revenue (suma de `total_de(Sale)` de las ventas activas vendidas en el período cuyos cobros entran en el filtro). El close rate real deja el tile (sigue en el panel Cierre); el ticket promedio queda en el panel Cash. «No cerradas» abre Revisar filtrado (`cerro: No`).
- **Qué se pierde:** el modal de no cerradas con la objeción de cada lead; el close rate real como tile.
- **Consecuencias:** Comparativas y ranking leen `show_up` promedio. El revenue no es neto: es lo acordado, no lo cobrado.

## ADR-W423 · Reporte del día: Enviar, números del closer como el dashboard y una sola vista
- **Fecha:** 2026-12-08 · **Subsistema:** `app/reporte_dia/` (`closer_dia.py` y `enviar.py` nuevos; `closer`, `dia`, `detalle`, `api`), `revenue_comercial`; `frontend/src/pages/reporte/` (`Enviar.jsx`, `bloques/Personas.jsx`, `reporte-hoy.css` nuevos; `Hoy`, `Numeros`, `piezas`, `useReporteDia`, `ReporteSeccion`, `Cabecera`). Sigue a ADR-W203, W419, W421 y W422.
- **Contexto:** Mario (08/12): no había botón para mandar el reporte y los números no coincidían con el dashboard: show up 50% sin explicar y otro show up abajo, «asistieron 2», una seña contada como venta. El reporte contaba con `compute_daily_report_fields` (una 2ª tomada como 1ª, agendas de días anteriores resueltas hoy, el día UTC para la lista de agendas). Pidió además que entre mejor en una pestaña, con más movimiento y para revisar los datos.
- **Decisión:** el closer cuenta su día desde las agendas de closing de su día local con las funciones del dashboard (`closer_dia`): llamadas 1ª/2ª por `tipo_llamada`, show up por llamada y promedio (ADR-W112/W422), personas, presentación, ventas y señas por persona (una seña no es venta), cash neto y revenue. Esas cuentas pisan las columnas de llamadas y `offers_made` de `closer_daily_reports`; lo que no tiene columna va en `DailyClose.data.calculados`. KPIs: Cash collected, Revenue, Show up y Close rate / call, cada uno con la línea de dónde sale. Nueva lista «Quién suma en cada número» y detalle de cada cifra desde las mismas filas. `POST /api/reporte/enviar` cierra y manda a Discord al momento, para los tres roles; nada lo bloquea y se puede volver a enviar. Hoy pasa a dos columnas: números a la izquierda; envío, pendientes, victoria y mañana a la derecha.
- **Qué se pierde:** pitch rate, close promesa, no show rate y canc. + reprog. como tasas; las agendas de días anteriores resueltas hoy ya no suman al día; el promedio de 7 días mezcla días viejos contados por agenda.
- **Consecuencias:** la fila guardada y Discord cuentan igual que la pantalla. Un día enviado antes de las 10:00 sigue recibiendo cambios al escribir, pero no se vuelve a mandar solo.

## ADR-W424 · Mi cartera por lead, una sola barra y la ventana «Filtros»
- **Fecha:** 2026-12-08 · **Subsistema:** `Revisar.jsx` y piezas nuevas (`leadsDeAgendas.js`, `tiraLeads.js`, `CeldasLead.jsx`, `FiltroCompleto.jsx`, `GuardadosRiel.jsx`, `MenuVista.jsx`, `TotalesTira.jsx`, `totalesRevisar.js`, `filtroCompleto.css`), `RevisarLista.jsx`, `DashboardComercial.jsx`, header de `CloserWorkflowPage.jsx`. Sigue a ADR-W416 y ADR-W421.
- **Contexto:** Mario (08/12): Mi cartera mostraba una fila por agenda cuando lo que se viene a leer es cada lead y en qué terminó; los controles estaban repartidos (filtro rápido, Filtro completo, Filtros guardados, dos buscadores, período y segmento en otra barra), con un recuadro de más y cuentas que no servían («8 agendas = 7 vigentes + 1 descartadas», «mostrando 7 de 8»). La tira daba show up 2ª «1 de 2» y el dashboard «1 de 3», porque la lista escondía la 2ª cancelada.
- **Decisión:** Agendas se lee por lead por defecto: un lead entra si alguna de sus agendas pasa el filtro, y su fila lleva todas sus llamadas del período (también las descartadas) como «Recorrido» más el «Estado final» (venta, si no seña, si no el resultado de la última llamada). La tira cuenta sobre esas llamadas con las reglas del dashboard (show up 1ª y 2ª juntas; presentación, cierre y estados por lead). «Vista» deja volver a una fila por llamada; quien llega desde un número del tablero aterriza por llamada, que es lo que ese número contó, y quien opera sigue por llamada. La barra queda en Filtros · Agrupar · Ordenar · Vista; arriba, las pestañas de tabla con período, segmento y país. «Filtros» es una ventana con qué mostrar (el filtro rápido de antes), búsqueda, fecha, cumple o no cumple, las facetas agrupadas (la llamada, el lead, el equipo) y los filtros guardados al costado. El panel pierde el recuadro. En el espacio del closer el header queda en el isotipo aprobado, un buscador más chico y el «+» como opción menor, y la lista no repite buscador.
- **Qué se pierde:** la conciliación de agendas vigentes y descartadas, el «mostrando X de Y», el menú de filtro rápido y la pastilla de filtros guardados en la barra de Revisar (Analizar la conserva). El CSV por lead baja las llamadas, no una fila por lead.
- **Consecuencias:** aplica a dirección, setters y operaciones (misma pantalla). `PanelConfigurar` queda solo para Thalamus. Los tests de Revisar que buscan el filtro rápido, «mostrando» y los botones de lista y tarjetas quedaron desactualizados.

## ADR-W425 · El historial de la ficha se lee como proceso
- **Fecha:** 2026-12-08 · **Subsistema:** ficha del lead: `ficha_lead_secciones.py` (`historial`, `_con_motivo`), `frontend/src/components/ficha/historial/` (`Recorrido.jsx`, `relato.js`, `recorrido.css` nuevos), `TabHistorial.jsx`.
- **Contexto:** Mario (08/12): el Historial estaba partido por áreas (Confirmación, Agendas, Seguimientos) y había que abrir las tres cajas para reconstruir qué pasó. No se veía que el lead asistió, ni el motivo que se escribe al marcar un no show.
- **Decisión:** una línea de tiempo con una parada por llamada, de la primera a la última. Cada parada cuenta en orden: se confirmó, se presentó, vio la oferta, en qué terminó; debajo el motivo del no show, la cancelación o el reagendo (quién lo escribió y cuándo), la etapa, el mensaje y la nota de confirmación en la llamada que abrió la ficha, la objeción y el seguimiento que salió de esa llamada. El backend manda por agenda `asistio`, `presento` y `motivo`. Corregir sigue en el sitio: el lápiz de la parada abre la misma fila de siempre, con los mismos desplegables y la papelera. La última parada, «Qué sigue», agenda otra llamada o un seguimiento. Plan de cuotas y Pagos quedan como estaban.
- **Qué se pierde:** la lista de etapas de confirmación con Hecho / Actual / Pendiente y los resúmenes de las cabeceras de Agendas y Seguimientos («2 seguimientos, 1 atrasado»).
- **Consecuencias:** aplica a todos los que abren la ficha. Los tests `TabHistorial*.test.jsx` que buscan las secciones «Agendas» y «Seguimientos» quedaron desactualizados.

## ADR-W426 · Mi cartera: todo en la barra de arriba
- **Fecha:** 2026-12-08 · **Subsistema:** `Revisar.jsx`, `DashboardComercial.jsx` (`pildorasAlcance`), `tablasDef.js`, header de `CloserWorkflowPage.jsx`, `index.css`, `filtroCompleto.css`. Sigue a ADR-W424.
- **Contexto:** Mario (08/12): segmento (A, B, C, D) y país ocupaban la barra cuando son filtros; «Por lead · lista» es una forma de agrupar y ya hay un Agrupar; con eso afuera, pestañas, filtros y período entran en el header si el buscador queda en un ícono.
- **Decisión:** en Revisar, segmento y país se eligen en «Filtros» (País se suma como condición a Ventas y a las agendas del setter); las píldoras solo aparecen si vienen puestas desde Analizar, para poder sacarlas. «Vista» se va: «Una fila por lead / llamada» pasa al menú Agrupar y la lista es siempre lista. Pestañas de tabla, Filtros, Agrupar, Ordenar y período quedan en una sola fila; en el espacio del closer esa fila sube al header (`#ws-barra`, por portal) y el buscador queda en la lupa, que se abre al tocarla.
- **Qué se pierde:** la vista en tarjetas de Revisar y las píldoras de segmento y país a un toque.
- **Consecuencias:** aplica a todos los que usan Revisar; fuera del espacio del closer la fila única va sobre la lista. `MenuVista.jsx` se borra.

## ADR-W427 · Mi cartera: header alineado, agrupar por más cosas y sin números
- **Fecha:** 2026-12-08 · **Subsistema:** `Revisar.jsx`, `tablasDef.js`, `agruparFechas.js` (nuevo), `index.css`, `filtroCompleto.css`. Sigue a ADR-W426.
- **Contexto:** Mario (08/12): el logo y el «+» del header no caían en los bordes de la tabla; el «i» se veía raro; Agrupar ofrecía pocas dimensiones; la tira de números de Mi cartera repetía lo que ya está en Mis datos.
- **Decisión:** en Mi cartera el header usa los mismos márgenes y la misma caja de 1320 px que la lista, y el «i» toma la forma de la lupa. Agendas y Ventas se agrupan además por segmento del lead, país (y origen en Agendas) y por fecha: día, cada 3 días, semana (de lunes) y mes, bajo su propio rótulo en el menú. En Mi cartera no se muestra la tira de totales.
- **Qué se pierde:** los números arriba de la lista de Mi cartera (siguen en Mis datos y en el Revisar de la dirección).
- **Consecuencias:** aplica a todos los closers; las agrupaciones nuevas también a la dirección, setters y operaciones.

## ADR-W428 · El buscador del espacio se abre con Ctrl+P, en ventana
- **Fecha:** 2026-12-08 · **Subsistema:** `CloserWorkflowPage.jsx` (header), `index.css`; `Revisar.jsx` y `filtroCompleto.css` (aire bajo la barra). Sigue a ADR-W426 y W427.
- **Contexto:** Mario (08/12): quiere abrir el buscador con Ctrl+P como en Leadership, en una ventana al centro y no en la barra; y la tabla de Mi cartera quedaba pegada a la barra de arriba.
- **Decisión:** Ctrl+P (y ⌘P) abre el buscador de leads al centro, sobre un velo; Escape o tocar afuera lo cierra, y elegir un resultado lo cierra y abre el lead. En Mi cartera la lupa abre la misma ventana. La tabla de Mi cartera arranca más abajo de la barra.
- **Qué se pierde:** ⌘P ya no imprime dentro del espacio.
- **Consecuencias:** aplica a todos los que usan el espacio (closers y triage), en cualquier vista.

## ADR-W429 · Historial: una línea de tiempo vertical, con lo escrito en el paso donde pasó
- **Fecha:** 2026-12-08 · **Subsistema:** ficha, pestaña Historial (`Recorrido.jsx`, `PasoDeLlamada.jsx`, `relato.js`, `recorrido.css`; `AgendarSeguimiento.jsx` suma `enLinea`). Rehace la vista de ADR-W425.
- **Contexto:** Mario (08/12): el historial tenía la información pero no se leía en orden. Los pasos iban en horizontal, los textos (mensaje de confirmación, motivo, objeción) quedaban todos abajo y fuera de orden (el mensaje del 4/12 aparecía después de la cancelación del 5/12), y títulos como «2ª de seguimiento» confundían.
- **Decisión:** una sola línea vertical. Cada llamada es un nodo lleno («1ª llamada», «2ª llamada», sin variantes) y sus pasos son nodos con ícono propio sobre la misma línea: confirmación, asistencia, oferta, resultado y, si hay, seguimiento. Lo escrito cuelga de su paso con un ícono que dice qué es: el mensaje y la nota de confirmación (y la etapa) del paso de confirmación; el motivo, del paso que salió mal; la objeción, de «Vio la oferta»; los seguimientos, de su propio paso. «Qué sigue» junta «Agendar otra llamada» y «Agendar seguimiento» en una fila.
- **Qué se pierde:** los rótulos escritos («Motivo», «Mensaje para quien confirma», «Nota de confirmación») pasan a ícono con tooltip y texto para lector de pantalla; «2ª de presentación / de seguimiento» deja de distinguirse en el título.
- **Consecuencias:** aplica a la ficha de todos. Corregir una llamada sigue en el lápiz de su nodo, igual que antes.

## ADR-W430 · Mis datos del closer: tablero compacto, embudo por fuente y cada cifra abre su lista
- **Fecha:** 2026-12-08 · **Subsistema:** Analizar › closers: `Analizar.jsx`, `EmbudoCloser.jsx` y `tableroCloser.css` (nuevos), `RepartoEstados.jsx`, `PanelesLlamadas.jsx`, `CierreComercial.jsx`, `PanelCash.jsx`, `PanelPorCobrar.jsx`, `PorQueCompran.jsx`, `SegmentosPanel.jsx`, `PanelPaises.jsx`, `destinos.js`, `tablasDef.js`, header de `CloserWorkflowPage.jsx`, `DashboardComercial.jsx`; backend `comercial_analitica.py`, `comercial_llamadas.py`, `personas_closing.py`, `segmentos_comercial.py`, `api/comercial.py`. Sigue a ADR-W414, W421, W422 y W426.
- **Contexto:** Mario (08/12): Mis datos usaba dos líneas arriba (logo y buscador, pestañas y filtros), los paneles ocupaban demasiado y tenían mucho texto, el embudo no se leía como embudo, y cada dato tenía que poder abrirse en Mi cartera para corroborarlo. Al revisar las cuentas apareció una diferencia: el tile Show up partía 1ª y 2ª llamada por la marca manual de la agenda y «Destino» y «Cierre» por el orden.
- **Decisión:** la barra de Analizar (pestañas, período, filtros, comparación) sube al header del espacio, como la de Mi cartera, y el buscador queda en la lupa. El tablero pasa a una grilla de 12 columnas con los paneles de a dos y más bajos: Destino sin la vista Tabla y con lo que no cuenta en una tira; el embudo en bandas que se angostan, por persona, con pestañas Todos · Setting · Workshop · Otras · Triage (`por_fuente`, misma regla del corte «Fuente» de Segmentos); Cierre, Cash, Por qué y Por cobrar compactos, con el detalle en tooltips. Una llamada es 2ª si es la segunda por orden o si está marcada así, en todos los paneles. Cada cifra abre Revisar con el corte con el que se contó: las que cuentan personas abren la lista por lead y sin Momentum; las de una llamada filtran por 1ª o 2ª (facetas ocultas `llamada`, `fuente_tipo`, `origen_tipo`, `setter`); Segmentos y Por país abren la lista en vez de una ventana aparte.
- **Qué se pierde:** la vista Tabla de «Destino de las agendas», el bruto a la vista (queda en la ayuda del tile Cash), los párrafos explicativos de «Por qué compran» y la lista en ventana de Segmentos para el closer. El show up por llamada puede moverse unas décimas respecto de antes, por la regla unificada.
- **Consecuencias:** aplica a todos los closers y a la dirección cuando mira el tablero de closers; el de setters no cambia. Se borran `TiraDescalificadas.jsx`, `useRegistrosLlamadas.jsx` y cuatro hojas de estilo que quedaron sin uso, con los tests de `RepartoEstados`; `destinos.test.js` quedó desactualizado.

## ADR-W431 · Reporte del día paso a paso, con reloj, y los números del closer en una pantalla
- **Fecha:** 2026-12-08 · **Subsistema:** `frontend/src/pages/reporte/` (`Hoy.jsx`, `NumerosCloser.jsx`, `cronometro.jsx`, `reporte-hoy.css`), `app/reporte_dia/` (`closer.py`, `enviar.py`, `dia.py`, `historial.py`), `CloserWorkflowPage.jsx`. Sigue a ADR-W423.
- **Contexto:** Mario (08/12): el reporte tenía mucho texto y cosas repetidas («Quién suma en cada número», el embudo por persona, los cobros dos veces). Quiere ver rápido cash, revenue, show up, close rate y comisión; un embudo de llamadas; los seguimientos en cuatro números; ir paso por paso y saber cuánto tardan en hacerlo.
- **Decisión:** Hoy es un recorrido de tres pasos (Números, Victoria, Mañana) con una barra que lleva el título, el avance (verde completo, ámbar si falta algo), el reloj y la acción («Iniciar reporte», «Están bien», «Siguiente», «Enviar reporte»). Nada bloquea el envío (ADR-W423). El closer ve sus números en una pantalla: cinco cifras (la comisión del día con la del mes debajo), el cash partido solo en lo que tuvo cobros (Nuevo, Cuotas, Upsell, Renovación), el embudo Agendas → Se presentaron → Oferta → Ventas con lo que se cae entre etapas y los slots ahí mismo, y Seguimientos (en lista, hechos, respondieron, pendientes). Cada cifra abre Mi cartera en ese día; Seguimientos abre su paso del mazo. El reloj cuenta solo con el reporte en pantalla, reparte los segundos por paso y se guarda al enviar en `DailyClose.data.tiempo` (solo el primer envío). El Historial muestra el tiempo de cada día y el promedio del período.
- **Qué se pierde:** en el reporte del closer ya no están la lista por persona, las tasas en anillos, los logros, confirmaciones, decisores, referidos ni el detalle 1ª/2ª (queda en el tooltip de Agendas y en Mi cartera). El JSON los sigue trayendo para el detalle de cada número y Discord no cambia.
- **Consecuencias:** el recorrido, el reloj y los textos más cortos son para closers, setters y triage; la pantalla compacta de números es del closer (setter y triage conservan sus bloques dentro del paso Números). Falta una vista del equipo para comparar tiempos: hoy se ven por persona en su Historial.


## ADR-W432 · Mis datos del closer: gráficos en lugar de texto, Segmentos simple y señas en Por cobrar
- **Fecha:** 2026-12-08 · **Subsistema:** Analizar › closers: `MiniGraficos.jsx`, `PanelSenas.jsx` y `PanelProgramas.jsx` (nuevos, salen de `Analizar.jsx`), `CierreComercial.jsx`, `PorQueCompran.jsx`, `PanelPorCobrar.jsx`, `PanelesLlamadas.jsx`, `RepartoEstados.jsx`, `SegmentosPanel.jsx`, `PanelPaises.jsx` (se borra `panelPaises.css`), `DashboardComercial.jsx`, `tableroCloser.css`; backend `closer_dashboard_service.py`. Sigue a ADR-W430.
- **Contexto:** Mario (08/12), sobre el tablero de ADR-W430: todavía había texto donde podía haber gráfico (subtítulos de Show up y Close rate, filas de Origen y Llamada, «No cerraron», tarjetas de Segmentos, Señas, Por país y los anillos de tasa de cierre); las pestañas de Destino iban al revés; Segmentos repetía cortes que ya están arriba; y en Por cobrar no aparecía una seña suya que sí puede cobrar.
- **Decisión:** los subtítulos de Show up y Close rate pasan a medidores (1ª y 2ª llamada; «+ señas»). La tasa de cierre deja los anillos: cada fila (Todas, Se presentaron, Con oferta, Origen, Llamada) es una tira de puntos, uno por persona, azul si compró y rosa si dejó seña, con el % al costado y las filas en cero ocultas. «Por qué compran» muestra una matriz 2×2 (decide solo o con apoyo × puede invertir o no) con la tasa de compra en intensidad de verde. Señas pasa a un anillo de conversión, una barra por estado y el flujo Cobrado → Desbloqueado. Destino ordena Todas · 1ª · 2ª +. El anillo de estados toma el color de su grupo. En Mis datos del closer, Segmentos solo muestra qué parte de sus agendas es de cada segmento (sin cortes ni filtros) y comparte fila con Por país, que pasa a filas con bandera, barra de agendas con el show up adentro y ventas en puntos. Por cobrar suma una fila fija «Señas» y atribuye la deuda a la persona aunque la agenda cuelgue de otro registro de cliente suyo.
- **Qué se pierde:** en el tablero del closer, las pestañas de corte, de cifra y los chips de Segmentos (la dirección los conserva); los anillos de tasa de cierre; las frases de caso, mejor y peor de «Por qué compran»; las cuentas escritas debajo de los tiles (quedan en el tooltip).
- **Consecuencias:** aplica a todos los closers y a la dirección cuando mira el tablero de closers. Una cuota por vencer de un cliente que solo dejó seña se cuenta dentro de Señas, no en Por vencer (decisión de Ventas del 03/12). La pestaña por defecto de Destino sigue siendo 1ª.

## ADR-W433 · Reporte enviado: se ve como hecho, sale una sola vez a Discord y la tarjeta es compacta
- **Fecha:** 2026-12-08 · **Subsistema:** `frontend/src/pages/reporte/Hoy.jsx` y `reporte-hoy.css`; `app/reporte_dia/` (`comun.py`, `enviar.py`, `cierre.py`); `app/services/discord_avisos/envio.py`; `app/templates/reports/closer_report.html`, `report_image_service.py`; el texto del mensaje en `api/public/closer.py`, `api/setter.py`, `setter_reporte_discord.py`, `api/public/triage.py`. Sigue a ADR-W431.
- **Contexto:** Mario (08/12): después de enviar, el día seguía mostrando el formulario con lo escrito y no se sentía terminado. «Volver a enviar» dejaba dos reportes del mismo día en Discord, el mensaje no lo etiquetaba, y la tarjeta del closer era muy alta, con información repartida en muchos bloques y fondo vacío abajo.
- **Decisión:** un día enviado se ve como hecho: tilde, hora, lo que tardó, «Revisar» (abre los pasos, con «Volver a enviar») y, si es un día pasado, el botón al día siguiente. Al enviar, felicita. Cada día tiene un solo mensaje en Discord: el ID queda en `DailyClose.data.discord` y un reenvío borra el anterior después de publicar el nuevo. El mensaje dice «Reporte del día» y etiqueta a la persona con su `discord_id` (sin ID, su nombre); solo se permiten las menciones `<@id>` escritas en el texto. La tarjeta del closer se rehízo con la lectura de la pantalla: cinco cifras (cash partido por tipo, show up, close rate, oferta, slots), el embudo en una fila, ventas y seguimientos solo con lo que hubo, victoria y mañana; se recorta al contenido.
- **Qué se pierde:** en la tarjeta ya no están la tabla 1ª/2ª completa (quedan agendas y presentes por llamada), el cash en llamada por tipo ni el pie «NeurOPS Performance». Quien mira el reporte de otra persona sigue viendo los pasos directo, sin la pantalla de hecho.
- **Consecuencias:** la pantalla de hecho, el mensaje único y la etiqueta son para closers, setters y triage; la tarjeta compacta es la del closer. Los reportes enviados antes de este cambio no tienen ID guardado: su primer reenvío no borra el mensaje viejo.

## ADR-W434 · Tablero de closers: Cash con ticket y revenue; Comisiones en lugar de Revenue
- **Fecha:** 2026-12-08 · **Subsistema:** Comercial › Analizar, tablero de closers (`Analizar.jsx`, `MiniGraficos.jsx` `Cifras`, `tableroCloser.css`; `comercial_analitica.resumen` suma `comision_tasa`).
- **Contexto:** Mario (08/12): Cash collected y Revenue ocupaban dos tarjetas grandes casi vacías; pidió integrar ticket promedio y revenue chicos bajo el cash, como los «1ª / 2ª» de Show up, y usar la otra tarjeta para comisiones (del mes, de hoy y posibles).
- **Decisión:** Cash collected lleva debajo «Ticket promedio» (neto) y «Revenue» (que abre su lista, como antes la tarjeta). La segunda tarjeta es «Comisiones»: la del período grande, con su comparación; debajo «Hoy» (la tasa sobre el cash neto de hoy, si el período incluye hoy) y «Posibles» (la tasa sobre lo que falta cobrar a hoy, llevado a neto con la proporción de fees del período). La tasa sale del backend (`CLOSER_RATE`), no se repite en el frontend.
- **Qué se pierde:** Revenue ya no tiene tarjeta propia ni su «antes»; la cantidad de ventas y señas queda en el tooltip.
- **Consecuencias:** aplica al tablero del equipo y al de cada closer. Las comisiones son estimadas: Payroll sigue pagando sobre lo que llega a bancos, y la ayuda lo dice.

## ADR-W435 · Las señas por cobrar son de quien las tomó; el pie de los tiles, con íconos
- **Fecha:** 2026-12-08 · **Subsistema:** `closer_dashboard_service._pending_collections` (+ `_vendedor_de_sena`), `PanelPorCobrar.jsx`, `destinos.js`; tiles de Analizar › closers: `MiniGraficos.jsx` (`Fichas` reemplaza a `Cifras`), `Analizar.jsx`, `tableroCloser.css`. Sigue a ADR-W432 y W434.
- **Contexto:** Mario (08/12): en Por cobrar no le aparecía la seña de $500 de un cliente que entró ayer. La causa: con cobrador (`cobrador.py`, 27/10) toda la deuda era de Jean Carlo, también las señas, así que a ningún closer le aparecía ninguna. Además, el pie de los tiles (1ª, 2ª +, + señas, Ticket promedio, Revenue, Hoy, Posibles) seguía siendo texto.
- **Decisión:** la deuda en cuotas sigue siendo del cobrador; la de un cliente que solo dejó seña es del closer que tomó la seña (`Sale.closer_email` de la venta más reciente) y, si no se sabe, del dueño de la agenda. Desaparece cuando la venta se cancela. Las Comisiones posibles suman esas señas. El pie de cada tile pasa a fichas: un ícono dentro de un anillo que se llena con el % (teléfono con 1 o 2 para el show up de cada llamada, monedas para el close rate con señas) o entero si es un monto (ticket, tendencia para revenue, sol para hoy, reloj de arena para posibles), con el número al lado. El rótulo queda en el tooltip y en el lector de pantalla. Entran con un trazo del anillo.
- **Qué se pierde:** Jean Carlo deja de ver las señas en su Por cobrar (las ve el closer de cada una); los rótulos escritos debajo de los tiles.
- **Consecuencias:** aplica a todos los closers. El total grande de Por cobrar sigue sin sumar las señas (decisión de Ventas del 03/12); van en su fila.

## ADR-W436 · Tarjeta del closer con marca y gráficos, y victoria general
- **Fecha:** 2026-12-08 · **Subsistema:** `app/templates/reports/closer_report.html`, `app/services/reporte_closer_tarjeta.py` (nuevo), `report_image_service.py`, `api/public/closer.py`; `app/reporte_dia/comun.py`, `guardar.py`; `frontend/src/pages/reporte/Victoria.jsx`, `Manana.jsx`. Sigue a ADR-W433.
- **Contexto:** Mario (08/12), al ver la tarjeta de ADR-W433 en Discord: demasiado texto, no se entiende de un vistazo, faltan los colores y el logo de Learnation, y el embudo se puede dibujar. Además la victoria solo se podía cargar sobre un lead.
- **Decisión:** la tarjeta lleva el isotipo de Learnation, Montserrat y la paleta de marca (ink, azul, magenta). El cash va en un bloque destacado con su barra por tipo; las llamadas son un embudo dibujado (Agendas → Presentes → Oferta → Cierres) con el porcentaje de paso entre etapas y lo que se cayó debajo; show up, oferta y close rate son anillos; los slots, puntos ocupados y libres. La victoria tiene dos tipos elegibles arriba: «De un lead» (como antes) y «General» (qué lograste y por qué importa, sin persona); cuenta como completa con el texto. El campo de mañana se llama «Tu objetivo para mañana».
- **Qué se pierde:** en la tarjeta ya no están confirmaciones, decisores, reagendadas ni la lista de ventas por tipo de pago (queda el cash por grupo: Nuevo, Cuotas, Upsell, Renovación).
- **Consecuencias:** la victoria general y el rótulo de mañana son para closers, setters y triage; la tarjeta es la del closer. La captura se recorta contra el fondo liso de la página: el degradado vive en `.lienzo`.

## ADR-W437 · Tiles del closer: el pie en una franja integrada y sin la cuenta escrita
- **Fecha:** 2026-12-08 · **Subsistema:** Analizar › closers: `MiniGraficos.jsx` (`Fichas`), `Analizar.jsx`, `tableroCloser.css`. Rehace el pie de ADR-W435.
- **Contexto:** Mario (08/12): los íconos sueltos se leían aislados; pidió algo integrado, con un rótulo corto, que ocupe el mismo espacio en los cuatro tiles. «5 de 7 llamadas» y «0 de 4 personas» desalineaban Show up y Close rate respecto de Cash y Comisiones, y no hacen falta: el % ya está y el detalle se ve al abrir la lista.
- **Decisión:** el pie de cada tile es una franja con celdas iguales separadas por una línea: ícono en un anillo que se llena con el %, rótulo corto (Primeras, Segundas, Con señas, Ticket, Revenue, Hoy, Posibles) y el número. Una cifra sin base queda en su lugar con «—» y Hoy se muestra aunque sea $0, así cada tile conserva su forma. Show up y Close rate pierden la cuenta escrita y su barra. La cabecera de los cuatro tiles tiene el mismo alto haya o no variación, para que la cifra y la franja queden en línea.
- **Qué se pierde:** la cuenta «X de Y» a la vista (queda en el tooltip de cada celda y en la lista que abre el ojo).
- **Consecuencias:** aplica a todos los closers y a la dirección cuando mira el tablero de closers.

## ADR-W438 · La franja de los tiles, también dentro de los paneles del closer
- **Fecha:** 2026-12-08 · **Subsistema:** Analizar › closers: `MiniGraficos.jsx` (`Fichas`), `CierreComercial.jsx`, `PanelCash.jsx`, `PanelPorCobrar.jsx`, `PanelSenas.jsx`, `tableroCloser.css`. Sigue a ADR-W437.
- **Contexto:** Mario (08/12) aprobó la franja de los tiles («por fin encontramos un sistema») y pidió llevarla a los bloques de datos que se veían raros: las tasas de cierre con puntos, Ticket/CAC de Cash, las partes de Por cobrar y el recorrido Cobrado → Desbloqueado de Señas.
- **Decisión:** todos esos bloques usan `Fichas`, la misma franja de celdas con ícono en anillo, rótulo corto y número.
  - Cierre: tres franjas apiladas (tasa de cierre, origen y llamada). Cada anillo es azul hasta la tasa de ventas y sigue en rosa con la de señas (`pct2`), y al lado del número va la tasa con señas. Se fue la cuenta «4 de 4» de la oferta.
  - Cash: Ticket y CAC en una franja, con el cambio contra el período anterior al lado (`extra`).
  - Por cobrar y los estados de Señas: una grilla de 2×2 (`cols`); el anillo es la parte de cada una en el total.
  - El recorrido de Señas es una franja de tres celdas: Cobrado, Ticket y Desbloqueado.
  - En celular, la franja va de a dos y, si la cantidad es impar, la última celda ocupa todo el ancho.
- **Qué se pierde:** las cuentas escritas («0 ventas», «$276 en ads · 0 clientes», los clientes de las señas) y el chip de cambio de cada tasa de cierre. Todo eso queda en el `title` de cada celda. Ya no hay un punto por persona (`Puntos`) ni la flecha entre lo cobrado y lo desbloqueado.
- **Consecuencias:** el tablero habla un solo idioma visual en tiles y paneles. Una cifra nueva se suma como un ítem más de una franja.

## ADR-W439 · Simulando: un fantasma en el dock en vez de la pastilla de la cabecera
- **Fecha:** 2026-12-08 · **Subsistema:** sesión y dock: `BotonSimulando.jsx` (nuevo), `botonSimulando.css`, `DockSecciones.jsx`; sale la pastilla de `CloserWorkflowPage.jsx`, `DashboardComercial.jsx`, `OperadorEspacioPage.jsx` y `SetterEspacioPage.jsx` (y `.sim-v6` de `index.css`).
- **Contexto:** Mario (08/12): «Simulando a … · Volver a mi sesión» se veía feo y rompía la estética de todas las pantallas. Pidió el fantasma a la derecha, al lado de Herramientas, con mejor motion.
- **Decisión:** mientras se simula, la isla derecha del dock (y el final del dock en celular) suma un botón con un fantasma ámbar.
  - Entra materializándose, flota con su sombra en el piso y el aura respira.
  - El tip del dock dice a quién se simula y «Tocá para volver a tu sesión».
  - Al tocarlo, el fantasma se desvanece hacia arriba y vuelve a la sesión propia.
  - Con movimiento reducido queda quieto.
  - La cabecera ya no muestra nada de la simulación en ninguna pantalla.
- **Qué se pierde:** el nombre de a quién se simula ya no se ve sin pasar el mouse; queda en el tip, en la tarjeta del avatar y en el menú de sesión. En la barra lateral sigue la salida que ya tenía (`dock-lado-volver`).
- **Consecuencias:** una sola salida de la simulación, en el mismo lugar en todas las pantallas que usan el dock.

## ADR-W440 · Revisar: «Columnas» como en Marketing, lo puesto dentro de Filtros y la tabla con su piel
- **Fecha:** 2026-12-08 · **Subsistema:** Revisar (Mi cartera y todas sus tablas): `Revisar.jsx`, `RevisarLista.jsx`, `FiltroCompleto.jsx`, `CeldasLead.jsx`, `tablasDef.js`. Archivos nuevos: `PanelColumnas.jsx`, `columnasVista.js`, `columnasVista.css`, `TiradorColumna.jsx`, `MenuAgrupar.jsx`.
- **Contexto:** Mario (08/12): la fila «No cumple: Aún no ocurrió (x) · + · Limpiar» sobre la tabla gastaba espacio y tenía que ir dentro del filtro. Además pidió elegir qué columnas ver, ordenarlas y cambiarles el ancho como en Learnation Marketing, y traer ese color.
- **Decisión:**
  - **Filtros:** sale la fila de etiquetas. Lo puesto se ve arriba del panel «Filtros», bajo «Cumple» o «No cumple», cada cosa con su X; ahí siguen el modo y Limpiar. El botón «Filtros» sigue contando cuántas cosas hay puestas.
  - **Columnas:** un botón nuevo abre el panel. Cada columna tiene su ícono, un ojo para mostrarla u ocultarla y un agarre para moverla (arrastrando o con las flechas del teclado). También tiene «Mostrar todo / Ocultar todo» y «Volver a las de siempre».
  - **Ancho:** se cambia tirando del divisor del encabezado.
  - **Dónde se guarda:** cada uno guarda lo suyo en su navegador, por tabla y por vista (lead o llamada).
  - **Columnas opcionales de Agendas y Mi cartera:** Setter, Se presentó (por lead, si se presentó a alguna llamada), Seguimiento (próximo contacto y fecha), Agendada (cuándo se reservó), Segmento, País y Origen. También ordenan.
  - **Piel de Marketing:** vidrio claro, cabecera con divisores, filas con separadores suaves y chips de esquina redondeada en minúscula en lugar de pastillas en mayúscula.
  - `Revisar.jsx` pasa de 681 a 590 líneas: el menú Agrupar se mudó a `MenuAgrupar.jsx`.
- **Qué se pierde:** las etiquetas de lo puesto ya no se ven sin abrir «Filtros», y el «i» que decía de qué número venía la lista. Monto y mensajes no están entre las opcionales: las filas de agendas no los traen del backend.
- **Consecuencias:** cada persona arma su tabla. Una columna nueva se suma a `colsExtra` con su celda en `CELDAS_EXTRA`.

## ADR-W441: Llamadas con Tablero, Tabla y Calendario, y «Equipo» para la dirección comercial

- **Fecha:** 08/12/2026 · **Subsistema:** Workspace del closer, Llamadas (`pages/closer/llamadas/`: `LlamadasVistas.jsx`, `LlamadasCalendario.jsx`, `LlamadasTabla.jsx`, `estado.js`, `useLlamadasRango.js`, `llamadas.css`; `CloserWorkflowPage.jsx`; `confirmar/VistaCalendario.jsx` y `BarraVistas.jsx` exportan `ubicar`, `DURACION` y `BarraCalendario`) y API (`app/api/closer_llamadas.py`, `GET /closer/llamadas`) · **Estado:** implementada
- **Contexto:** Mario pidió para Llamadas lo mismo que Confirmar (ADR-W201): verlas como tablero, tabla o calendario, y en el calendario elegir 1 día, 2, 3 o la semana. Quien tiene la dirección comercial (Marlon, Mario) quiere ver con un toque las llamadas de todo el equipo.
- **Decisión:** Llamadas tiene tres pestañas, como la barra de Confirmar: Tablero (las tres columnas de siempre: Atrasadas, Hoy, Reportadas), Tabla (un bloque por día, una fila por llamada) y Calendario (el de Confirmar, de 1 a 9 días, con Hoy, ← →, zoom y las teclas 1–9, ← → y T). Cada llamada dice qué pasó o qué falta: Por reportar (late), Asistió, 2ª llamada, No asistió, Canceló, Confirmada o Sin confirmar; arriba, una leyenda con la cuenta de cada estado. «Mías / Equipo» aparece a quien tenga admin o director_comercial entre sus roles (no solo el activo); en Equipo cada closer tiene su color (por nombre, siempre el mismo) y la leyenda pasa a ser una ficha por persona que se toca para ocultarla o mostrarla. Pedir Equipo desde el Tablero abre el Calendario. Tocar una llamada abre la ficha: la propia que ya pasó, en el reporte; la que viene, en la confirmación; la reportada o la de otro closer, en su historial. La vista, los días, el zoom y Mías/Equipo se recuerdan en el navegador. `GET /closer/llamadas?desde&hasta&equipo=1` devuelve hasta 9 días con el mismo formato del mazo, sin las canceladas o reagendadas desde Confirmación ni las de quien es closer solo por testeo.
- **Qué se pierde:** nada: el Tablero sigue igual y es la vista de entrada.
- **Consecuencias:** sin migración. Cada fila del rango arma la ficha completa (como el mazo); por eso el tope de 9 días.
## ADR-W442 · Marketing › Setting › Analizar: el embudo desde los mensajes de Meta, quién descalifica y la demora a la agenda
- **Fecha:** 2026-12-08 · **Subsistema:** Marketing › Setting (`setting_analisis_service.py`, `meta_mensajes_service.py`, `calificacion_service.py`, `anuncios_service.py`, `pages/admin/marketing/setting/`, columnas de Palabras clave) · **Estado:** implementada · Reunión de estrategia del 07/12/2026 (Mario y Santi). Mockup `docs/mockups/dock-marketing/` (v2: cada embudo con su entrada).
- **Contexto:** Mario pidió costo por lead, por calificado, por agenda y por venta de cada palabra clave y cada embudo, separar los «mensajes» que cuenta Meta de los entrantes reales, saber cuántos descalifican las preguntas y cuántos los setters, y datos de la ventana de 7 días de Instagram. Los costos por palabra ya estaban (Setting › Palabras clave, Dirección); faltaban los mensajes de Meta (no se guardaban), quién descalificó (se sumaba todo en «Descalificados») y la demora. Marketing tiene 17 pestañas por fuente y la propuesta es reordenarlo por embudo; por ahora se construye solo Setting, sin tocar lo demás.
- **Decisión:** pestaña nueva «Analizar» en Setting (la que se abre por defecto sigue siendo Palabras clave): costos del período, embudo con costo por paso desde los mensajes de Meta, «Por qué no califican» (apertura, setter, formulario, closer, en conversación, sin respuesta) y «Del lead a la agenda» (mediana de días desde la entrada más reciente por palabra clave hasta el alta de la agenda, % dentro de 7 días y tramos). Toda cifra abre su lista (`fuentes_registros_service`, métricas nuevas `desc_*`). La sincronización de Meta guarda `messaging_conversation_started_7d` en `meta_gastos_diarios.mensajes`; Entrantes marca `lead_answers.calificada_a_mano` al corregir. Palabras clave suma las columnas Mensajes y Descartó (apertura, setter, formulario, closer), ocultas de entrada, y la vista «Calidad del lead». Endpoint `GET /api/direccion-marketing/setting`.
- **Qué se pierde:** lo que el setter corrigió a mano antes del 08/12/2026 no se puede separar y cuenta como «apertura». Los mensajes de Meta existen solo para los días que se vuelvan a sincronizar. La demora no cuenta a quien agendó sin entrada registrada (sin conversación en el Inbox ni en ManyChat).
- **Consecuencias:** migración `f4b8d2a6c0e1` (dos columnas). Tras el deploy, resincronizar Meta hacia atrás para llenar los mensajes. Las demás pestañas de Marketing no cambian.

## ADR-W443 · Marketing nuevo: las pantallas de hoy en 5 entradas, a prueba junto a las actuales
- **Fecha:** 2026-12-08 · **Subsistema:** `frontend/src/pages/admin/marketing/nuevo/` (ruta `/marketing`), dock de dirección de marketing. Implementa en parte la propuesta del mockup `docs/mockups/dock-marketing`.
- **Contexto:** Marketing tiene 17 pestañas en 4 entradas ordenadas por fuente (Todos, Workshops, Setting, Otras) y Learnation Marketing escondido en Operaciones; cuesta encontrar las cosas. La propuesta ordena por para qué se entra: Resumen, Setting, Workshop, Leads y Learnation Marketing.
- **Decisión:** una sección nueva en `/marketing` con esas 5 entradas, sus pestañas y, donde la propuesta une pantallas, vistas dentro de la pestaña. Cada lugar abre la pantalla de hoy en su pestaña (`entradas.js`), con su título y sus pestañas escondidos; el período se comparte al moverse. Si la pantalla cambia de pestaña sola, la sección la sigue. Learnation Marketing queda como acceso (su iframe vive en Operaciones). No se toca ni se retira nada de lo actual.
- **Qué se pierde:** todavía no simplifica de verdad: las uniones de la propuesta (Palabras clave con el árbol de Meta, Analizar de Workshop con sus secciones, Leads como una sola lista) son vistas lado a lado, no pantallas fundidas.
- **Consecuencias:** se puede probar la navegación nueva sin riesgo. Cuando se apruebe, se funden las pantallas y las rutas viejas redirigen acá.

## ADR-W444 · Setting › Analizar: costo contra resultado por keyword, con referencias de Mario
- **Fecha:** 2026-12-08 · **Estado:** propuesta (mockup `docs/mockups/setting-keywords`) · **Subsistema:** Marketing › Setting › Analizar. Reemplazaría el contenido de ADR-W442.
- **Contexto:** a Marketing le interesa la cantidad y la calidad de los leads, y lo que cuestan contra lo que generan. La primera versión de Analizar (W442) mezclaba operación de setting (demora a la agenda, embudo desde los mensajes de Meta) y no juzgaba cada keyword.
- **Decisión:** arriba, entrantes, cualificados, agendas y ventas con su costo, más New Cash y ROAS. Al centro, una tabla de las keywords del período (gasto o entrantes entre las fechas) con volumen, costo por paso, dos calidades (cualificación en la conversación y % A+B de las agendas), quién descalifica y un veredicto (escalar, mantener, revisar, cortar). Debajo, un cuadrante con las dos calidades. Las ventas van por cohorte de entrada; se puede cambiar a cobradas en el período. El veredicto usa la etapa más avanzada con datos suficientes y una keyword sin madurez no se juzga por ROAS. Mario elige, cifra por cifra, si se compara contra el promedio histórico (90 días) o contra un valor fijo, y fija los mínimos de volumen y los días de madurez.
- **Qué se pierde:** la demora a la agenda y el embudo desde los mensajes de Meta salen de esta vista. Los mensajes quedan como dato de control.
- **Consecuencias:** hace falta guardar las referencias (una tabla de configuración) y el promedio histórico por cifra, y contar las ventas por cohorte de entrada de cada keyword.

## ADR-W445: quien mira las Comparativas se ve en su ranking aunque no cuente para el equipo

- **Fecha:** 08/12/2026 · **Subsistema:** Analizar › Comparativas (`ComercialService.miembros_comparativas`, `comercial_analitica.comparativas`, `api/comercial.py` `/comparativas`) · **Estado:** implementada
- **Contexto:** Mario cierra con su cuenta (operador con rol closer y dirección) y no aparecía en el ranking: lo sacan la lista de excluidos de las Comparativas (Kerwin, 02/11/2026) y la regla de que admin u operador no se ve (`es_visible_a_direccion`). Quiere compararse con el equipo.
- **Decisión:** si quien pide las Comparativas o el selector de persona («Todo el equipo») tiene el rol de la tabla (closer o setter) y quedó afuera, se suma una fila suya, en orden alfabético y marcada «· vos». Vale para cualquiera en esa situación, no solo Mario. Los demás no lo ven, la fila «Equipo» sigue sin los excluidos y «Quién entra» lo trae marcado.
- **Qué se pierde:** nada para el resto del equipo; su ranking no cambia.
- **Consecuencias:** sin migración. Su fila se calcula igual que la de cualquiera (sus agendas y sus ventas por nombre).

## ADR-W446: Comparativas es una sola tabla, con chips para elegir qué se compara

- **Fecha:** 08/12/2026 · **Subsistema:** Analizar › Comparativas (`components/Comparativas.jsx`; nuevos `components/comparativas/TablaComparativa.jsx`, `ChipsMetricas.jsx`, `iconos.js`, `comparativas.css`; `rankingConfig.js` `armarVista`; `comercial_analitica.comparativas` marca `fuera`). Reemplaza el ranking de barras de las comparativas · **Estado:** implementada
- **Contexto:** Mario (08/12) vio dos comparaciones de lo mismo (el ranking de barras arriba y el mapa del equipo abajo) y pidió quedarse con una sola tabla, elegir qué métricas comparar y revisar que las comparaciones estén bien. Al revisar: la suma de las personas da la fila Equipo en cash, agendas, ventas, asistencias, presentaciones y cierres; el «por persona» del ranking dividía el total del equipo por las filas a la vista (con dos personas a la vista daba $1,406 sobre un total que no incluía a una de ellas).
- **Decisión:** una tabla: una fila por persona con su puesto, una columna por métrica prendida y la fila Equipo al pie. Arriba, un chip por métrica (también Pago completo y Residency) que la prende o apaga; es la misma lista de «ocultas» de Configurar y siempre queda una. Cada celda lleva su cifra y una barra contra la mejor de la columna: la mejor en verde, la más baja en rojo (contra la meta, si tiene). El encabezado ordena por esa columna y, tocado otra vez, invierte; la columna que ordena se resalta y muestra el cambio contra el período comparado. La celda abre la lista de esa persona. Quien mira y no suma al equipo (ADR-W445) va con el avatar punteado, «vos», y la fila Equipo dice sin quién al pasar el mouse. Se van el ranking de barras, su «por persona» y su CSS. Configurar (orden, puntaje compuesto, metas, mínimos, quién entra) y el selector de lectura del close rate siguen igual. Los embudos de los setters siguen debajo.
- **Qué se pierde:** la vista de barras grandes de una sola métrica; la barra de cada celda la reemplaza.
- **Consecuencias:** sin backend nuevo salvo el campo `fuera` de cada fila. `Comparativas.test.jsx` quedó escrito para el ranking viejo.

## ADR-W447 · Comparativas: «Qué comparar» con todo el catálogo, menos piezas alrededor

- **Fecha:** 08/12/2026
- **Estado:** aceptada (pedido de Mario sobre ADR-W446)
- **Contexto:** la tabla única de ADR-W446 seguía rodeada de piezas que decían lo mismo: el título «Comparativas», una fila de chips, el desplegable de lectura del close rate y un «Configurar ranking» con pesos, puntaje compuesto, métrica inicial, sentido del orden, mínimos y «Quién entra». Mario pidió menos elementos, muchas más métricas para elegir, ver varios close rate a la vez, nombres de columna más chicos con una descripción que se lea bien (no el title del navegador), columnas que se achiquen y agranden, más movimiento y reusar los filtros de arriba (personas, período).
- **Decisión:**
  - El catálogo de closers pasa de 9+2 a 21 métricas, con `grupo` (Dinero, Llamadas, Conversión, Close rate, Mezcla de ventas), `corto` (encabezado) y `base` (las que se ven sin elegir nada). Suma revenue, cuotas cobradas, se presentaron, presentaciones, cierres, señas, show up de 1ª y de 2ª y tasa de presentación. Las cuatro lecturas del close rate son columnas separadas; «CR real» se pide recién cuando su columna está prendida. Pago completo, Residency (y Generadas en setters) entran al catálogo; `columnas_info` queda vacío.
  - Un solo botón, «Qué comparar», abre el catálogo en tarjetas por sección (prender, «Todas/Ninguna» por sección, meta opcional en la tarjeta, la descripción al pie al pasar). Salen los chips, el título, el desplegable del close rate, los pesos, el puntaje compuesto, los mínimos, la métrica inicial y el sentido del orden: se ordena siempre de mayor a menor por la columna que se toca.
  - Quién entra se elige en la píldora de personas de Analizar, que en esta pestaña tilda a varias (`PillMenu` con `marcados`). La configuración la lleva `DashboardComercial` para que píldora y tabla lean lo mismo; se guarda en `ln:ranking:v2:*` (lo de v1 se ignora).
  - Encabezados cortos y con elipsis; la descripción completa va en una tarjeta propia al pasar o enfocar. El borde derecho de cada encabezado se arrastra (teclado: flechas; doble clic vuelve) y el ancho queda guardado. Las filas se deslizan a su lugar al reordenar y las columnas nuevas entran con un destello.
  - El «vos» de la tabla es siempre quien mira, aunque haya una persona elegida en otra pestaña.
- **Qué se pierde:** el puntaje compuesto con pesos y los mínimos para entrar; ordenar de menor a mayor; las configuraciones guardadas en v1.
- **Consecuencias:** `PanelRanking.jsx`, `ChipsMetricas.jsx` y `rankingConfig.css` se borran; `Comparativas.test.jsx` sigue escrito para el ranking viejo.

## ADR-W448 · Comparativas: mover columnas arrastrando el encabezado

- **Fecha:** 08/12/2026
- **Estado:** aceptada (pedido de Mario sobre ADR-W447)
- **Contexto:** con 21 métricas para elegir, el orden del catálogo no siempre es el que cada uno quiere leer.
- **Decisión:** el encabezado de cada columna se arrastra a la izquierda o a la derecha de otro (un asa aparece al pasar, una línea marca dónde cae y la columna movida destella al llegar); con el teclado, Alt + flecha. El orden se guarda en la misma lista de métricas prendidas (`metricas`), así que una métrica que se prende entra al final. Mover no cambia por cuál columna se ordena.
- **Qué se pierde:** nada; sin mover nada sigue el orden del catálogo.
- **Consecuencias:** en el teléfono el arrastre nativo no anda; el orden se arma desde la compu y se ve igual en el teléfono.

## ADR-W449 · Marketing unificado: una vista con 5 secciones por trabajo y la fuente como filtro
- **Fecha:** 2026-12-09 · **Estado:** propuesta (mockup `docs/mockups/marketing-unificado`) · **Subsistema:** todo Marketing (`/admin/todos`, `/admin/workshops`, `/admin/marketing`, `/admin/otras`, Learnation Marketing). Reemplazaría a ADR-W443.
- **Contexto:** Marketing se ordena por fuente: 18 pestañas y unas 40 vistas, con la misma pregunta repetida (el gasto en 5 lugares, dos «Analizar» y dos «Resumen» que miden distinto, tres períodos). «Marketing (nuevo)» (W443) reordenó las pantallas sin juntarlas y no sirvió.
- **Decisión:** una sola vista con una cabecera común (período, fuente: Todas/Setting/Workshop/Otras, segmento) y 5 secciones en el dock: Resultados (cuánto se gasta y vuelve, Setting contra Workshop, gasto por día), Rendimiento (una tabla que con Setting es por keyword, con Workshop por taller, con el veredicto y el cuadrante de ADR-W444; el árbol de Meta, los anuncios y las landings son agrupaciones), Leads (la lista de personas con las dos calidades, segmento por programa y quién descalifica), Learnation Marketing y Ajustes (referencias, conexión con Meta, UTMs, campaña y archivo de keywords). La operación del taller sale a su propia sección, después. Se construye por etapas: cascarón con los componentes de contenido de hoy, fusión sección por sección, y redirección de las rutas viejas al aprobar cada una.
- **Qué se pierde:** las pestañas por fuente; quien tenga links guardados cae en la sección nueva equivalente.
- **Consecuencias:** las vistas de hoy se reescriben como contenido de una sección (reciben período, fuente y segmento por props). «Marketing (nuevo)» se retira cuando el cascarón esté.

## ADR-W450 · Las llamadas de venta de los closers elegidos las organiza team@, para grabarlas

- **Fecha:** 09/12/2026 · **Subsistema:** Agendas 2.0 (`operacion.crear_evento`, `organizador.organiza_llamadas` / `calendario_de_llamadas`, `servicio.sigue_en_google`, `reagenda.reagendar`, `a_triage.pasar`) · **Estado:** implementada
- **Contexto:** entra un closer nuevo (Andrés) con un Gmail personal: con esa cuenta el Meet no graba, no transcribe ni deja notas de Gemini. La grabación automática de ADR-W155 (`grabar_llamadas.py`) prende los artefactos con la cuenta del closer, y sirve solo si su cuenta lo permite. Las Momentum ya salen con todo porque las organiza team@ (ADR-W127, W128).
- **Decisión:** los closers de `LLAMADAS_TEAM_EMAILS` tienen sus llamadas de venta organizadas por team@, como una Momentum: el evento se crea en un calendario de team@ propio de ese closer («Llamadas · nombre», creado la primera vez y guardado en `integrations`), invita al closer y al lead, y se le prenden notas, transcripción y grabación. La agenda guarda `organizador`, así mover, borrar o pasar la llamada a otro closer va con la cuenta de team@ (`organizador.dueno`). Una llamada organizada por team@ bloquea siempre el horario del closer, aunque no figure en su Google. Si nadie tiene team@ conectado, la llamada va al calendario del closer, como siempre.
- **Qué se pierde:** el closer no puede mover la llamada desde su Google (es invitado): reagenda desde Work. El calendario de calls que ven los setters es el de team@ de ese closer, no uno suyo.
- **Consecuencias:** sin migración. Hay que cargar `LLAMADAS_TEAM_EMAILS` en Railway y compartir el calendario «Llamadas · nombre» de team@ con los setters. La grabación y las notas quedan en el Drive de team@, el que Work ya lee (Notas de Meet).

## ADR-W451 · Marketing unificado en Work: la vista con 5 secciones y Rendimiento por palabra clave con referencias
- **Fecha:** 09/12/2026 · **Estado:** aceptada (implementa ADR-W449 y ADR-W444; retira ADR-W443) · **Subsistema:** Marketing (`/marketing`, `rendimiento_setting_service`, `marketing_referencias`).
- **Contexto:** Mario aprobó el mockup de Marketing unificado (W449) con las dos calidades como una línea de diagnóstico en la tabla, después de descartar el cuadrante y la matriz.
- **Decisión:** `/marketing` pasa a ser la vista unificada, con dock propio (Resultados, Rendimiento, Leads, Learnation Marketing, Ajustes) y la cabecera común (período, fuente, segmento en Resultados). Resultados, Leads, Workshop y la conexión con Meta usan los componentes de hoy sin su cabecera (Otras se separó en `OtrasVista`). Rendimiento con Setting es nuevo: la tabla por palabra clave con gasto, entrantes, cualificados, quién descalifica, agendas y su % A+B, ventas por cohorte de entrada (o cobradas en el período), veredicto y diagnóstico, con su detalle al tocar la fila; «Todas las columnas» deja la tabla de Palabras clave de antes con archivar y agrupar. Las referencias (promedio de 90 días o valor fijo, mínimos y madurez) se guardan en `marketing_referencias` y se editan en Ajustes. «Marketing (nuevo)» se borra.
- **Qué se pierde:** Setting › Analizar (embudo desde los mensajes de Meta y demora a la agenda) no entra en la vista nueva; sigue en `/admin/marketing` mientras conviven. La agrupación por anuncio y por landing de Workshop queda como estaba en su Rendimiento. Las ventas por cohorte no siguen un cobro sin persona.
- **Consecuencias:** migración `b7e3d9a1c5f2` (tabla `marketing_referencias`). Las pantallas viejas siguen hasta aprobar cada sección; después, sus rutas redirigen a la sección equivalente. El área Marketing del Portal sigue abriendo `/admin/workshops` hasta entonces.

## ADR-W452 · Dock 2.0: Herramientas a la izquierda, el avatar solo a la derecha
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Dock (`DockSecciones.jsx`, `dock2.css`); el mismo cambio en la Academia y Leadership.
- **Contexto:** en el Dock 2.0 la isla derecha juntaba «Herramientas» y el avatar, y la izquierda solo lo fijado (vacía si no había nada). Mario pidió que cada isla tenga un solo papel, igual en las tres apps.
- **Decisión:** izquierda, las herramientas: «Herramientas» primero (con el fantasma de Simulando al lado, ADR-W439) y después lo fijado; centro, la navegación; derecha, solo el avatar. En el teléfono, la barra única sigue el mismo orden: herramientas y fijadas al principio, el avatar pegado al final. La barra lateral no cambia: ahí no hay izquierda y derecha.
- **Qué se pierde:** quien buscaba Herramientas al lado de su avatar la encuentra en la otra punta (el atajo Ctrl+J sigue igual).
- **Consecuencias:** sin migración. La isla izquierda ya no queda vacía; la derecha se esconde si la pantalla no tiene sesión.

## ADR-W453 · Marketing unificado es el área Marketing del Portal
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Portal (`utils/areas.js`, `utils/roleLanding.js`); Marketing.
- **Contexto:** con W451 la vista unificada quedó en `/marketing`, pero la tarjeta Marketing del Portal y la entrada de la dirección de marketing seguían abriendo `/admin/workshops`. Mario pidió que sea una sección del Portal.
- **Decisión:** el área Marketing del Portal (admin y dirección de marketing) abre `/marketing`, y la dirección de marketing entra ahí al iniciar sesión. Las pantallas de hoy no se tocan.
- **Qué se pierde:** desde el Portal ya no se cae en Workshop; las pantallas viejas quedan por URL o por el dock de admin, porque `/marketing` tiene su propio dock sin ellas.
- **Consecuencias:** sin migración. Las rutas viejas siguen hasta aprobar cada sección (W451).

## ADR-W454 · Marketing unificado por embudo: Setting, Workshop y Otras con sus vistas adentro
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Marketing (`pages/admin/marketing/unificado/`). Reemplaza el orden por trabajo de W449/W451.
- **Contexto:** la vista unificada tenía las secciones por trabajo (Resultados, Rendimiento, Leads) y el embudo como selector «Fuente» arriba. Santi pidió ordenarla por embudo: Resultados, Rendimiento y Leads de Setting dentro de Setting, lo mismo para Workshop, y evaluar más adelante Orgánico.
- **Decisión:** el dock trae Resumen (Setting contra Workshop y el gasto por embudo), Setting, Workshop, Otras, Learnation Marketing y Ajustes. Dentro de un embudo, un selector elige Resultados, Rendimiento o Leads (Otras no tiene Rendimiento). La URL pasa a `s` (sección) y `v` (vista); los links de antes se traducen. Las vistas son los mismos componentes.
- **Qué se pierde:** cambiar de embudo sin cambiar de vista (por ejemplo, de Rendimiento de Setting a Rendimiento de Workshop) ahora son dos clics: el embudo nuevo abre en Resultados. Leads con todas las fuentes juntas ya no está en el Resumen; sigue en Leads de Workshop u Otras (Segmentos muestra todas las fuentes).
- **Consecuencias:** sin migración ni backend. Orgánico como embudo propio queda por evaluar.

## ADR-W455 · Marketing unificado: Resultados de cada embudo entra en su Rendimiento
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Marketing (`pages/admin/marketing/unificado/`). Sigue a W454.
- **Contexto:** dentro de Setting y Workshop, Resultados eran solo las tarjetas de la fuente; Santi pidió unirlo con Rendimiento.
- **Decisión:** cada embudo tiene dos vistas, Rendimiento y Leads. Rendimiento de Setting muestra arriba sus tarjetas (gasto, entrantes, agendas, ventas, cash) y debajo la tabla por palabra clave; el de Workshop ya las traía; el de Otras es `OtrasVista`. Resultados queda solo como el Resumen. El segmento se elige en Resumen y en Otras; el selector de base, en Resumen y en Rendimiento de Setting y Otras.
- **Qué se pierde:** las tarjetas de Setting ya no se parten por segmento (la tabla por palabra clave nunca lo hizo).
- **Consecuencias:** sin backend. Los links con `v=resultados` de un embudo abren su Rendimiento.

## ADR-W453 · El avatar de la cuenta son las iniciales: se retiran los personajes
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Sesión (`sesion/AvatarIniciales.jsx`, `MenuSesion`, `TarjetaSesion`, Configuración, Simular); igual en la Academia y Leadership.
- **Contexto:** el avatar del dock era un personaje dibujado (page-mascot, pedido del 08/10/2026) que se elegía en Configuración › Tu cuenta. Con el Dock 2.0 (ADR-W452) la isla derecha queda solo para el avatar, y Mario pidió sacar los dibujos.
- **Decisión:** el avatar son las iniciales (primera letra del nombre y del apellido, en mayúscula) en un círculo con el color de marca, en el dock, la tarjeta de sesión, la identidad de Configuración y la lista de Simular. Se borra el selector de personaje y las hojas de los personajes.
- **Qué se pierde:** el personaje elegido y su animación al tocarlo. La columna `users.mascota` y `PUT /auth/me/mascota` quedan sin uso (no se borran: sin migración).
- **Consecuencias:** sin migración. Leadership ya usaba foto o iniciales; solo se ajustaron sus iniciales a dos letras en mayúscula.

## ADR-W456 · Marketing unificado: un solo Filtro en la cabecera y sin la tabla por veredicto
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Marketing (`pages/admin/marketing/unificado/`, `anuncios/TablaAnuncios.jsx`, `anuncios/BarraTabla.jsx`). Sigue a W455; quita lo de pantalla de W444.
- **Contexto:** en Rendimiento de Setting había botones en cuatro filas (período y «Contar por» en la cabecera, Rendimiento/Leads debajo, Veredicto/Todas las columnas, y la fila de la tabla: nivel, buscar, solo con gasto, solo activas, tabla o tarjetas, columnas, agrupar, colores, exportar, pantalla completa). Santi pidió reducirlos, ponerlos todos en la primera fila a la derecha del título con un filtro como el de Inbox, y quitar la tabla por veredicto (también en Workshop, que no la tenía).
- **Decisión:** la cabecera trae el selector de vista, un botón **Filtro** (secciones a la izquierda con lo elegido debajo, la abierta a la derecha, Limpiar al pie, el período en el botón y cuántos filtros se apartan de lo de siempre) y Recargar. Período, «Contar por» y segmento son secciones del Filtro. En Rendimiento de Setting, la tabla de Campañas, conjuntos y anuncios le suma Tabla y Columnas y deja en la cabecera Exportar y Pantalla completa (iconos); a pantalla completa vuelve su fila. Rendimiento de Setting queda con sus tarjetas y esa tabla; las referencias salen de Ajustes.
- **Qué se pierde:** el veredicto, el diagnóstico, el detalle por palabra clave y las referencias de Ajustes (W444). El backend (`rendimiento_setting_service`, sus rutas y `marketing_referencias`) queda sin pantalla, por si vuelve. Cambiar de período lleva un clic más (abrir el Filtro).
- **Consecuencias:** sin migración. Las pantallas viejas (`/admin/marketing`) siguen con su fila de botones: `TablaAnuncios` sin `cabecera` se ve como antes.

## ADR-W457 · Guías narradas en lugar del Playbook
- **Fecha:** 09/12/2026 · **Estado:** propuesta (mockup `docs/mockups/guias/`) · **Subsistema:** Playbook → Guías.
- **Contexto:** el Playbook son 10 videos de Loom con quiz; el último es del 01/10 y la mayoría ya no coincide con las pantallas (dock 2.0, Llamadas, Seguir, Embudos). Regrabar cada vez que cambia una pantalla no se sostiene. Entra un closer nuevo (Andrés) y los setters necesitan entender los seguimientos.
- **Decisión:** las guías reemplazan al Playbook en el mismo lugar (Herramientas, con su número de pendientes). Una guía es una lista de pasos por rol: sección, título, el texto que lee la voz y el elemento de la pantalla que se resalta. Se reproduce como un video sobre la pantalla real: abre la sección del paso, resalta el botón de verdad y la voz del navegador (`speechSynthesis`) lee el texto, con pausa, velocidad, saltar de paso, ir a una sección o leer sin voz. Primeras guías: «Tu espacio de closer en Work» y «Seguimientos: usarlos y ajustarlos» (setters).
- **Qué se pierde:** los videos y sus quizzes; la voz depende del navegador (mejor en Chrome). Pasar a un TTS en la nube queda abierto sin cambiar las guías.
- **Consecuencias:** al implementar, los botones que una guía señala llevan un `data-guia`; un paso cuyo botón no está a la vista se muestra centrado. Las tablas `playbook_*` se retiran.

## ADR-W458 · Rendimiento: la tabla de campañas se despliega como un árbol
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Marketing (`anuncios/TablaAnuncios.jsx`, `anuncios/arbolDeFilas.js`, `FilasAnuncios.jsx`, `TarjetasArbol.jsx`, `MenuFila.jsx`, `useFiltrosTabla.js`). Mockup: `docs/mockups/tabla-arbol/`.
- **Contexto:** la tabla de Campañas, conjuntos y anuncios tenía tres niveles: para ver los conjuntos de una campaña había que cambiar de nivel, y lo elegido en un nivel filtraba el siguiente; para volver, otra vez el nivel. Santi pidió que tocar una campaña despliegue sus conjuntos y tocar un conjunto sus palabras clave, y mejorar la usabilidad de la lista en sus dos vistas.
- **Decisión:** por defecto la tabla es un árbol (campaña › conjunto › palabra clave) que se abre en el lugar; la flecha del encabezado abre o cierra todo, las ramas abiertas se recuerdan por usuario y buscar abre las que quedan. El orden vale dentro de cada nivel. El casillero elige palabras clave para el gráfico y el CSV: el de una campaña o un conjunto elige las suyas y se ve «en parte» si hay algunas. El pie suma lo elegido arriba del total. Mover de conjunto y Archivar pasan a un «⋯» por fila (sale el lápiz «campaña › conjunto» de debajo del nombre). Teclado: ↑ ↓, → abre, ← cierra o sube, Enter abre, espacio elige. En tarjetas, la campaña abierta ocupa el ancho con sus conjuntos en tarjetas y el conjunto abierto lista sus palabras clave. El Filtro cambia «Nivel» por «Agrupar»: Por campaña o Sin agrupar (todas las palabras clave juntas). Cada fila se pinta contra el promedio de su nivel. Una palabra clave que corre en varios conjuntos aparece en cada uno, con sus cifras completas y «en N conjuntos».
- **Qué se pierde:** el filtro en cascada (elegir campañas acotaba conjuntos y anuncios) y elegir campañas o conjuntos como filas propias: lo elegido son siempre palabras clave. El CSV es siempre por palabra clave (antes podía ser por campaña o por conjunto). Lo elegido por nivel que estaba guardado se pierde, salvo las palabras clave.
- **Consecuencias:** sin migración. Vale también para la pantalla vieja (`/admin/marketing`), que usa la misma tabla. Salen tres tests que dependían de los niveles.

## ADR-W459 · Guías narradas en Work: reemplazan al Playbook (implementa ADR-W457)
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Guías (`app/api/guias.py`, `app/models/guia.py`, `frontend/src/guias/`).
- **Contexto:** Santi aprobó el mockup de ADR-W457 (con una sola ventana a la vez) para hacerle la guía a Andrés y la de seguimientos a los setters.
- **Decisión:** tablas `guias` (pasos en JSON, roles, versión) y `guias_progreso` (hasta qué paso llegó cada uno, por versión). Herramientas › Guías (en el lugar del Playbook, con su número) abre la biblioteca; Reproducir corre la guía encima de la pantalla real: cada paso va a su `ruta`, si no encuentra el elemento toca `abrir` (por ejemplo «Dashboard» en el dock), resalta el `objetivo` (un `data-guia` o el texto que se ve: rótulo, `aria-label` o `title`) y la voz del navegador lee el paso. Sin elemento a la vista, el paso se muestra centrado. El reproductor va en la capa superior y tapa los clics: mientras corre no hay otra ventana; Ctrl+J o abrir la biblioteca lo corta. Editan la dirección comercial, admin y operador desde la biblioteca («Editar guías»), con «Probar desde este paso»; cambiar los pasos sube la versión y la guía vuelve a ser nueva para todos.
- **Qué se pierde:** el editor de curso (Operaciones › Curso y `/ops/course-editor`), la pestaña Soporte › Playbook y «Guardar como skill» en los reportes de bugs. El backend del Playbook (`/api/playbook`, tablas `playbook_*`) queda sin pantalla. Un paso dentro de la ficha se ve centrado si la ficha no está abierta: la guía no abre fichas.
- **Consecuencias:** migración `c3a9e5f1d7b2`. Las dos guías se cargan con un script en el servidor. Un rótulo de botón que cambia deja su paso centrado hasta que se edite la guía.

## ADR-W460 · Workshop de Dari: el taller, el vivo, los mensajes del día y Analizar en una ventana
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Workshop (`app/api/workshop_dari.py`, `app/services/workshop_dari_service.py`, `workshop_mensajes_service.py`, `app/models/workshop_mensaje.py`, `frontend/src/ventanas/herramientas/workshopDari/`). Mockup: `docs/mockups/workshop-dari/`.
- **Contexto:** en la Estrategia del 07/12/2026 Mario pasó la operación del taller a Dari, con la salida de Kerwin. Pidió que lo que se pueda cargar solo se cargue solo y lo que va a mano se cargue a mano; que el taller siguiente se cree solo; dos grupos de WhatsApp por taller (nuevos y antiguos) porque Meta cuenta clics en «unirme» y no quién entra; los conteos del vivo (grupo, show up, inicio y fin del pitch); el calendario de mensajes del día (al grupo y el broadcast a talleres anteriores, de los más nuevos a los más viejos); y el costo por lead real, por agenda, por venta y el ROAS de New Cash y con cuotas. El panel de Workshop tenía simulador, resumen y anuncios que Dari no usa (ADR-W449 ya dejaba «la operación del taller en su propia sección»).
- **Decisión:** una herramienta en ventana, «Workshop» (admin, operador, dirección de marketing y triage), con cuatro pestañas. **Taller:** fecha y hora en Argentina con la hora de cada país, Meet, el grupo de leads nuevos (`whatsapp_url`, el que reciben las landings) y el de antiguos (`whatsapp_url_antiguos`, columna nueva); el control de adónde mandan hoy las landings (si el taller no tiene grupo nuevo, avisa que mandan al grupo del taller anterior; si un conjunto tiene grupo propio, lo dice) y las agendas en tiempo real (aplicaron, agendaron, quedaron en el camino). Al abrirla, si no hay taller después del de ahora se crea el de la semana siguiente, misma hora de Argentina, mismo Meet y tipo, sin grupos. **En vivo:** los cuatro conteos con su hora (`vivo_horas`, JSON nuevo) y los leads de Meta, automáticos. **Mensajes:** los días de la semana del taller; para cada día, los mensajes al grupo (tabla nueva `workshop_mensajes_grupo`: día relativo, hora, grupo, título y texto con `{fecha}`, `{hora}`, `{meet}`, `{grupo}`; se copian, se abre el grupo y se marcan enviados; cada taller arranca con la copia del estándar) y los pasos del broadcast que salen ese día, con el tope de hoy y el acceso a «Broadcast del taller». **Analizar:** de cualquier taller de las últimas semanas, costo por lead real (gasto ÷ miembros del grupo nuevo) contra el de Meta (gasto ÷ clics), costo por agenda y por venta, ROAS New Cash (`cash_ventas`) y total (`cash_collected`, con señas y cuotas) y el embudo con los conteos del vivo. La variable `{grupo}` del broadcast pasa a ser el grupo de antiguos cuando lo hay.
- **Qué se pierde:** nada del panel de Workshop: sigue igual para la dirección. Los mensajes al grupo no salen solos (WhatsApp no deja escribir a grupos desde la API): Dari los pega. «Apuntar las landings al grupo nuevo» no es un botón: las landings leen el grupo de Work, así que alcanza con cargar el link. El Meet no se lee del calendario: se copia del taller anterior al crear el siguiente. Quedan para después la extensión del navegador que lee los participantes del Meet y los miembros del grupo, y la cola del broadcast por grupo anterior (hoy la audiencia se arma en «Broadcast del taller»).
- **Consecuencias:** migración `e2c6a9f4b1d8` (dos columnas en `workshop_events` y la tabla `workshop_mensajes_grupo`). El primer taller sin estándar arranca con seis mensajes sin texto: se escriben y se guardan como estándar. Pendiente de Mario: el número para el broadcast si el que usaba Kerwin no se recupera.

## ADR-W461 · Seguimientos: la fecha y el link del workshop salen solos del próximo taller
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Inbox › seguimientos automáticos (`app/automatizaciones/cadencias.py`, `workshop_agenda_service.variables_del_proximo`).
- **Contexto:** `{workshop_fecha}` y `{workshop_link}` se cargaban a mano en las variables del embudo. El link quedó apuntando a `institute.thelearnation.com`, que responde 403: salieron 158 seguimientos con un botón «Sumarme» que no abría, y un lead lo reclamó. Además, a un contacto sin nombre le llegó «, no estoy muy seguro…».
- **Decisión:** al mandar cada seguimiento, las dos variables se toman del próximo taller que no empezó de Próximos talleres: «sábado 12/12» (día en hora de Bolivia/Venezuela, como el resto del servicio) y su grupo de WhatsApp de leads nuevos (si el taller no tiene, el del anterior, igual que las landings). Pisan a las del embudo; sin taller por delante quedan las del embudo. Si una variable queda vacía, el texto se acomoda: se quitan la puntuación inicial y el espacio antes de un signo, y se pone mayúscula al principio.
- **Qué se pierde:** la medición por UTM de quién tocó «Sumarme» (el link es el grupo, no una landing) y poder fijar a mano otra fecha o link con esos dos nombres.
- **Consecuencias:** sin migración. Cambiar el grupo o la fecha del taller en Workshop cambia los próximos seguimientos sin tocar el embudo.

## ADR-W462 · Herramientas por sección: Ajustes de Marketing pasa a ser tres herramientas
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Herramientas (`ventanas/herramientas.js`, `catalogoHerramientas.js`, `BotonHerramientas.jsx`, `DockSecciones.jsx`) y Marketing (`ventanas/herramientas/marketing/`, `unificado/`).
- **Contexto:** Herramientas mostraba lo mismo en todas las pantallas, y lo que solo sirve en una sección terminaba siendo una sección del dock (Marketing › Ajustes: la conexión con Meta, el etiquetado de anuncios y el generador de UTMs) o un botón suelto. Santi aprobó el mockup `docs/mockups/herramientas-por-seccion/`.
- **Decisión:** una herramienta puede ser de una sección (`seccion` en herramientas.js). El dock le dice a Herramientas en qué sección se está (`area`): las de esa sección van primero, en «De <sección>», a todo el ancho; las de otras no se listan pero el buscador las encuentra y dice de qué sección son. Se abren en cualquier pantalla y, fijadas, quedan en todas. Ajustes sale del dock de Marketing y pasa a ser Conexión con Meta, Etiquetar anuncios y Generar UTMs (admin, operador y dirección de marketing), que también se abren desde donde hacen falta (el estado de Meta, el gasto sin palabra clave, el «⋯» de una palabra clave).
- **Qué se pierde:** la sección Ajustes y su link (`s=ajustes` cae en el Resumen); ver la conexión y la tabla de anuncios en la misma pantalla (ahora son dos ventanas). Las ventanas abiertas desde Herramientas usan este mes, no el período de la pantalla.
- **Consecuencias:** sin migración. La pantalla vieja (`/admin/marketing`, pestaña Meta Ads) sigue igual. Para sumar herramientas de otra sección: `seccion` en la herramienta, su nombre en `AREAS` y `area` en el `DockSecciones` de esa pantalla.

## ADR-W463 · Operaciones › Integraciones pasa a ser una herramienta (sigue ADR-W462)
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Herramientas y Operaciones (`ventanas/herramientas.js`, `pages/operations/OperadorEspacioPage.jsx`, `PanelIntegraciones.jsx`).
- **Contexto:** con ADR-W462 una herramienta puede ser de una sección. Se revisaron los candidatos: los Ajustes de un embudo del Inbox editan el embudo que está abierto en el editor (es una acción sobre lo que se mira, no una herramienta), y el Broadcast del taller y Workshop los usa Dari desde su espacio de triage, donde no está la sección Workshop: atarlos a Workshop los escondería de su lista. Integraciones de Operaciones (los Drives de las notas de Meet y sus categorías) sí es un ajuste que se toca de vez en cuando.
- **Decisión:** Integraciones sale del dock de Operaciones y es una herramienta de Operaciones (operador y admin): primero en Herramientas › «De Operaciones», en otras secciones por el buscador. El link viejo (`?step=integraciones`) abre la herramienta.
- **Qué se pierde:** la sección Integraciones del dock.
- **Consecuencias:** sin migración. Los Ajustes de embudos y los broadcasts del taller quedan donde estaban.

## ADR-W462 · Seguimientos: el botón «Sumarme» vuelve a la landing (corrige ADR-W461)
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Inbox › seguimientos automáticos (`cadencias.py`, `workshop_agenda_service.variables_del_proximo`).
- **Contexto:** ADR-W461 mandó el botón directo al grupo de WhatsApp. El problema no era la landing sino el link: apuntaba a la portada de institute (403) y no a una página de clase. Santi prefiere que pase por una landing que funcione.
- **Decisión:** `{workshop_link}` vuelve a ser el link del embudo, ahora `institute.thelearnation.com/clase-hero/` con las mismas UTM (la landing más visitada de la semana; lee el grupo del taller de Work). El grupo del próximo taller queda disponible como `{workshop_grupo}`; `{workshop_fecha}` sigue saliendo sola.
- **Qué se pierde:** si la landing se cae, el botón vuelve a no abrir: no hay chequeo automático del link.
- **Consecuencias:** sin migración. Las UTM vuelven a medir quién tocó «Sumarme».

## ADR-W464 · Cualificación de Setting: el mismo número en Marketing y en el reporte del setter
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Marketing › Setting (`entradas_setting_service.py`, `calificacion_service.por_inbox`, `anuncios_service`, `api/entrantes_monitor.py`) y reporte del setter (`automatizaciones/bandeja.asignaciones`, `fases.canal`).
- **Contexto:** reunión de marketing con Mario (09/12): el reporte de los setters del 08/12 daba 29% de cualificación, Marketing otro número y Meta otros entrantes (167). El cuadre del 06 al 08/12 en producción mostró que los cualificados coincidían (~50 por día) y que tres criterios movían el denominador: (1) la campaña «Orgánico · Historia GANAS» (una historia, sin gasto) metió 86 entrantes como si fueran de anuncios en los dos lados, y su flujo no pregunta la cualificación, así que quedaban pendientes; (2) lo que el setter marca «No lead» en el Inbox no descalificaba en Marketing (31 entradas en los tres días); (3) Marketing cortaba el día en UTC y el reporte en hora de Argentina.
- **Decisión:** el conteo de entradas sale de `anuncios_service` a `entradas_setting_service` (re-exportado). Las entradas que abre una campaña del Inbox de tipo `organico` no son leads de Setting (se reconocen por su ejecución, no por la palabra: RETENER está en una paga y en una orgánica); en el reporte del setter van a Inbound. El «No lead» del Inbox descalifica con motivo «setter», hasta la última marca. El día de las entradas de Setting y de Entrantes es el de Argentina (`cuando` sigue en UTC).
- **Qué se pierde:** las historias no se ven en Marketing (Orgánico como embudo propio sigue por evaluar). Una conversación sin palabra clave cae en la campaña por defecto, que es orgánica: en el reporte del setter pasa de Anuncios a Inbound. Los reportes ya guardados no se recalculan. Si una persona entra primero por la historia y después por el anuncio con la misma palabra, cuenta como historia. Agendas, ventas y gasto siguen cortando el día como antes.
- **Consecuencias:** sin migración. Con el cuadre corregido, 06–08/12: 431 entrantes de anuncios, 145 cualificados (33,6%), igual que el reporte de los setters sin la historia.

## ADR-W465 · El reporte del setter cuenta los cualificados con la regla de Marketing (sigue ADR-W464)
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** reporte del setter (`automatizaciones/reporte_inbox.py`, `entradas_setting_service.calificacion_de_contactos`) y Dashboard de setters (`DashboardSetters.jsx`).
- **Contexto:** con ADR-W464 quedaban 3 puntos entre Marketing y el reporte: para el reporte, cualificado era quien respondió y no estaba marcado «No lead»; para Marketing, quien el flujo calificó. Santi eligió la de Marketing para los dos.
- **Decisión:** el reporte toma, de cada conversación que entró ese día, la calificación de Marketing (la de su última palabra clave: el flujo y después el closer, el formulario o el «No lead» del Inbox). «Entrantes cualificados» (`leads`) son las que tienen calificación, sí o no; no leads, las que quedaron en no; lo que sobra son las que todavía no tienen calificación («Sin calificar» en el dashboard, antes «Sin respuesta»). Se recalcularon los reportes del 01 al 08/12 (las correcciones a mano se conservan; Discord no se vuelve a mandar).
- **Qué se pierde:** quien respondió pero el flujo no lo calificó (está a mitad del flujo, o contestó algo que el bot no entendió) ya no es cualificado del setter: bajan los cualificados (08/12: de 31 a 21 en el de Elias). Una conversación de Inbound sin flujo que califique queda sin calificar salvo que se la corrija en Entrantes.
- **Consecuencias:** sin migración. 06–08/12 en anuncios: reporte 33,1 / 35,2 / 29,5% contra Marketing 33,8 / 35,6 / 31,4%; lo que queda es la base (el reporte cuenta el primer mensaje del día, Marketing la entrada por palabra clave).

## ADR-W466 · El mensaje del closer para quien confirma es una nota de «Notas de confirmación»
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Ficha del lead › Confirmación (`TabConfirmacion.jsx`, `segunda_llamada_opciones.py`, `lead_log_service.tema_de`, `ficha_lead_secciones.notas`).
- **Contexto:** el mensaje que el closer deja al agendar la 2ª llamada (ADR-W339) salía en un aviso azul aparte («Mensaje de …») arriba de la pestaña, y su copia del log caía en «Notas para la llamada». Mario: es una nota de confirmación y va en ese hilo, con su contador.
- **Decisión:** el mensaje se guarda con `tema: 'confirmacion'` y se lee en «Notas de confirmación» como una nota más (autor, rol y fecha), sin el encabezado «Mensaje para confirmación (de …)», que queda solo en el log. Los mensajes ya guardados sin tema se reconocen por ese encabezado: sin backfill. Se quita el aviso azul.
- **Qué se pierde:** el aviso destacado arriba de la pestaña. La tarjeta de Confirmar y el Recorrido siguen mostrando el mensaje.
- **Consecuencias:** sin migración ni cambio de datos.

## ADR-W467 · Reporte de venta: campo de plata, reparto en vivo y plan de cuotas en dos pantallas
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Ficha del lead › Resultado › Venta (`TabResultado.jsx`, `PasoPlan.jsx`, `CampoMonto.jsx`, `RepartoVenta.jsx`, `CronogramaCuotas.jsx`, `CronogramaVenta.jsx`, `venta.css`, `arbolResultado.preguntas.js`) y los otros montos de la ficha (`PlanCuotasForm.jsx`, `CamposPago.jsx`, `CamposCobro.jsx`).
- **Contexto:** Mario (09/12): «es muy difícil poner los precios, no es intuitivo»; en el plan de cuotas no se veía qué cambiaba al sumar una cuota ni dónde tocar la fecha y el monto, «A medida: quincenal u otras fechas» se leía como quincenal, y el calendario del navegador «se ve feo». Los montos eran `<input type="number">` pelados, el saldo una línea de texto, y el plan ponía cantidad, modo, día y cronograma en una sola pantalla.
- **Decisión:** (1) `CampoMonto`: «$» adelante, cifra con miles al salir, se selecciona todo al entrar, acepta coma o punto; lo usan todos los campos `monto` del árbol y los de Plan de cuotas, Pagos y Total a pagar. En el paso de la plata van grandes y lado a lado (`vista: 'plata'`). (2) `RepartoVenta` reemplaza «Saldo a financiar»: una barra Ya pagó / Hoy / Queda que se mueve mientras se tipea; lo que queda va rayado. (3) El plan (`vista: 'plan'`, venta y Momentum) son dos pantallas dentro del mismo paso: «¿En cuántas cuotas?» (cada opción dice cuánto sale cada una y tocarla avanza) y «¿Cuándo paga?» («Mismo día cada mes» con los 31 días a la vista, o «Personalizado» con el calendario de la app y atajos «Cada 15 días / Cada mes»). El cronograma queda al lado y cambia en vivo. (4) Las cuotas se editan en campos; la última es un dato con candado («Se ajusta sola»). El estado de una cuota usa el `Select` estándar. El árbol, las respuestas y el payload no cambian.
- **Qué se pierde:** ver cantidad, fechas y cronograma de un vistazo en una sola pantalla (ahora es un toque más, o la pastilla «N cuotas» para volver). Las flechitas del campo numérico. Las fechas del Historial (pago, seguimiento) siguen con el calendario del navegador: `SelectorFecha` no tiene máximo y un pago no puede ser futuro.
- **Consecuencias:** sin migración ni cambio de datos. `Pendientes` y `BotonesAtras` salen de `TabResultado.jsx` a `tabs/botonera.jsx`.

## ADR-W468 · Dashboard: un botón para tapar los datos
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Dashboard comercial › Analizar (`DashboardComercial.jsx`, `components/taparDatos.js`, `components/taparDatos.css`).
- **Contexto:** Mario (09/12): quiere mostrar el dashboard sin mostrar los números («un botoncito para tapar los datos»). No había forma: había que no compartir la pantalla.
- **Decisión:** un botón de ojo al final de la barra de Analizar (Dashboard, Comparativas, Variabilidad), para todos los roles. Encendido, desenfoca toda cifra de la vista y queda marcado. Las cifras no se buscan por clase (salen de decenas de piezas): `useTaparDatos` marca con `data-tapado` todo elemento con un texto propio que tenga un dígito, y un `MutationObserver` marca lo que llega después (datos que cargan, cifras que cuentan). Se recuerda por persona (`cm_tapar_datos`), así una recarga no los destapa. Sin transición, para que una cifra nueva no se lea ni un cuadro.
- **Qué se pierde:** los rótulos con dígitos también se tapan (salvo «1ª», «2ª»). Las barras, donas y embudos siguen mostrando la proporción, no el valor. No tapa nombres, ni los `title` al pasar el mouse, ni la ficha de un lead, ni Revisar.
- **Consecuencias:** sin backend ni migración.

## ADR-W469 · Comparativas: el pie suma y promedia las filas que se ven
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Analizar › Comparativas (`TablaComparativa.jsx`, `comercial_analitica.METRICAS` y `_fila_comparativa`, `comercial_ventas.totales_ventas`, `setter_analitica`). Cambia ADR-W445 en lo del pie.
- **Contexto:** Mario (09/12): «no está sumando bien». El pie «Equipo · sin Mario» venía del backend calculado sobre el equipo sin los excluidos: con su fila a la vista (ADR-W445) el cash daba $2,859 contra $4,198 de las filas, y el ticket y los close rate eran los de una sola persona. Tampoco seguía a «Quién entra».
- **Decisión:** el pie se calcula en la tabla con las filas visibles. Lo que se suma (cash, agendas, cierres) es la suma y dice «total». El ticket y las tasas dicen «promedio» y promedian a las personas pesando a cada una por el denominador de su tasa (`sobre` en el catálogo: asistieron para el close rate, ventas del ticket, llamadas con resultado para el show up, entrantes para la cualificación): es la tasa real del grupo, no la media de los porcentajes. Una métrica sin `sobre` (close rate real) usa el promedio simple de quienes tienen valor. Cada fila trae sus denominadores. El pie dice «Equipo», sin «sin Mario».
- **Qué se pierde:** las agendas y cobros de alguien que no tiene fila (un closer inactivo) ya no entran en el pie. Una persona que cuenta dos veces entre dos closers (la misma persona con llamada con cada uno) pesa en los dos.
- **Consecuencias:** sin migración. `equipo` sigue viajando en la respuesta para los embudos de setters y el close rate real.

## ADR-W470 · Analizar: un solo filtro, «Mis datos / Todo el equipo» para el closer que dirige, y la dirección con el tablero del closer
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Dashboard comercial › Analizar (`DashboardComercial.jsx`, `filtroAnalizar/PildoraFiltro.jsx`, `filtroAnalizar/FiltroAnalizar.jsx`, `api/comercial.py` `alcance_de` y `/contexto`). Sigue ADR-W190, ADR-W430, ADR-W432 y ADR-W445.
- **Contexto:** Mario (09/12), que cierra y dirige: (1) en el Dashboard de su espacio de closer solo se veía a sí mismo; quiere elegir entre él y todos. (2) Segmento (A · B · C · D) y País eran dos píldoras sueltas; quiere un solo filtro al que sumarle más condiciones. (3) `/admin/comercial?s=analizar` tiene que ser el tablero del closer con todo el equipo y filtro por persona; «Programas y segmentos» sobra ahí.
- **Decisión:** (1) `alcance_de`: quien está como closer y además tiene un rol que ya ve al equipo (admin, dirección comercial u operación) puede pedir `miembro_id=all` o el de un compañero; sin pedirlo, se ve a sí mismo. El contexto lo dice con `puede_ver_equipo` y la barra le muestra «Mis datos · Todo el equipo · cada closer» (también en Mi cartera mientras mira a otro, para volver). (2) El Filtro completo (ADR-W190) es ahora la píldora «Filtros» de la barra, en la dirección y en el espacio del closer: reemplaza a las de segmento y país, que son dos de sus facetas. Debajo queda solo la fila de condiciones puestas. (3) La dirección ve el mismo tablero: Segmentos simple junto a Por país, sin la tira Agendas / Cancelaciones / Reprogramaciones / No show (está en «Destino de las agendas») y sin la pestaña «Programas y segmentos», que sigue en Marketing › Todos. Filtros guardados, «Copiar motivos para IA» y «Ver en Revisar» quedan en la fila fina, solo para la dirección.
- **Qué se pierde:** en la dirección, la tira de cuatro tiles del filtro, el panel Segmentos completo (sus cortes) y la pestaña «Programas y segmentos» dentro de Analizar. En el espacio del closer, los puntos A · B · C · D de un toque (ahora son dos toques dentro de «Filtros») y `seg`/`pa` de la URL en Analizar. El filtro del closer se comparte con Mi cartera › Agendas, como en la dirección.
- **Consecuencias:** sin migración. El closer común no cambia de alcance: sigue viéndose solo a sí mismo.

## ADR-W471 · Marketing › Workshop: la vista «New Workshop» para programar el taller que leen las landings
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** Marketing unificado › Workshop (`unificado/secciones.js`, `MarketingPage.jsx`, `workshop/nuevo/`). Sigue ADR-W454.
- **Contexto:** Mario (09/12): la configuración del taller (fecha, hora y links, la que usa `institute.thelearnation.com/crear-evento/` para que cada lead agende el evento en su hora) «ya no está». Seguía en Workshops › Planificar (`/admin/workshops`), pero el dock de admin y operador solo lleva a Marketing unificado, donde Workshop tenía Rendimiento y Leads.
- **Decisión:** Workshop suma una tercera vista, «New Workshop» (`?s=workshop&v=nuevo`), para todos los que entran a `/marketing`. Arriba, el formulario (día, hora en la zona de quien carga, Google Meet y grupo de WhatsApp, precargado una semana después del último con sus links) y, al lado, la hora que va a ver cada país (México, Colombia, Perú, Ecuador, Venezuela, Bolivia, Chile, Argentina, España y EE. UU.), que se mueve mientras se carga, con copiar y abrir la landing. Abajo, los próximos talleres de Planificar (`WorkshopProximosView`, el mismo componente), con un modal corto para editar día, hora y links y otro para eliminar. Usa la API de siempre (`workshop/events`); la vista va sin Filtro porque no mira un período.
- **Qué se pierde:** desde acá no se cargan las cifras en vivo ni el replay del taller (el asistente de tres pasos sigue en Workshops). Hay dos lugares para programar un taller hasta que se retire la pantalla vieja. La lista de países es fija.
- **Consecuencias:** sin backend ni migración. `CamposTaller` y `HorasPorPais` quedan en `workshop/nuevo/` para reusar.

## ADR-W472 · «New Workshop» también para triage (Dari), como pestaña de su herramienta Workshop
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** herramienta Workshop (`ventanas/herramientas/workshopDari/WorkshopVentana.jsx`), `workshop/nuevo/NuevoWorkshop.jsx`, `api/workshop.py`, `api/workshop_grupos.py`. Sigue ADR-W471 y ADR-W460.
- **Contexto:** Mario (09/12): quiere que Dari tenga acceso a «New Workshop». Dari es triage: no entra a `/marketing` (admin, operador y dirección de marketing) y la API de talleres era de esos tres roles.
- **Decisión:** la misma vista es una quinta pestaña, «New Workshop», de la herramienta Workshop, que triage ya tiene en Herramientas. No se le abre `/marketing`. Las rutas que usa la vista (`GET/POST /workshop/events`, `/events/programar`, `PUT/DELETE /events/<id>` y los grupos del taller) pasan de `workshop_required` a `broadcast_taller_required` (los mismos tres roles más triage). A triage se le acota en el servidor: al crear o editar solo pasan día, hora, Meet y grupos (`CAMPOS_DE_AGENDA`; las cifras y el replay no), y solo puede borrar un taller que todavía no empezó.
- **Qué se pierde:** triage ahora puede leer `GET /workshop/events` completo (las cifras de todos los talleres); ya veía costo por venta y ROAS en Analizar. El permiso es por rol: lo tiene cualquier usuario de triage, no solo Dari.
- **Consecuencias:** sin migración. Lo que se cambia en la pestaña vuelve a cargar el resto de la ventana.

## ADR-W473 · Rol «Workshop»: solo Marketing › Workshop › New Workshop
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** roles (`models/user.py`, `decorators.py`, `api/admin.py`, `api/workshop.py`), Marketing unificado (`unificado/secciones.js`, `MarketingPage.jsx`), tablas de rol del frontend (`roleLanding.js`, `cuentasVinculadas.js`, `SimularEnPortal.jsx`, `TeamManagementPage.jsx`, `App.jsx`, `ventanas/herramientas.js`). Sigue ADR-W472 y el antecedente ADR-W193 (`hiring_closers`).
- **Contexto:** Mario (09/12), simulando a Dari con «Dirección de marketing»: veía Resumen, Setting, Workshop, Otras y Learnation Marketing. «Solamente quiero el de Workshop, y específicamente el de New Workshop. No quiero nada más. Ese es el centro que yo quiero que tenga.»
- **Decisión:** rol acotado `workshop` (rótulo «Workshop»), como `hiring_closers`. Entra a `/marketing` y la página le arma una sola sección (Workshop) con una sola vista (New Workshop): sin selector de vistas, sin Filtro y sin pedir el tablero de anuncios (`seccionesDe`, `ubicacionDe(params, secciones)`); lo que la URL pida fuera de eso cae ahí. En el servidor entra a `broadcast_taller_required` (talleres, grupos y broadcast del taller) con los mismos límites que triage en `api/workshop.py`: de lo que manda solo pasan día, hora y links, y solo borra un taller que no empezó. No entra a `workshop_required` ni a nada más de Marketing. Se asigna desde Equipo como rol adicional y aparece en el Portal y en la simulación con su tarjeta.
- **Qué se pierde:** un rol más en las tablas. Quien lo tenga ve el dock de Marketing con una sola sección (más Herramientas y Chats, que son de toda cuenta). Lee `GET /workshop/events` completo, como triage.
- **Consecuencias:** sin migración (`role` y `roles_extra` son texto). A Dari se le cambia «Dirección de marketing» por «Workshop» en producción; triage conserva la pestaña New Workshop de su herramienta (W472).

## ADR-W474 · New Workshop: formulario y próximos lado a lado, día y hora propios, pegar link y riel de husos
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** `workshop/nuevo/` (`NuevoWorkshop.jsx`, `CamposTaller.jsx`, `CampoLink.jsx`, `HorasPorPais.jsx`, `ModalesTaller.jsx`, `nuevo.css`), `workshop/components/WorkshopProximosView.jsx`, `workshop/planificar/ModalPlan.jsx` y `planificar.css`, `ficha/piezas/SelectorFecha.jsx`. Sigue ADR-W471.
- **Contexto:** Mario (09/12): el modal «Editar workshop» era angosto y «Cancelar/Guardar» quedaban fuera de la pantalla; el día y la hora del navegador «se ven feas»; pegar el link de Meet tenía que ser un botón; el dock tapaba «Próximos talleres»; y la página entera «no es elegante, podría tener más motion». Pasó por el ciclo de diseño.
- **Decisión:** (1) La página pasa de tres bloques apilados a dos columnas: el formulario con la hora de cada país adentro, y «Próximos talleres» al lado, a su misma altura (si hay muchos, la lista scrollea dentro del panel). Entra en la primera pantalla y el dock no tapa nada. (2) Día y hora usan `SelectorFecha` y `SelectorHora` de la ficha (calendario con atajos, reloj de 24 h); Meet y grupo son un campo con ícono y botón «Pegar» que lee lo copiado y pasa a tilde verde (`CampoLink`). Los mismos campos van en «Editar workshop» y «Programar talleres» (las semanas, con `Stepper`). (3) La hora por país deja las diez tarjetas: un riel con cada hora distinta, de oeste a este, y debajo las banderas de los países que la ven (el nombre, al pasar el mouse); el punto de tu hora va en magenta. El riel se dibuja y las cifras suben al cambiar la hora. (4) `ModalPlan` (todos sus modales): cabecera y pie fijos y cuerpo que scrollea, alto en `dvh`; la línea chica va debajo del título (`bajada`). «Editar» y «Programar» usan el ancho de 880 px. (5) En la lista, Broadcast, Grupos, Editar, Eliminar y Programar semanas son botones de ícono con tooltip; el taller que está en la landing late.
- **Qué se pierde:** el nombre de cada país a la vista (queda en el tooltip de la bandera) y los rótulos de texto de «Broadcast», «Grupos» y «Programar semanas». En pantallas de menos de 1100 px la página sigue apilada. `SelectorFecha` suma la prop `nota`.
- **Consecuencias:** sin backend. `WorkshopProximosView` cambia también en Workshops › Planificar y en la herramienta Workshop. El test de la lista se ajustó al contador de semanas.

## ADR-W475 · Broadcast del taller: asistente paso a paso a pantalla completa y plantillas con etiquetas
- **Fecha:** 09/12/2026 · **Estado:** implementada · **Subsistema:** `ventanas/herramientas/broadcastTaller/` (`Asistente.jsx`, `PasoNombre.jsx`, `PasoSumar.jsx`, `PasoDescartar.jsx`, `ElegirPlantilla.jsx`, `PasoEditor.jsx`, `Flujo.jsx`, `asistente.css`), `ventanas/Ventana.jsx` y `ventanas.css` (`completa`), `components/standard/Controls.jsx` (`Select multiple`), `broadcastWa/useBroadcast.js` y `PlantillaNueva.jsx`, `app/whatsapp/` (`etiquetas_plantillas.py`, `api.py`, `api_plantillas.py`, `api_taller.py`, `audiencia.py`).
- **Contexto:** Mario (09/12): el broadcast del taller no guiaba; tenía pestañas (Audiencia, Plantillas, Historial) y todo a la vez; «Otras etiquetas» era texto libre y «Agendaron y no cerraron» elegía un solo taller; no sabía cómo cambiar la plantilla de un paso ni encontraba las de Workshop. Pidió pantalla completa (tapando el dock), paso a paso, motion y que las plantillas tengan etiquetas. Pasó por el ciclo de diseño.
- **Decisión:** (1) La herramienta es un asistente de cuatro pasos en una ventana `completa` (sin arrastre ni maximizar, ocupa toda la pantalla y tapa el dock): nombre de la audiencia (la etiqueta del Inbox), a quién sumar (CSV, «Agendaron y no cerraron» y «Otras etiquetas», los dos con desplegable de varias), a quién dejar afuera (con el embudo y el tope de 24 h al lado) y el flujo. Arriba, cuatro tramos que llevan a cada paso; si ya hay gente cargada abre en el flujo. (2) `Select` suma `multiple` (lista de tildes que no se cierra, «+N» en el botón), `placeholder` y `meta` por opción. (3) Las plantillas llevan etiquetas en la tabla genérica `Tag` (`target_type='wa_plantilla'`; `wa_plantilla_vista` marca las ya vistas): la primera vez que se ve una plantilla se etiqueta «Workshop» si un paso de taller la usa o si su nombre lo dice (`ws`, `workshop`, `taller`, `clase`); se corrigen a mano en cada tarjeta. (4) La plantilla del paso se cambia con «Cambiar»: una hoja con las aprobadas filtradas por etiqueta (Workshop por defecto), buscador, vista de WhatsApp y «Usar esta», o «Nueva plantilla» / «Nueva a partir de esta», que va a revisión de Meta con la etiqueta del filtro. (5) `GET /whatsapp/talleres/etiquetas` lista las etiquetas de los contactos de WhatsApp con su cantidad; `POST audiencia` acepta `etiquetas` y `no_cerraron` en lista.
- **Qué se pierde:** las pestañas Plantillas e Historial de la herramienta (las plantillas se gestionan desde cada paso; el historial de envíos queda en el Broadcast de WhatsApp general) y el texto libre de etiqueta. Toast y tooltip propios dentro de la ventana (los estándar quedan debajo de las ventanas).
- **Consecuencias:** sin migración. Una plantilla nueva solo se puede usar cuando Meta la aprueba. `Ventana` acepta `completa` en la definición de la herramienta.

## ADR-W476 · Triage gestiona el acceso a la Academia desde la ficha, sin cobrar
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** ficha del lead › Fulfillment (`ficha_lead_service.permisos_de`, `api/ficha/lectura.py`, `api/ficha/escritura.py`, `estadoFicha.js`, `AccesoAcademia.jsx`, `TabFulfillment.jsx`, `BloqueSuscripcion.jsx`).
- **Contexto:** Mario (09/12, por WhatsApp): hace falta poder dar acceso a mano a los alumnos para que, si Santi no está, Dari destrabe a los nuevos y no se queden esperando. Dari es triage y la pestaña Fulfillment, con prórroga, corregir mail y reenviar a la Academia, colgaba de `cobrar` (dirección y closer).
- **Decisión:** permiso nuevo `academia` (dirección, closer y triage). Lo usan la lectura de Fulfillment, que la pestaña se vea, corregir el mail, la prórroga y reenviar la suscripción a la Academia. Quitar el acceso sigue en `cobrar`.
- **Qué se pierde:** cualquier usuario de triage, no solo Dari, puede dar prórrogas y ve las ventas del alumno en Fulfillment (la gestión de cada venta sigue en `puede_gestionar`). Un alumno sin venta registrada sigue necesitando al closer: el acceso sale de la venta (ADR del 22/10), y triage no registra ventas.
- **Consecuencias:** sin migración. Se borró el test que listaba los permisos de la ficha de solo lectura y la fila de `/academia/mail` del contrato de roles.

## ADR-W477 · El avatar vuelve a mostrar la foto y el Portal va siempre al lado de Herramientas
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** Sesión (`sesion/AvatarIniciales.jsx`, `sesion/fotos.js`, `GET /auth/fotos`), dock (`DockSecciones`, `catalogoHerramientas.agrupar`, `sesion/fijadas.js`). Ajusta W453 y W462.
- **Contexto:** simulando a Dari en Marketing (rol Workshop), Mario no encontraba el Portal en el dock ni en Herramientas, y los avatares mostraban iniciales aunque cada uno cargó su foto. Causa del Portal: las opciones de la cuenta llevan `seccion: 'cuenta'` y, desde W462, `agrupar` tomaba cualquier `seccion` como «de otra sección» y las escondía hasta buscar (también Cerrar sesión, avisos y reportes, en todas las cuentas).
- **Decisión:** `agrupar` solo trata como sección las de `AREAS`. El Portal es un botón fijo al lado de Herramientas en todos los docks (no se fija ni se desfija). El avatar muestra la foto de la cuenta (la de Team/Agendamiento, o la de otra cuenta de la misma persona) y, sin foto, las iniciales; las fotos se piden en tanda a `GET /auth/fotos?ids=`.
- **Qué se pierde:** nada; quien tenía el Portal fijado lo ve una sola vez, al lado de Herramientas.
- **Consecuencias:** sin migración.

## ADR-W478 · Todas las llamadas de closing y triage las organiza team@, y la nota guarda la transcripción literal
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** Agendas 2.0 (`organizador.organiza_llamadas`) y Notas de Meet (`parseo.transcripcion`, `sincronizar._guardar`, `MeetingNote.transcript`, `TabReuniones.jsx`).
- **Contexto:** Mario (10/12): las dos llamadas de Andrés del 09/12 no se grabaron porque se agendaron el 08/12, antes de ADR-W450, que además solo valía para quien estuviera en `LLAMADAS_TEAM_EMAILS`. Quiere centralizar las notas de todo closing y triage en team@ y tener la transcripción literal, no solo el resumen de Gemini. El Doc de Gemini ya trae la transcripción completa en su última pestaña, y Work la descartaba.
- **Decisión:** team@ organiza la llamada de cualquier usuario con rol closer o triage (`ROLES_LLAMADAS`), cada uno en su calendario «Llamadas · nombre» dentro de team@. `LLAMADAS_TEAM_EMAILS` deja de usarse. La sincronización guarda la transcripción en `meeting_notes.transcript`. La ficha (Reuniones) la muestra debajo de la nota completa, con el enlace a la transcripción en Drive (`transcript_url`, sale de la cabecera de la nota), y la API externa de notas la devuelve.
- **Qué se pierde:** ningún closer puede mover su llamada desde su Google (es invitado): reagenda desde Work. También las llamadas de venta de Mario y de Santiago, que tienen el rol closer, pasan a team@.
- **Consecuencias:** migración `f4b8d2a6c1e3`. Las agendas que ya existían quedan donde estaban; solo cambian las que se creen desde ahora. Las notas viejas suman su transcripción si el Doc vuelve a cambiar, o con el relleno de una vez. Los artefactos de Meet se generan cuando entra alguien con Gemini (ADR-W128 lo explica).

## ADR-W479 · Closers y triage entran a sus llamadas con la cuenta team@, para que se graben
- **Fecha:** 10/12/2026 · **Estado:** decidida (operativa, sin código) · **Subsistema:** Agendas 2.0 › llamadas que organiza team@ (ADR-W478).
- **Contexto:** la llamada de prueba del 10/12 (agenda 7430, organizada por team@ con grabación, transcripción y notas automáticas) dejó notas y transcripción, pero no grabación: los dos entraron con cuentas propias de Gmail. Las sesiones de Dari sí se graban porque ella entra con team@ («Team Learnation» en la transcripción): con el organizador adentro, Meet graba.
- **Decisión:** cada closer y triage tiene team@ en su navegador (un perfil de Chrome aparte) y entra a sus llamadas con esa cuenta. Los links no cambian (no se agrega `authuser`): las «Llamadas de hoy» van a los setters, que se los pasan a los leads.
- **Qué se pierde:** en la transcripción el closer figura como «Team Learnation» (quién era sale de la agenda). Los closers tienen acceso a todo lo de team@: el Drive con las notas y grabaciones de todas las sesiones, el calendario y el correo.
- **Consecuencias:** sin migración. Hay que darles la contraseña de team@ y resolver la verificación en dos pasos. Si alguien entra con su cuenta propia, salen notas y transcripción, pero no video.

## ADR-W481 · El /free que pasa un setter queda a su nombre, y sale el seguimiento automático que invitaba al workshop
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** Agendas 2.0 › origen y setter de la reserva; Inbox › guía de Conversión.
- **Contexto:** los setters pasan el diagnóstico academy.thelearnation.com/free en medio de la prospección y el lead agenda a los minutos, pero la agenda entraba como «Diagnóstico /free» sin setter (Elías, 09/12, #new-call). Aparte, el seguimiento automático con la invitación a la clase le cortaba las conversaciones a Paula (10/12): desde el 07/12 respondió el 10% (22 de 230), contra el 24% de los seguimientos del setter, y las respuestas seguían el hilo anterior, no la clase.
- **Decisión:** cada setter tiene su link `/free?s=<su código>` (el mismo código de sus links de agenda) en «Links» y en el menú rayo. La Academia lo pasa como `?o=free-<código>`; Work separa el origen (`free`) del setter: la Fuente sigue siendo «Diagnóstico /free» y la agenda lleva `setter_id`. Un código que no es de un setter activo se ignora. En la guía de Conversión se publicó la versión 3 sin los pasos automáticos `ws` en ninguna etapa; la invitación la manda el setter cuando le toca.
- **Qué se pierde:** en «Fuente» no se ve el setter (está en su columna). Los /free que se pasaron antes del 10/12 quedan sin setter. Sin la invitación automática, el lead que no recibe seguimiento del setter no se entera de la clase.
- **Consecuencias:** sin migración. Cambio en la Academia (`resources/views/public/free.blade.php`). El link de agenda de la guía sigue siendo el primero de la lista; /free va último.

## ADR-W482 · Cobra Marlon, salvo Andrés, que cobra lo de sus agendas
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** Cobranza (`cobrador.py`; reemplaza al cobrador único de ADR-W435).
- **Contexto:** toda la deuda en cuotas la cobraba Jean Carlo, que se fue el 05/12. Su usuario seguía activo, así que la cola de cobro y los avisos de Deudores le seguían llegando, y desde el 05/12 nadie registró una cuota.
- **Decisión:** el cobrador pasa a ser Marlon, que se quedó con todo, incluida la deuda de Jean Carlo. Los closers de `COBRAN_LO_SUYO` (Andrés) cobran la deuda de sus agendas: la ven en su dashboard y en su cola de cobro, y la Academia los tiene como closer de esos deudores. El resto de los closers no cobra.
- **Qué se pierde:** un closer nuevo que deba cobrar lo suyo hay que sumarlo a mano a `COBRAN_LO_SUYO`.
- **Consecuencias:** sin migración. Las señas siguen con quien vendió (ADR-W435).

## ADR-W484 · Ventas sale de Discord, y el número de lo no leído va en el título de la pestaña
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** avisos de Work (`discord_avisos/envio.py`, `booking_avisos.py`), sección Chats (`ventanas/chats/`), `utils/tituloPestana.js` · Pedido de Santi. Sigue a ADR-W367 y al corte de Fulfillment del 05/12.
- **Contexto:** Fulfillment y Desarrollo ya estaban cortados; Ventas seguía en Discord (#sales, #new-call, #wins, #reportes), con Work publicando ahí además del chat. En el chat, el número de lo no leído solo se veía en el dock, y se consultaba únicamente con la pestaña a la vista: con Work en otra pestaña nadie se enteraba de un mensaje.
- **Decisión:** el mismo corte que Fulfillment. Lo escrito en los cuatro canales desde el 04/12 se importó al chat de la Academia (120 mensajes nuevos, marcados leídos; `backups-db/discord-export/corte_2026-12-10_ventas/`), la categoría pasó a «📦 ARCHIVO · VENTAS» de solo lectura (`cerrar_ventas.py`) y Work tiene `DISCORD_APAGADO=1`. El webhook de agendas de la integración «Agenda» tampoco sale a Discord con el interruptor. El título de la pestaña lleva «(N)», como en las apps de mensajería: N es la señal del chat (directas y menciones sin leer, el mismo número del dock) más las conversaciones sin leer del Inbox; la bandeja del chat se pide cada 30 s también con la pestaña escondida.
- **Qué se pierde:** nada llega a Discord. El número de la pestaña cuenta lo que le habla a la persona, no cada mensaje nuevo de un canal (igual que el dock). Lo que se lee dentro del chat baja del título en hasta 30 s.
- **Consecuencias:** sin migración. Se vuelve atrás con `DISCORD_APAGADO=onboarding,resultados` y devolviendo los permisos de la categoría. Una consulta más por persona cada 30 s a `/chat/bandeja` (antes una por minuto, solo a la vista). Lo que queda del plan de ADR-W367: borrar los envíos a Discord y las imágenes.

## ADR-W485 · Setting › Analizar: verificar cada cifra contra Meta y los setters, con el diseño del tablero de Closing
- **Fecha:** 10/12/2026 · **Estado:** propuesta · **Subsistema:** Marketing › Setting (mockup `docs/mockups/setting-analizar`).
- **Contexto:** reunión de Marketing con Mario del 09/12: concentrarse en verificar y revisar. Que todo número se abra en los datos que lo forman, que las cifras de Work coincidan con las de Meta y, cuando no, saber por qué. Además: % cualificados y costo por cualificado y por venta por palabra clave, por qué llegan no cualificados (estudiantes), por país, y si el segmento A/B/C/D predice la venta.
- **Decisión:** una vista «Analizar» en Setting con las piezas del tablero de Closing de Mario: cuatro tiles con un sello (coincide, revisar, no coincide) contra Meta o el reporte de los setters, embudo en bandas con el cuello, «¿Coincide con Meta?», la tabla de palabras clave, por qué no califican, por país y segmentos. Cada cifra abre su lista; cada sello o renglón de verificación, un cuadre con los dos lados renglón por renglón; el nombre de una palabra, su ficha con el copy.
- **Qué se pierde:** nada; Rendimiento y Leads siguen igual.
- **Consecuencias:** se implementa en ADR-W486.

## ADR-W486 · Setting › Analizar implementada, y Meta guarda las conversaciones por clic y por vista
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** Marketing › Setting (`setting_analizar_service`, `_conversaciones`, `_listas`; `GET /api/marketing/anuncios/setting/analizar` y `/lista`; `frontend/.../marketing/setting-analizar/`), sincronización de Meta (`meta_ads_service._insights`, `MetaGastoDiario.mensajes_clic/mensajes_vista`). Implementa ADR-W485.
- **Contexto:** al cruzar 02–08/12 el total coincidía (Meta 1.096, Work 1.089) solo porque dos diferencias se compensan: Meta le da al anuncio a quien lo vio y escribió desde una historia. Para mostrarlo hace falta el reparto de Meta por clic (7 días) y por vista (1 día), que Work no guardaba.
- **Decisión:** la sincronización pide `action_attribution_windows` 7d_click y 1d_view y guarda las dos partes (el total no cambia: se verificó en producción, 967 + 129 = 1.096). Work cuenta las conversaciones nuevas con la misma regla de 7 días sobre `ig_mensajes` y las clasifica: flujo de anuncio, flujo de historia o sin flujo (botón de ManyChat, foto u otro texto). El gasto se explica por campaña: anuncios de Setting sin palabra clave (lo que Meta gasta y Work no reparte) y campañas con palabra que casi no traen DMs (landings). Las respuestas a la apertura de los descalificados se clasifican (estudiante, médico graduado, otra carrera, repitió la palabra, otra cosa, no respondió). País por el código del WhatsApp (`paises_lectura`); segmentos de los últimos 45 días, todas las fuentes. Las listas reusan `fuentes_registros_service` y suman las propias (conversaciones, respuestas, país, segmento).
- **Qué se pierde:** el reparto por clic y vista solo existe en los días sincronizados desde el 10/12; antes, la vista lo marca «Sin dato» y ofrece volver a pedírselo a Meta. La clasificación de respuestas es por palabras: una respuesta ambigua cae en «Otra cosa». Edad y país de a quién le entregó Meta el anuncio queda para después.
- **Consecuencias:** migración `a7c3e9d2f1b4`. Hay que volver a sincronizar Meta del período que se quiera comparar (Herramientas › Conexión con Meta, o el botón del cuadre).


## ADR-W485 · Work le pasa a la Academia quiénes son setters, para @Setter en el chat
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** API externa de la Academia (`app/api/external/academy_chat.py`, `GET /api/external/academy/chat/setters`) · Pedido de Santi. Academia ADR-312.
- **Contexto:** el chat suma la etiqueta @Setter. En la Academia los setters entran con una cuenta solo chat, igual que triage y marketing, así que allá no se sabe quién es setter.
- **Decisión:** Work responde los correos de los usuarios activos con el rol `setter` (principal o adicional), con el token de la Academia. La Academia guarda la lista 10 minutos.
- **Qué se pierde:** un setter nuevo o dado de baja tarda hasta 10 minutos en entrar o salir de @Setter.
- **Consecuencias:** sin migración. Si Work no responde, @Setter no alcanza a nadie hasta el próximo intento (la Academia no guarda el error).

## ADR-W487 · Señal de verificación contra Meta: robusto, validado, revisar, no coincide
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** Marketing › Setting › Analizar (`setting-analizar/cuentas.js` `veredicto`, `PanelesArriba`, `Cuadres`, `TablaClaves`; `setting_analizar_service` suma `meta_gasto` por palabra). Ajusta ADR-W486.
- **Contexto:** Santiago (10/12): que los datos estén chequeados con una señal clara contra Meta, por ejemplo con los mensajes entrantes: menos de 5% de diferencia es validado y 0% es robusto. Hasta ahora había un solo verde («Coincide», hasta 5%), y el gasto por palabra mostraba el mismo número de los dos lados.
- **Decisión:** cuatro niveles. **Robusto**: igual (hasta el cuarto decimal: centavos en montos, 0,01% en proporciones). **Validado**: menos de 5%. **Revisar**: hasta 15%. **No coincide**: más. «¿Coincide con Meta?» arranca con «Mensajes entrantes» (conversaciones nuevas de Meta contra las de Work), suma «Gasto por palabra clave» (el gasto de Meta de cada palabra contra el que reparte Work) y cuenta arriba cuántos renglones quedan en cada nivel. Un renglón que resume varios toma el peor.
- **Qué se pierde:** nada.
- **Consecuencias:** sin migración. Con 02–08/12: mensajes entrantes validado (1.096 contra 1.089), clic contra «sin historia» validado (960 contra 971), gasto validado (falta COMPETENCIA, sin palabra), gasto por palabra robusto en las cinco, mensajes por palabra: APROBADO robusto, BOTELLA validado, CEREBRO a revisar, GUARDIA y MEMORY no coinciden (tocaron el anuncio y escribieron otra cosa).

## ADR-W488 · Chats al lado del avatar; Configuración grande, de vidrio y al frente
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** dock (`DockSecciones`, `TarjetaSesion` `TarjetaFlotante`, `dock2.css`) y ventanas (`Ventana.jsx` con `modal`, `herramientas.js` Configuración, `ventanas.css`). Pedido de Mario. Reemplaza el Chats suelto de la isla izquierda de Marketing (09/12).
- **Contexto:** Chats era una sección más del dock del centro (en Marketing, un botón suelto a la izquierda). Al tocar el avatar, Configuración se abría pero la tarjeta de sesión quedaba abierta por el foco, encima. Configuración era una ventana opaca del tamaño de las demás.
- **Decisión:** en el dock de abajo Chats es un ícono en la isla de la derecha, al lado del avatar, en todas las pantallas (en la barra lateral y en el teléfono sigue como sección). La tarjeta del avatar se va al tocar cualquier cosa y no vuelve hasta que el mouse sale. Las herramientas con `modal` (Configuración) se abren centradas y casi a pantalla completa, de vidrio (translúcidas, con desenfoque y filo de luz), con un velo que desenfoca lo de atrás; tocar el velo o Escape la minimiza; no se arrastra ni se maximiza. Con «reducir transparencia» del sistema, opaca.
- **Qué se pierde:** Chats ya no tiene el indicador del dock del centro: el ícono queda encendido mientras está abierto.
- **Consecuencias:** solo frontend. `chatsEnIsla` queda sin efecto.

## ADR-W489 · La verificación contra Meta viaja con cada cifra de Marketing
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** Marketing (`verificacion_meta.py`; `GET /marketing/anuncios`, `direccion_marketing_service`, `learnito_motor/marketing`; `FilasAnuncios` `SelloMeta`, `RankingClaves`). Extiende ADR-W487 fuera de Analizar.
- **Contexto:** Santiago (10/12): que el sistema sea sensible a las diferencias con Meta para que los análisis y los reportes sean fiables. La señal de W487 vivía solo en Setting › Analizar, calculada en el navegador; Rendimiento, Dirección › Marketing y Learnito mostraban el CPL y las tasas de GUARDIA o MEMORY sin decir que sus conversaciones no cuadran con Meta (590 contra 745 y 94 contra 163 en 30 días).
- **Decisión:** la regla pasa al backend (`verificacion_meta.veredicto`, la misma de `cuentas.js`). Cada palabra clave de Setting se verifica en mensajes (las que escribieron la palabra contra las que Meta cuenta por clic) y en gasto, y toma el peor. El tablero de Rendimiento (sin segmento) y Dirección › Marketing traen `verificacion` por palabra y del período; la fila de la palabra muestra «Revisar con Meta» o «No coincide con Meta», con los dos lados en el título. Learnito marca esas palabras en la lista y cierra la respuesta con qué no cuadra y que sus costos y tasas se leen con cuidado. Un día que Meta no trae se saca de los dos lados en vez de anular la comparación; en conteos de mensajes, hasta 2 de diferencia cuenta como validado (4 contra 1 no dice nada); un lado sin dato ya no deja que el resto quede robusto.
- **Qué se pierde:** Rendimiento tarda unos 0,2 s más por período (con caché de 5 minutos). Con un segmento elegido no hay señal: los conteos ya no son los de Meta.
- **Consecuencias:** sin migración. Lo validado y lo robusto no se marcan, para no llenar la tabla de sellos. Si la verificación falla, la pantalla sigue sin la señal (queda en el log). Últimos 30 días: mensajes entrantes a revisar (2.765 contra 3.105) y la mayoría de las palabras grandes no coinciden; el gasto por palabra es robusto en todas.


## ADR-W490 · Dock del teléfono: solo íconos y las secciones de todos los días
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** dock (`DockSecciones` `dock--iconos` y `soloPc`, `comercial.css`) y espacio del setter (`SetterEspacioPage`). Mockup: `docs/mockups/setter-telefono/`. Pedido de Mario.
- **Contexto:** en un teléfono el dock del setter llevaba ocho secciones con su nombre (desde el 07/12 todos los docks muestran todos los nombres): entraban dos y media y el resto, Chats incluido, se alcanzaba deslizando de costado sin señal de que seguía.
- **Decisión:** bajo 640 px el dock muestra solo íconos (sin nombre ni número; la cuenta va como globo en la esquina), en todos los espacios. Una sección con `soloPc` no va en el dock del teléfono, salvo si está abierta. En el setter son Embudos, Dashboard, Revisar y Compartidos: en el teléfono quedan Mis agendas, Conversaciones, Reporte y Chats.
- **Qué se pierde:** en el teléfono el nombre de cada sección se deduce del ícono, y las secciones `soloPc` solo se abren desde un link.
- **Consecuencias:** solo frontend. La pantalla ancha no cambia. Otro espacio que quiera sacar secciones del teléfono marca las suyas con `soloPc`.

## ADR-W491 · El chat suena con la pantalla abierta
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** chats (`ventanas/chats/usePresencia.js`, `sonidoChat.js`). Pedido de Paula en Ventas («me podés poner sonidos en los mensajes de aquí») y de Mario («y la forma también de que se silencien»). Del lado de la Academia, su ADR-325.
- **Contexto:** dentro de Work el chat es la Academia embebida; los avisos del dispositivo (push) no se pueden activar desde ahí, así que en Work no sonaba nada.
- **Decisión:** la bandeja que Work pide cada 30 s (cada 15 s con la pestaña a la vista) trae `suena`, el último mensaje que le suena a la persona según «Qué suena» de la Academia. Si sube, Work toca un tono corto. Silenciar: en Qué suena (la campana del chat), «Sonido con la pantalla abierta», o canal por canal.
- **Qué se pierde:** el tono llega con hasta 15 s de demora y no suena hasta el primer toque en la página (regla del navegador).
- **Consecuencias:** solo frontend en Work; el backend pasa la bandeja tal cual. El chat embebido no suena por su cuenta: suena Work.
## ADR-W492 · Palabras clave: costo por lead, cash collected, ROAS y países de cada palabra; ficha en Info y Rendimiento
- **Contexto:** Mario (10/12/2026) no podía comparar costo por lead con costo por cualificado, ni ver cuánto cobró cada palabra ni de qué países venían sus agendas y ventas para segmentar. «5 de 6 activos» no decía si eran campañas, conjuntos o anuncios, y la ficha solo mostraba el copy. «Activas» mostraba palabras pausadas con 10 o más entrantes.
- **Decisión:** Setting › Analizar › Palabras clave suma $ / lead, Cash collected (new cash neto) y ROAS (verde desde 3x, amarillo desde 1x). La flecha de cada fila abre agendas y ventas por país (el del WhatsApp; las ventas con su cash). Las columnas se mueven arrastrando el encabezado (o Alt + flechas) y se achican desde su borde; queda guardado en el navegador. Debajo del nombre, íconos con campañas, conjuntos y anuncios activos. La ficha tiene dos pestañas: Info (copy y armado en Meta con estado) y Rendimiento (cifras partidas por campaña y conjunto con `agruparFilas`, como en Rendimiento). «Activas» es solo con algún anuncio activo.
- **Qué se pierde:** el orden y el ancho de columnas no viajan entre navegadores. El país de una venta sale de la persona o del cliente; sin teléfono queda «Sin país».
- **Consecuencias:** sin migración. El backend suma a cada palabra `paises_ventas`, `anuncios_meta` y `grupo` (`setting_analizar_service`), y el tablero guarda `_ventas` (ids y neto) en modo detalle.

## ADR-W494 · Setting › Analizar: el público de Meta por edad y por país
- **Contexto:** en la reunión de marketing del 09/12/2026, Mario y Santi pidieron ver a qué edades y países se les gasta y cuánto cuesta cada resultado, para segmentar. Analizar ya tenía el país de las agendas (del WhatsApp, ADR-W492), pero no qué compra Meta: el gasto y los resultados por público.
- **Decisión:** panel «Público de Meta» debajo de «Por país», con pestañas Edad y País y las cuatro palabras con más gasto. Muestra gasto, resultados y $ / resultado de los anuncios de Setting con palabra clave (`meta_audiencia_service`, `GET /marketing/anuncios/setting/analizar/audiencia?corte=edad|pais`). Por país suma las agendas del período y el $ / agenda. Una línea nombra el segmento más barato y el más caro, de entre los que llevan al menos el 5% del gasto.
- **Qué se pierde:** el desglose no se guarda: se le pide a Meta al abrir y queda media hora en memoria del proceso, así que la primera apertura tarda y sin conexión con Meta el panel muestra el error. Los resultados por segmento pueden diferir unos pocos del total de Meta, porque Meta los redondea por público. El país de Meta es dónde vio el anuncio; el de las agendas, el código del WhatsApp: no siempre coinciden.
- **Consecuencias:** sin migración ni sincronización nueva. Las mismas palabras y el mismo criterio de anuncios que los mensajes de Meta (`meta_mensajes_service`).

## ADR-W493 · Work se instala en el teléfono desde /instalar
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** frontend (`frontend/public/manifest.json` y sus íconos, `index.html`, `pages/instalar/`, ruta pública `/instalar` en `App.jsx`). Pedido de Mario; igual al `/instalar` de la Academia.
- **Contexto:** Work no tenía manifiesto ni ícono de inicio: en el teléfono se usaba como una pestaña más del navegador, con su barra arriba, y no había un link para pasarle al equipo.
- **Decisión:** Work es instalable: manifiesto «Learnation Work» (corto «Work»), que arranca en `/` (cada rol cae en su espacio), a pantalla completa, con la «L» rosa del favicon como ícono. `/instalar` es pública: en Android/Chrome muestra el botón «Instalar» con el aviso del navegador; en iPhone, los dos pasos de Safari (Compartir › Agregar a inicio); en la PC, el link para copiar y abrir en el teléfono; ya instalada, «Entrar».
- **Qué se pierde:** nada. Sin service worker: Work no funciona sin conexión (tampoco antes) y cada despliegue llega solo, sin caché que vencer.
- **Consecuencias:** solo frontend. En iPhone la app instalada no comparte la sesión con Safari: hay que iniciar sesión una vez adentro.

## ADR-W495 · El chat dentro de Work se ve como Work
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** chats (`ChatsPanel` `useTemaAlChat`, `chats.css`). Queja de Elias en Ventas («mi vista se ve así, horrible»): el chat de la Academia iba siempre oscuro y el panel tomaba `--bg-app`, que en los estilos viejos es celeste claro: un chat oscuro en un marco blanco. Academia: ADR-330.
- **Decisión:** Work le manda al chat su tema y su modo (`data-tema`, `data-tema-modo`) cuando el chat avisa que está listo y cada vez que cambian; el chat los aplica sin guardarlos. El fondo del panel es el del tema (`--ln-page-bg`); sin tema elegido, oscuro como el chat.
- **Qué se pierde:** dentro de Work, el modo elegido en la Academia no cuenta para el chat.
- **Consecuencias:** solo frontend.

## ADR-W496 · Qué cifra manda cuando Work y Meta no coinciden
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** Marketing (`verificacion_meta`, Learnito, Rendimiento).
- **Contexto:** con la verificación contra Meta (ADR-W487, W489), algunas palabras quedan en «No coincide» (MEMORY y GUARDIA, del 02 al 08/12). La causa principal: solo unas 124 de 1.089 conversaciones traen el anuncio de origen (la etiqueta de Instagram), así que Work cuenta por la palabra escrita y Meta por anuncio, y lo cruzado no se puede emparejar. Hacía falta decir en qué cifra confiar, no solo marcar la duda.
- **Decisión:** el gasto lo dice Meta. Las conversaciones las cuenta Work (los resultados de Meta suman a quien tocó el botón sin escribir). Las decisiones por palabra se toman con lo que pasa después del mensaje: agendas, ventas, cash y ROAS, que siguen a la persona y no dependen del anuncio. Si una palabra no cuadra, su costo por conversación es solo una pista: se compara sumando las palabras de la misma campaña o por sus agendas y ventas. Edad y país (ADR-W494) son de Meta y sirven para comparar públicos entre sí, no como cifras exactas. Learnito, el sello de Rendimiento y el aviso de los reportes lo dicen con el mismo texto (`verificacion_meta.CRITERIO`).
- **Qué se pierde:** el costo por conversación de una palabra que no cuadra deja de ser una cifra para decidir.
- **Consecuencias:** sin cambios de cálculo; cambia el texto que acompaña a lo que no cuadra.

## ADR-W497 · La agenda llega al chat de la Academia con todos sus datos
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** avisos de Agendas 2.0 (`agendas_v2/avisos_discord.py`, `discord_avisos/academia.py`). Pedido de Mario. Academia: ADR-332.
- **Contexto:** en el chat de la Academia, la agenda salía del embed de texto de Discord (el plan B si falla la imagen): cajas recortadas, el segmento como texto, sin respuestas del formulario y la nota del triage en un solo bloque largo. La imagen de Discord se leía mucho mejor.
- **Decisión:** `_mandar` le pasa a `envio` el aviso ya armado para la Academia (`para_academia`): tipo, evento, lead, horario del lead y del closer, horario de antes, closer, origen y funnel, segmento (letra, puntos, anillo), presupuesto y examen en el pase, motivo, todas las respuestas (las clave primero, con su ícono y si descalifican, la respuesta entera hasta 600 caracteres), las marcas y las notas partidas en líneas (encabezado, «clave: valor» o texto, sin el número de cita pegado). La Academia lo dibuja con `x-chat.agenda-card`. El pase sigue sin las respuestas del formulario (decisión del 07/12).
- **Qué se pierde:** nada; si falla `para_academia`, el chat recibe la tarjeta de antes.
- **Consecuencias:** la imagen de Discord no cambia (`_tiles` sigue con 7 fichas).
## ADR-W498 · Setting en Dashboard · Analysis · Leads; palabras con funnel; período de N días

- **Fecha:** 10/12/2026 · **Estado:** aceptada
- **Contexto:** Mario quiere que Analizar sea solo el análisis de las palabras clave y que todo lo demás quede en el tablero. En la tabla no veía de qué funnel era cada palabra; «Otras, sin gasto» no se podía abrir; la columna Palabra no se achicaba; mover columnas costaba (arrastre nativo con imagen fantasma); no se podían ocultar columnas. El Filtro solo ofrecía 7 o 30 días.
- **Decisión:**
  - Las vistas pasan a llamarse **Dashboard · Analysis · Leads** (en todas las secciones; los `value` de la URL no cambian). En Setting, Analysis es solo la tabla de palabras clave; los paneles que eran de Analizar (tiles verificados, embudo, ¿Coincide con Meta?, por qué no califican, países, público, segmentos) van a Dashboard, entre las cifras de Setting y la tabla de campañas (`AnalizarSetting parte='paneles'`).
  - Cada palabra muestra su funnel (Lead magnet / Direct sale), sacado del nombre de la campaña con la regla del Inbox (`funnel_de_campana`, ADR-W287); las campañas sin funnel en el nombre van como megáfono y cantidad.
  - «Otras, sin gasto» se abre en sus palabras (`otras.filas`), con entrantes, cualificados, agendas, ventas y cash que abren su lista.
  - Columnas: arrastre propio con puntero (la columna se pinta y se desliza en vivo al pasar la mitad de la vecina, con scroll en los bordes), un selector para ocultarlas, la Palabra fija a la izquierda y achicable; letra más grande, íconos en los encabezados y entrada en cascada.
  - Período: «Últimos N días» con cualquier N (1 a 365; `ultimos_N` en la URL), atajos 3 · 7 · 14 · 30 · 90, contador y las fechas elegidas arriba.
- **Qué se pierde:** la vista Analizar con todo junto; los paneles de verificación ahora están en Dashboard.
- **Consecuencias:** Dashboard de Setting pide también `/setting/analizar` (caché compartida con Analysis). El funnel depende de que el nombre de la campaña diga «Lead Magnet» o «Direct Sale».

## ADR-W499 · Setting › Dashboard: solo lo que era Analizar

- **Fecha:** 10/12/2026 · **Estado:** aceptada (corrige ADR-W498)
- **Contexto:** W498 sumó los paneles de Analizar al Dashboard de Setting, pero dejó lo de antes: las tarjetas (Leads, Gasto, Agendas, Ventas, Show up, New cash, Cash total, ROAS) y la tabla de Campañas, conjuntos y anuncios. Mario no las quiere.
- **Decisión:** Setting › Dashboard muestra solo los paneles que eran de Analizar. Sin «Contar por» en su Filtro (esas cifras no lo usan). Workshop, Otras y el Resumen no cambian.
- **Qué se pierde:** en Setting, la tabla de campañas con archivar y agrupar, y las tarjetas de cash y ROAS por fuente. El ROAS y el cash por palabra siguen en Analysis; el reparto por campaña y conjunto, en la ficha de cada palabra.
- **Consecuencias:** Setting ya no tiene la tabla donde se archivaban o agrupaban palabras: si hace falta, se vuelve a poner en otro lado.
## ADR-W500 · Ágora y Thalamus con sus isotipos
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** dock (`DockSecciones`), Portal (`utils/areas.js`, `Eleccion.jsx`), `components/logos/LogosSistemas.jsx`. Pedido de Mario, con el kit «Thalamus y Ágora».
- **Decisión:** el chat del equipo se llama **Ágora** y el ícono al lado del avatar es su isotipo (la burbuja con el pórtico, versión de ≤32 px); en la barra lateral y en el teléfono, la sección también se llama Ágora. El área «Agendamiento» se llama **Thalamus** en el Portal (la tarjeta va con el isotipo entero en lugar del cuadrado de color), en el rol de la sesión dentro de Thalamus y en la descripción de Dirección comercial. Los isotipos van quietos (navegación) y reciben `size` como un ícono de lucide.
- **Qué se pierde:** nada. Las rutas y los ids (`agendamiento`, `chats`) no cambian.

## ADR-W501 · El funnel es de la palabra, con su variante (Gral / US)

- **Fecha:** 10/12/2026 · **Estado:** aceptada (corrige ADR-W498)
- **Contexto:** W498 leía el funnel del nombre de cada campaña activa. CEREBRO hoy corre solo en «SETTING | ROAS MAX 2 | WINNERS», que no dice el funnel, y salía sin él aunque es Lead magnet (sus anuncios anteriores, pausados, están en «SETTING | LEAD MAGNET | VTAS | GRAL»). Mario además quiere ver si es Lead magnet Gral o US.
- **Decisión:** el funnel es de la palabra (`_funnels`): sale de sus anuncios de Setting en campañas que dicen «Lead Magnet» o «Direct Sales» en el nombre, aunque estén pausados. Si tiene activos en una de esas, valen esos; si no, el de su anuncio más nuevo. La variante es la última parte corta del nombre («GRAL» → Gral, «US»). El chip va al lado del nombre («Lead magnet · Gral»); al pasar el mouse dice de qué campaña sale. Sin ninguna: «Sin funnel».
- **Qué se pierde:** una palabra que pase de un funnel a otro muestra el de sus activos; si no tiene activos con funnel en el nombre, el del anuncio más nuevo, que puede ser viejo.
- **Consecuencias:** las campañas mezcladas (WINNERS) heredan el funnel de la palabra. Depende de que la sincronización haya guardado algún anuncio de la palabra en una campaña con funnel en el nombre.

## ADR-W502 · Setting › Change: la variabilidad de Marketing, y Analysis a todo el ancho

- **Fecha:** 10/12/2026 · **Estado:** aceptada
- **Contexto:** Mario quiere ver cómo se mueven día a día las cifras de Setting (entrantes, cualificados, agendas, ventas…) con el sistema de Variabilidad de Dirección comercial (barras, curva, mapa; comparar, picos y caídas, tendencia), con promedios y siguiendo el Filtro. En Analysis, la tabla pasaba por debajo del dock, el recuadro le quitaba ancho y el selector de columnas no permitía ordenar.
- **Decisión:**
  - Nueva vista **Change** en Setting (Dashboard · Analysis · Change · Leads). `setting_cambio_service.series` devuelve el formato de `comercial_variabilidad` y la pantalla reusa `Variabilidad`: gasto, resultados de Meta, entrantes, cualificados, % cualificación, $/lead, $/cualificado, agendas, $/agenda, ventas, cash collected y ROAS (unidad nueva `x`). Cada una con sub-series Todas · Lead magnet · Direct sale (funnel de la palabra, ADR-W501), período anterior y semana anterior, y la capa «Personas» rotulada **Palabras** (las 6 que más trajeron + Otras). Arriba, el total del período; en las tasas, el promedio diario.
  - Analysis sin recuadro y sin el tope de 1440 px; la tabla mide lo que queda hasta arriba del dock y scrollea adentro, con el encabezado fijo.
  - El selector de columnas ordena: cada columna se arrastra por su agarre (o flechas arriba y abajo).
- **Qué se pierde:** las cifras de Change cuentan como la tabla de palabras (agendas por fecha de alta, ventas por día del cobro): no siguen «Contar por». Pedir Change corre el tablero tres veces (período, anterior y semana anterior).
- **Consecuencias:** el piso de la banda normal del ROAS es 0.5x. Una palabra sin funnel en ninguna campaña solo suma en «Todas».

## ADR-W503 · Analysis: tabla de borde a borde, controles en la cabecera y encabezados de ícono

- **Fecha:** 10/12/2026 · **Estado:** aceptada (sigue a ADR-W502)
- **Contexto:** Mario veía aire a los costados de la tabla, el título «Palabras clave» y el subtítulo de la vista de más, los controles de la tabla en una fila propia, los encabezados en texto «feos» y el agarre de mover columnas de poca calidad.
- **Decisión:**
  - La tabla va de borde a borde de la ventana; el margen de la página queda como aire de la primera y la última celda.
  - Sin la fila de título: los controles (volver a las columnas de siempre, columnas y Activas · Todas) van en la cabecera de la página, al lado de Dashboard · Analysis · Change · Leads, por un `slot` que la página le pasa a la vista. Los controles son los estándar (`IconButton`, `Segmented`).
  - Marketing deja de mostrar la pregunta de cada vista al lado del título.
  - Cada encabezado es un ícono en el color de su cifra: bandeja (entrantes), persona con corona (cualificados), corona con % (% de cualificados), calendario (agendas), bolsa (ventas), billetera (cash), cohete (ROAS), monedas (gasto), megáfono (Meta). Los costos llevan el ícono de su cifra en ámbar con una insignia de $. Entran en cascada y se mueven al pasar el mouse; al pasar o tocar, una burbuja dice el nombre y qué es.
  - El agarre es una pastilla arriba del ícono que aparece al pasar el mouse y se pinta de rosa mientras se arrastra. El nombre de la palabra no se corta: el funnel baja a otra línea si no entra.
- **Qué se pierde:** el nombre de cada columna a la vista; hay que pasar el mouse o tocarla. La pregunta de cada vista.
- **Consecuencias:** los anchos por defecto de las columnas bajaron (los guardados de cada quien siguen).

## ADR-W504 · El anuncio de Ágora, también para adquisición

- **Fecha:** 10/12/2026 · **Estado:** aceptada (sigue a ADR-W500; Academia ADR-335)
- **Contexto:** el anuncio «El chat ahora se llama Ágora» salía en Work recién al abrir el chat (dentro del embed). Ventas, setters y triage tenían que verlo igual, y entender por qué el nombre.
- **Decisión:**
  - `AvisoAgora` (en `HostVentanas`, a todo el equipo interno) pregunta al entrar `GET /api/chat/anuncio` y, si falta, muestra el anuncio animado: el isotipo entra y late, el nombre entra letra por letra y una línea explica el nombre (el ágora era la plaza de la ciudad griega donde se conversaba, se decidía y se hacía negocios).
  - El visto vive en la Academia (`POST /api/v1/chat/anuncio`, el mismo `dock_prefs.seen.agora` de su `AgoraIntro`): sale una sola vez entre Work, el chat adentro de Work y la Academia. Simulando, nunca.
  - Rediseño del mismo día: Work pisaba la tipografía con su reset global (Inter 400 con `!important`), así que la raíz lleva `ce-shell` (la clase que ese reset excluye, sin estilos propios). El nombre va en Montserrat 900 sólido, una línea de porqué, el humo de marca y el foco en la tarjeta (sin anillo al abrir con el mouse).

## ADR-W505 · La venta llega a Ágora con todos sus datos

- **Fecha:** 10/12/2026 · **Estado:** aceptada (Academia ADR-336)
- **Contexto:** con Discord apagado (ADR-W484) las ventas solo se ven en Ágora, y `Aviso.para_academia` mandaba la versión genérica (chips, cajas, fichas): sin closer, sin plan de cuotas y una seña igual a un pago completo. Mario: «no aparece el nombre del closer, no aparece motion graphic».
- **Decisión:** `Aviso.para_academia` manda también `venta` (el mismo `extra` que dibuja `venta.html`) cuando la plantilla es la de venta. `venta.armar` le suma `tipo` (el canónico de `parse_tipo_pago`), `ingreso.n` (el monto en número, para que cuente) y `avance.pct_hoy` (cuánto del total es este pago, para partir la barra). La Academia lo dibuja con `x-chat.venta-card`.
- **Qué se pierde:** nada. Los demás avisos no cambian; las ventas ya avisadas siguen con la tarjeta de antes.

## ADR-W506 · Herramientas pasa a llamarse Toolbox, con su isotipo

- **Fecha:** 10/12/2026 · **Estado:** aceptada (igual en la Academia)
- **Contexto:** el kit de logos sumó Toolbox («la caja que se abre», sección 11) para el panel de herramientas. Mario: «todas las herramientas las tenés que poner como toolbox con el logo este», en Work, la Academia y todos lados.
- **Decisión:**
  - `IsoToolbox` en `components/logos/LogosSistemas.jsx`, copiado del kit: versión chica hasta 32 px (quieta), nunca menos de 20 px, y una animada con `abierta` (la tapa sube y salen círculo, cuadrado y triángulo; CSS `.tb-tile` en `herramientasModal.css`).
  - `BotonHerramientas` usa por defecto el isotipo y el rótulo «Toolbox»: el botón del dock (24 px, quieto), la cabecera de la ventana (34 px, se abre 180 ms después que la ventana) y la fila de la tarjeta de sesión. Las listas fijadas siguen con su ícono.
  - Los textos que mandaban a «Herramientas ›» (Guías, Conexión con Meta, Etiquetar anuncios, Editar navegación, el tour de Triage) dicen «Toolbox ›».
- **Qué se pierde:** la llave de lucide en el dock. Los nombres internos (`BotonHerramientas`, `abrir-herramientas`) no cambian. El formulario de hiring sigue preguntando por «Herramientas» (son las que maneja el candidato, no el panel).
## ADR-W507 · Setting › Dashboard: tiles con aura, Cash collected con ROAS y ROI, y el dock que se esconde

- **Fecha:** 10/12/2026 · **Estado:** aceptada
- **Contexto:** Mario quería el sistema de humo («aura») en esta pantalla, menos tiles y más claros, el ROAS, el cash collected, el ROI y el ticket promedio, que el contenido no se asome por debajo del dock y un botón para esconderlo.
- **Decisión:**
  - Tres tiles en lugar de cuatro. **Conversaciones**: en Work, cualificados (número y %), sin flujo y el % de los setters, con dos sellos (Work y setters). **Costo por cualificado**: por agenda y por venta. **Cash collected**, más ancho: ROAS (cash ÷ gasto), ROI y ticket promedio (cash ÷ ventas).
  - ROI = (cash × (1 − comisiones) − gasto) ÷ gasto. Las comisiones de Setting son 10% closing y 8% setting (`commission_service.CLOSER_RATE` y `SETTER_RATE`, que ahora manda `/setting/analizar`). Workshop, cuando tenga su ROI, descuenta solo closing.
  - El aura va en los tres tiles con los colores de sus datos, calibrada como la tarjeta de foco del sistema (manchas del 46%, blur 46 px, 12/15/17/19 s, opacidad .55 × .5). Va también en los temas que apagan el humo; quieta con movimiento reducido; `multiply` en el tema claro.
  - Dock (en todas las pantallas con dock): un velo detrás de las islas desvanece lo que scrollea antes de llegar al dock. Un botón a la derecha lo esconde; queda un botón chico abajo a la derecha para traerlo. Se recuerda en el navegador (`ventanas/dockOculto.js`).
- **Qué se pierde:** el tile de % cualificados y el de costo por venta por separado; el gasto y el costo por entrante como fichas (el gasto sigue en el sello y en el cuadre). El aura ya no respeta el «sin humo» del tema en estos tiles.
- **Consecuencias:** las tasas de comisión quedan en un solo lugar del backend; si cambian, el ROI cambia solo.

## ADR-W508 · Setting › Dashboard: una fila por tile, sin sellos y ROI en veces

- **Fecha:** 10/12/2026 · **Estado:** aceptada (corrige ADR-W507)
- **Contexto:** a Mario los tiles de W507 le quedaron cargados: En Work y Sin flujo no le sirven, los sellos «Validado» se ven feos y las fichas ocupaban dos filas.
- **Decisión:** Conversaciones lleva solo Cualificados y % cualificados; Costo por cualificado, por agenda y por venta; Cash collected, ROAS, ROI y Ticket. Una fila de fichas por tile y sin sellos. El ROI va en veces como el ROAS (1.9x: lo que queda después de comisiones y gasto, sobre el gasto) y los rótulos van cortos («ROI», «Ticket»); el detalle, al pasar el mouse.
- **Qué se pierde:** En Work, Sin flujo y el % de los setters en el tile (el de setters queda al pasar el mouse por % cualificados; la comparación entera, en «¿Coincide con Meta?»).

## ADR-W509 · La venta etiqueta en Ágora al closer, al setter, al triage y a la dirección comercial

- **Fecha:** 10/12/2026 · **Estado:** aceptada (Academia ADR-337)
- **Contexto:** la venta solo etiquetaba en Ágora a quien tenía Discord cargado: las menciones salían de los `<@id>` del texto. Andrés Aguilar (closer) y Kerwin (dirección comercial) no tienen Discord, así que no les llegaba. Mario pidió que llegue a closer, setter y a la dirección comercial.
- **Decisión:** `Aviso` lleva `correos` (las cuentas a etiquetar) y `para_academia` los manda como `menciones`; `academia.armar` los junta con los del texto, sin repetir y hasta 10. La venta etiqueta a closer, setter, triage y a todos los usuarios activos con rol `director_comercial`.
- **Qué se pierde:** nada. Discord sigue igual.
## ADR-W510 · El ojo de los tiles, arriba a la derecha y con movimiento; Inversión en Cash collected

- **Fecha:** 10/12/2026 · **Estado:** aceptada
- **Contexto:** el botón para ver los registros de cada tile quedaba abajo a la izquierda, solo, y ocupaba una fila. Mario lo quiere arriba a la derecha y mejor diseñado, en todos los tiles. En Cash collected sobraba lugar para la inversión.
- **Decisión:**
  - `Tile` (todas las pantallas que lo usan) lleva el ojo en la cabecera, a la derecha, junto al delta si hay. Tenue en reposo; al pasar por la tarjeta se enciende y la pupila mira; al pasar por él parpadea, se pinta de marca y suelta un anillo. El mismo estilo va en el ojo de los tiles de Marketing (`.mk-kpi-ver`). `kpiOjo.css`.
  - Setting › Cash collected suma **Inversión** (el gasto de Setting; abre el gasto por anuncio) antes de ROAS, ROI y Ticket.
- **Qué se pierde:** la fila de abajo del tile solo queda para «Profundizar» y «antes», donde los hay.

## ADR-W511 · Los rituals y bloqueos de Leadership ocupan aunque la persona no haya cargado su horario allá
- **Fecha:** 10/12/2026 · **Estado:** implementada · **Subsistema:** Agendas 2.0 (`agendas_v2/leadership.py`). Pedido de Mario («a Dari se le siguen agendando las sesiones sobre los meetings»). Del lado de Leadership, su ADR-051. Sigue a ADR-W133.
- **Contexto:** `leadership.franjas` devolvía vacío si la persona no tenía `definida` la foto (su horario semanal cargado en Leadership). Solo 1 de 8 lo tiene, así que las reuniones del equipo no ocupaban a casi nadie. Dari tiene sus reuniones (Contactos, Resultados, Edu) como rituals, pero su Google es el de team@ y «🎥 Team Meetings» no está en sus calendarios de conflicto: el 10/12 a las 17:30 se le agendó una diagnóstica encima de «Contactos».
- **Decisión:** los bloqueos y los rituals de la foto cuentan como ocupado siempre, para las diagnósticas de Thalamus y para las sesiones de la Academia. `definida` sigue decidiendo solo si el horario de Leadership reemplaza al de Thalamus o al que manda la Academia.
- **Qué se pierde:** nada: lo que ahora ocupa son reuniones a las que la persona está invitada.
- **Consecuencias:** sin migraciones. A quien tenga rituals en Leadership se le dejan de ofrecer esos horarios.

## ADR-W512 · Dock oculto a pantalla completa, asa para traerlo y avatar en cuadrado redondeado

- **Fecha:** 10/12/2026 · **Estado:** aceptada (sigue a ADR-W507)
- **Contexto:** con el dock oculto, Ágora y las pantallas seguían dejando libre la franja de abajo (≈110 px vacíos). El botón para traerlo era un cuadrado suelto en la esquina, el de ocultarlo un ícono de panel poco claro, y la foto del avatar salía cuadrada al lado del isotipo de Ágora. Mario: «cuando oculto el dock, que la pantalla se vea al completo».
- **Decisión:**
  - `dockOculto.js` marca `html.dock-oculto`. En escritorio, Ágora (`.chats-panel`) baja hasta 30 px del borde y las pantallas `.ws-pagina` reducen `--ws-dock` a 8 px, con transición.
  - Ocultar: flechas dobles al final de la isla derecha, con una rayita que las separa; al pasar el mouse bajan y laten. Tip: «Ocultar el dock · pantalla completa».
  - Traerlo: un asa centrada en el borde de abajo (rayita de 64 px con el degradado de marca que corre); al acercarse se abre en una pastilla con la flecha y «Dock».
  - La foto del avatar en el dock va en cuadrado redondeado (12 px), como el isotipo de Ágora.
- **Qué se pierde:** el botón de la esquina.

## ADR-W513 · El reporte de llamada llega a Ágora con todos sus datos

- **Fecha:** 10/12/2026 · **Estado:** aceptada (Academia ADR-338)
- **Contexto:** el reporte de llamada (y el seguimiento hecho) mandaba a Ágora solo el embed de texto, y la Academia lo dibujaba con la tarjeta genérica. Etiquetaba solo a quien tenía Discord.
- **Decisión:** `reporte_llamada.para_academia(d)` arma `reporte` con lo de la imagen (resultado, tono, puntualidad, segmento, lo que sigue, 1ª/2ª llamada, fuente, closer, examen, inversión, marcas y filas) y lo manda como `academia`; etiqueta por cuenta al closer y al setter. La Academia lo dibuja con `x-chat.reporte-card`.
- **Qué se pierde:** nada. Discord sigue igual.

## ADR-W514 · El reporte de llamada etiqueta sólo a quien lo hizo

- **Fecha:** 10/12/2026 · **Estado:** aceptada (reemplaza las menciones de ADR-W513)
- **Contexto:** con ADR-W513 cada reporte etiquetaba al closer y al setter. Mario pidió que llegue sólo a quien reporta, sin sumar a la dirección comercial.
- **Decisión:** `datos_del_reporte` toma la mención (Discord) y el correo (Ágora) del usuario que reportó, y nadie más. Las ventas siguen etiquetando a closer, setter, triage y dirección (ADR-W509).
- **Qué se pierde:** el setter ya no recibe aviso de cada reporte de sus agendas.

## ADR-W515 · El reporte del día llega a Ágora con sus números

- **Fecha:** 10/12/2026 · Academia ADR-343.
- **Contexto:** en Ágora el reporte del día de closer y de setter era sólo el texto de Discord (nombre y fecha); los números quedaban en la imagen.
- **Decisión:** `post_reporte` acepta `academia` (la tarjeta ya armada, no va a Discord). `discord_avisos/reporte_diario.py` la arma: `closer(_prepare_report_data)` y `setter(stat)` (v1 y v2, vía `setter_reporte_v2.leer`), con los textos ya escritos. Lo llaman `_trigger_closer_report_discord`, `_trigger_setter_report_webhook` y `_enviar_reporte_v2`.
- **Nunca frena el reporte:** si no se arma, Ágora usa la tarjeta del texto.

## ADR-W516 · Analizar usa la ventana «Filtros» de Mi cartera

- **Fecha:** 11/12/2026 · Pedido de Mario (dirección comercial y closers).
- **Contexto:** Analizar tenía dos sistemas: la píldora «Filtros» con un panel en columnas y una segunda fila con los filtros guardados, la copia de motivos, «54 de 54 agendas · Revisar suma N de triage» y «Ver en Revisar». Mi cartera ya tenía una ventana mejor (ADR-W424).
- **Decisión:** la píldora «Filtros» de Analizar abre `FiltroCompleto`, la misma ventana: lo puesto con su X, cumple / no cumple, las facetas agrupadas (la llamada, el lead, el equipo) y los guardados al costado. En Analizar no lleva «Qué mostrar» ni buscador (`chips` y `setQuery` opcionales). Se borra `FiltroAnalizar` y con él la segunda fila; la copia de motivos para IA pasa al pie de la ventana, como acción terciaria (`accionesPie`). Vale para la dirección y para el closer (los guardados ahora también los tiene el closer).
- **También:** en celular la ventana se desbordaba y «Guardados» se encimaba con las condiciones (también en Mi cartera): columna `minmax(0,1fr)` y filas a su contenido.
- **Qué se pierde:** la cuenta «N de M agendas» y el salto «Ver en Revisar» desde Analizar; el pie de la ventana dice «Ver N agendas».


## ADR-W517 · Puente con Academy: de Work a Academy y de vuelta, con la misma persona

- **Fecha:** 11/12/2026 · Pedido de Mario · Academia ADR-355.
- **Contexto:** las cuentas de Work y de Academy son la misma persona por el correo, pero no había cómo pasar de una a otra sin volver a entrar. Simulando a un closer en Work, Mario quería ver su vista de Academy. Y el Portal simulando solo decía «Estás simulando a X.», chico.
- **Decisión:** tarjeta **Academy** («Otra app») en el Portal, para todos y también simulando. `GET /api/academy/entrar` le pide a la Academia (`POST /puente/entrada`, con ACADEMY_API_TOKEN) una URL firmada de un solo uso con el correo real y, simulando, el del simulado (`como`): allá entra con la cuenta real y simula a esa persona si puede (el equipo solo lo simula un admin). La vuelta: la tarjeta **Work** del Portal de Academy pide `POST /api/external/academy/puente` (ACADEMY_INBOUND_API_TOKEN) y recibe `/login?pase=…`, un token `purpose: puente` de 60 s que `POST /api/auth/puente` canjea una sola vez (el jti queda en `intentos_limitados`); con `como`, la sesión queda simulando con las reglas de `/auth/impersonate`. Si no se puede simular, entra con la cuenta propia.
- **Portal simulando:** el saludo chico arriba y el nombre completo grande, y una píldora «Simulando» con la máscara abajo a la izquierda (en vez del texto).
- **Qué se pierde:** nada. Sin secretos nuevos: usa los dos tokens que Work y Academy ya tienen.

## ADR-W518 · Reuniones con Learnito: lo que sale de cada reunión, a Leadership y al chat

- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** Reuniones con Learnito (`app/services/reuniones_learnito/`, herramienta `ventanas/herramientas/reuniones/`, modelo en `docs/MODELO/REUNIONES.md`). Pedido de Santi. En par con Academia ADR-366 (tarjeta de Learnito en el chat, detección de Looms) y Leadership ADR-053 (origen de reunión, descartar del Inbox). Mockups: `docs/mockups/analisis-reuniones/`.
- **Contexto:** la Academia analiza las conversaciones de sus sesiones grupales; en Work las notas de Gemini de las reuniones del equipo ya llegaban a `meeting_notes`, pero lo que se decidía se perdía: tareas sin dueño, preguntas que quedaban colgadas, lo mismo repetido reunión tras reunión. Los Looms del chat tampoco se convertían en nada.
- **Decisión:**
  - Learnito lee cada reunión del equipo (y cada Loom público con transcripción que se pega en el chat) y guarda lo que salió en `meeting_notes.analysis`, sin tabla nueva. El Loom es una fila más (`drive_file_id 'loom:<id>'`), afuera de todo lo de Drive.
  - Las tareas se crean en Leadership (pedido si las pide otro), con la reunión de origen y la cita. Work no gestiona tareas.
  - Si es grupal (o un Loom), una tarjeta de sistema va al chat: centrada, un bloque por persona (lo tuyo abierto, lo de otros en una línea), etiquetando a cada uno; tareas, preguntas (de quién es, qué se quiso decir, qué quedó colgado) y avisos, con estado abierta/respondida/a la próxima. Las 1:1 quedan como propuestas para revisar.
  - La herramienta Reuniones audita: lo que salió, pendientes por persona y el canal de cada serie. Filtros que se aplican al momento.
  - Solo se leen las reuniones desde la primera vuelta (`desde`): las ~810 notas viejas no.
- **Qué se pierde:** nada; los Looms privados o sin transcripción quedan afuera (Learnito lo dice en el chat).
- **Consecuencias:** migración `b5d1e7a3c9f2` (dos columnas). Costo de IA por reunión (feature `reuniones_learnito`). Sin «Aceptar» en la tarjeta: Leadership no lo expone.

## ADR-W519 · Aceptar desde la tarjeta de Learnito

- **Fecha:** 11/12/2026 · **Estado:** implementada (sigue a ADR-W518; Leadership ADR-054) · **Subsistema:** Reuniones con Learnito (`reuniones_learnito/acciones.py`, `tarjeta.py`, `leadership.py`; herramienta `Detalle.jsx`).
- **Contexto:** con ADR-W518 la tarjeta mostraba «Sin aceptar» en los pedidos, pero no había cómo aceptarlos sin abrir Leadership: Leadership no lo exponía.
- **Decisión:** Leadership suma `POST /rapido/inbox/{id}/aceptar` y `aceptar` en el `puede` del seguimiento. Work ofrece `aceptar` en las tareas `sin_aceptar` de quien mira (en el chat y en la herramienta); al aceptarla pasa a por definir o, si su borrador estaba completo, a definida. Quien la pidió recibe el aviso en Leadership.
- **Qué se pierde:** nada. Lo que le falte al borrador se sigue definiendo en Leadership.
- **Consecuencias:** sin migraciones. Hay que subir Leadership antes que Work o el botón da error.

## ADR-W520 · Setting › Change: una cifra por vez, con filtros y el aporte de cada grupo

- **Fecha:** 11/12/2026 · **Estado:** implementada (sigue a ADR-W502) · **Subsistema:** Marketing › Setting › Change (`setting_cambio_service.vista`, `setting-cambio/CambioSetting.jsx`, `cuentas.js`).
- **Contexto:** Mario veía seis tarjetas chicas a la vez, con Vista y Capas en pestañas, y solo podía cortar por Lead magnet / Direct sale. El % de cualificación venía cayendo y no tenía cómo saber por qué: quería ver una cifra en grande y filtrarla por campaña, conjunto, creativo y palabra clave.
- **Decisión:**
  - Una cifra por vez, en grande (300 px). Arriba, desplegables: **Cifra**, **Vista** (barras, curva, mapa) y **Capas** (comparar, picos y caídas, tendencia, reparto; varias a la vez), y «Contra» cuando hay período y semana anterior.
  - Fila **Filtrar**: funnel, campaña, conjunto, creativo y palabra clave, desplegables de varias opciones. Cada uno muestra lo que dejan los otros filtros, de más a menos volumen, con la cifra de cada opción al lado.
  - Tarjeta **Aporte al cambio**: abre la cifra por la dimensión elegida y dice cuánto sumó o restó cada grupo contra la referencia (los mismos días), con una barra que sale del centro. En una tasa el aporte es su numerador sobre el denominador del total, así cuenta nivel y peso y los aportes suman el cambio exacto. Tocar un grupo lo filtra. Ordena por aporte, valor o volumen.
  - La cifra de arriba de una tasa es la del período (cualificados / entrantes), no el promedio de las tasas diarias; abajo dice la cuenta («304 cualificados / 854 entrantes»). Los costos bajan cuando mejoran: su chip se pinta al revés.
  - El backend manda **unidades** (palabra × anuncio de Meta) con siete sumas por día en el período, el anterior y la semana anterior; la pantalla filtra y calcula. Gasto y resultados de Meta son del anuncio exacto. Entrantes, cualificados, agendas y ventas van al anuncio del que vino el DM (`anuncios_atribucion_service.anuncios_por_persona`, nuevo) y, si no se sabe, al anuncio principal de su palabra (el que más gastó), como el conjunto en la tabla de palabras.
- **Qué se pierde:** el detalle de un día al tocar su chip de pico o caída y la capa «Palabras» (la reemplaza «Reparto», que sigue al «Por» de abajo). El corte por campaña, conjunto o creativo de los leads sin anuncio guardado es el de su anuncio principal, no el real.

## ADR-W521 · Learnito: reuniones de a dos, alias de dominio, cuentas en Leadership y Sonnet 5.5

- **Fecha:** 11/12/2026 · **Estado:** implementada (sigue a ADR-W518; Leadership ADR-055) · **Subsistema:** Reuniones con Learnito (`procesar.es_grupal`, `equipo.py`, `lectura.py`) y comprobantes (`comprobantes/lector.py`).
- **Contexto:** al pasar las reuniones de la semana por Learnito, ninguna se leyó: Sonnet 5.5 responde 400 a `tool_choice` forzado (al lector de comprobantes le pasaba lo mismo). Arreglado eso, Ventas se cortó en 6000 tokens de salida (el thinking adaptativo gasta del mismo tope) y salió sin tareas. Contactos, Ventas y Marketing salieron como 1:1: Mario figura como `@neurocogniciones.com` en el calendario y como `@thelearnation.com` en Leadership, y Ventas y Marketing son de a dos. Andrés Aguilar está en Work pero no en Leadership.
- **Decisión:**
  - `tool_choice: auto` y el prompt pide llamar a la herramienta (lectura de reuniones y de comprobantes). Tope de salida de la lectura: 16000.
  - Grupal desde **dos** del equipo: las tareas de una reunión de a dos también van a Leadership y al chat. Las 1:1 con alguien de afuera siguen como propuestas.
  - `@thelearnation.com` y `@neurocogniciones.com` con la misma parte local son la misma persona.
  - Un invitado que es usuario activo de Work y no está en Leadership se consulta a su nombre: Leadership le abre la cuenta (ADR-055). Los invitados de afuera nunca se consultan.
- **Qué se pierde:** las sesiones 1 a 1 del equipo (Sesión con Belu) también publican su tarjeta.
- **Consecuencias:** costo medido: 0,03 a 0,09 USD por reunión. Hay que subir Leadership antes que Work o la cuenta nueva da 404 (la tarea queda sin dueño, no se rompe nada).

## ADR-W522 · Broadcast de WhatsApp sobre cualquier cosa: a quién, quién contesta y flujo, paso a paso
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** WhatsApp propio (`app/models/whatsapp_broadcast.py`, `app/whatsapp/broadcasts.py`, `fuentes.py`, `broadcast_flujo.py`, `api_broadcasts.py`; cambios en `envios.py`, `entrantes.py`, `flujos.py`, `plantilla_en_chat.py`, `app/automatizaciones/bandeja_broadcast.py`) y la herramienta «Broadcast de WhatsApp», abierta a quien usa el del taller (Dari, triage) (`ventanas/herramientas/broadcastWa/`: `Hub`, `Asistente`, `Paso*`, `Fuentes`, `useBroadcasts`, `broadcasts.css`). Mockup: `docs/mockups/broadcast-general/` (y `broadcast-taller-ruta/`, el mismo patrón sobre el del taller). Reemplaza la pantalla de ADR-W229.
- **Contexto:** el broadcast a mano (ADR-W229) era un CSV, una plantilla y «mandar a los próximos N», con la regla de que un número recibe una sola vez y las respuestas siempre al setter. Santi pidió un broadcast sobre cualquier cosa: que se elija quién contesta (setting o triage), que la audiencia salga de un CSV, de una lista vieja o de categorías de la Academia (estudiantes activos e inactivos), que se le asocie un flujo, y que se vea con el patrón nuevo de Estudiar de la Academia (V1 · Ruta).
- **Decisión:**
  - Un broadcast es una `WaBroadcast` (tabla nueva `wa_broadcasts`): nombre (la etiqueta de su audiencia, como en el taller), lote, `contesta` (setting · triage), `flujo_id`, plantillas, descartes, el registro de cargas y `programado_para`. Los envíos siguen en `wa_envios` con `lote` = el del broadcast.
  - **A quién:** sumar reusa la audiencia del taller (crea los contactos `wa:` sin setter y les pone la etiqueta). Fuentes: un CSV; una lista vieja (a quién le salió un broadcast de la herramienta, uno de taller o uno a mano de antes, en el último año, con todos, solo los que contestaron o los que no); la Academia por las suscripciones de Work: activos (todos o les vence en 30 días) e inactivos (todos, venció hace menos de 3 meses, de 3 a 12 o más de un año).
  - **A quién no:** los que agendaron, los que compraron, los estudiantes activos y los que recibieron cualquier mensaje en los últimos 7 días, cada uno se apaga. Las bajas y los números del equipo, siempre. Reemplaza «un número va una sola vez» para esta herramienta.
  - **Mandar:** deja una fila pendiente por persona; las que ya estaban en el lote no se repiten (se puede sumar gente y mandar a los nuevos). El reloj del motor las manda de 9 a 21 h de Argentina, no antes de `programado_para`, y con el tope de 24 h del número: lo que no entra hoy sale los días siguientes. La cola de un broadcast no reserva lugar del tope: los recordatorios de un taller salen primero.
  - La plantilla entra al chat al salir y el contacto queda marcado con el broadcast (como el taller, ADR-W369): en el Inbox, WhatsApp › Broadcast lo lista desde que se manda, con Todos · Contestaron · Sin contestar.
  - **Quién contesta:** al responder, un contacto sin dueño va al setter con menos WhatsApp nuevos en 24 h o, si el broadcast contesta triage, a la persona de triage con menos (si no hay triage activo, al setter).
  - **Flujo:** con flujo publicado, la primera respuesta lo arranca, una sola vez por persona y broadcast. La plantilla hace de primer mensaje: si el botón tocado está, con el mismo texto, en el primer mensaje del flujo, sigue desde ese botón; si no, arranca desde el inicio. El flujo gana sobre las respuestas por botón de la plantilla (`respuestas.py`), que siguen para los broadcasts sin flujo.
  - **Pantalla:** «Broadcast de WhatsApp» pasa a pantalla completa: «Tus broadcasts» (el nuevo y los últimos con cómo les fue) y un asistente de seis pasos con la ruta a la izquierda (cada paso con lo decidido) y a cuántos les llega con el tope del día: qué es, a quién, a quién no, el mensaje (plantillas aprobadas por etiqueta, varias al azar, ahora o programado), quién contesta y el flujo, y revisar y mandar (cuántos salen cada día; después, cómo va, «Frenar», «Mandar a los nuevos» y «Ver en el Inbox»). Plantillas y los envíos a mano de antes quedan en sus vistas.
- **Qué se pierde:** el «mandar a los próximos N» de un CSV (la cola se reparte sola por días) y la regla de una sola vez por número en esta herramienta (queda la de 7 días). Del mockup no se hicieron el filtro por uso de la Academia (entró o no en los últimos 14 días: ese dato no llega a Work) ni «Learnito contesta primero». El nombre no cambia después de sumar gente. Un contacto que ya tenía dueño lo conserva aunque el broadcast conteste triage. El historial de envíos a mano pasa a leerse con el mismo permiso; mandar o frenar uno viejo sigue siendo de admin.
- **Consecuencias:** migración `c3e5a7b9d1f4` (crea `wa_broadcasts`, idempotente). Los endpoints viejos de `/api/whatsapp/envios` quedan para el historial; la pantalla ya no los usa para mandar.

## ADR-W523 · Setting › Dashboard: «Desde la agenda», las cifras de Closing por palabra clave
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** Marketing › Setting (`app/services/setting_cierre_service.py`, `GET /api/marketing/anuncios/setting/cierre`; `setting-analizar/Cierre.jsx`, `cierre.css`, `PanelesLectura.jsx` › `Paises`).
- **Contexto:** Mario pidió ver en Setting lo que Closing tiene y Marketing no: show up, presentación, tomadores de decisión, close rate y ticket, pero por palabra clave, y qué parte del cash deja cada país.
- **Decisión:**
  - Se cuentan las personas que agendaron por Setting en el período (fecha de alta, como el resto de Setting) con la palabra que las trajo (`anuncios_service._agendas`). De cada una se miran sus llamadas desde el inicio del período con las mismas filas que Closing (`ComercialService.filas_de_citas`), sin descartadas y una vez por persona: base del show up (alguna ya pasó), asistió, presentó, decisor (`with_decision_maker`, sobre las que el closer respondió), cierre (venta) y seña.
  - Ticket y cash, los de Setting (`new_cash` ÷ ventas, neto).
  - Pantalla: una fila de tiles con el diseño de Closing (Show up, Presentación, Close rate, con sus fichas) y el panel «Desde la agenda, por palabra clave»: Ranking (una cifra por vez, la marca de Setting entero, verde arriba y rojo abajo, las de poca base al final y en gris) o Tabla (todas las tasas coloreadas contra Setting, ventas, cash y % del cash).
  - «Por país» suma la vista Cash: cash, % del total, ventas y ticket por país, de todas las palabras o de una.
  - Se pide aparte para no demorar los paneles de arriba.

## ADR-W524 · La foto de la cuenta de Work pasa a la Academia
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** `app/api/puente_academia.py` › `mandar_foto`; `PUT /api/auth/me/foto`, `GET /api/chat/entrada`, `GET /api/academy/entrar`. En la Academia, su ADR-370 (`POST /api/v1/puente/foto`).
- **Contexto:** Mario aparecía en la lista de conectados del Ágora con otra foto: el chat es de la Academia y usa la foto de allá, no la de su cuenta de Work.
- **Decisión:** la foto de la cuenta (`servicio.foto_de`) se manda a la Academia al cambiarla, al abrir el Ágora y al entrar a Academy por el puente, en segundo plano (si falla, no frena nada). Sin foto en Work no se manda.

## ADR-W525 · Setting › Change: comparar varios uno debajo del otro y leer cada día con el mouse
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** Marketing › Setting › Change (`setting-cambio/Comparar.jsx`, `Lupa.jsx`, `CambioSetting.jsx`, `cambio.css`). Sigue a ADR-W520.
- **Contexto:** Mario quería comparar varias palabras, campañas o creativos a la vez, uno debajo del otro, y al pasar el mouse ver qué día sube, qué día baja y la tendencia.
- **Decisión:**
  - **Lupa** en el gráfico grande (Barras y Curva): una línea guía en el día bajo el mouse y su detalle: la cifra, la cuenta del día en las tasas (cualificados / entrantes), contra el día anterior, contra la referencia del mismo día, mejor o peor día del período y la tendencia (pendiente de los últimos cinco días: más de 4% por día, o de 1 punto en un %, es subiendo o bajando).
  - **Comparar**, entre el gráfico y el aporte: por funnel, campaña, conjunto, creativo o palabra (las cuatro de más volumen al entrar, hasta ocho), cada uno con su curva y su referencia punteada, en la misma escala o en la propia. El mouse mueve el mismo día en todas y cada una dice su cifra de ese día y si venía subiendo o bajando. Respeta los filtros de arriba. Se recuerdan la dimensión y la escala.

## ADR-W526 · Marketing › Workshop › Broadcasts: leer lo que se mandó a cada taller
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** Marketing › Workshop (`taller.historial`, `GET /api/whatsapp/talleres/historial`; `workshop/broadcasts/BroadcastsWorkshop.jsx`, `broadcasts.css`) y la herramienta Workshop (pestaña Broadcasts).
- **Contexto:** desde el asistente paso a paso (ADR-W475), el broadcast de un taller ya no tiene historial: para leer lo que se mandó había que entrar al flujo de cada taller. Mario pidió un lugar donde ver los broadcasts para leerlos.
- **Decisión:**
  - Vista nueva «Broadcasts» en Marketing › Workshop, al lado de New Workshop, sin Filtro de período. También la ve el rol `workshop` y está como pestaña en la herramienta Workshop.
  - A la izquierda, los talleres con broadcast de los últimos 6 meses (hasta 40), con un punto por mensaje del color de su estado y los envíos. De entrada se elige el último que ya mandó algo.
  - A la derecha, los mensajes del taller en orden sobre una línea de tiempo: cuándo salió (o sale), el texto como llegó (plantilla con sus variables puestas, el nombre marcado), botones, a quién, envíos y las barras Leyó y Contestó. «Números» abre la tabla de cada persona (la del historial de «Broadcast de WhatsApp», con su CSV).
  - Solo lee: el endpoint no crea planes ni calcula audiencias. Editar sigue en «Abrir el broadcast».

## ADR-W527 · Ágora sin marco
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** `frontend/src/ventanas/chats/chats.css` (`.chats-marco`). En la Academia, su ADR-371.
- **Contexto:** Mario: en el Ágora se veía un recuadro (el marco del chat) con los tres paneles adentro, «un recuadro dentro de otro recuadro».
- **Decisión:** el marco no lleva borde, esquinas, sombra ni fondo; el chat tampoco pinta el suyo y sus tres paneles toman el tono oscuro del marco. El marco declara el mismo modo de color que el chat (oscuro, o claro con Work claro): con `normal` contra el oscuro del chat el navegador pintaba un gris opaco (#121212) y se veía un rectángulo detrás de las esquinas.
- **Corrección (mismo día, Mario: «el azul del dock, tipo aura, tipo glass, a toda la pantalla»):** detrás del chat, el aura del dock a toda la pantalla (`.chats-humo`: cuatro nubes de marca en degradé radial que se mueven con `transform`; quietas con efectos bajos o menos movimiento) sobre el azul de la página; los paneles del chat son de vidrio y la dejan ver.
## ADR-W528 · El sonido del Ágora se elige, y es distinto si te etiquetan
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** Chat (`ventanas/chats/sonidoChat.js`, `usePresencia.js`). En la Academia, su ADR-372.
- **Contexto:** Mario quería elegir entre varios sonidos y distinguir cuando lo etiquetan de cuando no.
- **Decisión:** la elección vive en Qué suena del Ágora (Academia, también dentro de Work). La bandeja trae `tono`, las notas del sonido elegido para el mensaje que suena, y Work las toca. Si la Academia no manda `tono`, suena el de antes.

## ADR-W529 · Broadcast: estudiantes filtrados por actividad y programa
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** WhatsApp propio (`app/whatsapp/fuentes.py`, `broadcasts.filas_de`, `api_broadcasts`) y la fuente «Academia» de la herramienta de broadcast (`broadcastWa/Fuentes.jsx`). En la Academia, su ADR-373 (`GET /api/v1/whatsapp/audiencia`). Pedido de Santi.
- **Contexto:** para el estreno de la plataforma (12/12) hacía falta mandar a estudiantes según cuánto usan la plataforma (los que se enfrían o están en rescate) o según su programa. La fuente «Academia» de ADR-W522 solo distinguía activos e inactivos por la fecha de vencimiento.
- **Decisión:** quién es activo o inactivo lo sigue decidiendo Work con sus suscripciones. Encima, dos filtros de opción múltiple que se leen de la Academia en el momento (caché de 5 min): **Actividad** (las franjas del Pulso: Activo, Se enfría, Rescate, Perdido, Sin actividad) y **Programa** (para los activos, el vigente; para los inactivos, los que tuvo). Se cruza por mail y, si no, por los últimos 8 dígitos del teléfono. La pantalla recibe cada persona sin datos personales (filtros que cumple, franja, programas) y cuenta cualquier combinación; el servidor vuelve a filtrar al sumar. El origen de la carga dice los filtros («Academia · Estudiantes activos · Se enfría, Rescate»).
- **Qué se pierde:** si la Academia no responde, esos filtros no aparecen y sumar con ellos falla (sin ellos se puede sumar igual). Un estudiante que no se encuentra en la Academia por mail ni teléfono no entra en ningún filtro de actividad ni de programa.

## ADR-W530 · WhatsApp: a quien Meta no le entrega no se le vuelve a mandar
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** WhatsApp propio (`audiencia.no_entrega`, `audiencia.filtrar` del taller, `broadcasts._filtrar`; `PasoAfuera` y `PasoDescartar`). Pedido de Santi.
- **Contexto:** del broadcast del estreno de la plataforma (11/12), Meta frenó 22 de 97. Lo hace por número: 131049 (recibió demasiado marketing), 131026 (no recibe: sin WhatsApp o nos bloqueó) y 130472 (está en un experimento de Meta sin marketing). Volver a mandarles gasta el envío y el lugar en la cola.
- **Decisión:** los números cuyo último fallo es uno de esos códigos quedan afuera de todo broadcast y de todo paso de taller, siempre, como las bajas: «WhatsApp no les entrega». 131026, para siempre; 131049 y 130472, 30 días (Meta los suelta). Si después algo les llega (entregado, leído o respondido), vuelven. Se calcula de los envíos, sin etiqueta. El 131042 (problema de pago de la cuenta) no cuenta: no es de la persona.
- **Qué se pierde:** alguien que Meta frenó por 131049 y se liberaría antes de 30 días queda afuera ese tiempo.

## ADR-W531 · Canal Reuniones: cada uno ve solo las reuniones donde estuvo
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** Reuniones con Learnito (`reuniones_learnito/chat.publicar_tarjeta` con `audiencia`, `procesar.avisar`, `config.CANAL_REUNIONES`; se quitó Reuniones › Canales: `Canales.jsx` y `/api/reuniones-learnito/canales`). En la Academia, su ADR-377. Sigue a ADR-W518. Pedido de Santi.
- **Contexto:** la tarjeta de cada reunión iba al canal elegido para su serie (por defecto Equipo) y la veía todo ese canal, aunque la reunión fuera de dos o tres personas.
- **Decisión:** las reuniones de Meet van todas a un canal nuevo del chat, **Reuniones**, con `audiencia` = los presentes del equipo; la Academia muestra cada tarjeta solo a ellos, y los recordatorios de Learnito (respuestas a la tarjeta) heredan lo mismo. En el canal se escribe solo respondiendo a una reunión. El Loom no cambia: se responde donde se pegó y lo ve ese canal. Como ya no hay canal por serie, se quitó la vista Canales de la herramienta.
- **Qué se pierde:** elegir otro canal para una serie (por ejemplo, Desarrollo para la de devs). Admin y operador no ven en el chat las reuniones donde no estuvieron; las siguen viendo todas en la herramienta Reuniones. Las tarjetas que ya salieron a Equipo quedan ahí.
## ADR-W532 · El número del Ágora, cada 5 segundos
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** `frontend/src/ventanas/chats/usePresencia.js` (`BANDEJA_VISIBLE_MS`). En la Academia, su ADR-376 (Notificaciones en el Ágora).
- **Contexto:** Mario: el Ágora del dock decía 2 y adentro no aparecía nada; «que aparezca más rápido».
- **Decisión:** con la pantalla a la vista, la bandeja se pide cada 5 s (antes 15). El número cuenta lo mismo que la campana nueva del Ágora (sin Archivo).

## ADR-W533 · Reuniones: las tareas se asignan solas; quien la tiene la delega o la elimina
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** Reuniones con Learnito (`procesar.asignar`, `asignar_pendientes`, `canal_de`; `acciones.delegar`, `eliminar`; `tarjeta.delegables`; `leadership.ajustar_tarea`; la herramienta, `Detalle.jsx`). En la Academia, su ADR-378 (la tarjeta con lo tuyo y la ventana de los demás; las tarjetas viejas mudadas a Reuniones). Sigue a ADR-W519 y ADR-W531. Pedido de Santi.
- **Contexto:** cada pedido que salía de una reunión quedaba «sin aceptar» hasta que la persona tocaba Aceptar; y para sacarse una tarea había solo «No es mía», que abría una pregunta. La tarjeta mostraba lo de todos.
- **Decisión:** apenas Learnito crea el pedido en Leadership, lo acepta a nombre de quien la hace: queda en su Leadership sin que haga nada. En la tarjeta y en la herramienta, quien la tiene tiene **Hecha**, **Delegar** (a alguien de la reunión: se descarta la suya y se crea el pedido para el otro, también asignado solo; si ya era tarea, Leadership la reasigna) y **Eliminar** (descarta la captura). Los pedidos de antes que seguían sin aceptar se aceptaron una vez (`asignar_pendientes`). Los recordatorios de las reuniones viejas van a Reuniones, donde se mudaron sus tarjetas.
- **Qué se pierde:** decidir si se toma o no un pedido antes de que entre a tu Leadership (ahora entra y, si no va, se elimina o se delega). «No es mía» con la pregunta de quién es ya no está en la tarjeta. Lo ya definido como project se delega y lo ya definido se elimina desde Leadership.

## ADR-W534 · Reuniones: la tarea se gestiona desde la tarjeta como en Leadership
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** Reuniones con Learnito (`acciones._elemento`, `delegar`, `eliminar`, `fecha`, `reabrir`; `leadership.ajustar`, `reabrir`, `eliminar`; `tarjeta` acciones; la herramienta, `Detalle.jsx`). En Leadership, su ADR-056 (eliminar por la API); en la Academia, ADR-379. Sigue a ADR-W533. Pedido de Santi: «tengo que poder gestionarla como si estuviera en Leadership; si quiero eliminarla, sin problema».
- **Contexto:** con ADR-W533, una tarea que ya se había definido en Leadership no se podía eliminar ni (si era project) delegar desde la tarjeta: había que abrir Leadership.
- **Decisión:** quien tiene la tarea la gestiona desde la tarjeta y la herramienta, esté como esté en Leadership: **Hecha**, **Reabrir** (tareas), **Fecha** (o sin fecha), **Delegar** y **Eliminar**. Cada acción refresca primero el estado en Leadership y actúa sobre lo que la tarea es ahí: la captura del Inbox, la tarea o el project. Eliminar una tarea o un project definido lo borra en Leadership, como la web.
- **Qué se pierde:** eliminar ya no frena en lo definido: un project eliminado desde la tarjeta se lleva sus tareas (pide confirmación). Lo demás de Leadership (pasos, Clarity, entrega, Flow) sigue en «Abrir en Leadership».

## ADR-W535 · Inbox: enviado/visto, fecha y quién escribió en la lista, y Configuración › Inbox
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** Inbox (`visto.py`, `IgContacto.lead_vio_en`, `servicio._procesar_fila`, `whatsapp/entrantes._estado`, `api.conversaciones`; `Fila.jsx`, `Feed.jsx`, `lista.css`, `ajustesInbox.js`, `TabInbox.jsx`; `sesion/dockServidor.registrarParte`). Mockup `docs/mockups/inbox-lista-elias`. Pedidos de Elías (#28, #29, #32) y de Santi.
- **Contexto:** los setters no sabían si el lead vio su mensaje; la lista decía «25 nov» sin hora y solo un ícono chico para el bot o el equipo; los chips de la derecha podían dejar el mensaje casi sin leer; y se les había prometido poder sacar elementos de la fila. Meta ya mandaba las lecturas (22 mil de Instagram por semana; los «read» de WhatsApp de mensajes del Inbox se descartaban).
- **Decisión:** `lead_vio_en` por contacto: la lectura de Instagram (todo hasta ese momento) y el «read» de WhatsApp lo mueven solo hacia adelante. Un saliente anterior es **Visto** (✓✓ celeste); si no, **Enviado** (✓). En el chat, los tildes en cada saliente y el texto solo en el último; en la lista, en el último mensaje si es nuestro. La hora de la lista: «14:32», «Ayer 20:30», «25/11 20:30» (el año solo si no es el actual; la fecha completa al pasar el mouse). La vista previa dice «Vos:», «Bot:» o el nombre del compañero; lo del lead va sin prefijo. El mensaje muestra siempre ~30 caracteres: si los íconos no entran, bajan a otra línea. Sección **Inbox** en Configuración (roles con Inbox): letra de la lista Normal/Grande y un interruptor por elemento de la fila (el nombre, el mensaje y los no leídos quedan siempre). Se guarda en la cuenta (parte «inbox» de las preferencias); una parte registrada después de entrar ahora toma lo de la cuenta al registrarse.
- **Qué se pierde:** «Visto» es por conversación, no por mensaje: si el lead leyó, todo lo anterior cuenta como visto. «Entregado» de WhatsApp no se muestra (solo enviado y visto). Lo leído antes de este cambio no se marca: arranca con las lecturas nuevas.
- **Consecuencias:** migración `d4f6b8c0e2a5` (columna `ig_contactos.lead_vio_en`). La lista trae `ultimo_autor` y `lead_vio_en`; el detalle, `contacto.lead_vio_en`.

## ADR-W536 · Inbox: la nota interna avisa en la campanita
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** Inbox (`aviso_nota.py`, `api_trabajo.crear_nota`; `CentroDeAvisos.jsx`, `Composer.jsx`). Pedido de Elías (#36).
- **Contexto:** la «Nota interna» ya dejaba hablar del lead sin que lo vea, pero nadie se enteraba: Elías le escribía a Paula por otro lado.
- **Decisión:** al guardar una nota, aviso tipo `nota` (el de «Notas sobre tus leads», se puede apagar) a quien tiene asignada la conversación, a cada `@usuario` nombrado (sin importar tildes ni mayúsculas) y a quien escribió la nota anterior, para que la respuesta le llegue a quien preguntó. Nunca a quien la escribe. Tocar el aviso abre esa conversación (`/inbox?c=`). La caja dice «@Nombre le avisa».
- **Qué se pierde:** no hay autocompletado de nombres al escribir «@»; se escribe el usuario de Work. Si el aviso falla, la nota se guarda igual (queda en el log).

## ADR-W537 · Stickers en el Ágora
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** chat del equipo (en la Academia, ADR-380). Pedido de Santi; mockup aprobado en la Academia (`.mockups/agora-stickers/`).
- **Contexto:** el Ágora no tenía stickers.
- **Decisión:** se hacen en la Academia, que es donde vive el chat: set fijo de Learnation más los que sube el equipo (tabla `chat_stickers` allá), solo para el equipo, en sus canales y directas. Work no cambia código: la sección Chats muestra el chat de la Academia y los stickers aparecen solos, también para las cuentas solo chat (setters).
- **Qué se pierde:** nada en Work. Los estudiantes no tienen stickers.

## ADR-W538: Las tareas de reunión de cada uno, para «Me piden» de la Academia

- **Fecha:** 2026-12-11 · **Subsistema:** Reuniones con Learnito (`tarjeta.mias`, `GET /api/external/academy/reuniones/mias`). Par de Academia ADR-381.
- **Contexto:** las tareas de reunión se asignan solas (ADR-W533), pero la lista de pendientes del chat («Me piden») solo veía tareas enganchadas a un mensaje; las de reunión no aparecían.
- **Decisión:** endpoint nuevo `GET /reuniones/mias?email=&alias=` → `{tareas: [{nota, reunion, k, titulo, estado, fecha}]}`: las abiertas (sin aceptar, por definir, abierta, vencida) que hace esa persona en las reuniones de los últimos 45 días, con el último estado guardado. La Academia las muestra con la reunión como quien pide.
- **Qué se pierde (nombrado):** no consulta Leadership (sería una llamada por reunión en cada vuelta de la lista): lo cerrado en Leadership sin pasar por la tarjeta tarda en salir hasta que la tarjeta se abre.
- **Consecuencias:** sin migración. Contrato en `docs/MODELO/REUNIONES.md` §5.

## ADR-W539 · Broadcast de WhatsApp v2: la campaña del taller sale sola y los talleres se cargan solos

- **Estado:** implementada (mockup `docs/mockups/broadcast-v2`).
- **Contexto:** cada semana había que armar a mano el broadcast del taller: elegir de la Lista antiguos a quién invitar, cuidar el tope de 250 por día, crear el taller siguiente, copiar el plan y los mensajes del grupo. Dari terminaba haciendo de operadora de la herramienta, y la herramienta mezclaba captación con mensajes a estudiantes.
- **Decisión:**
  - **Campaña del taller** (`WaCampana`, una fila; `WaCampanaTanda`, una por día y taller; `app/whatsapp/campana.py`). Se arma una vez. De lunes a jueves de la semana del taller, a las 9:00 de Argentina, sale una tanda con la invitación (`invitacion_clase_antiguos`, con fecha, hora y grupo del taller). La tanda reparte lo que falta en los días que quedan, sin pasar «Por día» (215). Las filas vencen a las 21:00: lo que no entra en el tope vuelve a la lista al día siguiente. Cada invitado recibe la etiqueta del plan del taller, así le llegan el Opening y los recordatorios. Con el taller siguiente la lista arranca de nuevo.
  - **Afuera de la campaña:** los que ya están en el taller, las bajas, a los que WhatsApp no les entrega, el equipo, alumnos, clientes, los que agendaron en los últimos 30 días, los que escribieron en los últimos 7 (están hablando con un setter) y los que no leyeron sus últimas 3 invitaciones (descansan 30 días). **Orden:** primero los que alguna vez contestaron, después los más nuevos.
  - **Sin link del grupo la tanda no sale**, y la tarjeta del taller lo marca.
  - **«Agendaron» pasa a ser «en los últimos 30 días o con la cita por delante»** en todo descarte (`audiencia.grupos_descartables`, que usan también el broadcast y el plan del taller). Quien agendó antes y no compró vuelve a recibir; quien compró cae en «clientes».
  - **Siempre dos talleres por delante** (`talleres_auto.py`, en la vuelta del motor). Cuando quedan menos, se crea el siguiente una semana después del último, a la misma hora de Argentina y con el mismo Meet. Nace con la copia del plan estándar (programado si se puede) y de los mensajes estándar del grupo. «No hay taller esa semana» lo borra (solo si no salió nada) y anota la fecha en `sin_taller`, para no volver a crearlo. El link del grupo se pega desde la tarjeta (`whatsapp_url_antiguos`, ADR-W460).
  - **Estándar nuevo:** el Opening (`whorkshop_1d`) sale el viernes a las 19:00 a todos los del taller, y después los 13 mensajes de Mario del 12/12, a quien tocó «Darme acceso». La invitación ya no es un paso del plan: la hace la campaña.
  - **La herramienta:** Inicio con dos caminos (Campaña del taller · Mensaje a estudiantes), los próximos talleres con lo que les falta y los últimos envíos. «Mensaje a estudiantes» crea el broadcast con contesta triage y sin descartar alumnos, clientes ni agendados (`categoria: 'estudiantes'`). En «Cómo va», los grupos que dejó cada botón; a los que tocaron uno se les manda un mensaje común mientras su ventana de 24 h siga abierta (`broadcast_grupos.py`). La explicación sale de las pantallas y va a un modal de ayuda («?»).
- **Qué se pierde:** elegir a mano, cada semana, a quién invitar y cuántos. Para un envío puntual sigue «Otro broadcast». El descarte de «agendaron alguna vez» desaparece.
- **Consecuencias:** a Dari le queda pegar el link del grupo de cada taller y cargar a la lista a los nuevos del grupo («Agregar a la lista»). La campaña arranca apagada: se prende desde su vista. Si se cambia de plantilla, sus variables siguen siendo fecha, hora y grupo.

## ADR-W540 · Los avisos automáticos llegan a Ágora con sus datos
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** `discord_avisos/llamadas_del_dia.py`, `discord_avisos/reportes_faltantes.py`, `cancelaciones_google.py`, `discord_avisos/envio.py` (`al_chat`). En la Academia, su ADR-382. Pedido de Santi; mockup aprobado en la Academia (`.mockups/agora-avisos/`).
- **Contexto:** las llamadas de hoy, los reportes pendientes y la agenda cancelada en Google llegaban a Ágora como texto de Discord y se dibujaban con la tarjeta genérica: el título cortado, los Meet sin link, las menciones solo para quien tiene Discord y las llamadas partidas en dos mensajes.
- **Decisión:** cada uno manda también sus datos (`para_academia`): `llamadas` (una fila por llamada con la hora en UTC, tipo, lead, Instagram, closer, setter y su correo, Meet; etiqueta a los setters por correo), `pendientes` (el día, cada persona con su correo y lo que debe en claves `reporte`, `llamada`, `seguimiento`, `cancelada`, la dirección en copia y el link a Work; etiqueta a todos por correo) y `cancelada` (lead, Instagram, tipo, hora, closer, setter y el link al mazo; etiqueta al closer). Las llamadas van a Ágora una sola vez aunque a Discord salgan partidas (`envio.enviar(al_chat=False)` en las siguientes). Si el armado falla, Ágora recibe el texto de antes.
- **Qué se pierde:** nada en Discord; el texto sigue igual.
- **Consecuencias:** sin migración.

## ADR-W541 · La invitación de la campaña es el Opening: no hay otro envío el viernes

- **Estado:** implementada. Corrige ADR-W539.
- **Contexto:** ADR-W539 dejó en el plan estándar un Opening (`whorkshop_1d`) el viernes a las 19:00 a todos los del taller. Con la lista entera (unos 770 por taller) eso pasa el tope de 250 por día: la mayoría no lo recibe. El Opening se manda a lo largo de la semana justamente para cuidar los envíos diarios.
- **Decisión:** la invitación que sale de lunes a jueves es el Opening. Cada persona recibe uno solo por semana. Se sacó el paso del viernes del estándar y del plan del 19/12; quedan los 13 mensajes de Mario a quien toca «Darme acceso».
- **Qué se pierde:** el segundo toque del viernes a quien no abrió la invitación.
- **Consecuencias:** los recordatorios esperan el toque de «Darme acceso». La plantilla de la campaña tiene que traer ese botón; `invitacion_clase_antiguos` hoy solo tiene «Darme de baja» (ver la revisión de plantillas).

## ADR-W542 · La campaña del taller sale de lunes a sábado

- **Estado:** implementada. Ajusta ADR-W539 y ADR-W541.
- **Contexto:** la campaña salía de lunes a jueves. Como la invitación es el Opening (uno por persona y por taller), no hace falta guardar el viernes ni el sábado: repartir en más días baja el pico diario.
- **Decisión:** los días de campaña son de lunes a sábado de la semana del taller. El día del taller cuenta si la hora de la campaña (9:00) es antes del inicio, y esas filas vencen al empezar el taller. Todo lo de la semana es para el mismo taller.
- **Qué se pierde:** nada.
- **Consecuencias:** para el 19/12, unos 772 en 6 días: alrededor de 129 por día en vez de 193.

## ADR-W543 · El Opening de la campaña: plantilla con «Darme acceso» y tres variantes que rotan

- **Estado:** implementada (las plantillas, en revisión de Meta). Completa ADR-W541.
- **Contexto:** la invitación de la campaña (`invitacion_clase_antiguos`) solo tenía «Darme de baja», y los recordatorios de Mario salen a quien toca «Darme acceso». Además era siempre el mismo texto: con la lista girando cada semana, la misma persona recibía la misma historia varias veces, y eso suma frenos de Meta por exceso de marketing.
- **Decisión:** tres plantillas nuevas, `opening_taller_kiandra`, `opening_taller_ariel` y `opening_taller_angela`, con el caso de cada una (los textos de Mario del 12/12), nombre, fecha, hora y grupo como variables y los botones «Darme acceso» y «Darme de baja», con las mismas respuestas que `whorkshop_1d`. La campaña guarda `variantes` y cada taller usa una, rotando por semana (`campana.plantilla_de`). Elegir una plantilla a mano deja de rotar. El saludo pasa a «te anotaste a una de nuestras clases», que vale para toda la lista.
- **Qué se pierde:** nada; `invitacion_clase_antiguos` sigue aprobada.
- **Consecuencias:** cuando Meta las apruebe, la campaña pasa a usarlas con los parámetros nombre, fecha, hora y grupo.

## ADR-W544 · El día antes del taller, `whorkshop_1d` a quien tocó «Darme acceso» en la semana

- **Estado:** implementada. Completa ADR-W543.
- **Contexto:** los recordatorios de Mario son mensajes comunes: solo llegan a quien tocó un botón en las últimas 24 h. Con el Opening repartido de lunes a sábado, quien toca «Darme acceso» el lunes ya tiene la ventana cerrada cuando sale el primero (la noche anterior al taller).
- **Decisión:** el plan estándar (y el del 19/12) suma un paso con `whorkshop_1d` el día antes a las 19:00, solo a quien tocó «Darme acceso» para este taller. Al volver a tocar, se reabre la ventana y le llegan los mensajes de Mario. «Para este taller» cuenta desde la primera tanda de la campaña o el primer paso que salió, lo que haya sido antes (`taller._desde`); antes contaba solo desde los pasos y, con la campaña, tomaba cualquier toque viejo.
- **Qué se pierde:** nada.
- **Consecuencias:** son pocos por taller: no pesa en el tope del día. `taller.py` pasaba las 500 líneas: el historial y el resumen van a `taller_lectura.py`.

## ADR-W545 · Seguimientos en el Ágora
- **Fecha:** 11/12/2026 · **Estado:** implementada · **Subsistema:** chat del equipo (en la Academia, ADR-384). Pedido de Santi; mockup aprobado en la Academia (`.mockups/agora-seguimientos/`).
- **Contexto:** lo que alguien prometía en el chat («mañana te confirmo según el show up») y los pedidos, preguntas y tareas del chat quedaban abiertos días sin que nadie volviera a preguntar.
- **Decisión:** se hace en la Academia, donde vive el chat. Sobre un mensaje, «Seguimiento» programa que Learnito le pregunte a alguien a una hora; el canal ve que hay un recordatorio. Lo abierto del chat recibe un recordatorio de Learnito a los 3 días y otro a los 7, de 9 a 20. Work no cambia código: la sección Chats muestra el chat de la Academia.
- **Qué se pierde:** los plazos son fijos. Las tareas de reunión siguen con sus recordatorios de Work (`reuniones_learnito/recordatorios.py`) y no se duplican.

## ADR-W546 · El reporte de llamada que agenda la 2ª dice «1ª llamada»

- **Fecha:** 2026-12-11 · **Subsistema:** avisos al Ágora (`discord_avisos/reporte_llamada._numero`). Par de Academia ADR-385 (la bitácora y los reportes de Fulfillment con la familia de los avisos).
- **Contexto:** cuando el closer reportaba una llamada con resultado «2da call», la tarjeta decía «2ª llamada» y mostraba la 2ª ya agendada como si fuera la misma: la llamada reportada se leía como la segunda.
- **Decisión:** si el estado del reporte es de los que agendan la segunda, el número sale de las agendas anteriores del lead y no de la marca que el closer acaba de poner: es la 1ª, salvo que una anterior ya haya terminado en «2da call».
- **Qué se pierde:** nada; los reportes ya mandados no cambian.
- **Consecuencias:** sin migración.

## ADR-W547 · El Planificador reemplaza al Simulador: Proyección del mes y Simulación de los meses que vienen

- **Fecha:** 2026-12-11 · **Subsistema:** dashboard comercial, sección «Planificador» (solo dirección). `app/services/planificador.py` y `planificador_series.py` (nuevos), `proyeccion_tendencia.py` (queda solo `pronostico`), `app/api/comercial_planificador.py` (`GET /comercial/planificador`); `frontend/src/pages/comercial/components/planificador/`. Se borran `comercial_simulador.py`, `comercial_tendencia.py` y la carpeta `components/simulador/`. Sigue a ADR-W111 (modelos de pronóstico) y ADR-W421 (tasas por persona).
- **Contexto:** el Simulador proyectaba el mes con una sola ventana y pocas palancas. Mario pidió rehacerlo como un sistema de previsibilidad: cómo cierra el mes si todo sigue igual, qué pasa si mejora el show up, el close rate o el ticket, cuánto falta cobrar de cuotas según lo que se cobra siempre, las señas, la tendencia de agendas por fuente y los costos de Marketing, y un planificador de los meses siguientes.
- **Decisión:**
  - El backend manda una sola respuesta con **series diarias** (seis meses cerrados más el mes en curso, hasta ayer) de agendas, show up, presentaciones, ventas, señas, cash neto por parte (ventas nuevas, cuotas, señas), leads, calificados, gasto por embudo y agendas por fuente; las ventanas por **persona** (7, 14, 30, 60, 90 días, el mes y el mes anterior) con las reglas de Analizar; el pronóstico entrenado de cada cifra; las señas; lo por cobrar y las llamadas ya en calendario. Caché de 30 minutos. Marketing, Workshop, pronóstico, señas y por cobrar pueden faltar sin tirar la pantalla.
  - Las cuentas se hacen en el navegador (`modelo.js`, `series.js`): cambiar de ventana o mover una palanca no hace otro pedido.
  - **Proyección:** lo cobrado hasta ayer más lo que falta. Lo que falta sale del ritmo por día hábil y las tasas de la ventana elegida (este mes, 30 o 90 días) o del pronóstico («Tendencia»). Las cuotas que faltan son el promedio de lo cobrado en esos mismos días en los últimos tres meses. Las llamadas en calendario son el piso de las agendas. El rango combina el error de cada parte. «¿Y si…?» mueve agendas, show up, close rate, ticket y cuotas solo sobre lo que falta.
  - **Simulación:** el mes en curso y los tres siguientes desde una base real, con palancas por grupo (Setting, Workshop, Closing, Cobranza, Equipo), tope por capacidad de los closers, lo que queda después de anuncios y comisiones, y la meta al revés (cuánto de cada paso hace falta para un cash).
  - El id de la sección sigue siendo `simulador` (links guardados); `?s=planificador` también abre.
- **Qué se pierde:** el gráfico mensual del Simulador viejo y sus endpoints (`/comercial/simulador/base` y `/tendencia`). Los ajustes y las palancas viven en memoria: recargar los deshace. Las ventanas cierran ayer, así que «este mes» puede diferir de Analizar por lo de hoy. La base del mes en curso de la Simulación no usa el piso del calendario ni la tendencia, y puede diferir un poco de la Proyección.
- **Consecuencias:** sin migración. La primera carga del día lee seis meses del tablero de Marketing; después responde de la caché.


## ADR-W548 · La cuota que convierte una seña se guarda como completo o parcial

- **Fecha:** 2026-12-11 · **Estado:** implementada · **Subsistema:** alta de la venta declarada (`SheetsService.post_to_sheets`), `senas_conversion.tipo_de_cuota_nueva`. Pedido de Marlon en Wins (Fernanda Carmona).
- **Contexto:** los closers cargan el resto de una seña como «Cuota». Las analíticas ya la leían como conversión (`conversion_de`), pero el pago quedaba guardado como cuota: la tarjeta de Wins decía «Cobro de cuota» y el tracker lo contaba así, y Marlon lo corregía a mano.
- **Decisión:** al declarar una cuota, si es el primer pago después de una seña del mismo programa a menos de un mes (`es_primera_cuota`), se guarda como «Completo» si seña + cuota llegan al precio (el declarado, el de su venta o el de lista) y si no como «Parcial». Así viaja también a Google Sheets y al aviso. El monto de esa cuota no se toma como precio total de la venta.
- **Qué se pierde:** el tipo que eligió el closer no queda guardado. La carga a mano desde la ficha no cambia: ahí se corrige historial y el tipo se elige a propósito.
- **Consecuencias:** sin migración. Las 4 cuotas de este tipo cargadas desde agosto siguen como estaban.

## ADR-W549 · La Simulación del Planificador se arma desde la inversión y las llamadas

- **Fecha:** 2026-12-11 · **Estado:** implementada · **Subsistema:** Planificador, pestaña Simulación (`frontend/src/pages/comercial/components/planificador/`: `modelo.js` `diaSim`, `palancas.js`, `SimulacionCadena.jsx` nuevo, `Simulacion.jsx`, `SimulacionResultado.jsx`). Corrige la parte de Simulación de ADR-W547.
- **Contexto:** Mario pidió que la Simulación siga el orden en que se decide el mes: cuánto se invierte, cómo se reparte entre Setting y Workshop, el costo por lead de cada uno, cuántas agendas salen (por día en Setting, por semana en Workshop), y después show up, presentación, cierre, ticket, señas y cuotas. La capacidad de los closers no va: lo que importa es cuántas llamadas hay.
- **Decisión:**
  - Una cadena de cinco pasos: Inversión (total por mes y reparto Setting/Workshop en una sola barra), Fuentes (costo por lead → leads → % que agenda o agendas directas), Llamadas por día (Setting + Workshop + otras fuentes), Closing y Señas y cuotas. El resultado del mes elegido queda al costado.
  - La inversión es del mes entero y se reparte entre los días hábiles de ese mes, así la inversión del resultado coincide con la marcada.
  - Marcar las agendas de una fuente pisa su % de agenda y al revés (se usa el último que se tocó).
  - Se sacan la capacidad de los closers, su aviso y las palancas de calificados.
- **Qué se pierde:** el tope por closers. Sin datos de Marketing la inversión no mueve las agendas (no hay costo por lead de base); se marcan directo.
- **Consecuencias:** sin migración; solo frontend.

## ADR-W550 · Planificador: objetivos por equipo, «¿Y si…?» por fuente y escenario guardado

- **Fecha:** 2026-12-11 · **Estado:** implementada · **Subsistema:** Planificador (`frontend/src/pages/comercial/components/planificador/`: `objetivosModelo.js`, `Objetivos.jsx`, `ProyeccionAjustes.jsx`, `Guardar.jsx`, `planificadorObjetivos.css` nuevos; `modelo.js` `fuentesProy`/`conAjustes`); tabla `planificador_guardado` (`app/models/planificador.py`, migración `a7c9e1b3d5f8`) y `GET/PUT /comercial/planificador/guardado`. Sigue a ADR-W547 y ADR-W549.
- **Contexto:** Mario pidió bajar la Proyección y la Simulación a tierra: cuántos mensajes, agendas (Setting por día, Workshop por semana), llamadas, ventas por día y por semana y qué ticket hacen falta; un «¿Y si…?» que arranque por la mezcla de agendas por fuente y la conversión de mensajes y leads; que cada número muestre su promedio y de qué período; y que lo marcado quede guardado.
- **Decisión:**
  - **Objetivos** en las dos pestañas: Setting, Workshop, Closing y Cobranza, por día hábil y por semana (5 días hábiles). En la Proyección, para lo que queda del mes; en la Simulación, para el mes que se mira. Con una meta de cash, los volúmenes se escalan para llegar con las mismas tasas y costos (cuotas, otros cobros y lo ya cobrado quedan fijos).
  - **«¿Y si…?» de la Proyección** por fuente: mensajes por día y conversión a agenda (Setting), leads por semana y conversión (Workshop), con la mezcla de agendas por fuente de la ventana; después show up, close rate, ticket y cuotas. Las agendas que faltan cambian en la misma proporción que las agendas por fuente. Sin Marketing queda la palanca de agendas que faltan.
  - Cada celda dice su promedio y el período («Prom. 30 días», «Prom. 3 meses» en cuotas) y tiene −/+ para moverla un paso. «Conversión a agenda» y «Agendas por día/semana» se llaman distinto. ROAS en la Inversión de la Simulación y en el cierre de la Proyección.
  - En la Simulación, la cadena muestra el día hábil del mes que se mira (la inversión del mes se reparte entre sus días hábiles), igual que los objetivos.
  - **Guardar:** uno por pestaña, compartido por la dirección. Guarda la base, las palancas y la meta; al entrar se abre lo último guardado y dice quién y cuándo. Lo último pisa lo anterior.
- **Qué se pierde:** el guardado no tiene historial. Lo guardado en la Proyección se reaplica en meses siguientes tal cual (las cuotas por cobrar incluidas).
- **Consecuencias:** migración nueva (`planificador_guardado`), corre en el pre-deploy.

## ADR-W551 · Objetivos del Planificador: al final, por setter y escribibles

- **Fecha:** 2026-12-11 · **Estado:** implementada · **Subsistema:** Planificador. `app/services/planificador.py` (`setters`: agendas por setter y ventana); `frontend/src/pages/comercial/components/planificador/`: `Objetivos.jsx`, `objetivosModelo.js`, `modelo.js` (`repartoSetters`, `fuentesProy`, `diaSim`, `conAjustes`), `usePlanificador.js`. Sigue a ADR-W550.
- **Contexto:** Mario pidió que los objetivos sean el último paso, que Setting vaya por setter y que se puedan escribir números redondos que muevan el resto hasta el resultado final.
- **Decisión:**
  - Objetivos va al final de las dos pestañas, con el cash que da arriba.
  - Setting se parte por setter (los de las Comparativas) según cuántas agendas sacó cada uno en la ventana elegida (fecha de alta). Con un objetivo en algún setter, Setting es la suma.
  - Se escriben: agendas de cada setter por día, de Workshop por semana, ventas por semana, ticket y cuotas por semana. Son las mismas palancas que la cadena (`set_<id>`, `ag_set`, `ag_ws`, `ventas_sem`, `ticket`, `cuotas_sem`) y se guardan con el escenario. Lo que dice lo mismo de otra forma se suelta: en la Simulación, agendas ↔ % que agenda; en la Proyección, agendas ↔ mensajes o leads (los que hacen falta pasan a salir de la conversión); ventas ↔ cierre o close rate (pasa a mostrarse el que da); cuotas por semana ↔ por mes.
  - La meta de cash pasa a Objetivos (sale del panel de resultado de la Simulación). «Ajustar a la meta» pone redondos (medio por día, entero por semana) las agendas de cada setter y de Workshop para llegar con las mismas tasas.
- **Qué se pierde:** la lista «para llegar» del panel de resultado. En la Simulación, fijar agendas no cambia los mensajes ni la inversión (sale una conversión más alta).
- **Consecuencias:** sin migración. Un setter que no sacó agendas en la ventana arranca en 0.

## ADR-W552 · Objetivos del Planificador en tarjetas: Adquisición y Cierre, sin meta

- **Fecha:** 2026-12-12 · **Estado:** implementada · **Subsistema:** Planificador. `frontend/src/pages/comercial/components/planificador/`: `Objetivos.jsx`, `objetivosModelo.js`, `planificadorObjetivos.css`, `Proyeccion.jsx`, `Simulacion.jsx`. Sigue a ADR-W551.
- **Contexto:** Mario vio la tabla de objetivos fea: sin íconos ni motion, números de distintos tamaños, todo con cara de editable. En Workshop sólo importan agendas por semana y leads por día. El cash sale de los demás datos: no hace falta una meta.
- **Decisión:**
  - Dos bloques: Adquisición (Setting y Workshop) y Cierre (Closing y Cobranza), en tarjetas con ícono, del mismo tamaño y con el número del mismo tamaño en todas. Entran en cascada y la tarjeta escrita toma el color del equipo.
  - Setting: una tarjeta por setter (agendas por día) con el total en el título del equipo, más mensajes e inversión. Workshop: agendas por semana, leads por día e inversión. Closing: llamadas, se presentan, ventas, ticket y new cash. Cobranza: cuotas y señas.
  - Se escriben sólo: agendas de cada setter, agendas de Workshop, leads de Workshop por día (en la Proyección; se guarda como `leads_ws` por semana), ventas por semana, ticket y cuotas por semana. El resto se lee.
  - Sin foco el número se lee con separador de miles; con foco se escribe crudo. En el celular no hay −/+: se escribe con el teclado numérico.
  - Se saca la meta de cash y «Ajustar a la meta» (`ajusteAMeta`).
- **Qué se pierde:** calcular lo que hace falta para una meta de cash. El estado `meta` del hook queda sin uso, para no tocar los escenarios guardados.
- **Consecuencias:** sin migración.


## ADR-W553: extensión «Work» para el navegador, en dos versiones (tienda y zip)

- **Fecha:** 2026-12-12 · **Subsistema:** Workshop (súper plan, Fase 5) · **Estado:** propuesta (mockup `docs/mockups/extension-taller/`).
- **Contexto:** lo que la API no da (crear grupos de WhatsApp, contar sus miembros, contar el vivo del Meet y marcar el pitch) hoy lo tipea Dari. Se evaluó un .exe (Electron o Tauri): Google bloquea el inicio de sesión dentro de esas apps y WhatsApp Web hay que disfrazarlo de Chrome, así que se descartó. La extensión trabaja donde ya están las sesiones.
- **Decisión:**
  - Una extensión «Work» que es solo una cáscara: el panel es una página de Work y las reglas para leer WhatsApp Web y el Meet llegan de Work como datos. Casi todos los cambios salen con el despliegue de Work, sin versión nueva.
  - Módulos por rol. El primero es Workshop, solo para Dari. Después pueden venir Llamadas (closers en el Meet) y Setting (WhatsApp Web).
  - Workshop en WhatsApp Web: reconoce los grupos del taller, cuenta miembros, vincula un grupo nuevo a su conjunto de anuncios sacando el link solo, y deja escrito el mensaje del grupo en la caja: Dari aprieta Enviar y queda marcado en Work.
  - Workshop en el Meet: contador flotante en el navegador de Dari (participante), con la curva, el pico y los botones «Empieza el pitch» y «Termina»; al cerrar, los números van a Work.
  - Dos versiones: la de Chrome Web Store no listada (Chrome la actualiza solo; una GitHub Action la sube a revisión cuando cambia `extension/`) y la de zip para cargar descomprimida, que al abrir le pregunta a Work si su versión sigue sirviendo y, si no, manda a la descarga de la nueva.
  - La primera publicación pide de entrada los permisos de WhatsApp Web, Meet y Work, para que la revisión más lenta cubra todo.
- **Qué se pierde:** la de zip no se actualiza sola: cuando cambia la cáscara hay que bajarla de nuevo. La de la tienda espera la revisión de Google (de horas a 3 días; la primera, más). Si WhatsApp cambia su página, la lectura falla hasta que se actualizan las reglas en Work.
- **Consecuencias:** la cifra «en el grupo», el show up y los números del pitch dejan de tipearse. Hace falta una cuenta de desarrollador de Chrome Web Store (US$ 5) y las credenciales de su API como secretos de GitHub.

## ADR-W554: «Workshop de la semana», la herramienta de Dari en una sola pantalla

- **Fecha:** 2026-12-12 · **Subsistema:** Workshop (súper plan, Fase 1), `ventanas/herramientas/workshopDari/`, `app/services/workshop_semana_service.py`, `/api/workshop/dari` · **Estado:** implementado (mockup `docs/mockups/workshop-semana/`).
- **Contexto:** la herramienta de Dari tenía seis pestañas (Taller, En vivo, Mensajes, Analizar, New Workshop y Broadcasts) y el taller siguiente se creaba en dos lugares (`workshop_dari_service.asegurar_siguiente` al abrir y `talleres_auto` en el reloj). Con la campaña y los recordatorios saliendo solos (ADR-W539 a W544), a Dari le queda poco a mano y no se veía qué.
- **Decisión:**
  - Una sola pantalla, sin pestañas, al estilo de «Estudiar» de la Academia. Título y botones en una fila: Siguiente (con un punto amarillo si le falta el grupo), Historial, editar este taller y la ayuda.
  - «Hoy te toca»: pegar los grupos que faltan (nuevos, antiguos y los de conjuntos de anuncios activos sin grupo), los mensajes del grupo de hoy con «Copiar y abrir» y su tilde, la tanda de la campaña y, el día del taller, los conteos del vivo.
  - «Cómo viene el taller»: un estado por fila (falta, en curso, listo, después) con una frase: landing, anuncios de Meta, invitaciones a antiguos con barra de progreso, mensajes del grupo, grupos, Meet, recordatorios y el vivo. Abajo, en el grupo, pidieron acceso, agendaron y gasto.
  - «La semana»: de lunes al taller, la campaña, los mensajes del grupo y los recordatorios privados de cada día; «Editar mensajes» abre el calendario del grupo.
  - Siguiente: si le falta el grupo pide fecha, hora y grupo; si está, muestra qué tiene, con Editar y «No hay taller esa semana». Historial: los talleres anteriores; uno abre su análisis (embudo, costos y ROAS) en el mismo modal.
  - Los talleres por delante los crea solo `talleres_auto`: `asegurar_siguiente` lo llama a él. `POST /dari/<id>/grupos` suma el grupo de un conjunto sin tocar los demás.
- **Qué se pierde:** elegir cualquier taller desde un desplegable (ahora es el de la semana, el siguiente o el historial). New Workshop y Broadcasts salen de la herramienta: siguen en Marketing › Workshop. Las agendas en tiempo real por etapa (aplicaron, agendaron, quedaron en el camino) quedan en el número «Agendaron» y en el análisis.
- **Consecuencias:** si la campaña tiene apagado `talleres_auto`, abrir la herramienta ya no crea el taller siguiente. Quedan para después: sacar la herramienta «Broadcast del taller» (el estándar de recordatorios pasa a Broadcast de WhatsApp), la tarjeta de próximos talleres del Broadcast y «Próximos talleres» de Planificar.

## ADR-W555: lo que absorbe «Workshop de la semana» sale de las otras pantallas

- **Fecha:** 2026-12-12 · **Subsistema:** Workshop (súper plan, Fase 1), `ventanas/herramientas.js`, Broadcast de WhatsApp (`broadcastWa/Inicio.jsx`), Marketing › Workshop › Planificar · **Estado:** implementado. Sigue a ADR-W554.
- **Contexto:** con la pantalla de Dari (ADR-W554) los próximos talleres, sus grupos y sus recordatorios se veían en tres lugares más.
- **Decisión:**
  - «Broadcast del taller» sale del menú de herramientas (`enMenu: false`): los recordatorios salen solos del estándar. Se sigue abriendo desde Broadcast de WhatsApp («Recordatorios de un taller») y desde los links de cada taller, para editar el estándar o el plan de uno.
  - Broadcast de WhatsApp pierde la tarjeta «Próximos talleres» (`Talleres.jsx`): queda la campaña, estudiantes y los envíos.
  - Planificar pierde «Próximos talleres»: queda el plan de acciones y el simulador. La insignia «sin taller» de la cabecera de Marketing › Workshop abre «Workshop de la semana».
  - Marketing › Workshop › New Workshop se queda: es el lugar para un taller fuera de lo común (uno extra o en otro horario). Nadie tiene hoy el rol `workshop`.
- **Qué se pierde:** desde Planificar ya no se crea, edita ni borra un próximo taller; desde Broadcast ya no se pega el grupo ni se cambia la fecha. Todo eso está en «Workshop de la semana» (y lo excepcional, en New Workshop). Dos tests de Planificar que miraban la sección borrada se borraron.
- **Consecuencias:** cada cosa del taller de la semana tiene un solo lugar a mano.

## ADR-W556: el taller sigue en el Meet de Mario; la grabación y el show up se cargan solos

- **Fecha:** 2026-12-12 · **Subsistema:** Workshop (súper plan, Fase 2), `app/services/workshop_meet_service.py`, `google_aparte.ASISTENCIA`, scheduler de notas de Meet · **Estado:** implementado. Cambia la decisión del plan de un Meet nuevo por taller desde team@.
- **Contexto:** el plan decía crear un Meet por taller desde team@ para tener grabación y notas. Al revisarlo, los talleres ya se dan en una reunión fija de Mario (`fne-suag-bbr`, desde agosto) y Gemini ya deja la nota «Clase» con la grabación en su Drive, que `notas_meet` trae. Con un Meet de team@, Mario pasaba a ser invitado y la grabación dependía de que entrara alguien del Workspace.
- **Decisión:**
  - El taller sigue en la reunión de Mario. No se crean reuniones ni se tocan los 15 recordatorios con el link fijo.
  - La grabación: después de cada vuelta de notas, a los talleres de los últimos 25 días que terminaron y no tienen `grabacion_url` se les pone la de la nota «Clase» que empieza más cerca de `inicio_at` (entre 1 h antes y 3 h después).
  - El show up: de la asistencia que guarda Meet (`conferenceRecords` y `participants`, API de Meet v2) con la autorización aparte `meet_asistencia` (`meetings.space.readonly`), que conecta la cuenta dueña de la reunión. Cuenta personas distintas menos el anfitrión, y solo si el taller no tiene show up cargado.
- **Qué se pierde:** el show up cuenta a todos los que entraron, aunque haya sido un minuto, y al equipo que no es el anfitrión (Work no conoce los nombres del equipo en Meet). Meet borra la asistencia a los 30 días: lo anterior no se recupera. Un taller dado en otra reunión (el 26/11) queda sin grabación automática.
- **Consecuencias:** hasta que Mario abra el link de `meet_asistencia`, el show up sigue a mano. La publicación del replay sigue con Loom: la landing solo reproduce Loom. Pasar a los que no agendaron a «Lista antiguos» espera a la extensión (ADR-W553): sin ella no hay teléfonos de los miembros del grupo.

## ADR-W557: seguimiento automático a quien contesta la invitación al taller sin pedir acceso

- **Fecha:** 2026-12-12 · **Subsistema:** Workshop (súper plan, Fase 3), `app/whatsapp/seguimiento_campana.py`, `respuestas.py`, avisos · **Estado:** implementado.
- **Contexto:** en Instagram no había nada que corregir: los seguimientos de Conversión son del setter, `{workshop_fecha}` y `{workshop_grupo}` salen del próximo taller y `{workshop_link}` es la landing, que ya manda al grupo de la semana. En WhatsApp, quien contesta la invitación escribiendo (en 14 días, 24 personas que no tocaron «Darme acceso») depende de que un setter lo vea, y a varios se les contestó a las 13 a 23 h o nunca. Además, 14 personas tocaron «Darme de baja» en `invitacion_clase_grupos_viejos` (y `_b`), que no tienen regla: quedaron dadas de baja por el texto, pero sin la confirmación.
- **Decisión:**
  - Si alguien recibió una plantilla con regla para «Darme acceso» en la última semana, después escribió algo que no es un botón, una baja ni la respuesta automática de un WhatsApp Business, y en 3 h nadie le contestó, le sale una vez por taller un mensaje común con el link para agendar la clase (el mismo botón de «Darme acceso»). Dentro de la ventana de 24 h, sin plantilla.
  - Al mismo tiempo, su setter (o los setters, si no tiene) recibe un aviso en la campanita, «X contestó la invitación al taller», que abre la conversación.
  - No sale si un setter ya le escribió, si tocó «Darme acceso» (etiqueta `confirmado`), si está en un flujo abierto o si es de otra línea.
  - Un «Darme de baja» de una plantilla sin regla contesta con la última baja configurada (y pone sus etiquetas).
- **Qué se pierde:** a quien escribió una pregunta le llega primero el link y después la respuesta del setter. El texto del mensaje vive en el código (`TEXTO`), no en la pestaña Plantillas.
- **Consecuencias:** el setter tiene 3 h para contestar antes que el automático. Las plantillas de antiguos sin «Darme acceso» (`invitacion_clase_antiguos`, grupos viejos) no entran.

## ADR-W558: los avisos del taller pasan a la campanita y Leadership queda con lo humano

- **Fecha:** 2026-12-12 · **Subsistema:** Workshop (súper plan, Fase 4), `app/services/workshop_avisos_service.py`, `leadership_rituales_service.py`, `CentroDeAvisos.jsx` · **Estado:** implementado.
- **Contexto:** Leadership creaba siete tareas por taller (mensajes 2 y 1 día antes, broadcast, recordatorios 5 h, 2 h y 30 min, registro). El broadcast y los recordatorios ya salen solos (ADR-W539 a W544), y las horas de los mensajes del grupo no eran las del calendario del grupo que usa Dari. Los grupos que faltan, una landing con el grupo viejo o la campaña frenada solo se veían abriendo la herramienta.
- **Decisión:**
  - A Dari (rol `workshop`), a la hora de cada mensaje del calendario del grupo que no tildó (hasta 1 h después), un aviso en la campanita que abre «Workshop de la semana».
  - A Dari, una vez por día desde 3 días antes del taller y entre las 9 y las 21 de Argentina, un aviso con lo que falta: grupo nuevo, de antiguos, los de conjuntos de anuncios activos, landings que mandan al grupo de un taller anterior y la campaña frenada por falta de grupo u hora.
  - A los admin, una vez por anuncio, un anuncio activo creado en la última semana sin embudo.
  - Leadership queda con dos tareas por taller: crear los grupos (3 días antes, 10:00) y anotar el pitch (2 h después de empezar). Las tareas abiertas de mensajes, broadcast y recordatorios se quitan solas en la próxima sincronización.
  - Los avisos no se repiten: cada uno lleva su clave en el payload.
- **Qué se pierde:** los avisos de 30 y 5 minutos de la PC de Kerwin (`scripts/avisos_leadership.ps1`) dejan de tener tareas de mensajes que leer. Un aviso de mensaje no sale si el reloj estuvo caído más de 1 h.
- **Consecuencias:** cada uno elige en sus preferencias si recibe estos dos tipos de aviso (no son obligatorios).

## ADR-W559: la zona horaria se ve y se elige en Configuración

- **Fecha:** 2026-12-12 · **Subsistema:** Configuración (`sesion/TarjetaZona.jsx`, `sesion/Configuracion.jsx`), `/auth/me/zona` (`app/api/puente_academia.py`), login (`app/api/auth.py`), `users.timezone_fija` · **Estado:** implementado. Del lado de la Academia, su ADR-392.
- **Contexto:** a Eli el Ágora le mostraba las horas en una zona rara. Desde el 11/12 el chat toma sola la zona del navegador (Academy, `ChatEmbed::syncTimezone`) y el login de Work también, así que un equipo con otra zona cambiaba las horas sin que nadie lo viera ni lo pudiera corregir. Mario: «que en Configuración le aparezca la zona horaria en la que se está mostrando y que se pueda modificar».
- **Decisión:**
  - Configuración tiene la sección **Zona horaria** (grupo Vos, para todos los roles): la hora de ahora grande, la zona con su bandera y su GMT, y un desplegable con las zonas de la lista (las de los países de Agendamiento, más la actual si no está).
  - La zona que se muestra es la de la Academia (con ella el Ágora pone las horas); si la Academia no responde, la de Work.
  - Elegirla la guarda en Work y en la Academia (`POST /api/v1/puente/zona`) y la deja **fija** (`users.timezone_fija` acá, `timezone_fixed` allá): ni el login ni el chat la vuelven a cambiar por el navegador.
  - Si el equipo marca otra zona, se dice cuál y «Usar esta» la elige (se compara por ciudad: America/Buenos_Aires y America/Argentina/Buenos_Aires son la misma).
- **Qué se pierde:** con la zona fija, quien viaja tiene que cambiarla a mano. Las pantallas propias de Work (agendas, contadores) siguen poniendo las horas con el reloj del equipo, no con esta zona.
- **Consecuencias:** migración `e8f1a3c5d7b9` (`users.timezone_fija`, por defecto falso: nadie queda fijo hasta que elija).

## ADR-W560 · Planificador: días hábiles que no se trabaja (diciembre, 5 menos)

- **Fecha:** 2026-12-12 · **Estado:** implementada · **Subsistema:** Planificador. `frontend/src/pages/comercial/components/planificador/`: `series.js` (`MENOS_POR_MES`, `conDiasMenos`), `usePlanificador.js`, `modelo.js` (`restoBase`), `Proyeccion.jsx` (`DiasHabiles`). Sigue a ADR-W552.
- **Contexto:** Mario pidió que la Proyección de diciembre cuente con unos 5 días menos de trabajo por las fiestas, para ver el cierre con menos tiempo.
- **Decisión:**
  - Los días de trabajo se cuentan de lunes a sábado, como los cuenta el equipo (el 12/12 quedan 17). Se restan las fiestas: diciembre arranca con 5 (`MENOS_POR_MES`), así quedan 12; el resto de los meses, con 0.
  - En el dato «Días de trabajo que faltan» hay −/+ para las fiestas; se guarda con Guardar de la Proyección (`fiestas`), aparte de los «¿Y si…?» (Volver al promedio no lo toca). Un primer `dias_menos` contaba de lunes a viernes y se ignora.
  - El ritmo es por día de lunes a viernes (lo del sábado ya está adentro), así que los días hábiles que faltan se achican en la misma proporción que los de trabajo: 14 × 12/17 ≈ 9.9. Eso multiplica agendas, ventas, new cash, señas, leads e inversión. Con Tendencia, el pronóstico del servidor se achica igual. Las cuotas siguen su promedio histórico y las llamadas ya agendadas siguen siendo el piso.
  - Los objetivos por día y por semana usan los días que quedan.
- **Qué se pierde:** nada; la Simulación sigue contando todos los días hábiles.
- **Consecuencias:** sin migración.

## ADR-W561: la extensión «Work» para el navegador, implementada (Workshop)

- **Fecha:** 2026-12-12 · **Subsistema:** Workshop (súper plan, Fase 5), `extension/`, `app/api/extension.py`, `app/services/extension_service.py`, `app/services/extension_reglas.py` · **Estado:** implementado. Implementa ADR-W553.
- **Contexto:** lo que la API no da (miembros de los grupos de WhatsApp, link de un grupo nuevo, el vivo del Meet y el pitch) lo seguía tipeando Dari.
- **Decisión:**
  - La extensión (Manifest V3) tiene el popup y dos scripts: WhatsApp Web y el Meet. Las reglas para leer las dos páginas (selectores, patrones, cuántos descontar) vienen de Work en `GET /api/ext/config`; un cambio de WhatsApp o del Meet se arregla en `extension_reglas.py` y sale con el despliegue.
  - Se conecta sola: al abrir Work con la sesión, `conectar.js` pide `GET /api/ext/token` (encabezado `X-Work-Ext`) y guarda un token de 180 días con el claim `ext`. El blueprint `/api/ext` solo acepta ese token y por eso está exento de CSRF.
  - WhatsApp Web: un grupo es del taller si ya está vinculado o si su nombre lleva la fecha («19/12»). El panel sugiere de qué es por el nombre (antiguos, nuevos o el código de un conjunto) y, al vincularlo, abre «Invitar con enlace», toma el link y lo guarda donde lo leen las landings. Los miembros salen del subtítulo del grupo; «en el grupo» (`whatsapp_leads`) es la suma de los grupos de leads (nuevo y de conjuntos) hasta que termina el taller. Con los teléfonos se cuenta cuántos agendaron.
  - El mensaje del grupo queda escrito en la caja; cuando sale, se marca enviado en Work y en ese grupo (`wa_grupos[nombre].enviados`).
  - El Meet: solo en el código del taller y desde 30 min antes hasta 4 h después. Cuenta cada 15 s (descuenta a Mario y a Dari), manda la curva cada minuto. El pico es el show up; «Empieza el pitch» y «Termina» dejan `pitch_leads` y `pitch_final_leads`.
  - Nuevas columnas en `workshop_events`: `wa_grupos` y `vivo_curva` (JSON).
  - Distribución: el zip se baja de `/api/ext/descargar` (link en la ayuda de Workshop de la semana); el popup avisa si hay una versión más nueva o si la instalada quedó por debajo de `VERSION_MINIMA`. La GitHub Action `extension-tienda.yml` la sube a Chrome Web Store cuando cambia `extension/`, si están los secretos.
  - `?ventana=<clave>` en la URL de Work abre esa herramienta (el botón del popup abre Workshop de la semana).
- **Qué se pierde:** el panel de la extensión lo dibuja la extensión con datos de Work, en vez de ser una página de Work en un iframe como decía ADR-W553: el iframe dependía de que Chrome mande la cookie de Work dentro de la extensión. Un cambio de pantalla del panel pide versión nueva; un cambio de selectores, no. Los selectores no se probaron contra WhatsApp Web ni el Meet de verdad: la primera vez que Dari la use puede hacer falta ajustarlos. El show up del Meet (pico simultáneo) es otra cifra que la de la asistencia de Meet (ADR-W556, personas distintas): manda la de la extensión, y la de Meet completa solo si quedó en 0.
- **Consecuencias:** la tienda sigue pendiente de la cuenta de desarrollador (US$ 5) y de los cuatro secretos de GitHub; hasta entonces se instala con el zip. Con los teléfonos de los grupos queda posible pasar a «Lista antiguos» a los que no agendaron.

## ADR-W562 · Planificador: calendario del mes con los días que cuentan

- **Fecha:** 2026-12-12 · **Estado:** implementada · **Subsistema:** Planificador. `frontend/src/pages/comercial/components/planificador/`: `CalendarioMes.jsx` (nuevo), `series.js` (`FIESTAS_POR_MES`, `fiestasDe`, `esDeTrabajo`), `usePlanificador.js`, `Proyeccion.jsx`. Sigue a ADR-W560.
- **Contexto:** Mario pidió ver en un calendario, con motion, qué días tiene en cuenta la Proyección y cuáles no.
- **Decisión:**
  - Debajo del cierre, el mes en un calendario: en verde los días de trabajo que entran, rayados los de fiesta, apagados los que ya pasaron (ahí cuenta lo cobrado) y los domingos. Hoy con borde. Los días entran en cascada.
  - Las fiestas pasan a ser días, no una cantidad: se toca un día que falta para marcarlo o desmarcarlo. Diciembre arranca con 24, 25, 26, 30 y 31. Se guardan con Guardar (`fiestas`, lista de días); un número guardado antes se lee como «los del mes primero».
  - El −/+ del dato sigue: − marca de fiesta el último día libre del mes, + devuelve la última fiesta.
- **Qué se pierde:** nada.
- **Consecuencias:** sin migración.

## ADR-W563 · Planificador: «¿Y si…?» por paso del embudo y objetivos repartidos en % por persona

- **Fecha:** 2026-12-12 · **Estado:** implementada · **Subsistema:** Planificador. `app/services/planificador.py` (`closers_reparto`: llamadas por closer y ventana); `frontend/src/pages/comercial/components/planificador/`: `modelo.js` (`partesDe`, `repartoPct`, `fuentesProy` con calificados), `palancas.js` (`calif_set`, `conv_calif`), `ProyeccionAjustes.jsx`, `Proyeccion.jsx`, `Objetivos.jsx`, `objetivosModelo.js`, `usePlanificador.js`. Se borra `ProyeccionPaneles.jsx`. Sigue a ADR-W552.
- **Contexto:** Mario vio el «¿Y si…?» desordenado. Quiere marcarlo por paso: Marketing (mensajes y % que califica), Setting (% de calificados que agenda), Workshop, Closing. Sobran el embudo del mes, cuotas y señas y la última semana. En Objetivos quiere repartir las agendas entre setters y las llamadas entre closers en porcentajes, para asignar responsabilidades.
- **Decisión:**
  - «¿Y si…?»: Marketing (mensajes por día y % de calificación → calificados por día), Setting (conversión a agenda sobre calificados → agendas por día), Workshop (leads y su %), después Closing y cuotas. Sin calificados en la ventana, Setting vuelve a mensajes y % que agenda.
  - Fuera de la Proyección: el embudo del mes, Cuotas y Señas, y la Última semana.
  - Objetivos: Adquisición en Marketing (mensajes, calificados, inversión), Setting (agendas por día, % de calificados que agendan y el reparto) y Workshop (agendas por semana, leads por día); Cierre en Closing (llamadas, se presentan, ventas, ticket, new cash y el reparto) y Cobranza.
  - El reparto es en %: arranca en la parte de cada uno en la ventana (agendas sacadas por setter, llamadas tenidas por closer). El % que se escribe queda fijo y los demás se reparten lo que sobra; siempre suma el total. No cambia cuántas agendas o llamadas hay, sólo de quién son. Se guarda con el escenario (`rep_set_<id>`, `rep_clo_<id>`), en las dos pestañas.
  - Entran los closers del selector con alguna llamada en los últimos 90 días.
  - Los objetivos absolutos por setter (`set_<id>`, ADR-W551) dejan de usarse: las agendas de Setting se escriben en total y se reparten.
- **Qué se pierde:** el embudo del mes, el detalle de cuotas y señas y la última semana en la Proyección; el número de agendas por setter escrito a mano (ahora es un %).
- **Consecuencias:** sin migración. Un escenario guardado con `set_<id>` ignora esos valores.


## ADR-W564: los del grupo del taller que no agendaron pasan solos a «Lista antiguos»

- **Fecha:** 2026-12-12 · **Subsistema:** Workshop (súper plan, Fase 2, último paso), `app/services/workshop_antiguos_service.py`, reloj de `avisos_del_taller` · **Estado:** implementado.
- **Contexto:** el que entró al grupo del taller y no agendó es el público de la campaña a antiguos, pero la lista se cargaba a mano. Faltaban sus teléfonos, que ahora lee la extensión (ADR-W561).
- **Decisión:**
  - 24 h después del inicio de cada taller, los teléfonos de los grupos de leads (el nuevo y los de cada conjunto) que no están entre las agendas del taller reciben la etiqueta de la campaña (`WaCampana.etiqueta`, «Lista antiguos»), con `audiencia.sumar`, igual que una carga de CSV.
  - Una vez por taller: la marca queda en `vivo_horas['lista_antiguos']`. Sin teléfonos leídos no hace nada y lo vuelve a mirar hasta 7 días después del taller.
  - El grupo de antiguos no entra: esa gente ya está en la lista.
- **Qué se pierde:** quien entró al grupo después de la última vez que Dari lo abrió con la extensión no entra. El que agenda después de las 24 h queda en la lista, pero la campaña ya saltea a los que agendaron en los últimos 30 días, así que no lo invita.
- **Consecuencias:** sin la extensión en uso, la lista sigue igual que antes. La campaña filtra como siempre las bajas, el equipo, los alumnos y los clientes.

## ADR-W565: las reuniones que organiza team@ quedan abiertas: el lead entra sin pedir permiso

- **Fecha:** 2026-12-12 · **Subsistema:** Agendas 2.0 y Momentum (`app/services/meet_config.py`) · **Estado:** implementado.
- **Contexto:** las llamadas de los closers y de triage y las Momentum las organiza team@ (ADR-W127, W450, W478) e invitan al closer con el correo de Work, que en varios casos es un Gmail personal. Meet le pide permiso al lead que entra con otra cuenta, y solo el anfitrión o alguien de la organización puede admitirlo: Andrés no veía las solicitudes y Dari tenía que admitir desde team@ (Ágora, 12/12, llamada de Andrea Siavichay).
- **Decisión:** en el mismo `spaces.patch` que ya prende las notas (ADR-W128), las reuniones de team@ quedan con `config.accessType = OPEN`: quien tiene el link entra directo. No pide permisos nuevos: `meetings.space.settings` ya estaba. Las que se configuran con la cuenta del closer (`grabar_llamadas`) no cambian: ahí el closer es el anfitrión. Las reuniones de team@ ya agendadas se abrieron una vez por script.
- **Qué se pierde:** el control de entrada: cualquiera con el link entra sin que nadie lo admita.
- **Consecuencias:** sin migración. El link solo le llega al lead y al closer, así que el riesgo es bajo. Si el patch falla, la reunión queda como antes (con permiso) y el error va al log.

## ADR-W567: Stats de Agendamiento por días, por funnel, Setting aparte de Triage y en vivo con aviso

- **Fecha:** 2026-12-12 · **Subsistema:** Agendas 2.0 › Stats (`frontend/src/pages/agendas_v2/secciones/stats/`), `ui/avisoAgendas.js`, `data/adaptadorApi.js` · **Estado:** implementado.
- **Contexto:** Mario pidió ver Stats por días y filtrar por funnel (Workshop, Setting…), separar Setting de Triage en «Por closer», que «Por procedencia» diga de qué funnel y link viene cada agenda (salían códigos como «7w2z09») y verlo en tiempo real, con aviso cuando alguien agenda. Además el gráfico de agendas por día se veía roto: un recuadro oscuro enorme.
- **Decisión:**
  - Período: Hoy · 7 · 30 · 90 días y un calendario para elegir un día o un rango (hasta 180 días atrás, lo que trae `/estadisticas`), con atajos (ayer, esta semana, semana pasada, este mes, mes pasado). Los días son de calendario en la zona de quien mira: «7 días» es hoy y los seis anteriores desde las 00:00, no las últimas 168 horas. Un solo día se mira por hora, en columnas, contra el día anterior. Lo de antes es siempre el mismo largo justo antes.
  - Filtro de funnel (desplegable): un tipo (Workshop, Setting, VSL, Otro) o un funnel en particular. El de evento muestra solo los eventos del funnel elegido. El closer no lo ve: ya mira solo lo suyo.
  - «Por closer» pasa a dos tarjetas: Setting (los closers) y Triage (las personas con rol de triage, `esTriage`), lado a lado.
  - Procedencia: «tipo del funnel · link» con el color del funnel («Setting · Ana Torres», «Workshop · free», «Workshop» directo). En un funnel de setting el `?o=` es el código del setter (`codigo_setter`) y se muestra su nombre.
  - En vivo: con Stats a la vista el almacén pregunta `/version` cada 5 s (antes 15) y los leads se vuelven a pedir cada 30 s. Cada agenda sube la versión (`reservar`), así que entra sola.
  - Aviso: una reserva nueva (creada hace menos de 30 min) muestra un aviso abajo en todo Agendamiento, con «Ver». La campana de Stats prende la notificación del navegador: preferencia de cada navegador (`thalamus-avisos`), para todo el equipo; con ella prendida se sigue preguntando cada 30 s con la pestaña escondida. El closer solo se entera de las suyas.
  - El gráfico usaba la clase `lg`, la misma que la pantalla del login (`login.css`, sin prefijo, `min-height:100dvh` y fondo propio): pasa a `linea-g`. La grilla llega al múltiplo de su paso que cubre el máximo (el pico ya no queda por encima de la última línea).
- **Qué se pierde:** la ventana móvil de 24 h por día (ahora son días de calendario). Las notificaciones del navegador no llegan con Work cerrado (no hay service worker ni push).
- **Consecuencias:** sin migración ni cambios en el backend. Una consulta liviana más cada 5 s por pestaña abierta en Stats.

## ADR-W566: team@ invita el calendario de llamadas del closer, no su correo

- **Fecha:** 2026-12-12 · **Subsistema:** Agendas 2.0 (`app/agendas_v2/organizador.py`, `operacion.py`, `evento_sigue.py`, `app/api/external/agenda.py`) · **Estado:** implementado.
- **Contexto:** desde ADR-W450, team@ crea las llamadas e invita al closer por su correo, así que Google las pone en su calendario principal. Marlon había elegido en Work su calendario de llamadas («Sales Calls Invest») y desde el 10/12 sus agendas ya no caían ahí (Ágora, 12/12).
- **Decisión:** `organizador.invitado(user)` invita al calendario de destino que eligió en Work, si no es el principal y no conectó team@ como su cuenta (las sesiones de la Academia; ahí su destino es de team@). La cuenta conectada puede no ser la de Work: Mario entra a Work con thelearnation.com y conectó neurocogniciones.com. Google acepta un calendario como invitado y el evento aparece en él. Si no, sigue siendo su correo. Al pasar una agenda a otro closer se saca al anterior por su correo o por su calendario. Las llamadas próximas de Marlon y de Mario se pasaron una vez por script, sin avisos.
- **Qué se pierde:** el closer con calendario propio ya no figura como persona invitada: no recibe el mail de invitación de Google ni la ve en su calendario principal.
- **Consecuencias:** sin migración. Lo ocupado se sigue leyendo bien, porque ese calendario ya está entre sus calendarios de conflicto. Con team@ conectada como su cuenta (sesiones de la Academia), no cambia nada.

## ADR-W568: Revisar › Agendas con calendario, Ordenar dicho con palabras y el buscador como ícono

- **Fecha:** 2026-12-12 · **Subsistema:** Comercial › Revisar (`frontend/src/pages/comercial/components/`: `CalendarioAgendas.jsx`, `MenuOrdenar.jsx`, `BuscarPastilla.jsx`, `ordenFilas.js`, `tablasDef.js`) · **Estado:** implementado.
- **Contexto:** Mario pidió tres cosas en Revisar: ver las llamadas como calendario con closer, estado y segmento; que «Ordenar» diga la dirección según lo que se ordena («de la más próxima a la más alejada o lo opuesto» para el horario, «de mayor a menor» para cantidades) en vez de un «mayor a menor» igual para todo; y que el buscador sea un ícono con su caja flotante, así la barra entra en una línea.
- **Decisión:**
  - **Calendario:** botón «Calendario» en Agendas y Generadas (se recuerda en el navegador, `revisar.calendario`). Muestra las mismas llamadas que la lista: el período, los filtros y la búsqueda de la barra. Semana: siete columnas, cada llamada con su hora, cliente, closer (con su color), estado del post call (chip con el tono del backend) y segmento A/B/C/D. Mes: hasta tres por día con hora, nombre, color del closer y segmento; «+N» abre esa semana. Tocar una llamada abre el lead. Hoy queda marcado. Con el calendario se esconden Agrupar, Ordenar y Columnas, que no le aplican. En el celular la semana pasa a un día debajo del otro.
  - **Ordenar:** cada columna dice su `ordenTipo`: `agenda` (por cercanía a hoy: primero las que vienen, de la más próxima a la más lejana, después las que pasaron), `pasado` (más reciente o más antigua), `numero` (mayor o menor), `texto` (A → Z) o `sino`. El menú va por grupos (Fechas, Cantidades, Estado, Personas, Lead) y cada columna muestra sus dos direcciones con palabras; tocar el nombre elige la de siempre. La píldora dice qué ordena y cómo («Reunión · Más próxima»), y el encabezado de la tabla arranca por esa misma dirección. Se suman como ordenables cliente, fuente, triage, closer, pre call, post call, closing, setter, país, origen y segmento. La hora de una agenda se lee en UTC (como `cuandoDe`).
  - **Buscador:** un ícono que abre una caja flotante (`useEnPantalla`, fondo opaco) con el foco puesto y una X para borrar; Enter o Escape la cierran. Con algo escrito el ícono queda encendido con un punto.
- **Qué se pierde:** el buscador ya no se ve escrito sin abrirlo (queda el punto y el tooltip). Los tests de Revisar que escribían directo en el buscador tienen que abrirlo antes.
- **Consecuencias:** sin migración ni cambios en el backend. El calendario solo ve el período que trae Revisar: para otra semana fuera de él hay que cambiar el período.


## ADR-W569 · Las guías son obligatorias a los 3 días
- **Fecha:** 12/12/2026 · **Estado:** implementada · **Subsistema:** Guías (`app/api/guias.py`, `app/models/guia.py`, `frontend/src/guias/`). Sigue a ADR-W459.
- **Contexto:** en la reunión «Resultados» del 11/12, Mario pidió que cada función nueva tenga un aviso obligatorio: que aparezca al entrar, con 3 días de plazo, y que pasado ese plazo no se pueda hacer nada sin verlo («si no, no nos vamos a enterar»). Las guías mostraban un número en Herramientas, pero nadie estaba obligado a verlas.
- **Decisión:** `guias.version_at` guarda desde cuándo rige cada versión y cambia junto con los pasos. Cada persona tiene 3 días para verla, contados desde `version_at` o desde que entró al equipo si llegó después. Durante el plazo, al entrar a Work sale un aviso con «Verla» (una vez por carga) y la biblioteca dice cuánto falta. Vencido el plazo, la guía se abre sola al entrar y sigue desde el paso donde quedó. No se cierra hasta el final: sin cruz ni Esc, Herramientas y la biblioteca no la cortan, y no se salta adelante de lo ya visto. Simulando no se obliga.
- **Qué se pierde:** a la persona con una guía vencida, la guía le tapa la pantalla hasta terminarla, aunque tenga una llamada encima. Las guías que ya estaban cuentan desde el deploy.
- **Consecuencias:** migración `f4a2c8e6b0d1`. Editar los pasos de una guía la vuelve a hacer obligatoria para todos en 3 días: un retoque menor conviene hacerlo sin cambiar los pasos.

## ADR-W570: El resumen del día de Wins y Agendas, en vivo para el chat de la Academia

- **Fecha:** 12/12/2026 · **Estado:** implementada · Pedido de Santi · Academia ADR-397. Mockup aprobado: `docs/mockups/reporte-diario-agora/` (canales Wins y Agendas; los clientes y leads del mockup son ficticios).
- **Contexto:** arriba de los canales Wins y Agendas del chat va un resumen del día que se mueve durante el día. Los reportes del día llegan a la noche y no sirven para eso.
- **Decisión:** `GET /api/external/chat/resumen-dia` (ACADEMY_INBOUND, `services/resumen_dia_chat.py`). «Hoy» es el día del equipo (`ZONA_EQUIPO`).
  - Ventas: el cash de `FinancialSale` del día, con el mismo criterio que el reporte del closer; las ventas y señas por `parse_tipo_pago`; el ranking de closers por cash (los del equipo aunque vayan en cero; Mario o Santiago solo si vendieron); las llamadas de venta que faltan hoy y la próxima.
  - Agendas: las agendas nuevas creadas hoy en Agendas 2.0 (sin reagendas, 2ª llamadas, sesiones adicionales ni pases de triage), el ranking por quién la trajo (el setter, o el funnel si no hay setter: Workshop, VSL), los setters del equipo aunque vayan en cero, y cuántas había ayer a esta hora.
- **Qué se pierde:** nada. El reparto anuncios / inbound de las agendas del mockup no está: la agenda no lo guarda. En su lugar va «de setters / de funnels».

## ADR-W571: Cuotas por cobrar, lo primero en Seguir

- **Fecha:** 12/12/2026 · **Estado:** implementada · Pedido de Mario: «lo primero que me debería aparecer es las cuotas que tengo pendientes de cobrar… esta persona hizo una seña, le toca pagar hoy».
- **Contexto:** las cuotas vencidas o de hoy solo se veían abriendo el pool «Cobros» del riel, mezcladas con todos los clientes (también los al día). Para admin ese pool sale vacío.
- **Decisión:** `GET /closer/followups/cuotas` (`CloserFollowUpService.cuotas_por_cobrar`) lee el plan de cuotas: las pendientes vencidas, de hoy y de los próximos 7 días, una tarjeta por cliente. Quién ve cada una sigue el criterio de la cola de cobro, ahora en `_cobros_de` (el cobrador, y quien cobra lo suyo); admin ve todas. Los dados de baja no aparecen. «Saldo seña» cuando dejó seña y no pagó ninguna cuota; si no, «Cuota N de M». En Seguir va arriba de todo (`CuotasPorCobrar.jsx`), en una grilla con el color de su urgencia y el total por cobrar; la tarjeta abre el mismo modal de cobro.
- **Qué se pierde:** nada. El pool «Cobros» sigue igual.
- **Ajuste (12/12/2026, Mario: «como admin me tienen que aparecer las mías; yo podría seleccionar todas»):** en el mazo un admin entra con el rol closer y la regla del cobrador le dejaba la lista vacía. Ahora `alcance=mias` (por defecto) es lo que le toca por la regla del cobrador más los clientes de sus agendas y sus ventas (última cita, cita de la que salió el plan o el seguimiento, o un pago con él de vendedor); `alcance=todas`, solo con el rol admin (`Segmented` «Mías / Todas»). También entran los cobros agendados (seguimiento de cobro pendiente con fecha de hoy o anterior), que no son cuotas del plan: la tarjeta dice «Agendado» y abre ese seguimiento.
- **Ajuste 2 (12/12/2026):** un cliente con deuda 0 no aparece, aunque le quede una cuota sin marcar o un cobro agendado (`UMBRAL_DEUDA`).

## ADR-W572: Cuotas por cobrar: filtros, cobrable o no y «Pedir update» a quien cobra

- **Fecha:** 13/12/2026 · **Estado:** implementada · Pedido de Mario: filtrar por vencimiento (por vencer 7/14 días, vencidas en los últimos 7 días, el último mes, más de 30, o un rango de fechas), separar señas por convertir de cuotas de quienes ya pagan, marcar a mano qué es cobrable y pedirle a quien corresponde «¿qué pasó con esta persona?».
- **Decisión:**
  - Filtros en la pantalla (`CuotasPorCobrar.jsx`), sobre lo que trae `GET /closer/followups/cuotas` (ahora con `dias` hasta 365; 14 por defecto). Un cliente entra si alguna de sus cuotas cae en el rango y la tarjeta muestra esa. «Señas por convertir» = `tras_sena` (dejó seña y no pagó ninguna cuota), también para cobros agendados sin plan.
  - `clients.cobrable` (true / false / NULL, con quién y cuándo; migración e2d4f6a8c0b3). `POST /closer/followups/cuotas/cobrable {client_ids, cobrable}` marca una tarjeta o todas las filtradas (p. ej. señas de más de 30 días → no cobrables). Por defecto se ven las cobrables y las sin marcar.
  - «Pedir update» reusa los pedidos de actualización (ADR-W275) con destinatario: `pedido_actualizacion_service.crear(..., para=)`. Va a quien le cobra al cliente (`_responsable_de_cobro`: el cobrador, o el closer que cobra lo suyo) o a quien se elija; con varios, uno por cliente, con el detalle de cada cobro. La respuesta llega por la campanita y la tarjeta muestra si hay un update esperando o respondido.
- **Qué se pierde:** nada.
- **Ajuste (13/12/2026, Mario: «en formato tabla», «seleccionar más de uno», «pedir update es de los específicos… eso va a Ágora, a ventas general»):** la lista pasa a tabla (Cliente, Tipo, Vence, Monto, Update, acciones), ordenable por cliente, vencimiento y monto, con una barrita de urgencia por fila y el aura de marca en la cabecera. «Cuándo vence» es un desplegable con tildes (se suman los rangos; sin nada tildado, vencidas y próximos 7 días). Las filas se tildan: «Pedir update» es solo para las tildadas; 👍/👎 de la barra marcan las tildadas o, sin tildar, todas las filtradas. El pedido además sale en Ágora, canal Ventas · General (`cobros_agora.py`, `POST /chat/aviso` con canal `ventas`), con el cobro en cajas y la persona etiquetada por correo.

## ADR-W573: Seguir en pestañas y tablas, estadísticas en el riel y la barra de arriba compacta

- **Fecha:** 13/12/2026 · **Estado:** implementada · Pedido de Mario: pestañas Cobros / Tomadas / Sin tomar con filtros propios, todo en tabla, filtros de selección múltiple con íconos, el objetivo del día y las estadísticas en el riel, y la barra de arriba reducida (lupa en vez de buscador; el Reporte dentro de la barra).
- **Decisión:**
  - Seguir (`SeguimientosPane.jsx`) tiene tres pestañas, que suben a la barra de arriba (`#ws-barra`). Cobros: la tabla de cuotas y, debajo, «Otros cobros» (seguimientos de cobro de clientes que no están en las cuotas). Tomadas y Sin tomar: `SeguirTabla.jsx`, ordenable, con «Cuándo» (atrasados, para hoy, sin fecha), mes de la llamada y resultado, todos con tildes. El pool sin fecha deja de ser una sección aparte: es la opción «Sin fecha» de «Cuándo».
  - Cuotas: «Señas o cuotas» pasa a tres clases que se tildan (señas, cuotas sin pagos, cuotas con pagos; el backend suma `ya_pago`) y «Cobrable» también se tilda (cobrables, sin marcar, no cobrables; sin nada, las dos primeras).
  - El riel (`RailSeguir.jsx`) reemplaza los botones del pool: objetivo del día en anillo, pendientes por pestaña (atrasados y al día), cash posible (lo cobrable vencido y de los próximos 7 días, por clase, lo ya vencido y la ganancia potencial) y el pool sin fecha en tres botones. Los tres colores de clase están validados para daltonismo.
  - El header es la barra en todas las vistas: logo, lo que sube cada vista, lupa (Ctrl+P) y «+». El Reporte sube su cabecera (título, fecha, semana, Hoy / Historial, «Hoy no trabajé») en versión chica; en el espacio del setter queda como estaba.
- **Qué se pierde:** las tarjetas de seguimiento, el buscador y los filtros de programa y deuda dentro del pool, y el bloque «Objetivo de seguimientos del día» del centro. Con el riel cerrado no se ven las estadísticas.

## ADR-W574: Filtro por reglas en Seguir

- **Fecha:** 13/12/2026 · **Estado:** implementada · Pedido de Mario: un «superfiltro» como el de reglas que ya usa en otra app, pero más intuitivo y horizontal, para poder pedir cosas como «señas que ingresaron hace más de tantos meses».
- **Decisión:** los desplegables fijos de Cuotas y de las tablas de Seguir pasan a ser reglas (`Reglas.jsx`): cada una es una píldora en la misma fila (qué mirar, su valor, la cruz), se suman con «+ Regla» y se cumplen todas a la vez. No hay operador «es / no es»: las listas se tildan, los montos son «más de / menos de» y los tiempos «hace más de / hace menos de» N días, semanas o meses. Cuotas: Vence, Tipo, Ingresó (fecha de ingreso del cliente), Cobrable, Monto, Programa, Update y Cobra. Tomadas y Sin tomar: Cuándo, Llamada, Resultado, Intento, Origen y lo que puede dejar. Se filtra en el navegador sobre lo ya cargado; las reglas se recuerdan por pestaña y lo elegido con los desplegables anteriores se migra.
- **Qué se pierde:** no hay grupos ni «o» entre reglas (dentro de una lista, las opciones tildadas sí se suman).

## ADR-W575: Cuotas por cobrar cruzadas con la actividad en la Academia

- **Fecha:** 13/12/2026 · **Estado:** implementada · Pedido de Mario: poder combinar reglas con el uso de la plataforma («señas vencidas hasta 45 días y que han usado la plataforma»), por actividad en las últimas 24 horas, 7, 14 o 30 días y por ejecuciones subidas.
- **Decisión:** `cuotas_por_cobrar` suma a cada cliente `academia` (estado, última actividad vista, ejecuciones, racha, horas), leído de la foto que Work ya guarda (`academy_snapshot_service.bloques_por_cliente`): una consulta local, sin pedirle nada a la Academia al abrir la lista. Dos reglas nuevas en Cuotas, «Actividad» (últimas 24 horas, 7, 14, 30 días, hace más de 30, sin actividad vista, sin acceso) y «Ejecuciones» (más de / menos de), y una columna «Academia» ordenable. De paso, las cuotas de planes viejos sin cliente propio toman el de la cita que los originó (antes no aparecían).
- **Qué se pierde:** nada. La fecha de actividad es la que deduce la foto (la Academia no informa la última vez que estudió): su precisión es la de la sincronización, así que «últimas 24 horas» puede quedarse corta.

## ADR-W576 · Pendientes de calificar en Setting › Analizar
- **Fecha:** 14/12/2026 · **Estado:** implementada · **Subsistema:** Setting › Analizar (`setting_analizar_service`, `setting_analizar_listas`, `columnasClaves.jsx`, `useColumnas.js`). Pedido de Mario por Loom (Ágora, Marketing, mensaje 24903).
- **Contexto:** el % cualificados de una palabra se leía como bajo o raro sin saber cuántos entrantes todavía no se marcaron. Los datos ya estaban (sin respuesta y conversando) pero no había columna en la tabla de palabras clave.
- **Decisión:** columna «Pendientes» (sin respuesta + conversando) después de «% cualif.», con su % sobre entrantes y la lista de esas personas al tocarla (`que=pendientes`). Suma en «Otras, sin gasto» y en el total. Una columna nueva entra después de la que la precede por defecto, también en el orden que cada uno guardó (antes iba al final).
- **Qué se pierde:** nada; es una columna más, se puede ocultar.
- **Consecuencias:** Mario ve qué parte de cada palabra falta calificar antes de decidir si la apaga.

## ADR-W577 · Inbox: una etapa elegida trae todas las de esa etapa
- **Fecha:** 14/12/2026 · **Estado:** implementada · **Subsistema:** Inbox (`automatizaciones/api.py` `listar_conversaciones`, `fases.candidatas`, `Conversaciones.jsx`). Acordado en Ops y Ventas del 14/12 (Paula no veía sus conversaciones en propuesta, link y compromiso).
- **Contexto:** la bandeja trae las 500 conversaciones más recientes («Cargar 500 más» hasta 2000) y los filtros miran solo esas. De las 25 de Paula en propuesta, link y compromiso, en las primeras 500 había 6; el resto estaba entre la 600 y la 1450.
- **Decisión:** con etapas elegidas en el filtro, la pantalla pide aparte `?fases=…` y el servidor devuelve todas las conversaciones en esas etapas, sin tope y solo esas. Para no calcular la etapa de las 6.600, primero acota a las marcadas en esas etapas (Link también por el link enviado); Apertura, Conexión y Confirmación salen de lo que pasó y no se acotan. La lista general y sus contadores siguen igual. «Cargar más» aparece también cuando el filtro no muestra ninguna.
- **Qué se pierde:** con Confirmación (o Apertura, Conexión) elegida, el pedido tarda unos 2,5 s porque mira todas.
- **Consecuencias:** el filtro por etapa sirve para tener a toda la gente de esa etapa, no solo la reciente.

## ADR-W578 · Los recordatorios de los flujos cuentan como seguimiento
- **Fecha:** 14/12/2026 · **Estado:** implementada · **Subsistema:** Inbox, seguimientos hechos (`automatizaciones/seguimientos_hechos.py`). Pedido de Paula en Ops y Ventas del 14/12: «que todos los seguimientos automáticos cuenten como seguimiento, así los puedo filtrar».
- **Contexto:** solo contaba el nodo «seguimiento» de la cadencia (ADR-W343). Los recordatorios de los flujos que salen cuando el lead no contesta (perfil_recordatorio, examen_recordatorio, sintoma_recordatorio, seguimiento_doc: unos 1.350 mensajes en 14 días) no sumaban, y el filtro por seguimientos hechos los dejaba afuera.
- **Decisión:** cuenta como seguimiento automático el mensaje del motor que sale del nodo «seguimiento» o de cualquier nodo al que un flujo publicado llega por la salida «sin respuesta». Sale de los flujos (se relee cada 5 minutos), así un recordatorio nuevo cuenta solo. «olvido» (el primer mensaje del flujo de la historia) no es seguimiento.
- **Qué se pierde:** nada; las estadísticas del setter siguen sin contar lo automático.
- **Consecuencias:** en la última semana, las conversaciones con algún seguimiento pasan de 731 a 1.136. La numeración de seguimientos del chat también los cuenta.

## ADR-W579 · Nadie toma el horario de otra agenda
- **Fecha:** 14/12/2026 · **Estado:** implementada · **Subsistema:** Agendas 2.0 (`agendas_v2/desplazar.py`, `operacion.crear_evento`). Pedido R1 de Mario en el Ágora (Equipo, mensaje 24938): el 12/12 Zaichi (A, workshop) tomó el horario de Joseph Whyte (C), no había triage libre y Joseph quedó con Andrés para reagendar. «Que no pase eso: si ya tiene un horario, que siga guardado y que escoja otro el nuevo lead… mejor que no choquen, sino podemos perder leads».
- **Contexto:** desde ADR-W082 un lead A/B, y desde la Momentum también una sesión de la Academia, podía tomar el horario de una C/D; la C/D pasaba al triage o, sin triage libre, quedaba para reagendar.
- **Decisión:** `desplazar.TOMA_HORARIOS = False`. `desplaza()` y `libres()` ya no liberan nada: un horario ocupado está ocupado para todos, también para la Momentum, y el lead nuevo elige otro. Los eventos nuevos de una C/D nacen ocupados en Google. Las C/D de antes siguen «Disponible» en Google y siguen bloqueando en Work (`sigue_en_google` con `desplazable`). El código queda: se vuelve a prender con la constante.
- **Qué se pierde:** un A/B ya no consigue el horario de una C/D; si no hay otro, ve menos horarios.
- **Consecuencias:** no hay más agendas desplazadas ni avisos «Agenda para reagendar» por esto. Las que ya estaban desplazadas siguen su curso.

## ADR-W580 · «Ya pasaron»: el triage marca el motivo de las llamadas de los closers que no ocurrieron
- **Fecha:** 15/12/2026 · **Estado:** implementada · **Subsistema:** Confirmar del triage (`confirma_por_todos.sin_pasadas_de_otros` y `pasadas_de_closers`; `/closer/deck?step=confirmations&pasadas=1`, `pasadas` en `/deck/counts`; `CloserWorkflowPage.jsx`) y Agendas 2.0 (`agendas_v2/movidas._seguir_organizadas`). Pedido de Dari en el Ágora (Conversación, mensajes 25029 y 25030), por indicación de Marlon (Loom «Correcciones clave de métricas y asistencia», 11/12). Forma decidida por Santi: el closer no se desentiende del motivo y lo de los closers no se mezcla con lo de Dari.
- **Contexto:** Dari confirma las llamadas de todos los closers (ADR-W200), pero pasada la hora se le iban: en Confirmar al cambiar el día, y su Llamadas mostraba solo las suyas. Ella sabe si el lead no vino, canceló o reagendó y por qué; el closer, lo que pasó en la llamada. Además, Ernesto (agenda #7443, organizada por team@) lo reagendó al miércoles en Google y Work lo seguía mostrando atrasado: desde el 11/12 las agendas de team@ no se vinculan al calendario del closer (`trazabilidad.vincular`) y `movidas` no las miraba.
- **Decisión:** pasada su hora, la llamada de otro closer sale del tablero de Confirmar del triage y va a «Ya pasaron», un `Segmented` arriba del tablero («Por confirmar» · «Ya pasaron N»): las de otros closers, sin Momentum, de los últimos 14 días, que nadie reportó. Llamadas del triage sigue con las suyas solamente. Tocar una abre la ficha en Confirmación, donde Canceló, No show y Reprogramar piden el motivo aunque ya estuviera confirmada (`estado.confirmable` sigue en `sin_reportar`). El closer sigue reportando su llamada como siempre y ve el motivo que dejó el triage en la ficha. Las agendas de team@ se leen con la cuenta de team@ (`organizador.dueno`) y se siguen solo si se movieron; cancelar sigue sin hacerse por ahí.
- **Qué se pierde:** si el closer reporta primero (por ejemplo, No asistió con su motivo), la llamada sale de «Ya pasaron» y el triage ya no la ve ahí. Una llamada de otro closer que está ocurriendo ya no figura en el tablero de Confirmar.
- **Consecuencias:** sin migración. Al 15/12 «Ya pasaron» tiene 4 (dos de Jean Carlo, del 20 y 28/11). `movidas` hace una lectura a Google por cada agenda vigente de team@ cada 15 min (23 al 15/12). Ernesto pasa al miércoles en la próxima vuelta del reloj.

## ADR-W581 · El chat rotula como seguimiento los recordatorios de los flujos
- **Fecha:** 15/12/2026 · **Estado:** implementada · **Subsistema:** Inbox, conversación (`automatizaciones/api.py`, campo `auto` de cada mensaje; `conversaciones/RachaLead.jsx` `esAuto`). Pedido de Paula en el Ágora (General, mensaje 25026: «que figure como seg»), sigue a ADR-W578.
- **Contexto:** desde ADR-W578 el servidor cuenta como seguimiento el recordatorio de un flujo que sale cuando el lead no contesta («Holaaa, entoncesss cuál sería tu caso?»), pero el chat solo reconocía como automático el nodo «seguimiento» de la cadencia: la burbuja decía «Automático» sin «Seguimiento N · auto» y la racha de la tarjeta no lo sumaba.
- **Decisión:** cada mensaje trae `auto` (`seguimientos_hechos.es_auto`, la misma regla del servidor) y `esAuto` lo usa; sin el campo, vale la regla de antes.
- **Qué se pierde:** nada.
- **Consecuencias:** sin migración. El chat, el filtro y el reporte dicen lo mismo sobre qué es seguimiento.

## ADR-W582 · Las tareas de reuniones pueden quedar en espera
- **Fecha:** 15/12/2026 · **Estado:** implementada · **Subsistema:** tareas de reuniones (`reuniones_learnito.acciones.espera`, `tarjeta.estado`, `tarjeta.mias`; herramienta Reuniones). Academia ADR-406, Leadership ADR-057.
- **Contexto:** Santi tenía en «Para vos» tareas de la reunión «Edu: Estrategia» del 14/12 (t5 y t7) que dependen de que Mario defina el Quick Start nuevo. Solo se podían dar por hechas, cambiar de fecha, delegar o eliminar: ninguna dice «esto espera a otro».
- **Decisión:** acción **En espera** y su vuelta, **Retomar**. Una tarea en espera tiene estado `en_espera`: no entra en `mias` («Me piden» de la Academia) ni en lo pendiente de la tarjeta. Si en Leadership ya es tarea o project, se pone en espera allá (`PATCH` con `espera`) y lo que diga Leadership manda; una captura sin definir no tiene ese estado allá, así que queda marcada solo en Work (`espera` en la tarea).
- **Qué se pierde:** una captura en espera sigue viéndose en el Inbox de Leadership como cualquier otra.
- **Consecuencias:** sin migración. Modelo vivo: `docs/MODELO/REUNIONES.md` §6.

## ADR-W583 · La guía se lee bien en todos los temas, se puede adelantar y abre en su pantalla
- **Fecha:** 16/12/2026 · **Estado:** implementada · **Subsistema:** Guías (`frontend/src/guias/`). Ajusta ADR-W459 y ADR-W569.
- **Contexto:** Mario (16/12) vio la guía del closer sobre el Portal: tarjeta blanca con el texto blanco del tema oscuro (no se veían título, texto, contador ni cruz), el botón de la lista en rojo, sin poder adelantar, y el paso «Tu dock» abierto en otro lugar. Pidió poder adelantar leyendo y que tenga movimiento.
- **Decisión:**
  - La tarjeta usa los pares de color de los componentes estándar (`--ln-popover-bg` con `--ln-text-out`, mismas caídas que `--ui-*`): fondo y texto siempre del mismo tema.
  - Obligatoria: se puede avanzar sin esperar a la voz, un paso por vez (no se salta a un paso que no pasó por la pantalla). Se cierra al llegar al último paso, no al terminar de escucharlo.
  - Un paso sin pantalla toma la del último paso que tuvo una (o la primera de la guía); la heredada solo cambia de página, no de pestaña. El dock lleva `data-guia="dock"`, `dock-nav` y `dock-<sección>`; `data-guia` se compara sin mayúsculas.
  - La tarjeta aparece cuando ya sabe dónde va y, mientras busca el elemento del paso siguiente, se queda en su lugar (antes pasaba por el centro).
  - Movimiento: entrada de la tarjeta, pasos que entran desde el lado al que se va, palabras en cascada y marcadas al leerse, una barra con un tramo por paso que se llena y se toca para ir, ondas de voz, play que late, ping del foco y tilde que se dibuja al final. Con «reducir movimiento» no hay animaciones.
- **Qué se pierde:** la obligatoria ya no asegura que se escuche cada paso, solo que pase por la pantalla.

## ADR-W584 · Elite Learners y el registro de venta rediseñado
- **Fecha:** 16/12/2026 · **Estado:** implementada · **Subsistema:** Ficha, pestaña Resultado, rama venta (`arbolResultado.preguntas.js`, `arbolResultado.elite.js`, `tabs/PlanCuotas.jsx`, `tabs/PasoOfertaElite.jsx`, `tabs/OpcionesVenta.jsx`, `tabs/RielVenta.jsx`); venta (`Sale.offer_detail`, `SheetsService.post_to_sheets`). Pedido y mockup de Mario, aprobado el 16/12/2026 («implementalo tal cual»).
- **Contexto:** cuando no cierra ni Ace Learners (500 USD) ni Residency Roadmap, el closer arma una oferta a medida y no había dónde registrarla. Además, el registro de venta pedía el plan de cuotas todo junto (contador, modo y cronograma), con montos iguales salvo que se tocaran en una tabla, y las opciones eran neutras: no se distinguía de un vistazo un sí de un no.
- **Decisión:**
  - Programa nuevo **Elite Learners (EL)**. Los programas van en una fila, del más completo al más simple (SI, RR, EL, AL, LT), cada uno con su color, ícono y un «?».
  - Con EL, una pantalla «¿Qué le ofreciste?»: individuales, grupales semanales (días por semana, hasta 5: el mismo tema se da a la tarde y a la noche) y correcciones por ejecución, con − y + y una explicación animada cada uno, más «Sumar otra cosa». Viaja como `oferta_elite`, se guarda en `Sale.offer_detail` (JSON, migración `a7c3e9f1b2d4`) y no va a Sheets.
  - «¿Cómo paga?»: Seña, Split pay, Pay in full y «Ya es alumno», que abre Renovación y Upsell. Los avisos de `allowed_types`, la liquidación del saldo y los meses de la renovación siguen igual.
  - La plata: primero el medio de pago (el `Select` estándar con íconos), después el precio y lo cobrado hoy.
  - El plan de cuotas de la venta: primero cuántas (1 a 6), después cada cuota de a una, cuánto (sugiere partes iguales de lo que falta y la última es lo que falta) y cuándo (la semana, el mes en un calendario chico y atajos), con «Aceptar cuota k» y el plan que se arma al lado. La seña es lo mismo con una sola cuota. Siempre en fechas a mano (`installmentMode: 'custom'`). La Momentum con plan sigue con `PasoPlan`.
  - El acceso a la Academia se da siempre: salen de la pantalla el interruptor, «Inicia el» y «Acceso hasta» (quedan el día de la venta y el vencimiento de siempre del backend).
  - Cada opción lleva el color de lo que significa (sí verde, no rojo, después amarillo) con su ícono que se dibuja y humo; las raíces con humo de su color; el riel de la venta arriba con tildes; «Anterior» redondo; «Venta guardada» con humo verde y ondas.
  - «Elite Learners» se reconoce antes que «learner» (Ace Learners) en `PROGRAM_KEYWORDS`, `PALABRAS_DE_PROGRAMA` y `_program_from_examen`.
- **Qué se pierde:** el plan mensual de la venta (mismo día de cada mes) y más de 6 cuotas; elegir en la venta desde cuándo corre la suscripción o hasta cuándo dura el acceso.
- **Consecuencias:** migración `a7c3e9f1b2d4` (columna `sales.offer_detail`). EL todavía no tiene tasa propia de comisión ni de fulfillment (`comision_tasas_service.PROGRAMAS`, `fulfillment_commission_service`) ni producto de la Academia vinculado: hasta que se definan, el acceso a la Academia de una venta EL avisa que falta el producto. Los tests del árbol que miran el orden y los nombres de programas y tipos de pago quedan por actualizar.


## ADR-W585: las reuniones de «🎥 Team Meetings» vuelven a la Agenda y Learnito las anuncia en su canal

- **Fecha:** 2026-12-16 · **Subsistema:** Reuniones del equipo (`agendas_v2/reuniones_fechas.py`, `reuniones_learnito/anuncios.py`, `api/external/agenda_reuniones.py`) · **Estado:** implementado.
- **Contexto:** desde la mudanza a team@ (ADR-W134) las reuniones del equipo viven en Google y no en la Academia, así que la Agenda de la Academia dejó de mostrarlas (solo dibujaba sus reuniones propias, ADR-136 de la Academia). Y nadie avisaba en el chat que una reunión grupal estaba por empezar.
- **Decisión:** Work lee las fechas una por una (caché de 2 minutos) y las da por persona (`GET /agenda/equipo/{email}/reuniones`); la Academia las suma a la Agenda como reunión con su Meet. Cada 5 minutos Learnito anuncia en el canal del equipo las que empiezan en 20 minutos con dos o más invitados (el criterio de grupal de ADR-W521), etiquetándolos. El canal de cada serie está fijo en código (`anuncios.CANALES`), elegido a mano con las 14 series del 16/12; las de Mario y Santiago solos van a Desarrollo.
- **Qué se pierde:** una serie nueva no se anuncia hasta sumarla al mapa (el sistema para elegir el canal viene después). En la Agenda no abren notas (no son reuniones de la Academia).
- **Consecuencias:** sin tablas; lo anunciado queda en `integrations.reuniones_learnito.anunciadas`. Par en la Academia: ADR-416, Agenda (StaffAgenda + TeamCalendarMeetings).

## ADR-W586: sesiones 1 a 1 del Ágora en «🎥 Team Meetings»

- **Fecha:** 2026-12-16 · **Subsistema:** Reuniones del equipo (`agendas_v2/sesiones_agora.py`, `api/external/agenda_sesiones.py`) · **Estado:** implementado.
- **Contexto:** la Academia suma sesiones 1 a 1 que una persona del equipo le propone a otra en el Ágora y la otra acepta ahí (Academia ADR-417, mockup aprobado por Santi el 16/12). Al aceptarse tienen que quedar como las reuniones del equipo: en Team Meetings de team@, con Meet y notas. `POST /agenda/reuniones` las creaba en el calendario de quien organiza, no en ese.
- **Decisión:** endpoints aparte, `POST /agenda/sesiones`, `PATCH` y `DELETE /agenda/sesiones/<id>`, que escriben con team@ en Team Meetings una reunión de una sola vez: Meet de team@ con notas, transcripción y grabación automáticas (`activar_artefactos`) y la marca de `asegurar_notas`, y Google les avisa a los dos. Mover cambia solo el horario (mismo Meet). Acá no se guarda nada: la Academia guarda el event_id.
- **Qué se pierde:** si team@ no está conectada o no puede editar Team Meetings, la sesión no se crea (la Academia lo avisa y la propuesta queda pendiente). No entran al anuncio de 20 minutos de ADR-W585 (son de a dos): las avisa la Academia en la directa.
- **Consecuencias:** sin tablas. Aparecen solas en la Agenda de la Academia (`reuniones_fechas` lee las de una sola vez); se limpia su caché al crear, mover o borrar.

## ADR-W587: sesiones del Ágora que se repiten

- **Fecha:** 2026-12-16 · **Subsistema:** Reuniones del equipo (`agendas_v2/sesiones_agora.py`, `api/external/agenda_sesiones.py`) · **Estado:** implementado. Sigue a ADR-W586; par en la Academia: ADR-418.
- **Contexto:** las sesiones del Ágora ahora pueden ser de un grupo y repetirse (reuniones regulares, pedido de Santi del 16/12).
- **Decisión:** `POST` y `PATCH /agenda/sesiones` aceptan `repetir` = {frecuencia: weekly|weekdays, tz}: la sesión es una serie semanal en Team Meetings (el día del primer horario, o de lunes a viernes) con la hora local de esa zona, para que no se corra con el horario de verano. Mover cambia la serie entera. Borrar una serie que ya tuvo fechas la corta hoy con `UNTIL` (lo pasado queda, con sus notas); si no tuvo ninguna, la borra. Los grupos no cambian nada acá: son más invitados.
- **Qué se pierde:** sin fecha de fin ni fechas salteadas desde el Ágora.
- **Consecuencias:** sin tablas. Como cualquier serie de Team Meetings, la toman `asegurar_notas` y Leadership (rituals, ADR-W134). El anuncio de 20 minutos de ADR-W585 no las toma (no están en `anuncios.CANALES`): avisa la Academia en la conversación.

## ADR-W588: las agendas de cada día para el calendario de Agendas en el chat de la Academia

- **Fecha:** 2026-12-17 · **Subsistema:** chat de la Academia (`services/resumen_dia_chat.py`, `api/external/academy_chat.py`) · **Estado:** implementado. Sigue a ADR-W570; par en la Academia: ADR-421.
- **Contexto:** el día de Agendas pasa a la columna de la derecha del canal, con un mini calendario para ir para atrás y ver cuántas agendas hubo ayer y otros días (pedido de Mario, 17/12/2026). `/chat/resumen-dia` solo da hoy y ayer a esta hora.
- **Decisión:** `GET /api/external/chat/agendas-por-dia?desde=YYYY-MM-DD&hasta=YYYY-MM-DD` (ACADEMY_INBOUND, `agendas_por_dia`): por cada día del equipo (`ZONA_EQUIPO`) el total de agendas nuevas, de setters, de funnels y el ranking de quién las trajo (solo quien trajo alguna, hasta 6). Mismo criterio que «agendas de hoy» (`_nueva`, `_quien`, por `created_at`); hoy cuenta hasta ahora; hasta 62 días por pedido, una sola consulta. `/chat/resumen-dia` suma `fecha` (ISO) para que la Academia sepa qué día es hoy.
- **Qué se pierde:** nada. La Academia guarda los días pasados 6 horas: si una agenda deja de contar como nueva (se marca como reagenda o pase de triage), ese día se corrige con ese atraso.


## ADR-W589: las agendas del chat de la Academia cuentan como los números de Dirección
- **Contexto:** el calendario de Agendas del chat (ADR-W588, Academia ADR-421) mostró 13 agendas el 16/12 y Mario no lo creía. «Agendas de hoy», «ayer a esta hora» y el calendario contaban cada cita con `agenda_payload` que no tuviera las marcas de reagenda, 2ª llamada, sesión adicional o pase de triage (`_nueva`). Los números de Dirección (Revisar, Analizar, `ComercialService.generadas`) sacan además el marcador de cualificado del mazo, las filas que no cuentan (`agendas_vigentes`), la reagenda que la sincronización crea sin marca (ADR-W115) y cuentan una vez por persona.
- **Decisión:** `resumen_dia_chat._nuevas(inicio, fin)` es la única forma de contar del chat (hoy, ayer a esta hora y cada día del calendario): `_nueva` + `no_es_marcador` + `agendas_vigentes.vigentes` + sin la persona que ya tenía agenda (cita o fila del tablero sin duplicar) en los 60 días anteriores a ese día (`REAGENDA_DIAS`, el de `comercial_agendas`) + una vez por persona por día. El ranking y setters/funnels salen de las mismas filas.
- **Qué se pierde:** nada que fuera una agenda nueva. Una persona que vuelve a agendar dentro de los 60 días no suma ese día (igual que en Revisar). La Academia guarda los días pasados 6 horas: el calendario se corrige con ese atraso.
- **Test:** `tests/services/test_resumen_dia_chat_agendas.py` (con el código anterior el día daba 5 donde hay 2 personas).

## ADR-W590: el anuncio de las entradas que Meta manda sin él se deduce por la palabra

- **Fecha:** 2026-12-17 · **Subsistema:** Automatizaciones y Marketing (`services/anuncios_inferencia_service.py`, `meta_ads_service._cerrar_sincronizacion`, `AutEjecucion.meta_ad_inferido`) · **Estado:** implementado.
- **Contexto:** unas dos de cada tres entradas por palabra llegaban sin anuncio. En los webhooks crudos (16/12/2026) se ve que Meta manda el anuncio solo si la persona toca el botón del anuncio. Si abre el chat desde el anuncio y escribe la palabra, llega el texto solo, sin `referral` ni evento aparte. Las conversaciones que Meta cuenta por palabra (11 a 15/12) coinciden con las entradas de Work con y sin anuncio, así que las que llegan sin él vienen igual de los anuncios. Sin anuncio, la persona caía en el conjunto principal de la palabra (el de más gasto), que a veces es uno de landing sin DMs.
- **Decisión:** por día de la cuenta publicitaria y palabra, se miran los anuncios de esa palabra con conversaciones en Meta ese día. Si un conjunto junta el 80 % o más, la entrada por DM va al anuncio de ese conjunto con más conversaciones y queda marcada `meta_ad_inferido`. Si la palabra se reparte entre conjuntos, no se elige. Corre al final de cada sincronización de Meta (la diaria y la liviana) sobre sus días, y rehace lo deducido con los números nuevos. Lo que trajo Meta no se toca, y los comentarios quedan afuera.
- **Qué se pierde:** dentro del conjunto, el anuncio es el de más conversaciones, no necesariamente el que vio esa persona. Una palabra que también se pide en historias u orgánico se atribuye al anuncio ese día.
- **Consecuencias:** migración `b3e5d7f9a1c2` (columna `aut_ejecuciones.meta_ad_inferido`). Quienes leen `meta_ad_id` (atribución por conjunto, Setting › Change, funnel de la bandeja) usan lo deducido sin cambios. En seco, del 11 al 16/12: 269 de 672 entradas sin anuncio; CEREBRO (repartida entre ROAS MAX y Lead Magnet) queda afuera. Pendiente aparte: atribuir comentarios por la publicación del anuncio.

## ADR-W591: los mensajes del grupo del día del taller siguen a la hora de inicio

- **Fecha:** 2026-12-17 · **Subsistema:** Workshop (`services/workshop_mensajes_service.seguir_inicio`, `workshop_agenda_service.aplicar_agenda`, plan estándar del broadcast del taller) · **Estado:** implementado.
- **Contexto:** los mensajes que Dari pega en el grupo (ADR-W460) guardan una hora de reloj de Argentina. El estándar se escribió para un taller a las 13:30, pero los talleres del 19 y 26/12 están a las 17:00: el link «15 min antes» quedaba a las 13:15. La extensión «Work» (ADR-W561), «Hoy te toca» y la campanita avisan con esa hora, así que avisaban mal. Además, tres pasos del broadcast (Dolor 2, Dolor 3 y Caso Kiandra) estaban como 16, 15 y 14 h antes del inicio: con el vivo a las 17:00 salían de 1 a 3 de la mañana.
- **Decisión:** cuando cambia la hora de inicio de un taller, sus mensajes del día del taller que no salieron se corren con la misma diferencia de reloj (`seguir_inicio`); los de días anteriores (bienvenida, calentamiento, recordatorio) quedan con su hora. Una sola vez, el estándar y los talleres del 19 y 26/12 pasaron de la base 13:30 a la de 17:00 (+3:30). Los tres pasos del broadcast pasan a hora fija la noche anterior (21:30, 22:30 y 23:30), en el estándar y en los planes del 19 y 26/12.
- **Qué se pierde:** un mensaje del día del taller que se quiera a una hora fija, independiente del vivo, también se corre. Si el corrimiento cruza la medianoche, el mensaje cambia de día y deja de seguir la hora. Los tres pasos del broadcast ya no se mueven si el vivo cambia de hora.
- **Consecuencias:** sin migración ni cambios de pantalla. El estándar sigue anclado a la hora con la que se crean los talleres (`talleres_auto`, 17:00): si esa hora cambia, el estándar se corre a mano igual que hoy.

## ADR-W592: el reporte de Marketing de las 9:00 y sus cifras por día para el Ágora

- **Fecha:** 2026-12-17 · **Subsistema:** Marketing (`services/reporte_marketing`, `GET /api/external/chat/marketing-por-dia`, job `reporte_marketing` del scheduler) · **Estado:** implementado · Academia ADR-425 · Mockup: `docs/mockups/reporte-marketing-agora/`.
- **Contexto:** Mario (reunión de Marketing del 16/12) pidió por el Ágora, a las 9:00, lo de ayer: leads totales, de Workshop y de Setting, cualificados, agendas y los costos por lead, por cualificado y por agenda; los lunes, la semana; y en el canal, el día con un calendario como en Agendas. La cualificación venía cayendo (≈45 % a principios de diciembre, 20 % el 16/12).
- **Decisión:**
  - Las cifras de cada día salen de una sola consulta del tablero de Marketing (`anuncios_service.tablero`, base alta): leads y cualificados de Setting de las palabras sin archivar, leads de Workshop por clic al grupo, gasto de Meta por embudo (ADR-W496) y agendas por día de alta de cada fuente. 25 días se cuentan en unos 4 s.
  - A las 9:00 de La Paz (`ZONA_EQUIPO`), la tarjeta del día anterior contra el anterior, con la línea de 7 días de cada cifra; los lunes también la de la semana contra la anterior, con los 7 días en barras y corona al día con más agendas. Va a Marketing › Reportes (`canal: reportes-marketing`, campo `marketing`), armada: la Academia solo la dibuja.
  - Alarma: % de cualificación debajo de 3/4 del de las dos semanas anteriores, o $ / cualificado un tercio arriba.
  - `chat/marketing-por-dia?desde&hasta` (hasta 62 días) da las sumas de cada día para la columna del canal.
- **Qué se pierde:** cualificados solo de Setting (en Workshop no se saben). Las agendas del día por rango pueden diferir de la tarjeta de un solo día del hub, que corta en UTC.
- **Consecuencias:** sin migración. Se descartó un canal único de reportes de todas las áreas filtrado por dirección: se perdía la columna del día de cada canal.


## ADR-W593: tocar el botón de un mensaje del grupo cuenta como mandado

- **Fecha:** 2026-12-17 · **Subsistema:** Workshop (`workshopDari/Hoy.jsx`, extensión «Work» `extension/whatsapp.js` 1.0.1) · **Estado:** implementado.
- **Contexto:** los mensajes del grupo (ADR-W460) se marcaban como mandados a mano en «Hoy te toca», o por la extensión (ADR-W561) solo si Dari usaba «Dejar listo en el chat» y la extensión veía salir el mensaje en los 15 minutos siguientes. Al copiar desde Work y pegar en WhatsApp no se marcaba nada: del 14 al 16/12 ningún mensaje quedó marcado.
- **Decisión:** tocar «Copiar y abrir» en «Hoy te toca» o «Dejar listo en el chat» en la extensión marca el mensaje como mandado en ese momento. Se saca la espera del mensaje en el chat.
- **Qué se pierde:** si Dari copia el texto y no lo manda, figura como mandado. Se puede destildar a mano.
- **Consecuencias:** la extensión pasa a 1.0.1; el popup avisa que hay versión nueva a quien tenga la 1.0.0, que se vuelve a bajar desde Work.


## ADR-W594: «De link a agenda» por cohorte

- **Fecha:** 2026-12-17 · **Subsistema:** Analizar con Setters y «Mis datos» (`automatizaciones/link_cohorte`, `services/setter_analitica`, `DashboardSetters.jsx`) · **Estado:** implementado.
- **Contexto:** la tasa era agendas reportadas del período ÷ links del reporte del período: dos conteos sueltos. Un link de un día agenda otro y una agenda que no queda a nombre del setter no sumaba. Pau avisó que le daba 50 % y era más: del 1 al 16/12, 26 / 47 = 55 %, y de esas 47 personas agendaron 36.
- **Decisión:** de las conversaciones del setter que llegaron a Link por primera vez en el período (`IgFase`, la misma marca que cuenta el reporte), cuántas agendaron: pasaron a Confirmación, el Inbox la dio por agendada o hay una agenda de un cliente con su Instagram (`progreso.agendas`). El panel dice «36 de 47». Sin ningún Link marcado en el período (antes del Inbox) queda la cuenta del reporte. Por canal sigue «—».
- **Qué se pierde:** el número ya no sale solo de lo que cargó el setter, y las conversaciones del final del período todavía pueden agendar: la tasa de los últimos días sube sola.
- **Consecuencias:** sin migración. Pau 76,6 %, Elias 70,6 %, equipo 73,5 % (1 al 16/12). La usa también la métrica `conv_link` de Learnito.

## ADR-W595: «Workshop de la semana» muestra solo lo que hace Dari

- **Fecha:** 2026-12-17 · **Subsistema:** Workshop (`workshopDari/WorkshopVentana.jsx`, `Hoy.jsx`, `Lateral.jsx`; `extension_service.registrar_visto`, `workshop_semana_service.estado`; extensión 1.0.2) · **Estado:** implementado. Mockup: `docs/mockups/workshop-semana/v2.html`, variante A.
- **Contexto:** en Marketing del 16/12 Mario pidió que la pantalla de Dari sea una checklist de lo que tiene que hacer: si los envíos automáticos no son de ella, no necesita esa información. La pantalla mostraba el estado de la campaña de antiguos, las landings, los anuncios de Meta y los recordatorios privados, y le pedía un grupo de WhatsApp por cada conjunto de anuncios (6 esta semana, con el nombre interno del conjunto), que es opcional y no sigue el método de dos grupos por taller.
- **Decisión:** «Hoy te toca» a la izquierda: instalar la extensión si no está conectada, pegar el grupo nuevo y el de antiguos, los mensajes al grupo del día, el grupo nuevo del taller siguiente (el día del vivo) y el vivo. Si el día no tiene mensajes, dice cuál es el próximo. A la derecha: si la extensión está conectada, «Tu semana» (un punto por mensaje de cada día) y «Números del taller» (en el grupo, en vivo, pitch, agendaron). Se sacan «Cómo viene el taller», la semana con campaña y privados, los chips de campaña y la tarea de los grupos por conjunto; tampoco cuentan en el contador de la extensión. La extensión manda su versión (`X-Work-Ext-Version`) y Work guarda en `dock_prefs.extension` cuándo habló por última vez (cada 10 minutos como mucho); conectada = habló en las últimas 48 h.
- **Qué se pierde:** Dari no ve si la campaña o los recordatorios salieron; eso lo miran Santi y Mario en Broadcast de WhatsApp. Los grupos por conjunto de anuncios (ADR-W152) siguen funcionando si se cargan desde la planificación, pero nadie los pide.
- **Consecuencias:** sin migración. La extensión pasa a 1.0.2.


## ADR-W596: el link de agenda que sale de una conversación la ata a la agenda

- **Fecha:** 2026-12-17 · **Subsistema:** Inbox y Agendas 2.0 (`automatizaciones/marca_agenda`, `escribir`, `motor`, `progreso`, `agendas_v2/servicio.reservar`, `reserva/proveedores.js`) · **Estado:** implementado.
- **Contexto:** la agenda se unía a la conversación solo por el Instagram que el lead escribe en el formulario. Si escribía otro («mabelg» en vez de «mabel_gutama»), la conversación no pasaba sola a Confirmación, no salía «ahí vi que agendaste» y la agenda no contaba en su conversación. A Pau le pasó con 7 leads del 1 al 16/12.
- **Decisión:** todo mensaje que sale a un lead (setter desde el Inbox, flujo, cadencia, aviso de agenda; Instagram y WhatsApp) lleva sus links de la página de reserva con `c=<marca>`: el id de la conversación firmado con la clave de la app. La página lo manda al reservar y la agenda queda en esa conversación (`Appointment.conversation_id`), con el Instagram del chat si el cliente no tiene. El Inbox reconoce la agenda por la conversación además de por Instagram. Se descartó un webhook: alcanza con el link.
- **Qué se pierde:** el link que el setter copia fuera de Work (Mis links pegado en otro lado) sale sin marca y sigue el cruce por Instagram. Un lead que reenvía su link a otra persona ata la agenda de esa otra persona a su chat.
- **Consecuencias:** sin migración. Las agendas que ya existen no se atan. Una falla al atar no frena la reserva.


## ADR-W597: el Opening de la campaña es el mensaje de Mario, con «Quiero mi entrada»

- **Fecha:** 2026-12-17 · **Subsistema:** campaña del taller (`WaCampana`), `app/whatsapp/audiencia.py` (`ANOTARSE`, `tocaron`), `seguimiento_campana.py` · **Estado:** implementado. Reemplaza la rotación de ADR-W543.
- **Contexto:** Mario respondió en el Ágora con un artifact («Flujo WhatsApp: clase del sábado 19/12»): un solo mensaje, escrito en primera persona («Te escribe Mario… me pidieron que diera una clase… me quedan unas pocas entradas gratis»), con los botones «Quiero mi entrada» y «Darme de baja» y una respuesta para cada uno. Los recordatorios, `whorkshop_1d` y el seguimiento de ADR-W557 esperaban el botón «Darme acceso».
- **Decisión:**
  - Plantilla nueva `opening_taller_mario` (MARKETING) con el texto de Mario; fecha y hora van como variables (`nombre`, `fecha`, `hora`) para usarla todas las semanas. La campaña la usa sola: se sacan las variantes que rotaban.
  - Respuestas: «Quiero mi entrada» pone `confirmado`, saca `de_baja` y manda el texto de Mario con el botón AGREGAR A CALENDAR; «Darme de baja», el suyo, con las etiquetas de baja de siempre.
  - «Darme acceso» y «Quiero mi entrada» valen igual como botón de anotarse (`audiencia.ANOTARSE`): un paso «tocaron Darme acceso» incluye a quien tocó cualquiera de los dos, y el seguimiento de ADR-W557 toma las plantillas con regla para cualquiera. Los planes no cambian.
- **Qué se pierde:** los tres casos (Kiandra, Ariel, Angela) dejan de salir en el Opening; las plantillas siguen aprobadas. La respuesta a «Quiero mi entrada» no repite fecha y hora (las respuestas solo completan `{nombre}`). Sale sin el link del grupo.
- **Consecuencias:** sin migración. La campaña estaba apagada (`activa = false`) y sigue así; al prenderla sale la plantilla nueva una vez que Meta la apruebe.


## ADR-W598: el link cuenta cuando sale el link de agenda, y mandarlo pasa la conversación a Link

- **Fecha:** 2026-12-17 · **Subsistema:** reporte del setter y Inbox (`automatizaciones/primer_link`, `reporte_inbox`, `link_cohorte`, `escribir._guardar`, `motor._eco`) · **Estado:** implementado.
- **Contexto:** Eli (Ágora, 17/12/2026) mandó 52 links y Work le contaba 50. El link contaba el día en que la conversación pasaba a Link: un «Adelantar» de más contó un link que no salió (12/12), una conversación movida la noche anterior contó otro día (14/12) y las que recibieron el link sin moverse de Propuesta no contaban (aleja_sanchezc, anghysiavichay, unaalebonita). En diciembre, 107 conversaciones recibieron el link y 102 pasaron a Link.
- **Decisión:** el link de una conversación es el primer mensaje del equipo (Inbox o app de Instagram, no el bot) con un link de la página de reserva (`/agendas-v2/agenda/`); sin ese mensaje, el primer paso a Link, como antes. Cuenta una sola vez: reenviarlo no suma. La misma cuenta usan el reporte del día y «De link a agenda». Mandar el link pasa la conversación a Link si estaba antes (no a una salida ni a otro embudo), con una nota en el chat.
- **Qué se pierde:** un link que se manda por segunda vez a la misma persona ya no cuenta (antes tampoco, si no volvía a pasar por Link).
- **Consecuencias:** sin migración. Se recalculó el número de Link de diciembre donde lo guardado era lo que contaba el Inbox (5 días de Eli; a Pau no le cambia: 49); lo corregido a mano no se tocó. Las 4 conversaciones con link y marcadas antes de Link pasaron a Link.


## ADR-W599: la agenda sin setter toma el de la conversación del lead

- **Fecha:** 2026-12-18 · **Subsistema:** Agendas 2.0 y reporte del setter (`agendas_v2/setter_conversacion`, `servicio.reservar`, `manual`) · **Estado:** implementado.
- **Contexto:** Pau (Ágora, 17/12/2026) contaba agendas suyas que el reporte no le daba. El setter de una agenda salía solo del código del link (`?o=`): si el lead reservaba por el link del workshop, el /free o uno sin código, o la cargaba un closer a mano, quedaba sin setter aunque la conversación la hubiera trabajado. En diciembre, 18 agendas sin setter tenían conversación con setter (10 de Pau, 8 de Eli).
- **Decisión:** al crearse una agenda sin setter (reserva o carga manual), toma el setter asignado a la conversación de Instagram del lead (la del link marcado o la de su usuario), si es un setter activo y el equipo le escribió antes de la reserva. La fuente (`origin`) no cambia: la agenda sigue siendo del workshop o del /free.
- **Qué se pierde:** una agenda del workshop o del /free de alguien con quien un setter habló pasa a contarle al setter, aunque el lead haya llegado por el workshop.
- **Consecuencias:** sin migración. Se aplicó a las agendas de diciembre y se recalculó «Agendas» del reporte donde lo guardado era lo que contaba el sistema; lo corregido a mano no se tocó.
