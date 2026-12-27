# Agendas 2.0 — backend

Este es el backend de Learnation Thalamus. La **configuración** (funnels, formularios, equipo, prioridades, eventos) vive en tablas propias `sched_*`. Las **agendas** no: cada reserva del link público se escribe en la operación como cualquier otra agenda de NeurOPS (`Appointment` + su espejo `FinancialAgenda`) y crea el evento en el Google Calendar del closer con Meet. No pasa por n8n. Discord y WhatsApp al lead todavía no.

## Módulo

```
app/agendas_v2/
  nucleo/        Port 1:1 de frontend/src/pages/agendas_v2/core (sin Flask ni base). Mismos nombres, en snake_case.
  modelos.py     Tablas sched_*
  servicio.py    Lectura y escritura de documentos, versión, disponibilidad y reservas con bloqueo
  operacion.py   Escribe la reserva en la operación: cliente, Appointment, FinancialAgenda, evento de Calendar y aviso a Discord
  paquete.py     Configuración con IA: el prompt que se exporta y la importación del JSON («paquete»)
  api_admin.py   /api/agendas-v2/*          sesión + rol admin o director_comercial; setter solo lee (CSRF activo)
  api_publico.py /api/agendas-v2/publico/*  anónimo, exento de CSRF, con límite por IP
tests/agendas_v2/  test_nucleo.py (mismos casos que core/nucleo.test.js), test_api_admin.py, test_api_publico.py
```

## Tablas

| Tabla | Clave | Contenido |
|---|---|---|
| `sched_funnels`, `sched_formularios`, `sched_grupos`, `sched_eventos`, `sched_roles` | `id` String(40) | `datos` JSON: el documento normalizado, sin `id`. `orden`, `creado_en`, `actualizado_en`, `actualizado_por_id` (users) |
| `sched_personas` | `id` String(40) | Lo mismo más `email` y `user_id` (users, nullable). `user_id` se completa solo si el email coincide con una cuenta de la app; lo usa el paso 3 |
| `sched_config` | `clave` String(40) | `datos` JSON. Claves: `integraciones` y `version`, un contador que sube con cada escritura |
| `sched_perfiles` | `user_id` (users) | `datos` JSON: perfil de Thalamus de cada usuario |
| `sched_intentos` | `id` Integer | Un lead que dejó sus datos en un link y **no agendó**: `evento_id`, `funnel_id`, `email`, `estado` (`incompleta` o `descalificada`), `paso` (1 contacto, 2+j respondió la pregunta j, n+2 llegó al calendario; nunca baja), `resp` JSON, `origen`, `setter_user_id`, `creado_en`. Uno por lead y evento. Si agenda, sus incompletos se borran: desde ahí cuenta la `Appointment`. Es lo que usa Stats para ver dónde se caen |

Columnas que Agendas 2.0 agregó a la operación (opcionales, NULL en lo que entra por n8n):

| Tabla | Columna | Contenido |
|---|---|---|
| `appointments` | `agenda_payload` JSON | La agenda completa: el contrato de `armar_reserva` (`version: 1`: respuestas con el texto de cada pregunta, nota, prioridad, regla, origen, duración, lead) más `evento_nombre`, `closer_user_id`, `setter_user_id`, `meet` (link de Meet) y, si se reprogramó, `reprogramada_desde` |
| `clients` | `formulario_payload` JSON | El último formulario que completó el lead, también si no calificó (los descalificados quedan como cliente, sin agenda) |

`financial_agendas.raw_data['agendas_v2']` lleva el mismo payload que la `Appointment`.

Todo documento que entra pasa por el normalizador de `nucleo/normalizar.py`, el mismo esquema que el frontend. Lo que no cumple el esquema se corrige o se descarta; nunca se guarda tal cual.

## API de gestión: `/api/agendas-v2`

Pide sesión y rol `admin` o `director_comercial`. Si no hay sesión responde 401; si el rol no corresponde, 403.

**El setter mira (10/10/2026).** Con rol activo `setter` solo responden los GET `/estado`, `/estadisticas`, `/version`, `/ocupacion`, `/fichas` y `/usuarios`; todo lo demás (escribir documentos, perfil, integraciones, el paquete con IA y su prompt) da 403. Lo que lee va sin datos personales de otros: `/estado` trae `solo_lectura: true`, las personas de Team sin `email` y cada reserva solo con `id, estado, inicio_ms, fin_ms, duracion_min, margen_min, closer_id, evento_id, funnel_id, creada, cancelada` (sin el lead, sus respuestas ni el Meet); `/ocupacion`, cada evento con `titulo: null` y cada agenda de n8n con `nombre: null`; `/usuarios`, sin `email`. La pantalla se pone en solo lectura con esa marca (`frontend/src/pages/agendas_v2/ui/soloLectura.js`).

