# Plan: Learnito 1.1

Learnito pasa de «un chat con IA» a **un asistente que usa lo que Work ya sabe, piensa solo cuando hace falta y toma la iniciativa**. Sale de la sesión del 30/11/2026 con Santi, sobre el [diagnóstico de uso](learnito_diagnostico.md) y el pedido del Resultad-OS del 28/11 («más potencia» y llevarlo a los setters). Proyecto en Leadership: «Learnito más potente y para los setters» (203). Decisión: ADR-W302 (propuesta).

## 1. La idea

- **Work ya sabe.** «¿Cuántas agendas tengo hoy?», «¿quién me debe?», «agendale a @lead el jueves», «mové a @lead a Cualificado»: el sistema ya tiene esos datos y esas acciones, con sus permisos. No hace falta un modelo para entenderlas ni para responderlas.
- **El chat decide cuándo gastar.** Primero lo gratis (un botón, una regla, una frase conocida), después lo barato (Haiku elige qué capacidad usar) y recién al final lo caro (Opus para analizar, cruzar datos, redactar o aconsejar). Se nota en la respuesta: lo que salió sin IA no dice «pensando».
- **Se muestra como Work, no como texto.** Una pregunta por agendas devuelve la lista de agendas, con hora, lead, estado y botones (abrir la ficha, reportar, ir al chat). El texto queda en una línea de titular.
- **Toma la iniciativa.** Al empezar el día le recuerda a cada uno de qué se tiene que ocupar; pasada una parte de la jornada le propone sumar una victoria; al cerrar, le dice lo que quedó suelto.

## 2. Por qué

- Hoy el 100 % de las preguntas de Work van al modelo, y desde ADR-W300 al más caro (Opus). Las más comunes son las que el sistema ya sabe responder.
- La fricción número uno es «Elegí cuál» (12 veces en 44 conversaciones): una capacidad con nombre no tiene ambigüedad.
- Nadie lo usa todos los días (unas 20 conversaciones reales en 5 semanas). Un asistente que espera a que le pregunten no entra en la rutina; uno que aparece en el momento justo, sí.

## 3. La escalera de gasto

Cada mensaje sube solo lo necesario:

| Escalón | Qué lo resuelve | Costo | Ejemplo |
|---|---|---|---|
| 0. Botón o «/» | La capacidad directa, con sus parámetros | 0 | Tocar «Mis agendas de hoy» |
| 1. Regla | Las frases de cada capacidad que declara Work (`QuickIntent` del cerebro) | 0 | «¿cuántas agendas tengo hoy?» |
| 2. Repartidor | Haiku elige la capacidad y sus parámetros (herramienta obligatoria, ~300 tokens); Work la ejecuta | menos de 0,1 centavo | «¿a quién tengo que llamar hoy?» |
| 3. IA | Opus o Sonnet, con herramientas: analizar, cruzar fuentes, redactar, aconsejar | centavos | «¿por qué bajó mi cualificación esta semana?» |

Reglas:
- Si una capacidad cubre la pregunta, **responde y ofrece la alternativa como botón**; no pregunta «Elegí cuál».
- Sobre una tarjeta, «Explicar» o «Analizar con IA» sube al escalón 3 con la tarjeta como contexto.
- Lo que el rol no puede ver se dice («como setter no ves montos»), no se falla en silencio (diagnóstico, causa 4).
- Meta: **la mitad o más de los mensajes, sin modelo**, a las dos semanas de salir.

## 4. Capacidades

Una capacidad es algo que Work ya sabe hacer, con nombre: qué es, frases con que se pide, parámetros, quién la puede usar, qué servicio de Work la corre y qué tarjeta devuelve. Reemplaza y junta las «acciones simples» (comentario, aviso) y las habilidades (`habilidades.py`).

Dos tipos:
- **Consultar:** devuelve una tarjeta, sin escribir nada.
- **Hacer:** devuelve la tarjeta de la acción con **Confirmar**, como hoy el comentario y el aviso. No se hace nada hasta confirmar.

Primer lote, por rol (todas sobre servicios que ya existen):

| Rol | Consultar | Hacer |
|---|---|---|
| Setter | Mis agendas (hoy, semana, mes) · Seguimientos que tocan hoy · Conversaciones sin responder · Mi día (agendas, cualificados, comparado con ayer) · Ficha de @lead | Agendar a @lead · Programar un seguimiento · Mover de fase · Poner una etiqueta · Sumar una victoria · Nota en @lead |
| Closer | Mis agendas de hoy · Quién me debe · Cuotas que vencen esta semana · Ficha de @cliente | Reportar una agenda · Reagendar · Comentario · Aviso a alguien |
| Dirección | Ventas (hoy, semana, mes) · Agendas sin reporte por closer · Rendimiento de los anuncios · Show up por closer | Aviso a alguien |

