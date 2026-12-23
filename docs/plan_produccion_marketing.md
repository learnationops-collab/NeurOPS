# Marketing › Producción en React (t5, Ventas 17/12)

Plan de la reescritura de Learnation Marketing (`app/marketing_app/pagina.html`, ~34 mil líneas de JS a mano) en React, como sub-área **Producción** de Marketing. Mockup aprobado: `docs/mockups/anuncios/v4.html`.

## Decisiones (Santi, 21/12/2026)

- En el Portal, la tarjeta Marketing abre dos: **Análisis** (lo de hoy: Resumen, Setting, Workshop, Stories, Otras) y **Producción**. La tarjeta «Learnation Marketing» se va.
- Producción usa el dock: 01 Guiones · 02 Grabación · 03 Edición · 04 Publicación.
- No se separa orgánico de pago al crear: el destino (anuncio en Meta u orgánico) se elige en Publicación.
- Todo en React de una, no el iframe. La sección actual no funciona y Mario no la usa (en Work, sin cambios desde el 04/12).
- Los dashboards de LM (producción, editores) quedan para después.

## Cambio de estructura (23/12/2026, ADR-W634)

Mario pidió recuperar su diseño. La interfaz vuelve a la estructura de Learnation Marketing con la tipografía, el tema y los componentes de Work: dos etapas en el dock (01 Producción · 02 Publicación) con pestañas, tabla de creativos, hoja con el guion de punta a punta y Montaje como árbol. Mockup aprobado: `docs/mockups/produccion-mario/v1.html`. Reemplaza al dock de cuatro secciones de abajo; los datos y las reglas de cada etapa no cambian.

## Datos que se reusan (sin migración)

`marketing_app_docs` por colección: `creativos`, `piezas`, `ads`, `criterios`, `historia`, `__meta_borradores`. API existente: `/api/marketing-app/db/doc` (GET/PUT=set/PATCH=update con fusión/DELETE), `/db/col?path=&rev=` (lista con revisión), `/mcp` (`{server, tool, input}` → Meta Ads MCP, Google Drive, Learnation Work), `/claude`. Acceso: `app/marketing_app/acceso.py`.

- Ids: prefijo + `Date.now().toString(36)` + 4 al azar (`c` creativo, `p` pieza, `a` ad). `orden`: último + 1000; reordenar = punto medio.
- Borrado blando `{borrado: ISO}`; restaurar `{borrado: null}`.
- Criterios en el objeto: `criterios[critId] = valId` o lista si es múltiple; se escriben con `set` del doc entero (para que una clave borrada no vuelva al fusionar).

## Guiones (estados idea · redaccion · optimizacion)

- Lista: tabla con búsqueda (nombre, body, piezas, criterios), filtros por criterio (O dentro, Y entre), orden (manual/nombre/estado/duración/versiones/anuncios/criterio), agrupar por criterio o editor, reordenar a mano, selección múltiple (estado, característica, duplicar, borrar).
- Nuevo: `{nombre:'', criterios:{}, body:'', estado, app, referencia:'', bodyGrabado:false, orden, creado}`.
- Editor: Hook → Body → CTA; con `cortes` (índices de bloque) el body se parte en tramos, cada CTA tiene `tramo`; recorridos con `pares['tramo:r']`.
  - Piezas: `{creativoId, tipo:'hook'|'cta', texto, criterios, orden, grabado, tramo, acting, post, vars:[{k,v}]}`.
  - Body en el creativo: `bodyBloques[]`, `body` (unidos con \n\n), `bodyEstructura[]` (rol de cada bloque, `@estructura`), `bodyActing[]`, `bodyPost[]`, `bodyCriterios`.
  - Capas: Guion · Acting · Edición · Todo.
  - Variables según el hook: `{n}` en body/CTA, valor por hook en `vars`.
  - Panel: nombre, estado, «Pasar a», duración, editor, notas, criterios, referencia, entrega, fecha.
  - Duplicar (copia piezas con ids nuevos, «(copia)», estado redacción), copiar al portapapeles, PDF, traer piezas/body de otro creativo, papelera.
- `historia/<cid>`: hasta 30 fotos `{t,n,b,e,a,p,c,h,k}`, cada 90 s al escribir y antes de cortar/borrar/reordenar; restaurar.
- Pasar de estado escribe solo `{estado}`.
- Criterios (`criterios/<id>`): `{nombre, icono, color, orden, varios?, valores:[{id,label,...}], vOcultos, vRetoques, ordenValores}`; los `@...` son configuración (`@estructura`, `@nomenclatura`, `@salas`).

