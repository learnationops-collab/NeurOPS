---
trigger: always_on
---

# Construcción de UI

1. Antes de crear o modificar cualquier pantalla o componente de React, leé y seguí `.agents/skills/ui-builder/SKILL.md`.
2. Usá primero los componentes estándar de `frontend/src/components/standard/`. Si falta algo, se agrega ahí (con test y en el catálogo de la skill), no se copia en la pantalla.
3. Una vista nueva o un rediseño sigue este orden (un ajuste chico no lo necesita):
   a. **Preguntas**: la ronda única de `workflow.md` §1.
   b. **Investigación y tres alternativas**, con la skill `explorar-ui` (`.agents/skills/explorar-ui/SKILL.md`), cuando el usuario la pide o el caso de uso es nuevo para nosotros: cómo lo resuelven productos con un caso similar (3 a 5 referencias, con los links), y un mockup con tres alternativas para comparar y una recomendada.
   c. **Mockup HTML** en `docs/mockups/<tema>/`, abierto con `Start-Process`. Se revisa leyendo el código y con `explorar-ui/revisar.mjs`, no en el navegador. Se construye recién con la aprobación del usuario.
   d. **Ver el producto final**: si el foco de la tarea es el frontend, después de desplegar se abre la pantalla real en una pestaña del navegador y se mira cómo quedó (claro y oscuro, ancho y celular, vacío y con datos). Si se usa paso a paso, se hace el recorrido completo como lo haría la persona, con clics reales, antes de decir que funciona o de activárselo a alguien. Se mira en el servidor, sin levantar la app en la PC y sin guardar cambios en datos reales. Si no se pudo mirar, se dice.
4. Si cambiás o creás un componente estándar, actualizá el catálogo de la skill en el mismo commit.
5. **Cada pantalla muestra solo lo que esa persona usa.** Antes de publicar, revisá cada elemento: si no la ayuda a decidir o a hacer algo, sacalo.
6. **No pidas marcar lo que siempre pasa.** Si algo ocurre en todos los casos o Work ya lo sabe, no lleva botón ni etapa.
7. **Si dos roles hacen algo parecido, llevá lo que ya le sirve a uno.** Al armar una pantalla, comparala con la del otro rol y proponé juntas las funciones que faltan.
