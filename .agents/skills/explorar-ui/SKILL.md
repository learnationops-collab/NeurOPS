---
name: explorar-ui
description: Explora el diseño de una pantalla antes de construirla. Investiga cómo resuelven un caso parecido otros productos, arma un mockup con tres alternativas distintas para comparar y tocar, y recomienda una. Usar cuando el usuario pida una vista nueva, un rediseño, «un mockup», «alternativas», «investigá cómo lo hacen otros» o «mejorá el diseño». No usar para un ajuste chico sobre una pantalla que ya está bien.
---

# explorar-ui

Termina con el usuario eligiendo sobre algo que puede tocar. Después, el código se hace con la skill `ui-builder`.

## 1. Entender el caso

- Leer la pantalla actual, su documento en `docs/MODELO/` y las decisiones anteriores. Buscar si ya hay una herramienta nuestra que haga una parte: se reusa.
- Mirar datos reales de uso: qué cargan hoy las personas, qué dejan vacío y qué les corrigen. De ahí sale qué pedir y qué sacar.
- Escribir en una línea: **quién** la usa, **en qué momento** y **qué decide o hace** al terminar.
- Si el pedido admite más de una solución, una sola ronda de preguntas con recomendación. Si no, seguir.

## 2. Investigar casos parecidos

- Buscar de 3 a 5 productos que resuelvan **la misma tarea**, no el mismo rubro. Al menos uno de otro rubro. Ejemplo: para contar cómo te fue en un simulacro sirven AMBOSS (preguntas) y Strava (deporte).
- **Abrir la fuente** (ayuda, blog o documentación del producto). El resumen de un buscador no alcanza. Lo que no se pudo abrir no se cita.
- Por cada uno, anotar cómo lo resuelve, qué tomamos y el link. Si una idea es nuestra, se dice.
- No mandar datos del proyecto ni de personas en las búsquedas.

## 3. Tres alternativas

Tres maneras distintas de hacer la tarea, no la misma pantalla con otros colores. Tienen que diferir en al menos dos de estas cosas:

| Eje | Extremos |
|---|---|
| Recorrido | una pregunta por pantalla · todo a la vista |
| Forma principal | formulario · visualización que se toca · texto para completar · tablero |
| Quién empieza | la persona carga · la plataforma propone y la persona corrige |
| Densidad | lo mínimo · todo el detalle |

- Las tres cumplen lo mismo, con los mismos datos y las mismas reglas de qué falta: así se compara el diseño y no el alcance.
- Las tres se podrían publicar. Una puesta de relleno para que gane otra no cuenta.
- Usan los colores, la tipografía y los componentes reales del proyecto.
- Cada una dice a favor, en contra y su referencia. **Se recomienda una**, con el motivo.
- Si el usuario elige partes de varias, se juntan en una sola y se vuelve a mostrar.

## 4. Subir el nivel del diseño

Repasar cada alternativa con esta lista antes de mostrarla:

1. **Un protagonista.** Al entrar se entiende qué mirar primero. Una sola acción principal por pantalla.
2. **El dato se ve.** Si hay números, buscar la forma que muestre el patrón y una frase que diga qué significa.
3. **Menos trabajo.** Lo que la plataforma sabe viene cargado. Tocar antes que escribir. Una sugerencia que se puede editar.
4. **Se sabe qué falta.** El botón apagado dice por qué, con palabras.
5. **Todos los estados.** Vacío, a medio hacer, completo, enviado, error, mucho contenido y el caso raro (acá, el simulacro hecho afuera).
6. **Respuesta inmediata.** Cada toque cambia algo visible. Movimiento corto, solo si explica el cambio.
7. **Jerarquía con espacio y tamaño** antes que con cajas. Nada de tarjetas adentro de tarjetas.
8. **Color con significado,** siempre acompañado de texto. Contraste de 4,5 a 1 en claro y en oscuro.
9. **Teléfono primero.** A 390 px no hay scroll horizontal y lo que se toca mide 44 px. En una grilla densa, 32 como mínimo.
10. **Teclado y lector.** Foco visible, botones de verdad, nombre en cada control.
11. **Textos de persona.** Cortos, sin jerga, con ejemplos reales del tema. Sin emojis.
12. **Qué sobra.** Sacar un elemento más antes de mostrar.

## 5. El mockup

- Un solo HTML en `docs/mockups/<tema>/`, que abre con doble clic. La primera vista es **Comparar**: un dibujo de cada una, a favor, en contra, la recomendada y las referencias con link.
- Datos de ejemplo creíbles, nunca de personas reales. Los números tienen que cerrar entre sí y salir del mismo lugar en las tres.
- Botones para cambiar de alternativa, claro u oscuro y ancho de teléfono.
- El código va dentro de una función `(() => { … })();`. Suelto, un nombre como `top` choca con el navegador y la página queda en blanco. Sumar `window.addEventListener('error', …)` que escriba el error en la página.
- Los botones llevan `data-a="acción:parámetros"`: así los recorre el revisor.
- **Antes de abrirlo**, correr el revisor que está junto a este archivo y arreglar todo lo que marque «Mal»:
  ```bash
  node <carpeta de esta skill>/revisar.mjs docs/mockups/<tema>/<archivo>.html
  ```
  Toca al azar los botones y busca errores, valores vacíos y etiquetas mal cerradas. Mirar cuántas acciones distintas recorrió: si son pocas, faltan `data-a`. No ve el diseño, así que además se lee el CSS buscando cortes, superposiciones y contraste.
- Se abre con `Start-Process`, sin pestañas de la extensión.

## 6. Mostrarlo

En el chat, corto: la recomendada y por qué, una línea por alternativa, qué se tomó de otros productos con sus links, y qué no se probó. Cerrar con una sola pregunta: cuál construir, o qué partes juntar.

## 7. Cuando elige

- Las otras dos quedan en el mismo archivo como registro. La decisión va a `docs/DECISIONS.md`, con lo que se descartó y por qué.
- Construir con `ui-builder`. Después de publicar, mirar la pantalla real en claro, oscuro y teléfono.
