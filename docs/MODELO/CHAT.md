# Chat del equipo en Work

> El chat del equipo es el de la Academia (su `docs/MODELO/CHAT.md`, §15 y §16). Work no guarda mensajes ni dibuja su propio chat: la sección **Chats** muestra el chat de la Academia, el mismo que usa Fulfillment.
> *Estado:* desde el 05/12/2026 (ADR-W373, Academia ADR-278) la sección Chats reemplaza a la ventana Chat (ADR-W171…W176, retirada): una única forma de chatear.

## Piezas

| Pieza | Archivo |
|---|---|
| La entrada (`GET /api/chat/entrada?canal=`): pide a la Academia una URL firmada de 60 s y un solo uso; simulando no | `app/api/chat.py` → `LearnationService.chat('entrada')` → Academia `POST /api/v1/chat/entrada` |
| La sección: el chat de la Academia (`/chat/embed`) entre el borde y el dock; se monta la primera vez y queda montada | `frontend/src/ventanas/chats/ChatsPanel.jsx` (en `HostVentanas`), `chats.css` |
| En el teléfono: termina arriba del dock; con el teclado abierto ocupa lo visible y el dock se esconde | `ventanas/chats/useTecladoMovil.js` (visualViewport, clase `chats-teclado` en `html`), `chats.css` |
| Abierta, canal y lo no leído | `ventanas/chats/chats.js` (`abrirChats`, `cerrarChats`, `useChats`, `useSinLeerChat`) |
| Chats en el dock de todos los espacios | `pages/comercial/components/DockSecciones.jsx` la suma sola, con su número; elegirla abre el panel, elegir otra lo cierra |
| Conectado en Work y el número | `ventanas/chats/usePresencia.js` (una vez por minuto: `conectados` y `bandeja`, cuyo `senal` es el número) |
| Otros que abren Chats | Mensajes de la tarjeta de sesión (`TarjetaSesion.jsx`), los avisos del chat en la campanita (`CentroDeAvisos.jsx`, en su conversación) |
| Menciones y directas en la campanita (ADR-W374) | `app/api/external/academy_chat.py` (`POST /api/external/academy/chat/avisos`, lo manda la Academia: `Chat\WorkAvisos`); tipos `chat_mencion` y `chat_directa` |
| Tarea de Leadership desde un mensaje | `ChatsPanel.jsx` (`postMessage` de la Academia, con `mensaje` y `canal`) → Leadership rápido en «Definir» (`LeadershipVentana.jsx`, `item.definir`, `item.chat`). Al crearla manda `chat` a Leadership y la `captura` que devuelve vuelve al iframe (`leadership-tarea-creada`): la Academia la deja en el mensaje y pinta su seguimiento (ADR-W401; Academia ADR-286, Leadership ADR-047) |
| API de antes (canal, enviar, reacción, personas, conectados, bandeja) | `app/api/chat.py`: sigue para la presencia y los avisos de etiquetas |

## Reglas

1. **Quién lo usa:** todos los roles, desde cualquier dock. Quien no tenía cuenta en la Academia (setters, triage, marketing) recibe allá una solo para el chat (Academia ADR-224); con ella ve **Equipo**, el general de **Fulfillment** y el área **Ventas**. Quien tiene rol en la Academia ve lo de su rol.
2. **Es el mismo chat:** áreas y canales, directas, Para vos, menciones con intención, adjuntos, audios, stickers (Academia ADR-380), tarjetas de avisos, búsqueda, @Learnito. Lo que cambie allá se ve acá sin tocar Work.
3. **Sesión:** la entrada abre la sesión de la Academia de esa persona en ese navegador, marcada solo para el chat (fuera del chat se cierra). Si el chat pide iniciar sesión, el botón de la esquina («Volver a entrar») pide otra entrada.
4. **Conectado** = usó Work, la Academia o Leadership en los últimos 5 minutos (la letra en la foto dice dónde).

## Avisos al chat

Los avisos que Work manda a Discord llegan también al chat de la Academia como tarjetas (ADR-W357, `app/services/discord_avisos/academia.py`), haya Discord o no: a los canales de Ventas (Agendas de venta, Wins, Reportes de ventas) y a Agendas.

## Pendientes

Corte de Discord Ventas el lunes 07/12 a la noche.
