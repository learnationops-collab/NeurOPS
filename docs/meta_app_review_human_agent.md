# App Review de Meta: Human Agent para el Inbox

Para qué: que Work pueda contestarle al lead hasta 7 días después de su último mensaje (hoy, 24 h). Cuando Meta lo apruebe se pone `IG_HUMAN_AGENT=1` en Railway y listo (ADR-W281).

App: **Learnation Inbox-IG** (IG app id `1792503462024517`), portfolio verificado «Mario Bühler Aprendizaje Negocio». Tiempo de respuesta: 14 días la primera vez; no encontramos una espera obligatoria para volver a mandar.

**Rechazada el 28/12/2026 por el video; el caso de uso está permitido.** Los guiones y textos que valen ahora están en [meta_app_review_segunda_vuelta.md](meta_app_review_segunda_vuelta.md); lo de abajo queda como antecedente.

## Dónde quedamos (30/11/2026)

- Listo: URL de vuelta, Instagram conectado con @mario.buhler, usuario `meta_reviewer` (id 1146) e `IG_HUMAN_AGENT_USUARIOS=1146,1080` en producción.
- Un solo video con tres partes (decidido el 3/12): se graba entre el **1/12 11:30 y el 7/12 11:25** (Argentina), porque la parte 3 usa la conversación de santicorof. El DM en vivo de la parte 2, desde otra cuenta con rol en la app. **santicorof no escribe hasta grabarlo**: si escribe, la ventana se reinicia.
- Después: pedir los tres en la misma solicitud, con el mismo video en cada uno. Pedir Human Agent pasa la app a proveedor de tecnología (aviso del panel, no se vuelve atrás); decidido intentarlo el 30/11.
- Seguimiento en Leadership: proyecto «Permiso Human Agent de Meta» (200).

## Video grabado (14/12/2026)

Grabado el 14/12 con Claude in Chrome sobre el Chrome de Santi (ffmpeg de pantalla completa, editado a 1920x940, 4:41, sin audio). Archivos en `C:\tmp\video-app-review`: `learnation_app_review.mp4` y `notas_revisor.txt` (falta poner la contraseña de `meta_reviewer` donde dice `<PASSWORD>`). Partes: 1 en 0:00, 2 en 1:03, 3 en 2:31.
- **Parte 2:** el DM lo manda Santi desde el teléfono (santicorof → @mario.buhler) y se contesta desde Work como meta_reviewer.
- **Parte 3:** conversación real de Eli (caruajulcaeli, contacto 7074), que escribió el 12/12 a las 16:13 y esperaba respuesta. El envío con la etiqueta HUMAN_AGENT lo rechaza Meta («must be reviewed and approved by Facebook»): no se entregó nada.
- **Más de 7 días:** shiomaraapico (4117). **Seguimiento:** se abre el diálogo en la conversación de Eli y se cancela.
- **Enviada el 14/12/2026** (app «Learnation Inbox», id 1120885723852796): `instagram_business_basic`, `instagram_business_manage_messages`, `public_profile` y Human Agent, el mismo video en los tres que lo piden. Se sacó `instagram_manage_comments`. Tratamiento de datos: responsable Neurocogniciones LLC (EE. UU.), proveedor Railway. Se agregó la plataforma «Sitio web» (work.thelearnation.com) para poder cargar las instrucciones. La contraseña de `meta_reviewer` se cambió para la revisión y está en las instrucciones para revisores: **no cambiarla ni tocar ese usuario mientras dure la revisión** (unos 20 días).

## Qué se pide

| Permiso o función | Para qué |
|---|---|
| `instagram_business_basic` | Base de todo; ya la usamos |
| `instagram_business_manage_messages` (acceso avanzado) | Leer y contestar DMs |
| **Human Agent** (función) | Contestar entre las 24 h y los 7 días. Meta la suma sola al pedir el de mensajes |