| Método | Ruta | Cuerpo | Respuesta |
|---|---|---|---|
| GET | `/estado` | — | `{cols: {funnels, formularios, personas, grupos, eventos, roles}, perfil, integ, reservas, zona, version, solo_lectura}`. `zona`: la zona horaria de quien mira (la del país de su WhatsApp; sin número, la que eligió; si no, `null` y decide el navegador): la semana del equipo en Available se muestra en esa hora. `reservas`: las `appointments` con `agenda_payload` de los últimos 35 días y futuras, en el formato de `adaptadorLocal` (`id` = id de la Appointment, `inicio_ms`, `fin_ms`, `estado` `agendada` o `cancelada`, y los campos del payload). Thalamus no cancela ni reprograma: eso lo hace el closer en NeurOPS |
| GET | `/estadisticas` | — | `{leads: [{t, ev, llego, desc, agenda, score, closer, setter, origen, grupo, inicio, cancelada?, id?, nombre?, segmento?, estado?, evento?, tipo?}], otras: [...]}`: los últimos 180 días para Stats y Agendas. `leads`: las `appointments` con `agenda_payload` (`agenda: true`, `llego: 999`, `t` = cuándo se creó, `inicio` = el horario, `closer` = id de la persona de Team, `setter` = usuario, `segmento` = Alfa/A/B/C/D, `estado` = agendada/reagendada/cancelada, `resultado` = cómo terminó según Closing o Triage: pendiente, confirmada, no_show, seguimiento, venta, descartado…, `movida` = si se reagendó, `dur` = minutos) y los `sched_intentos` (`llego` = su paso, `desc` si no calificó). `otras`: las que carga el equipo, con `via` (segunda/pase/adicional/manual); Stats no las cuenta. Las sesiones Momentum de alumnos no van. En solo lectura, sin `nombre`. Las visitas al link sin datos no se registran |
| GET | `/version` | — | `{version}` (el frontend lo consulta cada 15 s para traer cambios de otros) |
| GET | `/usuarios` | — | `{usuarios: [{id, nombre, email, rol, tz, calendar, yo}]}`: closers y setters activos de la app (`yo`: el de la sesión). Team suma personas solo desde esta lista, con su email, así cada persona queda unida a su cuenta (`sched_personas.user_id`) |
| GET | `/ocupacion?desde&hasta` | — | `{ocupacion: {persona_id: {estado, franjas: [[inicio_ms, fin_ms]], eventos: [{inicio, fin, titulo}]}}}`: lo ocupado en los calendarios de conflicto de Google de cada persona de Team, para Available. `franjas`, ya unido (lo que se pisa queda en un tramo); `eventos`, cada uno con su título solo si es del calendario de agendamiento (`null` en sus otros calendarios, si es privado o confidencial, o si el calendario solo deja ver libre/ocupado); los que van sin título traen `calendario`, el nombre del calendario de donde salen. `agendas`: las agendas de n8n de ese closer en el rango (`{id, inicio, fin, nombre, estado, resultado}`), con `estado` `vigente`, `cancelada` (marcada cancelada o reprogramada) o `sin_evento` (sigue vigente en NeurOPS pero ya no está en su Google Calendar: probablemente se canceló en Calendly). `trazas`: `{appointment_id: {estado, vinculo, inicio_nuevo?}}` de todas sus agendas en el rango (de los dos sistemas): qué pasó con su evento en Calendar. `vinculo`: cómo se encontró su evento (`propio`: lo creó NeurOPS; `email`: el de esa hora con el lead invitado; `nombre`: el único de esa hora con su nombre en el título). `estado`: `ok`, `cancelado`, `borrado`, `movido` (con `inicio_nuevo`), `disponible` (marcado «Disponible»), `rechazado` (el lead rechazó la invitación), `sin_vincular` (no se encontró su evento) o `sin_dato`. El vínculo se guarda en la agenda (`calendar_evento_id`, `calendar_id`, `calendar_vinculo`), aparte de `google_event_id`: solo se lee, nunca se toca el evento. Cada agenda de n8n trae su traza en `calendar`, y si está vinculada manda sobre la coincidencia por hora. Las reservas de `/estado` traen `cancelada`: si dejaron de estar agendadas por cancelarse o reprogramarse (y no porque el closer ya las procesó). Cuenta lo mismo que freebusy: sin cancelados, «Disponible» ni rechazados. `estado`: `ok`, `error` (Google no respondió: el visor no lo muestra como libre), `sin_google` o `sin_usuario`. Rango en ms, de hasta 10 días (400 si no). Se guarda 2 min por closer y rango, aparte de lo que usa el motor |
| GET | `/fichas?desde&hasta` | — | `{fichas: {appointment_id: {id, fecha, fuente, closer, setter, pre_call, post_call, asistio, presento, no_cerrada, retraso_dias, ya_paso, descartada}}}`: la fila de Closing (`ComercialService.agendas`, la de la tabla Agendas de Revisar) de cada agenda que empieza en el rango, de los dos sistemas, para el Filtro completo de Available. Sin el contacto del lead (nombre, email, instagram, teléfono). `pre_call` y `post_call` son chips `{key, label}`. El mismo rango que `/ocupacion` (hasta 10 días, 400 si no). El setter también la lee |
| POST | `/eventos/<id>/prueba` | `{grupo, mas?}` | `{version, slots: [{t, p, extra?}], hay_mas, grupo, regla, desborde}` (`mas`: como si tocara «Ningún horario me sirve»): la prueba por segmento de Thalamus (`/agendas-v2?probar=<id>&seg=<segmento>`). Lo que vería un lead de esa prioridad salteando el formulario: los mismos horarios que la página pública (closers elegibles, sus agendas y su Google Calendar), con el closer de cada uno. Usa la versión publicada, o el borrador si nunca se publicó (`version`). No agenda nada. 404 si el evento no existe |
| GET | `/turnos-lead` | `?tz` | `{links: [{id, nombre, evento, ruta, setting, reservas, antel, tz, dias: [{clave, dow, ventana}], segmentos: [{id, nombre, sesion, duracion, slots: [{t, p}], ve: [t]}]}], personas: {id: nombre}, codigo}`: Turnos › «Lo que ve el lead» (ADR-W226). Por cada link publicado con segmentación, lo que ve ahora un lead de cada segmento: su sesión (la de su regla), el mínimo diario y lo ocupado de verdad. `slots` cubre 10 días; `ve` son los que ofrece hoy la ventana del link. `codigo`: el del setter que pide (para copiar su link de Setting). También la lee el setter |
| PUT | `/eventos/<id>/dias` | `{n: 1–30, tipo: habiles\|corridos}` | `{reservas, version}`: la ventana «N días» del link, en el borrador y en lo publicado a la vez (el link cambia ya, sin Publicar). También la puede usar el setter. 400 si los días no son válidos, 404 si el evento no existe o no está publicado |
| PUT | `/<col>/<id>` | documento completo (sin `id`) | `{doc, version}`. Crea o reemplaza |
| PATCH | `/<col>/<id>` | campos sueltos | `{doc, version}`. Mezcla con lo guardado y normaliza; 404 si no existe |
| DELETE | `/<col>/<id>` | — | `{ok, version}` |
| PUT | `/perfil` | perfil | `{perfil}` (del usuario de la sesión) |
| GET | `/paquete/prompt` | — | `{prompt}`: el prompt para Claude/ChatGPT, con el formato del paquete y el equipo real de Team (por email) |
| POST | `/paquete` | `{paquete, simular}` | Valida el JSON que devolvió la IA. Con `simular`: 200 `{resumen}` sin escribir. Si no: 201 `{resumen, creados: {prioridades, formulario, funnel, evento}, version}`, todo en una transacción. Inválido: 400 `{code: 'invalido', errores: [...]}` (cada error dice dónde). Siempre crea documentos nuevos (un slug de funnel repetido es error), referencia al equipo por email y deja el evento **sin publicar** |
| PUT | `/integraciones` | integ | `{integ, version}` |

