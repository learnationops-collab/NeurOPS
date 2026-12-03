# Learnito en Work: diagnóstico de uso (30/11/2026)

Base: las 44 conversaciones de Work que guarda la Academia (`learnito_conversations`, `system = work`, del 24/10 al 30/11) y `ai_usage` de Work (últimos 60 días). Sale del Resultad-OS del 28/11: «meterle más potencia a Learnito» y llevarlo a los setters.

## Quién lo usa

Sacando las pruebas (Claude el 24/10 y el usuario «Prueba Learnito»), hubo unas **20 conversaciones reales de 7 personas en 5 semanas**. Nadie lo usa todos los días.

| Persona (rol) | Cuándo | Qué preguntó | Cómo salió |
|---|---|---|---|
| Kerwin (operador) | 24–25/10 | Ventas de la semana; agendas de ayer sin reporte por closer | Ventas bien, después de tres botones. Agendas: 0, mal (3 de 3) |
| Dari (triage) | 3/11 | Qué día es la cita de tal lead con Jean Carlo | 2 bien, 1 no encontró a la persona, 1 «Elegí cuál» |
| Mario (dirección) | 17/11 | ¿Puedo cargar un bug desde acá? | No puede |
| Jean Carlo (closer) | 19/11 | ¿Qué sabés de (un lead, nombre y apellido)? | Bien, al segundo intento por la ortografía |
| Paula (setter) | 26/11 | ¿Cuántas agendas tengo hoy / este mes? | 2 conversaciones trabadas en «Elegí cuál»; a la tercera, 64, bien |
| Paula y Elías (setters) | 26–28/11 | Desde el Inbox: info para el lead, resumen, respuesta sugerida | Útiles; Elías: «no tiene que ser Elías, respondo como si soy Mario» |
| Mario (dirección, simulando closer) | 30/11 | Mejores anuncios por costo por resultado, keywords ganadoras, campañas | Falló dos veces; la segunda gastó US$ 0,13 en Opus y respondió «No obtuve una respuesta» |

**Gasto:** US$ 0,31 en total para Work, contra un tope de US$ 20 por mes. Se usa menos del 2 %.

## Dónde

- **Chat** (menú de sesión, dock de los closers, `/copiloto`): casi todo el uso.
- **Inbox, pestaña Learnito** (desde el 17/11): 6 usos reales, de Paula y Elías. Tiene cinco pedidos armados: info, resumen, respuesta, seguimiento y pregunta (`learnito_inbox.py`).
- Con la marca Learnito pero por fuera del cerebro: la lectura de comprobantes de pago (`comprobantes/lector.py`) y la nota de Momentum. No pasan por el chat.

## Por qué falla

1. **«Esto se puede contar de más de una forma. Elegí cuál»: 12 veces.** Lo arma el repartidor sin IA cuando la pregunta toca más de un concepto. Para «¿cuántas agendas tengo hoy?» frena a la setter, que no sabe qué elegir. Es la fricción número uno.
2. **Potencia baja.** Hasta el 30/11, todo el chat de Work respondía con `rapido` (Haiku, esfuerzo bajo) y solo el Inbox usaba `equilibrado` (Sonnet). *Desde el 30/11 (ADR-W300): Work responde y planifica con Opus, con los topes al doble.*
3. **No cruza fuentes.** El plan trabaja sobre una fuente por vez. Las preguntas que cruzan fallan: anuncios → palabras clave → agendas del setting, o agendas sin reporte por closer. Si el plan no sale, la Investigación respondía «No pude armar un plan» o, peor, gastaba en Opus y volvía vacía. *Desde el 30/11 (ADR-W300): sigue con todas sus herramientas en vez de cortar, y los anuncios tienen su habilidad (`rendimiento_anuncios`). El cruce general de fuentes sigue abierto.*
4. **El alcance del rol.** Simulando closer, Mario ve solo lo suyo y sin montos, así que «costo por resultado» no se puede calcular. Learnito no lo dice, solo falla.
5. **Buscar personas por nombre.** Todavía falla con nombres incompletos o mal escritos (dos casos de leads con el apellido mal escrito).
6. **La identidad en el Inbox.** Los setters escriben como la cuenta de Mario. Learnito les sugiere mensajes como si fueran ellos.
7. **Lo que pidieron y no hace:** cargar un bug.

## Lo que se ve

- Lo que mejor anda es lo concreto con contexto: la ficha de un cliente, la cita de un lead y los pedidos armados del Inbox.
- Lo que peor anda son los números simples con ambigüedad y las preguntas abiertas que cruzan datos. Son las que más hace la dirección.
- Con este uso, la calificación obligatoria y el tope por conversación pesan más que el gasto.