`instagram_business_manage_comments` no hace falta ahora: no usamos comentarios y cada permiso suma un video que pueden rechazar.

## Antes de mandar (checklist)

- [x] Política de privacidad: `https://<dominio>/privacy-policy`
- [x] Instrucciones de eliminación de datos: `https://<dominio>/eliminacion-de-datos`
- [x] Términos: `https://<dominio>/terms-of-service`
- [x] Verificación del negocio (portfolio verificado)
- [x] **Botón «Conectar Instagram»** en la cabecera del Inbox (ADR-W286; lo ven admin, operador y dirección comercial).
- [x] **URL de vuelta cargada en Meta** (30/11; conectada con @mario.buhler): app «Learnation Inbox-IG» › Instagram › Configuración de la API con login con Instagram › Login empresarial › URI de redireccionamiento OAuth válidos: `https://work.thelearnation.com/api/inbox-publico/instagram/vuelta`. Después, tocar «Conectar Instagram» una vez con la cuenta de la empresa.
- [x] **Usuario de prueba para el revisor**: `meta_reviewer` (id 1146, setter), con su contraseña en las notas para el revisor. Al revisor se le dan las credenciales de Work, nunca las de Instagram.
- [x] **Human Agent prendido solo para el revisor (ADR-W296):** `1146,1080` desde el 30/11; su id (y el de quien graba) en `IG_HUMAN_AGENT_USUARIOS` de producción, separados por coma. Sin esto el revisor ve «Copiar y abrir Instagram» pasadas las 24 h y no ve la función.
- [x] **Conversación de prueba**: santicorof (contacto 12) escribió el 30/11 a las 11:26 (Argentina) y no escribe más. Se graba entre el 1/12 11:30 y el 7/12 11:25.
- [ ] Para la grabación: en producción, con un usuario de `IG_HUMAN_AGENT_USUARIOS` (el servidor de prueba no recibe los mensajes de Instagram, así que ahí no se puede mostrar el ida y vuelta). Con acceso estándar, Meta deja usar los permisos con cuentas que tienen rol en la app (admin o tester), así que la cuenta de prueba tiene que tener rol. La etiqueta Human Agent no: Meta la rechaza antes de la aprobación aunque la cuenta tenga rol (probado dos veces el 30/11). Por eso el video 2 muestra el intento bloqueado, como el guion de Chatwoot.

## Texto para pegar (en inglés)

**instagram_business_basic** (cuadro de descripción; reemplazar `<PASSWORD>`)

> instagram_business_basic is requested as a dependency of instagram_business_manage_messages. Learnation is an education company; our sales team answers the Instagram DMs sent to our own business account from our internal inbox, Learnation Work. We use Instagram Login to connect the professional account and read its basic profile (username, name and profile picture), so the team knows which account the conversations belong to.
>
> How to test: 1. Go to https://work.thelearnation.com and log in with user `meta_reviewer` and password `<PASSWORD>` (credentials for our app, not for Instagram). 2. Open "Inbox" in the left menu. 3. Click "Conectar Instagram" (Connect Instagram) at the top of the inbox and log in with your own Instagram professional account. 4. You are taken back to the inbox; the connected account's profile picture, username and name are shown at the top of the inbox.

**instagram_business_manage_messages**

> Learnation is an education company. Our own sales team (setters) answers the Instagram DMs that people send to our business account, using our internal inbox (Learnation Work). The app receives incoming messages through the webhook, shows each conversation to the team member assigned to it, and sends the replies that the team member writes. Automated flows (the reply to a keyword and short reminders) only send inside the 24-hour window. The app is used only with our own Instagram accounts; we do not offer it to other businesses.

**Human Agent**