`col` ∈ `funnels | formularios | personas | grupos | eventos | roles`. `archivado` (eventos y funnels, `false` si falta) solo lo saca de la lista de activos: no corta el link. `id`: `^[A-Za-z0-9_-]{1,40}$`.

## API pública: `/api/agendas-v2/publico`

Sin sesión. Solo trabaja con la **versión publicada** de un evento activo cuyo funnel también está activo. Nunca devuelve emails ni horarios del equipo; recién con la agenda tomada el lead ve el nombre de su consultor. La copia del formulario que guarda la publicación se pone al día sola cada vez que se guarda el formulario (`republicar_form`): editar un formulario cambia sus links en vivo, y lo demás del evento sigue esperando a que se publique.

| Método | Ruta | Cuerpo | Respuesta |
|---|---|---|---|
| GET | `/eventos/<funnel_slug>/<evento_slug>` y `/eventos/<evento_slug>` | — | `{evento, form, funnel: {nombre, slug}}`. `evento`: solo los campos que necesita la página (`id`, `nombre`, `slug`, `duracion`, `reservas`, `antel`, `paso`, `zona`, `desc`, `redir`). Si no está disponible: 404 `{code: 'no_disponible'}` |
| POST | `/eventos/<evento_id>/horarios` | `{resp, tz}` | `{slots: [ms...]}`: inicios libres para esas respuestas, calculados en el servidor sin decir de qué closer es cada uno |
| POST | `/eventos/<evento_id>/conocido` | `{email}` o `{telefono, pais}` | El lead que ya agendó antes (se lo busca por email o por WhatsApp, 10 pedidos por minuto por IP). `{conocido: false}`, o `{conocido: true, completos, datos: {nombre, telefono, instagram}, proxima: {inicio} \| null, respuestas: {enviado, no, url} \| null}`: solo el primer nombre, el WhatsApp y el Instagram **tapados** (`+59 ••• 567`, `@an•••`), y el horario de su próxima agenda vigente. `completos`: lo guardado alcanza para los datos de contacto obligatorios de ese formulario (correo incluido). `respuestas`: su último envío fue a este mismo formulario y las preguntas no cambiaron; las respuestas no viajan, solo cómo terminaría con ellas (`no`: no califica, `url`: una regla lo manda a otra página) |
| POST | `/eventos/<evento_id>/avance` | `{resp, pais, origen, en_calendario, datos_guardados?, respuestas_guardadas?}` | 204. El lead avanzó un paso después de dejar sus datos (60 pedidos por minuto por IP): crea o actualiza su `sched_intentos`. Sin un email válido en `resp` (o guardado, con `datos_guardados`) no se registra nada. Solo para Stats: la página no espera la respuesta |
| POST | `/eventos/<evento_id>/sin-horario` | `{texto, resp, pais, origen, datos_guardados?, respuestas_guardadas?}` | 204. Antes de agendar, ningún horario le sirve y escribe cuándo puede (ADR-W671): queda en `sched_intentos.resp._horarios` y se vuelve a avisar por Discord. 400 `{code: 'sin_texto'}` o `{code: 'sin_datos'}` (sin email válido). 10 por minuto por IP |
| POST | `/reservas` | `{evento_id, resp, pais, tz, inicio (ISO o null), origen, si_ya_tiene?, datos_guardados?, respuestas_guardadas?}` | 201 `{reserva: {id, inicio, fin, duracion, consultor: {nombre, color}, token}}` (`token`: firmado, para `/reservas/sin-horario`). Con `datos_guardados: true` (el lead que vuelve confirmó sus datos) el servidor completa correo, nombre, WhatsApp e Instagram con lo que ya tiene de ese email o WhatsApp (lo que el lead volvió a escribir de los dos vale). Con `respuestas_guardadas: true` (confirmó que sigue todo igual) completa las respuestas del formulario con su último envío; `/horarios` también acepta `respuestas_guardadas` y `pais` para segmentar con esas. Descalificado: 201 `{descalificada: true}`. Horario ocupado: 409 `{code: 'ocupado'}`. El lead ya tiene una agenda próxima: 409 `{code: 'ya_tiene', agenda: {inicio}}`; la página le pregunta y repite el pedido con `si_ya_tiene: 'reprogramar'` (mueve la anterior) o `'adicional'` (crea otra y avisa al closer para que decida si cancela la anterior). Datos inválidos: 400 `{code: 'invalido', errores}` |
| POST | `/reservas/sin-horario` | `{token, texto}` | 204. El lead ya agendó y avisa que ningún horario le sirve (ADR-W199): se guarda en `agenda_payload.sin_horario = {texto, en}`, la agenda sigue y la tarjeta del closer y del triage dice «Reagendar: ningún horario le sirve». Token vencido o falso: 400 `{code: 'token'}`; sin texto: 400 `{code: 'sin_texto'}`. 10 por minuto por IP |

