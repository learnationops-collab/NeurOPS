# Auditoría de roles, vistas, dock y herramientas

28/12/2026 · Etapa 1: mapa, accesos y uso. Hecha sobre `origin/main` (034909fc0) y producción en solo lectura.

## Cómo se midió

- **Work no tiene contadores de navegación.** No hay tabla ni evento de visitas por sección; lo más parecido (`guias_eventos`, `setter_actividad`) mide otra cosa.
- El uso sale de los logs HTTP de Railway, del 14 al 28/12: 195 deploys, 336 horas. Cada vista se reconoce por el pedido que solo ella hace al servidor.
- Límites: no dice qué persona entró, no distingue todas las pestañas, y son dos semanas con Navidad en el medio. «0 usos» quiere decir 0 en ese período.
- Las rutas viejas aparecen abiertas unas 32 veces, siempre todas en el mismo segundo y desde redes distintas: es un escáner automático, no el equipo. No se cuentan.
- Las conclusiones de interfaz y temas salen de leer el código. Ninguna pantalla se miró todavía en el navegador.

## 1. Roles

11 roles definidos, 13 cuentas activas.

| Rol | Quién lo tiene (principal / adicional) | Entra a |
|---|---|---|
| closer | Andrés Aguilar / Marlon, Mario, Santiago | `/closer/deck` |
| setter | Elias, Paula, meta_reviewer (cuenta de la App Review) | `/setter/deck` |
| triage | Dari | `/triage/deck` |
| director_comercial | Marlon / Mario, Santiago | `/admin/comercial` |
| operator | Mario, Santiago | `/ops/dashboard` |
| admin | nadie / Mario | `/ops/dashboard` |
| director_marketing | «Director de Marketing» (cuenta genérica) / Marlon, Mario | `/marketing` |
| hiring | Mario Hire / Mario | `/admin/hiring` |
| hiring_closers | nadie / Marlon, Dari | `/admin/hiring` |
| fulfillment | Andrés País, Belén, Mario (cuenta aparte) / Marlon, Santiago, Dari, Andrés Aguilar | sin pantalla |
| workshop | **nadie** | `/marketing` |

## 2. Qué ve cada rol en su dock

| Rol | Secciones |
|---|---|
| closer | Reportes, Seguir, Diario, Dashboard, Mi cartera (Auditoría, si Operaciones la activa) |
| triage | Confirmar, Conversaciones, Reportes, Seguir, Diario. Ocultas de fábrica: Abandonos, Métricas, Dashboard, Mi cartera |
| setter | Mis agendas, Conversaciones, Embudos, Reporte, Dashboard, Revisar, Compartidos |
| director_comercial | Analizar, Revisar, Planificador, Reportar |
| operator / admin | Equipo, Soporte, Datos, Registros, Formularios, Reuniones (y Marketing, por correo autorizado) |
| director_marketing | Resumen, Setting, Workshop, Stories, Otras |
| hiring | Inbox, Analyze, Winners, Stats, Forms |

Por el Portal, según el rol: Inbox (Embudos, Campañas, Conversaciones, Confirmaciones), Thalamus (Forms, Team, Eventos, Hours, Agendas, Stats), Workshop, Finances (Dashboard, Conciliación, Payroll, Profit), Producción, Cash Protocol y Cortex. Chats está en todos los docks.

## 3. Herramientas por rol

| Herramienta | closer | setter | triage | dir. comercial | dir. marketing | operator / admin | workshop | Usos en 14 días |
|---|---|---|---|---|---|---|---|---|
| Buscar lead | sí | sí | sí | sí | | sí | | 144 |
| Turnos | sí | sí | sí | sí | | sí | | 21 |
| Mi sueldo | sí | sí | | sí | | sí | | **0** |
| Broadcast de WhatsApp | | | sí | | sí | sí | sí | 15 |
| Workshop de la semana | | | sí | | sí | sí | | a diario |
| Nuevo taller | | | sí | | sí | sí | sí | sin medir |
| Funnel del taller, Conexión con Meta, Etiquetar, UTMs | | | | | sí | sí | | Conexión con Meta 0; UTMs, el último guardado es del 18/05 |
| Integraciones | | | | | | sí | | 0 |
| Reuniones | todos | | | | | | | **0** |
| Leadership | todos | | | | | | | sin medir |
| Pedido a los devs | todos menos triage | | | | | | | 0 |

Buscar lead y Turnos son un máximo: otras pantallas usan el mismo pedido.

hiring, hiring_closers y fulfillment solo reciben las de «todos».