## 5. Tarjetas

La respuesta trae, además del titular, una **tarjeta** con tipo y datos, y Work la dibuja con sus componentes estándar:
- **Lista** (agendas, seguimientos, conversaciones, deudores): una fila por cosa, con sus botones.
- **Número** con comparación (hoy contra ayer, este mes contra el anterior) y, si agrupa, su gráfico (`Grafico.jsx`, ya existe).
- **Ficha corta** de un lead o cliente, con «Abrir ficha» e «Ir al chat».
- **Acción** para confirmar, con el texto editable (ya existe).

Lo que se toca en una tarjeta (un botón, una fila) sigue en la conversación sin IA.

## 6. Iniciativa

Learnito escribe primero en **momentos** del día de cada persona, en su hora y dentro de su jornada:

| Momento | Setter | Closer |
|---|---|---|
| Al empezar | Seguimientos que tocan, conversaciones sin responder y agendas de sus leads de hoy | Sus agendas de hoy y las cuotas que vencen |
| Pasado el 70 % de la jornada | «¿Sumamos una victoria?» con dos o tres candidatas del día (el único momento con IA) | Agendas de hoy sin reportar |
| Al cerrar | Lo que quedó sin responder y el reporte del día | Lo que quedó sin reportar |

Reglas:
- Se calcula sin IA. La victoria sugerida usa IA una vez por día y por persona, y solo cuando la persona la abre.
- Aparece como un globo en el ícono de Learnito y como primera tarjeta de una sección **Hoy** en la ventana, no como una notificación con sonido.
- Cada momento se puede posponer o apagar desde la misma tarjeta. Máximo tres por día.
- Si ya lo hizo (abrió los seguimientos, cargó la victoria), el momento no aparece.
- Lo calcula Work, que es dueño de la agenda, el Inbox y la jornada. Queda en una tabla de Work (quién, momento, día y estado: mostrado, abierto, pospuesto o apagado) para medir si sirve.

## 7. Dónde vive cada cosa

Sigue la regla de [LEARNITO.md](MODELO/LEARNITO.md) §7: el cerebro está en la Academia y Work tiene su conector.

| Pieza | Dónde |
|---|---|
| La escalera (reglas, repartidor, cuándo subir a IA) | Cerebro, en la Academia (`QuickIntent`, `LearnitoRouter`), igual para todos los sistemas |
| El catálogo de capacidades, su ejecución y sus permisos | Conector de Work: operaciones nuevas `capabilities` y `runCapability` (generaliza `actions`) |
| La tarjeta | Contrato nuevo en el mensaje (`tarjeta: {tipo, titulo, datos, botones}`), dibujado por cada sistema |
| La iniciativa | Work (reloj del motor, tabla propia y la sección Hoy). La Academia la puede sumar después con el mismo formato de tarjeta |

El contrato cambia en los dos lados (regla de coherencia 1): la tabla de paridad suma «Capacidades y tarjetas» (igual) e «Iniciativa» (solo Work por ahora).

## 8. Etapas

Cada etapa se puede hacer y subir sola.

1. **Mockup** (`docs/mockups/learnito-1-1/`): el chat con tarjetas, la escalera visible, la sección Hoy y los tres momentos, para setter y closer, con datos reales. Lo aprueba Mario.
2. **Contrato de capacidades**, Academia y Work: `capabilities` y `runCapability` en el conector, las reglas del cerebro leen las frases del catálogo, el repartidor elige capacidad y la tarjeta viaja en el mensaje. Sin capacidades nuevas todavía: se pasan las de hoy (comentario, aviso y las habilidades).
3. **Consultas del setter y del closer** (§4) con sus tarjetas en Work. «Elegí cuál» deja de aparecer para ellas.
4. **Acciones** del setter y del closer, con confirmación. Sumar una victoria depende de dónde se guardan en el Reporte del setter v3 (proyecto 202).
5. **Iniciativa**: los tres momentos, la sección Hoy, posponer y apagar, y la jornada de cada persona.
6. **Medir a las dos semanas**: porcentaje sin modelo, costo por persona, uso diario y calificaciones. Ajustar las frases con las preguntas reales que no entraron.

De paso, sin etapa propia: la identidad en el Inbox (los setters escriben como Mario) y buscar personas con nombres incompletos.

## 9. Decisiones abiertas

Con su valor por defecto, para no frenar:
- **Jornada de cada persona:** de 9 a 18 en su hora, editable por cada uno. Para los closers, su disponibilidad semanal si la tienen cargada.
- **Por dónde llega la iniciativa:** solo dentro de Work. WhatsApp o Discord, más adelante, si se ve que la abren.
- **Primeros roles:** setters y closers. La dirección suma capacidades de consulta desde la etapa 3, sin momentos.
