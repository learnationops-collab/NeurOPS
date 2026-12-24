# Guías narradas

> Modelo vigente. Reemplazan al Playbook (ADR-W457 propuesta, ADR-W459 implementada).

## Qué es

Una guía es una lista de pasos que se reproduce **encima de la pantalla real**: cada paso lleva a su pantalla, resalta un botón y la voz del navegador (`speechSynthesis`) lee el texto. Se puede pausar, cambiar la velocidad (1×, 1,25×, 1,5×, 0,85×), silenciar (avanza al ritmo de lectura), saltar de paso o ir a una sección. Nadie graba nada: si cambia una pantalla se edita el paso.

## Piezas

| Pieza | Archivo |
|---|---|
| Tablas `guias`, `guias_progreso` y `guias_asignaciones` | `app/models/guia.py` · migraciones `c3a9e5f1d7b2` y `f3d8a1c6b902` |
| API | `app/api/guias.py`: `GET /api/guias` (las de mis roles; quien edita, todas con `mia`), `POST /api/guias/<id>/progreso` (`vistos`, solo sube), `GET /api/guias/todas`, `POST /api/guias`, `PUT /api/guias/<id>` |
| API del equipo | `app/api/guias_equipo.py`: `GET /api/guias/equipo`, `PUT /api/guias/<id>/asignacion/<user_id>` (`asignada`), `POST /api/guias/recordar` (`user_id` y `guia_id`, o nada para todos) |
| Estado (biblioteca, editor, guía en curso, pendientes) | `frontend/src/guias/GuiasContext.jsx` (`useGuias`) |
| Biblioteca | `BibliotecaGuias.jsx` (Herramientas › Guías y Cortex) |
| Equipo | `EquipoGuias.jsx` (pestaña de la biblioteca, solo quien edita) |
| Reproductor | `ReproductorGuia.jsx` + `foco.js` (buscar el elemento y ubicar la tarjeta) + `useVoz.js` |
| Editor | `EditorGuias.jsx` + `EditorPaso.jsx` |

## Un paso

`{ sec, titulo, voz, ruta, abrir, objetivo }`

- **sec**: agrupa pasos; la biblioteca ofrece ir directo a cada sección.
- **voz**: lo que se lee. Una o dos oraciones dichas en voz alta, sin símbolos («control P», no «Ctrl+P»).
- **ruta** (opcional): adónde ir. Si la query trae parámetros, solo se navega cuando no coinciden.
- **abrir** (opcional): si el objetivo no aparece, se toca este elemento (una sección del dock) y se vuelve a buscar.
- **objetivo**: qué resaltar. Primero `[data-guia="…"]`; después el texto exacto que se ve, el `aria-label`, el `title` o el `data-tip`; después lo que empieza con ese texto. Gana el más chico que se ve. Sin objetivo o sin encontrarlo (espera hasta 2 s), la tarjeta va centrada.

## Reglas

- **Una ventana a la vez:** el reproductor va en la capa superior del navegador y tapa los clics. Abrir la biblioteca, el editor o Herramientas (Ctrl+J) corta la guía; reproducir cierra la biblioteca y el editor.
- **Pendiente:** una guía de mis roles que no vi entera en su versión actual. Cambiar los pasos sube la versión y vuelve a ser nueva para todos. El número va en Herramientas › Guías, en el avatar y en el Portal.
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
- Las tablas `playbook_*` y `/api/playbook` siguen sin pantalla; se pueden borrar.
