---
name: armar-guia
description: Crear, cambiar o activar una guía de Work (Herramientas › Guías), narrada o con práctica y evaluación. Usar cuando el usuario pida una guía, que alguien aprenda a usar una pantalla, o cuando un cambio modifica cómo trabaja una persona.
---

# armar-guia

Cómo funciona por dentro está en `docs/MODELO/GUIAS.md`; leelo primero. Acá, los pasos para que una guía sirva.

## 1. Decidir

- **Qué tiene que hacer distinto la persona** al terminar, en una frase, y con qué dato se va a notar. Medí cómo está hoy antes de escribir.
- **Que el dato mida cómo se trabaja hoy**, no el uso de un botón: si cambió la forma de hacerlo, contar la vieja da un problema que no existe. Mirá qué cuenta y qué deja afuera, y leé en Ágora qué dijo la gente (skill `consultar-agora`).
- **Que la persona vea en su pantalla lo que se le pide.** Si no le aparece, se arregla la pantalla; una guía no lo resuelve.
- **Práctica o narrada:** con práctica si es una tarea que se repite y se puede hacer mal; narrada y corta si solo cuenta qué cambió.
- **Importancia:** crítica (3 días y se abre sola) solo si no hacerla frena algo. Si no, normal (7 días y solo avisa).
- Mostrale al usuario las misiones y qué da por hecha cada una antes de construir el escenario.

## 2. Escribir

- De 3 a 5 misiones, de 2 a 4 minutos cada una. Una acción por paso.
- La voz es una o dos frases: qué pasa y qué tocar. El nombre del botón, igual que en la pantalla.
- El paso avanza por el resultado (`espera`), no por el tiempo. `toca` es solo para abrir algo.
- La evaluación usa otros leads, mira cómo quedó cada uno y no qué botones se tocaron. Que alguno necesite leer el chat para saber qué corresponde.
- Sin emojis.

## 3. Escenario (solo con práctica)

- Un archivo en `frontend/src/guias/practica/escenarios/`; copiá la forma de `triageConfirmaciones.js`.
- Ids negativos en todo y horas relativas a ahora. Que funcione a cualquier hora, también cerca de la medianoche.
- Con ayuda, una acción equivocada se rechaza con el motivo, para no dejar el paso sin salida.
- Si la pantalla no tiene de dónde resaltar algo, sumá un `data-guia`.

## 4. Cargar archivada

Escribí la guía en un JSON con `slug, titulo, descripcion, roles, pasos` y, si van, `importancia, practica, impacto, orden`:

```bash
bash .agents/skills/armar-guia/cargar.sh guia.json             # ensaya: valida y no guarda
bash .agents/skills/armar-guia/cargar.sh guia.json --guardar   # la crea archivada
```

Si el slug ya existe no la toca: los cambios van por el editor.

## 5. Recorrerla entera

En producción, desde el editor, «Probar desde este paso»: no guarda avance. Con clics reales, porque los clics por script no hacen avanzar la guía.

- Todas las misiones con ayuda, en una ventana de tamaño común. Cada botón resaltado se ve entero sin tener que buscarlo.
- La evaluación dejando un caso mal a propósito: tiene que marcar ese, repetir solo ese y después aprobar.
- Los pedidos de red: ninguna escritura ni id negativo hacia el servidor.
- Al salir, la pantalla vuelve a los datos reales.

Si algo se traba o queda cortado, casi siempre también le pasa a quien trabaja: arreglá la pantalla, no la guía.

## 6. Activar

- En el editor, «Activa» y «Volver a pedírsela»: el plazo corre desde ese momento. Revisá qué cuentas activas tienen el rol.
- Actualizá `docs/MODELO/GUIAS.md` si cambió el modelo, y la bitácora.
- Contale al usuario a quién le llega, cuándo vence y dónde ve el avance.
- A los 14 días de aprobada, mirá el antes y después en Guías › Equipo. Con una o dos personas orienta, no prueba.