> Our setters hold real one-to-one conversations with prospective students who write to our Instagram account: they answer questions about our programs (exams, schedules, requirements) and help them book a call with an advisor. Some questions cannot be resolved within 24 hours: the lead writes outside our team's working hours or on a weekend, or the answer needs an advisor or the academic team. In those cases the setter assigned to the conversation answers manually from our inbox when they have the answer, within 7 days of the user's last message. The HUMAN_AGENT tag is only sent when a person on our team types and sends the message from the inbox. It is never used for promotions, discounts or automated messages: our bot stops at 24 hours, scheduled messages cannot be sent after 24 hours, and after 7 days the inbox blocks sending.

## Guion: un solo video para los tres (decidido el 3/12)

Meta pide un video en cada permiso o función, pero se puede subir el mismo archivo en los tres si cada parte se distingue. Lo que rechaza es un video que no deja ver la función pedida, o reusar el de otra solicitud. Por eso el video va en tres partes, cada una con un cartel de título, y en las notas de cada permiso se indica en qué minuto empieza su parte. Dura de 3 a 4 min, sin cortes dentro de cada parte, con subtítulos en inglés.

Requisitos de Meta para la grabación (guía de App Review, leída el 4/12):
- **Sin audio:** los revisores no lo escuchan. Todo va en subtítulos o anotaciones en inglés sobre la pantalla. Work está en español: cada botón que se toca lleva su traducción («Conectar Instagram» = Connect Instagram, «Mandar» = Send).
- **El inicio de sesión completo:** se arranca con Work con la sesión cerrada y se ve el login con `meta_reviewer`.
- **La concesión del permiso completa:** la pantalla de Instagram donde se aceptan los permisos, sin cortar.
- **El uso de los datos de cada permiso:** el perfil conectado (parte 1), el DM que llega y la respuesta (parte 2), la respuesta pasadas las 24 h (parte 3).
- **Imagen:** 1080p o más, con el ancho de pantalla en 1440 o menos, el cursor agrandado y usando el mouse. Se graba solo la ventana del navegador. Donde algo se vea chico, acercar la imagen al editar.

Se necesitan dos cuentas de Instagram: una con rol en la app (admin o tester), que no sea santicorof, para el DM en vivo, y santicorof para la parte de las 24 h (no escribe hasta grabar).

**Parte 1 · `instagram_business_basic` (cartel «1. Connect Instagram»)**
1. Arrancar con la sesión de Work cerrada y entrar con `meta_reviewer` (se ve el login entero), con el nombre a la vista.
2. Tocar «Conectar Instagram» en la cabecera del Inbox, completar el login con la cuenta con rol en la app y volver a Work: el botón muestra la foto, el @usuario y el nombre de la cuenta conectada (pasar el mouse muestra el tipo de cuenta). Con `meta_reviewer` queda como cuenta de prueba y no cambia la cuenta del Inbox (ADR-W362).

**Parte 2 · `instagram_business_manage_messages` (cartel «2. Receive and reply to messages»)**
3. En el teléfono, desde la cuenta con rol, mandar un DM a @mario.buhler.
4. En Work, mostrar que llega al Inbox.
5. Contestarlo a mano desde Work y mostrar en el teléfono que llegó.

**Parte 3 · Human Agent (cartel «3. Human agent reply after 24 hours»)**
6. Seguir con las escenas 1 a 6 del guion de Human Agent de abajo (teléfono de santicorof, traspaso a una persona, por qué pasaron las 24 h, respuesta a mano rechazada, seguimiento programado y conversación de más de 7 días).

Notas para el revisor (en cada permiso, con su minuto): «The same screencast covers the three items: 1. Connect Instagram (0:00), 2. Receive and reply to messages (m:ss), 3. Human agent reply after 24 hours (m:ss). Log in to Work with `meta_reviewer`, send a DM to @mario.buhler from any account and reply to it from the Inbox.»