## 4. Vistas que no se alcanzan desde ningún dock en uso

Hay dos docks: el propio de cada espacio y el viejo (`useDockNavigation.js`), que solo aparece dentro de las pantallas viejas. Lo que está solo en el viejo no tiene puerta de entrada: hay que escribir la URL.

| Vista | Rol | Usos | Qué la reemplaza |
|---|---|---|---|
| `/admin/ventas` | dir. comercial, admin | 0 | Dashboard comercial |
| `/closer/dashboard` | closer, admin | 0 | Dashboard del mazo |
| `/closer/mis-datos` | closer | 0 | Dashboard del mazo |
| `/closer/appointments/new` | closer | 0 | «Nueva agenda» del mazo |
| `/triage/confirmaciones` | triage | 0 | Confirmar |
| `/triage/agendas` | triage | 0 | Confirmar y Mi cartera |
| `/triage/formularios` | triage | 0 | Formularios de Operaciones (0 usos también) |
| `/unattributed-leads` | closer, setter, admin | 0 | Sin reemplazo claro |
| `/admin/todos`, `/admin/otras`, `/admin/marketing` | dir. marketing, admin | 0 | Marketing |
| `/admin/workshops` | dir. marketing, admin | unas 5 aperturas | Marketing › Workshop, a medias |
| `/copiloto`, `/ui` | varios | 0 | Learnito en ventana; `/ui` es el catálogo interno |

**Marketing › Stories para dirección comercial** tiene permiso y pantalla, pero su único acceso está en el dock viejo. Marlon llega solo si cambia al rol de marketing.

## 5. Errores encontrados

1. **La tarjeta «Fulfillment» del Portal lleva al login.** El rol no tiene pantalla en `roleLanding.js`, así que la tarjeta cambia el rol y manda a `/login`. La ven Marlon, Santiago, Dari y Andrés Aguilar. Visto en el código, sin probar con un clic.
2. ~~La guía «Workshop de la semana y la extensión» no le llega a nadie.~~ No era un error: está archivada desde el 26/12 y la reemplaza «La clase de cada semana, de punta a punta», que es para triage.
3. **Learnito dice «próximamente» en Cortex**, pero está activo en el menú de todas las pantallas.
4. **Conflictos: 6 casos abiertos y nadie abrió la vista** en 14 días. El último se cargó el 27/10.
5. **Talent: nadie lo abrió en 14 días** y entraron 131 postulaciones de closer en los últimos 30.

## 6. Secciones con poco o ningún uso, aunque están en el dock

| Sección | Rol | Usos en 14 días |
|---|---|---|
| Planificador | dir. comercial | 0 |
| Reportar (y su Historial) | dir. comercial | 0; la tabla de reportes está vacía desde siempre |
| Soporte › Reportes de bugs | operador | 0 |
| Datos › Ventas por revisar, Soporte › Alias | operador | 0 |
| Reuniones | operador | 0 |
| Formularios | operador | 0 |
| Compartidos | setter | 1 |
| Stories | dir. marketing | 3 |
| Setting › Change | dir. marketing | 0 |
| Variabilidad | dir. comercial, closer, setter | 7 |
| Finances | dir. comercial con permiso | 2 días |

Lo que más se usa: Conversaciones, el mazo de closer y triage, Workshop de la semana, Diario y Mis agendas.

## 7. Redundancias e inconsistencias

- **Marketing está hecho dos veces**: el unificado y las cuatro pantallas viejas (`todos`, `otras`, `marketing`, `workshops`). Iban a convivir hasta aprobar cada sección.
- **Las conversaciones tienen tres puertas**: `/inbox`, el dock del setter y el del triage. Confirmar también está en el mazo del triage y en el Inbox.
- **Workshop tiene cuatro**: `/workshop`, la herramienta «Workshop de la semana», Marketing › Workshop y `/admin/workshops`.
- **La misma cosa con otro nombre**: el cierre del día es «Diario» (closer, triage), «Reporte» (setter) y «Reportar» (dirección). «Reportes», en el closer, son las llamadas. Los números son «Dashboard» o «Analizar».
- **Idiomas mezclados** dentro del mismo dock: Thalamus (Forms, Team, Eventos, Hours), Talent (Analyze, Winners) y Marketing (Resumen, Analysis, Change).
- **17 pantallas usan el cartel de confirmación del navegador** en vez del componente propio.

## 8. Temas