**Disponibilidad real.** Los horarios y la reserva usan solo closers **elegibles**: la persona de Team tiene el email de un usuario activo de la app y ese usuario conectó su Google Calendar (`google_calendar_tokens`). Al resto se lo trata como sin horario, así que la prioridad desborda a la siguiente. A cada closer elegible se le resta lo que ya tiene ocupado: sus agendas vigentes en la operación (`appointments` sin procesar, ni canceladas ni reprogramadas). Las de Agendas 2.0 bloquean su sesión y su margen (`duracion_min` + `margen_min` del payload); las que entran por n8n, 60 minutos, porque esa tabla no guarda duración. También se resta lo que cada closer tiene en sus **calendarios de conflicto** de Google (como en Calendly: los elige en Configuración › Integraciones; si no eligió, el de destino y el principal), con `freebusy`, hasta 60 días hacia adelante y con 2 minutos de caché por closer. Los eventos marcados «Disponible» y los cancelados no bloquean. Al confirmar se vuelve a consultar ese horario sin caché. Si Google no responde, se ofrece igual (se prefiere una superposición ocasional a perder agendas). **Google Calendar manda:** con el calendario del closer leído, una agenda vigente en NeurOPS solo bloquea si a esa hora hay algo ocupado en su Calendar; la que se canceló, se borró o se marcó «Disponible» deja el horario libre aunque en NeurOPS siga abierta (no se la toca, y la reserva nueva a esa misma hora se crea igual). Sin poder leer su calendario, y en los 10 minutos después de tomada (caché o evento en camino), la agenda bloquea como siempre. Available hace lo mismo. Google también se lee para saber si el lead «ya tiene» una agenda próxima: una agenda cuyo evento el closer canceló o borró en su Calendar no cuenta (si Google no lo confirma, sigue contando), y no se toca en NeurOPS.

**Sesiones de cada closer.** El evento propone `duracion` (5 a 240 min) y `margen` (0 a 120 min, después de cada sesión); cada persona de Team puede ajustarlos por evento en `sesiones: {evento_id: {duracion?, margen?}}`: lo que no ajustó toma la propuesta. Lo ajusta el closer en su Configuración (`GET/PUT /api/auth/me/sesiones`, solo eventos que no son de un closer en particular) y la dirección comercial en Team o en el evento. Los horarios de cada closer se **encadenan** para que le entren la mayor cantidad de agendas: en cada franja de su horario la primera sesión arranca al principio y cada una empieza donde termina el margen de la anterior; esas franjas son **fijas** (ADR-W182): si una no está libre (una agenda o un evento de Google), se saltea y se ofrece la siguiente de la grilla, sin correr la cadena. La sesión tiene que entrar en el horario (el margen del final puede pasarse) y sesión + margen no pueden pisar nada. Con 45 + 15 desde las 9:00, el lead solo ve 9:00, 10:00, 11:00… El `paso` (intervalo) del evento ya no se usa. El lead ve la duración propuesta; la reserva guarda la del closer que tocó (`duracion_min`, lo que dura la invitación de Google y lo que se le confirma) y su `margen_min`, que el lead nunca ve. Los eventos propios de un closer (persona fija) usan su propia duración y margen. Un `margen` de 0 no se escribe en `publicado`, así lo publicado antes sigue igual.

En `POST /reservas` el servidor no confía en nada de lo que calculó el cliente:

