# Bitácora · diciembre 2026

### 01/12/2026 · Reporte «Aceptó, paga después» y eliminar solo la agenda (ADR-W309)
- «¿Se cerró la venta?» suma «Aceptó, paga después»: pide la fecha de pago y deja la llamada como Show up, sin venta ni objeción, en seguimiento para ese día ([arbolResultado.preguntas.js](../../frontend/src/components/ficha/arbolResultado.preguntas.js), [arbolResultado.payload.js](../../frontend/src/components/ficha/arbolResultado.payload.js), [ficha_acciones_service.py](../../app/services/ficha_acciones_service.py)). Caso: Adrián Arboleda, upsell que paga el 5.
- El botón de la pestaña Confirmación dice «Eliminar esta agenda» y avisa que el lead, sus pagos y sus otras agendas quedan; antes decía «Eliminar lead» aunque borraba solo la agenda ([SubEliminar.jsx](../../frontend/src/components/ficha/tabs/confirmacion/SubEliminar.jsx)). Caso: Sadid Ayma, alumna activa con una agenda de workshop.

### 01/12/2026 · Marketing: el ojo abre el creativo completo (ADR-W310)
- En Testeo, Escalado y Apagado el ojo va en el creativo (el conjunto, si tiene uno solo) y abre el guion entero, con gasto, resultados y costo de cada hook y cada CTA, y «Gana» en la más barata ([pagina.html](../../app/marketing_app/pagina.html)).

### 01/12/2026 · Marketing: creativo en columnas con retención por pieza (ADR-W311)
- El creativo abierto desde Testeo, Escalado o Apagado se ve en tres columnas (Hook, Body, CTA) con costo, gancho y retención de cada pieza ([pagina.html](../../app/marketing_app/pagina.html)).
- La lectura de Meta de Work trae las métricas de video ([meta_lectura.py](../../app/marketing_app/meta_lectura.py)).
- Las ventanas ya no quedan debajo de los docks de Work.

### 01/12/2026 · Marketing: botón «Nuevo» en Copywriting
- En Producción › Copywriting hay un botón «Nuevo» al lado del engranaje y la tecla N crea un guion nuevo; antes solo existía el atajo escondido Ctrl+C sin texto marcado ([pagina.html](../../app/marketing_app/pagina.html)).

### 01/12/2026 · Marketing: características vacías escondidas y «Elegir» (ADR-W312)
- En el panel Características del creativo, las vacías se esconden solas y «Elegir» deja ocultar o mostrar varias de una vez ([pagina.html](../../app/marketing_app/pagina.html)).

### 01/12/2026 · Embudos: el marco del lienzo como el mockup (ADR-W299)
- El lienzo llega hasta el dock sin taparse, la barra queda en una fila y «Publicar» muestra cuántos avisos tiene el flujo; el historial marca las propuestas pendientes. Botón de pantalla completa (Esc sale) que tapa la cabecera y el dock, como el mockup ([Embudos.jsx](../../frontend/src/pages/inbox/embudos/Embudos.jsx), [embudos.css](../../frontend/src/pages/inbox/embudos/embudos.css)).

### 01/12/2026 · Embudos: lienzo como el mockup y Agenda automática (ADR-W313)
- Las cajas casi iguales del bot se ven como una con pestañas (el saludo de cada setter, la clase de cada síntoma), cada columna tiene título, «Si no contesta» va al pie, las variables se resaltan, cada caja marca sus avisos y al final está «+ Agregar etapa» ([lienzo/](../../frontend/src/pages/inbox/embudos/lienzo/)).
- Agenda automática en Conversión: «Agendó» por Instagram, recordatorios 24 h y 1 h por WhatsApp y «No vino» con el link para reagendar. Corre en el reloj del motor, arranca apagada y se configura desde las cajas de Agenda del lienzo ([agenda_auto.py](../../app/automatizaciones/agenda_auto.py), migración `a7c9e1f3b5d2`).

### 01/12/2026 · Marketing: la duración se actualiza al escribir
- En la hoja del creativo, la duración total (con sus barras y el aviso del minuto) y el reloj de cada CTA se recalculan mientras escribís en un hook, un bloque del body o una CTA, sin redibujar la hoja ([pagina.html](../../app/marketing_app/pagina.html)).

### 01/12/2026 · Embudos: arreglo del lienzo (ADR-W313)
- Arreglo: cada columna del lienzo muestra su detalle (caminos, pasos, entradas) y el lienzo ya no arranca más chico que 85 %.
- El lienzo abre en pantalla completa por defecto, como el mockup: tapa la cabecera y el dock, y «Achicar» (o Esc) vuelve al Inbox. La barra queda como la del mockup: el embudo y el flujo se eligen en desplegables (con «Quién es lead», «Ajustes», «Embudo nuevo» y «Ver todos los flujos» adentro), los botones son cuadrados (seguimientos, historial, vista previa) y «Publicar» queda al final ([Embudos.jsx](../../frontend/src/pages/inbox/embudos/Embudos.jsx), [MenuBarra.jsx](../../frontend/src/pages/inbox/embudos/lienzo/MenuBarra.jsx)).

### 01/12/2026 · Learnito: el motor de Work, sin IA (ADR-W314)
- Learnito resuelve en Work, sin IA y al instante, lo que Work ya sabe: mis agendas (hoy, mañana, ayer o una fecha), quién me debe, la deuda de un cliente, cuotas que vencen, estado de pagos, ventas por período, agendas por estado y el rendimiento de los anuncios. Lo reconoce por «/» o por sus frases; si duda, ofrece las más cercanas, y lo que pide interpretar sigue yendo a la IA ([learnito_motor/](../../app/services/learnito_motor/)).
- En el chat, esas respuestas dicen «⚡ Al instante · sin IA» y traen «Analizar con IA» para seguir con el cerebro, que recibe lo que mostró Work como contexto. El menú «/» muestra todo lo que sabe hacer ([LearnitoChat.jsx](../../frontend/src/pages/copiloto/LearnitoChat.jsx)).
- Cada pregunta queda en la tabla nueva `learnito_motor_turnos` para medir cuánto se resuelve sin modelo.

- El lienzo queda siempre en pantalla completa con el dock encima (sin botón de achicar). Embudo y flujo se eligen en un solo desplegable: los flujos agrupados por embudo. Eventos especiales y Learnito están en la barra como en el mockup, todavía sin función.

### 01/12/2026 · Learnito: material del programa y avance de un alumno, sin IA (ADR-W315)
- «Me siento ansioso por el examen», «qué le digo a un lead que no arranca» o «material sobre procrastinación» traen al instante lo que enseña el programa, con el link a cada lección, sin IA. «Redactar la respuesta con IA» arma el mensaje con ese material ([academia.py](../../app/services/learnito_motor/academia.py)).
- «¿Cuántas sesiones avanzó @Fulano?» o «avance de Fulano» muestran sus sesiones (cuáles, cuándo y con quién, la próxima y el atraso), sus lecciones y su Pulso. La dirección ve a cualquier alumno; el resto, a sus clientes.

### 01/12/2026 · WhatsApp con más de un número: el +55 es el de Dari (ADR-W316)
- Work maneja más de un número de WhatsApp. El +55 41 9744-6766 pasa a ser el de Dari: lo que le escriben ahí es una conversación aparte que va a Dari, y lo que se contesta sale por ese número (antes entraba como del +54 y se contestaba desde el +54).
- El ícono de WhatsApp del Inbox dice de qué número es la conversación, y «Mandar plantilla» ofrece las del número de esa conversación.
- El broadcast puede mandar a 250 personas por día (antes 200).
- Los mensajes del bot a los que solo se llega por «si no contesta» se ven como seguimientos en el pie de su caja (la cadena de toques, el texto y cuántos lo recibieron), no como cajas aparte: en el Lead Magnet, el recordatorio del examen y el «¿estás por ahí?» después de la clase ([seguimientos.js](../../frontend/src/pages/inbox/embudos/lienzo/seguimientos.js)).
- El «Termina» del bot ya no es una caja: la salida que llevaba ahí (o una salida sin cable, que el motor también termina) dice «sigue el setter» y el camino principal pasa al setter desde ella.
- Datos en producción: Lead Magnet (v10), Direct Sale (v3) y TEST Opustest (v4, sigue pausado) tienen «si no contesta» a la hora en las dos preguntas con botones (médico o estudiante, y qué quiere mejorar). El seguimiento repite la pregunta con los mismos botones, que llevan a lo mismo. Catálogo de Conversaciones: 13 «Seguimiento: médico o estudiante» y 14 «Seguimiento: qué quiere mejorar», para que sus envíos y respuestas cuenten en los tableros. Corre para quien entre desde ahora: quien ya está en medio sigue con su versión.

### 01/12/2026 · Inbox: botón con link en los mensajes del bot (ADR-W317)
- Un mensaje del bot puede llevar un botón que abre una web («Ver entrevista» → el link), debajo del último texto. No frena el flujo: el mensaje siguiente sale igual. Va solo o con hasta 2 botones de respuesta; no con respuestas rápidas ([paneles.jsx](../../frontend/src/pages/inbox/editor/paneles.jsx), [mensajes.py](../../app/automatizaciones/nucleo/mensajes.py)).
- Variable nueva `{{primer_nombre}}`: «Como va, Mario?» en vez de «Como va, Mario Bühler?».