- Las pantallas nuevas (setter, comercial, Marketing, Thalamus, Inbox, Workshop, Cash Protocol) casi no tienen colores fijos.
- El problema está en las viejas. Colores escritos a mano en clases: `/admin/ventas` 651, Operaciones 190, mazo closer/triage 131, `/triage/agendas` 124, Formularios 84, `/triage/confirmaciones` 73, Talent 67, `/unattributed-leads` 51. Una capa traduce la mayoría al tema.
- **91 clases no tienen traducción (256 usos)**. La más repetida, `border-slate-850` (74), y otras como `text-slate-450` no son tonos de Tailwind.
- Talent (205) y Producción (166) son las que más colores hexadecimales tienen en el código.

## 9. Código

- Unos 85 archivos (cerca de 16.400 líneas) no los importa nadie: `pages/legacy`, el reporte viejo del setter, `AdminDashboard`, `sales_admin`, las postulaciones viejas, el Payroll viejo. Hay que confirmar cada uno antes de borrarlo.
- `/admin/ventas` arrastra unas 10.700 líneas que no usa ninguna otra vista de las medidas.
- 29 archivos pasan las 500 líneas; el mayor es `CloserWorkflowPage.jsx` (2.790).

## 10. Orden propuesto

1. **Arreglar** (hecho el 28/12, ADR-W686): tarjeta Fulfillment, Learnito en Cortex, acceso a Stories.
2. **Contador de navegación** (hecho el 28/12, ADR-W686): sección y herramienta por día y rol, sin persona. Planificador y Reportar pasaron a Herramientas.
3. **Retirar** las vistas de la sección 4 con reemplazo, el dock viejo y el código sin uso. Las rutas quedan redirigiendo.
4. **Decidir** las secciones de la 6: se sacan del dock, se funden con otra o se explican al equipo.
5. **Mirar en el navegador** rol por rol, en claro y oscuro, ancho y celular, y unificar nombres.

## 11. Etapa 2: comparación de las pantallas viejas con su reemplazo (28/12/2026, ADR-W687)

| Pantalla vieja | Resultado |
|---|---|
| `/closer/dashboard`, `/closer/mis-datos`, `/closer/appointments/new` | Retiradas: todo está en el mazo; los cupos se cargan en Diario |
| `/triage/confirmaciones` | Retirada: Confirmar hace lo mismo |
| `/triage/agendas`, `/triage/formularios` | Retiradas; el registro completo y los formularios quedan en Operaciones |
| `/admin/otras` | Retirada: Marketing › Otras |
| `/admin/todos` | **Queda.** «Dirección» y «Programas y segmentos» solo existen ahí |
| `/admin/marketing` | **Queda.** «Demora a la agenda» solo existe ahí; el resto está en Marketing y en Herramientas |
| `/admin/ventas` | **Queda.** El historial de reportes de todo el equipo (ver, corregir los de setters, reenviar a Discord, borrar), «Clientes nuevos» y «Rend. conversacional» no tienen lugar en el dashboard comercial |
| `/admin/workshops`, `/unattributed-leads` | Quedan: la primera se usa y la segunda no tiene reemplazo |

## 12. Etapa 3: código muerto (28/12/2026)

- **Método:** se siguen los imports desde `main.jsx`, sin contar los que se importan y no se usan. Se contrasta con el empaquetador (esbuild) antes y después de borrar.
- **Frontend:** 120 archivos y unas 25.000 líneas menos. Quedan sin importar solo los datos de ejemplo que usan pruebas vivas y las herramientas de temas.
- **Backend:** 156 rutas internas menos y los servicios que solo ellas usaban (unas 8.500 líneas de `app/`). Cada una se comprobó de dos formas: ninguna pantalla la llama (comparando la ruta completa) y, las que no llevan un id, tuvieron 0 pedidos en los registros del servidor del 14 al 28/12. Después se controló al revés: toda llamada del frontend sigue teniendo su ruta.
- **No se tocó:** lo que llaman otros sistemas (Academia, Leadership, n8n, crons, landings, Google, extensión) ni lo que está en construcción (workshops, chat, tablas). Las tablas del Playbook viejo quedan con sus datos.

## 13. Etapa 4: las cuatro pantallas viejas (28/12/2026, ADR-W692)

Las que la sección 11 dejaba porque tenían algo propio. Lo suyo se mudó y las rutas redirigen.

| Pantalla vieja | Dónde quedó |
|---|---|
| `/admin/todos` | «Programas y segmentos» en Marketing › Resumen. «Dirección» se retiró |
| `/admin/marketing` | «Del lead a la agenda» en Marketing › Setting › Dashboard |
| `/admin/ventas` | Reportes del equipo en Reportar › Historial › Equipo; clientes nuevos en Clientes, chip «Nuevos en el período». «Rend. conversacional» se retiró |
| `/unattributed-leads` | Conflictos, tipo «Sin anuncio». Con la regla actual de Marketing quedaba 1 venta por resolver, no 12 |