1. Valida cada respuesta con `validar_respuesta`, sobre las preguntas de la versión publicada.
2. Si alguna opción descalifica, busca o crea el **cliente** con su `formulario_payload` y termina: sin agenda.
3. Si no, recalcula la asignación con las agendas reales y busca el horario pedido.
4. Toma el closer de ese horario, lee su Google Calendar sin caché y recién después bloquea su usuario (`SELECT … FOR UPDATE` sobre `users`). Google va antes porque renovar el token hace commit, y un commit suelta el bloqueo.
5. Ya bloqueado, vuelve a comprobar que el closer no tenga otra agenda vigente en ese rato (su sesión más su margen). Dos leads que piden el mismo closer a la vez quedan en fila: el segundo lee después del commit del primero y recibe 409 `ocupado`; si es el mismo lead confirmando dos veces, recibe la agenda que ya tomó. Justo antes de escribir se bloquea y se comprueba otra vez, porque buscar la agenda previa del lead también lee Google.
6. Escribe en la operación (`operacion.py`), por el mismo camino que la «Nueva agenda» manual del closer:
   - cliente: `BookingService.find_or_create_client` (email, teléfono, Instagram) y su `formulario_payload`;
   - si el cliente ya tiene una agenda futura abierta (de Agendas 2.0 o de n8n), **la reprograma**: la mueve al horario y closer nuevos, marca `is_rescheduled` y actualiza su `FinancialAgenda`;
   - si no, `BookingService.create_appointment` (notifica al closer y a admin) y el espejo `sync_appointment_to_financial_agenda` (que reconcilia duplicados).
7. Ya guardada la agenda, crea el evento en el Calendar del closer (`GoogleService.crear_evento_con_meet`): título `<evento>: <lead> y <closer>`, el formulario en la descripción, link de Meet y el lead invitado por mail. Si la agenda se reprogramó, borra el evento anterior. **Si Google falla, la agenda queda igual** y se avisa a admin y al closer (`Notification`) para crearlo a mano.

8. Avisa al canal de ventas de Discord con un embed (lead, closer, horario de Bolivia, setter u origen, prioridad, nota, contacto, formulario y Meet). El webhook se lee de la variable de entorno `DISCORD_AGENDAS_WEBHOOK`; si falta o Discord falla, solo queda en el log.

Si el mismo lead (mismo email) manda dos veces el mismo horario, se devuelve la agenda que ya existe.

**Límite por IP** (en la base, compartido entre los workers; ver `app/services/limite_intentos.py`): 30 pedidos por minuto a `/horarios` y 10 por minuto a `/reservas`. Al pasarlo responde 429. La IP es `request.remote_addr` (ProxyFix), no el primer valor de `X-Forwarded-For`, que lo escribe el visitante.

## API de agenda para la Academia: `/api/external/academy/agenda`

Thalamus como **servicio** para las sesiones del programa que agenda el equipo de fulfillment de la Academia (código en `app/api/external/agenda.py`). La Academia decide todo y lo manda en cada pedido: quién da la sesión, duración, margen y horario semanal. Acá **no se guarda** horario, persona (`sched_personas`), funnel ni reserva, y nada toca `appointments`, `clients`, `financial_agendas` ni Discord de ventas. Thalamus pone lo ocupado en Google Calendar, el cálculo del núcleo (`slots_persona`), el evento con Meet que invita al alumno y el WhatsApp a quien da la sesión.

**Auth:** `Authorization: Bearer ACADEMY_INBOUND_API_TOKEN` (el mismo de `/api/external/academy`).

**Cuentas:** usuarios con el rol `fulfillment` (principal o adicional), buscados por email. No tienen pantallas en NeurOPS. Si el email ya es de una cuenta con otro rol, el alta solo le suma `fulfillment` y no toca su número ni su zona.

| Método y ruta | Cuerpo | Respuesta |
| :--- | :--- | :--- |
| `PUT /equipo` | `{email, nombre, tz, telefono}` | estado |
| `GET /equipo/<email>` | – | estado: `{email, calendar: conectado\|vencido\|no, calendario_elegido, whatsapp: confirmado\|pendiente\|sin_numero, numero, invitar_personal, lista}` |
| `POST /equipo/<email>/google` | `{volver}` (ruta de la Academia) | `{url}` |
| `GET /equipo/<email>/calendarios` | – | `{cuenta, calendarios: [{id, nombre, principal, escribe}], destino, conflicto, invitar_personal}` |
| `POST /equipo/<email>/calendarios` | `{nombre}` | crea un calendario en la cuenta conectada y lo deja como el suyo |
| `PUT /equipo/<email>/calendarios` | `{destino, conflicto: [ids], invitar_personal}` | lo mismo que el GET |
| `POST /equipo/<email>/whatsapp/prueba` | – | `{comprobante}` |
| `POST /equipo/<email>/whatsapp/confirmar` | `{comprobante}` | estado |
| `POST /horarios` | `{email, tz, horario, duracion, margen, antel_min, dias, ocupado: [{inicio, fin}], fresco}` | `{slots: [ms], google}` |
| `POST /reservas` | `{email, tz, inicio, duracion, titulo, descripcion, invitado: {nombre, email}, aviso: {sesion, alumno}}` | `{event_id, calendar_id, meet}` |
| `PATCH /reservas/<event_id>` | `{email, calendar_id, inicio, duracion}` | `{ok}` |
| `DELETE /reservas/<event_id>` | `{email, calendar_id}` | `{ok}` |
| `POST /reuniones` | `{email, tz, fecha, hora, duracion, dias, titulo, descripcion, invitados, saltear, hasta?}` | `{event_id, calendar_id, meet}` |
| `PATCH /reuniones/<event_id>` | lo mismo + `calendar_id` | `{ok}` |
| `DELETE /reuniones/<event_id>` | `{email, calendar_id}` | `{ok}` |
| `POST /reuniones/notas` | `{email, meet}` | `{ok}` · 409 `permiso` · 502 |
| `GET /equipo/<email>/eventos?desde&hasta` | – (ms, hasta 10 días) | `{eventos: [{id, calendar_id, serie, titulo, inicio, fin, meet, escribe}]}` |
| `GET /equipo/<email>/eventos/<event_id>?calendar_id` | – | `{estado: confirmed\|tentative\|cancelled\|borrado, inicio, fin}` |
| `POST /equipo/<email>/eventos/<event_id>/vincular` | `{calendar_id, invitado: {email}}` | `{meet}` |