### 01/12/2026 · Inbox: responder una historia con palabra clave siempre arranca su flujo (ADR-W318)
- Responder una historia con OLVIDO y después otra con IRVING arranca IRVING: antes «Irving» se tomaba como la respuesta a la pregunta de OLVIDO. Un DM común no cambia: si el bot espera una respuesta, la palabra cuenta como respuesta ([motor.py](../../app/automatizaciones/motor.py), [eventos.py](../../app/automatizaciones/nucleo/eventos.py)).
- Datos en producción: automatizaciones «Orgánico · Historia OLVIDO» (#5) e «Orgánico · Historia IRVING» (#6), publicadas y activas, con sus campañas orgánicas (#12 y #13, con variantes de la palabra y el reparto de PLAN). IRVING lleva el botón «Ver entrevista».

### 01/12/2026 · Learnito: los números del Dashboard comercial, sin IA (ADR-W330)
- Learnito responde al instante, con el mismo número que Analizar › Dashboard, unas 30 métricas: show up, close rate (por llamada, por presentación y real), cash, ticket, ventas, señas, comisión, CAC, por cobrar y, para setters, entrantes, cualificación, apertura, respuesta de aperturas, conversión, bienvenidas, follow-ups y ventas originadas. Con el período que digas («mes pasado», «semana», «noviembre») y el cambio contra el anterior ([metricas.py](../../app/services/learnito_motor/metricas.py)).
- «Ranking de cash», «quién tiene mejor show up» o «entrantes por setter» responden con Comparativas. Cada uno ve lo suyo, como en el tablero; la dirección, el equipo o a quien nombre. «/metricas» lista las disponibles.

### 01/12/2026 · Learnito: Mi sueldo, el reporte del día y Triage, sin IA (ADR-W331)
- «Mi sueldo de noviembre» o «cuánto voy a cobrar este mes»: total, base, comisión por concepto, bonos y descuentos, lo mismo que Mi sueldo. La dirección comercial lo pide de cualquiera («sueldo de Paula el mes pasado») ([equipo.py](../../app/services/learnito_motor/equipo.py)).
- «Mi reporte de ayer» o «qué me falta del reporte»: estado, lo que falta, los números del día y los avisos; «cómo me fue esta semana», el historial.
- «Métricas de triage» (o «asistencia de triage esta semana», «triage por persona»): agendas, asistencia, calificados, low ticket y pases al closer, como el tablero de Triage. La triage ve lo suyo.

### 01/12/2026 · Marketing: panel del creativo más corto
- Arriba del panel, «Pasar a…» (o Grabar) y la duración van en una sola fila; la duración quedó chica (tiempo, aviso del minuto y barra) y al tocarla abre la combinación y el ritmo debajo ([pagina.html](../../app/marketing_app/pagina.html)).
- «Ver vacías · ocultas» y «+ Característica» pasaron a ser dos íconos en la línea del título, al lado de «Elegir».

### 01/12/2026 · Marketing: la hoja no salta arriba y copiar avisa en el botón
- Cualquier botón de la hoja del creativo (elegir para copiar, copiar, características) la redibuja sin moverla: el panel de la derecha y las columnas quedan donde estaban ([pagina.html](../../app/marketing_app/pagina.html)).
- Al copiar lo elegido, el botón se pone verde con «Copiadas N» y todo queda desmarcado; ya no sale el aviso abajo a la derecha.

### 01/12/2026 · Marketing: las ventanas tapan los docks de Work (ADR-W319)
- Al abrir un creativo o cualquier ventana de Marketing, los docks de Work se esconden y la ventana usa todo el alto; al cerrarla vuelven ([puente.js](../../app/marketing_app/puente.js), [PanelMarketing.jsx](../../frontend/src/pages/operations/marketing/PanelMarketing.jsx)).

### 01/12/2026 · Marketing: más rápido
- La hoja del creativo guardaba el scroll recorriendo todos sus elementos en cada clic; ahora solo mira las cajas que se desplazaron ([pagina.html](../../app/marketing_app/pagina.html)).
- Los puntos verdes de lo activo (tabla de Testeo y la luz de datos) latían animando una sombra, que se repinta en cada cuadro; ahora la onda se anima con transform y opacidad, que no repinta.
- El árbol de campañas, conjuntos y anuncios de Testeo se armaba entre 2 y 4 veces por redibujo; ahora una.

### 01/12/2026 · Marketing: Testeo muestra las campañas creadas por consola (ADR-W320)
- Testeo lee los anuncios de la cuenta de Meta y suma los que se reconocen por el nombre del creativo (y su hook y CTA), con su campaña marcada «Meta» ([pagina.html](../../app/marketing_app/pagina.html)).

### 01/12/2026 · Marketing: Apagado muestra lo pausado en Meta (ADR-W321)
- La pestaña Apagado lista los anuncios pausados en Meta, o con su conjunto o campaña pausados, de la app y de campañas creadas afuera ([pagina.html](../../app/marketing_app/pagina.html)).

### 01/12/2026 · Marketing: Notas en el creativo
- El panel Características suma «Notas», un texto libre que se guarda en el creativo (`notas`), visible siempre, también en Grabación; el creativo abierto desde la tabla de Publicación la muestra debajo del nombre ([pagina.html](../../app/marketing_app/pagina.html)).

### 02/12/2026 · Inbox: «El motor está ocupado» al escribir (ADR-W322)
- El setter ya no se queda afuera mientras el bot trabaja: el reloj del motor suelta el candado entre evento y evento y entre cada tarea de la vuelta, y el envío desde el Inbox espera hasta 20 s en vez de 3 ([servicio.py](../../app/automatizaciones/servicio.py)). Lo reportó Paula el 01/12 a la noche.
- Si un tramo del reloj retiene el candado más de 5 s, queda en el log con su nombre.

### 02/12/2026 · Inbox: campañas solo de historias (ADR-W323)
- Una campaña puede ser «Solo respuestas a historias»: sus palabras valen cuando alguien responde una historia, y pueden estar también en una campaña de anuncios. RETENER por DM sigue yendo al Lead Magnet; RETENER respondiendo una historia va a su secuencia propia ([campanas.py](../../app/automatizaciones/campanas.py), [EditorCampana.jsx](../../frontend/src/pages/inbox/campanas/EditorCampana.jsx)).

### 02/12/2026 · Inbox: el «escribiendo…» del bot ya no frena al setter (ADR-W324)
- El log de ADR-W322 mostró eventos que tenían el motor ocupado hasta 25 s: era la pausa de «escribiendo…» entre mensajes del bot. Ahora, durante esa pausa, el motor queda libre para que el setter escriba ([servicio.py](../../app/automatizaciones/servicio.py), [motor.py](../../app/automatizaciones/motor.py)).

### 02/12/2026 · Workshop: filtro completo para analizar (ADR-W325, ADR-W326, ADR-W327)
- Un solo filtro arriba para todas las pestañas: Vistas guardadas, Talleres, Fechas (contar cada agenda por creación, reunión o su taller, y qué días entran) y el Filtro completo de la Dirección comercial (país, segmento, closer, fuente, origen, embudo, resultado, asistió, presentó). «Estás viendo» lo dice en palabras ([analisis/](../../frontend/src/pages/admin/workshop/analisis/), [alcanceWorkshop.js](../../frontend/src/pages/admin/workshop/alcanceWorkshop.js)).
- Pestaña nueva **Analizar**, primera y por defecto: cifras (agendas, show up, ventas y cierre, señas), agendas por día coloreadas por closer, fuente, embudo, país o resultado, y tabla por closer; toda cifra abre su lista de agendas con la ficha ([agendasTab/](../../frontend/src/pages/admin/workshop/agendasTab/)).
- Las agendas de los talleres traen país y segmento ([workshop_agendas_service.py](../../app/services/workshop_agendas_service.py)); Correlaciones acepta talleres elegidos a mano.
- Anuncios de Meta y Tráfico miran los días de los talleres elegidos en lugar de un período propio.

### 02/12/2026 · Inbox: la misma palabra en otra historia no repite el flujo (ADR-W328)
- Quien responde dos historias con RETENER recibe la secuencia una sola vez. Si después responde con otra palabra (OLVIDO, IRVING), esa sí arranca ([motor.py](../../app/automatizaciones/motor.py), [campanas.py](../../app/automatizaciones/campanas.py)).

### 02/12/2026 · Marketing: los docks escondidos ya no tapan botones
- Con una ventana abierta, los docks de Work se volvían invisibles pero seguían recibiendo el mouse (sus hijos tienen `pointer-events:auto`): tapaban Duplicar, Copiar y PDF y mostraban sus avisos. Ahora quedan con `visibility:hidden` y sin eventos ([panelMarketing.css](../../frontend/src/pages/operations/marketing/panelMarketing.css)).

### 03/12/2026 · Marketing: minimizar creativos al dock (ADR-W329)
- La hoja del creativo tiene «−» para minimizarlo; queda como ficha en el dock de Marketing y se vuelve a abrir con un toque. Se pueden tener varios ([pagina.html](../../app/marketing_app/pagina.html)).

### 03/12/2026 · Learnito: Marketing, Programas y Workshop, sin IA (ADR-W332)
- Learnito responde sin IA los números de Marketing (Setting, Workshop y Otras; palabras clave; por segmento), de Programas (AL, RR y SI) y de cada Workshop (el último, el de una fecha o los últimos N), con la misma cuenta que cada pantalla ([marketing.py](../../app/services/learnito_motor/marketing.py)).
- Los ADR de Learnito del 01/12 pasan a W330 y W331: sus números ya estaban usados.

### 03/12/2026 · Comparativas sin meta_reviewer; mockup de Learnito 1.1
- meta_reviewer (el usuario de la revisión de la app de Meta) ya no aparece en las Comparativas ni en el ranking de Learnito ([comercial_service.py](../../app/services/comercial_service.py)).
- El mockup de Learnito 1.1 entra al repo con los números reales del 30/11 y los nombres de leads y clientes inventados ([docs/mockups/learnito-1-1/](../mockups/learnito-1-1/index.html)); el diagnóstico tampoco nombra leads.

### 03/12/2026 · Dari le escribe por WhatsApp desde su número (ADR-W333)
- En Confirmar, en Seguir y en el teléfono de la ficha, Dari (y admin u operador) tiene «Escribirle por WhatsApp»: elige una plantilla aprobada del +55, la ve completa con los datos de la llamada (nombre, día y hora en la zona del lead, closer, link) y sale desde su número. La conversación le queda en su Inbox ([linea_escribir.py](../../app/whatsapp/linea_escribir.py), [EscribirWhatsapp.jsx](../../frontend/src/components/whatsapp/EscribirWhatsapp.jsx)).
- Qué va en cada variable sale del ejemplo que Meta guarda de la plantilla; los avisos al equipo (teléfono, grupo, fuente) no se ofrecen.
- Entra al repo el mockup del número de Dari ([docs/mockups/numero-dari/](../mockups/numero-dari/index.html)).

### 03/12/2026 · Los leads con agenda de Dari pasan a ella en el Inbox (ADR-W334)
- Las conversaciones de WhatsApp (los dos números) de los leads que están en Confirmar o en el Seguir de Dari quedan asignadas a ella; antes de agendar siguen siendo del setter ([linea_asignar.py](../../app/whatsapp/linea_asignar.py)).

### 03/12/2026 · Marketing: Drive vuelve a leer las carpetas
- «Cargar links» fallaba con «Invalid field selection readOnly»: Drive v3 no tiene ese campo. Ahora se deduce de `capabilities.canEdit` ([drive_puente.py](../../app/marketing_app/drive_puente.py)).

### 03/12/2026 · Marketing: Montaje sólo con conjuntos nuevos; Preparar videos reintenta
- En Montaje, un conjunto ya publicado sin anuncios por subir no aparece; los nuevos (sin nada publicado) sí, aunque estén vacíos ([pagina.html](../../app/marketing_app/pagina.html), `conjPublicado`).
- Preparar videos: si una copia falla por un corte (502 de Railway), mira la carpeta Publicador y, si no quedó, la reintenta una vez (`copiarPrep`). Lo que ya está en Publicador se saltea.

### 03/12/2026 · Marketing: Montaje, Preparar videos y Cargar links (ADR-W335)
- Montaje muestra sólo los conjuntos con anuncios por subir; uno vacío, sólo si se acaba de crear con «+ Conjunto».
- Preparar videos abre sin link y su botón es «Pegar y preparar videos» (pega el link copiado y arranca).
- Cargar links: no lee la carpeta Publicador; dos videos para el mismo lugar se eligen con «Usar este» en vez de ir a «Sin ubicar»; cada fila marca Meta y Drive; una casilla por creativo deja cargar sólo algunos ([pagina.html](../../app/marketing_app/pagina.html)).

### 03/12/2026 · Marketing: Publicar encuentra videos con el conjunto renombrado
- Si el título del video en Meta no coincide entero (el conjunto cambió de edad después de Preparar videos, 27-35 → 27-40), Publicar busca el mismo anuncio en el conjunto igual salvo los números; si no, el anuncio solo cuando hay uno nomás con ese nombre (`videoParecido` en [pagina.html](../../app/marketing_app/pagina.html)).

### 03/12/2026 · Marketing: aviso claro cuando falta el token de escritura de Meta
- Publicar fallaba al crear el conjunto con «Object with ID act_… does not exist (subcode 33)»: Work no tiene `META_ADS_WRITE_TOKEN` y usa el de solo lectura (`ads_read`). Ahora el error lo dice así ([meta_graph.py](../../app/marketing_app/meta_graph.py)). Falta cargar el token en Railway.

### 03/12/2026 · Automatizaciones: APROBADO entra a «Direct Sale | Gral»
- La palabra clave APROBADO se sumó a la campaña de automatización «Direct Sale | Gral» (id 10), junto a APUNTES y BOTELLA: mismo flujo, misma campaña de Meta y mismo reparto (60/40). Cambio de datos en producción con `campanas.guardar`, queda en el log de cambios de la campaña.

### 03/12/2026 · Agenda de la Academia: reuniones del equipo de una sola vez
- `POST/PATCH /api/external/academy/agenda/reuniones` acepta `unica: true`: el evento de Google se crea sin repetición (sin RRULE, `hasta` ni `saltear`). Lo usan las reuniones de una sola vez y las que se agendan por disponibilidad (ADR-259 de la Academia) ([agenda.py](../../app/api/external/agenda.py)).

### 04/12/2026 · Ficha: «Se presentó y no cerró» puede agendar una 2ª llamada
- En el árbol de Resultado, «Se presentó la oferta pero no se cerró. ¿Siguiente acción?» suma «Agendar 2ª llamada» (primera opción, no en Momentum): mismo formulario y mismo guardado que la 2ª llamada sin oferta, vuelve a Por confirmar como `segunda_llamada` (ADR-W336, [arbolResultado.preguntas.js](../../frontend/src/components/ficha/arbolResultado.preguntas.js)).

### 04/12/2026 · Confirmar: la tarjeta marcaba «No decisor» a todos
- La pregunta del formulario es «¿Necesitás apoyo de alguien…?». «No, depende 100% de mí» caía en el «no» suelto y salía «No decisor», igual que «Sí, necesito el apoyo de mis padres/pareja»: todos los leads aparecían como no decisores. Ahora lo de decidir solo se mira primero, y un «no» o «sí» pelado contesta si necesita apoyo ([propiedades.js](../../frontend/src/pages/closer/confirmar/propiedades.js)). Los puntos del segmento ya lo leían bien.

### 04/12/2026 · Decisor: formulario contra llamada (ADR-W337)
- Resultado: si el closer marca «No, sin decisor» y el formulario decía que decide solo, pregunta qué fue (Objeción, Situación real u Otro) con comentario ([arbolResultado.preguntas.js](../../frontend/src/components/ficha/arbolResultado.preguntas.js), [decisor_contradice.py](../../app/services/decisor_contradice.py)).
- Analizar › Por qué compran: bloque «Decía que decide solo» con el reparto y los comentarios ([PorQueCompran.jsx](../../frontend/src/pages/comercial/components/PorQueCompran.jsx)).
- La lectura del decisor del formulario pasó a [decisorFormulario.js](../../frontend/src/utils/decisorFormulario.js): la usan la tarjeta de Confirmar y Resultado.

### 04/12/2026 · Ficha › Formulario más fácil de leer
- Cada pregunta con un rótulo corto (Examen, Etapa, Duración trabajo, Motivación, Principal problema, Presupuesto, Decisor, Correo); la pregunta entera queda en el tooltip. Las respuestas quedan alineadas aunque la fila no tenga puntos. El segmento se muestra como «Segmento A» con su color y los puntos, en vez de la regla de la suma ([TabFormulario.jsx](../../frontend/src/components/ficha/tabs/TabFormulario.jsx)).

### 04/12/2026 · Ficha: «Pasar» lee el calendario del closer (ADR-W338)
- El desplegable dice «Libre», «Ocupado a esa hora» o «Sin calendario conectado» según el Google Calendar y las agendas de cada closer a la hora de la llamada (`GET /ficha/<id>/closers-libres`, [ficha_pasar_closer.py](../../app/services/ficha_pasar_closer.py)). Antes «Libre» era no tener agendas hoy.
- Elegir a uno ocupado abre un aviso: pasarlo a otro, cancelar o agendar de todas formas si ese closer confirmó que puede (queda en la bitácora) ([PasarCloser.jsx](../../frontend/src/components/ficha/piezas/PasarCloser.jsx)).

### 04/12/2026 · Ficha › Formulario entra en una pantalla
- Los datos cortos (Examen, Etapa, Duración trabajo, Presupuesto, Decisor, Correo) van en una grilla de tres; lo que escribió el lead (Motivación, Principal problema) en dos columnas de lectura debajo. Los puntos de cada respuesta van junto al rótulo y el segmento que dio la suma («Segmento A · +5 pts») arriba a la derecha ([TabFormulario.jsx](../../frontend/src/components/ficha/tabs/TabFormulario.jsx), [formulario.css](../../frontend/src/components/ficha/tabs/formulario.css)).

### 04/12/2026 · Leadership elige qué calendarios de Google ver
- `GET /api/external/leadership/calendarios` lista los calendarios de Google de la persona y `/eventos` acepta `calendarios` para traer solo los que eligió en el Calendar de Leadership, con el color de cada uno. Con la cuenta compartida (team@) solo se ofrecen los que eligió como suyos. No cambia los calendarios que cuentan para su disponibilidad ([leadership.py](../../app/api/external/leadership.py)).

### 04/12/2026 · 2ª llamada: horario al elegirlo, evento opcional y mensaje para Dari (ADR-W339)
- Al poner fecha y hora, Resultado revisa el calendario del closer en el momento; si está ocupado ofrece «Agendar de todas formas» ([HorarioLibre.jsx](../../frontend/src/components/ficha/tabs/HorarioLibre.jsx), `GET /ficha/<id>/horario-libre`).
- «No crear el evento en Google Calendar (ya lo creé a mano)» y «Dejarle un mensaje a Dari»: el mensaje se ve en su tarjeta de Confirmar y en la pestaña Confirmación ([segunda_llamada_opciones.py](../../app/services/segunda_llamada_opciones.py)).

### 04/12/2026 · Leadership ve también lo marcado «Disponible»
- Con los calendarios elegidos en Leadership también van los eventos marcados «Disponible» en Google, con `libre: true`; la disponibilidad y la Academia siguen sin contarlos ([google_service.py](../../app/services/google_service.py)).

### 04/12/2026 · 2ª llamada: si el horario está ocupado no se graba nada
- En la 2ª llamada en agenda nueva, el horario se revisa antes de guardar el reporte. Antes se guardaba primero (la agenda quedaba como reportada y salía de Reportar) y después fallaba por ocupado sin crear la 2ª llamada: le pasó a Claudia Francia ([ficha_acciones_service.py](../../app/services/ficha_acciones_service.py)).

### 04/12/2026 · Pasar una llamada en curso mueve el evento
- Si se pasa a otro closer una llamada que ya empezó y no terminó, el evento sale del calendario del anterior y se crea en el del nuevo, sin avisarle ni reinvitar al lead. Antes quedaba en el calendario del anterior (William Toromoreno, pasado a Marlon a las 11:05 de una llamada de las 11:00) ([evento_sigue.py](../../app/agendas_v2/evento_sigue.py), [operacion.py](../../app/agendas_v2/operacion.py)).

### 04/12/2026 · 2ª llamada: interruptores, hora del lead y aviso en Discord (ADR-W340)
- «Evento en Google Calendar» y «Avisar en Discord» son interruptores prendidos por defecto; «Mensaje para Dari», apagado. El aviso de horario ocupado va a todo el ancho ([CampoArbol.jsx](../../frontend/src/components/ficha/acciones/CampoArbol.jsx), [HorarioLibre.jsx](../../frontend/src/components/ficha/tabs/HorarioLibre.jsx)).
- Debajo del horario se ve la hora en tu zona y en la del lead ([segunda_llamada_opciones.py](../../app/services/segunda_llamada_opciones.py)).
- La 2ª llamada sale en Discord como «2ª llamada agendada» ([avisos_discord.py](../../app/agendas_v2/avisos_discord.py)).

### 04/12/2026 · Discord: la 2ª llamada trae lo central de la llamada
- El aviso «2ª llamada agendada» dice en el texto si no estaba el tomador de decisión, si hubo oferta, la objeción y el mensaje para confirmación; la tarjeta suma la objeción, el decisor, el mensaje y lo que falta cubrir. Sale al final del guardado, con todo ya registrado ([segunda_llamada_opciones.py](../../app/services/segunda_llamada_opciones.py), [avisos_discord.py](../../app/agendas_v2/avisos_discord.py), [agenda_v2.html](../../app/templates/reports/agenda_v2.html)).
- El mensaje de la 2ª llamada solo etiqueta a los que les toca; en la tarjeta lo grande es «2ª llamada agendada» y el nombre del lead va debajo ([agenda_v2.html](../../app/templates/reports/agenda_v2.html)).

### 04/12/2026 · Mover eventos de Google desde Leadership
- `PATCH /api/external/leadership/eventos/<id>` cambia el horario de un evento de un calendario que la persona eligió ver y donde puede escribir ([leadership.py](../../app/api/external/leadership.py)).

### 04/12/2026 · Leadership: los calendarios de Google se piden juntos
- `eventos_de_agenda` pide la primera página de todos los calendarios elegidos en un solo pedido a Google (batch) en vez de uno por uno; si el pedido entero falla, vuelve a uno por uno. El Calendar de Leadership tarda lo de un calendario, no la suma ([google_service.py](../../app/services/google_service.py)).
### 04/12/2026 · Aviso al confirmar una agenda y señas aparte de Por cobrar (ADR-W341)
- Cuando se marca «Listo · 100% confirmado», al closer y a los admins les llega a la campanita «Confirmada: <lead>» con la hora y quién confirmó ([ficha_acciones_service.py](../../app/services/ficha_acciones_service.py), [avisos_service.py](../../app/services/avisos_service.py)).
- Por cobrar deja afuera a los clientes que solo pagaron la seña: se ven aparte en el panel y como «Solo seña» en Clientes ([closer_dashboard_service.py](../../app/services/closer_dashboard_service.py), [PanelPorCobrar.jsx](../../frontend/src/pages/comercial/components/PanelPorCobrar.jsx)).

### 04/12/2026 · Link de la llamada en #🔔-new-call
- El resumen de cada mañana de las llamadas del día termina cada renglón con el link de Meet de la llamada, si la agenda lo tiene ([llamadas_del_dia.py](../../app/services/discord_avisos/llamadas_del_dia.py)).

### 04/12/2026 · Inbox: pedidos de Paula y Elías en #💰-sales (ADR-W342, ADR-W343, ADR-W344)
- El bot ya no les contesta a los DMs para Mario («Hola Mario, soy closer…», links): la campaña por defecto solo toma mensajes con forma de palabra clave ([campanas.py](../../app/automatizaciones/campanas.py), [motor.py](../../app/automatizaciones/motor.py)).
- Las notas internas del chat del Inbox aparecen en la ficha del lead, en Comunicación: Marlon no las veía ([ficha_lead_secciones.py](../../app/services/ficha_lead_secciones.py)).
- El filtro y la vista (Chats o Embudo) quedan guardados: ya no se borran con la recarga por versión nueva ni al cambiar de sección ([Conversaciones.jsx](../../frontend/src/pages/inbox/Conversaciones.jsx), [filtros.js](../../frontend/src/pages/inbox/conversaciones/filtros.js)).
- En el Embudo, abrir un chat y volver deja cada columna donde estaba y la tarjeta no salta ([Embudo.jsx](../../frontend/src/pages/inbox/conversaciones/Embudo.jsx)).
- Las respuestas de la Guía que pasan de etapa la pasan cuando el lead contesta, no al mandarlas ([guia_avance.py](../../app/automatizaciones/guia_avance.py), [Composer.jsx](../../frontend/src/pages/inbox/conversaciones/Composer.jsx)).
- Seguimientos: los automáticos cuentan solos («Seguimiento N · auto»), el número vuelve a 1 al cambiar de etapa y lleva la etapa, y el anillo muestra cuántos van en cada una ([seguimientos_hechos.py](../../app/automatizaciones/seguimientos_hechos.py), [RachaLead.jsx](../../frontend/src/pages/inbox/conversaciones/RachaLead.jsx), [MarcaSeguimiento.jsx](../../frontend/src/pages/inbox/conversaciones/MarcaSeguimiento.jsx)).

### 04/12/2026 · Finanzas: Procesadores y el mes junto al título (ADR-W345)
- Nueva sección «Procesadores» en el dock de Finanzas: cada cobro de Stripe y Hotmart de los CSV, por fecha, con nombre, correo, plataforma, lo que entró y la comisión; búsqueda, filtro y agrupación por plataforma o persona, totales y Subir CSV ([VistaProcesadores.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaProcesadores.jsx), [procesadores_service.py](../../app/services/procesadores_service.py), [conciliacion.py](../../app/api/public/conciliacion.py)).
- La píldora del mes vuelve a verse y va junto al título de cada vista: el título usaba la clase de las ventanas flotantes y la tapaba ([piezas.jsx](../../frontend/src/pages/comercial/components/finanzas/app/piezas.jsx), [DashboardComercial.jsx](../../frontend/src/pages/comercial/DashboardComercial.jsx)).
- El export nuevo de Hotmart toma el precio en dólares («Precio Total Convertido») y omite reembolsos y cancelaciones por «Estatus» ([conciliacion_csv.py](../../app/services/conciliacion_csv.py)).
- El Dashboard muestra el signo de Diferencias una sola vez ([VistaDashboard.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaDashboard.jsx)).
### 04/12/2026 · Ficha: Confirmación con la etapa vertical y dos hilos de notas (ADR-W346)
- Sin el aviso «Lead 100% confirmado»; la etapa va de arriba abajo a la izquierda y a la derecha están «Notas de confirmación» y «Notas para la llamada», con «@» para avisar a alguien ([TabConfirmacion.jsx](../../frontend/src/components/ficha/tabs/TabConfirmacion.jsx), [HiloNotas.jsx](../../frontend/src/components/ficha/tabs/confirmacion/HiloNotas.jsx), [NotaFija.jsx](../../frontend/src/components/ficha/tabs/confirmacion/NotaFija.jsx)).
- La pestaña Comunicación se va: sus notas viven en Confirmación (o en «Notas», al final, cuando no hay nada que confirmar), con el contador y los accesos de la campanita y Compartidos ([estadoFicha.js](../../frontend/src/components/ficha/estadoFicha.js), [estado_lead.py](../../app/services/estado_lead.py)).
- Cada nota guarda en qué hilo se escribió, sin migración ([ficha_acciones_service.py](../../app/services/ficha_acciones_service.py), [ficha_lead_secciones.py](../../app/services/ficha_lead_secciones.py)).
- El aviso «Algo falló en la última acción ¿Querés reportarlo?» sale solo cuando falla una escritura, no por un sondeo en segundo plano que se corta ([api.js](../../frontend/src/services/api.js)).

### 04/12/2026 · Finanzas › Diferencias: lo reportado contra lo que pagó (ADR-W347)
- «Ingresado» es lo que pagó la persona (antes de la comisión); la comisión de la pasarela se ve aparte y no cuenta como diferencia ([Diferencias.jsx](../../frontend/src/pages/comercial/components/finanzas/Diferencias.jsx)).
- Filtros por tamaño (menos de $10 / $10 o más), ingresó sin reporte y reportado sin ingreso, en vez de Stripe/Hotmart. Cada fila sola muestra con qué venta o cobro podría ir.
- Botones con texto: «Usar ingresado» y «Revisada» con nota opcional. «Subir CSV de procesadores» arriba de la tabla.

### 04/12/2026 · Finanzas › Conciliación: pagos a mano y Hotmart corregido (ADR-W348)
- Procesadores pasa a llamarse «Conciliación» y va justo después del Dashboard ([FinanzasApp.jsx](../../frontend/src/pages/comercial/components/finanzas/app/FinanzasApp.jsx)).
- Botón «Agregar pago» para cargar una transferencia (entra entera, sin comisión) y borrarla desde su fila ([PagoManual.jsx](../../frontend/src/pages/comercial/components/finanzas/app/PagoManual.jsx), [procesadores.py](../../app/api/public/procesadores.py), [procesadores_service.py](../../app/services/procesadores_service.py)).
- Volver a subir un CSV corrige los cobros que ya estaban con otro bruto en vez de duplicarlos, y Hotmart con el bruto en pesos se toma como bruto desconocido ([conciliacion_service.py](../../app/services/conciliacion_service.py), [conciliacion_csv.py](../../app/services/conciliacion_csv.py)).
- Los pagos manuales no entran en la conciliación de Diferencias ni en el promedio de comisiones ([comision_plataforma_service.py](../../app/services/comision_plataforma_service.py)).
- Las vistas de Finanzas ya no muestran «Finances» arriba: el título es el de la vista, con el mes al lado ([DashboardComercial.jsx](../../frontend/src/pages/comercial/DashboardComercial.jsx)).
- Conciliación: arriba, una franja con el total ingresado, Stripe, Hotmart, transferencias (cada una con su %) y las comisiones, y una barra animada con el reparto; se va el bloque «Por plataforma» que se estiraba ([VistaProcesadores.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaProcesadores.jsx)).

### 04/12/2026 · Ficha: Resultado › Proceso, el guion de la llamada (ADR-W349)
- Nuevo paso «Proceso» entre Confirmado y Resultado: el guion de discovery completo, una etapa por vez con «Siguiente», el riel para saltar y la ficha a casi pantalla completa ([ProcesoLlamada.jsx](../../frontend/src/components/ficha/proceso/ProcesoLlamada.jsx), [TabResultado.jsx](../../frontend/src/components/ficha/tabs/TabResultado.jsx), [FichaLeadModal.jsx](../../frontend/src/components/ficha/FichaLeadModal.jsx)).
- Personalizado con el nombre, el examen y lo que el lead ya dijo en el formulario, la confirmación, el triage y el setting; lo ya contestado queda «Ya lo dijo antes» ([contexto.js](../../frontend/src/components/ficha/proceso/contexto.js), [LoCentral.jsx](../../frontend/src/components/ficha/proceso/LoCentral.jsx)).
- Se guarda solo en la agenda y deja un evento en la bitácora al arrancar y al completarlo ([proceso.py](../../app/api/ficha/proceso.py), [proceso_llamada_service.py](../../app/services/proceso_llamada_service.py)).
- Learnito lee lo anotado y marca dónde repreguntar; la objeción de Proceso precarga la de Resultado ([useLearnito.js](../../frontend/src/components/ficha/proceso/useLearnito.js)).

### 04/12/2026 · Conciliación en pestañas y Diferencias más simple (ADR-W350)
- Conciliación tiene las pestañas Procesadores y Diferencias junto al título; Diferencias sale del dock ([VistaConciliacion.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaConciliacion.jsx), [FinanzasApp.jsx](../../frontend/src/pages/comercial/components/finanzas/app/FinanzasApp.jsx)).
- Diferencias muestra arriba lo que llegó a los bancos, lo reportado y la diferencia, antes y después de comisiones, con lo cargado a mano en Procesadores ([NucleoDiferencias.jsx](../../frontend/src/pages/comercial/components/finanzas/NucleoDiferencias.jsx), [conciliacion_service.py](../../app/services/conciliacion_service.py)).
- La lista de Diferencias tiene una sola barra: filtro desplegable (Pendientes por defecto), buscador y subir CSV ([Diferencias.jsx](../../frontend/src/pages/comercial/components/finanzas/Diferencias.jsx)).
- Procesadores: Stripe y la comisión con colores legibles y sin la fila de totales repetida ([VistaProcesadores.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaProcesadores.jsx)).

### 04/12/2026 · Payroll con Fijos, Comisiones y A pagar (ADR-W351)
- Payroll tiene tres pestañas junto al título, cada una con su monto: Fijos + Comisiones = A pagar ([VistaPayroll.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaPayroll.jsx)).
- Fijos: el sueldo base de cada persona, editable en borrador con «Guardar y aplicar»; en un mes actual o futuro vale desde ese mes, en uno pasado solo ese mes ([PestanaFijos.jsx](../../frontend/src/pages/comercial/components/finanzas/app/PestanaFijos.jsx)).
- Comisiones pasa a ser una pestaña de Payroll (los % arriba, quién cobra cuánto abajo) y sale del dock; los links viejos abren Payroll ([PestanaComisiones.jsx](../../frontend/src/pages/comercial/components/finanzas/app/PestanaComisiones.jsx), [FinanzasApp.jsx](../../frontend/src/pages/comercial/components/finanzas/app/FinanzasApp.jsx), [DashboardComercial.jsx](../../frontend/src/pages/comercial/DashboardComercial.jsx)).

### 04/12/2026 · Payroll › Fijos en tarjetas
- Cada área es una grilla de tarjetas chicas con nombre, puesto y el monto, que se edita tocándolo: se ve todo sin deslizar. Sin fijo, la tarjeta queda apagada; el cambio sin guardar, en magenta ([PestanaFijos.jsx](../../frontend/src/pages/comercial/components/finanzas/app/PestanaFijos.jsx), [pestanaFijos.css](../../frontend/src/pages/comercial/components/finanzas/app/pestanaFijos.css)).

### 04/12/2026 · Payroll › Comisiones: configurar por pasos (ADR-W352)
- Los porcentajes se configuran en una ventana: primero Fulfillment (por programa y fuente), después Ventas (setting, closing y director), y «Guardar y aplicar» al final. En la pestaña queda un resumen de cada área con «Configurar» ([EditorTasas.jsx](../../frontend/src/pages/comercial/components/finanzas/app/EditorTasas.jsx)).

### 04/12/2026 · Payroll › Fijos: congelar o eliminar a alguien (ADR-W353)
- Cada tarjeta de Fijos tiene «Congelar» y «Eliminar» al pasar el mouse; los congelados quedan al final con «Reactivar» ([EquipoFijos.jsx](../../frontend/src/pages/comercial/components/finanzas/app/EquipoFijos.jsx), [PestanaFijos.jsx](../../frontend/src/pages/comercial/components/finanzas/app/PestanaFijos.jsx)).
- Congelar saca a la persona de la nómina desde el mes elegido sin tocar lo ya pagado ([finance_equipo.py](../../app/api/public/finance_equipo.py)).
- Eliminar se frena si la persona tiene pagos guardados o es de los variables que se crean solos: a esos se los congela ([finance.py](../../app/api/public/finance.py)).

### 04/12/2026 · Diferencias con Equipo y Bancos, y Accionar (ADR-W354)
- Cada fila dice qué pasó con los dos lados («En bancos, no en equipo») y tiene un solo botón, Accionar, que abre las decisiones y pasa a la siguiente pendiente ([Diferencias.jsx](../../frontend/src/pages/comercial/components/finanzas/Diferencias.jsx), [diferencias/](../../frontend/src/pages/comercial/components/finanzas/diferencias/)).
- Pistas nuevas entre lo suelto: correo o nombre parecido y mismo monto; «Es esta» une dos filas ([modelo.js](../../frontend/src/pages/comercial/components/finanzas/diferencias/modelo.js)).
- Los CSV subidos se ven desde Procesadores con «Ver CSV» ([CargasCsv.jsx](../../frontend/src/pages/comercial/components/finanzas/diferencias/CargasCsv.jsx)).
- El mes va junto al título de cada vista y las pestañas de Conciliación, más grandes, contra la derecha ([piezas.jsx](../../frontend/src/pages/comercial/components/finanzas/app/piezas.jsx)).
- Registros sale del dock de Finanzas ([DashboardComercial.jsx](../../frontend/src/pages/comercial/DashboardComercial.jsx)).

### 04/12/2026 · Payroll › A pagar más compacto
- La cabecera de A pagar ya no repite el mes: el total con su barra y, en una sola franja de tarjetas chicas, lo transferido, lo que falta, lo que hay que revisar y lo que falta por Mercury y por AirTM ([VistaPayroll.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaPayroll.jsx), [finanzasApp.css](../../frontend/src/pages/comercial/components/finanzas/app/finanzasApp.css)).

### 04/12/2026 · Ficha: Proceso trae todo el guion del artifact (ADR-W355)
- Tarjetas «Profundizar lo que ya dijo» con «Anotar en Problemas» / «Anotar en Intentos pasados», «Ver las otras preguntas», «Otra pregunta», el chip de objeción, saltear y descartar; ancladas en las etapas 4 y 5 ([Tarjeta.jsx](../../frontend/src/components/ficha/proceso/piezas/Tarjeta.jsx), [Sugerencias.jsx](../../frontend/src/components/ficha/proceso/piezas/Sugerencias.jsx)).
- «Individual / Para otros» por renglón en las respuestas con varias cosas y en el objetivo emocional; se ve en «Lo mueve» y sugiere el caso de la etapa 8 ([Clasificar.jsx](../../frontend/src/components/ficha/proceso/piezas/Clasificar.jsx)).
- Riel con completa / incompleta / sin cubrir, cuenta de frases y burbuja de tarjetas; un toque lleva a lo que falta y destella; los `[huecos]` llevan a su respuesta ([ProcesoVista.jsx](../../frontend/src/components/ficha/proceso/ProcesoVista.jsx), [navegar.js](../../frontend/src/components/ficha/proceso/navegar.js)).
- El cuello de botella se llena solo con los problemas nombrados y el reloj arranca con la primera frase ([automaticos.js](../../frontend/src/components/ficha/proceso/automaticos.js)).
- Objeciones ordenadas por cuántas veces salieron, con su barra y «No salieron en la llamada»; «Sugerida» en la pregunta de capa; atajos de duración, rótulos y textos del artifact ([PiezasObjecion.jsx](../../frontend/src/components/ficha/proceso/piezas/PiezasObjecion.jsx), [PiezasEmocion.jsx](../../frontend/src/components/ficha/proceso/piezas/PiezasEmocion.jsx)).

### 04/12/2026 · Diferencias › Accionar más claro (ADR-W356)
- Cada lado muestra en grande monto, fecha y procesador; Equipo dice el closer y el setter o el origen de la venta ([Accionar.jsx](../../frontend/src/pages/comercial/components/finanzas/diferencias/Accionar.jsx), [conciliacion_quien.py](../../app/services/conciliacion_quien.py)).
- «Lo que encontré»: pagos de la misma persona cerca de la fecha (partido en dos, venta repetida) y qué une a cada sugerencia (mismo día o cuántos días, monto, procesador, correo, nombre) ([analisis.js](../../frontend/src/pages/comercial/components/finanzas/diferencias/analisis.js)).
- Opciones nuevas: Cancelar la venta, Excluir del payroll, Suscripción o pago viejo, Cargar la venta, No es una venta; un cobro que nadie reportó dice a quién pertenece ([conciliacion.py](../../app/api/public/conciliacion.py)).
- Accionar avisa cuando al reportado le falta plata y el CSV de la plataforma no llega a los 3 días después de la venta: la otra parte puede haber entrado después (un pago partido que cruzó la medianoche del fin de mes) ([analisis.js](../../frontend/src/pages/comercial/components/finanzas/diferencias/analisis.js)).
- Cada fila de Diferencias dice el closer de la venta, para saber a quién preguntar; el correo queda al pasar el mouse ([FilaDiferencia.jsx](../../frontend/src/pages/comercial/components/finanzas/diferencias/FilaDiferencia.jsx)).
### 04/12/2026 · Los avisos de Discord también al chat de la Academia (ADR-W357)
- Agendas, no califica, abandonos, llamadas del día, ventas, resultados y reportes llegan como tarjetas a los canales de Ventas del chat de la Academia, con Discord o sin él ([academia.py](../../app/services/discord_avisos/academia.py), [envio.py](../../app/services/discord_avisos/envio.py)). Va con la app del equipo con modo Chat (Academia ADR-261).
- Entra al repo el mockup de la app ([docs/mockups/app-learnation/](../mockups/app-learnation/index.html)).

### 04/12/2026 · Diferencias: tomar un lado y filtros combinables
- Con montos distintos, Accionar ofrece «Tomar el de bancos» (corrige lo reportado) y «Tomar el de equipo» (queda lo reportado y la fila, revisada con la nota), cada uno con su monto ([Accionar.jsx](../../frontend/src/pages/comercial/components/finanzas/diferencias/Accionar.jsx)).
- La lista de Diferencias tiene más aire debajo del núcleo y los filtros son chips que se combinan (Pendientes, Todas y cada tipo con su cuenta), al lado del buscador ([Diferencias.jsx](../../frontend/src/pages/comercial/components/finanzas/Diferencias.jsx)).
- El filtro de Diferencias vuelve a ser un desplegable, ahora con varios tipos a la vez (tildes), Pendientes y Todas como atajos, y al lado del buscador ([FiltroMultiple.jsx](../../frontend/src/pages/comercial/components/finanzas/diferencias/FiltroMultiple.jsx)).
- El filtro y el buscador de Diferencias quedan lado a lado, con la misma altura y los colores del tablero ([diferencias.css](../../frontend/src/pages/comercial/components/finanzas/diferencias/diferencias.css)).

### 04/12/2026 · Comisiones sobre lo que llegó a bancos (ADR-W358)
- El Payroll paga comisiones sobre el neto que llegó a bancos; lo que no llegó paga $0 y lo que no tiene CSV todavía, el estimado de siempre ([base_comision_service.py](../../app/services/base_comision_service.py), [nomina_service.py](../../app/services/nomina_service.py)).
- En Accionar, «Tomar el de equipo» hace que esa venta pague sobre lo reportado ([Accionar.jsx](../../frontend/src/pages/comercial/components/finanzas/diferencias/Accionar.jsx), [conciliacion.py](../../app/api/public/conciliacion.py)).
- Diferencias muestra arriba lo conciliado y lo que falta conciliar ([NucleoDiferencias.jsx](../../frontend/src/pages/comercial/components/finanzas/NucleoDiferencias.jsx)) y el setter de cada venta junto al closer ([FilaDiferencia.jsx](../../frontend/src/pages/comercial/components/finanzas/diferencias/FilaDiferencia.jsx)).

### 04/12/2026 · Diferencias más compacta y Facundo sin comisión de closer
- La tarjeta de arriba de Diferencias (llegó, reportado, diferencia, conciliado y lo que falta) muestra lo mismo en menos alto: cifras y barras más chicas, conciliado y lo que falta en una línea cada uno ([nucleo.css](../../frontend/src/pages/comercial/components/finanzas/nucleo.css)).
- Dato en producción: Facundo queda con 0% de closing desde noviembre de 2026 (juego de tasas `2026-11`); el director (Marlon) sigue igual.

### 04/12/2026 · Fusionar en Accionar, transferencias y horas (ADR-W359)
- «Fusionar» une de verdad la venta suelta con el cobro suelto y la comisión va sobre ese cobro; «Separar» lo deshace ([conciliacion_union.py](../../app/services/conciliacion_union.py)).
- Una venta sin ingreso que se pagó por transferencia muestra la transferencia y se toma con un clic ([Accionar.jsx](../../frontend/src/pages/comercial/components/finanzas/diferencias/Accionar.jsx)).
- Equipo y Bancos muestran la hora; un cobro de Stripe cargado a mano lo reemplaza el CSV ([conciliacion_service.py](../../app/services/conciliacion_service.py)).
- Payroll › A pagar: el chip «Recibió» se toca y muestra los pagos que esa persona recibió por transferencia de un cliente (fecha, cliente, tipo, quién lo cargó, monto y su ficha) ([PanelRecibio.jsx](../../frontend/src/pages/comercial/components/finanzas/app/PanelRecibio.jsx), [finance.py](../../app/api/public/finance.py), [transferencias_service.py](../../app/services/transferencias_service.py)).

### 04/12/2026 · «Sumar a su venta» para pagos partidos (sigue a ADR-W359)
- Un cobro que nadie reportó se puede sumar a la venta de la misma persona aunque esa venta ya tenga otro cobro (pagó en dos veces); la misma persona se busca hasta 10 días antes ([conciliacion_union.py](../../app/services/conciliacion_union.py), [conciliacion_service.py](../../app/services/conciliacion_service.py), [Accionar.jsx](../../frontend/src/pages/comercial/components/finanzas/diferencias/Accionar.jsx)).

### 04/12/2026 · Dirección comercial › Analizar › Marketing (ADR-W360)
- Pestaña nueva para la dirección: cifras del período, embudo de Setting y Workshop con su costo por paso, ranking de palabras clave, talleres frío contra caliente y costo por lead por día; cada cifra abre la lista que la suma ([direccion-marketing/](../../frontend/src/pages/direccion-marketing/MarketingDireccion.jsx), [direccion_marketing_service.py](../../app/services/direccion_marketing_service.py)).
- Las listas de Setting se abren por palabra clave y suman «calificados» ([fuentes_registros_service.py](../../app/services/fuentes_registros_service.py)).

### 04/12/2026 · Reagendar una agenda cancelada ya no la vuelve a cancelar
- Al reagendar desde Work una agenda cuyo evento de Google se había borrado (al marcarla «Cancelado»), el evento se movía pero seguía borrado y a los minutos Work cancelaba la agenda y le pedía el motivo al closer (Dari, Manuel Sánchez). Ahora el evento vuelve a quedar confirmado al moverlo ([evento_sigue.py](../../app/agendas_v2/evento_sigue.py), [google_service.py](../../app/services/google_service.py)).
- Cuando Work cancela una agenda porque su evento se borró en Google, la suelta de ese evento: si el closer la reabre («La reagendé por fuera»), no se cancela de nuevo ([movidas.py](../../app/agendas_v2/movidas.py)).

### 04/12/2026 · Profit › Liquidez con cuentas configurables
- Los saldos ya no son una lista fija: cada cuenta tiene nombre y monto, y se agregan, renombran o quitan desde «Saldos» ([VistaProfit.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaProfit.jsx), [modelo.js](../../frontend/src/pages/comercial/components/finanzas/app/modelo.js)). Las fotos viejas (mercury, stripe…) se leen igual.
- Cargados los saldos de noviembre: Mercury, Payoneer, Hotmart, Stripe y Transferencia Mario.

### 04/12/2026 · Profit › Gastos (ADR-W361)
- Pestañas Liquidez | Gastos en Profit. Gastos: payroll que falta + gastos editables (total y ya gastado) y lo que sobra de la liquidez ([VistaProfit.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaProfit.jsx), [modelo.js](../../frontend/src/pages/comercial/components/finanzas/app/modelo.js), [finance_liquidez.py](../../app/api/public/finance_liquidez.py)).
- Cargados los de noviembre: ahorro del mes (Stripe), anuncios (presupuesto y lo ya gastado) y software.
- Rehecho sin pestañas: Profit | Disponible | Gastos en una vista, barra del reparto abajo y edición de saldos y gastos en ventana.

### 04/12/2026 · App Review: el revisor de Meta conecta su Instagram de prueba (ADR-W362)
- `meta_reviewer` y quien graba ven «Conectar Instagram»; lo que conectan queda como cuenta de prueba y el Inbox sigue con @mario.buhler ([api_instagram.py](../../app/automatizaciones/api_instagram.py), [token_ig.py](../../app/automatizaciones/token_ig.py)).
- El botón muestra el perfil conectado: foto, @usuario y nombre ([ConexionInstagram.jsx](../../frontend/src/pages/inbox/ConexionInstagram.jsx)).

### 04/12/2026 · Pedidos de la reunión de Ventas del 03/12 (ADR-W363)
- El marketing de la dirección pasa de Dirección comercial › Analizar a Marketing › Todos › «Dirección» ([TodosPage.jsx](../../frontend/src/pages/admin/marketing/TodosPage.jsx)).
- La tarjeta de venta de #wins resalta lo que ingresó y por dónde; el saldo va abajo con su plan de cuotas, y closer y setter van etiquetados ([venta.py](../../app/services/discord_avisos/venta.py)).
- El aviso diario de reportes pendientes suma los seguimientos atrasados de closers y triage y etiqueta a la dirección comercial ([reportes_faltantes.py](../../app/services/discord_avisos/reportes_faltantes.py)).
- Las agendas que llegan del diagnóstico de la Academia dicen «Diagnóstico /free» en vez de «free»; se corrigieron las 3 que ya estaban ([operacion.py](../../app/agendas_v2/operacion.py)).

### 04/12/2026 · WhatsApp sin plantilla dentro de las 24 h (ADR-W364)
- «Escribirle por WhatsApp» (Confirmar, Seguir, ficha) deja escribir texto libre si el lead escribió a ese número en las últimas 24 h; si no, sigue con plantillas ([linea_escribir.py](../../app/whatsapp/linea_escribir.py), [EscribirWhatsapp.jsx](../../frontend/src/components/whatsapp/EscribirWhatsapp.jsx)).
### 04/12/2026 · Payroll: el % de director dice sobre qué es
- En el editor de tasas, el 5% de Marlon dice «de lo que cobran los otros closers»: sus ventas propias van solo a su 10% de closer, nunca al 15% (ya era así en `nomina_service`; verificado en noviembre: 7 ventas propias al 10%, 26 de los otros al 5%, ninguna repetida).
### 04/12/2026 · Payroll: comisión de Triage (ADR-W365)
- Dari cobra su % de Triage sobre lo que venden los closers con los leads que ella les pasó, sin renovaciones; se edita en Porcentajes › Ventas › Triage y se suma a su comisión de Fulfillment ([triage_comision_service.py](../../app/services/triage_comision_service.py), [EditorTasas.jsx](../../frontend/src/pages/comercial/components/finanzas/app/EditorTasas.jsx)).
- Payroll › Comisiones muestra a Dari en dos filas, Triage y Fulfillment, cada una con su comisión y su detalle; «Call Confirmer» se lee «Triage» en Payroll ([PestanaComisiones.jsx](../../frontend/src/pages/comercial/components/finanzas/app/PestanaComisiones.jsx), [modelo.js](../../frontend/src/pages/comercial/components/finanzas/app/modelo.js)).

### 04/12/2026 · Finanzas › Dashboard rehecho
- Cuatro cifras, cada una lleva a su vista: lo que llegó a bancos (de Conciliación, neto), Payroll, lo que queda después del payroll y el Profit libre ([VistaDashboard.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaDashboard.jsx)).
- Una barra con qué pasó con cada dólar cobrado: comisiones de plataformas, payroll por departamento y lo que queda.
- «Equipo contra bancos» (reportado y llegado, la diferencia y los pendientes) y «Nómina» (por departamento y por concepto); salen el anillo roto del reparto, «Neto sistema» y la «Diferencias» del puente viejo.
- Los desgloses (programa, tipo de pago, origen, procesador, closer, ticket) con el mismo formato: barras con monto, cobros y %.

### 04/12/2026 · Profit › Simulador
- Pestaña «Simulador» al lado de Profit: escenarios lado a lado contra el mes real. Cada uno parte de los ingresos brutos y descuenta comisión de plataformas, payroll fijo y variable, anuncios, software y otros; muestra profit, margen, punto de equilibrio y cuánto hay que cobrar para un profit objetivo ([Simulador.jsx](../../frontend/src/pages/comercial/components/finanzas/app/Simulador.jsx)). Los escenarios se guardan en el navegador.
- Simulador rehecho: las clases chocaban con las del simulador comercial (`sim-` → `psim-`) y las columnas quedaban de 46 px. Ahora hay una comparación arriba (ingresos, profit y margen de cada escenario, con quitar), las tarjetas se acomodan solas al ancho, cada dato editable muestra al lado lo que da en dólares y el payroll se abre en sueldos fijos y comisiones por rol (Setting, Closing, Dirección, Triage, Fulfillment) con el % de la configuración, editable por escenario.
- Simulador: cada comisión es «X % sobre Y % de lo cobrado», las dos editables por escenario, con la parte del mes real sacada de la nómina (Setting: lo que vino de un setter; Dirección: lo de los otros closers sin renovaciones; Triage: 5% sobre las ventas que pasaron por triage). Triage ya no mezcla la comisión de Fulfillment de Dari.

### 05/12/2026 · Equipo › Editar miembro
- Guardar a alguien con roles que el formulario no muestra (`fulfillment`, que pone la Academia, u otros viejos) ya no da «Elegí al menos un rol válido»: esos roles se conservan tal cual y se pueden sumar los del equipo. Pasaba con Dari, a quien no se le podía dar Dirección de marketing ([admin.py](../../app/api/admin.py)).

### 05/12/2026 · Triage primero en el formulario de agenda (ADR-W366)
- El lead que no decide solo, no trabaja (o frenó hace más de 6 meses) o está en el rural, y no puede invertir ahora, va directo a triage, sin pasar por el mínimo diario de los closers ([triage_primero.py](../../scripts/triage_primero.py)).

### 05/12/2026 · Corte de Discord (ADR-W367)
- `DISCORD_APAGADO=1` apaga Discord entero: los avisos y los reportes de setter, closer y triage salen solo al chat de la Academia. Antes, sin Discord, los reportes no se mandaban a ningún lado ([envio.py](../../app/services/discord_avisos/envio.py)).

### 05/12/2026 · Marketing › Edición: un solo botón y «Presentar» (ADR-W368)
- Edición ya no tiene el paso «Enviar»: «Material subido» en Grabación lo deja directo en Editar con su editor ([pagina.html](../../app/marketing_app/pagina.html)).
- En Editar hay un solo botón, «Presentar»: carpeta de Drive → copiar el nombre de cada video y renombrarlo → revisar cada versión → «Subir», que carga los videos y lo pasa a Revisar. En Revisar queda solo «Enviar a producción».
- Cambiar el editor mientras se edita le pasa la vuelta abierta al nuevo, para que su demora cuente bien. El nombre de una versión sin anuncio suma «CTA n» cuando hay más de un recorrido.
- Publicado también en el artifact Learnation Marketing; la copia de Work quedó igual al artifact (trae el encendido en Meta de campañas que ya estaban en vivo y Testeo sin lo apagado creado fuera de la app).
- Presentar: «Ya los renombré» no veía los nombres nuevos porque la lectura de la carpeta salía de la caché; ahora se lee fresca (también «Volver a leer» de Links) y cada video asignado se pregunta a Drive por su id. Un archivo que ya tiene el nombre pedido gana su versión, y los videos de otros creativos de la misma carpeta no se asignan: quedan contados en una línea.
- Presentar ubica cada video por su cuenta: en una carpeta compartida, los videos de otros creativos («MI BOTELLA | H01») le quitaban el lugar a los del creativo («Aprobar H1»). Y el nombre real de cada video asignado se le pide a Drive siempre, no solo al verificar, porque la búsqueda devuelve el nombre viejo un rato.

### 05/12/2026 · Broadcast del taller para Dari y el Inbox con todos los que lo recibieron (ADR-W369)
- Triage puede abrir «Broadcast del taller» desde el menú de Herramientas: elige el taller y arma la audiencia, el flujo y las plantillas como desde Planificar.
- La plantilla de un taller queda en el chat apenas sale, rotulada «Broadcast», no recién cuando contestan.
- Inbox › WhatsApp › Broadcast: con un broadcast de taller elegido se ve a todos los que lo recibieron, con el filtro Todos · Contestaron · Sin contestar. Los que no contestaron aparecen en gris, sin setter, con «Entregado» o «Leído». La bandeja de siempre no los muestra.

### 05/12/2026 · Fulfillment sale de Discord
- Se cortó solo Fulfillment: en Discord la categoría quedó como «📦 ARCHIVO · FULFILLMENT», de solo lectura (salvo admins); en Work `DISCORD_APAGADO=onboarding,resultados` (el interruptor ahora acepta una lista de canales, [envio.py](../../app/services/discord_avisos/envio.py)); en la Academia `DISCORD_APAGADO=1`, que corta el reporte diario del staff. Ventas y Desarrollo siguen en Discord.

### 05/12/2026 · Decide solo: primero Marlon, Mario si ningún horario le sirve (ADR-W370)
- El lead que decide solo ve primero los horarios de Marlon. Abajo del calendario, «Ningún horario me sirve» suma los de Mario (en verde), antes de agendar.
- Thalamus › Equipo › Estrategias: cada estrategia tiene «Si ningún horario le sirve» para elegir esos closers. La estrategia nueva «Decide solo» la usan las reglas del que decide solo ([decide_solo_marlon.py](../../scripts/decide_solo_marlon.py)).

### 05/12/2026 · Pedidos con estado y cargarlos con Learnito (ADR-W371)
- «Mis reportes» pasa a llamarse Pedidos: tres columnas por estado (Pendiente, En revisión y Resuelto), la última respuesta de los devs y, para el equipo comercial, «Del equipo» con lo que pidieron todos.
- Learnito: «cargá estos pedidos» y una lista (dictada o escrita) arma una tarjeta con un pedido por renglón para confirmar. «¿Cómo van mis pedidos?» responde el estado. Sin IA.

### 05/12/2026 · Palabras clave: costo por calificado, avance y países (ADR-W372)
- Dirección › Marketing: la tabla de palabras clave suma el costo por lead calificado, hasta dónde avanza la conversación (Dolor, Propuesta, Link) y los países que más agendan con cada palabra. Se puede ordenar por costo por calificado y por avance.

### 05/12/2026 · Chats: el mismo chat de Fulfillment, en todos los docks (ADR-W373)
- Todos los docks de Work suman la sección **Chats**, con el número de lo que espera. Adentro está el chat de la Academia, el mismo que usa Fulfillment: Equipo, el general de Fulfillment, los canales de Ventas, directas, Para vos, adjuntos, audios y búsqueda ([ChatsPanel.jsx](../../frontend/src/ventanas/chats/ChatsPanel.jsx)).
- Se retira la ventana Chat: Mensajes y las etiquetas de la campanita abren Chats. Discord Ventas convive hasta el lunes 07/12 a la noche.

### 05/12/2026 · Bugs reportados: audios, «Sin leer», Transferir y botones encimados
- Audios: lo que sube el equipo se convierte a m4a (AAC), que Instagram acepta (el mp3 lo rechazaba y ningún audio salía). Los clips viejos se convierten al mandarlos. Los audios que mandan los leads por Instagram se escuchan en el chat ([audio_formato.py](../../app/automatizaciones/audio_formato.py), [medios.py](../../app/whatsapp/medios.py)). Reportes #23, #27 y #33.
- «Sin leer»: «No requiere respuesta» saca el chat de pendientes para todo el equipo, no solo para quien lo marcó ([progreso.py](../../app/automatizaciones/progreso.py)). #41 y #43.
- Transferir: el setter se puede asignar a sí mismo un chat sin asignar o de otro. #42.
- La ventana de «Iniciar flujo» ya no queda encerrada en la tarjeta del lead con botones encima (animaciones con `backwards`). #31 y #35.
- Reporte del día: «-», «nada» o «ninguna» en la traba de la plataforma no crean un reporte de bug. #37–#40.

### 05/12/2026 · El chat avisa en la campanita y hace tareas de Leadership (ADR-W374)
- Si te etiquetan (por tu nombre, @todos o @Área) o te escriben directo en el chat, te llega a la campanita de Work; las directas de una misma conversación se juntan en un aviso. Tocarlo abre Chats en esa conversación ([academy_chat.py](../../app/api/external/academy_chat.py)).
- «Hacer tarea en Leadership» de un mensaje abre Leadership rápido de Work con el texto, listo para definir.

### 05/12/2026 · Leadership rápido: cada uno define lo que sabe (ADR-W375)
- Pedirle una tarea a otro pide qué, cuándo está lista, para qué, qué tan importante, para cuándo y qué devuelve; cuánto lleva y si es Quick o Project lo pone quien la hace ([Definir.jsx](../../frontend/src/ventanas/herramientas/leadership/Definir.jsx)).
- Para uno mismo ya no viene Quick elegido: lo sugieren los minutos.
- El Pedido a los devs suma «¿Cuándo está listo?» y la importancia.

### 06/12/2026 · Dock: solo lo que cada uno fijó (ADR-W396)
- Avisos, Conflictos, Mis reportes, Playbook, Inbox y las secciones con pendientes ya no se fijan solas en el dock ni quedan con candado ([DockFijadas.jsx](../../frontend/src/pages/comercial/components/DockFijadas.jsx), [BotonHerramientas.jsx](../../frontend/src/ventanas/BotonHerramientas.jsx)).
- Lo pendiente se ve en el globito de Herramientas; si la persona lo fijó, sigue con su cuenta y su resaltado.

### 06/12/2026 · Workspace: «Tu día» solo en el mazo y Chats a pantalla completa (ADR-W377)
- El riel derecho sale solo en Confirmar, Reportar, Seguir y Compartidos; Mis datos, Mi cartera y las demás usan todo el ancho ([CloserWorkflowPage.jsx](../../frontend/src/pages/closer/CloserWorkflowPage.jsx)).
- Chats tapa toda la ventana: ya no se ve la sección de abajo entre el chat y el dock ([chats.css](../../frontend/src/ventanas/chats/chats.css)).

### 06/12/2026 · «Mis datos» pasa a llamarse «Dashboard»
- La sección del dock del closer, del triage y del setter se llama Dashboard; los textos que la nombraban también.

### 06/12/2026 · Dashboard: más aire, menos texto y gráficos más claros (ADR-W378)
- Show up y Close rate muestran la cuenta bajo el número; Embudo, Cierre y Cash rediseñados; el close rate por canal son tarjetas ([dashboardPulido.css](../../frontend/src/pages/comercial/components/dashboardPulido.css), [CierreComercial.jsx](../../frontend/src/pages/comercial/components/CierreComercial.jsx)).
- Sin chips «=», aura más viva y entrada en cascada.

### 06/12/2026 · Dashboard: márgenes a los lados, más chico y menos recuadros (sigue a ADR-W378)
- El tablero embebido en el Workspace deja margen a izquierda y derecha y no pasa de 1320 px; cifras, barras y anillos un punto más chicos.
- Dentro de Cierre, Cash y Destino de las agendas las piezas ya no van en cajas: se separan con aire y una línea ([dashboardPulido.css](../../frontend/src/pages/comercial/components/dashboardPulido.css)).

### 06/12/2026 · Dashboard: «Por país» abre las agendas del país y el dock ya no tapa el final
- Tocar un país en «Por país» abre sus agendas en Revisar, con el lead que agendó ([PanelPaises.jsx](../../frontend/src/pages/comercial/components/PanelPaises.jsx)); filtrar todo el tablero sigue en el filtro País de arriba.
- El tablero embebido deja abajo el alto del dock: la última tarjeta se puede leer entera.

### 07/12/2026 · Resultado: el motivo de No asistió, Canceló y Reagenda, más cómodo de escribir (ADR-W379)
- El paso se llama «Motivo» y nada más; el texto es grande a la izquierda y los botones van en columna a la derecha ([TabResultado.jsx](../../frontend/src/components/ficha/tabs/TabResultado.jsx), [resultado.css](../../frontend/src/components/ficha/tabs/resultado.css)).
- Igual en el reporte de triage del setter ([PantallasTriage.jsx](../../frontend/src/components/ficha/triage/PantallasTriage.jsx)).

### 07/12/2026 · «Motivo» rehecho: texto ancho y botones juntos (ADR-W380)
- «Motivo» arriba, el texto a tres cuartos del ancho y los botones agrupados al costado; la barrita y la cuenta van dentro del campo ([PasoMotivo.jsx](../../frontend/src/components/ficha/tabs/PasoMotivo.jsx)).
- Arregla el choque con la clase `.fi-motivo` que dejaba el título al costado y en rojo.

### 07/12/2026 · «Motivo» a todo el alto, con tres botones grandes (ADR-W381)
- El campo llena el alto del paso y «Continuar», «Anterior» y «Empezar de nuevo» son tres bloques redondeados al costado ([pasoMotivo.css](../../frontend/src/components/ficha/tabs/pasoMotivo.css)).
- «Verificar guardado» ya no aparece en la pestaña Resultado ([FichaLeadModal.jsx](../../frontend/src/components/ficha/FichaLeadModal.jsx)).

### 07/12/2026 · Cita movida en Google: Resultado pregunta si fue reagenda o 2ª llamada (ADR-W382)
- Si la agenda se movió en el Google Calendar, Resultado arranca con «Se movió en el calendario: ¿qué fue?» y el horario viejo → nuevo ([TabResultado.jsx](../../frontend/src/components/ficha/tabs/TabResultado.jsx)).
- Reagenda pide solo el motivo; Segunda llamada sigue con «Asistió» y deja la llamada vieja como 2ª call, sin pedir fecha ni crear evento ([movida_decision.py](../../app/agendas_v2/movida_decision.py)).

### 07/12/2026 · La movida en Google reportada avisa en Discord (ADR-W383)
- Reagenda: «Agenda reprogramada» con el motivo; Segunda llamada: el aviso de 2ª llamada ([movida_decision.py](../../app/agendas_v2/movida_decision.py)).

### 07/12/2026 · Filtro de país junto al período, con buscador (ADR-W384)
- La píldora de país va al lado de «Este mes» y «Período anterior»; filtrando se marca y tiene una X para quitarlo; el menú busca y pone los elegidos primero ([BarraPais.jsx](../../frontend/src/pages/comercial/components/BarraPais.jsx)).

### 07/12/2026 · Tarjeta de reagenda en Discord, rehecha (ADR-W385)
- Funnel y «Agenda reagendada» arriba, antes tachado → ahora en grande y el motivo; el mensaje solo etiqueta ([agenda_v2.html](../../app/templates/reports/agenda_v2.html)).

### 07/12/2026 · Tarjeta de reagenda: más chica y con lo que faltaba (ADR-W386)
- «Llamada reagendada», fuente, segmento con su color, closer, examen, inversión y el motivo ([agenda_v2.html](../../app/templates/reports/agenda_v2.html)).

### 07/12/2026 · Payroll: filtro por estado o método (ADR-W387)
- Desplegable junto a las pestañas en «A pagar»; sin «Quién cobra y cuánto»; total del período más chico ([VistaPayroll.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaPayroll.jsx)).
- Separado en dos: estado del pago y medio de pago, combinables.

### 07/12/2026 · Segmento al lado del país, en puntos de color (ADR-W388)
- A, B, C, D y sin segmento como puntos que se encienden al tocarlos, en la barra junto a País y Período ([BarraSegmento.jsx](../../frontend/src/pages/comercial/components/BarraSegmento.jsx)).

### 07/12/2026 · El dock muestra todos los nombres (ADR-W389)
- Todas las secciones del dock se leen con su nombre, no solo la activa ([DockSecciones.jsx](../../frontend/src/pages/comercial/components/DockSecciones.jsx)).

### 07/12/2026 · Tarjeta de reagenda: fuente, íconos y motivo completo (ADR-W390)
- Fuente, Closer, Examen e Inversión en casillas con ícono; el motivo ya no se corta ([agenda_v2.html](../../app/templates/reports/agenda_v2.html)).

### 07/12/2026 · Payroll: área Editores (ADR-W391)
- Nueva área en A pagar y Fijos para los roles de editor ([modelo.js](../../frontend/src/pages/comercial/components/finanzas/app/modelo.js)).

### 07/12/2026 · Profit: Por gastar y Ya gastado (ADR-W392)
- Lo que resta y lo que ya salió en bloques separados; el Profit no cambia ([VistaProfit.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaProfit.jsx)).

### 07/12/2026 · Profit híbrido (ADR-W393)
- Ecuación arriba, barras Disponible contra Comprometido, Ejecutado y publicidad a la derecha ([VistaProfit.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaProfit.jsx)).

### 07/12/2026 · Tarjeta de 2ª llamada como la de reagenda (ADR-W394)
- 1ª → 2ª llamada, Fuente, Closer, Examen, Inversión, segmento, marcas de decisor y oferta, y las notas. Sin teléfono ni las respuestas repetidas.

### 07/12/2026 · Profit › Mes actual (ADR-W395)
- Pestaña nueva: ingresado del mes contra lo necesario para el próximo (déficit anterior, nómina, comisiones y plan editable), ritmo y proyección ([MesActual.jsx](../../frontend/src/pages/comercial/components/finanzas/app/MesActual.jsx)).

### 07/12/2026 · El motor retoma los mensajes cortados por un deploy o una caída de Meta (ADR-W396)
- Si un deploy reinicia el proceso mientras el bot «escribe…», o Meta falla un momento, el lead ya no se queda sin el mensaje: el reloj lo retoma a los 2 minutos desde donde quedó, sin repetir lo que ya salió ([cortadas.py](../../app/automatizaciones/cortadas.py)). Pasada media hora no se contesta tarde.
- Caso: dos leads de «cerebro» del 04/12 (reporte de Paula) y uno del 02/12.

### 07/12/2026 · Tarjeta «De Triage a Closing» (ADR-W397)
- Fecha de closing, closer, presupuesto, fuente, examen y la nota entera del triage; sin teléfono ni formulario.

### 07/12/2026 · Filtro: cuándo escribió el lead por última vez (ADR-W398)
- En Filtro › Fechas: menos de 24 h, entre 24 h y 7 días (solo respuesta humana) o más de 7 días ([colas.js](../../frontend/src/pages/inbox/conversaciones/colas.js)).

### 07/12/2026 · Notas de Meet: las sesiones de (re)implementación cuentan como sesión con estudiante
- «implementación» se suma a las palabras de estudiante ([categorias.py](../../app/services/notas_meet/categorias.py)); las 4 notas que había (en `other`) pasaron a `student`.

### 07/12/2026 · La 2ª llamada crea otro evento de 30 minutos (ADR-W399)
- Antes, fuera de la cuenta de Mario, la 2ª llamada movía la agenda. Ahora siempre crea una nueva, de 30 minutos.

### 07/12/2026 · «Pasar» con Closing y Triage (ADR-W400)
- Solo Mario y Marlon en Closing y Dari en Triage (los del reparto); el triage se elige por persona y también para llamadas que ya pasaron.

### 07/12/2026 · Un número de WhatsApp para ventas y otro para fulfillment (ADR-W402)
- Dari, admin y operador les escriben a los leads desde el número principal (+54, ventas) en Confirmar, Seguir y la ficha ([linea_escribir.py](../../app/whatsapp/linea_escribir.py)). `confirmacion_agenda` y `call_confirmation` quedaron aprobadas en esa cuenta.
- El +55 pasa a ser el número de fulfillment, prestado a Dari. El reparto de las conversaciones de los leads con agenda va por persona de triage ([linea_asignar.py](../../app/whatsapp/linea_asignar.py)).
- Propuesta ADR-W403: Contacto y Chats de la Academia escriben y reciben por el +55.

### 07/12/2026 · El +55 (fulfillment) conectado con Chats y Contacto de la Academia (ADR-W404)
- Lo que los alumnos le escriben al número de fulfillment pasa a la Academia en cada vuelta del reloj y sale del Inbox ([academia.py](../../app/whatsapp/academia.py)). Los leads de triage siguen en el Inbox.
- La Academia manda plantillas o texto por el +55 y recibe sus estados ([academy_whatsapp.py](../../app/api/external/academy_whatsapp.py)).

### 07/12/2026 · Thalamus no da un horario ocupado por una 2ª llamada (ADR-W405)
- Una agenda sin evento propio en Google bloquea siempre su horario ([servicio.py](../../app/agendas_v2/servicio.py)). Caso: Mario, 08/12, 2ª llamada a las 00:00 UTC y un lead del workshop a las 00:30.
- Seguimientos automáticos del embudo Conversión prendidos (invitación al workshop del sábado 12/12).

### 07/12/2026 · Notas de Meet: se guardan las notas completas, no las «Notas rápidas»
- Desde diciembre Gemini arranca el Doc con la pestaña «Notas rápidas» (los próximos pasos y poco más); el pie de esa pestaña cortaba el Doc y se perdían Resumen, Decisiones y Detalles. Ahora, si el Doc arranca así, se guarda la pestaña de las notas completas ([parseo.py](../../app/services/notas_meet/parseo.py)); la transcripción sigue afuera. Se volvieron a bajar las notas que habían entrado cortas.

### 07/12/2026 · Reportes de llamada a #📋-reportes (ADR-W406)
- Cada reporte del closer sale con su tarjeta: resultado, seguimiento con hora y WhatsApp, closer, fuente, examen, inversión, objeción y ángulo.

### 07/12/2026 · Reporte de llamada con etiquetas, segmento y n.º de llamada (ADR-W407)
- Etiqueta closer y setter; casillas de 1ª/2ª llamada y tipo de lead; la 2ª llamada hereda el setter.

### 07/12/2026 · #📋-reportes: texto corto y ventas (ADR-W408)
- «📋 Reporte de llamada · @closer @setter»; las ventas de #wins también van a #📋-reportes.

### 07/12/2026 · Puntualidad del reporte (ADR-W409)
- «A tiempo» o «X tarde» al lado del segmento: una hora de plazo desde que termina la llamada.

### 07/12/2026 · Tarjeta de venta nueva (ADR-W410)
- Sello del tipo de pago (la seña con su ícono), barra de pagado contra total, línea de cuotas con fecha y en cuántos días, y closer, setter, triage y fuente; etiqueta a los tres.

### 07/12/2026 · Ventas solo en #wins (ADR-W411)
- Las ventas dejan de ir a #📋-reportes; ahí quedan solo los reportes de llamada.

### 07/12/2026 · Seguimiento hecho en #📋-reportes (ADR-W412)
- El seguimiento ya no sale como reporte de llamada: título «Seguimiento hecho», contacto N de 3, próximo seguimiento y puntualidad contra la hora programada.

### 07/12/2026 · Seguir en tarjetas y riel cerrable (ADR-W413)
- Atrasados y para hoy de los tres tipos en tarjetas (ya no dice «todo resuelto» con seguimientos de llamadas pendientes); el pool sin fecha va en el riel; el riel se puede cerrar.

### 08/12/2026 · Panel Cierre nuevo (ADR-W414)
- Diseño «Cierre híbrido»: conteos con «antes», tira de oferta, tres anillos dobles, origen y 1ª/2ª llamada con barras; animado con «Repetir».

### 08/12/2026 · Seguir por tipo y Cierre integrado (ADR-W415)
- Seguir: no tomadas, tomadas y cobros, cada grupo con su rótulo; filtro por mes de la llamada.
- Cierre: el título va dentro de la tarjeta aura; las cajas de Señas y No cerradas vuelven a tener borde y fondo.

### 08/12/2026 · Revisar por persona (ADR-W416)
- Tira de Agendas: personas, show up de 1ª y de 2ª, presentación y close rate por persona; la 2ª llamada se marca en la fila.

### 08/12/2026 · Llamadas en el centro del mazo (ADR-W417)
- Dock del closer sin Confirmar ni Compartidos; Reportar se llama Llamadas y abre por defecto.
- Cada llamada sin reportar dice si está Confirmada, En confirmación o Sin contactar.

### 08/12/2026 · Historial de la ficha (ADR-W418)
- Sin registro de eventos; plan y pagos solo en clientes; cada agenda dice si fue 1ª o 2ª llamada; objeción compacta.

### 08/12/2026 · Show up por 1ª llamada y Cash arreglado (ADR-W419)
- Tile Show up: primeras llamadas, con la 2ª abajo. Cierre a todo el ancho; Cash debajo, sin el gráfico estirado.

### 08/12/2026 · 2ª de presentación o de seguimiento (ADR-W420)
- Se deduce de si ya se presentó la oferta antes; se ve en Revisar, la ficha y el panel Cierre.

### 08/12/2026 · Dashboard de closers por persona (ADR-W421)
- Embudo, Cierre y tasas cuentan cada lead una vez; Destino abre en 1ª llamada. Para todos los closers.

### 08/12/2026 · Tiles de closers y revenue (ADR-W422)
- Show up promedio (1ª y 2ª debajo), Close rate / call con señas debajo, Cash collected y Revenue (lo vendido). «No cerradas» abre Revisar filtrado.

### 08/12/2026 · Triage recupera Confirmar
- Confirmar vuelve al dock del triage y es su paso de inicio; en closing sigue afuera (ADR-W417).

### 08/12/2026 · Reporte del día: Enviar y números como el dashboard (ADR-W423)
- Botón «Enviar reporte» (nada lo bloquea; lo que falta se avisa). Números del closer contados como el dashboard: show up 1ª/2ª/promedio, seña aparte de venta, cash neto y revenue. Vista en dos columnas con «Quién suma en cada número».

### 08/12/2026 · Mi cartera por lead y barra nueva (ADR-W424)
- Agendas muestra un lead por fila con su recorrido de llamadas y su estado final; la tira cuenta como el dashboard. Barra única (Filtros, Agrupar, Ordenar, Vista), ventana «Filtros» con los guardados adentro, sin recuadro ni cuentas de más. Header del espacio del closer: solo el isotipo, buscador chico.

### 08/12/2026 · Historial de la ficha por proceso (ADR-W425)
- El Historial es una línea de tiempo por llamada: se confirmó, se presentó, en qué terminó, con el motivo del no show y el seguimiento de esa llamada. Se corrige con el lápiz de cada parada.

### 08/12/2026 · Mi cartera en una sola barra (ADR-W426)
- Segmento y país pasan a «Filtros»; «Por lead / por llamada» pasa a Agrupar y se va el menú de vista. Pestañas, filtros, orden y período en una fila, que en el espacio del closer vive en el header con el buscador en la lupa.

### 08/12/2026 · Mi cartera alineada y con más agrupaciones (ADR-W427)
- Header con los mismos bordes que la tabla; agrupar por segmento, país, origen y por día, 3 días, semana o mes; sin la tira de números en Mi cartera.

### 08/12/2026 · Ficha en blanco desde Mi cartera y Ctrl+P (ADR-W428)
- Abrir un lead con mensaje de confirmación dejaba la pantalla vacía: el historial dibujaba el mensaje (un objeto) como texto. Ahora muestra el texto, quién y cuándo.
- Ctrl+P abre el buscador en una ventana al centro; más aire entre la barra y la tabla de Mi cartera.

### 08/12/2026 · Historial en línea de tiempo vertical (ADR-W429)
- Cada llamada con sus pasos hacia abajo (se confirmó, se presentó, vio la oferta, en qué terminó), con íconos y lo escrito debajo del paso donde pasó, en orden. Títulos simples: 1ª llamada, 2ª llamada.

### 08/12/2026 · Mis datos del closer, rediseñado (ADR-W430)
- Una sola línea arriba: pestañas, período y filtros en el header, buscador en la lupa. Tablero compacto en grilla: destino sin vista Tabla, embudo en bandas con corte por Setting, Workshop, Otras y Triage, y Cierre, Cash, Por qué y Por cobrar más chicos y con menos texto.
- Cada cifra abre Mi cartera con el mismo corte (por lead o por llamada, 1ª o 2ª, fuente, segmento, país). La regla de 1ª y 2ª llamada quedó igual en el tile Show up, Destino y Cierre.

### 08/12/2026 · Reporte del día paso a paso y con reloj (ADR-W431)
- Hoy va en tres pasos (Números, Victoria, Mañana) con reloj y «Enviar reporte» al final; menos texto en todo. El closer ve cinco cifras (con comisión del día y del mes), el cash partido por tipo, el embudo de llamadas con los slots y los seguimientos; cada cifra abre Mi cartera en ese día. El tiempo que tardan se guarda por día y por paso y se ve en el Historial. Para closers, setters y triage.


### 08/12/2026 · Mis datos del closer: más gráficos, menos texto (ADR-W432)
- Show up y Close rate con medidores; tasa de cierre en puntos por persona (ventas y señas); matriz 2×2 en Por qué compran; Señas con anillo y barra por estado; Destino con Todas primero.
- Segmentos del closer muestra solo el reparto de sus agendas y va al lado de Por país, que ahora lleva bandera, barra y puntos. Por cobrar muestra la fila Señas y atribuye bien la deuda cuando la persona tiene más de un registro.

### 08/12/2026 · Reporte enviado: hecho, uno solo en Discord y tarjeta compacta (ADR-W433)
- Al enviar el reporte aparece una felicitación y el día queda como hecho (hora y tiempo), con «Revisar» y el paso al día siguiente. En Discord queda un solo mensaje por día (el reenvío reemplaza al anterior), dice «Reporte del día» y etiqueta a la persona. La tarjeta del closer es mucho más baja: cinco cifras, el embudo en una fila, ventas, seguimientos, victoria y mañana. Para closers, setters y triage; la tarjeta nueva es la del closer.

### 08/12/2026 · Tablero de closers: Cash y Comisiones (ADR-W434)
- Cash collected muestra debajo, chicos, el ticket promedio y el revenue. La tarjeta de Revenue pasa a ser Comisiones: la del período, la de hoy y las posibles.

### 08/12/2026 · Señas en Por cobrar del closer y tiles con íconos (ADR-W435)
- Por cobrar: la seña de un cliente le aparece al closer que la tomó (antes, con el cobrador, no le aparecía a nadie). Comisiones posibles las suma.
- El pie de los tiles de Mis datos pasa a íconos en anillos animados (1ª y 2ª llamada, señas, ticket, revenue, hoy, posibles); el texto queda en el tooltip.

### 08/12/2026 · Tarjeta del closer con marca y gráficos, y victoria general (ADR-W436)
- La tarjeta de Discord del closer lleva el logo y los colores de Learnation: cash destacado, embudo de llamadas dibujado, tasas en anillos y slots en puntos. La victoria puede ser «De un lead» o «General» (sin persona), y mañana pide «Tu objetivo para mañana». La victoria general es para closers, setters y triage.

### 08/12/2026 · Tiles del closer alineados, con franja integrada (ADR-W437)
- El pie de los cuatro tiles es una franja de celdas con ícono, rótulo corto y número; sin «5 de 7 llamadas» ni «0 de 4 personas». Todo queda a la misma altura.
- Diagnóstico de Marlon (solo lectura): no registra ninguna 2ª llamada (0 marcadas «2da call» desde noviembre); el cálculo está bien.

### 08/12/2026 · La franja de los tiles, en los paneles del closer (ADR-W438)
- Cierre (tasa de cierre, origen y llamada), Ticket y CAC de Cash, las partes de Por cobrar, y los estados y la plata de Señas pasan a la franja de celdas con ícono en anillo. Las cuentas escritas quedan en el tooltip.

### 08/12/2026 · Simulando: fantasma en el dock (ADR-W439)
- La pastilla «Simulando a … · Volver a mi sesión» sale de la cabecera del mazo del closer, el dashboard, el operador y el setter. Ahora es un fantasma ámbar animado en la isla derecha del dock, al lado de Herramientas.

### 08/12/2026 · Revisar: Columnas, filtros adentro y piel de Marketing (ADR-W440)
- Sale la fila «No cumple · + · Limpiar» de arriba de la tabla. Lo puesto se ve y se quita dentro de «Filtros».
- Botón «Columnas»: mostrar, ocultar y reordenar columnas, y cambiarles el ancho desde el encabezado. Queda guardado por persona.
- Columnas opcionales en Agendas y Mi cartera: Setter, Se presentó, Seguimiento, Agendada, Segmento, País y Origen.
- La tabla toma el estilo de Learnation Marketing.

### 08/12/2026 · Llamadas: Tablero, Tabla y Calendario (ADR-W441)
- Llamadas suma las vistas Tabla y Calendario (1 día, 2, 3 o semana), como Confirmar.
- Cada llamada muestra su estado con color: por reportar, asistió, 2ª llamada, no asistió, canceló, confirmada o sin confirmar.
- La dirección comercial tiene «Mías / Equipo»: ve las llamadas de todos, un color por closer, y puede ocultar a cualquiera.
- Nuevo `GET /closer/llamadas` (hasta 9 días).
### 08/12/2026 · Marketing › Analizar: cómo va Setting en una pantalla (ADR-W442)
- Pestaña nueva «Analizar» en Marketing, sin tocar las demás ([AnalizarSetting.jsx](../../frontend/src/pages/admin/marketing/setting/AnalizarSetting.jsx), [setting_analisis_service.py](../../app/services/setting_analisis_service.py)): gasto, costo por calificado y por agenda, ROAS New Cash; el embudo desde los mensajes de Meta hasta la venta con el costo por paso; por qué no califican (apertura, formulario, setter, closer) y los días del lead a la agenda (ventana de 7 días de Instagram).
- Meta guarda los mensajes iniciados por anuncio ([meta_ads_service.py](../../app/services/meta_ads_service.py)) y Entrantes marca la descalificación a mano del setter (migración `f4b8d2a6c0e1`).
- Anuncios suma las columnas de mensajes y descalificados por motivo, ocultas de entrada, y la vista «Calidad del lead».

### 08/12/2026 · Marketing nuevo: 5 entradas, sin reemplazar las de hoy (ADR-W443)
- Sección nueva en `/marketing` (en el dock de dirección de marketing como «Marketing (nuevo)»): Resumen, Setting (Analizar y Palabras clave), Workshop (Taller, En vivo y mensajes, Analizar), Leads (Entrantes, Otras, Segmentos, Programas) y Learnation Marketing ([MarketingNuevoPage.jsx](../../frontend/src/pages/admin/marketing/nuevo/MarketingNuevoPage.jsx), [entradas.js](../../frontend/src/pages/admin/marketing/nuevo/entradas.js)). Cada lugar abre la pantalla de hoy; el período se comparte.
- Entrada «Marketing (nuevo)» también en el dock de admin y operador; el operador puede abrir `/marketing` y las API de Setting.

### 08/12/2026 · Comparativas: quien mira se ve en su ranking (ADR-W445)
- Quien cierra pero no cuenta para el equipo (como Mario) ahora aparece en su propio ranking, marcado «· vos». Los demás no lo ven y la fila «Equipo» no cambia.
- También aparece en el selector de persona («Todo el equipo»), solo para él.

### 08/12/2026 · Comparativas: una sola tabla (ADR-W446)
- Sale el ranking de barras: queda una tabla con todas las personas y la fila Equipo.
- Chips arriba para elegir qué comparar (cash, show up, close rate, ticket, comisión, señas, agendas, pago completo, Residency).
- Cada celda con su barra; mejor en verde y más baja en rojo. El encabezado ordena y vuelve a tocarse para invertir.
- Revisión de cálculos: las filas suman la fila Equipo; se va el «por persona» que dividía mal.

### 08/12/2026 · Comparativas: «Qué comparar» y menos piezas (ADR-W447)
- Un solo botón «Qué comparar» con 21 métricas en tarjetas por sección (dinero, llamadas, conversión, close rate, mezcla), meta opcional y «Todas/Ninguna».
- Los cuatro close rate son columnas propias: se pueden ver juntos. Salen el título, los chips, el desplegable del close rate, pesos, puntaje, mínimos y el sentido del orden (siempre de mayor a menor).
- Quién entra se elige en la píldora de personas de arriba, que en Comparativas tilda a varias.
- Encabezados cortos con su descripción en una tarjeta al pasar; columnas que se achican y agrandan desde el borde y quedan guardadas; filas que se deslizan al reordenar.

### 08/12/2026 · Comparativas: mover columnas (ADR-W448)
- Los encabezados se arrastran a la izquierda o la derecha para ordenar las columnas como cada uno quiera (también Alt + flechas). Queda guardado.

### 09/12/2026 · Marketing: la página de Work queda igual al artifact
- Pagos trae la tarifa de cada editor en la misma tarjeta, como en el artifact publicado.

### 09/12/2026 · Marketing: sin «No se pudo traer lo de Work» dentro de Work
- El bloque que trae los datos de Work al artifact también corría en la copia de Work, pedía `work_datos.json` y recibía HTML. Ahora el puente marca `window.__LM_EN_WORK` y ese bloque se salta en Work ([puente.js](../../app/marketing_app/puente.js), [pagina.html](../../app/marketing_app/pagina.html)). Publicado también en el artifact.

### 09/12/2026 · Marketing: Chats en el dock
- En Marketing, Chats aparece en la isla izquierda del dock (ícono, nombre y no leídos, como en Closers). Tocarlo abre el chat del equipo; tocarlo de nuevo vuelve a Marketing.
- Chats en Marketing pasa a ser un ícono como los demás de la isla (sin nombre ni separador), con los no leídos en la insignia.

### 09/12/2026 · Chats: no pide iniciar sesión
- Entrar a Chats desde Work ya no termina en el login de la Academia (el guardado de preferencias del chat cerraba la sesión; arreglado en la Academia). Si la sesión del chat vence, Work vuelve a entrar solo.
- Con Chats abierto en Marketing, el dock de Marketing sigue a la vista abajo; tocarlo cierra el chat y vuelve a la página.

### 09/12/2026 · Mockup Marketing unificado con el estilo de Thalamus e Inbox (ADR-W449)
- El mockup ([docs/mockups/marketing-unificado](../mockups/marketing-unificado/index.html)) pasa al lenguaje de las secciones nuevas: Montserrat, cabecera de cristal con humo, seg en píldora, chips de color para fuente, segmento y veredicto, KPIs con humo y tablas sobre fondo hundido como la bandeja de Inbox.
- El dock es el de Thalamus: cuatro secciones numeradas con el indicador que se desliza, y Ajustes como la tecla magenta de configuración. Tiene tema claro y oscuro, y la URL abre un lugar (`?s=rendimiento&f=setting&k=ROADMAP`).
- Las dos calidades de cada keyword pasan de gráfico de burbujas a una matriz 2×2: cada cuadrante es un diagnóstico (escalar, problema de conversación, problema de filtro, público equivocado) con su acción, el gasto que concentra y sus keywords; las de pocos datos van aparte. Reemplaza también el panel «Cómo se lee».
- Tampoco convenció la matriz: sale el panel aparte y las dos calidades quedan en la tabla, como una línea de diagnóstico debajo del veredicto de cada keyword (perfil y conversación bien, revisar el filtro, se pierde en la conversación, público equivocado).

### 09/12/2026 · Thalamus: superposiciones de agendas
- Una Momentum que organiza team@ y cambia de closer ahora invita al nuevo y saca al anterior, sin avisarle al lead. Antes seguía invitado el anterior y el nuevo no la veía en su calendario (Marlon, 24/11: movió otra llamada encima de una Momentum que no tenía) ([evento_sigue.py](../../app/agendas_v2/evento_sigue.py)).
- Si un closer mueve una llamada en su Google encima de otra agenda suya, Work la sigue igual (el lead ya tiene la hora nueva) y le avisa a él y a los admins para que reagenden una: aviso nuevo «Dos agendas a la misma hora» ([reagenda.py](../../app/agendas_v2/reagenda.py)).

### 09/12/2026 · Llamadas de venta organizadas por team@, para grabarlas (ADR-W450)
- Los closers de `LLAMADAS_TEAM_EMAILS` tienen sus llamadas en un calendario de team@ propio («Llamadas · nombre»), que los invita a ellos y al lead, con grabación, transcripción y notas de Gemini. Arranca con Andrés, que entra con un Gmail ([operacion.py](../../app/agendas_v2/operacion.py), [organizador.py](../../app/agendas_v2/organizador.py)).
- Reagendar o pasar al triage borra el evento viejo con la cuenta de quien lo tiene (team@ si lo organiza), y una llamada organizada por team@ bloquea siempre el horario del closer.

### 09/12/2026 · Marketing unificado en Work: 5 secciones y Rendimiento por palabra clave (ADR-W451)
- `/marketing` es la vista unificada con dock propio: Resultados, Rendimiento, Leads, Learnation Marketing y Ajustes, con período, fuente y segmento comunes. Reemplaza a «Marketing (nuevo)»; el dock lo muestra como «Marketing unificado».
- Rendimiento con Setting: tabla por palabra clave con costo por paso, % cualificado, quién descalifica, % A+B, ventas por cohorte o cobradas, veredicto (juzgar automático o por etapa) y diagnóstico; el detalle se abre al tocar la fila. «Todas las columnas» es la tabla de Palabras clave de antes.
- Ajustes: referencias de Rendimiento (promedio de 90 días o valor fijo, mínimos y madurez) en la tabla nueva `marketing_referencias`, la conexión con Meta y el generador de UTMs.
- Otras se separa en `OtrasVista` y archivar/agrupar palabras clave en `useAccionesDeClaves`, para usarlos en la vista nueva.

### 09/12/2026 · Dock 2.0: Herramientas a la izquierda (ADR-W452)
- La isla izquierda del dock abre con Herramientas (y Simulando al lado), seguida de lo fijado; la derecha queda solo para el avatar. En el teléfono, el mismo orden en la barra única. Igual en la Academia y Leadership.

### 09/12/2026 · Marketing unificado en el Portal (ADR-W453)
- La tarjeta Marketing del Portal y la entrada de la dirección de marketing abren `/marketing` en lugar de `/admin/workshops`.
- El operador también tiene el área Marketing en el Portal (antes solo admin y dirección de marketing), y accede a Segmentos (`programas_segmentos`), que la vista usa en Leads y en el filtro de segmento.
- El operador accede a Entrantes (`access_policy`: listado, log, corrección y calificación) y a `/api/public/ads`: Leads › Setting le daba «No se pudieron cargar los entrantes».

### 09/12/2026 · Configuración legible sin tema elegido
- La ventana de Configuración toma el modo de la ventana flotante: en una cuenta sin tema elegido (Andrés) el texto salía oscuro sobre fondo oscuro y no se veían las secciones.

### 09/12/2026 · Marketing unificado por embudo (ADR-W454)
- El dock de `/marketing` pasa a Resumen, Setting, Workshop, Otras, Learnation Marketing y Ajustes; dentro de cada embudo, un selector Resultados / Rendimiento / Leads. La URL usa `s` y `v`; los links de antes se traducen.

### 09/12/2026 · Marketing: Resultados dentro de Rendimiento (ADR-W455)
- En Setting, Workshop y Otras quedan Rendimiento y Leads; las tarjetas de la fuente van arriba de Rendimiento. Resultados queda solo en el Resumen.

### 09/12/2026 · El avatar son las iniciales (ADR-W453)
- Se retiran los personajes del avatar: el dock, la tarjeta de sesión, Configuración y Simular muestran las iniciales de la cuenta. Sale el selector de personaje de Tu cuenta.

### 09/12/2026 · Marketing: un solo Filtro en la cabecera (ADR-W456)
- La cabecera de `/marketing` queda con la vista, un Filtro como el de Inbox (período, contar por, segmento y, en Rendimiento de Setting, los controles de la tabla) y Recargar; Exportar y Pantalla completa como iconos.
- Se quita la tabla por veredicto de Rendimiento de Setting y las referencias de Ajustes (el backend queda sin pantalla).

### 09/12/2026 · Rendimiento: la tabla se despliega como un árbol (ADR-W458)
- Tocar una campaña abre sus conjuntos y tocar un conjunto sus palabras clave, en la tabla y en las tarjetas; abrir o cerrar todo desde el encabezado.
- El casillero de una campaña o conjunto elige sus palabras clave para el gráfico; el pie suma lo elegido arriba del total.
- Mover de conjunto y Archivar van al menú «⋯» de cada fila; la tabla se maneja con el teclado.
- En el Filtro, «Nivel» pasa a «Agrupar» (Por campaña o Sin agrupar).

### 09/12/2026 · Guías narradas en lugar del Playbook (ADR-W459)
- Herramientas › Guías reemplaza al Playbook: cada guía se reproduce sobre la pantalla real, resalta el botón de cada paso y la voz del navegador lo lee; se pausa, se cambia la velocidad, se lee sin voz o se salta a una sección.
- Primeras guías: «Tu espacio de closer en Work» (Andrés) y «Seguimientos: usarlos y ajustarlos» (setters).
- La dirección comercial, admin y operador las editan desde la biblioteca. Se van el editor de curso, la pestaña Soporte › Playbook y «Guardar como skill».

### 09/12/2026 · Segmento C directo a Andrés (configuración)
- El grupo «Segmento C» de Agendas 2.0 pasa de Dari a Andrés: los C agendan la Sesión de Aceleración con él. Dari queda con los D; sus agendas C ya tomadas no se mueven.

### 09/12/2026 · Guías por enlace
- Cada guía tiene «Copiar enlace» en la biblioteca: el enlace abre Work en la pantalla del primer paso y arranca la guía (`?guia=slug`). Para mandarle a alguien su guía por chat o WhatsApp.
- Una guía se ve igual para cualquier rol: cualquiera puede abrir cualquier guía, y mientras corre se abren las pantallas de sus pasos aunque no sean de su rol.

### 09/12/2026 · Workshop de Dari (ADR-W460)
- Herramientas › **Workshop** (Dari, admin, operador y dirección de marketing), con cuatro pestañas ([workshopDari/](../../frontend/src/ventanas/herramientas/workshopDari/WorkshopVentana.jsx), [workshop_dari.py](../../app/api/workshop_dari.py)):
  - **Taller:** fecha y hora (con la de cada país), Meet y los dos grupos de WhatsApp, nuevos y antiguos; adónde mandan hoy las landings (avisa si el taller no tiene grupo nuevo y siguen mandando al anterior) y las agendas en tiempo real. El taller de la semana siguiente se crea solo al abrirla.
  - **En vivo:** en el grupo, show up, inicio y fin del pitch, cada uno con su hora; los leads de Meta llegan solos.
  - **Mensajes:** día por día, los mensajes para pegar en el grupo (copiar, abrir el grupo, marcar enviado; editables y con estándar) y los pasos del broadcast que salen ese día, con el tope de hoy.
  - **Analizar:** costo por lead real (gasto ÷ grupo nuevo) contra el de Meta, costo por agenda y por venta, ROAS New Cash y total, y el embudo con los conteos del vivo.
- El link `{grupo}` del broadcast es el grupo de antiguos cuando el taller lo tiene. Migración `e2c6a9f4b1d8`.

### 09/12/2026 · Seguimientos: el botón «Sumarme» lleva al grupo del próximo taller (ADR-W461)
- El link del botón apuntaba a institute.thelearnation.com, que da 403: ningún lead podía sumarse. Ahora `{workshop_link}` y `{workshop_fecha}` salen solos del próximo taller de Workshop (su grupo de WhatsApp y «sábado 12/12») ([cadencias.py](../../app/automatizaciones/cadencias.py), [workshop_agenda_service.py](../../app/services/workshop_agenda_service.py)).
- A un lead sin nombre ya no le llega «, no estoy…»: el texto se acomoda cuando una variable queda vacía.
- Ajustes del embudo explica que esas dos variables son automáticas.

### 09/12/2026 · Herramientas por sección: Ajustes de Marketing pasa a Herramientas (ADR-W462)
- Herramientas pone primero las herramientas de la sección en la que estás («De Marketing»); las de otras secciones se encuentran con el buscador, que dice de cuál son.
- Marketing ya no tiene la sección Ajustes en el dock: ahora son tres herramientas en ventana, **Conexión con Meta**, **Etiquetar anuncios** y **Generar UTMs** ([marketing/](../../frontend/src/ventanas/herramientas/marketing/)).
- Se abren también desde la tabla de Rendimiento: el estado de Meta abre Conexión, «Etiquetarlos» abre los anuncios con gasto y sin palabra clave, y el «⋯» de una palabra clave suma «Ver sus anuncios en Meta».

### 09/12/2026 · Guía del chat para ventas (contenido)
- Nueva guía «El chat del equipo, para ventas» (setter, closer, triage y dirección comercial): Chats en Work, Para vos, los canales de Ventas y qué avisos llegan a cada uno, etiquetar con intención, tareas y qué suena. El chat es un iframe de la Academia: los pasos resaltan el chat entero, no sus partes.

### 09/12/2026 · Operaciones › Integraciones pasa a Herramientas (ADR-W463)
- Integraciones (los Drives de las notas de Meet y sus categorías) ya no es una sección del dock de Operaciones: está en Herramientas › «De Operaciones». El link viejo la abre.
- La herramienta por sección de Marketing quedó como ADR-W462 (la W461 la tomó otro cambio el mismo día).

### 09/12/2026 · «Sumarme» vuelve a la landing (ADR-W462)
- El botón de los seguimientos lleva a `institute.thelearnation.com/clase-hero/` con UTM (antes, la portada de institute, que da 403). La landing manda al grupo del taller. El grupo queda como `{workshop_grupo}`; la fecha sigue saliendo sola.

### 09/12/2026 · Cualificación de Setting: Marketing y el reporte del setter cuadran (ADR-W464)
- Las historias con palabra clave (campañas orgánicas del Inbox, p. ej. «Historia GANAS») ya no cuentan como leads de Setting en Marketing ni en Entrantes, y en el reporte del setter van a Inbound, no a Anuncios. El 08/12 habían sumado 76 entrantes sin gasto y bajado la cualificación al 29%.
- Lo que el setter marca «No lead» en el Inbox descalifica en Marketing (motivo «setter»).
- El día de las entradas de Setting es el de Argentina, como el reporte del setter (antes, UTC).

### 09/12/2026 · El reporte del setter cuenta los cualificados como Marketing (ADR-W465)
- Cualificado, en el reporte del setter, es ahora lo que el flujo calificó (y no bajaron después el closer, el formulario o el «No lead»), igual que en Marketing. Antes era cualquiera que respondiera. Lo que todavía no tiene calificación figura como «Sin calificar» en el dashboard de setters.
- Se recalcularon los reportes del 01 al 08/12, con las correcciones a mano de cada setter. Discord no se reenvía.

### 09/12/2026 · El mensaje del closer va en Notas de confirmación (ADR-W466)
- Ficha › Confirmación: el mensaje que el closer deja al agendar la 2ª llamada sale como una nota del hilo «Notas de confirmación» (con su contador) y ya no como aviso azul aparte ni en «Notas para la llamada». Vale también para los mensajes ya guardados.

### 09/12/2026 · Reporte de venta: precios y plan de cuotas más claros (ADR-W467)
- Los montos de la ficha son un campo de plata: «$» adelante, miles al salir, se pisa tipeando ([CampoMonto.jsx](../../frontend/src/components/ficha/acciones/CampoMonto.jsx)). Lo usan el reporte de venta, el Plan de cuotas, Pagos y Total a pagar.
- «¿Cuánto vale y cuánto cobraste hoy?»: los dos montos grandes, lado a lado, y una barra Hoy / Queda que se mueve mientras se tipea ([RepartoVenta.jsx](../../frontend/src/components/ficha/acciones/RepartoVenta.jsx)).
- El plan de cuotas va en dos pantallas: primero cuántas cuotas (con el valor de cada una), después cuándo paga: «Mismo día cada mes» o «Personalizado», con el calendario de la app y el cronograma al lado ([PasoPlan.jsx](../../frontend/src/components/ficha/tabs/PasoPlan.jsx), [CronogramaCuotas.jsx](../../frontend/src/components/ficha/acciones/CronogramaCuotas.jsx)).

### 09/12/2026 · Dashboard: botón para tapar los datos (ADR-W468)
- En la barra de Analizar (Dashboard, Comparativas, Variabilidad) hay un ojo que desenfoca todas las cifras para mostrar la pantalla sin mostrar los números; queda encendido y se recuerda por persona ([DashboardComercial.jsx](../../frontend/src/pages/comercial/DashboardComercial.jsx), [taparDatos.js](../../frontend/src/pages/comercial/components/taparDatos.js)).

### 09/12/2026 · Comparativas: el pie suma y promedia lo que se ve (ADR-W469)
- La fila «Equipo» suma el cash, las agendas y los cierres de las personas a la vista (incluido quien mira) y promedia el ticket y las tasas pesando por volumen; cada columna dice «total» o «promedio» ([TablaComparativa.jsx](../../frontend/src/pages/comercial/components/comparativas/TablaComparativa.jsx), [comercial_analitica.py](../../app/services/comercial_analitica.py)).

### 09/12/2026 · Analizar: un filtro, «Mis datos / Todo el equipo» y la dirección con el tablero del closer (ADR-W470)
- El closer que también dirige elige en su Dashboard entre sus datos, todo el equipo o un compañero ([comercial.py](../../app/api/comercial.py), [DashboardComercial.jsx](../../frontend/src/pages/comercial/DashboardComercial.jsx)).
- Segmento y país pasan a la píldora «Filtros» de la barra, con el resto de las condiciones del Filtro completo ([PildoraFiltro.jsx](../../frontend/src/pages/comercial/components/filtroAnalizar/PildoraFiltro.jsx), [FiltroAnalizar.jsx](../../frontend/src/pages/comercial/components/filtroAnalizar/FiltroAnalizar.jsx)).
- Analizar de la dirección usa el mismo tablero del closer; sale la pestaña «Programas y segmentos» (sigue en Marketing › Todos).

### 09/12/2026 · Marketing › Workshop: vista «New Workshop» (ADR-W471)
- Workshop suma la vista «New Workshop»: crear el taller (día, hora, Meet y grupo) viendo la hora de cada país, y debajo los próximos talleres con editar, eliminar, Programar semanas, Broadcast y Grupos ([NuevoWorkshop.jsx](../../frontend/src/pages/admin/workshop/nuevo/NuevoWorkshop.jsx), [secciones.js](../../frontend/src/pages/admin/marketing/unificado/secciones.js), [MarketingPage.jsx](../../frontend/src/pages/admin/marketing/unificado/MarketingPage.jsx)).

### 09/12/2026 · «New Workshop» para triage (Dari) en la herramienta Workshop (ADR-W472)
- La herramienta Workshop suma la pestaña «New Workshop» ([WorkshopVentana.jsx](../../frontend/src/ventanas/herramientas/workshopDari/WorkshopVentana.jsx)).
- Triage puede crear, programar, editar (día, hora y links) y borrar talleres que no empezaron ([workshop.py](../../app/api/workshop.py), [workshop_grupos.py](../../app/api/workshop_grupos.py)).

### 09/12/2026 · Rol «Workshop» (solo New Workshop) y rediseño de New Workshop (ADR-W473, ADR-W474)
- Rol nuevo `workshop`: entra a `/marketing` y ve solo Workshop › New Workshop; en el servidor, talleres, grupos y broadcast del taller con los límites de triage ([user.py](../../app/models/user.py), [decorators.py](../../app/decorators.py), [workshop.py](../../app/api/workshop.py), [secciones.js](../../frontend/src/pages/admin/marketing/unificado/secciones.js), [MarketingPage.jsx](../../frontend/src/pages/admin/marketing/unificado/MarketingPage.jsx)).
- New Workshop en dos columnas (formulario + próximos), para que el dock no tape la lista ([NuevoWorkshop.jsx](../../frontend/src/pages/admin/workshop/nuevo/NuevoWorkshop.jsx), [nuevo.css](../../frontend/src/pages/admin/workshop/nuevo/nuevo.css)).
- Día y hora con el calendario y el reloj propios, y links con botón «Pegar» ([CamposTaller.jsx](../../frontend/src/pages/admin/workshop/nuevo/CamposTaller.jsx), [CampoLink.jsx](../../frontend/src/pages/admin/workshop/nuevo/CampoLink.jsx)).
- La hora por país es un riel de husos con banderas ([HorasPorPais.jsx](../../frontend/src/pages/admin/workshop/nuevo/HorasPorPais.jsx)).
- Modales de Planificar con el pie siempre a la vista; «Editar workshop» y «Programar talleres» más anchos ([ModalPlan.jsx](../../frontend/src/pages/admin/workshop/planificar/ModalPlan.jsx), [planificar.css](../../frontend/src/pages/admin/workshop/planificar/planificar.css)).
- Acciones de cada taller como botones de ícono ([WorkshopProximosView.jsx](../../frontend/src/pages/admin/workshop/components/WorkshopProximosView.jsx)).

### 09/12/2026 · Broadcast del taller paso a paso (ADR-W475)
- La herramienta es un asistente a pantalla completa: nombre de la audiencia, a quién sumar, a quién dejar afuera y el flujo ([Asistente.jsx](../../frontend/src/ventanas/herramientas/broadcastTaller/Asistente.jsx), [Ventana.jsx](../../frontend/src/ventanas/Ventana.jsx)).
- «Agendaron y no cerraron» y «Otras etiquetas» con desplegable de varias ([PasoSumar.jsx](../../frontend/src/ventanas/herramientas/broadcastTaller/PasoSumar.jsx), [Controls.jsx](../../frontend/src/components/standard/Controls.jsx), [api_taller.py](../../app/whatsapp/api_taller.py), [audiencia.py](../../app/whatsapp/audiencia.py)).
- Plantillas con etiquetas (Workshop sale sola) y hoja para cambiar o crear la del paso ([ElegirPlantilla.jsx](../../frontend/src/ventanas/herramientas/broadcastTaller/ElegirPlantilla.jsx), [etiquetas_plantillas.py](../../app/whatsapp/etiquetas_plantillas.py)).
- Salen las pestañas Plantillas e Historial.

### 09/12/2026 · Landings: «no hay entrenamientos» con un taller programado (institute-site)
- Si una consulta a la API fallaba, `crear-evento` y las landings de clase volvían al CSV viejo y mostraban el vacío. Ahora reintentan, conservan el último taller válido y guardan la última respuesta; el CSV de respaldo suma los talleres de diciembre (institute-site e4bf346, subido por FTP).

### 09/12/2026 · Dari: rol Workshop en vez de Dirección de marketing (datos)
- En producción, la cuenta de Dari González cambia el rol adicional `director_marketing` por `workshop` (ADR-W473): en Marketing ve solo Workshop › New Workshop. Sus otros roles (triage, fulfillment, hiring_closers) quedan igual.

### 10/12/2026 · El acceso a la Academia con «4 meses» ya no se rechaza al registrar la venta
- Si el closer elegía acceso hasta dentro de 4 meses de calendario (p. ej. 09/12 → 09/04, 121 días), Work lo rechazaba porque el tope era 120 días: la venta se guardaba sin acceso y había que darlo a mano. Pasó con una venta del 09/12. Ahora el tope es el mayor entre 120 días y 4 meses de calendario.

### 10/12/2026 · Dari da accesos a la Academia desde la ficha (ADR-W476)
- Triage ve Fulfillment y puede corregir el mail, dar prórroga y reenviar la suscripción a la Academia; quitar el acceso sigue siendo de quien cobra ([ficha_lead_service.py](../../app/services/ficha_lead_service.py), [escritura.py](../../app/api/ficha/escritura.py), [AccesoAcademia.jsx](../../frontend/src/components/ficha/tabs/AccesoAcademia.jsx)).

### 10/12/2026 · Portal al lado de Herramientas y fotos en los avatares (ADR-W477)
- El Portal vuelve: botón fijo al lado de Herramientas en todos los docks. Herramientas vuelve a mostrar Portal, Cerrar sesión, avisos y reportes (se escondían hasta buscar desde W462) ([catalogoHerramientas.js](../../frontend/src/ventanas/catalogoHerramientas.js), [DockSecciones.jsx](../../frontend/src/pages/comercial/components/DockSecciones.jsx)).
- El avatar (dock, tarjeta de sesión, Configuración, Simular) muestra la foto que cada uno cargó; sin foto, las iniciales ([AvatarIniciales.jsx](../../frontend/src/sesion/AvatarIniciales.jsx), [fotos.js](../../frontend/src/sesion/fotos.js), `GET /auth/fotos`).

### 10/12/2026 · Closing y triage graban por team@, y la transcripción literal llega a la ficha (ADR-W478)
- Las llamadas nuevas de cualquier closer o triage las organiza team@: salen con grabación, transcripción y notas de Gemini en el Drive que Work lee ([organizador.py](../../app/agendas_v2/organizador.py)).
- La nota de Meet guarda la transcripción literal y la ficha la muestra en Reuniones › Transcripción ([parseo.py](../../app/services/notas_meet/parseo.py), [TabReuniones.jsx](../../frontend/src/components/ficha/tabs/TabReuniones.jsx); migración `f4b8d2a6c1e3`).

### 10/12/2026 · El /free que pasa un setter queda a su nombre (ADR-W481)
- Cada setter tiene su link del diagnóstico `/free?s=<código>` en Links y en el menú rayo; lo que se agenda desde ahí sigue como «Diagnóstico /free» y queda con su setter ([servicio.py](../../app/agendas_v2/servicio.py), [operacion.py](../../app/agendas_v2/operacion.py), [MisLinks.jsx](../../frontend/src/pages/setter/MisLinks.jsx), [MenuRayo.jsx](../../frontend/src/pages/inbox/conversaciones/MenuRayo.jsx), [SetterEspacioPage.jsx](../../frontend/src/pages/setter/SetterEspacioPage.jsx)). La Academia pasa el código a la agenda (`free.blade.php`).

### 10/12/2026 · Sin seguimiento automático que invita al workshop (datos, ADR-W481)
- Guía de Conversión versión 3: salen los pasos automáticos de invitación a la clase en todas las etapas. Cortaban la conversación del setter.

### 10/12/2026 · Cuotas de dos alumnas asignadas al cobrador (datos)
- Cinco pagos de cuotas que no tenían cobrador asignado pasan al cobrador de entonces; la venta conserva su closer. Los dos del 05/12 quedan a confirmar con Marlon.

### 10/12/2026 · Cobra Marlon; Andrés cobra lo suyo (ADR-W482)
- La deuda en cuotas, también la que era de Jean Carlo, pasa a Marlon: dashboard, cola de cobro y closer de los deudores en la Academia. Andrés cobra la de sus agendas ([cobrador.py](../../app/services/cobrador.py), [closer_dashboard_service.py](../../app/services/closer_dashboard_service.py), [closer_followup_service.py](../../app/services/closer_followup_service.py), [academy_payment_status.py](../../app/services/academy_payment_status.py)).

### 10/12/2026 · Bajas de Facundo y Jean Carlo como closers (datos)
- En producción, Facundo y Jean Carlo quedan desactivados en Work. Sus alumnos activos de la Academia pasan a Marlon «por ahora» (6 de Facundo y 61 de Jean Carlo), con el aviso de baja apuntado solo a él: el reparto automático los habría mandado a Andrés, el único con rol closer que seguía activo, o a Jean Carlo.

### 10/12/2026 · Ventas sale de Discord y el chat avisa en el título de la pestaña (ADR-W484)
- Lo de #sales, #new-call, #wins y #reportes desde el 04/12 pasó al chat (120 mensajes); la categoría de Discord quedó como «📦 ARCHIVO · VENTAS», de solo lectura. Work tiene `DISCORD_APAGADO=1` y el webhook de agendas tampoco publica en Discord ([booking_avisos.py](../../app/services/booking_avisos.py)).
- El título de la pestaña muestra «(N)» con lo no leído del chat y del Inbox, también con Work en segundo plano ([tituloPestana.js](../../frontend/src/utils/tituloPestana.js), [usePresencia.js](../../frontend/src/ventanas/chats/usePresencia.js)).

### 10/12/2026 · Marketing › Setting › Analizar: cada cifra contra Meta y los setters (ADR-W485, W486)
- Vista nueva «Analizar» en Setting con el diseño del tablero de Closing: tiles con sello (coincide, revisar, no coincide), embudo, «¿Coincide con Meta?», palabras clave con % y costo por cualificado, agenda y venta, por qué no califican, por país y segmentos. Cada cifra abre su lista; cada sello, el cuadre renglón por renglón ([setting_analizar_service.py](../../app/services/setting_analizar_service.py), [setting-analizar/](../../frontend/src/pages/admin/marketing/setting-analizar/)).
- La sincronización de Meta guarda las conversaciones por clic y por vista (migración `a7c3e9d2f1b4`); el total no cambia. Hay que volver a sincronizar un período para tener ese reparto ([meta_ads_service.py](../../app/services/meta_ads_service.py)).

### 10/12/2026 · Los setters, para @Setter en el chat (ADR-W485)
- Work le pasa a la Academia los correos de los setters activos ([academy_chat.py](../../app/api/external/academy_chat.py)): el chat suma @Setter, encuestas y links clicables (Academia ADR-312).

### 10/12/2026 · Chats al lado del avatar y Configuración de vidrio (ADR-W488)
- Dock: Chats pasa a ser un ícono al lado del avatar en todas las pantallas; la tarjeta del avatar se cierra al tocar; Configuración se abre grande, de vidrio y con el fondo desenfocado (ADR-W488).


### 10/12/2026 · Las cifras de Marketing avisan cuando no cuadran con Meta (ADR-W487, W489)
- Setting › Analizar verifica en cuatro niveles: robusto (igual a Meta), validado (menos de 5%), revisar (hasta 15%) y no coincide; «Mensajes entrantes» encabeza «¿Coincide con Meta?» y el gasto por palabra se compara con el de Meta.
- La misma regla pasa al backend ([verificacion_meta.py](../../app/services/verificacion_meta.py)): Rendimiento marca cada palabra que no cuadra («Revisar con Meta», «No coincide con Meta»), Dirección › Marketing también, y Learnito lo dice al lado de la cifra y al cierre de la respuesta.

### 10/12/2026 · Palabras clave: resultados de Meta contra Work, costo por resultado y campaña
- «¿Coincide con Meta? › Por palabra clave» compara los resultados de Meta (clic + vista) con los que escribieron la palabra en Work, y muestra el costo por resultado de cada lado con su diferencia. Sin párrafo ni columna «Por qué».
- La verificación por palabra (Analizar, Rendimiento, Learnito) usa los mismos resultados en vez de solo los clics ([verificacion_meta.py](../../app/services/verificacion_meta.py), `cuentas.js`).
- Cada palabra muestra en qué campaña corre, en la tabla de Palabras clave y en el cuadre.
- «Por qué no califican»: las barras se llevan el ancho del panel (no se cortan los nombres ni el % se mete en «Quién descalificó»), que queda en una columna angosta al lado. La columna del % de las barras se ensancha en todos los tableros.

### 10/12/2026 · Chats y el dock en el teléfono (ADR-W490)
- Chats en el teléfono: el chat termina arriba del dock (antes el dock le tapaba la caja de escribir); con el teclado abierto ocupa lo visible y el dock se esconde ([useTecladoMovil.js](../../frontend/src/ventanas/chats/useTecladoMovil.js)); sin «Volver a entrar», que caía sobre el botón de enviar.
- El dock del teléfono lleva solo íconos, en todos los espacios. El del setter deja en la PC Embudos, Dashboard, Revisar y Compartidos: en el teléfono quedan Mis agendas, Conversaciones, Reporte y Chats (ADR-W490, mockup en `docs/mockups/setter-telefono/`).

### 10/12/2026 · El chat suena con la pantalla abierta (ADR-W491)
- Work toca un tono corto cuando llega al chat algo que le suena a la persona (`suena` de la bandeja de la Academia, ADR-325), con las reglas de Qué suena; ahí mismo se silencia. Además, en la Academia: «@Nombre» escrito a mano etiqueta y deja el Pedido.
### 10/12/2026 · Palabras clave con $ / lead, cash collected, ROAS y países (ADR-W492)
- Columnas nuevas: $ / lead, Cash collected y ROAS. Las columnas se mueven y se achican; el botón de la flecha circular vuelve al original.
- La flecha de cada palabra abre de qué países vienen sus agendas y sus ventas (con el cash).
- Debajo del nombre: campañas, conjuntos y anuncios activos con íconos; el detalle al pasar el mouse.
- «Activas» ya no muestra palabras pausadas (BOTELLA aparecía por tener más de 10 entrantes). La pestaña dice «Todas».
- La ficha se parte en Info (copy sin repetir y armado en Meta) y Rendimiento (cifras por campaña y conjunto).

### 10/12/2026 · Público de Meta por edad y país en Analizar (ADR-W494)
- Setting › Analizar suma «Público de Meta»: gasto, resultados y $ / resultado por edad o por país, de todas las palabras o de las cuatro con más gasto. Por país, además, agendas y $ / agenda. Del 02 al 08/12: de 25 a 34 años, $0,92 por resultado, y de 35 a 44, $1,81; Perú $0,76, México $0,81 y Estados Unidos $2,28.

### 10/12/2026 · Work se instala en el teléfono (ADR-W493)
- Manifiesto e íconos de app: Work se instala y abre a pantalla completa, con la «L» rosa.
- Link para el equipo: `/instalar` ([InstalarPage.jsx](../../frontend/src/pages/instalar/InstalarPage.jsx)), con el botón Instalar en Android, los pasos de Safari en iPhone y el link para copiar desde la PC.

### 10/12/2026 · El chat dentro de Work se ve como Work (ADR-W495)
- El chat de la Academia toma el tema y el modo de Work (claro u oscuro); el fondo del panel sigue al tema y, sin tema, queda oscuro como el chat (antes, un chat oscuro en un marco celeste claro).

### 10/12/2026 · Qué cifra manda cuando no cuadra con Meta (ADR-W496)
- El gasto lo dice Meta, las conversaciones las cuenta Work y las palabras se deciden por agendas, ventas y ROAS. Learnito, el sello de Rendimiento y los reportes ahora dicen eso en vez de «se lee con cuidado».

### 10/12/2026 · La agenda en el chat se ve como la tarjeta de Discord (ADR-W497)
- Cada aviso de agenda (nueva, reagendada, 2ª llamada, de Triage a Closing, no calificó, no terminó) manda al chat de la Academia todos sus datos ordenados (`avisos_discord.para_academia`): el tipo arriba, el lead, día y hora con su país, closer y origen, el segmento con su color y su anillo, todas las respuestas del formulario y las notas enteras, partidas en líneas. Antes el chat armaba la tarjeta desde el embed de texto y la recortaba.
### 10/12/2026 · Setting: Dashboard · Analysis · Leads, funnel por palabra y período de N días (ADR-W498)
- Las vistas se llaman Dashboard, Analysis y Leads. En Setting, Analysis es solo la tabla de palabras clave; lo demás de Analizar pasó a Dashboard.
- Cada palabra muestra si es Lead magnet o Direct sale (del nombre de la campaña).
- «Otras, sin gasto» se abre y muestra cada palabra con sus ventas, agendas y cash.
- Columnas: se arrastran en vivo, se ocultan con el botón de columnas, la Palabra queda fija y se achica; letra más grande e íconos.
- Filtro de período: últimos 3, 7, 14, 30 o 90 días, o cualquier número con el contador.

### 10/12/2026 · Setting › Dashboard sin lo de antes (ADR-W499)
- Se fueron las tarjetas viejas (Show up, New cash, Cash total, ROAS…) y la tabla de Campañas, conjuntos y anuncios. Queda solo lo que era Analizar.
### 10/12/2026 · Ágora y Thalamus con sus isotipos (ADR-W500)
- El chat del equipo pasa a llamarse Ágora: el ícono al lado del avatar es su isotipo. En el Portal, «Agendamiento» pasa a ser Thalamus, con su logo.

### 10/12/2026 · El funnel de cada palabra, con Gral o US (ADR-W501)
- CEREBRO salía sin funnel porque hoy corre solo en WINNERS. Ahora el funnel se toma de las campañas con funnel en el nombre donde corrió la palabra (aunque estén pausadas) y va al lado del nombre: «Lead magnet · Gral», «Lead magnet · US», «Direct sale».

### 10/12/2026 · Setting › Change y Analysis a todo el ancho (ADR-W502)
- Nueva vista Change: cada cifra de Setting día por día (gasto, resultados de Meta, entrantes, cualificados, % cualificación, costos, agendas, ventas, cash y ROAS) en barras, curva o mapa, con comparar, picos y caídas, tendencia y palabras. Se abre por funnel y sigue al Filtro.
- Analysis: la tabla sin recuadro, a todo el ancho, termina antes del dock y scrollea adentro con el encabezado fijo.
- El botón de columnas también las ordena: se arrastran por el agarre.

### 10/12/2026 · Analysis de borde a borde, con íconos (ADR-W503)
- La tabla de palabras ocupa todo el ancho; sin el título ni la pregunta de la vista.
- Columnas, Activas y Todas pasaron a la cabecera, al lado de Dashboard · Analysis · Change · Leads.
- Los encabezados son íconos de color (bandeja, persona con corona, calendario, bolsa, billetera, cohete…); los costos, en ámbar con un $. Al pasar o tocar, dicen su nombre.
- El agarre para mover columnas es una pastilla nueva arriba del ícono.

### 10/12/2026 · El anuncio de Ágora, para todo el equipo (ADR-W504)
- Al entrar a Work, cada persona (ventas, setters, triage) ve una vez «El chat ahora se llama Ágora», con el logo animado.
- Explica el nombre: en la antigua Grecia, el ágora era la plaza donde la ciudad se juntaba a conversar, decidir y hacer negocios.
- «Abrir Ágora» lo abre; quien ya lo vio en la Academia no lo ve de nuevo.

### 10/12/2026 · Las ventas llegan a Ágora en festejo (ADR-W505)
- Cada venta o cobro llega a Ágora con su color y forma según el tipo: pago completo, primer pago, seña o cuota.
- Se ven el monto (que cuenta), cuánto lleva pagado del total, las cuotas que vienen y closer, setter, triage y fuente.
- La que acaba de entrar tira papelitos.

### 10/12/2026 · Herramientas ahora es Toolbox, con su logo (ADR-W506)
- El botón del dock, la tarjeta de sesión y la ventana muestran la caja magenta del kit de logos; al abrir la ventana, la tapa sube y salen tres herramientas.
- Los textos que decían «Herramientas › …» (Guías, Conexión con Meta, Etiquetar anuncios, Editar navegación, el tour de Triage) dicen «Toolbox › …».
### 10/12/2026 · Setting › Dashboard con aura, ROAS, ROI y ticket; dock que se esconde (ADR-W507)
- Tres tiles con aura de color: Conversaciones (con cualificados y setters adentro), Costo por cualificado (por agenda y por venta) y Cash collected, más ancho, con ROAS, ROI (descontando 10% closing y 8% setting) y ticket promedio.
- El dock tiene un botón a la derecha para esconderlo y otro abajo a la derecha para traerlo; lo que scrollea se desvanece antes de llegar al dock.

### 10/12/2026 · Tiles de Setting más limpios (ADR-W508)
- Conversaciones: cualificados y % cualificados. Costo por cualificado: por agenda y por venta. Cash collected: ROAS, ROI (en veces) y Ticket. Una fila cada uno y sin «Validado».

### 10/12/2026 · Las ventas etiquetan a quien la hizo y a la dirección comercial (ADR-W509)
- Cada venta en Ágora le llega como notificación al closer, al setter y al triage, tengan o no Discord.
- También a la dirección comercial (Mario, Marlon, Santiago y Kerwin).

### 10/12/2026 · El anuncio de Ágora, rediseñado (ADR-W504)
- «Ágora» en Montserrat Black y rosa sólido; antes salía en Inter fina porque el estilo general de Work la pisaba.
- Una sola línea de porqué: «Por la plaza griega donde todos se juntaban a conversar.»
- El humo de marca adentro de la tarjeta, sin anillo azul al abrir. Lo ven todos una vez más.
### 10/12/2026 · El ojo arriba a la derecha y la inversión en Cash collected (ADR-W510)
- En todos los tiles, el ojo que abre los registros pasó arriba a la derecha: parpadea y se pinta al pasar el mouse.
- Setting › Cash collected muestra también la inversión, al lado de ROAS, ROI y Ticket.

### 10/12/2026 · Dock oculto a pantalla completa (ADR-W512)
- Al ocultar el dock, Ágora y las pantallas usan todo el alto.
- Para traerlo, un asa de colores centrada abajo que se abre en «Dock» al acercarse.
- El botón de ocultar son dos flechas que bajan; la foto del avatar va en cuadrado redondeado.

### 10/12/2026 · Los reportes de llamada, en Ágora como las ventas (ADR-W513)
- Cada reporte llega con el color de su resultado, la puntualidad, el próximo seguimiento y los datos del lead.
- Etiqueta al closer y al setter, tengan o no Discord.

### 10/12/2026 · Los reportes de llamada etiquetan sólo a quien reporta (ADR-W514)
- Ni el closer, ni el setter, ni la dirección: le llega sólo a quien lo hizo.
### 10/12/2026 · Las reuniones de Leadership ocupan la agenda de todos (ADR-W511; Leadership ADR-051)
- A Dari se le agendaban diagnósticas encima de las reuniones (Contactos, 10/12 17:30): sus rituals de Leadership no contaban porque no tenía cargado su horario allá.
- Ahora cuentan siempre, para las diagnósticas y para las sesiones de la Academia. Leadership reenvía la disponibilidad cada noche cuando cambian las fechas o se suma una reunión.

### 10/12/2026 · El reporte del día, en Ágora con sus números (ADR-W515)
- Closer: cash, anillos de show up, oferta y close rate, embudo del día con lo que se cayó, slots y seguimientos.
- Setter: números del día, un embudo por canal, el de los dos canales y los follow-ups.

### 11/12/2026 · Analizar con la ventana de Filtros de Mi cartera (ADR-W516)
- Un solo botón «Filtros» con todo adentro: condiciones agrupadas, cumple / no cumple y los guardados.
- Sin la segunda fila (guardados, «54 de 54 agendas», «Ver en Revisar»). Copiar motivos para IA queda en el pie.
- En celular la ventana ya no se desborda ni se encima.


### 11/12/2026 · Puente con Academy (ADR-W517)
- Tarjeta Academy en el Portal: entra a Academy con la misma persona; simulando a alguien, entra simulándolo allá también.
- Desde el Portal de Academy, la tarjeta Work vuelve a Work (simulando, también).
- Portal simulando: «Buenos días» chico y el nombre completo grande; la máscara de simulación abajo a la izquierda.

### 11/12/2026 · Reuniones con Learnito (ADR-W518, ADR-W519; Academia ADR-366; Leadership ADR-053 y ADR-054)
- Learnito lee cada reunión del equipo (notas de Gemini) y cada Loom que se pega en el chat; crea las tareas en Leadership con la reunión de origen y la cita.
- Si es grupal, manda al chat una tarjeta de sistema con un bloque por persona: tareas, preguntas (de quién es, qué se quiso decir, qué quedó colgado) y avisos. Desde ahí se acepta, se da por hecha, se dice «No es mía» o se responde.
- Nueva herramienta «Reuniones» para auditar lo que salió de cada una, los pendientes por persona y el canal de cada serie. Las 1:1 quedan como propuestas para revisar ahí.
- Recordatorios diarios de tareas vencidas y preguntas abiertas. Solo se leen las reuniones desde el deploy (las viejas no).
- Migración `b5d1e7a3c9f2` (dos columnas en `meeting_notes`).

### 11/12/2026 · Setting › Change: una cifra por vez, con filtros (ADR-W520)
- Se elige la cifra en un desplegable y se ve en grande; Vista y Capas también pasan a desplegables.
- Filtros por funnel, campaña, conjunto, creativo y palabra clave, con la cifra de cada opción al lado.
- Nueva tarjeta «Aporte al cambio»: qué grupo subió o bajó la cifra contra el período anterior; tocarlo lo filtra.
- Arreglo: la barra de Cifra, Vista y Capas quedaba flotando encima de los filtros y no dejaba tocarlos (compartía clase con las barritas del aporte).

### 11/12/2026 · Learnito lee las reuniones (ADR-W521)
- Arreglo: Learnito no leía ninguna reunión y el lector de comprobantes no leía ninguno: Sonnet 5.5 no acepta forzar la herramienta.
- Arreglo: las reuniones largas se cortaban y salían sin tareas (tope de salida 6000 → 16000).
- Las reuniones de a dos del equipo también mandan sus tareas a Leadership y al chat.
- Mario cuenta como presente con cualquiera de sus dos correos.
- Quien está en Work y todavía no entró a Leadership recibe su cuenta cuando Learnito le asigna algo (Leadership ADR-055).

### 11/12/2026 · Por qué no califican: MEMORY y todas las palabras
- La pestaña de Estados Unidos (MEMORY, campaña «… | US») aparece siempre, con bandera.
- Desplegable «Otra palabra» con todas las palabras que tuvieron descalificados, y su cantidad al lado.

### 11/12/2026 · Broadcast de WhatsApp sobre cualquier cosa, para Dari (ADR-W522)
- «Broadcast de WhatsApp» pasa a pantalla completa con un asistente de seis pasos, y lo pueden usar los mismos que el del taller (entre ellos Dari, de triage).
- A quién: un CSV, una lista vieja (broadcasts, talleres y envíos a mano del último año) o los estudiantes de la Academia (activos o inactivos, por las suscripciones de Work).
- A quién no: agendados, clientes, alumnos activos y quien recibió algo en los últimos 7 días; bajas y equipo, siempre.
- Sale de 9 a 21 h con el tope del número; lo que no entra hoy sale los días siguientes. Se puede programar y frenar.
- Quién contesta: setting o triage. Con flujo asociado, la primera respuesta lo arranca (desde el botón tocado si coincide).
- Migración `c3e5a7b9d1f4` (tabla `wa_broadcasts`).

### 11/12/2026 · Setting › Dashboard: show up, close rate y ticket por palabra clave (ADR-W523)
- Tiles nuevos con el diseño de Closing: Show up, Presentación (decisores y cierre por presentación) y Close rate (ticket y con señas).
- «Desde la agenda, por palabra clave»: ranking de una cifra por vez contra Setting entero, o tabla con todas.
- «Por país» › Cash: qué parte del cash deja cada país, de todas o de una palabra.

### 11/12/2026 · Tu foto de Work, también en el Ágora (ADR-W524)
- La foto de tu cuenta pasa sola a la Academia: al cambiarla, al abrir el Ágora y al entrar a Academy. El chat y la lista de conectados muestran la misma.

### 11/12/2026 · Setting › Change: comparar varios y el detalle de cada día (ADR-W525)
- «Comparar»: varias palabras, campañas, conjuntos, creativos o funnels, uno debajo del otro, con el mismo día bajo el mouse en todos.
- Al pasar el mouse por el gráfico grande: la cifra del día, contra el día anterior y la referencia, mejor o peor día, y si viene subiendo o bajando.

### 11/12/2026 · Agendas de team@ que se cancelaban solas
- Las llamadas que organiza team@ (ADR-W450/W478) ya no se vinculan al Google del closer: el seguimiento de cada 15 min no las encontraba ahí y las cancelaba como «borradas», y el closer veía «Canceladas en tu Google Calendar» sin haber tocado nada (Dari: Alison, Ernesto, Maxino).
- Reparado en producción: 4 agendas vuelven a Pendiente con su evento de team@ (seguía en pie) y 10 futuras dejan de estar vinculadas al calendario del closer.

### 11/12/2026 · Marketing › Workshop › Broadcasts (ADR-W526)
- Vista nueva para leer los broadcasts de cada taller sin pasar por el asistente: los talleres de los últimos 6 meses a la izquierda y sus mensajes a la derecha, con el texto como llegó, cuándo salió, a quién y cómo le fue.
- «Números» muestra a cada persona con lo que pasó y su respuesta, y se baja en CSV.
- También en la herramienta Workshop (pestaña Broadcasts) y para el rol `workshop`.

### 11/12/2026 · Ágora sin marco (ADR-W527)
- Los tres paneles del Ágora (canales, conversación y Conectados) van sueltos sobre el fondo, con el tono oscuro que tenía el marco.

### 11/12/2026 · Elegir el sonido del Ágora (ADR-W528)
- En Qué suena (la campana del Ágora) se elige un sonido para cuando te etiquetan (@tu nombre, @todos, @Área) y otro para lo demás: Clásico, Escalera, Gota, Suave, Marimba, Campana o Sin sonido. Al tocarlo suena de prueba.
- Vale para Work y la Academia (ADR-372 de allá). Por defecto, Escalera para etiquetas y el de siempre para lo demás.
- Detrás, el aura del dock (rosa y azul, en movimiento) a toda la pantalla; los paneles son de vidrio. Ya no se ve el rectángulo gris detrás de las esquinas.

### 11/12/2026 · Broadcast: estudiantes por actividad y programa (ADR-W529)
- En la fuente «De la Academia» del broadcast, además de activos/inactivos, se filtra por actividad en la plataforma (Activo, Se enfría, Rescate, Perdido, Sin actividad) y por programa (vigente o que tuvo), con la cuenta de cada combinación.
- Los datos salen de la Academia en el momento (su ADR-373, `GET /api/v1/whatsapp/audiencia`).

### 11/12/2026 · Bugs reportados: duplicados del reporte del día y filtros del inbox
- Reporte del día: editar la «traba de la plataforma» actualiza el bug abierto de ese día en vez de crear uno nuevo (#45–#51 eran siete copias). Se cerraron #45–#50 en producción; queda #51.
- Inbox: el filtro puesto se guarda por pestaña; con varias pestañas abiertas, la recarga ya no le pone a una el filtro de otra (#52).

### 11/12/2026 · WhatsApp: no insistir a quien Meta no le entrega (ADR-W530)
- Broadcasts y talleres dejan afuera, siempre, los números que Meta rechazó por no recibir (para siempre), por exceso de marketing o por estar en un experimento (30 días). Aparecen como «WhatsApp no les entrega» en ¿A quién dejamos afuera?

### 11/12/2026 · Canal Reuniones en el chat (ADR-W531)
- Las tarjetas de Learnito de cada reunión de Meet van al canal nuevo **Reuniones** (Academia ADR-377) y cada uno ve solo las reuniones donde estuvo; los recordatorios responden a la tarjeta y los ven los mismos. Los Looms siguen respondiendo donde se pegaron.
- Se quitó la vista Canales de la herramienta Reuniones (ya no hay canal por serie). Arregla el build de main, que había quedado importando `Canales.jsx` borrado.
### 11/12/2026 · El número del Ágora, más rápido (ADR-W532)
- El número del Ágora en el dock se pone al día cada 5 segundos. Adentro, la campana muestra qué es cada cosa sin leer.

### 11/12/2026 · Reuniones: tareas asignadas solas, Delegar y Eliminar, lo tuyo en la tarjeta (ADR-W533)
- Lo que sale de una reunión entra solo al Leadership de quien lo hace (ya no hay que aceptarlo). Desde la tarjeta o la herramienta: Hecha, Delegar a alguien de la reunión o Eliminar.
- La tarjeta del chat muestra solo lo tuyo; «Lo de los demás» abre una ventana (Academia ADR-378). Las tarjetas de reuniones anteriores se mudaron al canal Reuniones, solo para quienes estuvieron.

### 11/12/2026 · Reuniones: la tarea se gestiona desde la tarjeta (ADR-W534)
- Desde la tarjeta del chat y la herramienta Reuniones: Hecha, Reabrir, cambiar la fecha, Delegar y Eliminar, aunque la tarea ya esté definida en Leadership (Leadership ADR-056 suma eliminar por la API; Academia ADR-379).

### 11/12/2026 · Inbox: mejoras de Elías (ADR-W535, ADR-W536)
- Enviado / visto: ✓ gris si salió, ✓✓ celeste si el lead lo vio, en el chat (el texto en el último) y en la lista. Sale de las lecturas de Instagram y del «read» de WhatsApp (#28).
- La lista muestra la hora: «14:32», «Ayer 20:30», «25/11 20:30»; la fecha completa al pasar el mouse (#29).
- La vista previa dice quién escribió último: «Vos:», «Bot:» o el nombre del compañero. El mensaje se ve siempre (~30 caracteres): si los íconos no entran, bajan a otra línea (#32).
- Configuración › Inbox: letra de la lista Normal/Grande y qué se ve en cada conversación de la columna izquierda; se guarda en la cuenta.
- Nota interna: avisa en la campanita a quien tiene la conversación, a los @nombrados y a quien escribió la nota anterior; el aviso abre la conversación (#36).
- Respuestas rápidas: los íconos del menú «/» recuperan su color (una regla vieja los apagaba; #34).

### 11/12/2026 · Stickers en el Ágora (ADR-W537, Academia ADR-380)
- Carita al lado del clip: stickers de Learnation y los del equipo, con buscador y Recientes. Un toque y sale; «Mandar el mismo» desde el chat.
- Cualquiera del equipo sube los suyos (PNG, WebP o GIF hasta 1 MB); los saca quien lo subió o un admin, y los mensajes viejos los siguen mostrando.
- Solo el equipo (canales y directas). Todo en la Academia; Work lo muestra sin cambios.

### 11/12/2026 · Las tareas de reunión aparecen en «Me piden» (ADR-W538, Academia ADR-381)
- Work: `GET /api/external/academy/reuniones/mias` devuelve las tareas de reunión abiertas de una persona (45 días).
- Academia: «Para vos › Me piden» las muestra como «Tarea de reunión», con la reunión como quien la pide; tocarla abre su tarjeta.
- Academia: arreglo de `@js()` dentro de componentes `<x-…>` en 11 pantallas (no se compilaba y los botones no hacían nada).

### 11/12/2026 · Broadcast de WhatsApp v2: campaña del taller automática y talleres que se cargan solos (ADR-W539)
- Inicio nuevo: Campaña del taller y Mensaje a estudiantes, los dos próximos talleres (Meet, recordatorios, mensajes del grupo, link del grupo) y los últimos envíos. La explicación pasa a un modal de ayuda («?»).
- Campaña del taller: de lunes a jueves a las 9:00 sale sola la invitación a la Lista antiguos, repartida hasta el taller (hasta 215 por día). Deja afuera a alumnos, clientes, agendados de los últimos 30 días, a quien escribió en la última semana y a quien no leyó 3 invitaciones seguidas. Sin link del grupo no sale. Arranca apagada.
- Siempre hay dos talleres por delante: el siguiente se crea solo, con el plan y los mensajes del grupo estándar. Desde la tarjeta: pegar el link del grupo, cambiar la fecha o «No hay taller esa semana».
- Plan estándar nuevo: Opening el viernes 19:00 y los 13 mensajes de Mario a quien toca «Darme acceso».
- «Agendaron» descarta solo a quien agendó en los últimos 30 días (o tiene la cita por delante).
- «Cómo va» de un broadcast: los grupos de cada botón y «Mandarles algo» dentro de las 24 h.

### 11/12/2026 · Los avisos automáticos de Ágora, con un solo diseño (ADR-W540, Academia ADR-382)
- Llamadas de hoy: tarjeta con cuántas de cada tipo, una fila por llamada agrupada por setter (hora en tu zona, Meet a un toque), las que pasaron apagadas, la próxima marcada, «Las tuyas» y Sin setter en ámbar. Siempre un solo mensaje.
- Reportes pendientes: de qué día, cuánto de cada cosa y una fila por persona con lo suyo en color; la tuya marcada con «Ponerme al día». Etiqueta por correo, también a quien no tiene Discord.
- Cancelada en Google Calendar: tarjeta propia con el lead, la hora tachada, closer y setter, y «Escribir el motivo» al mazo (antes el texto se cortaba y se perdía el link). Etiqueta al closer en Ágora.
- El resumen de la semana de Learnito se lee por secciones; cualquier otro aviso usa el mismo marco que la venta y la agenda.

### 11/12/2026 · La invitación de la campaña es el Opening (ADR-W541)
- Se sacó el Opening del viernes del plan estándar y del 19/12: con la lista entera pasaba el tope de 250. El Opening es la invitación de lunes a jueves, una por persona.

### 11/12/2026 · La campaña del taller sale de lunes a sábado (ADR-W542)
- La invitación (el Opening) se reparte de lunes a sábado; el sábado sale a las 9:00 si el taller es después.

### 11/12/2026 · Opening de la campaña con «Darme acceso» y tres variantes (ADR-W543)
- Plantillas nuevas en revisión de Meta: Kiandra, Ariel y Ángela, con «Darme acceso» (entra a los recordatorios) y «Darme de baja».
- La campaña rota entre ellas: una por taller, así quien sigue en la lista no recibe el mismo caso dos semanas seguidas.

### 11/12/2026 · Recordatorio del día antes a quien se anotó (ADR-W544)
- El día antes del taller a las 19:00 sale `whorkshop_1d` solo a quien tocó «Darme acceso» en la semana; al tocar de nuevo, le llegan los mensajes de Mario.
- Los toques cuentan desde que arrancó la campaña de ese taller, no los de talleres anteriores.

### 11/12/2026 · Seguimientos en el Ágora (ADR-W545, Academia ADR-384)
- «Seguimiento» en un mensaje: Learnito le pregunta a la persona a la hora elegida (1 h, 3 h, mañana 9:00, 3 días o una fecha) y todo el canal ve el recordatorio; quien lo programó lo cambia o cancela desde el mensaje o «Pedí».
- Pedidos, preguntas y tareas del chat abiertas reciben un recordatorio de Learnito a los 3 y a los 7 días (de 9 a 20), con Hecho, Responder o «En 2 días».

### 11/12/2026 · Bitácora y reportes del Ágora con un solo diseño (ADR-W546, Academia ADR-385)
- La línea de tiempo de Onboarding (inscripción, pago, agendas, sesiones) y los reportes del día de Fulfillment pasan a la misma familia de tarjetas que los avisos de Work.
- El anillo del segmento muestra la letra en vez de puntos negativos; Fuente y Origen con mayúscula; el diario de un setter sin movimiento queda en una línea.
- El reporte de llamada que agenda la 2ª dice «1ª llamada».

### 11/12/2026 · El Planificador reemplaza al Simulador (ADR-W547)
- La sección se llama Planificador y tiene dos pestañas: Proyección y Simulación. Solo dirección.
- Proyección: cierre del mes con su rango, contra el mes pasado, según el ritmo de este mes, 30 días, 90 días o la tendencia. «¿Y si…?» mueve agendas, show up, close rate, ticket y cuotas y el cierre cambia al instante.
- New cash, cuotas, señas y ventas con lo que va y lo que falta; embudo del mes con sus tasas y el paso que más cayó; cuotas y señas mes a mes; por cobrar y vencido.
- Última semana de Setting, Workshop y Closing contra los últimos 30 días: agendas, mensajes entrantes, costo por lead y por calificado, costo por agenda, show up, cierre y ticket.
- Simulación: el mes en curso y los tres siguientes, con palancas de Setting, Workshop, Closing, Cobranza y Equipo, aviso si los closers no dan abasto, lo que queda después de anuncios y comisiones, y la meta al revés.


### 11/12/2026 · La cuota que completa una seña entra como pago completo (ADR-W548)
- Si el closer carga como «Cuota» el primer pago después de una seña (a menos de un mes), se guarda como «Completo» cuando entre los dos llegan al precio, y como «Parcial» si no. La tarjeta de Wins y el tracker lo muestran así; ya no hay que corregirlo a mano.

### 11/12/2026 · La Simulación arranca por la inversión (ADR-W549)
- Se marca la inversión del mes y el reparto entre Setting y Workshop; de ahí el costo por lead de cada uno y las agendas (por día en Setting, por semana en Workshop) o su %.
- Las llamadas por día salen de sumar las fuentes; después show up, presentación, cierre, ticket, señas y cuotas.
- Ya no hay capacidad de closers. Diseño nuevo, en pasos.

### 11/12/2026 · Planificador: objetivos por equipo y escenario guardado (ADR-W550)
- Objetivos por día y por semana para Setting, Workshop, Closing y Cobranza en Proyección y Simulación; con una meta de cash, lo que hace falta para llegar.
- El «¿Y si…?» de Proyección arranca por las fuentes: de dónde vienen las agendas, mensajes y leads con su conversión a agenda; después show up, close rate, ticket y cuotas.
- Cada número muestra su promedio y de qué período, con −/+ para probar un poco más o un poco menos. ROAS a la vista.
- Botón Guardar en cada pestaña: lo marcado queda para toda la dirección.

### 11/12/2026 · Objetivos por setter que se escriben (ADR-W551)
- Objetivos pasa al final de Proyección y Simulación, con el cash que dan arriba.
- Setting va por setter, según cuántas agendas sacó cada uno; Workshop por semana.
- Se escriben objetivos redondos (agendas de cada setter, de Workshop, ventas por semana, ticket, cuotas por semana) y mueven todo hasta el cash final.
- La meta de cash vive en Objetivos, con «Ajustar a la meta».

### 12/12/2026 · Objetivos en tarjetas: Adquisición y Cierre (ADR-W552)
- Objetivos se parte en Adquisición (Setting y Workshop) y Cierre (Closing y Cobranza), en tarjetas con ícono, todas del mismo tamaño y con motion.
- Se escriben sólo las agendas de cada setter, las de Workshop por semana, los leads de Workshop por día, las ventas por semana, el ticket y las cuotas por semana.
- Ya no hay meta de cash: el cash sale de los objetivos.


### 12/12/2026 · Workshop de la semana: la herramienta de Dari en una pantalla (ADR-W554)
- Sin pestañas: «Hoy te toca» (grupos que faltan, mensajes del grupo con copiar y abrir, la tanda de la campaña y el vivo el día del taller), «Cómo viene el taller» (un estado por fila) y la semana de lunes al taller.
- Siguiente, Historial (con el análisis de cada taller) y editar este taller son botones que abren modales.
- Los talleres por delante los crea solo `talleres_auto`; se suma el grupo de un conjunto de anuncios sin tocar los demás.
- Mockups de la pantalla y de la extensión «Work» para el navegador (ADR-W553, propuesta).

### 12/12/2026 · Lo que absorbe Workshop de la semana sale del resto (ADR-W555)
- «Broadcast del taller» ya no está en el menú: se abre desde Broadcast de WhatsApp › «Recordatorios de un taller».
- Broadcast de WhatsApp sin la tarjeta de próximos talleres; Planificar sin «Próximos talleres» (queda el plan y el simulador).
- La insignia «sin taller» de Marketing › Workshop abre Workshop de la semana. New Workshop queda para talleres fuera de lo común.

### 12/12/2026 · Grabación y show up de los talleres desde el Meet (ADR-W556)
- El taller sigue en la reunión fija de Mario; no se crea un Meet por taller.
- La grabación de cada taller se toma sola de la nota «Clase» de Gemini (se completaron los talleres desde el 22/10).
- El show up sale de la asistencia del Meet cuando Mario conecte la autorización «Asistencia de Meet (talleres)».

### 12/12/2026 · Seguimiento de WhatsApp a quien contesta la invitación al taller (ADR-W557)
- Quien contesta escribiendo y en 3 h nadie le respondió recibe una vez el link para agendar la clase; su setter recibe un aviso que abre la conversación.
- «Darme de baja» en una plantilla sin regla ahora contesta con la confirmación de baja.
- Instagram: revisados los seguimientos y variables del taller; ya salen solas del próximo taller.

### 12/12/2026 · Broadcast desde una tabla de la Academia (bug 90 de Dari)
- El CSV de una tabla de la Academia (Opciones › Tabla › Descargar CSV) se sube tal cual como audiencia del broadcast: toma Teléfono y, como nombre, la columna Nombre, Alumno o Estudiante.

### 12/12/2026 · Avisos del taller en la campanita (ADR-W558)
- Dari recibe un aviso a la hora de cada mensaje del grupo; el aviso abre Workshop de la semana.
- Desde 3 días antes, un aviso por día con lo que falta (grupos, landing con grupo viejo, campaña frenada); a los admin, los anuncios nuevos sin embudo.
- Leadership queda con «crear los grupos» y «anotar el pitch» por taller.

### 12/12/2026 · Zona horaria en Configuración (ADR-W559)
- Configuración › Zona horaria muestra la hora y la zona en la que ves todo, y deja cambiarla.
- La elegida se guarda también en la Academia y queda fija: el navegador ya no la cambia (era lo que le pasaba a Eli en el Ágora).

### 12/12/2026 · Diciembre se proyecta con 5 días menos (ADR-W560)
- La Proyección resta los días que no se trabaja: diciembre arranca con 5 menos por las fiestas.
- Con −/+ en «Días hábiles que faltan» se cambia y se guarda con Guardar. Menos días, menos agendas, ventas y cash por delante.
- Corrección: los días de trabajo se cuentan de lunes a sábado (hoy quedan 17; con 5 de fiesta, 12). El dato pasa a llamarse «Días de trabajo que faltan».

### 12/12/2026 · Extensión «Work» para el navegador (ADR-W561)
- En WhatsApp Web reconoce los grupos del taller, cuenta sus miembros (la cifra «en el grupo» ya no se tipea), vincula un grupo nuevo sacando su link y deja el mensaje del grupo escrito en la caja; al enviarlo queda marcado en Work.
- En el Meet del taller, un contador flotante: el pico es el show up y Dari marca cuándo empieza y termina el pitch.
- Se baja desde la ayuda de Workshop de la semana (zip) y se conecta sola al abrir Work. La subida a Chrome Web Store queda lista para cuando estén la cuenta y los secretos.

### 12/12/2026 · Calendario de los días que cuentan (ADR-W562)
- Debajo del cierre de la Proyección, el mes en un calendario: en verde los días que entran, rayados los de fiesta, apagados los que ya pasaron y los domingos.
- Se toca un día para marcarlo de fiesta. Diciembre arranca con 24, 25, 26, 30 y 31.

### 12/12/2026 · «¿Y si…?» por paso y objetivos repartidos por persona (ADR-W563)
- El «¿Y si…?» va por paso: Marketing (mensajes y % de calificación), Setting (% de calificados que agenda), Workshop, Closing.
- Se sacan de la Proyección el embudo del mes, cuotas y señas, y la última semana.
- En Objetivos, las agendas de Setting se reparten en % entre setters y las llamadas de Closing en % entre closers, con lo que le toca a cada uno por día y por semana.


### 12/12/2026 · Los del grupo que no agendaron, a «Lista antiguos» (ADR-W564)
- Un día después de cada taller, los que entraron a los grupos de leads y no agendaron pasan solos a la lista de la campaña a antiguos. Los teléfonos salen de la extensión «Work».

### 12/12/2026 · Stats por días, por funnel y en vivo (ADR-W567)
- Período: Hoy, 7, 30, 90 días y un calendario para elegir un día o un rango. Un día se ve por hora.
- Filtro por funnel: un tipo (Workshop, Setting…) o un funnel puntual.
- «Por closer» se divide en Setting y Triage.
- «Por procedencia» dice funnel y link («Setting · Ana», «Workshop · free») en vez de códigos.
- En vivo: se actualiza sola cada 5 s; aviso en pantalla cuando alguien agenda y, con la campana, notificación del navegador.
- Arreglo: el gráfico de agendas por día ya no sale como un recuadro oscuro gigante (chocaba con un estilo del login).

### 12/12/2026 · Guía «Workshop de la semana y la extensión»
- Guía narrada para el rol workshop (Herramientas › Guías): la pantalla del taller, lo que sale solo, los avisos y la extensión en WhatsApp Web y el Meet.
- `?ventana=<clave>` abre la herramienta también al navegar dentro de Work: así un paso de una guía puede abrir Workshop de la semana.

### 12/12/2026 · Revisar › Agendas: «Este mes» trae las que vienen
- Con «Este mes», la tabla de Agendas muestra el mes entero: las ya reservadas de acá a fin de mes, de todos los closers y del triage, entran como pendientes. Antes cortaba en hoy.
- La píldora del período dice los días que se ven en la tabla (01–31).
- Analizar no cambia: sigue contando hasta hoy.
### 12/12/2026 · La tarjeta de agenda del chat dice la fuente aunque no haya setter
- Una agenda de Workshop (o VSL, o /free) por el link directo llegaba al chat sin «de dónde viene»: el bloque solo salía con setter u origen en el link.
- Ahora, sin setter, la tarjeta muestra «Fuente» con la misma etiqueta de la ficha (Workshop, Workshop · grabación, Diagnóstico /free, VSL) y el ?o= si suma algo («Workshop · instagram»). Con setter queda igual.

### 12/12/2026 · Revisar › Agendas: calendario, Ordenar con palabras y buscador en un ícono (ADR-W568)
- Botón «Calendario»: las llamadas del período por semana o por mes, con closer (color), estado y segmento. Tocar una abre el lead.
- «Ordenar» por grupos y con la dirección dicha según la columna: «Más próxima / Más lejana» para la reunión, «Más reciente / Más antigua», «Mayor / Menor», «A → Z». Más columnas ordenables (closer, setter, estados, segmento, país…).
- El buscador pasa a un ícono con su caja flotante: la barra entra en una línea.
- ADR de Stats renumerado a W567 (chocaba con el W566 de team@).


### 12/12/2026 · Revisar › Recorrido: 1ª call y 2ª call
- Cada llamada de closing dice «1ª call» o «2ª call»; la de triage, «Triage · 1ª call», y el closing que sigue arranca su propia cuenta.
- Las llamadas de seguimiento (2ª de seguimiento) y las Momentum no aparecen ni cuentan para ordenar por cantidad de llamadas.


### 12/12/2026 · Guías obligatorias a los 3 días (ADR-W569)
- Cada guía pendiente se puede ver durante 3 días desde que rige su versión, o desde que la persona entró al equipo si llegó después. En ese plazo, un aviso al entrar dice cuánto falta, y la biblioteca también.
- Vencido el plazo, la guía se abre sola al entrar y no se cierra hasta el último paso: sin cruz ni Esc, y sin poder saltarse lo que no se vio. Simulando no se obliga.
- Las guías que ya existían cuentan los 3 días desde el deploy (migración f4a2c8e6b0d1).

### 12/12/2026 · Resumen del día de Wins y Agendas para el chat (ADR-W570)
- `GET /api/external/chat/resumen-dia`: el cash de hoy con ventas y señas, el ranking de closers por cash y las llamadas de venta que faltan; las agendas nuevas de hoy, el ranking de quién las trajo (setter o funnel) y cuántas había ayer a esta hora.
- La Academia lo muestra fijo arriba de Wins y de Agendas (Academia ADR-397). Mockup aprobado en `docs/mockups/reporte-diario-agora/` (con clientes y leads ficticios).

### 12/12/2026 · Cuotas por cobrar arriba de todo en Seguir (ADR-W571)
- En Seguir, lo primero son las cuotas por cobrar: vencidas, de hoy y de los próximos 7 días, una tarjeta por cliente con el monto, cuántos días lleva atrasada o cuándo vence, y si es el saldo de una seña o la cuota N de M.
- Tocar la tarjeta abre el cobro del cliente para marcarla pagada o reagendarla. La ve quien cobra (el cobrador, o quien cobra lo suyo); admin ve todas.
- Ajuste: «Mías» por defecto (lo que te toca cobrar más los clientes de tus agendas y tus ventas) y «Todas» para admin. También aparecen los cobros agendados para hoy o antes, aunque no sean una cuota del plan.
- Ajuste: un cliente sin deuda ya no aparece en Cuotas por cobrar, aunque tenga una cuota sin marcar o un cobro agendado.

### 13/12/2026 · Cuotas por cobrar: filtros, cobrable y Pedir update (ADR-W572)
- Filtros: cuándo vence (por vencer en 7 o 14 días, vencidas en los últimos 7 días, el último mes, hasta 45 días, más de 30, todas, o un rango de fechas), señas por convertir o cuotas de quienes ya pagan, y cobrables / sin marcar / no cobrables.
- Cada tarjeta se marca cobrable o no cobrable; también todas las filtradas de una vez. Las no cobrables no se ven por defecto.
- «Pedir update» le pregunta a quien le cobra al cliente qué pasó, de a uno o a todas las filtradas (cada una a su responsable). La tarjeta muestra si el update está esperando o ya respondieron.
- Ajuste: Cuotas por cobrar en tabla ordenable; «Cuándo vence» admite varias opciones a la vez; las filas se tildan y «Pedir update» va solo a las tildadas, también como tarjeta en Ágora (Ventas · General) etiquetando a quien cobra.

### 13/12/2026 · Seguir en pestañas y tablas, riel con estadísticas y barra compacta (ADR-W573)
- Seguir: pestañas Cobros / Tomadas / Sin tomar en la barra de arriba; todo en tabla ordenable, con filtros de tildes e íconos. El pool sin fecha es la opción «Sin fecha» de «Cuándo».
- Cuotas: se filtra por señas, cuotas sin pagos y cuotas con pagos (varias a la vez), y por cobrables / sin marcar / no cobrables.
- Riel: objetivo del día, pendientes por pestaña, cash posible por clase y el pool sin fecha.
- Barra de arriba: más baja, con lupa en vez de buscador; el Reporte lleva ahí su título, fecha, semana, Hoy / Historial y «Hoy no trabajé».

### 13/12/2026 · Filtro por reglas en Seguir (ADR-W574)
- Cuotas, Tomadas y Sin tomar se filtran con reglas que se agregan en la misma fila: por ejemplo Tipo: Señas y Ingresó hace más de 2 meses.

### 13/12/2026 · Cuotas con actividad de la Academia (ADR-W575)
- Reglas nuevas «Actividad» y «Ejecuciones» y columna «Academia» en Cuotas, con la foto de la Academia que ya guarda Work.
- Las cuotas de planes viejos sin cliente propio ahora aparecen (toman el cliente de su cita).

### 13/12/2026 · Closer · Seguimientos
- Cobros, Tomadas y Sin tomar comparten navegación con indicador de selección y contadores.
- Cuotas permite ver el total, las vencidas, las de hoy o las próximas dentro del período elegido. Se puede buscar por cliente, ordenar por vencimiento, monto, cliente o actividad y agregar filtros por propiedad.

### 13/12/2026 · Closer · Filtros compuestos de cobros
- Mías y Todas pasan a la barra principal. Se retiran las pestañas por vencimiento y el marco de Cuotas.
- Grupos alternativos con reglas simultáneas, plazos relativos o fechas fijas, señas por actividad, closer y fuente. Los filtros con nombre y su orden se guardan en el navegador.
- El panel muestra contactos según el último resultado registrado en las agendas del día y los importes de la selección por tipo y fuente.

### 13/12/2026 · Ficha del estudiante · Fulfillment y Adquisición
- Fulfillment abre con última actividad, individuales, grupales, módulos, ejecuciones y tiempo de Pomodoro. El expediente de Academia aporta el detalle. Se pliegan el recorrido completo y la administración de acceso.
- Adquisición conserva la clave hist y reúne llamadas, pagos, cuotas con días de atraso, ventas y registros de cobranza. Para clasificar notas antiguas se usan el ámbito, protocolo y texto.

### 13/12/2026 · Closer · Seguimientos y filtros personales
- La búsqueda superior filtra por cliente. Cada tabla abre sus reglas desde un botón y admite grupos con Y/O, duplicación y guardado por usuario en el navegador.
- Cobros muestra setter, closer, fuente y última actividad en columnas. Se conservan las acciones de cobranza y el orden de cada filtro guardado.
- El panel lateral incorpora indicadores de contacto y barras de deuda por fuente. En escritorio se puede ajustar el ancho con el borde o las flechas y recuperar el inicial con doble clic.

### 13/12/2026 · Closer · Actividad del estudiante en Cobros
- Cobros consulta por lote el mismo Pulso que Fulfillment. Se usa el día registrado por la Academia sin desplazar la fecha por el huso horario. Se distingue una cuenta sin actividad de una consulta sin datos.
- Tipo, Actividad y Pagos son reglas independientes. Las selecciones combinadas anteriores se abren como grupos. Para Pagos cuentan las cuotas pagadas y los abonos posteriores al ingreso.
- Al consultar la ficha se actualiza la fila abierta. También se puede actualizar la tabla desde la barra de Cobros.

### 13/12/2026 · Closer · Organización y gestión de Cobros
- Las reglas se distribuyen en horizontal y cada grupo tiene cabecera plegable. Los menús de grupo y de regla ocupan filas distintas.
- Se ordena desde cada encabezado. Columnas recuerda la selección personal. La fuente de Setting incluye el setter cuando está identificado.
- Una acción por fila o por selección permite marcar la cobrabilidad, pedir feedback al closer o hacer ambas cosas. El pedido conserva los avisos y la publicación en Ágora.
- El primer parcial convierte una seña a Split. La tabla cuenta el abono inicial al mostrar la cuota pendiente y excluye los planes de ventas saldadas, sin modificar los registros de pagos.
- Si falta la fuente y hay setter se muestra Setting. Si falta el nombre en la agenda se usa el de los pagos de esa venta cuando coinciden en un único setter del catálogo.

### 14/12/2026 · Pendientes de calificar en Setting › Analizar (ADR-W576)
- En la tabla de palabras clave, la columna «Pendientes»: los entrantes que todavía no se calificaron (no respondieron o siguen conversando), con su % y la lista al tocarla.
- Una columna nueva aparece en su lugar aunque tengas guardado tu propio orden de columnas.

### 14/12/2026 · Inbox: una etapa elegida trae todas las de esa etapa (ADR-W577)
- Al filtrar por una etapa del embudo (propuesta, link, compromiso…), el Inbox trae todas las conversaciones de esa etapa, no solo las 500 más recientes.
- «Cargar 500 más» aparece también cuando el filtro no muestra ninguna conversación.

### 14/12/2026 · Los recordatorios de los flujos cuentan como seguimiento (ADR-W578)
- Los mensajes automáticos que salen cuando el lead no contesta («por si se te pasó responderme», «¿estás por ahí?») cuentan como seguimiento hecho en el Inbox y en su filtro, igual que los de la cadencia.

### 14/12/2026 · Nadie toma el horario de otra agenda (ADR-W579)
- Un lead A/B (o una Momentum) ya no toma el horario de una agenda C/D: si el horario está ocupado, el lead nuevo elige otro. Las agendas nuevas nacen ocupadas en Google.

### 14/12/2026 · Palabras clave propias para los lead magnet nuevos (pedido de Mario, Loom 14/12)
- «Lead Magnet | US» suma MI BICICLETA, GUARDARLO, MEMORIA y MEMORIZAR; «Lead Magnet | Gral» suma MI CEREBRO y LA GUARDIA. Las palabras viejas siguen (quien las escriba entra igual). Cambio de datos en producción con `campanas.guardar`, queda en el log de cambios de cada campaña.
- En Meta, el anuncio BICICLETA (SETTING | LEAD MAGNET | EMIGRAR) pide escribir MEMORY: esos leads se cuentan como MEMORY.

### 15/12/2026 · «Ya pasaron» en Confirmar del triage y movidas de las agendas de team@ (ADR-W580)
- En Confirmar, el triage tiene «Por confirmar» · «Ya pasaron»: las llamadas de los closers que pasaron sin reporte (últimos 14 días) dejan el tablero y van ahí. Se abren en Confirmación para marcar Canceló, No show o Reprogramar con el motivo, aunque estuvieran confirmadas. Llamadas del triage sigue con las suyas; el closer sigue reportando y ve el motivo en la ficha. Pedido de Dari (por Marlon) en el Ágora.
- Las agendas que organiza team@ se siguen cuando se mueven en Google (se leen con la cuenta de team@; no se cancelan por ahí). Caso: Ernesto, que Dari pasó al miércoles en el calendario y Work mostraba atrasado.

### 15/12/2026 · El chat rotula como seguimiento los recordatorios de los flujos (ADR-W581)
- El recordatorio que manda un flujo cuando el lead no contesta se ve en el chat como «Seguimiento N · auto», como los de la cadencia, y suma en la racha de la tarjeta. Pedido de Paula en el Ágora.

### 15/12/2026 · La nota del triage sigue a las reagendas
- Al reagendar una llamada que pasó el triage, la agenda nueva perdía el aviso «Viene de triage» y la nota de Dari: la ficha ahora sigue la cadena de reagendas hasta el pase. Caso: Emilia Aguilar y Froilán Carabeo, de Marlon.
- El aviso muestra el comienzo de la nota; la completa se lee pasando el mouse, sin abrir la guía.

### 16/12/2026 · La guía narrada se lee, se adelanta y abre en su lugar (ADR-W583)
- La tarjeta de la guía toma los colores del tema: en oscuro salía blanca con el texto blanco. El botón de la lista ya no sale rojo.
- Se puede adelantar leyendo, también en las obligatorias (un paso por vez); la obligatoria se cierra al llegar al último paso.
- Un paso sin pantalla abre en la del paso anterior (antes se quedaba en el Portal). La tarjeta aparece donde va y no pasa por el centro entre pasos. El dock se puede resaltar con «dock».
- Movimiento: entrada, pasos que se deslizan, palabras que se marcan al leerse, barra por tramos, ondas de voz y tilde al terminar.

### 16/12/2026 · Elite Learners y el registro de venta rediseñado (ADR-W584)
- Programa nuevo Elite Learners (EL). Con EL, la pantalla «¿Qué le ofreciste?»: individuales, grupales semanales (hasta 5 días) y correcciones por ejecución con − y +, explicación animada en cada «?» y «Sumar otra cosa». Se guarda en la venta (`sales.offer_detail`, migración `a7c3e9f1b2d4`) y no va a Sheets.
- Programas en una fila, del más completo al más simple (SI, RR, EL, AL, LT), con color, ícono y «?».
- «¿Cómo paga?»: Seña, Split pay, Pay in full y «Ya es alumno» (abre Renovación y Upsell).
- La plata: el medio de pago primero, con íconos; después precio y cobrado hoy.
- Plan de cuotas de la venta: cuántas (1 a 6) y después cada cuota de a una (cuánto y cuándo, con semana, calendario chico y atajos), «Aceptar cuota» y el plan que se arma al lado. La seña es una sola cuota.
- El acceso a la Academia se da siempre: sin interruptor ni fechas en la pantalla de datos.
- Opciones con el color de lo que significan, raíces con humo, riel de la venta con tildes, «Anterior» redondo y «Venta guardada» con humo verde.
- «Elite Learners» ya no se confunde con Ace Learners al leer el programa de una venta.

### 16/12/2026 · Texto nuevo del recordatorio de perfil
- El recordatorio que sale cuando el lead no dice su perfil, en Lead Magnet y Direct Sale, ahora dice «No te olvides de decirme tu perfil así te puedo pasar el recurso adecuado», con los mismos botones. Texto de Paula en el Ágora; va sin el nombre porque 1 de cada 10 contactos no lo tiene. Cambio de contenido en producción (versiones 27 y 28 y el borrador), sin código.

### 16/12/2026 · Las reuniones del equipo vuelven a la Agenda y Learnito las anuncia (ADR-W585)
- La Agenda de la Academia vuelve a mostrar las reuniones de «🎥 Team Meetings» de team@ a las que cada uno está invitado, con su Meet (`GET /agenda/equipo/{email}/reuniones`).
- Learnito anuncia en el canal del equipo («En N minutos: Título» y el Meet) las reuniones de dos o más que empiezan en 20 minutos, etiquetando a los invitados; en Fulfillment, también a Dari. Canal por serie fijo en `anuncios.CANALES`.
- Corrección: el anuncio etiqueta solo a los invitados de la serie (ya no suma a Dari en Fulfillment). Dari no va a Grupales.

### 16/12/2026 · Los C vuelven a agendar la Sesión de Aceleración con Andrés (configuración)
- El 09/12 el grupo «Segmento C» pasó de Dari a Andrés, pero las 4 reglas del formulario «Sesión de Aceleración» que mandan a ese grupo seguían eligiendo la Sesión diagnóstica (30 min, la del triage): Andrés recibía llamadas de 30. Las reglas ya no eligen sesión, así que el C toma la del link que abrió. Se republicaron los 3 eventos que usan el formulario; las reglas del D siguen con la diagnóstica. Pedido de Marlon en el Ágora. Las 3 agendas de 30 que ya estaban tomadas no se movieron.

### 16/12/2026 · Sesiones 1 a 1 del Ágora en Team Meetings (ADR-W586)
- Endpoints nuevos para la Academia: `POST /agenda/sesiones` crea con team@, en «🎥 Team Meetings», una reunión de una sola vez con Meet, notas y grabación, invitando a los dos; `PATCH` la cambia de horario (mismo Meet) y `DELETE` la cancela. Los usa la propuesta de sesión del Ágora (Academia ADR-417).

### 16/12/2026 · Sesiones del Ágora que se repiten (ADR-W587)
- `/agenda/sesiones` acepta `repetir` (cada semana o de lunes a viernes): la sesión queda como serie en Team Meetings, a la misma hora local. Terminar una serie que ya tuvo fechas la corta hoy sin borrar lo pasado.

### 17/12/2026 · El buscador del espacio del closer encuentra a las personas
- La lupa (Ctrl+P) y «Buscar lead» (`/closer/leads/search`) buscan sin importar tildes ni mayúsculas («estefania» encuentra a «Estefanía»), por partes del nombre en cualquier orden y también por el nombre y el usuario de la conversación de Instagram de la persona, donde suele estar el apodo («stefy»). Mira el cliente, su persona y todos sus datos (`app/services/busqueda_personas.py`). Los más nuevos primero.
- Si la búsqueda falla, el desplegable lo dice («No se pudo buscar») en vez de quedar vacío. Pedido de Mario.

### 17/12/2026 · Lo ocupado de Dari incluye sus llamadas de team@
- Dari tiene team@ conectada como su cuenta de Google, así que team@ la invita a sus triages por correo y esas llamadas no caían en ningún calendario que su disponibilidad revisa («Sesiones de Dari»): el 17/12 un onboarding de la Academia se reservó encima de una triage. Ahora, a quien tiene team@ como cuenta, los calendarios de conflicto le suman su calendario de llamadas de team@ (`organizador.llamadas_propias`). Vale para lo que se ofrece, para la Agenda de la Academia y para la traza.
- También le cuentan como ocupado las reuniones de «🎥 Team Meetings» a las que está invitada (su invitación le llega al correo, que tampoco se revisaba): las sesiones de la Academia se le reservaban encima de las reuniones.
### 17/12/2026 · El anuncio de las entradas que llegan sin él se deduce por la palabra (ADR-W590)
- Meta manda el anuncio solo cuando la persona toca el botón; si escribe la palabra, llega sin él (2 de cada 3 entradas). Ahora, al terminar cada sincronización de Meta, esas entradas por DM toman el anuncio de la palabra cuando un conjunto junta el 80 % de las conversaciones del día, marcadas como deducidas (`aut_ejecuciones.meta_ad_inferido`, migración `b3e5d7f9a1c2`).
- Si la palabra se reparte entre conjuntos (CEREBRO), no se elige. Los comentarios quedan afuera.

### 17/12/2026 · Los DMs que se perdieron en la caída del servidor vuelven al Inbox
- La caída de producción de la madrugada del 17/12 (03:31 a 11:59 UTC) dejó 46 DMs de 36 leads fuera de Work: Meta no los reenvió y la recuperación solo miraba 15 minutos atrás. Lo avisó Eli en el Ágora.
- La recuperación ahora, al arrancar el servidor o tras un hueco de más de 15 minutos, busca hasta 24 h atrás en la API de Meta. Lo más viejo que 15 minutos entra al Inbox como pendiente, sin disparar flujos (para no repetir lo que el equipo ya contestó a mano); lo reciente sigue pasando por el motor.
- La búsqueda larga se dispara solo con un hueco real del webhook (lo último recibido antes de arrancar), no en cada deploy: en un deploy el servidor viejo sigue recibiendo hasta el cambio.

### 17/12/2026 · Los mensajes del grupo del workshop siguen la hora del vivo (ADR-W591)
- Al cambiar la hora de un taller, los mensajes del grupo de ese día que no salieron se corren con ella; así la extensión, «Hoy te toca» y la campanita avisan a Dari en el momento correcto.
- Se acomodaron el estándar y los talleres del 19 y 26/12, que seguían armados para las 13:30: el link «15 min antes» pasa a las 16:45.
- En el broadcast del taller, Dolor 2, Dolor 3 y Caso Kiandra salen la noche anterior a las 21:30, 22:30 y 23:30, en lugar de 1 a 3 de la mañana.

### 17/12/2026 · Reporte de Marketing a las 9:00 en el Ágora (ADR-W592)
- Todos los días a las 9:00, Marketing › Reportes recibe lo de ayer: leads (Setting y Workshop), cualificados, agendas, gasto y costos por lead, por cualificado y por agenda, contra el día anterior y con la línea de 7 días. Los lunes, además, la semana.
- Una alarma avisa si la cualificación o el costo por cualificado se alejan de las dos semanas anteriores.
- La columna del canal muestra el día con su calendario, como Agendas ([reporte_marketing.py](../../app/services/reporte_marketing.py)).


### 17/12/2026 · Las agendas del reporte del setter, en su día de Argentina
- El cierre automático del reporte (10:00 del día siguiente) corre sin sesión y contaba las agendas del día en UTC: lo que el setter agendaba de 21:00 a 24:00 de Argentina pasaba al día siguiente. Lo avisó Pau: el 16/12 el reporte guardó 5 agendas y en su hora fueron 7.
- Ahora las agendas del reporte se cuentan siempre en la zona del setter, lo cierre el job o lo abra la dirección desde otra zona (`mirando_como` en [user_time_service.py](../../app/services/user_time_service.py)).

### 17/12/2026 · Los mensajes del grupo se marcan al tocar el botón (ADR-W593)
- En «Workshop de la semana», «Copiar y abrir» marca el mensaje como mandado; en la extensión (1.0.1), «Dejar listo en el chat» también. Antes la extensión esperaba ver el mensaje salir y Work no marcaba nada al copiar.
- Mockup nuevo de la herramienta de Dari (`docs/mockups/workshop-semana/v2.html`): solo lo que hace ella; lo automático queda como dato.

### 17/12/2026 · «De link a agenda» cuenta cuántos de los que recibieron el link agendaron (ADR-W594)
- Antes dividía las agendas del período por los links del período, y daba de menos: a Pau, 55 % del 1 al 16/12. Ahora es de las personas que llegaron a Link en el período, cuántas agendaron: 36 de 47, 76,6 %.
- Agendó = pasó a Confirmación, el Inbox la dio por agendada o tiene una agenda con su Instagram ([link_cohorte.py](../../app/automatizaciones/link_cohorte.py)). Los períodos de antes del Inbox siguen con la cuenta vieja.

### 17/12/2026 · «Workshop de la semana» con solo lo de Dari (ADR-W595)
- La pantalla queda en dos columnas: «Hoy te toca» y, al costado, la extensión, su semana y los números del taller. Ya no muestra la campaña, las landings, Meta ni los recordatorios, ni le pide los grupos por conjunto de anuncios.
- La extensión (1.0.2) avisa su versión y Work guarda cuándo se conectó; si no está conectada, la primera tarea es instalarla.

### 17/12/2026 · La extensión se baja con la sesión de Work
- «Bajar» (en «Hoy te toca», la tarjeta de la extensión y la ayuda) abría `/api/ext/descargar` como link y daba «Unauthorized»: Work autentica con el token del encabezado, no con cookie. Ahora el zip se pide por la API con el token y se guarda como `work-extension.zip`. Lo vio Dari al querer instalarla.

### 17/12/2026 · El link de agenda del chat ata la agenda a la conversación (ADR-W596)
- Los links de la página de reserva que salen en un mensaje a un lead llevan la marca de su conversación. Al reservar, la agenda queda en ese chat aunque el lead escriba otro Instagram: la conversación pasa sola a Confirmación, sale «ahí vi que agendaste» y cuenta en «link a agenda».
- Si el cliente no tiene Instagram, toma el del chat ([marca_agenda.py](../../app/automatizaciones/marca_agenda.py)).

### 17/12/2026 · Una agenda reagendada al día siguiente ya no se pierde
- Contadas por fecha de creación, una agenda reagendada dejaba de contar porque la reemplazaba la nueva, y la nueva tampoco contaba porque la persona ya tenía agenda: no sumaba ningún día. Lo vio Pau con Lourdes (agendó el 16, reagendó el 17 a las 00:25).
- Ahora la reagendada deja de contar solo si la nueva se creó dentro del período ([agendas_vigentes.py](../../app/services/agendas_vigentes.py)). El 16/12 de Pau pasa de 7 a 8; en el equipo, noviembre y diciembre suman 2 agendas más.

### 17/12/2026 · Setting › Analysis: la tabla de palabras clave se ordena por columna y va de borde a borde
- Tocar el encabezado de una columna ordena las palabras (mayor a menor; los costos y la palabra, al revés); otro toque invierte y el tercero vuelve al orden de siempre. Queda guardado en el navegador.
- Cada encabezado tiene el ícono arriba y el nombre corto abajo («Costo por / lead», «Cash», «ROAS»…). Las columnas se reparten el ancho de la ventana en proporción a su ancho guardado y siguen moviéndose y estirándose; Analysis ya no tiene el tope de 1440 px.
- El total queda fijo abajo, la tabla termina pegada al dock y la barra de scroll va en el rosa de Learnation.

### 17/12/2026 · Setting: cash collected por origen, new cash con señas y close rate sobre las llamadas del período
- New cash = señas + pay in full + split (`NEW_CASH_TIPOS`) en todo Marketing; las ventas y el CAC siguen contando solo completo y split.
- Analysis › Cash collected era el new cash atribuido a palabras clave ($2,552 contra $7,684 de «Ingresos por fuente»). Ahora es todo lo cobrado de clientes de Setting por origen, en neto, con New cash, Inversión, ROAS (new cash ÷ gasto) y ROI (todo el cash menos comisiones y gasto, sobre el gasto).
- Cierre: las llamadas de Setting con reunión en el período (antes, las personas que agendaron, muchas sin llamada todavía). Close rate por llamada tomada y por presentación; ticket = new cash de los que cerraron ÷ cierres; el chip de llamadas usa la misma base que el show up ([setting_cierre_service.py](../../app/services/setting_cierre_service.py)).

### 17/12/2026 · Setting › Analysis: Cash collected y ROAS en dos tiles
- Cash collected (todo lo cobrado de clientes de Setting) con New cash (pay in full y split), Señas, Cuotas y otros, y Ticket (new cash sin señas ÷ ventas). `fuentes_service` suma aparte el monto de las señas (`senas_monto`).
- ROAS en grande (new cash ÷ gasto), con el ROI (todo el cash menos comisiones y gasto, sobre el gasto) y la Inversión.

### 17/12/2026 · Setting › Analysis: Conversaciones baja a la fila del cierre
- Arriba quedan Costo por cualificado, Cash collected y ROAS; abajo, el embudo Conversaciones → Show up → Presentación → Close rate.

### 17/12/2026 · Un pago cuya agenda vino del workshop es de Workshop, aunque la persona haya escrito una palabra clave
- Marketing le daba esos pagos a Setting por la palabra clave y Closing («Ingresos por fuente») a Workshop por la agenda: del 1 al 17/12 eran 4 pagos ($1.100,18 netos; Nikole Siza, Omar Maza ×2, Valeria Jiménez, todos de Workshop en vivo) y Setting daba $8.829 en Marketing contra $7.729 en Closing.
- Ahora manda la agenda en las dos pantallas ([fuentes_service.py](../../app/services/fuentes_service.py)) y esos pagos tampoco suman a la palabra clave en la tabla ([anuncios_service.py](../../app/services/anuncios_service.py)). Sin agenda, la palabra clave sigue haciendo el pago de Setting.

### 17/12/2026 · Workshop: el gasto de sus campañas y un Dashboard como el de Setting
- El gasto de Workshop daba $294 en diciembre contra $666,99 en Meta: las campañas «WORKSHOP | …», «LAUNCH | …» y «TEST LANDINGS | …» caían en Setting cuando el anuncio no mencionaba el workshop. Ahora el nombre de la campaña las hace de Workshop (y «SETTING | …» de Setting), respetando el mapeo manual ([meta_ads_service.py](../../app/services/meta_ads_service.py)). Se aplica en la próxima sincronización con Meta.
- Workshop › Dashboard: Leads entrantes (costo por lead, agendas), Costo por agenda (por venta, ventas), Cash collected (new cash, señas, cuotas y otros, ticket; todo neto y por la agenda, como «Ingresos por fuente») y ROAS (ROI, inversión). Abajo, las llamadas de Workshop del período: show up, presentación y close rate ([TilesWorkshop.jsx](../../frontend/src/pages/admin/marketing/anuncios/TilesWorkshop.jsx), `GET /marketing/anuncios/workshop/cierre`).

### 17/12/2026 · Todos › Resumen con los tiles de los Dashboards
- Arriba, Setting y Workshop juntos: Leads entrantes (costo por lead, agendas, cuánto pone cada uno), Costo por agenda (por venta, ventas, el de cada uno), Cash collected (new cash, señas, cuotas y otros, ticket) y ROAS new cash (ROAS total, ROI con las comisiones de cada fuente, inversión). Debajo, las llamadas de las dos: show up, presentación y close rate ([TilesGeneral.jsx](../../frontend/src/pages/admin/marketing/todos/TilesGeneral.jsx), `GET /marketing/anuncios/todos/cierre`).
- Setting vs Workshop: lead → agenda, costo por agenda, costo por venta, ROAS new cash y close rate. El «Show → venta» dividía las ventas de quienes agendaron en el período por su show up y daba 0% en Workshop con 4 ventas; el close rate es por llamada tomada, como en los Dashboards. Sigue en «Métrica por métrica».
- CEREBROS (dato, no código): la palabra no estaba en la campaña «Lead Magnet | Gral» y 13 entradas del 16-17/12 quedaron sin palabra; se sumó a la campaña, se creó en Marketing (toma el gasto de «CEREBROS | CO+EC») y se reasignaron.
- Tiles de cuatro (Todos y Workshop): más ancho para el de ROAS, que cortaba ROAS total, ROI e Inversión.

### 17/12/2026 · El Opening de la campaña es el mensaje de Mario (ADR-W597)
- Plantilla nueva `opening_taller_mario` con el texto del artifact de Mario («Te escribe Mario… me quedan unas pocas entradas gratis») y los botones «Quiero mi entrada» y «Darme de baja», con sus respuestas. Fecha y hora van como variables. Enviada a Meta (en revisión).
- La campaña del taller pasa a usarla sola (sin las tres variantes que rotaban). Sigue apagada.
- «Quiero mi entrada» cuenta como «Darme acceso» para los recordatorios, `whorkshop_1d` y el seguimiento a quien contesta escribiendo.

### 17/12/2026 · El link cuenta cuando sale el link de agenda (ADR-W598)
- El número de Link del reporte del setter y «De link a agenda» cuentan el primer mensaje con el link de la página de reserva, no el paso a la etapa Link ([primer_link.py](../../app/automatizaciones/primer_link.py)). Cuenta una vez por conversación.
- Mandar el link desde el Inbox o desde la app de Instagram pasa la conversación a Link si estaba antes.
- Recalculado diciembre: Eli 02/12 3→4, 11/12 6→7, 12/12 2→1, 14/12 3→4, 16/12 3→4. Pau sin cambios.


### 18/12/2026 · La agenda sin setter toma el de la conversación (ADR-W599)
- Una agenda que se reserva sin código de setter (link del workshop, /free, link sin código) o que carga un closer a mano toma el setter de la conversación de Instagram del lead, si el equipo le escribió antes ([setter_conversacion.py](../../app/agendas_v2/setter_conversacion.py)). La fuente no cambia.
- Aplicado a diciembre: 18 agendas (10 de Pau, 8 de Eli). Agendas del 01 al 18/12: Pau 41→44, Eli 42→47. Reporte recalculado en los días donde lo guardado era lo del sistema.

### 18/12/2026 · La agenda del workshop no toma el setter de la conversación (ADR-W600)
- Corrige lo anterior: una agenda que llega por el workshop sigue siendo de Workshop y no le cuenta al setter que habló con el lead. Se deshicieron las 10 de diciembre (8 de Pau, 2 de Eli) y se volvieron a calcular sus días.
- Agendas del 01 al 18/12 tras la corrección: Pau 41 (sin cambios), Eli 42→45 (/free y cargas manuales).

### 18/12/2026 · Mis datos del setter, rearmado sobre el Inbox (ADR-W601)
- «Mis datos» deja de ser el tablero de la dirección: recorrido, tasas, día a día, tu mes, entrantes, después de la agenda, seguimientos, por canal y por país, contados desde el Inbox.
- Filtro de período y canal (el del Inbox, ahora componente estándar `FilterMenu`) y Comparar con el período anterior, otro setter o el promedio del equipo.
- Cada número abre su lista: dona y barras por día a la izquierda, las conversaciones con su chat a la derecha (lo que pidió Pau para controlar sus links).

### 18/12/2026 · El Inbox se puede usar desde el celular
- En pantallas angostas la lista de conversaciones no se veía: el alto medido para la computadora metía la lista y el chat en 380 px y el panel vacío del chat la tapaba. Ahora, sin chat abierto, la lista ocupa la pantalla; al abrir uno, la lista queda arriba y el chat debajo. Lo pidió Pau en el Ágora (se quedó sin luz y quería settear desde el celular).

### 18/12/2026 · El workshop del sábado 19/12 pasa a las 14:30 de Argentina
- Lo confirmó Mario en el Ágora (17/12, respuesta a «está cargado a las 17:00 de Argentina, ¿es esa hora?»). Estaba a las 17:00.
- Los mensajes del grupo del día del taller se corrieron 2:30 con la hora (ADR-W591): casos de 11:00 a 13:45, links de 14:15 a 14:50 y Rebeca a las 16:30. Los de la noche anterior quedan igual. Landings, invitaciones y recordatorios toman la hora nueva solos. No había salido ningún WhatsApp con «17:00».
- El del 26/12 y los que se crean solos siguen a las 17:00.

### 18/12/2026 · Arranca el workshop del 19/12: invitaciones y grupo
- Campaña de antiguos prendida con `opening_taller_mario` (aprobada): hoy salió la tanda de 215 de los 781 de la Lista antiguos, mañana sale el resto del tope antes del vivo. Fecha y hora van como «sábado 19/12» y «14:30 (hora de Argentina)».
- Grupo del taller: el recordatorio de fecha y hora (con la hora por país) sale hoy a las 13:00 por la extensión de Dari, y siguen Dolor 1 a 3 y Kiandra a la noche. Se sacaron del plan del 19/12 la bienvenida y el calentamiento, que estaban vacíos y ya habían pasado.
- Pendiente de la reunión de Ventas del 17/12: el plan del grupo pasa a miércoles, jueves y viernes con 3 mensajes y el sábado varios, con el día de inicio y los textos editables por Mario.

### 18/12/2026 · Las grabaciones y notas de Meet se comparten solas (ADR-W602)
- Al leer cada nota de Gemini, Work comparte la grabación y el Doc con el equipo (usuarios activos de Work, de lectura, sin aviso por email). Rige para las reuniones desde hoy.
- Las grabaciones de las clases grupales quedan para cualquiera con el link cuando la Academia las publica (ADR-429 y ADR-432 de la Academia).
- Hace falta reconectar team@, santiago@ y mario@ en Integraciones con el permiso nuevo de Drive; hasta entonces dicen «Solo lee».

### 18/12/2026 · El grupo del workshop del 26/12 arranca el lunes 21
- Plan del grupo del 26/12 (17:00 de Argentina): lunes 21 bienvenida (13:00, grupo de nuevos) y pregunta de calentamiento (20:30), con sus textos escritos; martes 22 Dolor 3, miércoles 23 Dolor 2, jueves 24 Dolor 1 a las 13:00 por Nochebuena; viernes 25 recordatorio con la hora por país (13:00) y Kiandra (18:00). El sábado sigue igual.
- Los dolores que salen antes del viernes dicen «El sábado en vivo» en lugar de «Mañana en vivo».
- Academia: se probó «Listo» para cerrar preguntas sin contestar (ADR-430, pedido de Dari) y se revirtió el mismo día (ADR-431): la pregunta se contesta siempre. Nadie la usó mientras estuvo.

### 18/12/2026 · La extensión de Dari reconoce los grupos del taller
- La extensión buscaba la fecha en el nombre del grupo y los grupos se reusan sin fecha («Sab: Clase para Médicos…»): el panel nunca aparecía. Ahora un nombre con «clase para m», «workshop» o «taller» va al taller de la semana.
- «Copiar y abrir» en «Hoy te toca» ya no marca el mensaje como enviado al tocarlo; se tilda a mano o lo marca la extensión.

### 18/12/2026 · Rueda de grupos del workshop (ADR-W603)
- El grupo de nuevos de un taller pasa a ser el de antiguos del siguiente: al guardarlo, o al crearse el taller. El 26/12 quedó con el de nuevos del 19/12 como antiguos.
- La sección vieja de Workshop que vio Dari en la sesión del 17/12 ya no existe (la herramienta es «Workshop de la semana» desde el 12/12): no hubo nada que sacar.

### 18/12/2026 · Work guarda las stories de Instagram (ADR-W604)
- El reloj del motor lee cada 30 minutos las stories publicadas de mario.buhler y guarda sus métricas y la imagen (tabla `instagram_stories`). Base del tablero de stories que pidió Mario en la reunión de Ventas del 17/12.

### 18/12/2026 · Setting carga más rápido (ADR-W605)
- Marketing › Setting: Analizar pasó de 7 a 4 segundos, Cambio de 7 a 2 y Cierre de 3,5 a 2,2. Las cifras no cambian: se dejó de recorrer todas las conversaciones una decena de veces por pedido.
- Segunda pasada (ADR-W606): las palabras clave de los anuncios y las entradas del período también se leen una vez por pedido. Baja la CPU de cada carga; en segundos, dentro del ruido.

### 18/12/2026 · Work deja de preguntar con la pestaña oculta (ADR-W607)
- La lista y el chat del Inbox, las stats, los pendientes, la campanita y el botón de bugs no piden nada si la pestaña de Work está de fondo; al volver se actualizan en el momento. Era más del 85% del trabajo del servidor.
- La campanita se cuenta en 0,1 s (antes 0,4) y el globito de bugs con una consulta, en lugar de traer la lista entera.
### 18/12/2026 · Marketing › Stories (ADR-W608)
- Sección nueva del dock de Marketing con Calendar, Day y Dashboard: métricas de cada story, respuestas contadas en el Inbox, keywords del día y el embudo orgánico (lo que ADR-W464 sacó de Setting).
- La ficha del día une el día con la pieza orgánica de Learnation Marketing (la de Mario): el texto de cada story aparece en el recorrido. Sin elegir, se sugiere la de la keyword (07/12 → «Ganas»).
- Aviso de keywords sin campaña: BEAR, CLASE, ANDREA y CRONOGRAMA no tienen campaña en el Inbox.

### 18/12/2026 · Marlon ve Stories y arma la campaña de cada keyword (ADR-W609)
- La dirección comercial (Marlon) tiene «Stories» en su dock: Marketing › Stories, sin el resto de Marketing.
- En el aviso de keywords sin campaña, cada palabra tiene su botón: abre Inbox › Campañas con la campaña orgánica de historias ya armada. Falta elegir el flujo y guardar.

### 19/12/2026 · Stories: vistas, retención y conversión por keyword (ADR-W610)
- Marketing › Stories › Dashboard muestra las vistas promedio por story, qué parte llega a la última story del día y la conversión de cada keyword (respuestas sobre vistas). El 18/12: 1.476 vistas por story, 32% llega al final, BEAR 2,8%.

### 19/12/2026 · Las tareas de reunión guardan cuándo se hicieron (ADR-W611)
- Al marcar hecha una tarea de reunión (desde el chat o en Leadership) queda la hora. La Academia la muestra en «Hice», la pestaña nueva de Para vos en Ágora.

### 19/12/2026 · Learnation Marketing dentro de Marketing (ADR-W612)
- Marketing › Learnation Marketing abre el sistema de Mario ahí mismo, a pantalla completa y con un solo dock. «Marketing», en la isla izquierda, vuelve a las cifras. Operaciones ya no lo tiene: sus links, el Portal y «copiar link» de un creativo llevan a Marketing.
- Marlon lo ve al lado de Stories.
- Arreglo: al armar anuncios con códigos repetidos, el código ya no repite las versiones al final. Se corrigieron los 47 códigos que habían quedado así.

### 19/12/2026 · Learnation Marketing vuelve a Operaciones (ADR-W613)
- Se deshizo el cambio de ADR-W612: Learnation Marketing sigue en Operaciones, como antes. La creación de anuncios será una herramienta aparte, a definir con mockups.
- Queda el arreglo de los códigos de anuncio que repetían las versiones.

### 19/12/2026 · Extensión: el conteo del Meet suma el mosaico «N más»
- Con mucha gente, Meet junta al resto en un mosaico «24 más» y la extensión lo contaba como una persona (marcaba 1 con 27 en la sala). Ahora ese mosaico suma su número, y se queda con la lectura más alta entre el botón de personas y los mosaicos.
- Extensión 1.0.3; la mínima pasa a 1.0.3, así que el popup le pide a Dari bajar la nueva.

### 19/12/2026 · El vivo del taller sale de la asistencia de Meet (ADR-W614)
- Al terminar el taller, Work arma con las entradas y salidas de Meet la curva exacta, el pico y los conteos del pitch, y los pone en el taller una vez (lo corregido a mano después queda). El equipo se descuenta por nombre.
- Falta que la cuenta de Mario conecte la asistencia de Meet; con eso se recalcula el taller del 19/12.

### 21/12/2026 · Workshop › Funnel: la semana de mensajes del taller en un calendario (ADR-W615)
- Marketing › Workshop › Funnel muestra la semana del taller como Google Calendar: en verde lo que pega Dari en el grupo, en azul lo que sale solo, con el estado de Meta en las plantillas.
- Se arrastra para cambiar día y hora; clic para editar, borrar o activar; «Nuevo» crea un mensaje para Dari o automático (a quien respondió, o una plantilla nueva de Meta a todos, con variables). «Guardar como plantilla» lo deja como el estándar de los próximos talleres.

### 21/12/2026 · Reporte de llamada: pasó por triage o directa (ADR-W616)
- La tarjeta del reporte en Ágora › Reportes suma una marca: «Pasó por triage · quién» o «Directa a closing», con el mismo criterio de Revisar.

### 21/12/2026 · Objeción logística o de miedo en el reporte (ADR-W617)
- Al reportar un «No cerró», el closer elige primero si la objeción es logística o de miedo y después la explica. El tipo queda en la objeción, en la nota de Comunicación y en la tarjeta del reporte en Ágora.

### 21/12/2026 · «Mis agendas» del setter coincide con el dashboard (ADR-W618)
- Contaba todo el rango desde julio de una vez y a Pau le faltaba una agenda de diciembre (Maxino Noel, que tenía filas viejas de junio). Ahora cuenta mes por mes como el dashboard: diciembre da 45 en los dos.

### 21/12/2026 · Ops y Ventas pasa a ser reunión semanal del equipo
- Serie nueva en «🎥 Team Meetings», organizada por team@ (Meet con notas automáticas): lunes de 11:00 a 11:45 (Argentina), desde el 28/12, con Santi, Pau, Eli, Dari y Marlon. Learnito la anuncia en el canal de Ventas.

### 21/12/2026 · Grabación de las llamadas de closing en Reportes y Wins (ADR-W619)
- Andy y Marlon tienen cuenta de la empresa (andres@ y marlon@thelearnation.com); team@ los invita también con ella, y entrando con esa cuenta Meet graba y transcribe la llamada.
- Las tarjetas de Reportes y de Wins en Ágora llevan «Grabación» y «Transcripción»: abren la de esa llamada apenas Gemini la deja.

### 21/12/2026 · Workshop: Funnel y Nuevo taller en modal, historial dentro del Funnel (ADR-W620)
- Workshop queda con Dashboard y Leads; tres íconos al lado abren Nuevo taller, el Funnel y el Broadcast de WhatsApp. Se sacó la pestaña Broadcasts.
- El Funnel abre como modal, con los controles en la fila del título. Elige también talleres pasados: se ven en solo lectura con cuánto llegó, se leyó y se respondió cada envío, y la hora en que Dari pegó cada mensaje.
- Bloques de un color con marcas de a quién van, pilas cuando hay 3 o más a la misma hora, el día del taller más ancho.
- Nuevo taller crea el Meet en Google Calendar con el título que se elija, y el grupo de antiguos se toma de un taller anterior.

### 21/12/2026 · «No terminó de agendar» etiqueta al setter (ADR-W621)
- El aviso de un lead que no terminó de agendar etiqueta a su setter para que le escriba enseguida; si vino del workshop o no tiene setter, a Dari como antes.

### 21/12/2026 · Marketing › Producción: Learnation Marketing en Work, con Publicación (ADR-W622)
- En el Portal, Marketing se abre en Análisis (lo de siempre) o Producción. Producción tiene en el dock Guiones, Grabación (con teleprompter), Edición (rondas y revisión de cada video) y Publicación.
- Publicación arma los anuncios en Meta: campaña, conjuntos con su keyword y anuncios; los videos se suben solos desde Drive, ya no a mano. También marca lo orgánico como publicado.
- Las keywords se eligen o se crean desde Producción y quedan respondiendo en el Inbox; al publicar, cada anuncio queda con su keyword y su embudo, sin adivinar.
- Lista los anuncios hechos en el Administrador de anuncios para crearles su contraparte.
- Arreglo: el puente de Drive perdía el link de cada archivo.
- Falta cargar en Railway el token de Meta con permiso para crear anuncios (`META_ADS_WRITE_TOKEN`).

### 21/12/2026 · «Escribirle» con las plantillas de cada paso (Academia ADR-438)
- `GET /whatsapp/plantillas` (Academia) acepta `link`: las plantillas `paso_*` del +55 que llevan link se pueden mandar a mano desde «Escribirle».

### 21/12/2026 · Notas internas del Inbox: llegan a quien corresponde (Ops y Ventas, t9)
- La ficha del lead encuentra la conversación del Inbox por la agenda (su enlace directo o el Instagram del formulario) y no solo por el Instagram del cliente. Las notas y marcas de Pau en leads que escribieron otro usuario en el formulario no aparecían (3 agendas en 3 semanas: ahora muestran 11, 6 y 5 notas).
- Las menciones con @ toman el nombre completo o el primer nombre si es único: «@Marlon» y «@Dari» ya avisan (antes solo funcionaban los usuarios de una palabra). «@Mario» es ambiguo y pide el completo.
- Al guardar una nota se ve a quién le llegó; si no le avisó a nadie, lo dice.

### 21/12/2026 · Publicación en Meta funcionando desde Work
- App nueva «Learnation Ads» (negocio Mario Bühler Aprendizaje, publicada, solo anuncios) y token de escritura cargado en Railway. Antes Work tenía solo el de lectura y no podía crear nada.
- Arreglo: los conjuntos con presupuesto propio salen con puja «menor costo sin tope» (Meta los rechazaba).
- Probado en la cuenta real: campaña, conjunto y anuncio en pausa (borrados después) y la subida de un video de Drive a Meta.

### 21/12/2026 · Los audios de WhatsApp suenan en todos los navegadores (Ops y Ventas, t8)
- WhatsApp manda los audios en ogg/opus, que Safari (Mac y iPhone) no reproduce: Work ahora los pasa a MP3 al servirlos al chat (ffmpeg, queda en memoria). Era el audio de María Angélica Fernández a Pau.
- Si el navegador no puede abrir un archivo, el chat ofrece bajarlo; antes decía «Meta ya no tiene este archivo», aunque Meta sí lo tenía.

### 21/12/2026 · Inbox › Confirmaciones: las llamadas de Dari con su WhatsApp al lado (ADR-W623)
- Sección nueva del Inbox para triage y admin: las llamadas de hoy, de mañana y las que ya pasaron sin reporte, por hora, con el closer, la etapa y el último mensaje.
- Al tocar una: la conversación de WhatsApp del número de ventas (o «Escribirle por WhatsApp» si todavía no hay) y, al costado, la confirmación de la ficha con la etapa, el resultado con motivo y las dos notas.
- Los recordatorios de 24 h y 1 h antes dicen si salieron o cuándo salen, y se pueden apagar en una llamada.
- «Ya pasaron» se mudó del tablero de Confirmar a esta sección; en Confirmar queda el link.

### 22/12/2026 · Marketing › Setting › Analysis: «Ya la apagué» en cada palabra
- Botón ⏻ al pasar por la fila de una palabra activa: la fila se va al instante y Work le relee a Meta el estado de sus anuncios activos (`POST /marketing/anuncios/meta/apagada`, `meta_ads_service.releer_clave`), sin esperar la sincronización.
- Si Meta todavía ve algún anuncio activo (quedó una campaña o un conjunto prendido), la fila vuelve y un aviso dice cuál. En «Todas», la palabra queda como Pausada.
- Corrección: en Setting una palabra cuenta como activa solo por sus anuncios de Setting; los de Workshop con la misma palabra (EMIGRAR, USMLE) la hacían volver después de apagarla. El botón ⏻ queda siempre a la vista.
- Marketing se pone al día con Meta solo al volver a la pestaña de Work desde cualquier otra (antes, solo si Meta se había abierto desde un enlace de Work), a lo sumo cada 30 s, y cada 3 minutos mientras está a la vista: lo que se apaga en Meta sale de «Activas» sin tocar nada. Las corridas solas recargan la vista solo si algo cambió.

### 22/12/2026 · Workshop: la ventanita de la extensión ya no pide los grupos por conjunto, y corregir el grupo de un taller arrastra al siguiente
- La ventanita de la extensión «Work» listaba como faltantes los seis grupos por conjunto de anuncios, que son opcionales (ADR-W595); Dari los abría y seguían ahí. Ya no los lista (`extension_service.estado`).
- Al cambiar el link del grupo nuevo de un taller, el siguiente toma el nuevo como grupo de antiguos también si tenía el viejo, no solo si estaba vacío (`workshop_agenda_service._pasar_a_antiguos`).
- Datos: el taller del 26/12 tenía pegado el mismo grupo que el del 19/12, y por eso los que se anotaban entraban al grupo viejo. Se vació ese link (y el de antiguos del 02/01, que lo había copiado) para que a Dari le aparezca «Pegar el link del grupo nuevo»; mientras tanto las landings siguen mandando al del 19/12.

### 22/12/2026 · Marketing › Stories: «Nueva keyword» con el flujo estándar de historias (ADR-W624)
- En el panel Keywords del Calendar, «Nueva» declara la palabra de las stories antes de publicarlas: crea la campaña solo de historias por 24 h, con sus variantes y el reparto de la última, y el flujo estándar (saludo, link del recurso y pregunta del examen) o uno que ya corre.

### 22/12/2026 · Flujos: el seguimiento del perfil sale sin botones (Ops y Ventas, t5; ADR-W625)
- El motor trata como seguimiento a un mensaje sin botones al que se llega por el «si no contesta» de una pregunta con botones: espera y acepta los botones de esa pregunta, tocados o escritos.
- Datos: «No te olvides de decirme tu perfil…» de Lead Magnet y Direct Sale queda sin botones (versión nueva de cada flujo, publicada después del deploy).

### 22/12/2026 · Embudos: lista de pasos y la charla del lead en lugar del lienzo (ADR-W626)
- Inbox › Embudos muestra los pasos del flujo en una lista por etapa (con cuántos lo recibieron y dónde se cae más), el editor del paso elegido al centro y, a la derecha, la charla como la ve el lead. Se sacó el lienzo de cajas. Entrega 1 del mockup flujos v4.
### 22/12/2026 · Learnito vuelve a leer las reuniones: el alias de Mario ya no se comparte en cada vuelta
- Al compartir la nota y la grabación con el equipo (ADR-W602), mario@thelearnation.com se agregaba en cada lectura: Google lo guarda como mario@neurocogniciones.com, así que nunca aparecía y se reintentaba. Cada intento cambiaba la fecha del Doc y Learnito, que espera 30 minutos con el Doc quieto, no leía las reuniones (Edu: Estrategia y Estrategia del 21/12 quedaron sin leer).
- Ahora un email que Google guarda con otro (el mismo id de permiso) o que no tiene cuenta queda en `sin_compartir` y no se reintenta.
- Las dos reuniones del 21/12 se leyeron a mano: tareas 403 a 423 en Leadership y sus tarjetas en el chat.

### 22/12/2026 · Embudos, entrega 2: textos del bot en el paso y palabras por grupo (ADR-W627)
- Al elegir un paso del bot, sus textos (con variantes y seguimientos) se editan ahí mismo y se publican con «Publicar como vN».
- El disparador muestra las palabras en «Anuncios y comentarios» y en «Historias».

### 22/12/2026 · Flujos: variantes A/B de un mensaje (ADR-W628)
- En Embudos, un paso del bot puede tener variantes B y C del texto con su porcentaje. El motor reparte por persona (siempre la misma variante para la misma persona) y cada variante muestra a cuántos les llegó y cuántos contestaron en 24 h.
### 22/12/2026 · Recordatorios de la llamada: plantillas aprobadas y primero por Instagram (ADR-W629)
- Se crearon en Meta las plantillas `recordatorio_llamada_24h` y `recordatorio_llamada_1h` (Utilidad, firma Darian) y quedaron aprobadas.
- Los recordatorios de 24 h y 1 h salen por Instagram si la ventana de 24 h está abierta y, si no, por WhatsApp con esas plantillas. El panel de Agenda muestra y deja editar el texto de Instagram.
- El interruptor general sigue apagado.
### 22/12/2026 · Comparativas: los inactivos cuentan en los períodos en que trabajaron
- El panel comparativo de ventas suma a closers y setters marcados inactivos (caso Jean Carlo/Giancarlo) cuando tienen agendas, ventas o cash en el período elegido; antes desaparecían de todos los meses.
- Un inactivo sin actividad en el período no ocupa fila.

### 22/12/2026 · Embudos: eventos especiales «Fuera del camino» (ADR-W630)
- Al final de la lista de pasos, Canceló la llamada, Reprogramó, Pagó y Pide que no le escriban más, cada uno con lo que hace, su interruptor y su mensaje. Pagó y la baja arrancan prendidos: cortan el bot y los seguimientos automáticos (la baja, además, avisa al setter). Canceló y Reprogramó, que le escriben al lead, arrancan apagados.
- Arreglo: lo automático de Agenda ahora da por cerrada una llamada cancelada o reagendada en Confirmación (`closer_result`).
### 22/12/2026 · Guías: la tarjeta ya no queda tapada por la ventana del paso
- Cuando un paso de una guía abría una ventana de herramientas o un menú, la ventana quedaba encima de la guía: se oía la voz sin tarjeta ni foco y no se podía avanzar (Mario quedó en el paso 2 de 24 de «Workshop de la semana»). Ahora la guía vuelve arriba cada vez que algo se abre en la capa superior, y así llega al último paso y deja de figurar pendiente.

### 22/12/2026 · La extensión se baja sin sesión de Work, y el reparto de leads pasa a 70/30
- «Bajá la versión nueva» de la extensión abría `/api/ext/descargar`, que pedía la sesión de Work; en el perfil de Chrome de la extensión Dari no la tenía y veía «Unauthorized». Ahora `/config` da el link firmado (un día) con quién lo pidió, y la descarga sale con ese link o con la sesión. Anda con la versión que ya tiene instalada.
- Pau quedó sin luz (pedido en el Ágora): en las 15 campañas el reparto pasó de 50/50 a 70 Eli / 30 Pau. Vuelve a 50/50 cuando avise que volvió.
### 22/12/2026 · Inbox: buscar dentro de un mes (ADR-W631)
- Al buscar en Conversaciones aparece un selector de mes: con «#texto» muestra solo lo que el equipo escribió ese mes (por ejemplo, los links de agenda mandados en diciembre).

### 23/12/2026 · Wins con el mes y Mario; lo que dejó el closer en Onboarding (ADR-W632)
- La tarjeta de Ventas del Ágora suma el acumulado del mes contra el mes anterior hasta el mismo día y hora, y el ranking del mes con lo de hoy al lado. Mario aparece en el ranking.
- Al dar el acceso a la Academia, Work manda lo que vendió el closer (lo sumado en Elite Learners, lo cobrado y las cuotas) para la tarjeta «Estudiante nuevo» de Onboarding.

### 23/12/2026 · Wins en neto, con todos los que vendieron, y día por día (ADR-W633)
- La tarjeta de Ventas del Ágora muestra lo que queda después de las pasarelas, no el bruto.
- El ranking suma a todos los que vendieron y siguen en el equipo (también low ticket); quien ya no está no aparece.
- Work da las ventas de cada día para el calendario de la tarjeta (hoy, ayer, antes de ayer, la semana).

### 23/12/2026 · Producción con la estructura que diseñó Mario (ADR-W634)
- El dock tiene dos etapas: 01 Producción (Copywriting, Grabación, Edición) y 02 Publicación (Montaje, Testeo, Escalado, Apagado, Orgánico, Por fuera).
- Los creativos se ven en una tabla y cada uno se abre en una hoja con el guion completo, Hook → Body → CTA; se puede minimizar al dock.
- Montaje ordena los anuncios por campaña y conjunto, avisa qué falta y cuánto gastan por día, y pide confirmación antes de publicar.
- Lo creado en pausa ya no desaparece: queda en Montaje con «Activar». Si una publicación se corta a la mitad, al reintentar se prende bien la campaña y lo ya creado conserva su keyword.

### 23/12/2026 · Learnation Marketing: el Body del guion muestra su texto
- Dos funciones se llamaban `conVariantes`: la del precio de edición pisaba a la que arma el texto, y el Body del guion (y lo copiado) salía «false». La del precio pasa a `tieneVariantes`. Igual con `iniciales`: la del perfil pasa a `inicialesPerfil` (el avatar mostraba «?»). Publicado también en el artifact.

### 23/12/2026 · Setting: CEREBRO y CEREBROS con su funnel (ADR-W635)
- CEREBROS ya no sale «Sin funnel» y CEREBRO deja de decir 30-45: los dos muestran Lead magnet · 25-40, la edad de sus conjuntos.
- Cuando el nombre de la campaña de Meta no dice el funnel (como ROAS MAX), se toma de la campaña del Inbox que tiene la palabra.

### 23/12/2026 · Bugs reportados: Inbox trabado, orden de «#link» y dashboard de setting (#54–#57, ADR-W636)
- Inbox: elegir una etapa con miles de chats (Conexión) ya no traba la página; se traen solo los del setter elegido y las filas se dibujan a medida que se baja.
- Buscar «#link» ordena por la fecha en que se mandó, del último al primero, y muestra esa fecha.
- Mis datos: el embudo suma Dolor y Ofertas, las esquinas ya no cortan el texto y usa todo el ancho.
- Comparar muestra también las cantidades en las tasas, los entrantes y los seguimientos.
- #53 (llamadas de Marlon fuera de su calendario) se cierra: lo había arreglado ADR-W566 el 12/12.

### 23/12/2026 · Producción: igual al artifact de Mario, colores rotos y métricas de Meta en cero (ADR-W637)
- Testeo, Escalado y Apagado vuelven a mostrar el gasto: Meta había sacado la forma en que se le pedían los anuncios.
- Las ventanas, los menús y la hoja ya no se ven transparentes, en claro ni en oscuro.
- La tabla suma íconos, banderas, columnas por criterio y un engranaje para configurarla; la hoja se puede ver flotante, al costado o completa.
- Montaje: campañas cerradas con presupuesto, público y ubicaciones a la vista, y el Resumen en un panel.
- Cada conjunto se publica con su propia configuración (antes se usaba la de la campaña).
- Métricas: Workshop y Setting separados, más períodos, comparación, filtros y el guion de cada creativo con su costo y retención.

### 24/12/2026 · Marketing: de Análisis a Producción con un botón
- Al lado del título, Análisis tiene un botón «Producción» y Producción uno «Análisis»: ya no hay que volver al Portal (pedido de Mario, reunión Marketing del 23/12). Cada uno lo ve solo si puede entrar a la otra parte.

### 24/12/2026 · Inbox: el link de agenda de noche, listo y apagado (ADR-W638)
- Si el setter ya cerró y el lead contesta que sí a la llamada, el bot puede mandarle el link del setter y pasar la conversación a Link (acordado en Ops y Ventas del 14/12). Sale entre las 21 y las 9, con un texto fijo y solo si la aceptación es clara.
- Queda apagado hasta prender `IG_LINK_NOCTURNO` (`ensayo` o `real`) en Railway.

### 24/12/2026 · Finanzas: diciembre cargado y una conciliación que llega resuelta (ADR-W639)
- Diciembre no traía cobros porque «Bancos» entra solo subiendo CSV. Ahora Work puede pedirle los cobros a Stripe y a Hotmart cada 15 minutos; queda apagado hasta cargar `STRIPE_API_KEY`, `HOTMART_CLIENT_ID` y `HOTMART_CLIENT_SECRET` en Railway.
- PayPal se carga a mano en «Agregar pago», con su comisión.
- Diferencias junta sola lo que antes se resolvía a mano: quien pagó con otro correo, la venta reportada por otra plataforma, un pago que cubre varias ventas y las diferencias de hasta 7 % por cambio de moneda. Todo se deshace con «No es este cobro».

### 24/12/2026 · Payroll: Andrés Aguilar, el 5 % de Marlon sobre todas las ventas y «A pagar» sin los que no cobran (ADR-W640)
- Andrés Aguilar figura como closer, sin sueldo base.
- Desde diciembre Marlon cobra su 5 % de todas las ventas que no cerró él, y triage su 5 % de lo que pasó por triage lo cierre quien lo cierre.
- «A pagar» muestra solo a quien hay que pagarle.

### 24/12/2026 · Guías: tablero del equipo y asignación por persona (ADR-W641)
- Herramientas › Guías suma la pestaña «Equipo» (dirección comercial, admin y operador): quién vio cada guía, cuándo y quién la debe. Al tocar una celda se asigna, se quita, se pide que la vea de nuevo o se le recuerda por Ágora.
- Las guías ya no llevan emoji, y en el editor se pueden elegir también los roles Fulfillment y Workshop.

### 24/12/2026 · Diferencias: la ventana «Accionar» más Learnation (ADR-W642)
- Equipo y Bancos van unidos por un puente que dice cuánto los separa, o se corta si falta un lado.
- Los datos son chips y cada decisión una tecla con ícono; la sugerida lleva la chispa. Lo que pasa al elegirla y el botón van juntos, y el botón nombra la acción.
- «Saltar» está arriba, al lado de la posición.

### 24/12/2026 · Profit: «Summary» y «Comprometido» (ADR-W643)
- La pestaña «Profit» ahora es «Summary»: la barra de Disponible ya no corta a Stripe y cada cuenta se puede tocar para ver su parte y de qué está hecha.
- «Mes actual» pasa a ser «Comprometido»: payroll primero y después los compromisos cargados a mano, en el orden en que se pagan, editables en el lugar. Cada fila dice cuánto queda después de pagarla.
- Desde diciembre los compromisos por defecto son anuncios del mes que viene, anuncios del mes, Claude y extras de software.

### 24/12/2026 · Agenda: el primer WhatsApp de Dari puede salir solo, apagado (ADR-W644)
- A los 5 minutos de agendar con triage, el lead recibe la plantilla de confirmación desde el número de ventas y su respuesta cae en Inbox › Confirmaciones (Sales Team del 19/12).
- Se prende en Embudos › Conversión › Agenda › «Primer mensaje de Dari», aparte del resto de los avisos automáticos.

### 24/12/2026 · Profit: «Proyector» (ADR-W645)
- Pestaña nueva en Profit: cuánto Profit queda a fin de mes si entran $1.000 a $5.000 más (u otro monto), con Disponible y Comprometido como están.
- A cada cobro se le restan closing (15 %) y setting (8 %); los porcentajes se cambian ahí mismo y quedan guardados en el navegador.

### 24/12/2026 · Simulador de Profit en filas (ADR-W646)
- Los escenarios van uno debajo del otro: en cada fila se marcan ingresos y anuncios y se ve la barra de gastos y el Profit.
- «Configurar» cambia comisiones, sueldos fijos y gastos para todos; cada fila puede tener su propia configuración y volver a la común.

### 24/12/2026 · Simulador de Profit en neto (ADR-W647)
- Los ingresos del simulador son netos (el mes real coincide con lo cobrado del mes) y los anuncios del mes real son solo los de ese mes.
- Ingresos y anuncios se cargan con − y +, separador de miles y deslizador; la barra de cada escenario va a todo el ancho con sus montos.
- La configuración se ve entera en pantalla: montos fijos arriba y una tarjeta por rol.

### 24/12/2026 · Inactividad: los días sin setters (ADR-W648)
- Interruptor «Inactividad» en Inbox › Campañas. Prendida, todas las palabras clave invitan a la clase del sábado y mandan el grupo de WhatsApp; apagada, vuelven los mensajes de siempre.
- Cada flujo tiene su gemelo «· Inactividad», que se edita como cualquier otro. Quien ya estaba conversando termina con los mensajes con los que empezó.
- `scripts/inactividad_flujos.py` arma los gemelos y prueba cada palabra y cada rama sin mandar nada.

### 26/12/2026 · El estado de la inactividad, visible desde claude.ai (ADR-W648)
- El conector «Learnation Work» suma `estado_inactividad`, de solo lectura: dice si el Inbox contesta con los mensajes de siempre o con los de inactividad. Lo usa el artifact «Automatizaciones de respuesta».

### 26/12/2026 · Workshops en hora de Brasil (ADR-W649)
- Crear, programar y editar talleres, «Workshop de la semana» y el broadcast del taller usan la hora de Brasil para todos, y la pantalla lo dice. Antes dependía de la compu: Dari los cargaba en hora de Venezuela.
- Los talleres ya cargados no se mueven, y lo que reciben los leads no cambia.

### 26/12/2026 · Workshop de la semana: la hora de Mario y la de Dari con bandera
- Arriba de la ventana, la hora del taller va con la bandera de Brasil (Mario, la principal, en grande) y al lado la de Venezuela (Dari). Lo mismo al editar este taller o el siguiente, y cambia mientras se escribe.
- Datos en producción: el taller del 26/12 pasó de las 13:30 a las 14:30 de Brasil, y la landing lo toma sola.

### 26/12/2026 · Workshop de la semana: el tablero de la clase (ADR-W650)
- Arriba se ve cuánto falta, qué mensaje toca y cuántas personas hay en la sala, leído de Meet mientras la clase está abierta.
- Avisa si un mensaje que falta no tiene texto o dice una hora que no es la de la clase. `{horas}` pone sola la hora de cada país.
- Los mensajes van en una línea de tiempo con la marca de la hora actual; al lado, el que toca, como se ve en WhatsApp. Se edita ahí, solo para esta clase o también para las que vienen.
- Los links de la clase quedan a mano y los broadcasts muestran cuántos llegaron, se leyeron y respondieron.

### 26/12/2026 · Workshop: se guarda quién estuvo en cada clase (ADR-W651)
- Al terminar cada clase queda guardado cada asistente: su nombre, cuándo entró y salió, y cuántos minutos estuvo. Se reconoce a quien vuelve con la misma cuenta de Google.
- Las clases del 5, 12 y 19/12 se completan solas con lo que Meet todavía guarda. No da mail ni teléfono.

### 26/12/2026 · Workshop de la semana: pestaña «En vivo» (ADR-W652)
- Muestra quién está en la clase y desde cuándo, la curva contra la clase anterior, los turnos libres de los closers y quién agendó.
- El pitch se marca desde ahí y se puede corregir. Al terminar queda la lista de quienes lo vieron y no agendaron.
- Cada asistente se puede unir con su ficha: el sistema sugiere por nombre y una persona confirma. Queda para las próximas clases.

### 26/12/2026 · Extensión «Work» 1.1.0: la lista completa del grupo (ADR-W653)
- En el panel del grupo nuevo hay un botón para leer a todos los miembros y guardar sus números. Dice cuántos quedaron sin número y por qué.
- «Workshop de la semana» y la extensión avisan si un grupo no está vinculado, si faltan sus números o si la lista es vieja el día de la clase.
- Hay que bajar la versión nueva: el tablero lo avisa.
- **26/12/2026 — Lista de la campaña de workshops (ADR-W654):** el descarte «clientes» toma solo a los que compraron, no a todos los que tienen ficha. Entra a «Lista antiguos» todo el grupo del taller, también los que agendaron, y se suman los números que se lean hasta 7 días después. «Desuscribirme» y el bloqueo de marketing desde WhatsApp cuentan como baja.
- **26/12/2026 — Invitación al taller en un solo día (ADR-W655):** se elige una fecha y sale toda la lista, primero unas 100 y el resto una hora después si no hubo problemas. El tope del número pasa de 250 a 2.000 personas por día.
- **26/12/2026 — Confirmaciones desde el chat (ADR-W656):** en Inbox › Confirmaciones cada mensaje del lead se puede marcar como confirmación o anotar para la llamada, y la nota del chat elige en qué hilo de la ficha va. «Contactado» ya no se marca a mano: se pone solo al escribirle desde Work. Las notas del WhatsApp de ventas ahora se ven en la ficha del lead.
- **26/12/2026 — Workshop en la pantalla de Dari (ADR-W657):** es una sección de su barra, sin abrir una ventana. Los broadcasts muestran cuántos se anotaron y cuántos se dieron de baja, e incluyen la invitación de la campaña.
- **26/12/2026 — Primer mensaje de Dari, con su texto:** el envío automático de confirmación (ADR-W644, sigue apagado) usa la plantilla `confirmacion_dari`, con las palabras que ella pasó y ya aprobada por Meta. Falta que Dari confirme que contesta desde Confirmaciones para prenderlo.
- **26/12/2026 — Guías 2.0, fase 1 (ADR-W658):** la API ya distingue guías críticas (3 días, se abren solas) y normales (7 días, solo avisan), guarda la práctica y su evaluación, y mide uso e impacto. Las guías que existían siguen igual. Falta la pantalla.
- **26/12/2026 — La próxima clase en el inicio de Dari (ADR-W659):** arriba de Confirmar ve cuánto falta, qué le toca hacer y si hay algo por corregir. En Broadcasts vuelve la columna «Respondieron», que se había perdido con W657.
- **26/12/2026 — Guías 2.0, fase 2 (ADR-W660):** una guía se puede practicar en la pantalla real con leads de ejemplo: primero con ayuda, después solo, y Work revisa cómo quedó. En Equipo, tocar una guía muestra si se usa, si se entendió y si cambió algo. El editor permite elegir importancia, práctica y medida, y un retoque ya no se la vuelve a pedir a todos. Falta cargar la primera guía.
- **26/12/2026 — Confirmar y Llamadas se leen con tema claro:** los teléfonos, los títulos de columna, las vistas y el riel derecho quedaban en blanco sobre fondo claro. En oscuro y sin tema elegido se ve igual que antes. Los colores claros salen de `--cl-tinta` y `--cl-texto` ([puente.css](../../frontend/src/temas/puente.css)).
- **26/12/2026 — Guía «Confirmá tus llamadas desde el Inbox»:** cargada en producción con 5 misiones y 15 pasos, archivada hasta probarla. Es para triage, crítica, y mide en cuántas llamadas se le escribió al lead desde Work.
- **26/12/2026 — Práctica de las guías, primera prueba en pantalla:** en Inbox › Confirmaciones, Reprogramar mostraba las horas cortadas a la derecha y «No show» no entraba en su botón; ahora entran en la columna (también con leads reales). La guía trae a la vista lo que resalta, cierra Ágora y minimiza las ventanas al empezar, y su tarjeta ya no achica el Inbox.
- **26/12/2026 — Seguir de los closers se lee con tema claro:** pestañas, tablas de cobros y seguimientos, filtro y riel. En oscuro y sin tema elegido se ve igual que antes ([seguimientos-v7.css](../../frontend/src/pages/closer/components/seguimientos-v7.css)).
- **26/12/2026 — Confirmaciones arranca en la lista y el chat:** se sacó la cabecera (título, «Motor encendido» y la cuenta de Instagram), que a triage no le sirve. En Reprogramar, al elegir el día se ven las horas, y al elegir la hora, «Siguiente», sin tener que bajar. En la práctica, lo resaltado ya no se sale de la columna.
- **26/12/2026 — Guía «Confirmá tus llamadas desde el Inbox» activada para triage:** probada completa en pantalla (con ayuda, sola, repetir lo que falla y aprobar) sin que ningún pedido de escritura saliera al servidor. Vence el 29/12; a los 14 días de aprobarla se compara si se escribe más desde Work.
- **26/12/2026 — Reglas de trabajo:** `workflow.md` y `ui.md` suman lo aprendido con Santi (no repetir trabajo, entender la intención, resolver el problema completo, investigar y mirar el producto final). «Dale» llega hasta publicar: se quitan las confirmaciones intermedias.
- **26/12/2026 — Reglas de trabajo, segunda tanda:** recorrer como la persona lo que se usa paso a paso, mostrar solo lo que cada quien usa, no pedir que marquen lo que siempre pasa, llevar entre roles lo que ya funciona y contar las fases en una línea. `workflow.md` §5 suma proponer reglas al cerrar cada tarea y cuándo pasan a ser una skill.
- **26/12/2026 — Regla de riesgo alto:** `workflow.md` §2 pide avisar el riesgo antes de ejecutar, hacer una copia de la base si toca datos, dejar escrito cómo volver atrás y observar un tiempo lo que afecta a clientes. La misma regla está en la Academia (`AGENTS.md` §1.7), donde decía que se probaba en local.

### 26/12/2026 · Workshop: toda la herramienta en hora de Brasil (ADR-W661)
- Publicar, programar y cerrar la grabación de un taller usa la hora de Brasil; antes mezclaba la de la compu con la del perfil y podía abrir corrida ([formato.js](../../frontend/src/pages/admin/workshop/talleres/formato.js), [workshop.py](../../app/api/workshop.py)).
- Agendas, registros, tráfico y landing de la grabación cortan el día y muestran las horas en Brasil, los mire quien los mire ([workshop_landing.py](../../app/api/workshop_landing.py), [agendaTaller.js](../../frontend/src/pages/admin/workshop/agendaTaller.js)).
- Al revisarlo publicado: el formulario del taller y la ayuda de Tráfico ya no dicen «la tuya» ni «hora de La Paz», y las fechas cortas vuelven a llevar el cero (08/10) ([WorkshopFormModal.jsx](../../frontend/src/pages/admin/workshop/components/WorkshopFormModal.jsx)).
- **26/12/2026 — Dos skills y la regla para mejorarlas:** `armar-guia` (decidir, escribir, cargar archivada, recorrer y activar una guía) y `consultar-agora` (leer el chat del equipo, solo lectura, sin directas ni hilos de alumnos). `workflow.md` §5 pide sumar cada corrección a la skill del trabajo en la misma tarea.
- **26/12/2026 — Guía de seguimientos con práctica (ADR-W662):** los setters practican en Inbox › Conversaciones con leads de ejemplo: a quién le toca, dentro y fuera de las 24 h, y dejarlo programado. En Equipo se mide a cuántos leads de Conexión en adelante se siguió. La skill `armar-guia` suma dos controles antes de escribir una guía.
- **26/12/2026 — Workshop: medir el link de crear evento (ADR-W663):** Work recibe las visitas de `/crear-evento/` y los clics en «Agendar en mi calendario», y Dari los ve por clase en Broadcasts. Empieza a contar cuando se publique el cambio en esa página ([workshop_mensajes_service.py](../../app/services/workshop_mensajes_service.py), [Broadcasts.jsx](../../frontend/src/ventanas/herramientas/workshopDari/Broadcasts.jsx)).

### 26/12/2026 · Inbox y guías: arreglos encontrados al probar la guía de seguimientos
- Una pestaña con una guía abierta ya no se recarga sola por un deploy: cortaba la práctica en medio de la evaluación ([versionNueva.js](../../frontend/src/sesion/versionNueva.js)).
- En la lista de conversaciones, el contador de seguimientos y su reloj se ven enteros y no aparece una barra horizontal al pasar el mouse ([lista.css](../../frontend/src/pages/inbox/conversaciones/lista.css)).
- El aviso de lista vacía, sin emoji ([Conversaciones.jsx](../../frontend/src/pages/inbox/Conversaciones.jsx)).
- Guía «Que nadie quede sin seguimiento» activa para setters (vence el 02/01/2027); la anterior, «Seguimientos: usarlos y ajustarlos», quedó archivada. Punto de partida de los últimos 14 días: Pau y Eli siguieron al 66 % de sus leads en silencio de Conexión en adelante; meta 85 %.

### 26/12/2026 · Guía de Workshop con la pantalla nueva
- «La clase de cada semana, de punta a punta» para triage: 12 pasos sobre la pantalla de hoy (inicio, mensajes, En vivo, Broadcasts y la extensión). Reemplaza a «Workshop de la semana y la extensión», que hablaba de botones que ya no existen y quedó archivada.
- Mirar una guía simulando a alguien ya no se la marca como vista a esa persona ([guias.py](../../app/api/guias.py), [GuiasContext.jsx](../../frontend/src/guias/GuiasContext.jsx)).

### 26/12/2026 · Workshop: links activos a la vista y pantalla completa real (ADR-W664)
- En Workshop se ven siempre los cuatro links de la clase, enteros y con su estado: si el grupo es el que reciben hoy las landings, o qué falta. También en el inicio de Dari ([LinksActivos.jsx](../../frontend/src/ventanas/herramientas/workshopDari/LinksActivos.jsx)).
- Al agrandar cualquier ventana ocupa toda la pantalla, dock incluido, y Escape la vuelve a su tamaño ([Ventana.jsx](../../frontend/src/ventanas/Ventana.jsx)).

### 26/12/2026 · El Inbox en el dock de triage (ADR-W665)
- Dari tiene Inbox al lado de Confirmar, con Confirmaciones y Conversaciones, sin salir de su espacio ([InboxTriage.jsx](../../frontend/src/pages/inbox/InboxTriage.jsx)).

### 26/12/2026 · Workshop: broadcasts editables, mensaje nuevo y arreglos de la sesión con Dari y Mario (ADR-W666)
- Broadcasts suma Recordatorios, Invitación a la lista y Plantillas ([EditarBroadcasts.jsx](../../frontend/src/ventanas/herramientas/workshopDari/EditarBroadcasts.jsx), [Broadcasts.jsx](../../frontend/src/ventanas/herramientas/workshopDari/Broadcasts.jsx)).
- «Nuevo mensaje» para el grupo ([NuevoMensaje.jsx](../../frontend/src/ventanas/herramientas/workshopDari/NuevoMensaje.jsx), [workshop_dari.py](../../app/api/workshop_dari.py)).
- La sección baja hasta el final, el grupo que falta va en rojo y el aviso de vincular dice de qué clase habla ([tablero.css](../../frontend/src/ventanas/herramientas/workshopDari/tablero.css), [Avisos.jsx](../../frontend/src/ventanas/herramientas/workshopDari/Avisos.jsx)). Sale la pestaña Números.
- En Confirmaciones, «Canceló» desde el mensaje del lead ([AccionesMensaje.jsx](../../frontend/src/pages/inbox/confirmaciones/AccionesMensaje.jsx)).

### 27/12/2026 · Agendamiento: Stats nueva, lista de Agendas y aviso en vivo (ADR-W667)
- Stats muestra el período elegido, los segmentos Alfa/A/B/C/D, closing y triage, todo el equipo junto, la procedencia con cada setter y un gráfico configurable ([Stats.jsx](../../frontend/src/pages/agendas_v2/secciones/stats/Stats.jsx), [estadisticas.py](../../app/agendas_v2/estadisticas.py)). Las sesiones Momentum de alumnos ya no cuentan.
- Agendas es una sección del dock: todas en una tabla que se ordena, se filtra y abre la ficha ([Agendas.jsx](../../frontend/src/pages/agendas_v2/secciones/agendas/Agendas.jsx)).
- Cuando alguien agenda, aparece un aviso adentro de la app con quién y cuándo ([avisoAgendas.js](../../frontend/src/pages/agendas_v2/ui/avisoAgendas.js)).
- Los tooltips largos ya no se salen de la pantalla ([Notify.jsx](../../frontend/src/components/standard/Notify.jsx)).

### 27/12/2026 · Agendamiento: configuración del evento a lo ancho y cupos reales por persona (ADR-W668)
- La tarjeta Equipo muestra a closers y triage con los cupos libres de cada día que ofrece el link, y sus horarios al tocarlos ([Equipo.jsx](../../frontend/src/pages/agendas_v2/secciones/eventos/Equipo.jsx), [cupos.js](../../frontend/src/pages/agendas_v2/secciones/eventos/cupos.js)). Antes miraba la semana calendario y daba 0.
- «Gracias Workshop» se llama «Thank you page agenda» y viene puesta en los eventos nuevos.

### 27/12/2026 · Cash Protocol e Installments Protocol (ADR-W669)
- Dos bandejas nuevas con link propio, `/cash-protocol` (agendas que no cerraron) e `/installments-protocol` (cuotas vencidas de los últimos 4 meses): riel de etapas, tabla que se ordena, agrupa y filtra, pasos en lote y ficha de la persona al abrirla ([ProtocoloPage.jsx](../../frontend/src/pages/protocolo/ProtocoloPage.jsx), [Bandeja.jsx](../../frontend/src/pages/protocolo/Bandeja.jsx), [PanelPersona.jsx](../../frontend/src/pages/protocolo/PanelPersona.jsx)).
- El protocolo (contacto, seguimientos, propuesta, mensual, apagar con motivo) se guarda como eventos y se puede deshacer ([protocolo_casos.py](../../app/services/protocolo_casos.py), [protocolo_fuentes.py](../../app/services/protocolo_fuentes.py), [protocolo.py](../../app/api/protocolo.py)). Sin migración.
- Agendar la call con Thalamus desde la bandeja ([Agendar.jsx](../../frontend/src/pages/protocolo/Agendar.jsx)).
- Stats: contacto, respuesta, agenda, cash, embudo con lo que se pierde, respuesta por intento, motivos de apagado y actividad por día y por persona ([Stats.jsx](../../frontend/src/pages/protocolo/Stats.jsx), [cuentas.js](../../frontend/src/pages/protocolo/cuentas.js)).

### 27/12/2026 · Stats: la comparación va en la barra (ADR-W667)
- «vs mes anterior» y las demás opciones pasan del gráfico a la barra de Stats, al lado del período. Al elegir una fecha, el día ocupa ese mismo lugar y la barra sigue en una fila ([Comparar.jsx](../../frontend/src/pages/agendas_v2/secciones/stats/Comparar.jsx), [Barra.jsx](../../frontend/src/pages/agendas_v2/secciones/stats/Barra.jsx)).

### 27/12/2026 · Agendamiento: archivar eventos, Estrategias en una barra y estados reales en Agendas (ADR-W670)
- Eventos: archivar y restaurar, filtro Activos o Archivados, una tarjeta por calendario con la foto de quienes reciben ([TarjetaEvento.jsx](../../frontend/src/pages/agendas_v2/secciones/eventos/TarjetaEvento.jsx)). Archivar no corta el link.
- Crear pasa a la fila del título en Eventos, Forms y Team ([CrearEnBarra.jsx](../../frontend/src/pages/agendas_v2/ui/CrearEnBarra.jsx)).
- Estrategias: el reparto es una barra que se arrastra y siempre suma 100, el mínimo diario queda marcado y las explicaciones van en «?» ([Reparto.jsx](../../frontend/src/pages/agendas_v2/secciones/team/Reparto.jsx), [ReglaCloser.jsx](../../frontend/src/pages/agendas_v2/secciones/team/ReglaCloser.jsx)).
- Agendas: filtros en una fila, columnas fijas, segmento a la izquierda, T o C sobre la foto y el estado real de cada sesión, que también se filtra ([Fila.jsx](../../frontend/src/pages/agendas_v2/secciones/agendas/Fila.jsx), [estados.js](../../frontend/src/pages/agendas_v2/secciones/agendas/estados.js), [estadisticas.py](../../app/agendas_v2/estadisticas.py)).

### 27/12/2026 · Página del lead: volver atrás, horarios más rápidos y «Ningún horario me sirve» (ADR-W671)
- «Atrás» en todos los pasos, también con el del navegador, y las respuestas guardadas por un día ([useAtrasNavegador.js](../../frontend/src/pages/agendas_v2/reserva/useAtrasNavegador.js), [retomar.js](../../frontend/src/pages/agendas_v2/reserva/retomar.js)).
- Los calendarios de Google se leen en paralelo y desde que se abre el link; la caché no servía nunca ([lectura_google.py](../../app/agendas_v2/lectura_google.py), [useHorarios.js](../../frontend/src/pages/agendas_v2/reserva/useHorarios.js)).
- «Ningún horario me sirve» suma los horarios de respaldo ([NingunHorario.jsx](../../frontend/src/pages/agendas_v2/reserva/NingunHorario.jsx), [sin_horario.py](../../app/agendas_v2/sin_horario.py)).
- Calendario a lo ancho en computadora: días, horas y «Confirmar» juntos ([PasoCalendario.jsx](../../frontend/src/pages/agendas_v2/reserva/PasoCalendario.jsx), [reserva.css](../../frontend/src/pages/agendas_v2/reserva/reserva.css)).
- Triage se suma a cualquier estrategia, con aviso de quién no puede recibir ([Grupos.jsx](../../frontend/src/pages/agendas_v2/secciones/team/Grupos.jsx), [AvisoRecibe.jsx](../../frontend/src/pages/agendas_v2/secciones/team/AvisoRecibe.jsx)).
- En Eventos el título es el funnel ([TarjetaEvento.jsx](../../frontend/src/pages/agendas_v2/secciones/eventos/TarjetaEvento.jsx)).
### 27/12/2026 · Cash Protocol abierto a todo el equipo (ADR-W672)
- `/cash-protocol` e `/installments-protocol` abren para cualquier cuenta de Work y muestran la lista completa ([protocolo.py](../../app/api/protocolo.py), [App.jsx](../../frontend/src/App.jsx)).
### 27/12/2026 · Cash Protocol: termina en el grupo de WhatsApp y marca al instante (ADR-W673)
- Después de la propuesta el paso es «Entró al grupo»; se quitó agendar la call. Link del grupo para copiar en la fila ([modelo.js](../../frontend/src/pages/protocolo/modelo.js), [Acciones.jsx](../../frontend/src/pages/protocolo/Acciones.jsx), [protocolo_casos.py](../../app/services/protocolo_casos.py)).
- Marcar un paso mueve la fila al instante y no bloquea los demás botones ([optimista.js](../../frontend/src/pages/protocolo/optimista.js), [useCasos.js](../../frontend/src/pages/protocolo/useCasos.js)).
- El servidor recuerda dos minutos la lista de origen y lee las etapas en una sola consulta ([protocolo_fuentes.py](../../app/services/protocolo_fuentes.py), [protocolo.py](../../app/api/protocolo.py)).
- Arreglo: la lista daba error porque ese cambio había borrado las tablas de inversión, formación y examen ([protocolo_fuentes.py](../../app/services/protocolo_fuentes.py)).

### 27/12/2026 · Agendamiento: una estrategia por segmento, calendario por pasos y comparación en todo Stats (ADR-W674)
- Un lead ya no pasa a la estrategia de otro segmento cuando la suya no tiene lugar ([asignacion.py](../../app/agendas_v2/nucleo/asignacion.py), [asignacion.js](../../frontend/src/pages/agendas_v2/core/asignacion.js)). Las tarjetas llevan la letra del segmento ([Grupos.jsx](../../frontend/src/pages/agendas_v2/secciones/team/Grupos.jsx)).
- «Ningún horario me sirve» aparece solo con respaldo y sin una hora elegida; el rosa marca el próximo paso y «Atrás» deshace la hora y el día ([PasoCalendario.jsx](../../frontend/src/pages/agendas_v2/reserva/PasoCalendario.jsx), [pasos.js](../../frontend/src/pages/agendas_v2/reserva/pasos.js), [reserva.css](../../frontend/src/pages/agendas_v2/reserva/reserva.css)).
- La hora del lead, con su reloj y su bandera, arriba del calendario; manda la del dispositivo ([HoraLead.jsx](../../frontend/src/pages/agendas_v2/reserva/HoraLead.jsx), [catalogos.js](../../frontend/src/pages/agendas_v2/core/catalogos.js)).
- Stats: la comparación se ve también en Segmentos, Procedencia, Calificación, Embudo y Horarios ([graficos.jsx](../../frontend/src/pages/agendas_v2/secciones/stats/graficos.jsx)).

### 27/12/2026 · Cash Protocol: rediseño, notas al marcar y leads repartidos (ADR-W675)
- Una sola app con Sales calls, Installments y Stats; la lista muestra segmento, qué pasó en la última call, asignado y etapa editable ([ProtocoloPage.jsx](../../frontend/src/pages/protocolo/ProtocoloPage.jsx), [Bandeja.jsx](../../frontend/src/pages/protocolo/Bandeja.jsx), [Tabla.jsx](../../frontend/src/pages/protocolo/Tabla.jsx), [protocolo.css](../../frontend/src/pages/protocolo/protocolo.css)).
- Nota al marcar un paso, a una persona o a varias ([Acciones.jsx](../../frontend/src/pages/protocolo/Acciones.jsx), [PanelPersona.jsx](../../frontend/src/pages/protocolo/PanelPersona.jsx)).
- Período: última semana, últimos 30 días, últimos 2 meses o personalizado ([Periodo.jsx](../../frontend/src/pages/protocolo/Periodo.jsx)).
- Leads de Cash mitad y mitad entre dos personas, con asignar, tomar y soltar, y filtro Mías / Todas ([protocolo_casos.py](../../app/services/protocolo_casos.py), [protocolo.py](../../app/api/protocolo.py), [useCasos.js](../../frontend/src/pages/protocolo/useCasos.js)).
- Tarjeta «Cash Protocol» en el portal y en el selector de rol ([Portal.jsx](../../frontend/src/pages/auth/Portal.jsx), [ElegirRolAlSimular.jsx](../../frontend/src/components/shared/ElegirRolAlSimular.jsx)).
- Si la lista no se puede rearmar, queda la anterior ([protocolo_fuentes.py](../../app/services/protocolo_fuentes.py)).

### 27/12/2026 · Agendamiento: segmentación por estrategia con choques que se corrigen, y calendario de una decisión a la vez (ADR-W676)
- Segmentación agrupa las reglas por estrategia, con una columna por pregunta ([Ruteo.jsx](../../frontend/src/pages/agendas_v2/secciones/forms/Ruteo.jsx), [Regla.jsx](../../frontend/src/pages/agendas_v2/secciones/forms/Regla.jsx), [ReglaEditor.jsx](../../frontend/src/pages/agendas_v2/secciones/forms/ReglaEditor.jsx), [ruteo.css](../../frontend/src/pages/agendas_v2/secciones/forms/ruteo.css)).
- Cada choque dice con qué regla, en qué respuestas y a dónde mandar esos leads; «Corregir todos» no cambia el destino de nadie ([choques.js](../../frontend/src/pages/agendas_v2/core/choques.js)). Hasta 80 reglas ([normalizar.py](../../app/agendas_v2/nucleo/normalizar.py), [normalizar.js](../../frontend/src/pages/agendas_v2/core/normalizar.js)).
- El lead elige el día, después la hora y después confirma, con un solo «Atrás» ([PasoCalendario.jsx](../../frontend/src/pages/agendas_v2/reserva/PasoCalendario.jsx), [PantallaLead.jsx](../../frontend/src/pages/agendas_v2/reserva/PantallaLead.jsx), [reserva.css](../../frontend/src/pages/agendas_v2/reserva/reserva.css)).

### 27/12/2026 · Cash Protocol: la etapa es el control, un solo filtro y cash por link propio (ADR-W677)
- Etapas Bandeja, Contactado, Propuesta, En el grupo, Seguimiento y Apagado; se eligen en la fila y se quitó el botón «Contacté» ([modelo.js](../../frontend/src/pages/protocolo/modelo.js), [Tabla.jsx](../../frontend/src/pages/protocolo/Tabla.jsx), [Acciones.jsx](../../frontend/src/pages/protocolo/Acciones.jsx), [protocolo_casos.py](../../app/services/protocolo_casos.py)).
- Un filtro al lado del buscador, con varias opciones a la vez; lo puesto queda a la vista ([Filtro.jsx](../../frontend/src/pages/protocolo/Filtro.jsx), [Bandeja.jsx](../../frontend/src/pages/protocolo/Bandeja.jsx)). Períodos: mes actual, mes pasado, últimos 15, 30 y 90 días ([tramos.js](../../frontend/src/pages/protocolo/tramos.js)).
- El resumen y «Mías / Todas» cuentan lo que se está filtrando ([Resumen.jsx](../../frontend/src/pages/protocolo/Resumen.jsx), [ProtocoloPage.jsx](../../frontend/src/pages/protocolo/ProtocoloPage.jsx)).
- Alfa y Decide solo son un mismo segmento, Alfa ([protocolo_fuentes.py](../../app/services/protocolo_fuentes.py)).
- El cash de Sales calls sale de las agendas del link propio; el lead no ve el nombre interno ([Stats.jsx](../../frontend/src/pages/protocolo/Stats.jsx), [cuentas.js](../../frontend/src/pages/protocolo/cuentas.js), [operacion.py](../../app/agendas_v2/operacion.py), [servicio.py](../../app/agendas_v2/servicio.py)).

### 27/12/2026 · Agendamiento: el lead ya no ve «Empezar de nuevo»
- Se quitó el botón que aparecía al volver con respuestas guardadas: un toque por error borraba todo. Para corregir una respuesta está «Atrás» ([PantallaLead.jsx](../../frontend/src/pages/agendas_v2/reserva/PantallaLead.jsx), [reserva.css](../../frontend/src/pages/agendas_v2/reserva/reserva.css)).

### 28/12/2026 · Workshop: landings activas en Meta a la vista, y Confirmar sin la franja (ADR-W678)
- El tablero muestra cada landing con anuncios activos, cuántos tiene y a qué grupo manda de verdad; avisa si alguna no sigue el link de Work ([workshop_landings_service.py](../../app/services/workshop_landings_service.py), [workshop_dari.py](../../app/api/workshop_dari.py), [LandingsMeta.jsx](../../frontend/src/ventanas/herramientas/workshopDari/LandingsMeta.jsx), [Avisos.jsx](../../frontend/src/ventanas/herramientas/workshopDari/Avisos.jsx)).
- Link que siempre lleva al grupo de ahora, para los botones de las landings: `/api/public/workshops/grupo` ([workshop_lead.py](../../app/api/public/workshop_lead.py), [workshop_agenda_service.py](../../app/services/workshop_agenda_service.py)).
- En `institute-site`, 9 landings dejaron de tener un link de grupo fijo.
- Se quitó la franja de Workshop de arriba de Confirmar ([CloserWorkflowPage.jsx](../../frontend/src/pages/closer/CloserWorkflowPage.jsx)).

### 28/12/2026 · Conversaciones en una sola superficie, WhatsApp en verde y tres etapas (ADR-W679)
- Los mensajes de WhatsApp se ven como los vio la persona: variables completas, negrita, links, botones y verde ([como_se_vio.py](../../app/whatsapp/como_se_vio.py), [TextoWhatsapp.jsx](../../frontend/src/pages/inbox/conversaciones/TextoWhatsapp.jsx)).
- Etapas: Sin confirmar, En confirmación y Confirmado, con la cuenta de cada una ([Confirmaciones.jsx](../../frontend/src/pages/inbox/confirmaciones/Confirmaciones.jsx)).
- Barra, lista, chat y llamada integrados, sin tarjetas sueltas ([inboxTriage.css](../../frontend/src/pages/inbox/inboxTriage.css)).
- Las notas en un panel con pestañas ([PanelNotas.jsx](../../frontend/src/components/ficha/tabs/confirmacion/PanelNotas.jsx)) y los recordatorios apagados en un «?».
- El dock dice Conversaciones, Reportes y Diario.

### 28/12/2026 · El Portal con color y la hora del equipo; Workshop, en su pantalla (ADR-W680)
- Workshop se abre desde el Portal, en `/workshop`, y salió del dock del triage ([WorkshopPage.jsx](../../frontend/src/pages/workshop/WorkshopPage.jsx), [areas.js](../../frontend/src/utils/areas.js)).
- Tarjetas con color propio, ícono más grande que se mueve al pasar, título más grande y sin rótulo arriba ([TarjetaEntrada.jsx](../../frontend/src/pages/auth/TarjetaEntrada.jsx), [portal.css](../../frontend/src/pages/auth/portal.css)).
- La hora y la fecha en grande, con Brasil y Venezuela debajo; sin «Learnation Portal» ([RelojEntrada.jsx](../../frontend/src/pages/auth/RelojEntrada.jsx), [Eleccion.jsx](../../frontend/src/pages/auth/Eleccion.jsx)).
- Un área que está en dos roles de la cuenta aparece una sola vez ([Portal.jsx](../../frontend/src/pages/auth/Portal.jsx)).

### 28/12/2026 · El reloj del Portal con la hora de la persona, y Simular a alguien con color (ADR-W681)
- Una sola hora, la de la persona (o la simulada), con su bandera y el sol o la luna a la altura de esa hora ([RelojEntrada.jsx](../../frontend/src/pages/auth/RelojEntrada.jsx), [auth.py](../../app/api/auth.py)).
- Simular: tarjetas con el color de cada rol, nombre y roles enteros, y filtros con ícono ([SimularEnPortal.jsx](../../frontend/src/pages/auth/SimularEnPortal.jsx), [simular.css](../../frontend/src/pages/auth/simular.css)).
- Las iniciales del avatar, centradas en Simular y en el dock ([avatarIniciales.css](../../frontend/src/sesion/avatarIniciales.css)).

### 28/12/2026 · Workshop: la hora de Los Ángeles ya no figura como error
- El aviso «no es la hora de la clase» saltaba con la hora de Los Ángeles aunque estuviera bien ([tiempo.js](../../frontend/src/ventanas/herramientas/workshopDari/tiempo.js)).

### 28/12/2026 · WhatsApp a quien no termina de agendar y primer mensaje de Dari, prendidos (ADR-W682)
- El envío automático a los 15 minutos, con su interruptor en Embudos ([abandono_auto.py](../../app/automatizaciones/abandono_auto.py), [Agenda.jsx](../../frontend/src/pages/inbox/embudos/lienzo/Agenda.jsx)). Migración `c5e8a2f4b761`.
- La lista de abandonos muestra a quién ya le salió ([TriageAbandonos.jsx](../../frontend/src/pages/triage/components/TriageAbandonos.jsx)).
- Plantilla `agenda_sin_terminar` aprobada por Meta el mismo día. Los dos envíos, el primer mensaje de Dari (ADR-W644) y este, quedaron prendidos en producción con el visto bueno de Santi.

### 28/12/2026 · Link de agenda por taller y anuncio de cada agenda (ADR-W683)
- Cada taller tiene su link de agenda con su código, en «Links activos»; se agrega solo en los mensajes del grupo, la extensión y los WhatsApp del taller ([workshop_link_service.py](../../app/services/workshop_link_service.py), [LinksActivos.jsx](../../frontend/src/ventanas/herramientas/workshopDari/LinksActivos.jsx)).
- La agenda guarda el anuncio y la semana del clic en la landing, si reserva desde el mismo navegador; se filtra en Workshop › Analizar ([workshop_clic_service.py](../../app/services/workshop_clic_service.py), [defAgendas.js](../../frontend/src/pages/admin/workshop/agendasTab/defAgendas.js)).
- Las landings del sitio nuevo de Railway (`institute-site`) reciben la corrección de Mario: el grupo sale de Work, sin link fijo.

### 28/12/2026 · El primer mensaje de Dari sale a los 20 segundos de agendar
- Antes esperaba 5 minutos y la vuelta del reloj. Se programa al agendar y el reloj queda de respaldo ([confirmacion_auto.py](../../app/automatizaciones/confirmacion_auto.py), [operacion.py](../../app/agendas_v2/operacion.py)).

### 28/12/2026 · App Review de Meta: rechazada, segunda vuelta preparada
- Meta permitió el caso de uso y rechazó el video. Quedaron listos tres guiones, uno por permiso, y los textos nuevos ([meta_app_review_segunda_vuelta.md](../meta_app_review_segunda_vuelta.md)). Falta grabar.

### 28/12/2026 · El primer mensaje de Dari, en todas las agendas del equipo (ADR-W684)
- Sale con cualquier closer, no solo en las de triage; no en Momentum ni en las que carga el equipo a mano ([confirmacion_auto.py](../../app/automatizaciones/confirmacion_auto.py), [confirma_por_todos.py](../../app/services/confirma_por_todos.py)).

### 28/12/2026 · Inbox: «Solo lectura» ya no se ve en Conversaciones
- Hablaba de los flujos, pero el setter sí escribe ahí. Queda en Embudos ([InboxApp.jsx](../../frontend/src/pages/inbox/InboxApp.jsx)).

### 28/12/2026 · Equipo se lee con tema claro
- La pantalla tenía un fondo azul marino fijo y en claro el texto quedaba oscuro sobre oscuro: ahora usa el fondo del tema ([equipo.css](../../frontend/src/pages/admin/team/equipo.css)).
- Lo mismo en el calendario del plan de cuotas de la ficha y en las listas de los campos ([planCuotas.css](../../frontend/src/components/ficha/tabs/planCuotas.css), [learnation-ds.css](../../frontend/src/components/learnation-ds/learnation-ds.css)).

### 28/12/2026 · App Review de Meta: plan de grabación
- Consulta enviada a la asistencia directa de Meta y fechas de grabación en [meta_app_review_segunda_vuelta.md](../meta_app_review_segunda_vuelta.md).

### 28/12/2026 · Confirmaciones: escribirle a quien ya recibió el broadcast, y ver todas las llamadas
- Con una conversación previa (casi siempre el broadcast del taller), «Mandar plantilla» abría una lista vacía: el chat solo ofrece las `seguimiento_…` y no hay ninguna aprobada. En Confirmaciones ahora abre las de la llamada, con día, hora y closer ([PorPlantilla.jsx](../../frontend/src/pages/inbox/conversaciones/PorPlantilla.jsx)).
- Pestaña «Después», por día: las llamadas de pasado mañana en adelante solo se veían en el tablero Confirmar. Las cuatro pestañas van en dos filas ([Confirmaciones.jsx](../../frontend/src/pages/inbox/confirmaciones/Confirmaciones.jsx)).

### 28/12/2026 · Plantillas cortas para seguir la charla (ADR-W685)
- Al escribirle a un lead desde Confirmaciones, el tablero o la ficha se ofrecen solo las de confirmar y las de seguir la charla ([linea_escribir.py](../../app/whatsapp/linea_escribir.py)).

### 28/12/2026 · Contador general de navegación y arreglos de la auditoría de roles (ADR-W686)
- Work cuenta cuántas veces se abre cada sección y cada herramienta, por día y rol, sin guardar la persona ([navegacion.py](../../app/api/navegacion.py), [contadorNavegacion.js](../../frontend/src/sesion/contadorNavegacion.js)).
- Planificador y Reportar salen del dock de dirección comercial y quedan en Herramientas; Stories también se abre desde ahí.
- El Portal ya no muestra la tarjeta Fulfillment, que llevaba al login, y Learnito se abre desde Cortex.
- Informe de roles, vistas, dock y herramientas en [auditoria_roles_vistas.md](../auditoria_roles_vistas.md).

### 28/12/2026 · Retiro de pantallas viejas, segunda etapa de la auditoría (ADR-W687)
- Salen siete rutas viejas del closer, del triage y de Marketing sin usos en 14 días; los links llevan a la sección que las reemplaza ([App.jsx](../../frontend/src/App.jsx)).
- El tablero de anuncios lee las agendas una sola vez ([anuncios_service.py](../../app/services/anuncios_service.py)) y el Planificador avisa que está calculando.
- El pie de Herramientas ya no aplasta el texto ([herramientasModal.css](../../frontend/src/ventanas/herramientasModal.css)).

### 28/12/2026 · Workshop con el diseño nuevo, entero (ADR-W688)
- `/workshop` es una pantalla nueva según la maqueta «Workshop · A Pista»: la semana en una pista, los mensajes a mano, la clase en vivo con la curva y las agendas, los links y landings, y las clases pasadas ([pages/workshop/](../../frontend/src/pages/workshop/)). El medio del dock son sus secciones; las puntas, las de Work.
- Broadcasts: varios flujos por clase en un mapa con respuestas encadenadas, a quién le llega (etiquetas, clases, CSV), programar con lo que falta a la vista, historial con cómo le fue a cada envío, la invitación por día y las plantillas de Meta ([broadcasts/](../../frontend/src/pages/workshop/broadcasts/), [api_flujos.py](../../app/whatsapp/api_flujos.py), [api_fichas.py](../../app/whatsapp/api_fichas.py), migración `d7a4c1e9b352`).
- «Workshop de la semana» y «Broadcast del taller», del menú, los avisos, la extensión y Próximos talleres, abren esa pantalla ([rutas.js](../../frontend/src/ventanas/rutas.js)). Se borraron las dos ventanas viejas.
- El globo de ayuda se va al apretar un botón, en todo Work ([Notify.jsx](../../frontend/src/components/standard/Notify.jsx)).

### 28/12/2026 · Código muerto del frontend, tercera etapa de la auditoría
- Se borran 120 archivos (unas 25.000 líneas) que no alcanzaba ninguna pantalla: `pages/legacy`, `pages/sales_admin`, `AdminDashboard`, las postulaciones, el Payroll y el reporte del setter viejos, los modales sin uso y sus pruebas. También `scratch/` y los imports que no se usaban en 32 archivos.
- Nadie ve un cambio: el CSS empaquetado queda idéntico y del código solo sale lo que no se dibujaba. El método y el resultado, en [auditoria_roles_vistas.md](../auditoria_roles_vistas.md).

### 28/12/2026 · Auditoría, etapa 3: código muerto del backend
- Se borraron 156 rutas internas que ninguna pantalla llama y sin tráfico en dos semanas: el Playbook viejo (lo reemplazaron las Guías), los reportes viejos de setter, closer y triage (los reemplazó el Diario), las acciones viejas de los mazos, embudos y etapas, gastos y tableros viejos de administración, y las herramientas de vaciar la base y generar datos de prueba.
- Se borraron los servicios, métodos, la plantilla y las pruebas que solo servían a esas rutas. No se borró ningún dato: las tablas siguen.
- Detalle y método en [auditoria_roles_vistas.md](../auditoria_roles_vistas.md), sección 12.
- De paso: filtrar por fecha las correlaciones de workshops daba error por un import que faltaba ([workshop_correlaciones_service.py](../../app/services/workshop_correlaciones_service.py)).

### 28/12/2026 · Triage: Confirmar en una sola pantalla (ADR-W689)
- «Confirmar» une el tablero y la lista de Confirmaciones del Inbox: abre en Chats, en el día de hoy, y «Embudo» muestra las mismas llamadas en columnas, tabla o calendario. Tocar una llamada abre su chat ([Confirmaciones.jsx](../../frontend/src/pages/inbox/confirmaciones/Confirmaciones.jsx), [Embudo.jsx](../../frontend/src/pages/inbox/confirmaciones/Embudo.jsx)).
- «Conversaciones» queda para el resto de los chats ([InboxTriage.jsx](../../frontend/src/pages/inbox/InboxTriage.jsx)).
- La guía «Confirmá tus llamadas» usa los nombres nuevos y suma dos pasos sobre Chats y Embudo; el avance ya hecho se conserva.
- Arreglo: en los chats de Confirmar la hora de cada llamada salía en UTC (3 horas de más en Argentina), y por eso también fallaba «En las próximas 2 horas». Los mensajes a los leads siempre salieron con la hora correcta ([Chats.jsx](../../frontend/src/pages/inbox/confirmaciones/Chats.jsx), [PanelConfirmacion.jsx](../../frontend/src/pages/inbox/confirmaciones/PanelConfirmacion.jsx), [EscribirWhatsapp.jsx](../../frontend/src/components/whatsapp/EscribirWhatsapp.jsx)).

### 28/12/2026 · Cash Protocol: objeción logística o de miedo (ADR-W690)
- El filtro suma «Objeción»: Logística, Miedo, Sin clasificar y Sin objeción, una o varias a la vez ([Filtro.jsx](../../frontend/src/pages/protocolo/Filtro.jsx)). También se puede agrupar y ordenar por eso.
- El tipo se marca en la tabla, en el panel de la persona o para varias filas juntas; al pasar el mouse se lee lo que escribió el closer ([Tabla.jsx](../../frontend/src/pages/protocolo/Tabla.jsx)). Lo que el closer elige al reportar «No cerró» ya llega marcado.

### 28/12/2026 · Se arreglan la Disponibilidad en calendario y las tablas de Seguir
- Configuración › Disponibilidad › Calendario salía sin estilos: el 27/12 se borraron de [thalamus.css](../../frontend/src/pages/agendas_v2/thalamus.css) las reglas `.hcal`, que [HorarioCalendario.jsx](../../frontend/src/pages/agendas_v2/secciones/team/HorarioCalendario.jsx) sigue usando. Vuelven como estaban.
- En Seguir, las filas de Cobros, Tomadas y Sin tomar quedaban apretadas en la primera columna: el Seguir del triage usaba las mismas clases (`st-`) y les cambiaba la forma. Las del triage pasan a `sgt-` ([seguirTriage.css](../../frontend/src/pages/closer/components/seguirTriage/seguirTriage.css)).

### 28/12/2026 · Cash Protocol: objeciones del equipo y de la IA, por separado (ADR-W691)
- Filtrar por Logística o Miedo daba 0: esas personas ya estaban en «Contactado» y «Pendientes» las escondía. Ahora elegir una objeción muestra a todos los que la tienen, en cualquier etapa ([modelo.js](../../frontend/src/pages/protocolo/modelo.js)).
- El filtro separa «Logística» y «Miedo» (las marcó el equipo) de «Logística · IA» y «Miedo · IA» (las clasificó la IA leyendo lo que escribió el closer). Tocar una de la IA la confirma o la corrige ([Acciones.jsx](../../frontend/src/pages/protocolo/Acciones.jsx), [objeciones_service.py](../../app/services/objeciones_service.py)).

### 28/12/2026 · Se retiran las cuatro pantallas viejas y lo suyo pasa a su lugar (ADR-W692)
- Marketing: «Programas y segmentos» en Resumen ([Programas.jsx](../../frontend/src/pages/admin/marketing/unificado/Programas.jsx)) y «Del lead a la agenda» en Setting › Dashboard ([DemoraAgenda.jsx](../../frontend/src/pages/admin/marketing/setting-analizar/DemoraAgenda.jsx)).
- Reportar › Historial › «Equipo»: los reportes de todos, con quién falta, tarjeta, reenvío, corrección y eliminar ([ReportesEquipo.jsx](../../frontend/src/pages/comercial/components/reportes/ReportesEquipo.jsx)).
- Clientes: chip «Nuevos en el período», con primer pago y acordado ([comercial_clientes.py](../../app/services/comercial_clientes.py)).
- Conflictos: las ventas sin anuncio, para asignar el anuncio o marcar que no vino de uno ([sin_anuncio_service.py](../../app/services/sin_anuncio_service.py)).
- `/admin/marketing`, `/admin/todos`, `/admin/ventas` y `/unattributed-leads` redirigen. Se borran sus pantallas, las rutas del servidor que solo ellas usaban y sus pruebas.

### 28/12/2026 · Cash Protocol pasa a Sales Maximization (ADR-W693)
- El dock queda en Cash, Calls, Viejos, Sales calls y Stats, con tabs arriba que muestran cuánta gente hay y cuánta plata ([listas.js](../../frontend/src/pages/protocolo/listas.js), [Tabs.jsx](../../frontend/src/pages/protocolo/Tabs.jsx)).
- Cuotas y señas van separadas y cada persona muestra su plan: pay in full, split o seña, cuánto entró y qué cuota debe ([protocolo_planes.py](../../app/services/protocolo_planes.py), [PlanDePago.jsx](../../frontend/src/pages/protocolo/PlanDePago.jsx)).
- Lista nueva de adelantos y upsells: quienes están al día con cuotas por venir y quienes ya pagaron todo.
- «Registrar pago» y «Registrar venta» desde el panel, con el registro de siempre de la ficha ([PanelPersona.jsx](../../frontend/src/pages/protocolo/PanelPersona.jsx)).
- Arreglo: un cobro agendado sumaba dos veces la misma cuota en lo vencido ([protocolo_fuentes.py](../../app/services/protocolo_fuentes.py)).
\n
### 28/12/2026 · Sales Maximization en las horas sin llamadas (ADR-W694)
- En Llamadas › Calendario, cada horario disponible sin llamada aparece como «Sales Maximization», con las tareas pendientes y el tiempo del día ([HuecosSalesMax.jsx](../../frontend/src/pages/closer/llamadas/HuecosSalesMax.jsx), [sales_max_bloques.py](../../app/services/sales_max_bloques.py)). Tocarlo abre el checklist de ese día.
- Sección nueva «Hoy»: cash collected, tareas y reporte. «Empezar» lleva de a una persona y pasa sola a la siguiente ([Hoy.jsx](../../frontend/src/pages/protocolo/Hoy.jsx), [Avance.jsx](../../frontend/src/pages/protocolo/Avance.jsx)).
- Flowmodoro que mide el tiempo de cada cola y sigue a la vista en el resto de Work ([Flowmodoro.jsx](../../frontend/src/salesMax/Flowmodoro.jsx), [sales_max_service.py](../../app/services/sales_max_service.py)).
- «Seguir» pasa del mazo a la sección «Seguimientos», con Tomadas y Sin tomar en la misma tabla y el motivo de no cierre, para closers y triage ([listas.js](../../frontend/src/pages/protocolo/listas.js), [sales_max_seguimientos.py](../../app/services/sales_max_seguimientos.py)). Los links guardados llevan ahí.
- Dashboard comercial › «Sales Maximization»: tiempo dedicado y lo que hizo cada persona, y tareas para una o varias ([SalesMaxEquipo.jsx](../../frontend/src/pages/comercial/components/salesMax/SalesMaxEquipo.jsx), [sales_max_equipo.py](../../app/services/sales_max_equipo.py)).
- La app abre en `/sales-maximization`; `/cash-protocol` redirige.

### 28/12/2026 — La ficha del lead ya no se desborda a lo ancho
- La nota de triage, en una sola línea, ensanchaba toda la ficha y aparecía una barra horizontal en cualquier pestaña. Ahora el panel respeta el ancho del modal, la nota se corta con «…» y la indicación para leerla completa queda siempre a la vista ([FichaLeadModal.jsx](../../frontend/src/components/ficha/FichaLeadModal.jsx), [ficha.css](../../frontend/src/components/ficha/ficha.css), [Aviso.jsx](../../frontend/src/components/ficha/piezas/Aviso.jsx)).

### 28/12/2026 · Se leen los encabezados de las tablas de Revisar en el tema claro
- La cabecera de Agendas, Ventas y Clientes salía blanca sobre blanco: tenía el color escrito a mano y ahora usa el del tema ([columnasVista.css](../../frontend/src/pages/comercial/components/columnasVista.css)).

### 28/12/2026 · Las tareas de una reunión llegan en privado (ADR-W695)
- Learnito le manda a cada uno su propia tarjeta en Reuniones, solo con sus tareas, preguntas y avisos. Lo de los demás y lo que quedó sin dueño lo ven solo Mario, Santi y Marlon, en las reuniones donde estuvieron ([visibilidad.py](../../app/services/reuniones_learnito/visibilidad.py), [procesar.py](../../app/services/reuniones_learnito/procesar.py), [tarjeta.py](../../app/services/reuniones_learnito/tarjeta.py)).
- Los recordatorios diarios también son privados, de a una persona ([recordatorios.py](../../app/services/reuniones_learnito/recordatorios.py)), y la herramienta Reuniones sigue la misma regla ([reuniones_learnito.py](../../app/api/reuniones_learnito.py)). En la Academia, ADR-458.

### 28/12/2026 · Las notas de Gemini de una reunión interna, solo para quienes estuvieron (ADR-W696)
- El Doc se comparte con los invitados y con Mario, Santi y Marlon, no con todo el equipo; a los ya compartidos se les saca el acceso de más ([compartir.py](../../app/services/notas_meet/compartir.py)). Ventas, sesiones con alumnos, clases y grabaciones quedan igual.

### 29/12/2026 · Sales Maximization solo desde el Portal, Cash con dueño y todas las llamadas sin tomar (ADR-W697)
- Sale del dock de Cierres y de Triage: se entra por su tarjeta del Portal ([CloserWorkflowPage.jsx](../../frontend/src/pages/closer/CloserWorkflowPage.jsx)). Los bloques del calendario siguen llevando ahí.
- En Cash, lo que cerraron Marlon Garcia y Andrés Aguilar queda asignado a cada quien y todo lo demás, a Dari González ([protocolo_casos.py](../../app/services/protocolo_casos.py), [protocolo_fuentes.py](../../app/services/protocolo_fuentes.py)). Lo que se asigna a mano manda.
- En Calls, «No shows» pasa a «Sin tomar»: suma canceladas y reprogramadas, y ningún tab corta en 90 días ([listas.js](../../frontend/src/pages/protocolo/listas.js)).
- La ficha ya no deja ver lo de atrás al simular a alguien o sin efectos ([temas-unicos.css](../../frontend/src/temas/temas-unicos.css)). El avatar del closer no se sale de su botón, el teléfono se lee entero y las notas se ajustan al alto para que «Reprogramar», «Canceló» y «No show» se vean sin bajar ([ficha.css](../../frontend/src/components/ficha/ficha.css), [confirmacion.css](../../frontend/src/components/ficha/tabs/confirmacion/confirmacion.css)).

### 29/12/2026 · Calls muestra las llamadas de cada closer y Seguimientos se elimina (ADR-W698)
- En Calls entran las llamadas de los últimos 60 días y «Mías» son las que tuvo esa persona; las de closers que ya no están se ven en «Todas», sin asignar. Viejos son las de más de 60 días ([protocolo_casos.py](../../app/services/protocolo_casos.py), [listas.js](../../frontend/src/pages/protocolo/listas.js)).
- «Sales calls» se llama «Clase Mario».
- Sale la sección Seguimientos, con su API. Los links guardados abren Calls, y Hoy, el Flowmodoro y el tablero de la dirección miden Cash, Calls, Viejos y Clase Mario ([colas.js](../../frontend/src/salesMax/colas.js), [sales_max_equipo.py](../../app/services/sales_max_equipo.py)).
- La fecha que se acuerda con el lead en la ficha se respeta en estas listas ([protocolo_fuentes.py](../../app/services/protocolo_fuentes.py)).

### 29/12/2026 · Las calls de closers que ya no están, mitad para Dari y mitad para Andrés (ADR-W699)
- Las de los últimos 60 días de Jean Carlo y Juliana Avila dejan de estar sin asignar ([protocolo_casos.py](../../app/services/protocolo_casos.py)).
- Si la llamada la tuvo otro closer se lee «Era de …» en la lista y en la ficha del costado ([Tabla.jsx](../../frontend/src/pages/protocolo/Tabla.jsx), [PanelPersona.jsx](../../frontend/src/pages/protocolo/PanelPersona.jsx)).

### 29/12/2026 · Sales Maximization: «Max», volver, closer inicial y objeciones (ADR-W700)
- El reloj de Hoy dice «Max» y compara Esperado (las horas libres de llamadas de hoy) con Obtenido; la sección Tareas ya no está, salvo que la dirección sume una ([Flowmodoro.jsx](../../frontend/src/salesMax/Flowmodoro.jsx), [Hoy.jsx](../../frontend/src/pages/protocolo/Hoy.jsx)).
- La flecha del encabezado vuelve a la pantalla de antes, tal como estaba, en Sales Maximization y en el mazo de llamadas ([volver.js](../../frontend/src/sesion/volver.js)).
- Calls se ordena logístico, miedo y no shows, y suma la columna «Closer inicial» al lado de Asignado ([listas.js](../../frontend/src/pages/protocolo/listas.js), [Tabla.jsx](../../frontend/src/pages/protocolo/Tabla.jsx)).
- Las llamadas de Mario que no cerraron son de Dari; sus cierres siguen siendo suyos en Cash ([protocolo_casos.py](../../app/services/protocolo_casos.py)).
- Lo que el triage descalificó por «No tenía dinero» aparece como logística marcada por el equipo ([objeciones_service.py](../../app/services/objeciones_service.py)).

### 29/12/2026 · La grabación de una reunión interna, solo para quienes estuvieron (ADR-W701)
- Sigue la misma regla que las notas de Gemini: invitados y quienes coordinan. Las ya compartidas también se limitan. Ventas, sesiones con alumnos y clases quedan igual ([compartir.py](../../app/services/notas_meet/compartir.py)).

### 29/12/2026 · Las grabaciones internas que graba team@ también llegan a quienes estuvieron (ADR-W702)
- Work las comparte con la cuenta que las tiene; antes solo las abrían Santi y Mario ([compartir.py](../../app/services/notas_meet/compartir.py)).

### 29/12/2026 · Una venta paga cierra su plan de cuotas (ADR-W703)
- Cuando la venta no debe nada, las cuotas que quedaban pendientes se cierran solas: al declarar una venta, cargar o corregir un pago, o cambiar el total acordado ([cierre_plan_service.py](../../app/services/cierre_plan_service.py)). Queda anotado en la bitácora del lead.
- Antes seguían pendientes: el alumno figuraba con deuda y la Academia le mandaba avisos de cobro. Corregidas las ventas 557 y 1051.

### 29/12/2026 · Scripts y estilos sin uso
- Se borraron 26 scripts que se corrieron una sola vez, con sus pruebas y las funciones que solo usaban ellos; quedan 13 ([scripts](../../scripts), [auditoría §14](../auditoria_roles_vistas.md)).
- Salen 709 clases de estilo que ningún archivo usa, en 38 hojas (unas 2.800 líneas). Ninguna pantalla cambia ([index.css](../../frontend/src/index.css), [workshop-intel.css](../../frontend/src/pages/admin/workshop/workshop-intel.css)).
- El README ya no manda a correr un script que no existía ni a copiar producción a una base local ([README.md](../../README.md)).

### 29/12/2026 · Skill para explorar diseños antes de construir
- `explorar-ui`: investiga cómo resuelven un caso parecido otros productos, arma un mockup con tres alternativas y recomienda una. Trae un revisor que toca los botones del mockup y avisa si falla o queda en blanco ([SKILL.md](../../.agents/skills/explorar-ui/SKILL.md)). La misma está en la Academia.

### 29/12/2026 · Inbox: el link de agenda de noche corre en ensayo, con el texto de Eli (ADR-W638)
- Eli y Pau dieron el OK. Cada setter puede tener su texto: Eli usa el suyo y Pau el que ya estaba ([link_nocturno.py](../../app/automatizaciones/link_nocturno.py)).
- `IG_LINK_NOCTURNO=ensayo`: decide y anota a quién le mandaría el link, sin escribirle a nadie.

### 29/12/2026 · Operaciones: fuera las herramientas técnicas sin uso (ADR-W704)
- Datos queda con Programas y cobros, Ventas para revisar y Respaldo. Ya no se puede vaciar una tabla desde la pantalla ([SeccionTecnica.jsx](../../frontend/src/pages/operations/settings/SeccionTecnica.jsx), [ProgramasYCobros.jsx](../../frontend/src/pages/operations/settings/ProgramasYCobros.jsx)).
- Se retiran 2Chat, la importación por CSV, la Auditoría de Leads y el Bloqueo del Reporte, con sus rutas ([admin.py](../../app/api/admin.py)).
- Las confirmaciones las dibuja Work y no el navegador: cerrar sesión, eliminar un miembro, un taller o un alias, y marcar una agenda duplicada ([Confirm.jsx](../../frontend/src/components/standard/Confirm.jsx)).
- Cinco librerías menos.
- Programas y cobros y Ventas para revisar recuperan los espacios entre filas y tarjetas ([operadorEspacio.css](../../frontend/src/pages/operations/operadorEspacio.css)).

### 29/12/2026 · Operaciones: Soporte queda con Bugs y Alias
- Se retira la pestaña «Bitácora de Cambios», que solo leía junio, con su ruta `/api/admin/bitacora` ([SeccionTecnica.jsx](../../frontend/src/pages/operations/settings/SeccionTecnica.jsx), [admin.py](../../app/api/admin.py)). Los archivos de `docs/bitacora/` siguen igual.

### 30/12/2026 · Link de agenda de noche: «Activo» no cuenta, y la marca del link es la de cada chat (ADR-W705)
- El link de noche ya no se frena porque el setter dejó «Activo» prendido: mira si escribió en la última media hora ([link_nocturno.py](../../app/automatizaciones/link_nocturno.py)). Sigue en ensayo.
- Un link de agenda copiado de otra conversación sale con la marca del lead al que se le escribe ([marca_agenda.py](../../app/automatizaciones/marca_agenda.py)).

### 30/12/2026 · Los nombres del dock, iguales en todos los roles (ADR-W706)
- Closer y triage: «Reportes» es «Llamadas» y «Diario» es «Reporte» ([CloserWorkflowPage.jsx](../../frontend/src/pages/closer/CloserWorkflowPage.jsx)).
- Thalamus: Formularios, Equipo y Horarios. Talent: Postulaciones, Evaluar, Elegidos y Formularios. Portal: Finanzas. Operaciones: Revisar ([catalogos.js](../../frontend/src/pages/agendas_v2/core/catalogos.js), [HiringDashboardPage.jsx](../../frontend/src/pages/admin/hiring/HiringDashboardPage.jsx), [areas.js](../../frontend/src/utils/areas.js), [OperadorEspacioPage.jsx](../../frontend/src/pages/operations/OperadorEspacioPage.jsx)).
- El dock general va sin números y con los nombres de cada espacio ([useDockNavigation.js](../../frontend/src/hooks/useDockNavigation.js)). Los links y el dock guardado de cada uno no cambian.

### 30/12/2026 · Workshop: los mensajes se escriben en el mapa y En vivo compara con otra clase (ADR-W707)
- El mapa muestra cada mensaje entero y se escribe en la tarjeta, con íconos, datos y «Mejorar» con Learnito ([EditarAqui.jsx](../../frontend/src/pages/workshop/broadcasts/lienzo/EditarAqui.jsx), [Herramientas.jsx](../../frontend/src/pages/workshop/broadcasts/Herramientas.jsx), [mejorar.py](../../app/whatsapp/mejorar.py)).
- Cada mensaje dice cuántos lo leyeron la última vez que salió ([flujo_historial.py](../../app/whatsapp/flujo_historial.py)).
- En vivo abre con qué parte del pico agendó y se compara con una de las últimas 6 clases ([Resultado.jsx](../../frontend/src/pages/workshop/vivo/Resultado.jsx), [workshop_sala_service.py](../../app/services/workshop_sala_service.py)).
- Al escribir, el mapa pasa a tamaño real y deja a la vista los íconos y la propuesta de Learnito, que quedaban debajo de la barra ([useVista.js](../../frontend/src/pages/workshop/broadcasts/lienzo/useVista.js)).

### 30/12/2026 · Reportes y Wins: los botones Grabación y Transcripción abren la llamada (ADR-W708)
- Ya no terminan en el portal cuando falta la cookie de Work, y si la llamada se grabó con Fathom abren ese link ([notas_meet.py](../../app/api/notas_meet.py)).


### 30/12/2026 · Auditoría: colores fuera del tema y código colgado del mazo
- Las 29 clases de color que ningún tema traducía ya siguen el tema; 11 usaban tonos que no existen y no pintaban nada ([FormsManagementPage.jsx](../../frontend/src/pages/shared/FormsManagementPage.jsx), [AttributionModal.jsx](../../frontend/src/components/modals/AttributionModal.jsx)). [tailwind.css](../../frontend/src/temas/tailwind.css) baja de 931 a 279 líneas: solo lo que se usa.
- El mazo del closer pierde unas 480 líneas que ningún botón abría: los carteles de motivo, de seguimiento y de celebración, con sus guardados. Abrir una ficha ya no pide la lista del equipo ni el plan de cuotas, que no se mostraban ([CloserWorkflowPage.jsx](../../frontend/src/pages/closer/CloserWorkflowPage.jsx)).
- Salen diez rutas del servidor que ya no llamaba ninguna pantalla ([closer.py](../../app/api/closer.py), [closer_followups.py](../../app/api/closer_followups.py), [comercial.py](../../app/api/comercial.py)).
- Thalamus › Equipo dice Personas y Disponibilidad; Horarios dice Disponibilidad y Horario ([Team.jsx](../../frontend/src/pages/agendas_v2/secciones/team/Team.jsx)).

### 30/12/2026 · Ficha: «Avisar en Ágora» al declarar una venta (ADR-W709)
- La casilla ya no dice Discord, y destildarla pide confirmación: sin ella la venta no sale en Wins ([TabResultado.jsx](../../frontend/src/components/ficha/tabs/TabResultado.jsx)). Mismo nombre en la 2ª llamada y en «Reenviar aviso».

### 30/12/2026 · Formularios: el botón «Vincular Lead» se vuelve a ver
- En modo claro era texto blanco sobre fondo claro ([FormsManagementPage.jsx](../../frontend/src/pages/shared/FormsManagementPage.jsx)).

### 30/12/2026 · Ventas: un pago repetido se pregunta y la tarjeta de Wins muestra el plan nuevo (ADR-W710)
- Si ya hay un pago igual de esa semana, la ficha pregunta si es el mismo. Si lo es, actualiza el reporte y las cuotas sin cargar otro ([pago_repetido_service.py](../../app/services/pago_repetido_service.py), [fichaApi.js](../../frontend/src/components/ficha/fichaApi.js)).
- La tarjeta sale cuando terminó de guardarse el plan de cuotas ([venta.py](../../app/services/discord_avisos/venta.py)).
- Corregida la venta con la seña repetida: 50 pagados y una cuota de 1.450.

### 30/12/2026 · Ficha: «Reenviar aviso» en cada pago (ADR-W711)
- Si una venta no salió en Wins, se reenvía desde el pago, sin entrar como operador ([ReenviarAviso.jsx](../../frontend/src/components/ficha/historial/ReenviarAviso.jsx), [ficha_pagos_service.py](../../app/services/ficha_pagos_service.py)).

### 30/12/2026 · Ficha: vuelve la pestaña Acciones
- La limpieza del 28/12 (`3fa586b3e`) borró la pestaña porque se cargaba con `import.meta.glob` y ningún import la nombraba; la ficha mostraba «todavía no está disponible». Vuelve con sus sub-vistas ([TabAcciones.jsx](../../frontend/src/components/ficha/tabs/TabAcciones.jsx)).
- Resultado y Acciones se cargan con `import()` directo: si falta el archivo, el build falla ([FichaLeadModal.jsx](../../frontend/src/components/ficha/FichaLeadModal.jsx)).
- «Dar de baja» y «Revertir baja» ya no dicen que se corta el acceso a la Academia: desde el 19/10 sigue hasta su vencimiento ([SubVistasCobro.jsx](../../frontend/src/components/ficha/acciones/SubVistasCobro.jsx)). En teléfono, las acciones van debajo de la deuda.

### 30/12/2026 · Auditoría: los colores con transparencia se ven
- Fondos suaves, bordes y sombras del color del tema (`bg-primary/20` y similares) no pintaban nada en reservas, Formularios, reporte de errores, botones y ventanas ([tailwind.config.cjs](../../frontend/tailwind.config.cjs)).
- Los ejemplos de los campos de reservas pasan al 70 % para que se lean ([FormInput.jsx](../../frontend/src/pages/public/booking/components/FormInput.jsx)).

### 30/12/2026 · Chat: imágenes, y mensajes de WhatsApp programados para un día y una hora (ADR-W712)
- El chat manda imágenes, con el botón o pegándolas ([Imagen.jsx](../../frontend/src/pages/inbox/conversaciones/Imagen.jsx), [escribir.py](../../app/automatizaciones/escribir.py)).
- El reloj del chat, en WhatsApp, programa una plantilla para el día y la hora que se elijan, aunque hayan pasado las 24 h ([programar_plantilla.py](../../app/automatizaciones/programar_plantilla.py), [ElegirPlantilla.jsx](../../frontend/src/pages/inbox/conversaciones/ElegirPlantilla.jsx)).
- Se elige si el mensaje programado sale igual cuando el lead responde antes. Migración `e3b8d5f1a746`.
- Plantilla `seguimiento_reagendar` enviada a Meta para su aprobación.
- Prendidos los recordatorios automáticos de 24 h y 1 h antes de la llamada. El de 24 h no sale a quien agendó con menos de 24 h ([agenda_auto.py](../../app/automatizaciones/agenda_auto.py)).

### 30/12/2026 · Workshop: los avisos de un flujo llevan al mensaje y dicen a cuántos les llega (ADR-W713)
- «N para revisar» abre el mensaje que tiene el problema; tocándolo de nuevo, el siguiente ([EditorFlujo.jsx](../../frontend/src/pages/workshop/broadcasts/EditorFlujo.jsx)).
- El aviso de las 24 h dice a cuántos les llega hoy («Hoy les llega a 0 de 2») y desaparece si les llega a todos ([revisar.js](../../frontend/src/pages/workshop/broadcasts/revisar.js), [flujo_doc.py](../../app/whatsapp/flujo_doc.py)).

### 30/12/2026 · Lautaro entra como closer
- Tiene cuenta de closer en Work (entra con Google) y ficha en Team. Dato en producción: se sumó al Segmento C, tercero después de Andy y Dari (cada horario va al primero de la lista que esté libre); recibe leads cuando cargue su horario, conecte Google Calendar y confirme su WhatsApp.
- Cobra el 10 % de sus ventas, sin sueldo base ([commission_service.py](../../app/services/commission_service.py), [comision_tasas_service.py](../../app/services/comision_tasas_service.py), [nomina_service.py](../../app/services/nomina_service.py), [finance.py](../../app/api/public/finance.py)). Las cuotas de sus ventas las cobra Marlon.

### 30/12/2026 · Se retira la página de reservas vieja (ADR-W714)
- Los links `/book/…` abren la agenda de Thalamus que corresponde ([LinkViejoDeReserva.jsx](../../frontend/src/pages/public/LinkViejoDeReserva.jsx)). No se borró ningún dato.
- Salen la página, seis rutas del servidor y el aviso con imagen de Discord que solo usaba ella ([public/__init__.py](../../app/api/public/__init__.py), [booking_avisos.py](../../app/services/booking_avisos.py)).

### 30/12/2026 · Ventas Elite: se guarda la oferta y la venta recargada toma la suscripción
- Lo que el closer ofrece en Elite Learners (individuales, grupales, correcciones) se perdía antes de guardar la venta: faltaba en la lista de campos permitidos. Ahora queda en la venta y viaja a la Academia ([ficha_acciones_service.py](../../app/services/ficha_acciones_service.py)). Se cargó, desde sus reportes, en las 3 ventas que lo habían perdido.
- Si una venta se borra y se vuelve a cargar con el mismo vencimiento, la nueva se queda con la suscripción y su programa ([subscription_service.py](../../app/services/subscription_service.py)). Caso: Javier Carpintero.

### 31/12/2026 · Portal: Anuncios, Comercial, Closing y Sales Max (ADR-W715)
- Cambian de nombre Marketing, Ventas, Cierres y Sales Maximization, en el Portal, el dock y los textos que los nombran ([areas.js](../../frontend/src/utils/areas.js), [cuentasVinculadas.js](../../frontend/src/utils/cuentasVinculadas.js)). Las rutas no cambian.

### 31/12/2026 · Workshop: quién agenda y quién compra (ADR-W716)
- Rendimiento de Workshop suma cuatro paneles: el camino del anuncio a la venta por país, quién agenda y quién compra (país, segmento, etapa, examen, inversión, quién decide), el público de Meta por edad y género, y quién entra a la clase ([workshop-publico/](../../frontend/src/pages/admin/marketing/workshop-publico/), [workshop_publico_service.py](../../app/services/workshop_publico_service.py)).
- El público de Meta se puede pedir para Workshop y por género ([meta_audiencia_service.py](../../app/services/meta_audiencia_service.py)).

### 31/12/2026 · Portal: las áreas en cinco grupos, con la ciudad (ADR-W717)
- El Portal es una ciudad de noche con un edificio y una lámina por grupo: Ventas, Marketing, Sistemas, Dirección y Learning ([PortalCiudad.jsx](../../frontend/src/pages/auth/ciudad/PortalCiudad.jsx), [grupos.js](../../frontend/src/pages/auth/ciudad/grupos.js)).
- «Simular a alguien» se llama Simulador, también en el menú ([DockSecciones.jsx](../../frontend/src/pages/comercial/components/DockSecciones.jsx)).

### 31/12/2026 · Portal: Setting y Triage en Ventas, Producción en Marketing (ADR-W718)
- Mario confirmó el lugar provisorio de las tres; en pantalla no cambia nada ([grupos.js](../../frontend/src/pages/auth/ciudad/grupos.js)).

### 31/12/2026 · Workshop: la clase por país cuenta a todos los asistentes
- «En la clase» de la tabla por país mostraba solo a los de país conocido (56) y parecía menor que las agendas. Los no reconocidos van en «Sin país» y la columna suma a todos (375 en diciembre), también en su lista ([workshop_publico_service.py](../../app/services/workshop_publico_service.py), [PaisesWorkshop.jsx](../../frontend/src/pages/admin/marketing/workshop-publico/PaisesWorkshop.jsx)).
- La columna «Presentes» pasa a «Show up»: son los que se presentaron a la llamada de venta, no a la clase.
- Se retira la tabla «Campañas, conjuntos y anuncios de Workshop» de Rendimiento, con «Corregir embudos» y «Ver en Meta». El embudo de un anuncio se cambia en Etiquetar anuncios ([RendimientoWorkshop.jsx](../../frontend/src/pages/admin/marketing/anuncios/RendimientoWorkshop.jsx)).

### 31/12/2026 · Anuncios: Show up y Close rate en dos tarjetas
- En Setting, Workshop y General, «Presentación» deja de ser una tarjeta: Show up muestra agendas, decisores y presentación; «Close rate by call», por presentación y con seña (el ticket queda solo en Cash collected) ([Cierre.jsx](../../frontend/src/pages/admin/marketing/setting-analizar/Cierre.jsx)). En Workshop, el botón de profundizar baja a «Quién agenda y quién compra».
- Tarjetas rediseñadas: dos filas de tres (la plata arriba, el recorrido abajo), rótulos sin cortar, barra solo en los porcentajes y el aura de un solo color ([tiles.css](../../frontend/src/pages/admin/marketing/setting-analizar/tiles.css)).

### 31/12/2026 · Anuncios: el triage deja de contar en el close rate (ADR-W719)
- Decisores, presentación y close rate cuentan solo llamadas de closers en Setting, Workshop y General. Show up muestra el total y, debajo, closers y triage. Close rate, by call y por presentación, con y sin seña ([TilesCierre.jsx](../../frontend/src/pages/admin/marketing/setting-analizar/TilesCierre.jsx), [setting_cierre_service.py](../../app/services/setting_cierre_service.py)).
- Nuevo «Recorrido de las agendas»: closing directo, por triage, solo triage y sin su llamada, con el paso de triage a closing ([RecorridoAgendas.jsx](../../frontend/src/pages/admin/marketing/setting-analizar/RecorridoAgendas.jsx), [recorrido_agendas_service.py](../../app/services/recorrido_agendas_service.py)).
- En General, Show up y Close rate quedaban cargando desde el ADR-W692: vuelven a pedir sus datos ([Resultados.jsx](../../frontend/src/pages/admin/marketing/unificado/Resultados.jsx)).
- Workshop: «Del anuncio a la venta, por país» se ve en flujo animado o en tabla, y las dos tablas se ordenan tocando el título de cada columna ([FlujoPaises.jsx](../../frontend/src/pages/admin/marketing/workshop-publico/FlujoPaises.jsx), [orden.jsx](../../frontend/src/pages/admin/marketing/workshop-publico/orden.jsx)).

### 31/12/2026 · Workshop: Evolución con métricas superpuestas y paneles animados (ADR-W720)
- Los tres gráficos por día pasan a uno solo: hasta tres métricas juntas por día, semana, quincena o mes, y una línea que dice si se mueven juntas ([Evolucion.jsx](../../frontend/src/pages/admin/marketing/anuncios/Evolucion.jsx), [tramosEvolucion.js](../../frontend/src/pages/admin/marketing/anuncios/tramosEvolucion.js)). Las ventas, el cash y los leads por día salen de los mismos cobros y clics que las tarjetas ([fuentes_service.py](../../app/services/fuentes_service.py), [workshop_meta_service.py](../../app/services/workshop_meta_service.py)).
- «Quién agenda y quién compra», «Público de Meta» y «En la clase» se dibujan con puntos por persona, anillos y barras enfrentadas, con entrada animada ([Dibujos.jsx](../../frontend/src/pages/admin/marketing/workshop-publico/Dibujos.jsx), [useEntrada.js](../../frontend/src/pages/admin/marketing/workshop-publico/useEntrada.js)).

### 31/12/2026 · Anuncios: Show up y Close rate dibujados
- Show up: el total se abre en dos ramas, Closers y Triage, y de Closers cuelgan Decisores y Presentación. Close rate: una barra por fila (by call, por presentación) cuyo largo es su base; el tramo lleno son las ventas y el claro, las señas. Las cuentas quedan al pasar el mouse. En Setting, Workshop y General ([DibujosCierre.jsx](../../frontend/src/pages/admin/marketing/setting-analizar/DibujosCierre.jsx)).

### 31/12/2026 · Inbox: mensajes de inactividad más directos (ADR-W648)
- Con Inactividad prendida, Clase, Guías y Direct Sale mandan primero el link del grupo de WhatsApp y después preguntan el perfil. Otra carrera va directo a su objetivo y, cuando lo cuenta, el flujo termina sin contestarle y sigue un setter; en Clase y Guías, también estudiante. En Direct Sale, el cierre de estudiante nombra su problema ([inactividad_flujos.py](../../scripts/inactividad_flujos.py)).
- Todos los mensajes de inactividad llevan el grupo nuevo (clase del 3/1) y ninguno dice el día. Los flujos de siempre no cambian.
- Se prendió la inactividad en producción. Para volver atrás: el interruptor de Inbox › Campañas, o `python scripts/inactividad_flujos.py --apagar`.
- Corregido: quien comentaba una publicación recibía solo «Buenas». Ahora le llega todo en un mensaje, con el link y los botones ([motor.py](../../app/automatizaciones/motor.py)).

### 31/12/2026 · Diferencias: cada fila dice su procesador
- Columna «Procesador» (Stripe, Hotmart o PayPal) al lado del cliente, con los colores de Procesadores; el buscador también la encuentra. En «Bancos» la plataforma se nombra solo si el cobro entró por otra que la reportada ([FilaDiferencia.jsx](../../frontend/src/pages/comercial/components/finanzas/diferencias/FilaDiferencia.jsx)).
- En pantallas angostas la tabla se desliza dentro del panel en vez de ensanchar la vista ([diferencias.css](../../frontend/src/pages/comercial/components/finanzas/diferencias/diferencias.css)).

### 31/12/2026 · Payroll: cobros heredados de otro closer y recibo con vista previa (ADR-W721)
- Los cobros de otro mes que se le pagan a otro closer se ven con su cliente en Comisiones y en el recibo ([nomina_service.py](../../app/services/nomina_service.py), [PanelComision.jsx](../../frontend/src/pages/comercial/components/finanzas/app/PanelComision.jsx)).
- «Ver recibo» muestra la hoja y desde ahí se descarga el PDF ([Recibo.jsx](../../frontend/src/pages/comercial/components/finanzas/app/Recibo.jsx)).

### 31/12/2026 · Finanzas: sección Personal (ADR-W722)
- Total en reales y en dólares, saldo en reales editable, gastos por pagar y pagados, y cuánto se puede gastar ([VistaPersonal.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaPersonal.jsx), [finance_personal.py](../../app/api/public/finance_personal.py)). Solo la ve su dueño.

### 31/12/2026 · Finanzas: el recibo se abre como un PDF y el dock queda más limpio
- Corregido: con el panel de una persona abierto en Payroll, ningún clic respondía («Ver recibo», «Ajustes»). El título usaba la clase `.pt`, que en el Portal es una capa fija a pantalla completa; ahora es `.fz-pt` ([finanzasApp.css](../../frontend/src/pages/comercial/components/finanzas/app/finanzasApp.css)).
- «Ver recibo» abre la hoja A4 como un PDF que se despliega, con «Descargar» en la barra; en modo liviano o con «reducir movimiento» aparece ya abierta ([Recibo.jsx](../../frontend/src/pages/comercial/components/finanzas/app/Recibo.jsx)).
- El dock de Finanzas ya no lleva «Falta pagar» ni los accesos fijados de Pedidos y Pedido a los devs, que siguen en Toolbox (`sinFijadas` en [DockSecciones.jsx](../../frontend/src/pages/comercial/components/DockSecciones.jsx)).
- Personal: categorías nuevas y montos negativos para descuentos y reintegros ([personalModelo.js](../../frontend/src/pages/comercial/components/finanzas/app/personalModelo.js), [finance_personal.py](../../app/api/public/finance_personal.py)).

### 31/12/2026 · Personal: Disponible, Proyección de gastos y Te sobra
- La cuenta se lee de arriba abajo en tres pasos, en dólares y con los reales debajo: lo disponible (Profit más lo que está en reales), menos la proyección de gastos, lo que sobra. Las tres barras usan la misma escala ([VistaPersonal.jsx](../../frontend/src/pages/comercial/components/finanzas/app/VistaPersonal.jsx)).

### 31/12/2026 · Lauti reemplaza a Andy en el reparto de agendas
- Dato en producción (grupos de Team), sin cambio de código: Decide solo, Alfa, A, B y C se reparten 50/50 entre Marlon y Lauti; D sigue con Dari. Andy sale de todos los grupos y de la lista para pasar leads; conserva las agendas que ya tenía.
- Respaldo, solo si ninguno de los dos tiene lugar o al lead no le sirve ningún horario: Mario en Decide solo, Alfa y A; Mario y Dari en B; Dari en C.
- Lauti recibe por el link cuando conecte Google Calendar y confirme su WhatsApp. Marlon tiene el horario vacío desde el 31/12.

### 31/12/2026 · Guías que se hacen en la cuenta real: «Conectá todo para recibir agendas» (ADR-W723)
- La guía resalta cada botón de Configuración, espera a que la persona lo haga y avanza sola: Google Calendar, WhatsApp y horario. Al volver de Google sigue donde estaba, y al final dice qué quedó conectado ([EnVivo.jsx](../../frontend/src/guias/practica/EnVivo.jsx), [recibirAgendas.js](../../frontend/src/guias/practica/escenarios/recibirAgendas.js)).