`/admin/workshops` se mantiene. Las menciones a estas cuatro en las secciones anteriores cuentan cómo estaba antes.

## 14. Etapa 5: scripts y estilos sin uso (29/12/2026)

- **Scripts:** de 39 quedan 13. Se borraron los que se corrieron una sola vez (cargas iniciales, fusiones de personas, vínculos con la Academia, reglas de reparto ya aplicadas). Varios eran un riesgo: volver a correr `segmentacion_alfa.py` o `segmentos_formulario.py` pisaba las reglas de reparto vigentes. Todos siguen en el historial de git.
- **Quedan:** validar datos (3), segmentos (`ajuste_segmentos`, `backfill_segmentos`), origen de ventas (`backfill_origenes`), talleres (`resync_workshop_events`), flujos de inactividad, personas repetidas (`fusionar_personas` y su índice), copia a staging (`actualizar_db`, `normalizar_closers`) y la auditoría de contraseñas.
- **Backend:** salen las funciones que solo usaban esos scripts (agrupar pagos viejos en ventas y marcar asistencias por venta).
- **Estilos:** 709 clases que ningún archivo nombra, en 38 hojas (unas 2.800 líneas). Las más cargadas eran `index.css` (1.000), `workshop-intel.css` (500) y `thalamus.css` (240).
- **Cómo se comprobó:** una clase se borra solo si no aparece en el frontend ni en el backend y no se puede armar juntando pedazos (`base--${estado}`). Las 260 dudosas quedaron.
- **No se tocó:** `temas/tailwind.css`, `standard.css` y `learnation-ds.css`: son catálogos, tienen variantes listas para usar aunque hoy nadie las pida.

## 15. Etapa 6: el panel técnico de Operaciones (29/12/2026, ADR-W704)

- **Se fue:** Operaciones Críticas (vaciar tablas, archivar citas a mano, 2Chat, importar CSV), Auditoría de Leads con su pantalla del mazo, Bloqueo del Reporte y las tablas crudas de leads, pagos, agendas y preguntas.
- **Queda:** Soporte con Bugs y Alias (la Bitácora, que solo leía junio, se retiró después); Datos con «Programas y cobros», Ventas para revisar y Respaldo.
- **Los carteles del navegador** (sección 7) ya no existen: confirmar es `confirmDialog`, del catálogo.
- **Encontrado, sin tocar:** el precio de los programas y las comisiones de los métodos de pago no los usa ningún cálculo; hay 193 ventas para revisar.

## 16. Etapa 7: los nombres del dock (30/12/2026, ADR-W706)

La misma sección se llama igual en todos los roles, y en español salvo lo que el equipo ya usa en inglés. La lista completa está en ADR-W706. Las secciones anteriores usan los nombres de antes.

## 17. Etapa 8: temas y código colgado del mazo (30/12/2026)

- **Temas (sección 8):** quedaban 29 clases sin traducción de las 91; ahora 0. De las 927 reglas que traducen colores, unas 660 eran de clases que ya no existen: se podaron.
- **Mazo del closer:** los carteles de motivo, seguimiento y celebración no tenían quién los abriera desde que todo pasó a la ficha. `CloserWorkflowPage.jsx` baja de 2.592 a unas 2.110 líneas.
- **Servidor:** diez rutas menos: editar, leer y procesar una agenda desde el mazo, guardar una tarjeta, enviar el reporte viejo, corregir una venta desde el mazo, lista del equipo, plan de cuotas por agenda, programar seguimiento y «No cerradas». La ficha y el Reporte tienen las suyas.
- **Se queda:** «Cuotas por vencer» (`step=seguimientos&cobros=1`), que se abre desde Sales Maximization: marcar cobrable, pedir novedades y ver lo que vence no están en otro lado.
- **Contador de navegación:** tiene datos desde el 28/12. Es poco para decidir qué secciones sacar; conviene mirarlo a mediados de enero.
- **Colores con transparencia (arreglado después):** `bg-primary/20` y similares no pintaban nada, en unos 110 usos de 25 archivos. Ahora `tailwind.config.cjs` los mezcla con el color del tema; los colores sin transparencia no cambian.
- **Página de reservas vieja (ADR-W714):** `/book/…` no recibía reservas desde febrero. Se retiró y sus links abren Thalamus.
