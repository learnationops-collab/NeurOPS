# Learnation Marketing en Work

> El artifact de claude.ai «Learnation Marketing» corriendo dentro de Work (ADR-W278). Presente: si cambia, se actualiza acá.

## Marketing › Producción (ADR-W622, ADR-W634, ADR-W637)

La reescritura en React, sobre los mismos datos. Entrada: Portal › Marketing › Producción (`/marketing/produccion`, quien tiene `marketing_app`). Al lado del título, un botón pasa a Análisis y desde Análisis a Producción sin volver al Portal (`marketing/CambiarDeMarketing.jsx`). Código: `frontend/src/pages/admin/marketing/produccion/` (`datos/` almacén, modelo y acciones; `tabla/` la lista de creativos; `editor/` la hoja; `grabacion/`, `edicion/`, `publicacion/`; `comun/`). Plan e inventario de LM: `docs/plan_produccion_marketing.md`.

- Estructura de Mario: el dock trae **01 Producción** (Copywriting, Grabación, Edición) y **02 Publicación** (Montaje, Testeo, Escalado, Apagado, Orgánico, Por fuera). La pestaña va en `?s=` y las direcciones viejas (`s=guiones`, `s=publicacion`) siguen abriendo (`pestanaDe`).
- Un creativo se abre en una hoja encima de la tabla (`?c=`): el guion Hook → Body → CTA a la izquierda (desde Edición, las versiones) y el paso siguiente, las propiedades y las capas a la derecha. Se minimiza al dock (por navegador).
- Montaje es un árbol campaña → conjunto → anuncio, guardado en los criterios `campana` y `conjunto` del anuncio, como en LM. Publicar pide confirmación. Lo creado en pausa sigue en Montaje con «Activar N». Una campaña apagada solo se prende desde acá si nació acá y nunca corrió (`creadaAca`, `metaActiva`; el conjunto lleva `enPausa`). El árbol arranca cerrado y el Resumen se abre con su botón.
- Cada conjunto puede tener su propia configuración (`cfg` de su valor en el criterio `conjunto`): destino, presupuesto, público y ubicaciones pisan los de la campaña y el resto se hereda (`cfgDeConjunto`). Se usa al publicar, en lo que falta y en el gasto por día.
- La tabla de creativos se configura con el engranaje (`tabla/Configuracion.jsx`): vista de la hoja, filtros, columnas, orden, grupos, ritmo de lectura, criterios y papelera. Se guarda por navegador.
- Testeo, Escalado y Apagado: gasto y entrega de Meta con agendas y ventas de Work (`publicacion/lecturaMetricas.js`), separado en Workshop y Setting, con período y comparación (`periodos.js`) y filtros. El ojo de un creativo muestra su guion con el costo y la retención de cada pieza (`retencion.js`, estimada por palabras). Apagado junta lo que no corre en Meta.
- Lee las colecciones por revisión cada 4 s (`datos/store.js`) y escribe con las mismas reglas (set/update, criterios con el documento entero, borrado blando).
- Videos a Meta: `app/marketing_app/meta_video.py` (`POST /video`, `GET /video/<ad>`), baja de Drive y sube por partes; el anuncio guarda `videoMeta {id, archivo, foto}`.
- Cruce (`cruce.py`): `GET|POST /palabras` (keywords del Inbox; una nueva se suma a una campaña con flujo), `POST /publicados` (keyword y embudo en `MetaAnuncio`, mapeo `produccion`; campaña de Meta enganchada), `GET /externos` (anuncios de Meta sin contraparte).
- Campos nuevos en `ads`: `destino` (meta | organico), `kw`, `videoMeta`, `origen: meta` (contraparte de uno hecho por fuera). En `creativos`: `kw` (orgánico publicado; lo lee Stories). En el criterio `conjunto`: `kw`.

## Dónde (la página del artifact)

- `/ops/dashboard?step=marketing`, sección «Marketing» del dock de Operaciones. Link a un creativo: `…&c=<id>`.
- Entran las cuentas de `app/marketing_app/acceso.py` (Mario, Marlon, Santi, Kerwin; más `MARKETING_APP_EMAILS`). Quien no es operador ni admin ve solo esta sección.

## Piezas

| Archivo | Qué hace |
|---|---|
| `app/marketing_app/pagina.html` | El HTML del artifact, igual. Cambios: `LINK_BASE` (los links van a Work) y «Volvé a iniciar sesión en Work». Para traer una versión nueva del artifact se reemplaza este archivo y se repiten esos dos cambios. |
| `app/marketing_app/puente.js` | `window.claude.use()` de claude.ai atendido por Work: db, user, sample, assets, downloads, mcp, permissions. |
| `app/marketing_app/rutas.py` | `/api/marketing-app/*` y `/_blob/<id>`. |
| `almacen.py` | Documentos JSON (`marketing_app_docs`): set reemplaza, update fusiona objetos y exige que exista, `rev` por colección. |
| `claude_puente.py` | Learnito: una vuelta de Claude por pedido; el bucle de herramientas lo hace el puente en el navegador. |
| `conectores.py` | Despacha `callTool(servidor, herramienta)`: Meta Ads MCP, Google Drive, Learnation Work. |
| `meta_lectura.py` / `meta_borrador.py` / `meta_graph.py` | Meta por la Graph API, con las respuestas del conector. Crear = en pausa; Publicar = activar; el borrador es el registro `__meta_borradores`. |
| `drive_puente.py` | Drive v3 con la autorización `drive_marketing`; traduce la sintaxis del conector (`title`, `parentId`). |

## Quién más lo lee

- **Marketing › Stories (ADR-W608):** `services/stories_lm.py` lee las piezas de la app «Orgánico» (`creativos` con `app: organico`): nombre, estado, criterios con sus rótulos (`criterios`), el texto de cada story (`bodyBloques`, HTML a texto) y la keyword («Respondé GANAS»). Solo lectura: si LM cambia esos campos, revisar ese archivo.

## Configuración

- `META_ADS_WRITE_TOKEN` (crear y publicar): token del usuario del sistema «Adquisitions» (negocio Mario Bühler Aprendizaje Negocio) con la app **Learnation Ads** (id 1446894360555956, publicada, solo el caso de uso de la API de marketing), sin vencimiento; permisos ads_management, ads_read, business_management, pages_manage_ads, pages_read_engagement, pages_show_list. La cuenta publicitaria (886943269514111) es de Neurocogniciones LLC y Adquisitions la tiene con acceso total. `META_ADS_TOKEN` es el de lectura (app Neurocogniciones, solo ads_read). Una app en modo desarrollo no puede publicar anuncios.
- Drive: conectar la cuenta de Google que tiene las carpetas con el link que muestra la página (vence en 24 h).
- `MARKETING_APP_EMAILS`: mails extra con acceso.

## Lo que falta

- Descartar un borrador de Meta (hoy: borrar en el Administrador).
- La segmentación detallada y los públicos excluidos siguen cargándose a mano en Meta, como en el artifact.
