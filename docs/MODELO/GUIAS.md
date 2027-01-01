# Guías narradas

> Modelo vigente. Reemplazan al Playbook (ADR-W457 propuesta, ADR-W459 implementada). Algunas se practican con leads de ejemplo y se evalúan (ADR-W658 la API, ADR-W660 la pantalla).

## Qué es

Una guía es una lista de pasos que se reproduce **encima de la pantalla real**: cada paso lleva a su pantalla, resalta un botón y la voz del navegador (`speechSynthesis`) lee el texto. Se puede pausar, cambiar la velocidad (1×, 1,25×, 1,5×, 0,85×), silenciar (avanza al ritmo de lectura), saltar de paso o ir a una sección. Nadie graba nada: si cambia una pantalla se edita el paso.

## Piezas

| Pieza | Archivo |
|---|---|
| Tablas `guias`, `guias_progreso`, `guias_asignaciones` y `guias_eventos` | `app/models/guia.py` · migraciones `c3a9e5f1d7b2`, `f3d8a1c6b902` y `a4e7c1d9b352` |
| API | `app/api/guias.py`: `GET /api/guias` (las de mis roles; quien edita, todas con `mia`), `POST /api/guias/<id>/progreso` (`vistos`, solo sube), `GET /api/guias/todas` y `GET /api/guias/medidas` (para el editor), `POST /api/guias`, `PUT /api/guias/<id>` |
| API del equipo | `app/api/guias_equipo.py`: `GET /api/guias/equipo`, `PUT /api/guias/<id>/asignacion/<user_id>` (`asignada`), `POST /api/guias/recordar` (`user_id` y `guia_id`, o nada para todos) |
| API de la práctica | `app/api/guias_practica.py`: `POST /api/guias/<id>/eventos` (`abierta`, `mision`, `pista`, `ya_se`, `seguir_despues`) y `POST /api/guias/<id>/evaluacion` (`fallos`; vacío = aprobada). Simulando, 403 |
| Detalle e impacto | `GET /api/guias/<id>/detalle` (quien edita) · `app/services/guias_detalle.py` y `guias_impacto.py` (`MEDIDAS`) |
| Estado (biblioteca, editor, guía en curso, pendientes) | `frontend/src/guias/GuiasContext.jsx` (`useGuias`) |
| Biblioteca | `BibliotecaGuias.jsx` (Herramientas › Guías y Cortex) |
| Equipo | `EquipoGuias.jsx` (pestaña de la biblioteca, solo quien edita) + `DetalleGuia.jsx` (al tocar el título de una guía) |
| Textos de estado y plazo | `estados.js` |
| Reproductor | `ReproductorGuia.jsx` + `foco.js` (buscar el elemento y ubicar la tarjeta) + `useVoz.js` |
| Lo común a reproductor y práctica | `reproduccion.js` |
| Práctica | `practica/Practica.jsx` (portada, ayuda, evaluación, resultado), `PasoInteractivo.jsx`, `Evaluacion.jsx`, `useGuarda.js` (solo responde lo resaltado) |
| Modo práctica | `practica/adaptador.js` + `practica/escenarios/` (uno por pantalla; `triageConfirmaciones.js` y `seguimientosSetter.js`, cada uno con sus leads en un archivo `…Datos.js`) |
| Editor | `EditorGuias.jsx` + `EditorPaso.jsx` + `AjustesGuia.jsx` (importancia, práctica, medida) |

## Un paso

`{ sec, titulo, voz, ruta, abrir, objetivo, espera? }`

- **sec**: agrupa pasos; la biblioteca ofrece ir directo a cada sección. En una guía con práctica, cada sección es una misión.
- **espera** (opcional): la acción que lo hace avanzar; vacío, avanza al terminar la voz; `toca`, al tocar lo resaltado; las demás las define el escenario (`esperas`).
- **voz**: lo que se lee. Una o dos oraciones dichas en voz alta, sin símbolos («control P», no «Ctrl+P»).
- **ruta** (opcional): adónde ir. Si la query trae parámetros, solo se navega cuando no coinciden.
- **abrir** (opcional): si el objetivo no aparece, se toca este elemento (una sección del dock) y se vuelve a buscar.
- **objetivo**: qué resaltar. Primero `[data-guia="…"]`; después el texto exacto que se ve, el `aria-label`, el `title` o el `data-tip`; después lo que empieza con ese texto. Gana el más chico que se ve. Sin objetivo o sin encontrarlo (espera hasta 2 s), la tarjeta va centrada.

## Una guía con práctica (ADR-W660)

1. **Portada:** las misiones, «Empezar» o «Seguir» (en la primera sin hacer) y «Ya sé hacerlo», que va directo a la evaluación.
2. **Con ayuda:** solo se puede tocar lo resaltado. El paso avanza cuando la acción está hecha, no con la voz. Si el botón no aparece en 7 s, se ofrece «Seguir después».
3. **Solo:** otros leads, nada resaltado y una barra arriba con «Ver una pista» y «Terminé».
4. **Resultado:** lead por lead, qué quedó bien y qué falta. Se repiten solo los que fallaron. Desde el segundo intento aparece «Seguir después».

**Modo práctica.** `services/api.js` responde con el escenario en lugar del servidor: las lecturas con ejemplo devuelven el ejemplo y las demás pasan, salvo que nombren un id negativo (los de práctica). Ninguna escritura sale del navegador, salvo `/guias/*` (el avance) y `/auth/*` (la sesión); una sin ejemplo se rechaza con «Esto no se practica acá». Al entrar, repetir y salir se remontan las rutas (`Rutas` en `App.jsx`) y se limpia `cacheDeVistas`.

