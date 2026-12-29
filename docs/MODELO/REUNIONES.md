# Reuniones con Learnito

> Learnito lee cada reunión del equipo (las notas de Gemini en Drive) y cada Loom que alguien pega en el chat, saca las tareas, preguntas y avisos, crea las tareas en Leadership y, si es grupal, le manda a cada uno, en privado, una tarjeta con lo suyo en el canal **Reuniones** del chat. Lo de los demás lo ven solo quienes coordinan (Mario, Santi y Marlon). La herramienta **Reuniones** de Work sirve para auditar lo que salió de cada una.
> *Estado:* desde el 11/12/2026 (ADR-W518; Academia ADR-366; Leadership ADR-053). Canal Reuniones: ADR-W531 (Academia ADR-377). Mockup: `docs/mockups/analisis-reuniones/` (herramienta y chat) y `card.html` (tarjeta).

## 1. Piezas

| Pieza | Archivo |
|---|---|
| Lo que salió de cada reunión: `analysis` (JSON) y `analyzed_at` en `meeting_notes`, sin tabla nueva | `app/models/meeting_note.py`, migración `b5d1e7a3c9f2` |
| Un Loom es una fila de `meeting_notes` con `drive_file_id = 'loom:<id>'`, `category = 'loom'`. `MeetingNote.de_drive()` lo deja afuera de todo lo de Drive (reclasificar, series, sin agenda, API de notas para la Academia) | `meeting_note.py` (`loom_id`, `doc_url`, `de_drive`) |
| Config (Integration `reuniones_learnito`): desde cuándo se lee (`desde`, se fija la primera vuelta: las notas viejas nunca se leen) y los canales (`CANAL_REUNIONES`) | `app/services/reuniones_learnito/config.py` |
| La lectura con IA (Sonnet, salida forzada `lo_que_salio`) | `reuniones_learnito/lectura.py` |
| Orquestación: qué notas, normalizar, cerrar lo resuelto, crear tareas, avisar | `reuniones_learnito/procesar.py` |
| Leadership rápido con un pase por persona: `crear`, `seguimiento`, `completar`, `inbox/{id}/aceptar`, `inbox/{id}/descartar` | `reuniones_learnito/leadership.py` |
| El equipo (de las opciones de Leadership + `REUNIONES_LEARNITO_EMAILS`), quiénes estuvieron (invitados de la nota) | `reuniones_learnito/equipo.py` |
| Quién ve qué: lo suyo cada uno, todo quien coordina y estuvo (`SUPERVISORES`, `para`) | `reuniones_learnito/visibilidad.py` |
| La tarjeta del chat, armada para quien la mira | `reuniones_learnito/tarjeta.py` |
| Acciones (hecha, aceptar, no es mía, responder, a la próxima, propuestas) | `reuniones_learnito/acciones.py` |
| Loom: id, oEmbed (solo públicos), transcripción por GraphQL | `reuniones_learnito/loom.py` |
| Recordatorios diarios (12:00 UTC) | `reuniones_learnito/recordatorios.py`, `reminder_scheduler.py` (`recordatorios_reuniones`) |
| Publicar en el chat (Academia `POST /api/v1/chat/aviso`) | `reuniones_learnito/chat.py` |
| API de Work (sesión): lista, detalle, acción, reintentar | `app/api/reuniones_learnito.py` (`/api/reuniones-learnito…`) |
| API para la Academia (`ACADEMY_INBOUND_API_TOKEN`) | `app/api/external/reuniones_chat.py` |
| La herramienta | `frontend/src/ventanas/herramientas/reuniones/` (key `reuniones`); `/?reuniones=<id>` la abre en esa reunión (`useAbrirDesdeLink`) |

## 2. Cuándo lee

