# App Review de Meta: segunda vuelta (tres videos)

Qué pasó: Meta respondió el 28/12/2026 a la solicitud del 14/12. El caso de uso está permitido; rechazó `instagram_business_basic`, `instagram_business_manage_messages` y Human Agent porque el video no mostraba la experiencia completa. Antecedentes en [meta_app_review_human_agent.md](meta_app_review_human_agent.md).

| Lo que pidió Meta | Dónde se resuelve |
|---|---|
| Login de Meta completo, desde la sesión cerrada | Los tres videos |
| Cuenta elegida a la vista | Los tres videos |
| Envío en vivo desde la app y el mismo mensaje en Instagram | Videos 2 y 3 |
| Interfaz en inglés, con subtítulos | Los tres videos |
| Plantillas «utility o marketing» | Son de WhatsApp: se aclara en el texto del permiso de mensajes |

## Plan (28/12/2026)

- **Consulta a Meta:** enviada el 28/12 a la [asistencia directa](https://developers.facebook.com/direct-support/) (hasta 48 h). Pregunta si aceptan mostrar el bloqueo más una respuesta entregada dentro de las 24 h. No se reenvía la solicitud hasta tener la respuesta.
- **DM de santicorof:** entró el 28/12 a las 12:38 (Argentina). El video 3 se graba entre el 29/12 12:40 y el 4/1 12:30. Hasta entonces no escribe y nadie le contesta.
- **29/12:** ensayo con el traductor de Chrome y video 3 hasta el bloqueo (escenas 1 a 6).
- **Con la respuesta de Meta, o antes del 4/1 si no llega:** escenas 7 a 10 del video 3, video 2 y video 1.
- **Video 1:** la ayuda de Meta pide empezar con la cuenta desconectada, mostrar la ventana de permisos y terminar con la cuenta conectada a la vista. Falta conseguir la cuenta A.
- **Videos 2 y 3:** @mario.buhler ya está conectada; si no aparece la lista de permisos, se aclara en un subtítulo.

## Antes de grabar

- [ ] **Cuenta A, para el video 1:** profesional, con rol en la app y que nunca se haya conectado a «Learnation Inbox-IG», para que Instagram muestre la lista de permisos. Con `meta_reviewer` solo se guarda su perfil (ADR-W362).
- [ ] **@mario.buhler, para los videos 2 y 3.** No quitarle el acceso a la app desde Instagram: puede cortar el Inbox. Como ya está conectada, puede aparecer «You previously connected…» en vez de la lista.
- [ ] **@santicorof** escribe a @mario.buhler y no vuelve a escribir. Se graba el video 3 cuando pasaron más de 24 h y menos de 7 días. El bot tiene que estar pausado en esa conversación.
- [ ] Instagram en inglés en las dos cuentas (Settings › Language).
- [ ] Work en inglés con el traductor de Chrome. Probarlo antes con el recorrido completo: si rompe la pantalla, se graba en español con cada botón traducido en el subtítulo.
- [x] La etiqueta «Solo lectura» ya no se ve en Conversaciones (28/12); queda en Embudos.
- [ ] `meta_reviewer` entra, y `IG_HUMAN_AGENT_USUARIOS` sigue con su id.
- [ ] Una llamada correcta a la API por permiso en los 30 días previos al envío (la grabación la hace).

**Orden: video 3, video 2, video 1.** El 3 necesita que santicorof lleve más de 24 h sin escribir, y el 2 le reabre la ventana. El 1 va último porque cambia la cuenta que se ve en la cabecera.

**Imagen:** 1080p o más, ventana de 1440 de ancho o menos, cursor grande, sin audio, sin cortes entre el envío y la llegada. Los leads reales van difuminados o fuera de cuadro: buscar «santicorof» antes de abrir la lista. Las contraseñas las escribe Santi y no se tienen que leer.

**Pantalla partida:** Work a la izquierda e Instagram Web, con @santicorof, a la derecha en otra ventana o perfil de Chrome. Si no se lee, se alterna entre ventanas sin cortar.

## Apertura común (los tres videos)

| # | Se ve | Subtítulo |
|---|---|---|
| A1 | Work con la sesión cerrada. Entrar con `meta_reviewer`. | We log in to Learnation Work, our internal inbox, with the reviewer user. |
| A2 | Abrir Inbox. | We open the Inbox. |
| A3 | Tocar el botón de Instagram de la cabecera. | We click the Instagram button to connect a professional account with Instagram Login. |
| A4 | Login de Instagram completo, usuario y contraseña. | Full Instagram Login, starting logged out. |
| A5 | Pantalla de permisos, quieta 4 segundos. Tocar «Allow». | The account owner reviews the requested permissions and clicks "Allow". |
| A6 | Vuelta a Work. Acercar la cabecera. | Back in our app: the connected account is @(cuenta). |

## Video 1 · `instagram_business_basic` (1 a 1:30 min)

Cartel: **Connect an Instagram professional account · instagram_business_basic**

| # | Se ve | Subtítulo |
|---|---|---|
| 1 | Apertura común con la **cuenta A**. | (los de la apertura) |
| 2 | Foto, @usuario y nombre en la cabecera. | instagram_business_basic lets us read and show the profile picture, username and name of the connected account. |
| 3 | Pasar el mouse: nombre y tipo de cuenta. | It also shows the account type, so the team can confirm the right account is connected. |
| 4 | Abrir el perfil de esa cuenta en Instagram. | The same profile on Instagram: picture, username and name match. |

## Video 2 · `instagram_business_manage_messages` (2 a 2:30 min)

Cartel: **Receive and reply to Instagram messages · instagram_business_manage_messages**

| # | Se ve | Subtítulo |
|---|---|---|
| 1 | Apertura común con **@mario.buhler**. | (los de la apertura) |
| 2 | Instagram, como @santicorof, en el chat con @mario.buhler. | On the right, a person's own Instagram account (@santicorof, our test account). |
| 3 | santicorof manda «Hi! Is the USMLE program online?». | The person sends a direct message to our business account on Instagram. |
| 4 | El mensaje entra en Work. Abrir la conversación. | The message arrives in our inbox through the webhook. |
| 5 | Escribir a mano «Hi! Yes, it is 100% online. Which exam are you preparing for?» y tocar «Send». | A team member types the reply and clicks "Send". |
| 6 | Sin cortar: el mismo texto aparece en Instagram. Acercar 4 segundos. | The same message is delivered on Instagram. |
| 7 | santicorof contesta «Step 1, thank you!» y entra en Work. | The person replies, and the conversation continues in our inbox. |

## Video 3 · Human Agent (2:30 a 3 min)

Cartel: **A person replies after 24 hours · Human Agent**

La respuesta pasadas las 24 h no se puede mostrar entregada: Meta la bloquea hasta aprobar la función. Primero se muestra ese bloqueo; después el lead vuelve a escribir y la misma persona contesta con un mensaje que sí llega.

| # | Se ve | Subtítulo |
|---|---|---|
| 1 | Apertura común con **@mario.buhler**. | (los de la apertura) |
| 2 | Instagram de @santicorof, con la fecha de su último mensaje. | This person wrote to us more than 24 hours ago. The answer needed our academic team. |
| 3 | La misma conversación en Work: fecha del mensaje y aviso de la ventana. | Same conversation in our inbox. It warns: "More than 24 h have passed: it goes out as a reply from a person (valid up to 7 days)". |
| 4 | Escribir a mano: «Hi! Sorry for the delay, I checked with our academic team: yes, you can prepare for Step 1 while you work.» Tocar «Send». | A team member, not a bot, types the answer and clicks "Send". The app adds the HUMAN_AGENT tag. |
| 5 | El error de Meta, acercado. | Instagram blocks it because this feature is not approved yet. This is the feature we are requesting. |
| 6 | Instagram: el mensaje no llegó. | The person did not receive the answer. |
| 7 | santicorof escribe «Hi, any update on my question?». | The person has to write again, which reopens the 24-hour window. |
| 8 | La misma persona contesta desde Work: «Hi! Yes: you can prepare for Step 1 while you work.» | The same team member replies from the same message box. |
| 9 | Sin cortar: el mensaje llega a Instagram. Acercar 4 segundos. | The message is delivered on Instagram. With Human Agent approved, the first answer would arrive the same way. |
| 10 | Cierre con texto. | HUMAN_AGENT is only used when a person types and sends the reply, up to 7 days after the last message. Automated messages never use it. |

## Textos para Meta

Cada permiso lleva su propio video. Reemplazar `<PASSWORD>` solo en el formulario, nunca en este archivo. Si Work se graba en español, sacar la frase del traductor.

### instagram_business_basic

> Learnation is an education company. Our team uses an internal inbox, Learnation Work, to answer the direct messages people send to our own Instagram professional account. We use instagram_business_basic to read the profile of the account that is connected through Instagram Login (profile picture, username, name and account type) and show it at the top of the inbox, so the team can confirm which account is connected. It is also required by instagram_business_manage_messages.
>
> What changed since our last submission: this is a new screencast, only for this permission. It starts logged out and shows the full Instagram Login, the permission screen, the connected account in our app, and the same profile on Instagram. Our interface is in Spanish; it was recorded in English using the browser's translation.

### instagram_business_manage_messages

> Our team uses Learnation Work to read and answer the direct messages people send to our own Instagram professional account. The app receives each message through the webhook, shows the conversation in the inbox, and sends the reply that a team member types. Automated replies, such as the answer to a keyword, are only sent within the 24-hour window. We use the app only with our own Instagram accounts.
>
> What changed since our last submission: this is a new screencast, only for this permission. It shows (1) the full Instagram Login and the connected account, (2) a direct message sent from Instagram arriving in our inbox, (3) a live reply sent from our app, and (4) the same message delivered on Instagram.
>
> About message templates: the previous feedback asked for a utility or marketing template. Those are WhatsApp templates. This request is only for Instagram direct messages, and the replies shown are typed by a person, so there is no template to show.

### Human Agent

> Our team has one-to-one conversations with people who ask about our medical exam preparation programs. Some questions cannot be resolved within 24 hours: the person writes at night or on a weekend, or the answer has to be checked with our academic team. In those cases, a team member needs to answer by hand when they have the information, within 7 days of the person's last message.
>
> The HUMAN_AGENT tag is only added when a team member types and sends a reply from the inbox. Automated and scheduled messages never use it. We do not use it for promotions. After 7 days, the inbox blocks sending.
>
> What changed since our last submission: this is a new screencast, only for this feature. It shows the full Instagram Login and the connected account, a team member answering a message that is more than 24 hours old, and Instagram blocking that reply because the feature is not approved yet. Since we cannot show a delivered HUMAN_AGENT message before approval, the screencast then shows the same team member sending a live reply from the same message box within the 24-hour window, and that message delivered on Instagram.
>
> If this screencast is not enough to verify the feature, please tell us exactly what you need to see, given that Instagram blocks HUMAN_AGENT messages before approval. We will record it that way.

### Instrucciones para el revisor

> 1. Go to https://work.thelearnation.com and log in with user meta_reviewer and password <PASSWORD>. These are credentials for our app, not for Instagram.
> 2. Open "Inbox". The interface is in Spanish; you can use your browser's translation.
> 3. instagram_business_basic: click the Instagram button at the top of the inbox and complete Instagram Login with a professional account. You return to the inbox and see its picture, username and name. This only shows the profile; the inbox keeps receiving the messages of our own account, @mario.buhler.
> 4. instagram_business_manage_messages: from any Instagram account, send a direct message to @mario.buhler. Search for your username in the inbox, open the conversation, type a reply and click "Enviar" (Send). The reply arrives in your Instagram account.
> 5. Human Agent: in a conversation whose last message from the person is between 24 hours and 7 days old, the inbox shows "Pasaron más de 24 h: sale como respuesta de una persona (vale hasta 7 días)" (More than 24 h have passed: it goes out as a reply from a person, valid up to 7 days). A reply typed there is sent with the HUMAN_AGENT tag. Instagram will reject it until this feature is approved.

## Al enviar

- «Volver a solicitar» arma un borrador: cambiar el video y el texto de cada permiso antes de mandar.
- No encontramos una espera obligatoria tras un rechazo. Meta publica un tope de 15 envíos cada 30 días por cuenta de desarrollador.
- Mientras dure la revisión, no cambiar la contraseña de `meta_reviewer` ni la caja de escribir del Inbox.
