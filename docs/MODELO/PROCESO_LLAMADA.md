# Resultado › Proceso — el guion de la llamada

> Modelo vigente. Historia en `docs/DECISIONS.md` (ADR-W349, ADR-W355).

## Qué es

El guion de discovery del closer (artifact «Guion de Discovery» de Mario, que es la fuente del contenido) dentro de la ficha del lead, en el progreso de Resultado entre Confirmado y Resultado. Se sigue durante la llamada: una etapa por vez, cada frase se toca al decirla, las respuestas se anotan al lado y todo se guarda solo.

## Piezas (`frontend/src/components/ficha/proceso/`)

| Archivo | Qué hace |
|---|---|
| `guion.js` | El contenido: bloques › etapas (0 a 10) › piezas (`frase`, `titulo`, `nota`, `casos`, `boton` y las propias). `CLAVES_RESPUESTA` dice dónde queda cada respuesta. |
| `catalogos.js` | Objeciones con sus reframes, ayudas previas, especialidades, exámenes y fechas, palabras clave del lector. |
| `texto.js`, `huecos.js` | Voseo, marcas y `[huecos]`: lo que dijo se pinta, lo que falta queda como hueco y lo adivinado se pinta distinto. |
| `lector.js` | El lector por palabras clave (funciones puras): notas, problemas, capas, ayudas, objeciones, termómetro, validaciones. |
| `frasesDinamicas.js` | Las frases que se arman con lo que dijo (`FRASES`) y lo que comparten (`derivados`). |
| `progreso.js` | Qué frases cuentan por etapa (`frasesVisibles`), el avance (`pc`, `stp`) y la fecha del examen. |
| `contexto.js` | Lo que Work ya sabe del lead (formulario, confirmación, triage, setting, equipo) y el estado inicial. |
| `useProceso.js` | El estado y el autoguardado; cada cambio pasa por `automaticos.js` (cuello de botella que se llena solo, «¿algo más?» con dos problemas, el reloj que arranca con la primera frase). `useLearnito.js`: el lector con IA. |
| `navegar.js` | `ir(n, destino)`: abre una etapa y baja a la primera frase que falta, a las tarjetas o a una respuesta (`data-clave`), con destello. |
| `ProcesoLlamada.jsx` | La vista: `BarraProceso` (lead, examen, avance, reloj, guardado, pantalla completa), `ProcesoVista` (riel y etapa), `LoCentral`. |
| `piezas/` | `Frase` (tocar, saltear, «Completada · ya lo dijo antes», «Sugerida», pistas, «¿Entró?»), `Respuesta` (completar, `Clasificar` individual / para otros, posible objeción), `Ramas`, `Casos`, `Sugerencias` + `Tarjeta` (profundizar, anotar, otra pregunta) y las piezas propias de cada etapa; `Pieza.jsx` elige cuál dibujar. |

## Estado (`agenda_payload['proceso_llamada']`)

`{v, c, f, nd, ia, cl, ses, etapa, pc, stp, actualizado, iniciado, completado}`:

- `c`: lo marcado. Frases (`e3_2`, `qesp`, `qbt_auto`…): `1` dicha, `'skip'` salteada, `'auto'` ya lo dijo antes. Opciones (`bt_<id>`, `sv`, `ryn_<obj>_<i>`, `yint`, `yayu`, casos `y_<etapa>_<hash>`).
- `f`: lo anotado, por clave (`objetivo`, `emocional`, `problema`, `objecion`, `obj_sel`…), más `acc_<frase>` (intentos de «¿Entró?», `Y`/`N` separados por coma) y `aco_`/`acn_` (objeción y nota de cada intento).
- `nd`: notas descartadas · `ia`: notas de Learnito · `cl`: individual u otros por renglón (`hash(nrm(renglón))` → `'yo'`/`'otros'`) · `ses`: reloj (`st` inicio, `acc` ms, `since`) · `etapa`: la abierta.
- Tarjetas: `nq_<h>_<j>` / `nqa_<h><j>_<etapa>` (preguntas y respuestas), `nqo_<h>` (otra pregunta: texto en `f`, dicha en `c`), `sk_<h>` (salteada). `f.problema_auto = '1'` mientras el cuello de botella lo llena el lector.
- `pc` / `stp`: avance total y por etapa (lo calcula el frontend); `iniciado`, `actualizado`, `completado` los sella el backend.

## Backend

- `PUT /api/ficha/<id>/proceso` `{estado}` → `{actualizado}`. Permiso `reportar` (dirección, closer, triage). Valida forma y tamaño (200 KB). Evento `proceso_llamada` en la bitácora del lead al arrancar y al pasar el 90%.
- `POST /api/ficha/<id>/proceso/lectura` `{examen, fuentes:[{etapa, titulo, pregunta, respuesta}]}` → `{notas:[{tipo, titulo, texto, etapa, pregunta}]}`. `ClaudeService`, Haiku 5.5, `feature='proceso_llamada'`. Sin clave: 503 y el frontend apaga Learnito.
- La ficha trae `proceso` (el estado guardado o null).

## Reglas

- El autoguardado no pasa por `onAccion`: no recarga la ficha. Resultado se entera por `onCambio` y precarga `objecion` si el closer no escribió otra.
- El contexto de Work arranca el proceso solo la primera vez (sin estado guardado).
- `#etapa-N` en la URL abre esa etapa; el proceso no escribe la URL.
- Tarjetas: arriba de la etapa, salvo donde el guion pone `{ t: 'sugs' }` (etapas 4 y 5). No muestran objeciones (van en Intentos pasados), ni intentos si ya dijo que buscó ayuda, ni lo dicho en la misma etapa.
- Riel: completa (verde), incompleta (ámbar, y en la etapa se marcan las frases que faltan) o sin cubrir.
- Movimiento solo de entrada, quieto con `prefers-reduced-motion`. Íconos de lucide 0.290.

## Lo que no se porta del artifact

Lo que solo existe porque el artifact era una página suelta: lista y base de leads, dashboard, nuevo lead / roleplay, dock, guardado en el navegador o en su base compartida, ancho y ocultar del riel y de Lo central, cajón móvil y aura del encabezado.

## Lo que falta

- Precargar en Resultado «¿Decide solo?» y «¿Se presentó la oferta?» (son preguntas de opciones del árbol).