1. **Meet:** después de cada sincronización de notas (`_notas_meet` → `procesar.vuelta()`), hasta 3 por vuelta: categoría `team`, sin `analyzed_at`, `meeting_at ≥ desde` y el doc quieto hace 30 minutos (Gemini lo sigue escribiendo un rato). La misma vuelta reintenta mandar al chat las tarjetas del último día que no llegaron.
2. **Loom:** la Academia detecta un link de Loom en un mensaje del equipo (`Chat\LoomLinks`) y llama `POST /api/external/academy/chat/loom` (responde 202 y sigue en un hilo). Si ya se leyó, vuelve a mandar su tarjeta; si es privado o no tiene transcripción, Learnito lo dice en texto y no hace nada más.
3. **Error:** si la IA o Leadership fallan queda `estado: 'error'` con el motivo; un admin lo reintenta desde la herramienta.

## 3. Qué guarda (`analysis`)

`resumen`, `decisiones` y `trabas` (con minuto), `tareas` (`k`, `titulo`, `hace`, `pide`, `fecha`, `importancia`, `cita`, `minuto`, `captura` de Leadership, `local`: `propuesta` / `descartada`), `preguntas` (`id`, `tipo`: `dueno` / `aclarar` / `colgado`, `a`, `texto`, `opciones`, `estado`: `abierta` / `respondida` / `proxima`, `respuesta`, `desde`), `avisos` (lo que se repite de reuniones anteriores), `resueltas` (preguntas de antes que esta reunión cerró), `canal`, `avisada`, `mensaje` y `ultimo` (el último seguimiento de Leadership).

## 4. Reglas