## Grabación (grabar → subir)

- Tomas en orden: hooks, tramos del body con sus CTA.
- Teleprompter: una página por bloque (repite por hook si hay variables), nota de actuación, tamaño de letra, cronómetro, teclado; arranca en la primera sin grabar.
- Marcas: `bloquesGrabados`, `bodyGrabado`, `piezas.grabado`, `varsGrabadas`.
- «Ya está grabado» → `{grPaso:'subir', grFechas}`; «Material subido» → `{edPaso:'editar', estado:'edicion'}` (no sube nada). `entrega` = link de la carpeta.
- Editor: texto libre en `creativos.editor` (nombres ya usados), color y sigla.

## Edición (editar → revisar → subir)

- Rondas `edRondas[{ini, fin, ed, corr, fb:{texto, loom, t}}]`; volver a editar pide corrección (texto o Loom).
- Presentar: carpeta de Drive → asigna un video a cada combinación hook×CTA (`clave = hookId--ctaId-ctaId`) → `linksCombo[clave] = {u, n, id}`. El renombre en Drive hoy es a mano.
- Revisión por versión: `revVer[clave] = {e:'ok'|'mal', n, loom, doc, u, t}`; vale si `u` es el video actual.
- Subir: estado `montaje` (o `porpublicar` si es orgánico); los ads del creativo pasan a montaje.
- Drive (`drive_puente.py`): search_files, get_file_metadata, create_file (carpetas), copy_file, update_file.

## Publicación (nuevo)

- Anuncio en Meta: elegir anuncios de Montaje → campaña (cfg guardada en el valor del criterio `campana`) → conjuntos (uno por creativo o por anuncio) → revisar → crear en pausa / publicar.
  - Payloads `entradaCampana/Conjunto/Anuncio` (pagina.html 22029–22090), herramientas `ads_create_campaign`, `ads_create_ad_set`, `ads_create_ad`, `ads_activate_entity`, `ads_update_entity` (meta_borrador.py).
  - Nombres en Meta: `NOM_DEF`/`NOM_SEGS` (15324–15561), segmentos unidos con « | ».
  - Al crear: `metaId` en ads y en los valores de campaña/conjunto; al publicar, montaje → testeo y `metaActiva`.
- **Nuevo en backend:** subir el video de Drive a Meta (`/act_<id>/advideos` con el archivo), en vez de buscarlo por título.
- Orgánico: formato, día (`fecha`), keyword; descargar el video; marcar `publicado`.

## Cruce con el resto de Work (Santi, 21/12/2026)

Hoy la campaña, la keyword y el embudo se nombran en tres lados y se enganchan adivinando: de 784 anuncios leídos de Meta, 425 no tienen keyword (12 de los 49 activos). Los 47 que publicó LM sí cruzan por su id de Meta.

- **Keywords: se definen en Producción.** Un conjunto (ad set) elige sus keywords o crea una nueva ahí mismo. Se guardan donde ya las lee el bot del Inbox (`AutCampana` / `AutCampanaPalabra`, `clave_de_palabra`), así nada deja de responder. Si la keyword no tiene flujo, Producción lo avisa.
- **Al publicar** Work ya sabe la keyword, el embudo y la campaña: los escribe en `MetaAnuncio` (`clave`, `embudo`, mapeo propio, sin adivinar) y engancha la campaña de Meta a la de marketing (`AutCampanaMeta`).
- **Anuncios hechos por fuera** (en el Administrador de anuncios): se detectan (los `MetaAnuncio` sin contraparte en Producción) y se sugieren para crear su contraparte en Work.
- **Análisis** solo lee; gana el rendimiento por creativo, hook y CTA (cada anuncio sabe de qué video salió).
- **Orgánico**: la story guarda su keyword elegida, no la del texto.
- **Para después:** prender y apagar anuncios desde Análisis; los flujos pasan a ser una herramienta; el chat pasa a ser una herramienta del setter (decisión futura).
- Mario hoy trabaja en su artifact de claude.ai y con la consola de Claude Code; en Work «falla todo». Sus datos del artifact no están en Work (los de Work son del 04/12).