**`almacen`** es lo que el escenario fija en el navegador (la sección del Inbox, el filtro puesto): un objeto o una función del estado. Se escribe en localStorage y en la pestaña, y se repone al salir. `crear(etapa, yo)` recibe el id de quien practica, para que los leads figuren a su nombre.

**Medidas de impacto** (`guias_impacto.py`): `whatsapp_desde_work` y `seguimientos_desde_conexion` (leads en silencio de Conexión en adelante a los que se les volvió a escribir después del aviso; cada silencio cuenta una vez).

**En vivo (ADR-W723).** Un escenario con `enVivo` no usa ejemplos: se hace en la cuenta real de la persona (`practica/EnVivo.jsx`) y nada queda bloqueado. Cada paso avanza cuando quedó hecho; `escuchar` lo sabe por los pedidos que hace la pantalla y `leer` lo confirma al empezar y al terminar. Empieza por lo que falta (`desdeDonde`), `espera: 'sigue'` muestra «Siguiente» y, si un paso lleva a Google, al volver sigue sola (`practica/retomar.js`). Se aprueba cuando todo quedó conectado. Hoy: `recibir_agendas` («Conectá todo para recibir agendas»).

**Sumar un escenario:** un archivo en `practica/escenarios/` con `{ label, consigna, detalle, almacen, rutas, esperas, crear, evaluar, pista, repetir, limpiar }` y su clave en `index.js`. Si cambia un endpoint de esa pantalla, hay que cambiar su ejemplo.

## Reglas

- **Una ventana a la vez:** el reproductor va en la capa superior del navegador y tapa los clics. Abrir la biblioteca, el editor o Herramientas (Ctrl+J) corta la guía; reproducir cierra la biblioteca y el editor.
- **Pendiente:** una guía de mis roles que no vi entera en su versión actual. Desde el editor, un retoque no se la vuelve a pedir a quien ya la terminó, salvo que se prenda «Volver a pedírsela». En la API, `volver_a_pedir`: `true` sube la versión siempre, `false` nunca, y sin mandarlo la sube si cambiaron los pasos. El número va en Herramientas › Guías, en el avatar y en el Portal.
- **Importancia (ADR-W658):** crítica, 3 días y al vencer se abre sola (lo que sigue); normal, 7 días y al vencer solo figura vencida (`vencida` sí, `obligatoria` no). Las nuevas nacen normales. Pasar una a crítica reinicia el plazo.
- **Con práctica (ADR-W658):** `guias.practica` nombra el escenario. Queda pendiente hasta aprobar la evaluación, aunque se hayan visto todos los pasos. Estados: `sin_abrir`, `practicando`, `aprobada`, `aprobada_ayuda` (con pista o más de un intento); en una narrada, `sin_abrir`, `viendo`, `vista`. «Seguir después» frena la apertura sola por 24 h.
- **Impacto (ADR-W658):** `guias.impacto` elige una medida; se comparan los 14 días antes y después de aprobar. Sin casos posibles, `pct` es null y no cero.
- **Plazo de 3 días (ADR-W569):** una guía pendiente se puede ver cuando uno quiera durante 3 días desde que rige su versión (`version_at`, o desde que la persona entró al equipo si llegó después). Mientras corre el plazo, al entrar a Work sale un aviso con «Verla»; la biblioteca dice cuánto falta. Vencido, la guía se abre sola al entrar, sigue desde el paso donde quedó y no se cierra hasta el último: sin cruz ni Esc, Herramientas y la biblioteca no la cortan y no se salta adelante de lo ya visto. Al terminarla aparece «Listo» y arranca la siguiente obligatoria, si hay. Simulando no se obliga ni se avisa.
- **Asignación por persona (ADR-W641):** lo asignado o quitado a alguien (`guias_asignaciones`) manda sobre los roles de la guía. Asignar corre 3 días desde ese momento; si ya la había terminado, la ve de nuevo desde el primer paso.
- **Equipo (ADR-W641):** persona × guía, con la fecha en que la vio, por qué paso va o si se le venció. Lo que alguien abrió sin tenerla asignada se muestra y no cuenta. «Recordar por Ágora» manda un mensaje directo de quien lo toca, con los enlaces; simulando no se manda.
- **Sin emojis:** una guía no lleva ícono. La columna `icono` quedó sin uso.
- **Quién edita:** dirección comercial, admin y operador. «Probar desde este paso» reproduce el borrador sin guardar progreso y al cerrar vuelve al editor.
- **Roles:** los roles dicen para quién es (pendiente y filtro «Para vos»), no quién la puede ver: cualquiera abre cualquier guía. Mientras corre, las pantallas de sus pasos se abren aunque no sean de tu rol (los clics están tapados y el servidor sigue filtrando los datos). Una guía sin roles es de todos. Están todos los roles del equipo, también Fulfillment y Workshop.
- **Enlace:** «Copiar enlace» en la tarjeta da `<ruta del primer paso>?guia=<slug>`. Al abrirlo (con sesión iniciada) arranca la guía y el parámetro se saca de la URL. Sobrevive al login y a la redirección por rol (el slug se guarda al cargar la página).

## Lo que falta

- La guía no abre fichas ni ventanas: los pasos de la ficha se ven centrados si no está abierta.
- Un TTS en la nube (voz igual para todos) entra sin cambiar las guías: solo cambia `useVoz`.
- La API vieja `/api/playbook` se borró el 28/12/2026. Las tablas `playbook_*` siguen con sus datos, sin pantalla.