- **Conectar Google sin sesión:** la URL es `/google/conectar/<firma>` (itsdangerous, no JWT: `load_user_from_request` toma cualquier JWT con `id` como sesión). Vence a los 15 minutos y sirve una vez: si la cuenta ya tiene un token guardado después de emitida la firma, se rechaza. El callback guarda el token para la cuenta de la firma y vuelve a `ACADEMY_URL` (env, por defecto `https://academy.thelearnation.com`) + `volver?google=ok|cancelado|error`.
- **Cuenta compartida y calendario propio:** el equipo puede conectar todos la misma cuenta de Google (team@, la que graba los Meet) y cada uno elige o crea **su** calendario dentro de ella: ahí se crean sus sesiones (`google_calendar_id`) y es el que se revisa para lo ocupado (`calendarios_conflicto`, más los que sume). Sin calendario elegido la cuenta no está `lista`, para que nadie agende en el principal compartido. La elección se guarda en `sched_perfiles.datos.academia` (`calendario_elegido`, `cuenta`, `invitar_personal`); si al listar la cuenta conectada ya no es la misma, se descarta y hay que elegir de nuevo.
- **Invitar al calendario personal (opcional):** con `invitar_personal`, cada evento también invita al email de la cuenta (el de la Academia), salvo que sea la misma cuenta conectada.
- **WhatsApp sin sesión:** la prueba devuelve un comprobante firmado con el número (15 min); confirmar lo exige. Cambiar el número en el alta vuelve a pedir la confirmación.
- **`/horarios`:** exige Google conectado y WhatsApp confirmado (409 `no_lista`). El horario usa 0 = domingo y acepta cualquier minuto. `ocupado` es lo que la persona tiene en la Academia (clases, días bloqueados, otras reservas) y se suma a su freebusy de Google (caché de 120 s; `fresco: true` lo lee en el momento).
- **`/reservas`:** no revisa disponibilidad (la Academia la confirmó antes con `fresco`, o es una fecha acordada por fuera). El evento dura `duracion` (el margen no va al evento). El WhatsApp usa la plantilla del aviso de agenda con `grupo = Academia` y la hora en la zona de quien da la sesión; si falla, solo queda en el log. Google falla: 502 `google`.
- **Mover y cancelar** van al calendario donde se creó (`calendar_id`) y Google avisa al alumno.
- **El closer de cada alumno (`POST /closers`, `{alumnos: [{email, work_client_id}]}`, hasta 1000):** el de su venta más reciente con vendedor (`FinancialSale.email_vendedor`, resuelto por email o alias como en Seguimientos); el cliente se busca por `work_client_id` y si no por email. Devuelve `{closers: [{email, work_client_id, cliente_id, closer: {email, nombre, activo, rol} | null}]}`. La Academia lo usa para sincronizar el closer de cada alumno (quién da sus Momentum).
- **Momentum con el closer (modo ventas, `ventas: true`; en el estado, `?ventas=1`):** la cuenta es la de un closer (rol `closer`) y se usa su configuración de ventas **sin tocarla**: su horario de ventas (su persona de Team; el horario que manda la Academia no aplica), su calendario de ventas y su freebusy. Está `lista` con Google conectado y horario de ventas; el WhatsApp es el de sus avisos de ventas. `/reservas` crea una **`Appointment` con origen `Momentum`** para el cliente del alumno (por email; se crea si no está), sin `create_appointment` (no es un lead nuevo: no toca su pipeline ni el espejo de `FinancialAgenda`), con `agenda_payload.academia` (`reserva_id`, `sesion_id`, `sesion`, `tipo`, `alumno_id`) y devuelve también `appointment_id`; mismo horario ocupado en NeurOPS: 409 `ocupado`. El evento lo organiza team@ en su calendario «Momentum · closers» e invita al alumno y al closer (ADR-W127; sin team@ conectado, va al calendario de ventas del closer) y la respuesta trae ese `calendar_id`. Mover y cancelar en modo ventas mueven la llamada o la dejan `Cancelada`, con la cuenta de team@. El closer la ve en el mazo y la reporta en la ficha; el resultado vuelve a la Academia (`integracion_learnation_api.md` §8). Es por pedido y no por cuenta: un closer que además da sesiones comunes (rol fulfillment) las sigue dando como fulfillment.
- **Su Google Calendar en la Agenda de la Academia:** `GET /equipo/<email>/eventos` devuelve los eventos de sus calendarios de conflicto en el rango (pide el calendario elegido, 409 `no_lista`; Google falla: 502), para que esa misma persona los vea en su Agenda: los recurrentes, cada uno por separado (`serie` = el que se repite); sin cancelados, «Disponible» ni rechazados; título salvo privados o confidenciales; `escribe` si el calendario deja editar. `POST …/eventos/<event_id>/vincular` convierte uno en una sesión: invita al alumno (si no estaba) y le agrega Meet si no tenía, sin tocar horario ni título y sin WhatsApp. Desde ahí la reserva de la Academia guarda ese `event_id`/`calendar_id`, y mover y cancelar van por `/reservas` como cualquier otra. `GET …/eventos/<event_id>` dice cómo sigue (movido o `borrado`) para que la Academia acompañe lo que se cambió directo en Google.
- **Reuniones de equipo** (las declara un admin en la Academia: reuniones de equipo y 1:1 diarias): **un solo evento de Google que se repite**, en el calendario elegido de quien organiza (`email`), con Meet, invitando a cada email de `invitados` (el de la cuenta de cada participante). `fecha` (YYYY-MM-DD, la primera) y `hora` (HH:MM) son locales en `tz`, y el evento se crea con esa zona para que Google lo repita bien con los cambios de horario. `dias`: 0 = domingo; arma `RRULE:FREQ=WEEKLY;BYDAY=…`. `saltear`: fechas sin reunión (`EXDATE`). `hasta`: último día (`UNTIL`, el fin de ese día en UTC): así se termina una serie sin borrar lo que ya pasó. Solo pide el calendario elegido (no el WhatsApp: no se avisa por WhatsApp). `PATCH` reescribe la serie entera (conserva el Meet) y `DELETE` la borra; en los dos Google avisa a los invitados. `POST /reuniones/notas` prende las notas de Gemini, la transcripción y la grabación automáticas en ese Meet (`meet_config.activar_artefactos`). Solo el dueño del Meet puede: si quien organiza está conectado con team@, se usa la autorización de team@ (ADR-W131); si no, su propio Google con `meetings.space.settings`, que se pide al conectar el calendario. El calendario renueva su token sin ese permiso, así que una conexión anterior sigue andando y solo esta llamada responde 409 `permiso` hasta que se reconecte.

