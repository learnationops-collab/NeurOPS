# App Review de Meta: Human Agent para el Inbox

Para qué: que Work pueda contestarle al lead hasta 7 días después de su último mensaje (hoy, 24 h). Cuando Meta lo apruebe se pone `IG_HUMAN_AGENT=1` en Railway y listo (ADR-W281).

App: **Learnation Inbox-IG** (IG app id `1792503462024517`), portfolio verificado «Mario Bühler Aprendizaje Negocio». Tiempo de respuesta: unos 20 días; si rechazan, 7 días de espera para volver a mandar.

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
- [ ] **URL de vuelta cargada en Meta:** app «Learnation Inbox-IG» › Instagram › Configuración de la API con login con Instagram › Login empresarial › URI de redireccionamiento OAuth válidos: `https://work.thelearnation.com/api/inbox-publico/instagram/vuelta`. Después, tocar «Conectar Instagram» una vez con la cuenta de la empresa.
- [ ] **Usuario de prueba para el revisor**: un usuario de Work con rol setter y solo el Inbox, con su contraseña en las notas para el revisor.
- [ ] **Human Agent prendido solo para el revisor (ADR-W296):** su id (y el de quien graba) en `IG_HUMAN_AGENT_USUARIOS` de producción, separados por coma. Sin esto el revisor ve «Copiar y abrir Instagram» pasadas las 24 h y no ve la función.
- [ ] **Conversación de prueba**: una cuenta de Instagram nuestra (no un lead) que le escriba a la cuenta y después **no escriba más por al menos 24 h**, para mostrar la respuesta fuera de las 24 h.
- [ ] Para la grabación: en producción, con un usuario de `IG_HUMAN_AGENT_USUARIOS` (el servidor de prueba no recibe los mensajes de Instagram, así que ahí no se puede mostrar el ida y vuelta). Con acceso estándar, Meta deja usar los permisos con cuentas que tienen rol en la app (admin o tester), así que la cuenta de prueba tiene que tener rol. No está confirmado que la etiqueta Human Agent también ande así antes de la aprobación: si Meta la rechaza en la prueba, se graba igual el intento y se muestra en el subtítulo cómo se usaría.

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

**Video 2 · Human Agent**
1. Abrir la conversación de prueba con el último mensaje del usuario de hace más de 24 h (se ve la fecha).
2. Subtítulo: «The 24-hour window is closed. A human team member answers as a human agent (up to 7 days).»
3. La persona escribe a mano y manda. Mostrar en el teléfono que llegó.
4. Subtítulo: «Automated flows never send after 24 hours. After 7 days the inbox blocks sending.» Mostrar una conversación de más de 7 días con el envío bloqueado.

Lo que más rechaza Meta en Human Agent: videos donde parece que manda un bot. Que se vea a una persona tipeando.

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