**Guion de Human Agent (parte 3)** (antes de la aprobación el envío pasadas las 24 h no sale: se muestra el intento, como el guion de Chatwoot). Revisado el 3/12 con lo que mandan otros: el revisor busca tres cosas, que haya una persona en el circuito, que el video coincida con el texto y que se entienda por qué hacen falta los 7 días. Con subtítulos en inglés en cada escena.
1. **El lado del lead (teléfono):** la conversación de santicorof en Instagram con la fecha del 30/11 a la vista: escribió la palabra clave, el bot contestó y después hizo una pregunta («Usmle»). Subtítulo: «A prospective student asked about USMLE preparation. The bot only answers the keyword; questions go to a person.»
2. **El traspaso a una persona:** en Work, el usuario logueado con su nombre a la vista; la conversación en el Inbox asignada a un setter, con el bot pausado. Subtítulo: «The conversation is assigned to a human setter in our inbox.»
3. **Por qué pasaron las 24 h:** que se lea la hora del último mensaje del lead y el aviso de la ventana. Subtítulo: «The answer needed our academic team, so it took more than 24 hours. The user's last message was 3 days ago.»
4. **La persona escribe a mano** una respuesta a la pregunta, sin precio, oferta ni link de pago (p. ej. «Hola! Sí, el programa prepara el Step 1 y el Step 2 CK. Te cuento cómo es en una llamada corta si querés»). Toca «Mandar»: Meta lo rechaza y Work muestra el error. Subtítulo: «Without the Human Agent feature, Meta blocks this reply. With it, this setter could answer up to 7 days after the user's last message. Only messages typed and sent by a person use the HUMAN_AGENT tag.»
5. Mostrar un seguimiento programado que quedó como «Toca seguimiento»: «Scheduled messages never send by themselves after 24 hours: a person has to send them.»
6. Mostrar una conversación de más de 7 días con el envío bloqueado: «After 7 days the inbox blocks sending.»

Lo que más rechaza Meta en Human Agent (investigado el 30/11): que no se vea a una persona escribiendo; fechas que no se leen; texto y video que no coinciden (nada de flujos, palabras clave ni broadcasts en este video); reusar el video de otra solicitud; palabras como «automate», «monitor» o «enrich» en la descripción. Se piden los tres (basic, manage_messages y Human Agent) en la misma solicitud, con el mismo video en los tres, partido como dice el guion.

## Riesgos (investigado el 27/11/2026)

1. ~~**El token de Instagram vence a los 60 días y Work no lo renueva.**~~ Resuelto (ADR-W286): el reloj del motor lo renueva cada 7 días. `IG_ACCESS_TOKEN` está cargado a mano y no hay código que llame a `refresh_access_token`. Si se cargó a mediados de octubre, vence a mediados de diciembre: se corta todo el Inbox, el motor y los flujos, no solo Human Agent. Se renueva si tiene más de 24 h y no venció.
2. **Usar la etiqueta para vender.** Las reglas de las etiquetas prohíben contenido promocional (ofertas, descuentos, cupones). Un seguimiento de conversación («¿pudiste ver el link?») entra; un mensaje con oferta o descuento pasadas las 24 h, no. Si Meta lo detecta, puede limitar lo que manda la cuenta.
3. **Que parezca automatizado.** Un mensaje que sale solo nunca lleva la etiqueta: un seguimiento programado sale solo dentro de las 24 h; después avisa y lo manda la persona con un clic (ADR-W282, ADR-W283) y las cadencias del motor no la usan.
4. **Durante la revisión:** que no se rompa el usuario del revisor ni cambie la pantalla del Inbox mientras Meta mira (es motivo de rechazo). Si se hacen cambios grandes, que no toquen la caja de escribir.
5. **Lo que se rechaza seguido:** el video no muestra el ida y vuelta completo, la descripción es vaga, o no queda claro que es atención uno a uno y no envío masivo.

## Después de la aprobación

1. `IG_HUMAN_AGENT=1` en Railway (producción) y borrar `IG_HUMAN_AGENT_USUARIOS`.
2. Probar un mensaje a una conversación de entre 24 h y 7 días.
3. Avisarles a Paula y Elías que vuelven los 7 días.