## API de disponibilidad desde Leadership: `/api/external/leadership`

Token `LEADERSHIP_INBOUND_API_TOKEN` (Bearer). ADR-W133.

- `PUT /disponibilidad`: la foto de una persona. `{email, nombre, tz, definida, version, horario {0..6 (0 = domingo): [[HH:MM, HH:MM]]}, bloqueos [{id, inicio, fin, motivo}], ocupado_rituales [{habit_id, inicio, fin}], rituales [{habit_id, titulo, tz, hora, duracion, cadencia: semana|mes, dias [0 = domingo], dia_mes, desde}], desde, hasta}` (instantes en ms UTC) → `{ok, guardada, cambio}`. Email que no es de Work: `guardada: false, motivo: no_existe` (200).
- `GET /eventos?email&desde&hasta` (ms, hasta 15 días): los eventos de su Google para el Calendar de Leadership, sin los que puso Leadership → `{eventos: [{id, serie, titulo, inicio, fin, meet}], estado: ok|no_existe|sin_calendario|sin_google}`. Con `calendarios=id1,id2` (hasta 20) van los de esos calendarios, cada evento con `calendario`, `calendario_nombre`, `color` y `libre` (también van los marcados «Disponible»); no pide el calendario elegido salvo con la cuenta compartida.
- `PATCH /eventos/<event_id>` `{email, calendario, inicio, fin}` (ms): mueve o estira un evento desde el Calendar de Leadership; solo en un calendario que puede elegir ver y donde escribe (403 `solo_lectura` / `no_es_tuyo`; Google falla: 502). Google avisa a los invitados; en uno que se repite cambia solo esa vez. Los eventos con `calendarios` traen `escribe`.
- `GET /calendarios?email`: los calendarios de su Google que puede elegir para ver en Leadership → `{calendarios: [{id, nombre, color, principal, por_defecto}], cuenta, estado}` (`por_defecto`: los que ve mientras no elige). Con su propia cuenta, todos; con la compartida (team@), solo los que eligió como suyos.
- `GET /reuniones`: las series vigentes del calendario «🎥 Team Meetings» (`TEAM_MEETINGS_CALENDAR_ID`) → `{series: [{id, recurrente, titulo, descripcion, tz, dias [0 = domingo], hora, duracion, invitados, meet, proxima}], calendario}` (días, hora y duración salen de las fechas de los próximos 21 días). ADR-W134.
- `PATCH /reuniones/<id>`: `{hora, duracion, dias, tz}` reescribe la serie y avisa a los invitados.
- `POST /reuniones/asegurar-notas` `{dry?}`: cada serie vigente con un Meet de team@ y notas, transcripción y grabación automáticas → `{hechas, ya, errores}`; 409 `{falta}` si team@ no está conectada o no puede editar el calendario.
- `POST /reuniones/mudar` `{dry?}`: pasa las series vigentes del calendario viejo al «🎥 Team Meetings» de team@ (lo crea y lo comparte la primera vez) → `{calendario, creado, compartido_con, series, errores}`.

