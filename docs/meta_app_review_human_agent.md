# App Review de Meta: Human Agent para el Inbox

Para qué: que Work pueda contestarle al lead hasta 7 días después de su último mensaje (hoy, 24 h). Cuando Meta lo apruebe se pone `IG_HUMAN_AGENT=1` en Railway y listo (ADR-W281).

App: **Learnation Inbox-IG** (IG app id `1792503462024517`), portfolio verificado «Mario Bühler Aprendizaje Negocio». Tiempo de respuesta: unos 20 días; si rechazan, 7 días de espera para volver a mandar.

## Dónde quedamos (30/11/2026)

- Listo: URL de vuelta, Instagram conectado con @mario.buhler, usuario `meta_reviewer` (id 1146) e `IG_HUMAN_AGENT_USUARIOS=1146,1080` en producción.
- Video 1 (manage_messages): se puede grabar ya. El DM de prueba, desde una cuenta que no sea santicorof.
- Video 2 (Human Agent): entre el **1/12 11:30 y el 7/12 11:25** (Argentina), con la conversación de santicorof. **santicorof no escribe hasta grabarlo**: si escribe, la ventana se reinicia.
- Después: mandar los tres en la misma solicitud. Pedir Human Agent pasa la app a proveedor de tecnología (aviso del panel, no se vuelve atrás); decidido intentarlo el 30/11.
- Seguimiento en Leadership: proyecto «Permiso Human Agent de Meta» (200).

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

**instagram_business_manage_messages**

> Learnation is an education company. Our own sales team (setters) answers the Instagram DMs that people send to our business account, using our internal inbox (Learnation Work). The app receives incoming messages through the webhook, shows each conversation to the team member assigned to it, and sends the replies that the team member writes. Automated flows (the reply to a keyword and short reminders) only send inside the 24-hour window. The app is used only with our own Instagram accounts; we do not offer it to other businesses.

**Human Agent**

> Our setters hold real one-to-one conversations with prospective students: they answer questions about our programs and help them book a call. Many leads reply after a day or two, so a human team member needs to answer after the 24-hour window. The HUMAN_AGENT tag is only sent when a person on our team types and sends the message from the inbox, and only between 24 hours and 7 days after the user's last message. Automated messages never use the tag: our bot stops at 24 hours, and after 7 days the inbox blocks sending.

## Guion del video (uno por permiso o función; 1 a 2 min cada uno)

Grabar con la pantalla en inglés si se puede; si no, poner subtítulos en inglés en cada paso. Sin cortes en el medio.

**Video 1 · manage_messages**
1. Entrar a Work con el usuario de prueba.
2. Mostrar el botón «Conectar Instagram», completar el login y volver a Work conectado.
3. Desde la cuenta de prueba, mandar un DM a la cuenta de la empresa. Mostrar que aparece en el Inbox.
4. Contestarlo desde Work y mostrar en el teléfono que llegó.

Notas para el revisor: entrar a Work con `meta_reviewer`, mandar un DM a @mario.buhler desde cualquier cuenta y ver que aparece en el Inbox; contestarlo desde ahí.

**Video 2 · Human Agent** (antes de la aprobación el envío pasadas las 24 h no sale: se muestra el intento)
1. Entrar con un usuario de `IG_HUMAN_AGENT_USUARIOS`, con su nombre a la vista.
2. Abrir la conversación de prueba: que se lean las fechas y que el último mensaje del usuario tiene más de 24 h. Si se ve el bot al principio, subtítulo: «The bot only answered the keyword; a human agent takes over.»
3. La persona escribe a mano y toca «Mandar». Instagram lo rechaza y Work muestra el error.
4. Subtítulo: «Without the Human Agent feature, Meta blocks this reply after 24 hours. With it, this team member could answer up to 7 days after the user's last message. Only replies typed by a person use the HUMAN_AGENT tag.»
5. Mostrar un seguimiento programado que quedó como «Toca seguimiento»: subtítulo «Scheduled follow-ups never send by themselves after 24 hours: a person has to send them.»
6. Mostrar una conversación de más de 7 días con el envío bloqueado: «After 7 days the inbox blocks sending.»

Lo que más rechaza Meta en Human Agent (investigado el 30/11): que no se vea a una persona escribiendo; fechas que no se leen; texto y video que no coinciden (nada de flujos, palabras clave ni broadcasts en este video); reusar el video de otro permiso; palabras como «automate», «monitor» o «enrich» en la descripción. Se piden los tres (basic, manage_messages y Human Agent) en la misma solicitud, cada uno con su video.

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