1. **Solo del equipo:** notas `team` y Looms. Con dos o más del equipo presentes es grupal (ADR-W521): tareas a Leadership y tarjeta al chat. Con uno solo (una reunión con alguien de afuera) no va al chat: sus tareas quedan como **propuestas** para revisar en la herramienta.
2. **Tareas en Leadership, no en Work:** si quien la pide es otro, va como pedido (`para`, con `listo` e `importancia`); si no, como tarea propia por definir. Cada una lleva la reunión de origen (doc, título, fecha, link) y «Se dijo en el minuto X: …».
3. **Contexto de antes:** Learnito ve lo abierto de las últimas 3 reuniones de la serie, para no repetir tareas (lo repetido va a avisos) y para cerrar preguntas que se respondieron.
4. **Preguntas:** de quién es (`dueno`, con opciones de personas), qué se quiso decir (`aclarar`) y lo que quedó colgado (`colgado`). Se responden en la tarjeta o en la herramienta; «A la próxima reunión» la deja para la siguiente.
5. **Asignada sola** (ADR-W533, antes Aceptar de ADR-W519): apenas se crea el pedido en Leadership, Learnito lo acepta a nombre de quien la hace (`procesar.asignar`): sale definido si el borrador está completo; si no, queda por definir en su Inbox, y quien lo pidió recibe el aviso. Si Leadership falla en ese paso, la tarjeta ofrece Aceptar.
6. **Se gestiona como en Leadership** (ADR-W533, ADR-W534): quien tiene la tarea, desde la tarjeta o la herramienta, la da por **Hecha** (o la **Reabre**, si es tarea), cambia **para cuándo** (o la deja sin fecha), la **Delega** a otro de la reunión (`tarjeta.delegables`: presentes y quienes tienen tareas) o la **Elimina**, esté como esté. Cada acción refresca antes el estado de Leadership y actúa sobre lo que la tarea es ahí (`acciones._elemento`): la captura del Inbox (`PATCH inbox`, descartar; delegar descarta la suya y crea el pedido para el otro, asignado solo) o la tarea o el project ya definidos (`PATCH task|project` con `fecha` o `para`, `POST …/eliminar` de Leadership ADR-056, `task/{id}/reabrir`). Eliminada queda `local: eliminada` y deja de verse. **En espera** (ADR-W582): sale de «Me piden» sin darse por hecha (algo que depende de otro); **Retomar** la devuelve. La tarea o el project ya definidos quedan en espera también en Leadership (`PATCH task|project` con `espera`, Leadership ADR-057); una captura sin definir no tiene ese estado allá y se marca solo acá (`espera` en la tarea). «No es mía» queda solo en la API. La tarjeta muestra solo lo tuyo; «Lo de los demás» le aparece solo a quien coordina (regla 12).
7. **Recordatorios:** una vez por día, a cada persona un mensaje privado con lo suyo, como respuesta a su tarjeta: tareas vencidas (una vez por fecha), preguntas abiertas a los 3 días; a los 7 pasan solas a «a la próxima».
8. **Canal** (ADR-W531): toda reunión de Meet va al canal **Reuniones**, una tarjeta por persona con `audiencia` = esa persona (ADR-W695): a los presentes y a quien se llevó algo sin haber estado. Los ids quedan en `aviso.mensajes` ({correo: id}; 0 = no tiene cuenta en el chat); las de antes tienen solo `aviso.mensaje`, una para todos. El Loom se responde en el canal donde se pegó y lo ve todo ese canal. Antes cada serie elegía su canal (Reuniones › Canales); eso se quitó.
9. **Identidad:** entre los tres sistemas, el correo; la Academia manda también los alias de la persona. `@thelearnation.com` y `@neurocogniciones.com` con la misma parte local son la misma persona. Un invitado que es usuario activo de Work y no está en Leadership se consulta a su nombre y Leadership le abre la cuenta (Leadership ADR-055); a los de afuera nunca.
10. **Modelo:** Sonnet 5.5 no acepta forzar la herramienta: va `tool_choice: auto` y el prompt la pide. Tope de salida 16000 (el thinking gasta del mismo). Cuesta de 0,03 a 0,09 USD por reunión.
11. **Anuncio antes de empezar** (ADR-W585): cada 5 minutos (`anuncios.vuelta`) Learnito avisa en texto «En N minutos: Título» con el Meet, en el canal del equipo de la serie, las fechas de «🎥 Team Meetings» que empiezan en los próximos 20 minutos y tienen dos o más invitados, etiquetando a los invitados. El canal sale de `anuncios.CANALES` (id de serie → slug), armado a mano: una serie que no está ahí no se anuncia. Lo anunciado queda en `anunciadas` de la integración (2 días).
12. **Quién ve qué** (ADR-W695, `visibilidad.para`): cada uno ve sus tareas, preguntas y avisos. Lo de los demás y lo que quedó sin dueño, solo quienes coordinan en las reuniones donde estuvieron (en un Loom, siempre). La pregunta por una tarea sin dueño va a quien coordina, si estuvo alguno. Quien no estuvo y se llevó algo recibe solo eso, sin resumen ni links. En la herramienta, admin y operador ven todo; quien dio una 1:1 con alguien de afuera ve también lo que no tiene dueño.

## 5. Contrato con la Academia

- `POST {academia}/api/v1/chat/aviso` con `{canal, titulo, pie: 'Learnito', menciones (≤10), learnito: {nota, origen, titulo}, responde_a, audiencia (correos, ≤40)}` → la Academia guarda un mensaje de sistema y dibuja `LearnitoCard`.
- `GET /api/external/academy/reuniones/<id>/tarjeta?email=&alias=` → `{nota, origen, titulo, fecha, duracion_min, autor, gente, delegables, links {grabacion, notas, work}, resumen, decisiones, avance, cerrada, personas: [{email, nombre, yo, tareas, preguntas, avisos}]}`. Las `acciones` de cada tarea (`hecha`, `reabrir`, `aceptar`, `fecha`, `delegar`, `eliminar`) vienen solo para quien mira.
- `GET /api/external/academy/reuniones/mias?email=&alias=` → `{tareas: [{nota, reunion, k, titulo, estado, fecha}]}`: lo abierto que hace esa persona en las reuniones de 45 días, con el último estado guardado (ADR-W538). Lo usa «Me piden» de la Academia.
- `GET /api/external/academy/reuniones/hechas?email=&alias=&dias=` → `{tareas: [{nota, reunion, k, titulo, hecha_at}]}`: lo que esa persona dio por hecho en los últimos `dias` (14 por defecto, hasta 60), más nuevo primero. La hora es `hecha_at` de la tarea, que se guarda al marcarla hecha desde la tarjeta o al verla hecha en Leadership, y se borra si se reabre (ADR-W611). Lo usa «Hice» de la Academia.
- `POST /api/external/academy/reuniones/<id>/accion` con `{email, alias, accion, tarea | pregunta, valor | texto}` (`delegar` lleva en `valor` el correo de a quién; `fecha`, `YYYY-MM-DD` o vacío) → la tarjeta nueva.
- `GET /api/external/academy/agenda/equipo/{email}/reuniones?desde&hasta` (ms, hasta 45 días) → `{reuniones: [{id, serie, titulo, inicio, fin, invitados, meet}]}`: las fechas de «🎥 Team Meetings» a las que está invitado (alias de dominio incluidos, sin cuenta en Work). La Agenda de la Academia las muestra (`agendas_v2/reuniones_fechas.py`).
- `POST /api/external/academy/chat/loom` con `{url, autor, canal, mensaje}` → 202.