## API de notas de Meet para la Academia: `/api/external/academy/notas`

Las notas que Gemini deja en el Drive conectado (`app/services/notas_meet/`, ADR-W102), consultadas desde la Academia (código en `app/api/external/notas_meet.py`). Work las baja cada 15 minutos a `meeting_notes` desde **todas las cuentas conectadas** (santiago@, team@, mario@…; ADR-W104). Conectar una cuenta nueva la suma; conectar una que ya estaba la reemplaza. Si la misma reunión está en dos Drives, queda una sola nota.

**Auth:** `Authorization: Bearer ACADEMY_INBOUND_API_TOKEN` (el mismo de `/agenda`).

| Método y ruta | Cuerpo / query | Respuesta |
| :--- | :--- | :--- |
| `GET /notas/estado` | – | `{conectada, notas, vinculadas, cuentas: [{email, conectada, vencida, conectada_en, ultima_lectura, ultimo_error, notas}]}` |
| `POST /notas/conectar` | `{volver}` (ruta de la Academia) | `{url}` |
| `POST /notas/sincronizar` | – | 202 `{en_curso}` (409 `no_conectada`) |
| `GET /notas` | `event_id`, `email`, `q`, `tipo`, `categoria`, `serie`, `cuenta`, `desde`, `hasta`, `limite` (≤100, 50), `offset` | `{total, notas: [nota]}` |
| `GET /notas/<id>` | – | nota + `content` |
| `PATCH /notas/<id>` | `{categoria}` (null: vuelve a la automática) | nota |
| `GET /notas/series` | – | `{series: [{serie, notas, ultima, categorias: {cat: n}, regla}], categorias: {clave: nombre}}` |
| `PUT /notas/series` | `{serie, categoria}` (null: vuelve a la automática) | `{ok, cambiadas}` |

- **Nota:** `{id, title, kind, series, category, category_manual, account_email, meeting_at (ISO UTC), guests: [emails], recording_url, doc_url, summary, calendar_event_id, appointment_id, person_uuid}`. `guests` son los invitados de afuera: sin los emails de usuarios de Work ni los de `@thelearnation.com` / `@neurocogniciones.com`. `kind` es lo que va antes de «:» en el título del evento. `content` es la nota entera en markdown, sin el pie de Google.
- **Categorías:** `sales` (venta), `student` (sesión con estudiante), `team` (reunión del equipo), `interview` (entrevista), `other`. Work las pone solo (`app/services/notas_meet/categorias.py`). `series` es la reunión recurrente («Educational Team», «Scale Session»): elegir la categoría de una serie (`PUT /notas/series`) vale para todas sus notas y las que vengan; `PATCH /notas/<id>` cambia una sola y le gana a la de su serie. Lo mismo se hace desde Work en Operaciones › Integraciones. Sesiones con estudiantes: `GET /notas?categoria=student`; reuniones del equipo: `categoria=team`.
- **Cruzar con una sesión:** `GET /notas?event_id=<event_id>`, con el que devolvió `POST /agenda/reservas` o `/agenda/reuniones` (en una serie, el de cada ocurrencia lleva `_<fecha>` al final). Por alumno: `email`. `desde`/`hasta` aceptan `YYYY-MM-DD` (incluye el día entero) o ISO con hora.
- **Conectar:** la URL es `/google/notas/conectar/<firma>`, vence a las 24 h y sirve una vez. Pide `drive.readonly` (con `drive.meet.readonly` Google lista las notas de Gemini pero no deja exportarlas). Vuelve a `ACADEMY_URL` + `volver?notas=ok|cancelado|error`. Después de conectar, la primera lectura baja todo en segundo plano.

## API de avisos a Discord para la Academia: `/api/external/academy/discord/aviso`

`POST`, mismo token que la agenda. La Academia manda los datos del aviso y Work lo publica con su tarjeta (ADR-W121). Responde 202 (la imagen se arma en segundo plano), 400 si falta `canal`, `titulo` o `nombre`, y 503 si el canal no está configurado.

```json
{"canal": "onboarding", "emoji": "🚀", "titulo": "Onboarding Session", "nombre": "Ana Pérez", "telefono": "+52…",
 "evento": "Onboarding Session", "estado": "Asistió", "tono": "verde",
 "chips": [{"icono": "cal", "texto": "Hasta el 05/01/2027"}],
 "cajas": [{"titulo": "La dio", "valor": "Dari", "color": "azul", "icono": "personas"}],
 "tiles": [{"icono": "nota", "titulo": "Síntesis", "sub": "…"}],
 "pie": "Academia · Onboarding", "menciones": ["123…"], "texto_extra": "> la síntesis entera"}
```

- `canal`: `onboarding` (#onboardings de fulfillment) o `reportes`.
- `tono`: verde, azul, amarillo, rojo o gris. `color` de una caja: azul, verde, rojo o rosa.
- Íconos: check, x, meta, billetera, pin, maletin, personas, cal, reloj, bandeja, antes, dinero, nota, flecha.
- En el texto del mensaje va solo emoji, título, nombre y teléfono (y las menciones, más `texto_extra` debajo).
