---
trigger: always_on
---

# Construcción de UI

1. Antes de crear o modificar cualquier pantalla o componente de React, leé y seguí `.agents/skills/ui-builder/SKILL.md`.
2. Usá primero los componentes estándar de `frontend/src/components/standard/`. Si falta algo, se agrega ahí (con test y en el catálogo de la skill), no se copia en la pantalla.
3. Una vista nueva o un rediseño sigue este orden (un ajuste chico no lo necesita):
   a. **Preguntas**: la ronda única de `workflow.md` §1.
   b. **Investigación**, cuando el usuario la pide o el caso de uso es nuevo para nosotros: cómo lo resuelven productos con un caso similar (2 a 4 referencias), qué patrón se repite y cuál conviene acá. Se cuenta en pocas líneas, con los links, antes del mockup.
   c. **Mockup HTML** en `docs/mockups/<tema>/`, abierto con `Start-Process`. Se revisa leyendo el código, no en el navegador. Se construye recién con la aprobación del usuario.
   d. **Ver el producto final**: si el foco de la tarea es el frontend, después de desplegar se abre la pantalla real en una pestaña del navegador y se mira cómo quedó (claro y oscuro, ancho y celular, vacío y con datos). Se mira en el servidor, sin levantar la app en la PC y sin guardar cambios en datos reales. Si no se pudo mirar, se dice.
4. Si cambiás o creás un componente estándar, actualizá el catálogo de la skill en el mismo commit.