## 6. Variables

`REUNIONES_LEARNITO_APAGADO` (apaga todo), `REUNIONES_LEARNITO_EMAILS` (correos que suman al equipo, opcional), `REUNIONES_SUPERVISORES` (correos de quienes coordinan, opcional; en la Academia, `LEARNITO_COORDINAN`), `WORK_PUBLIC_URL` (base del link «Ver en Reuniones», por defecto `https://work.thelearnation.com`). Usa las que ya están: `LEADERSHIP_HANDOFF_SECRET`, `ACADEMY_API_TOKEN`, `ACADEMY_INBOUND_API_TOKEN`.

## 7. Lo que falta

- Los links a una captura del Inbox abren el inicio de Leadership.
- El minuto de la grabación de Meet no salta a ese punto del video.
- `RapidoController` de Leadership quedó en más de 500 líneas.

## Quién abre la grabación y la nota (ADR-W602)

Meet deja la grabación y el Doc de Gemini solo para la cuenta dueña. Desde el 18/12/2026, al leer cada nota (`notas_meet/sincronizar.py`), `notas_meet/compartir.py` los comparte de lectura con el **equipo**: los usuarios activos de Work con email real (gmail, thelearnation, neurocogniciones; sin `meta_reviewer`), uno por uno y sin aviso por email. Una **reunión interna** (`compartir.es_interna`: del equipo, sin lead ni alumno y que no sea clase) es la excepción (ADR-W696 y ADR-W701): el Doc y la grabación van solo a los invitados y a quienes coordinan, y si el Doc no trae invitados, a quienes Learnito reconoció. Si la grabación de una interna es de otra cuenta que la que leyó la nota (graba team@, lee santiago@), se comparte y se limita con la cuenta conectada que sí puede (`compartir._abrir`, ADR-W702); en las que no son internas queda como la dejó Meet. Las **clases grupales** además dejan la grabación para cualquiera con el link: lo pide la Academia antes de publicarla (`POST /api/external/academy/notas/<id>/compartir-publico`, 409 `sin_permiso` si no se puede). Solo comparte una cuenta reconectada con el permiso `drive` (`conexion.puede_compartir`; en Integraciones, la que no puede dice «Solo lee»). Las conectadas antes siguen leyendo con `drive.readonly`: el token se renueva con los permisos que tiene, no con `SCOPES`. Un email que no se puede compartir queda en `sin_compartir` (en la config de la integración) y no se reintenta: el que no tiene cuenta de Google, o un alias de una cuenta que ya tiene el permiso con otro email (Google lo acepta y devuelve el mismo id de permiso; mario@thelearnation.com es la cuenta de mario@neurocogniciones.com). Antes del 22/12 ese alias se reintentaba en cada lectura, cada intento cambiaba la fecha del Doc y Learnito, que espera 30 minutos con el Doc quieto, no llegaba a leer las reuniones donde estaba invitado Mario.
