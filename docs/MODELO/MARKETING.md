# Marketing y segmentos — modelo vigente

Cómo se cuenta hoy cada cifra de Marketing (Setting, Workshop, Todos) y cómo se parte por segmento A/B/C/D. Las decisiones que llevaron a esto, en [DECISIONS.md](../DECISIONS.md) (ADR-W015, ADR-W019, ADR-W020, ADR-W021, ADR-W035 y ADR-W037). Código principal: `app/services/anuncios_service.py`, `fuentes_service.py`, `fuentes_registros_service.py`, `segmentos_*.py`; pantallas en `frontend/src/pages/admin/marketing/`.

## Lead, gasto y venta: una sola definición (ADR-W037)

**Entrada de Setting (ADR-W464, `entradas_setting_service.py`):** el día es el de Argentina (como el reporte del setter), no UTC; las entradas que abre una campaña orgánica del Inbox (historias) no cuentan como Setting ni salen en Entrantes, y en el reporte del setter esas conversaciones van a Inbound; la marca «No lead» del Inbox descalifica. Así el % de cualificación de Marketing y el del reporte del setter salen de la misma base. Desde ADR-W465 el reporte del setter también toma de acá la calificación de cada conversación (`calificacion_de_contactos`): cualificado es lo mismo en los dos.

Las cuentas viven en `app/services/marketing_formulas.py` (`FORMULAS`); `anuncios_service.metricas`, `fuentes_service.metricas_de_fuente` y la pantalla (`anuncios/formulas.js`, que lee `tablero.formulas`) usan la misma. Cada pestaña dice con un ícono (`MarcaDeBase`) qué cuenta:

| Cifra | Qué es | Dónde se ve |
|---|---|---|
| **Lead de Setting** | entrada de una persona por una palabra clave, una vez por palabra, con su primera interacción en el período (`entradas_del_periodo`). 2.453 en 29/09–28/10 | Palabras clave, Todos, Entrantes (KPI «Entrantes»; la columna «Leads» dice cuánto aporta cada persona y las personas con actividad son 2.402) |
| **Lead de Workshop** | clic al grupo de WhatsApp desde las landings (325 en el mismo período) | Todos, Workshop › Anuncios de Meta |
| **Leads de Meta** | columna «Leads» de Meta (607 de Workshop): inscripciones a la landing. Es el lead de Workshop › Resumen y de cada taller; `leads_meta` y `cpl_meta` en la fuente | Workshop › Resumen y talleres |
| **Gasto** | gasto de Meta de los anuncios del embudo (`MetaAnuncio.embudo`): Setting $3.352, Workshop $821, Contratación $110 = Meta Ads $4.284 | Todos › Gasto en Meta y Meta Ads (total), tarjeta y tabla de Setting (embudo `setting`: la tabla ya no suma anuncios de otro embudo que lleven una palabra clave en el nombre) |
| **Inversión de un taller** | gasto de los anuncios de Workshop del día siguiente al taller anterior hasta el taller (`workshop_meta_service.ventanas`); 3 talleres del período = $796 contra los $821 del embudo en el período | Workshop › Resumen y talleres |
| **Venta** | pago de venta nueva (completo o split): una persona con dos pagos suma dos | Costo por venta, Ventas, ticket |
| **Compradores** (`clientes_nuevos`) | personas distintas con una venta nueva | CAC = gasto ÷ compradores |
| **Ingreso por venta** | New Cash ÷ pagos de venta nueva (el `ticket` de Segmentos) | tarjeta New Cash, Todos, tabla (columna) |

Con esto: ROAS New Cash = ingreso por venta ÷ costo por venta. Lo que sigue midiendo cosas distintas y lo dice un ícono: lead de Setting (entradas) contra lead de Workshop (clics) contra Leads de Meta; y la inversión por taller contra el gasto del período (ver «Dos ROAS Total»).

## Las dos fuentes

Cada fuente (Setting, Workshop) trae las mismas cifras para poder compararlas (`fuentes_service.resumen`):

| Cifra | Setting | Workshop |
|---|---|---|
| Leads | personas que escribieron una palabra clave de ManyChat (`anuncios_service.entradas_del_periodo`, sin las palabras archivadas) | clics al grupo de WhatsApp desde las landings de sus anuncios |
| Agendas | personas con `FinancialAgenda` creada en el período, una por persona (`conteo_agendas_service.personas`, base alta) | igual |
| Show up | asistió a alguna de sus agendas; % = asistieron ÷ citas con resultado | igual |
| Ventas / New Cash | pagos de venta nueva (completo o split) del período | igual |
| Cash total | todo lo cobrado del período de los clientes de la fuente (cuotas, upsells, renovaciones) | igual |
| Cobrado de ventas anteriores | la parte del Cash total de clientes que no compraron nada nuevo en el período (`cash_anterior`, lista propia) | igual |
| Gasto | Meta Ads de los anuncios del embudo | igual |
| Compradores / CAC / Ingreso por venta | personas con venta nueva; gasto ÷ compradores; New Cash ÷ pagos | igual |

Cada cifra abre la lista de lo que la suma (`fuentes_registros_service.registros`, `VerRegistros`): la lista sale del mismo código que la cifra.

**ROAS Total y ventas anteriores.** `cash_total` incluye cobros de ventas de períodos anteriores (cuotas, señas, upsells y renovaciones de clientes que no compraron nada nuevo en el período); esa parte es `cash_anterior` (`fuentes_service.clientes_nuevos` decide quién cuenta como «nuevo»; la lista dice «de una venta anterior» con la misma regla). Las tarjetas Cash total y ROAS Total lo muestran. Ejemplo, Workshop 01–28/10: $4.143 de Cash total = $1.500 del período + $2.643 de ventas anteriores, y por eso ROAS Total 6,05x contra ROAS New Cash 1,02x. Con un segmento elegido no se parte (`None`).

**«De dónde vino lo cobrado»** (Rendimiento › Setting) sale de estas mismas fuentes: Setting + Workshop + Otras suman el total cobrado del período, y cada fila abre su lista de «Cash total». No usa la procedencia por tipo de pago de Finanzas (ahí los upsells y renovaciones van a «Fulfillment»), que sigue siendo la de Revisar › Ventas (faceta «Fuente») y la de Finanzas: ahí Workshop no coincide con el Cash total de Marketing por esa razón.

**Dos «ROAS Total» de Workshop** (ADR-W033, ADR-W035). Son cuentas distintas y cada tarjeta lo dice con un ícono de base (`MarcaDeBase`):

| | Todos / Marketing (ícono calendario) | Workshop › Resumen (ícono taller) |
|---|---|---|
| Numerador | todo lo cobrado en el período de los clientes de Workshop (`cash_total`, con cuotas, señas y upsells de ventas anteriores) | lo que trajo la cohorte de los talleres elegidos: sus ventas nuevas, señas y todas las cuotas, renovaciones y upsells de esos clientes hasta hoy (`cash_collected`, ADR-W136) |
| Denominador | gasto de Meta del período | inversión de esos talleres (ventana: desde el día siguiente al taller anterior) |
| Lista | `cash_total` (y `cash_anterior` para la parte de ventas anteriores) | `cash_total` de `workshop_registros_service` |

**Cash total de un taller = New Cash + señas** (ADR-W035): `cash_collected` suma las ventas nuevas, las señas y las primeras cuotas que `ticket_service` le suma a cada venta (menos de un mes); `cash_ventas` (New Cash) son las ventas nuevas y esas mismas cuotas. Desde el 13/11/2026 (ADR-W136) `cash_collected` suma además todas las cuotas, renovaciones y upsells que pagan después quienes compraron o dejaron seña en el taller (desde su agenda), aunque lleguen meses más tarde: cada pago cuenta para el taller del que salió el cliente. Una cuota nueva recalcula también el taller de la agenda de esa persona (`workshop_live_sync`). La tabla de talleres muestra las dos caras: ROAS New Cash y ROAS Total. Por eso el ROAS Total de un taller nunca es menor que su ROAS New Cash. Los talleres guardan las dos cifras como columnas (`workshop_events.cash_collected` / `cash_ventas`): al cambiar la cuenta se recalculan con `scripts/resync_workshop_events.py`.

**Los dos ROAS** (Kerwin, 29/10/2026): el ROAS Total de Todos es la caja del mes (todo lo cobrado en el período de clientes de Workshop ÷ gasto de Meta del período, incluidos cobros de ventas anteriores); el ROAS de cada taller compara el gasto del taller con lo que cobraron sus propias agendas. Son cuentas distintas y no hay puente entre ellas: se probó (ADR-W038, W031) y se retiró (ADR-W040).

## Segmentos A/B/C/D

El segmento de un lead lo calcula y guarda Thalamus (`segmento_service`, columnas `segmento*` de `clients` y `appointments`; plan en [plan_segmentos_triage.md](../plan_segmentos_triage.md)). Los tableros solo lo **leen**, con una regla única (`segmentos_lectura.py`):

1. el de la agenda más reciente de la persona que lo tenga;
2. si no, el de su cliente (último formulario);
3. si no, **«sin segmento»**: las agendas del flujo viejo (Calendly/n8n) que nunca pasaron por Thalamus y quienes no llenaron el formulario.

«Sin segmento» es un grupo más: A, B, C, D y «sin segmento» suman siempre el total.

### Marketing › Todos › Segmentos

`segmentos_marketing_service.hechos` arma, para un período, los **hechos** de la vista: cada agenda (base alta, `conteo_agendas_service.personas`), cada cobro (`fuentes_service._cobros_para_sumar`) y cada lead de Setting (`anuncios_service.entradas_del_periodo`), con su segmento, su fuente, su origen y su closer. Todo lo demás son cuentas sobre esos hechos con `PERTENECE` (una sola definición de qué suma cada cifra): la celda, la comparación y la lista que se abre al tocarla, así que la lista suma exacto la celda (comprobado: 112 celdas de los cuatro cortes contra su lista, 0 diferencias). Se recuerdan 45 s por período.

- **Endpoint:** `GET /api/marketing/anuncios/segmentos?desde&hasta&corte&fuentes&segmento&comparar[&comparar_desde&comparar_hasta]` → `{corte, cortes, fuentes, segmentos, cuentas, grupos: [{key, label, filas (una por segmento), total}], comparacion}`. Ya no viaja en el tablero (`?segmentos=1` se quitó).
- **Corte («Agrupar por»):** `fuente` (Setting, Workshop y **Otras**), `origen`, `closer` o `ninguno` (todo junto). Origen = el setter (Setting), VSL / Momentum / Referido… (Otras) o «Workshop» (uno solo, en vivo y grabación juntos: `conteo_agendas_service.origen_de_agenda`). El origen de un cobro es el detalle de su procedencia. Los grupos de un corte suman el total; los segmentos de cada grupo, también.
- **Leads:** solo Setting. Un lead no tiene closer: en el corte por closer no hay leads (`None`, «—»). Si un grupo mezcla fuentes, tampoco. Workshop va con sus clics en el total y `None` por segmento.
- **Comparación (VS):** mismo cálculo sobre otro período (`prev`, `month`, `year` o fechas libres, con `ComercialService.rango_comparado`, las del VS de Analizar). Cada fila y total trae `previo` y `delta {abs, pct}` (`segmentos_cortes`), también las tasas (en puntos). Un grupo que solo existe en uno de los dos períodos sale igual.
- **Filtro de segmento:** lo aplica el backend (también el total y los `delta`); `cuentas` trae las agendas de todos los segmentos para los botones.
- **Listas:** `GET /api/marketing/anuncios/registros?segmento=…&metrica=&corte=&grupo=&fuentes=` (o `fuente=` / `origen=` de las vistas de siempre), con columnas de segmento y fuente, y closer en los cobros.
- **Leads de Workshop no se parten** y esta vista **no tiene gasto por segmento**. El CAC y el ROAS de Setting por segmento viven en «Programas y segmentos» (abajo), con el gasto repartido por agendas (decisión 839, ADR-W177).
- Pantalla: vista «Segmentos» de Todos (`todos/SegmentosVista.jsx`): pestañas de fuente (Todos, Setting, Workshop, Otras), «Agrupar por», «Ver como» (una tabla por grupo o el **cruce** grupo × segmento de una cifra, ordenable), VS, filtro de segmento y columnas. Todo se recuerda por usuario (`mk_segmentos_fuente`; el filtro y el VS en la URL: `segmento`, `vs`, `vd`, `vh`).

### El filtro de segmento en el resto de Marketing

`GET /api/marketing/anuncios?segmento=A,B` acota las cifras de las fuentes con `segmentos_marketing_service.acotar_fuentes` (la misma matriz, siempre por fecha de alta): Setting, Workshop y Otras (con sus orígenes). **Sin gasto por segmento**: el gasto, los costos y el ROAS quedan en `None` («—»), los leads de Workshop (clics) también, y la serie por día queda vacía. Lo usan Todos › Resumen y Métrica por métrica y Otras, con su filtro en la URL (`segmento=`, recordado con el período). **No admiten el filtro** y lo dicen en pantalla: Todos › Gasto en Meta (el gasto no conoce al lead) y la tabla de palabras clave de Setting (con un enlace a Segmentos). Workshop por taller no se filtra: sus leads son clics anónimos.

### Dashboard comercial (setters y closers)

`segmentos_comercial.py` reparte las MISMAS filas del dashboard (`ComercialService.agendas` para el closer, `generadas` para el setter). En `generadas`, la persona que compró o dejó seña en una llamada posterior sin setter (workshop, VSL, directa; hasta 60 días después) cuenta como venta o seña del setter que la agendó, y su fila dice dónde cerró en `cierre_en` (`cierre_posterior.py`, ADR-W298):

- `GET /api/comercial/segmentos?corte=`: por grupo y segmento, agendas, con resultado, asistieron (show up), ventas (cierre) y sin reporte, con `previo` y `delta` si el VS del header compara (`compare`). `corte`: `closer`, `setter`, `fuente` (Setting, Workshop, Otras), `origen` o sin corte. Closer: show up y cierre; setter: las agendas del mes que generó. Mismo alcance que el resto (`alcance_de`). La clave de cada grupo (`_clave_de`) es la misma para el panel y para sus listas.
- `GET /api/comercial/segmentos/registros?metrica=&segmento=&corte=&grupo=[&previo=1]`: la lista de cada cifra (con `previo=1`, la del período comparado).
- Filtro `segmento` (`A,B,sin`): `/resumen` (KPIs del closer sobre esos leads; el reporte diario del setter viene de ManyChat y no tiene segmento), `/tabla` (Agendas, Agendas generadas y Ventas, con su faceta «Segmento» en Revisar) y `/segmentos` (también su total y sus diferencias).
- Pantalla: panel «Segmentos» de Analizar (`comercial/components/SegmentosPanel.jsx`, `SegmentosGrupo.jsx`; reutiliza `CruceSegmentos`, `Diferencia` y los controles de Marketing). El % de show up y de cierre dice su «N de M» en un tooltip. El filtro vive arriba de Analizar y Revisar (`BarraSegmento.jsx`; URL `seg=A,B`, recordado por usuario en `cm_segmento`) y cada pantalla dice qué filtra: KPIs del closer, listas y Segmentos sí; deuda por cobrar, fuentes, reporte del setter, Comparativas y Variabilidad no.

## Límites y pendientes

- Costo por lead por segmento: no se muestra. Con el reparto por agendas (ADR-W177), «sin segmento» (casi todos los leads, pocas agendas) daría centavos.
- Leads de Workshop por segmento (hoy no hay a quién mirarle el formulario).
- Países en Marketing (pedido de Gabriela, 28/10).
- Backfill del segmento de las agendas viejas: `scripts/backfill_segmentos.py` (acción sobre producción, la confirma Kerwin, Leadership 840).


> **04/11/2026:** los anuncios de guía por DM de la campaña «LM Funnel» van a OBTENER GUIA, no al país del conjunto (ADR-W093).

> **02/11/2026:** las cifras de Cash (Cobrado, New Cash, Cash total) y los ROAS van en neto, con la comisión real del pago o el promedio de su plataforma (ver ADR-W061).

## Origen guardado de agendas y ventas (ADR-W101)

`origen_service` guarda de dónde salió cada agenda; Marketing lo lee primero y usa la regla de siempre solo si todavía no se fijó.

| Dónde | Qué guarda |
|---|---|
| `appointments.atribucion` | cómo se supo: `link` (link de agenda de la conversación, a futuro), `setter` (lo eligió en Mis agendas), `conversacion` (regla de Marketing), `legado` (palabra de ManyChat), `workshop`, `ninguna` |
| `appointments.conversation_id` / `keyword` | la conversación y su palabra clave (Setting) |
| `appointments.workshop_event_id` | el taller: el del link con el que reservó (`?o=w<id>`, `workshop_link_service`, ADR-W683); sin código, el último hasta el alta de la agenda (o su reunión, si fue antes) |
| `sales.appointment_id` | la agenda de la venta nueva: la última reunión de la persona hasta la venta (+1 día) |

**El link manda sobre la fecha también en los números de cada taller** (`workshop_metrics_service._agendas_por_embudo`); `resumen_periodo`, que pregunta por días, sigue por fecha de alta. El código se agrega solo al mandar los pasos de WhatsApp, al copiar un mensaje del grupo y en la extensión; los textos se guardan sin código. Una reagenda conserva el taller original. Las aplicaciones (formularios) siguen por fecha.

**Anuncio de una agenda de Workshop** (`agenda_payload.clic`, `workshop_clic_service`): el clic al grupo en la landing deja una cookie firmada de 30 días con el anuncio, el conjunto, la campaña y la clase que se mostraba. Solo la tiene quien reserva desde el mismo navegador. Se ve en Workshop › Analizar (filtros «Anuncio» y «Semana del anuncio»).

Renovación y upsell heredan el origen de la primera venta nueva de la persona (`origen_de_venta`). Pagos y suscripción cuelgan de la venta. Lo nuevo se fija cada 10 min (scheduler, `fijar_pendientes`, últimos 7 días; `ninguna` se reintenta en ese plazo); lo viejo con `scripts/backfill_origenes.py`.

**A la Academia** (ADR-W178): el estado de pago (`academy_payment_status.estado`) lleva `origen` = `{tipo: setting | workshop | null, setter_email, setter, taller}`, de la venta activa más nueva del cliente (`origen_de_venta`, así renovación y upsell heredan) y el setter de esa agenda (`appointments.setter_id`). Sin venta o sin origen fijado, `tipo` null: la Academia muestra «Sin origen».

## Anuncio de cada entrada por DM (ADR-W590)

`AutEjecucion.meta_ad_id` es el anuncio del que vino la entrada. Meta lo manda solo si la persona toca el botón del anuncio; si escribe la palabra, llega sin él. En ese caso `anuncios_inferencia_service` lo deduce al final de cada sincronización de Meta. Lo hace por día de la cuenta y palabra: si un conjunto junta el 80 % de las conversaciones de esa palabra, la entrada va a su anuncio con más conversaciones, con `meta_ad_inferido` en true. Si no, la persona queda en el conjunto principal de la palabra (`anuncios_atribucion_service`). Los comentarios no se deducen.

## Workshop por tipo y por conjunto de anuncios (ADR-W152)

Fase 1, del 17/11/2026: el software guarda de qué tipo es cada taller y manda cada visita al grupo de WhatsApp de su conjunto. El cruce con las agendas y las cifras por conjunto todavía no existen (fases 2 a 4).

| Dónde | Qué guarda |
|---|---|
| `workshop_events.tipo` | `frio` (anuncios a quien no sigue la cuenta) · `caliente` (a quien ya la sigue) · null = sin tipo (los talleres anteriores) |
| `workshop_grupos` | un grupo de WhatsApp de un taller: `nombre` («CG1 21/11»), `whatsapp_url`, `conjunto_id` (el adset de Meta), `conjunto_nombre` y `codigo` («cg1», del principio del nombre) |
| `workshop_events.whatsapp_url` | el grupo general: las visitas sin anuncio y las de un conjunto sin grupo |
| `landing_trackings.utm_term` | el conjunto (`{{adset.id}}`) o el código del grupo con el que llegó la visita o el clic |

**Qué grupo le toca a una visita** (`workshop_grupos_service.selector`, lo usa `/api/public/workshops/proximos` con los UTM de la visita), en orden: `utm_term` = `conjunto_id` de un grupo del taller → `utm_term` = `codigo` de un único grupo → el conjunto del anuncio de `utm_content` (el id de Meta, o una etiqueta escrita a mano traducida por `utm_etiquetas`) → el grupo general. Los grupos por conjunto no se heredan de un taller al siguiente; el general sí, como siempre.

Se cargan en Workshop › Planificar › Próximos talleres › «Grupos». Los conjuntos que ofrece son los de los anuncios con `embudo = 'workshop'` que Meta ya sincronizó (`conjuntos_disponibles`); uno nuevo aparece cuando gasta y corre la sincronización, y mientras se puede pegar su id.

## Programas y segmentos (ADR-W177, Leadership 1395 y 1403)

Una vista para la dirección (admin, dirección comercial y de marketing): pestaña «Programas y segmentos» de Dirección comercial › Analizar (con el período del header) y vista del mismo nombre en Marketing › Todos. `GET /api/programas-segmentos?desde&hasta` (o `period&start_date&end_date`) y `GET /api/programas-segmentos/registros?metrica=&programa=|segmento=` (la lista de cada cifra, del mismo código). Pantalla: `frontend/src/pages/programas/`.

**Por programa** (`programas_analitica.py`), AL, RR y SI (y «Otros» si cobró algo):

| Cifra | Cómo se cuenta |
|---|---|
| Ventas, New Cash, Cash total | filas de Revisar › Ventas (`ComercialService.ventas`) por el programa del tipo de pago («AL - cuota»), como «programas» de Analizar. New Cash y Cash total, netos |
| Ticket | el de Analizar por programa: bruto, con la primera cuota de cada venta (`ticket_service`) |
| LTV | lo cobrado (neto) hasta el fin del período por cliente, de todas las ventas (`sales.program_code`) del programa hasta esa fecha, por `financial_sales.sale_id` |
| % cobrado | de las ventas (`sales`) del período: cobrado ÷ acordado (`deuda_service.total_de` y `saldo`; un pago completo declarado es 100%). Fuera, y lo dice: sin total acordado (renovaciones, upsells) y canceladas o reembolsadas |
| Gasto, CAC, ROAS | gasto de las campañas etiquetadas con el programa (`meta_campana_programas`); CAC = gasto ÷ compradores, ROAS = New Cash ÷ gasto. Sin campañas etiquetadas con gasto: «—» y «falta etiquetar campañas» |

El programa de una campaña se elige en Marketing › Meta Ads, columna «Programa», en la fila de la campaña (`PUT /api/marketing/anuncios/meta/campana/<id>/programa`; `meta_programas_service`). Vale para todos sus anuncios, también los que Meta sume después. «Varios programas» (`general`) la da por revisada sin cargarle el gasto a ninguno. Contratación no cuenta como «sin etiquetar». **No hay detección automática** (SPI-TRIPODE-* parece Specialist, pero lo decide una persona). **No hay % de cierre por programa**: la agenda no sabe qué programa se va a vender.

**Por segmento en Setting** (`segmentos_costos.py`): los hechos de Segmentos (`segmentos_marketing_service.hechos`, base alta; cada cobro trae `cliente` para contar compradores) y el gasto del embudo `setting`. A cada segmento le toca **gasto × sus agendas ÷ las agendas de Setting** (decisión 839, opción a). Es una estimación y la pantalla lo dice; el costo por agenda queda igual en todos. CAC = gasto estimado ÷ compradores, ROAS = New Cash ÷ gasto estimado. Workshop no entra (sus leads no se segmentan). Marketing › Segmentos y el filtro de segmento del resto de Marketing siguen sin gasto (`SIN_SEGMENTO_POSIBLE`).


## Marketing de la dirección (ADR-W360)

Vista «Dirección» de Marketing › Todos (con el período de Todos), para admin y dirección de marketing; el endpoint también deja pasar a la dirección comercial. Estuvo unas horas como pestaña de Dirección comercial › Analizar y salió de ahí por ADR-W363: es de marketing, no de ventas. `GET /api/direccion-marketing` (`period&start_date&end_date` o `desde&hasta`, hasta 400 días) y `GET /api/direccion-marketing/registros?fuente=&metrica=[&clave=]`. Servicio: `direccion_marketing_service.py`; pantalla: `frontend/src/pages/direccion-marketing/`; mockup: `docs/mockups/direccion-marketing/`.

No cuenta nada nuevo: reordena `anuncios_service.tablero` y `fuentes_service` (agendas por fecha de alta, cash en neto). Muestra las cifras del período, el embudo de Setting y de Workshop con el costo de cada paso, el ranking de palabras clave (leads, % calificados, agendas, costo por agenda, ventas, costo por venta, gasto y ROAS New Cash), los talleres frío contra caliente (columnas guardadas de cada taller) y el costo por lead de Setting por día. Cada cifra abre su lista de `fuentes_registros_service`; con `clave`, acotada a esa palabra (las agendas, por los ids de `anuncios_service._agendas`, la misma cuenta de la columna Agendas de la tabla de palabras clave). `calificados` es una métrica nueva de esas listas: los leads de Setting calificados.

## Setting › Analizar (ADR-W442)

`GET /api/direccion-marketing/setting` (`setting_analisis_service.resumen`), pestaña «Analizar» de Setting. Reordena `anuncios_service.tablero` (sin las palabras archivadas) y la fuente Setting de `fuentes_service`, y suma dos datos propios:

- **Mensajes de Meta:** `meta_gastos_diarios.mensajes` (`messaging_conversation_started_7d` de los insights, guardado por `meta_ads_service`), por palabra clave en `meta_mensajes_service.por_clave` con el mismo criterio que el gasto (embudo `setting` con palabra clave). Es el primer paso del embudo; no tiene lista (lo cuenta Meta). Los días sincronizados antes del 08/12/2026 no lo tienen: la pantalla avisa desde qué día hay dato (`mensajes_desde`).
- **Quién descalificó** (`calificacion_service.MOTIVOS`): cada entrada descalificada lleva `motivo` en `entradas_del_periodo`: `closer`, `formulario` o `setter` si su corte alcanza a esa entrada (el más tardío; el de `setter` es la marca «No lead» del Inbox, `por_inbox`, ADR-W464), si no `setter` (la conversación tiene una calificación 'false' con `lead_answers.calificada_a_mano`, que marca Entrantes al corregir) o `apertura` (el flujo o ManyChat). Las filas del tablero suman `desc_apertura`, `desc_setter`, `desc_formulario`, `desc_closer` (también se mueven entre conjuntos como el resto), y cada una abre su lista (métricas `desc_*` de `fuentes_registros_service`). Lo corregido a mano antes del 08/12/2026 cuenta como apertura.
- **Del lead a la agenda:** de cada persona que agendó por Setting en el período (base alta), los días desde su entrada más reciente por una palabra clave (antes del día del alta) hasta el alta. Mediana, cuántos dentro de 7 días (la ventana de Instagram) y tramos. No cuenta a quien no tiene entrada registrada.

En Palabras clave, las columnas Mensajes y Descartó (apertura, setter, formulario, closer) existen pero arrancan ocultas (`NUEVAS_V3`, vista de columnas v3), con la vista hecha «Calidad del lead».

## Marketing unificado (ADR-W449, W451, W454, W455, W456, W458, W462, W471, W472, W473, W474)

`/marketing` es una sola vista con su propio dock (sin MainLayout, como Talent), ordenada por embudo (W454): el dock trae Resumen, Setting, Workshop, Otras y Learnation Marketing, y dentro de un embudo un selector elige la vista: Rendimiento (con sus cifras arriba, lo que era Resultados, W455) o Leads. La cabecera es común: a la derecha del título, el selector de vista, un solo **Filtro** (como el de la bandeja de Inbox: secciones a la izquierda, la abierta a la derecha) con Período, «Contar por» y, en Resumen y Otras, Segmento, y Recargar (W456). En Rendimiento de Setting la tabla le suma al Filtro sus secciones (Tabla: agrupar por campaña o sin agrupar, búsqueda, solo con gasto, solo activas, archivadas, tabla o tarjetas; Columnas: vistas, orden, juntar, colores) y pone Exportar y Pantalla completa en la cabecera (`TablaAnuncios` con `cabecera`, `anuncios/BarraTabla.jsx`); a pantalla completa vuelve su fila de botones. La tabla es un árbol campaña › conjunto › palabra clave que se abre en el lugar, en filas y en tarjetas (W458, `anuncios/arbolDeFilas.js`); lo elegido para el gráfico son palabras clave, y las acciones de cada una van en su «⋯». Vive en la URL (`s` sección, `v` vista, `periodo`, `desde`, `hasta`, `segmento`; los links de antes, con `s` = vista y `fuente`, se traducen) y se recuerda por usuario (`mk_unificado_url`). Código: `pages/admin/marketing/unificado/`. Reemplazó a «Marketing (nuevo)» (W443). Es el área Marketing del Portal (admin, operador y dirección de marketing) y la entrada de la dirección de marketing (W453). Convive con `/admin/todos`, `/admin/workshops`, `/admin/marketing` y `/admin/otras` (se llega por URL o desde el dock de admin) hasta que se apruebe cada sección. Orgánico, como embudo propio, queda por evaluar.

- **Resumen:** Todos › Resumen, Métrica por métrica y el gasto por embudo (tocar Setting o Workshop abre su Rendimiento).
- **Setting:** Rendimiento (sus tarjetas y la tabla de Campañas, conjuntos y anuncios, con archivar y agrupar), Analizar (la verificación contra Meta y los setters, ADR-W486; ver abajo) y Leads (Entrantes).
- **Workshop:** Rendimiento (`RendimientoWorkshop`, que ya traía sus tarjetas) y Leads (Todos › Segmentos). Desde W471 suma **New Workshop** (`workshop/nuevo/NuevoWorkshop.jsx`, `?s=workshop&v=nuevo`): crear el próximo taller (día, hora, Meet y grupo de WhatsApp) viendo la hora que la landing le muestra a cada país, y debajo los próximos talleres de Planificar (`WorkshopProximosView`: Programar semanas, Broadcast, Grupos, editar, eliminar). Es lo que leen `crear-evento` y las landings de clase por `/api/public/workshops/proximos`. Va sin Filtro: no mira un período. La misma vista es la pestaña «New Workshop» de la herramienta Workshop (W472), por donde entra triage (Dari): en el servidor solo programa (día, hora, links) y solo borra talleres que no empezaron.
- **Rol `workshop` (W473):** entra a `/marketing` y ve solo Workshop › New Workshop (`seccionesDe(user)`): una sección, una vista, sin Filtro ni tablero. En el servidor, `broadcast_taller_required` con los límites de triage. **New Workshop (W474):** formulario con el riel de husos (`HorasPorPais`) y «Próximos talleres» al lado; día y hora con `SelectorFecha`/`SelectorHora`, links con `CampoLink` (botón Pegar); `ModalPlan` deja el pie siempre a la vista.
- **Broadcast del taller (W475):** asistente a pantalla completa (`ventanas/herramientas/broadcastTaller/Asistente.jsx`, ventana `completa`): 1 nombre de la audiencia (la etiqueta que llevan los números en el Inbox), 2 a quién sumar (CSV, «Agendaron y no cerraron» de varios talleres, otras etiquetas de contactos de WhatsApp), 3 a quién dejar afuera (agendados, clientes, alumnos; las bajas siempre) con el embudo y el tope de 24 h, 4 el flujo: pasos con hora relativa al inicio del taller que el motor manda a su hora, cada uno con su plantilla aprobada y las respuestas de sus botones. Las plantillas llevan etiquetas en `Tag` (`wa_plantilla`); «Workshop» se pone sola la primera vez (paso de taller o nombre `ws`/`taller`/`clase`) y se corrige a mano en la hoja de plantillas.
- **Stories (ADR-W608):** el embudo orgánico. Calendar, Day y Dashboard (`pages/admin/marketing/stories/`, API `/api/marketing/stories`). Métricas de `instagram_stories` (W604); respuestas del Inbox (`IgMensaje.contenido.historia`), una por persona y story, al día de su story; keyword = primera palabra, con aviso si no tiene campaña vigente. Ficha del día en `instagram_story_dias` (objetivo y pieza orgánica de Learnation Marketing, leída por `stories_lm`; sin elegir, se sugiere la de la keyword). El Dashboard suma las entradas de las campañas `organico` del Inbox (sin la por defecto), las que W464 sacó de Setting. El Dashboard suma vistas por story, retención de la secuencia (última story sobre la primera) y conversión por keyword (respuestas sobre las vistas de la story que la pidió), solo con stories capturadas (ADR-W610). La dirección comercial ve solo esta sección (ADR-W609); en el aviso, cada keyword sin campaña abre Inbox › Campañas con su campaña orgánica de historias armada (falta el flujo). **Nueva keyword** (ADR-W624), en el panel Keywords del Calendar: la palabra se declara antes de publicar y crea la campaña orgánica solo de historias por 24 h, con las variantes (QUIERO, HOLA, PORFA, GRACIAS), el reparto de la última campaña de historias y el flujo estándar de historias con el link del recurso, o un flujo que ya corre (`stories_keyword`, `POST /api/marketing/stories/keyword`).
- **Otras:** Rendimiento (`OtrasVista`) y Leads (Todos › Segmentos).
- **Learnation Marketing:** el acceso al sistema de Operaciones.
- **Herramientas de la sección (W462, antes la sección Ajustes):** Conexión con Meta (estado, Actualizar, Sincronizar N días), Etiquetar anuncios (cobertura y la palabra clave, el embudo y el programa de cada anuncio, con filtro «sin palabra clave» o una palabra) y Generar UTMs, en `ventanas/herramientas/marketing/`. Van primero en Herramientas › «De Marketing»; desde otras secciones se encuentran buscando. También se abren desde el estado de Meta de la tabla, desde «Etiquetarlos» (el gasto sin palabra clave), desde el «⋯» de una palabra clave («Ver sus anuncios en Meta») y desde «Clasificar anuncios», «Corregir embudos» y «Ver cómo conectar». Usan el período de la pantalla o, desde Herramientas, este mes; lo que se cambia en ellas recarga Marketing (`marketing-cambio`).

### Setting › Analizar del Marketing unificado (ADR-W485, W486)

`GET /api/marketing/anuncios/setting/analizar` (`setting_analizar_service.vista`) y `…/analizar/lista?que=&clave=&valor=` (`setting_analizar_listas`). Diseño del tablero de Closing (`tableroCloser.css`, `Tile`, `Fichas`, `Panel`). Código: `pages/admin/marketing/setting-analizar/`.

- **Meta:** de `meta_gastos_diarios`: conversaciones de todas las cuentas, las de Setting por clic (7d_click) y por vista (1d_view) (`mensajes_clic`, `mensajes_vista`, desde el 10/12/2026), gasto del embudo Setting y su explicación por campaña (anuncios sin palabra clave; campañas con palabra que casi no traen DMs, las landings).
- **Work:** conversaciones nuevas con la regla de Meta (7 días sin escribir) sobre `ig_mensajes`, cada una con flujo de anuncio, de historia (campaña orgánica) o sin flujo (botón de ManyChat, foto, otro texto) (`setting_analizar_conversaciones.nuevas`). Se compara clic con «no vinieron de una historia» y vista con «palabra de historia».
- **Setting:** el tablero por palabra clave (las sin gasto van juntas en «Otras»); por qué no califican sale de lo primero que escribió cada descalificado dentro de los 2 días (`clase_de_respuesta`). Setters: canal anuncios de `setter_daily_stats` (cualificados = leads − no leads).
- **Veredicto (ADR-W487):** robusto si es igual (cuatro decimales), validado con menos de 5% de diferencia, revisar hasta 15%, no coincide más. Cada sello abre su cuadre; cada cifra, su lista.
- **Fuera de Analizar (ADR-W489):** `verificacion_meta.py` tiene la misma regla en el backend (en conteos de mensajes, hasta 2 de diferencia es validado; los días que Meta no trae salen de los dos lados). `anotar(tablero, desde, hasta)` le pone `verificacion` a cada palabra (mensajes contra Meta por clic y gasto, el peor de los dos) y al tablero. La usan `GET /marketing/anuncios` sin segmento (Rendimiento marca «Revisar con Meta» / «No coincide con Meta»), Dirección › Marketing (ranking de palabras) y Learnito (marca la palabra y avisa qué no cuadra con `aviso`). Si cambia la regla, cambia en los dos lados (`cuentas.js` `veredicto`).
- **Qué cifra manda (ADR-W496):** gasto, Meta; conversaciones, Work; una palabra que no cuadra se decide por agendas, ventas, cash y ROAS (su costo por conversación es una pista). Edad y país de Meta, para comparar públicos. El texto es `verificacion_meta.CRITERIO`.
- **Público de Meta (ADR-W494):** `…/analizar/audiencia?corte=edad|pais` (`meta_audiencia_service`) le pide a Meta los insights con `breakdowns=age` o `country` de los anuncios de Setting con palabra clave, sin guardarlos (media hora en memoria). Devuelve gasto, resultados (clic + vista) y costo por segmento, en total y por palabra. El panel (`AudienciaMeta.jsx`) cruza el país de Meta con las agendas por país del WhatsApp para el $ / agenda.

### Rendimiento con Setting por veredicto (ADR-W444; sin pantalla desde W456)

La pantalla ya no lo usa (W456 quitó la tabla por veredicto y las referencias de Ajustes); el backend y la tabla `marketing_referencias` siguen, por si vuelve.

`GET /api/marketing/anuncios/rendimiento/setting?desde&hasta` (`rendimiento_setting_service.vista`): una fila por palabra clave no archivada con gasto o entrantes, con lo que cuenta el tablero (`anuncios_service.tablero(detalle=True)`): gasto, entrantes, cualificados, descalificados por motivo, agendas; más **agendas A+B** (el segmento de cada agenda, `de_agendas_del_libro`), **ventas por cohorte** (las ventas nuevas, desde el inicio del período hasta hoy, de las personas que entraron por esa palabra en el período; un cobro sin `person_uuid` no se puede seguir) y **días** desde el primer rastro de la palabra (el anuncio creado o el primer gasto en Meta). También trae las ventas cobradas en el período, para el selector «Ventas de».

La pantalla calcula costos, tonos, veredicto y diagnóstico (`unificado/juicio.js`): el veredicto usa la etapa más avanzada con datos suficientes (venta, agenda, cualificado) o la elegida, contra la referencia (escalar ≥ 15 % mejor, mantener, revisar hasta 25 % peor, cortar); el ROAS no juzga antes de los días de madurez. El diagnóstico cruza % cualificado y % A+B contra sus referencias.

**Referencias** (`marketing_referencias`, `GET/PUT /api/marketing/anuncios/referencias`): por cifra (`ent`, `cual`, `pcual`, `age`, `ab`, `cac`, `roas`), `modo` `hist` o `fijo` y el valor fijo; además los mínimos (`min_e`, `min_a`, `min_v`) y `madurez`. Sin fila valen los de `POR_DEFECTO`. El promedio histórico es el total de las palabras clave en los 90 días anteriores al período (con ventas por cohorte); se recuerda una hora en el proceso.

## Hora de los talleres (ADR-W649)

El equipo carga y lee los talleres en la hora de Brasil (`ZONA_TALLER`, en `agendaTaller.js` y `workshop_agenda_service.py`), esté donde esté. Se guardan como instante UTC (`inicio_at`): las landings lo muestran en la hora de cada visitante y los mensajes a los leads, en la de Argentina.

**El tablero de la clase** («Workshop de la semana», ADR-W650): cuánto falta, el control de la hora (`tiempo.js`: textos sin escribir u horas a mano que no son las de la clase), el guion con todos los mensajes en una línea de tiempo (`Guion.jsx`) y el elegido al lado, editable (`Escenario.jsx`; `PUT /api/workshop/dari/mensajes/<id>`; con `todas`, también el estándar y los talleres que siguen, por título)), los links y, en pestañas, los números y los broadcasts con sus resultados. Las personas en la sala salen de la API de Meet mientras la reunión está abierta (`workshop_meet_service.en_vivo`, `GET /dari/<id>/en-vivo`), no de la extensión.

**Los asistentes** (`workshop_asistentes`, ADR-W651): quién estuvo en el Meet de cada taller y en qué tramos. Los guarda `workshop_meet_service.completar` cuando el taller termina. `clave` es el id de la cuenta de Google (`users/…`) y reconoce a quien vuelve; Meet no da mail ni teléfono.

**«En vivo»** (pestaña del tablero, ADR-W652): `GET /api/workshop/dari/<id>/sala` (`workshop_sala_service.sala`) da la curva, la gente, el pitch y las agendas, en minutos desde el inicio. Con la clase abierta sale de Meet; guardada, de `workshop_asistentes`; si falta más de una hora, de la clase anterior. `person_uuid` de un asistente lo confirma una persona (`POST …/asistente`). El pitch se marca acá (`POST …/pitch`) o en la extensión: vale la última marca. `GET /dari/turnos` son los horarios libres del link de Workshop.

**Los números del grupo** (extensión 1.1.0, ADR-W653): «Leer la lista completa» recorre los miembros y los guarda en `wa_grupos` (`completa_at`, `leidos`, `con_telefono`). `extension_service.grupos_por_revisar` dice qué grupo falta vincular o leer; lo muestran `Avisos.jsx` y la ventanita. Las reglas para leer la página están en `extension_reglas.py` y se corrigen sin versión nueva de la extensión.

## Workshop de Dari: costo por lead real (ADR-W460)

Cada taller tiene dos grupos de WhatsApp: el de leads nuevos (`workshop_events.whatsapp_url`, el único que reciben las landings por `/api/public/workshops/proximos`) y el de antiguos (`whatsapp_url_antiguos`, el link `{grupo}` del broadcast). Como al grupo nuevo solo entra gente de Meta, **costo por lead real = inversión del taller ÷ miembros del grupo nuevo** (`whatsapp_leads`, que Dari anota en vivo), contra el de Meta (inversión ÷ `leads`, los clics en «unirme»). Show up, inicio y fin del pitch también se anotan en vivo, con su hora en `vivo_horas`. La herramienta «Workshop» (`ventanas/herramientas/workshopDari/`) los muestra con el costo por agenda, por venta, ROAS New Cash (`cash_ventas`) y ROAS total (`cash_collected`). Las landings no llevan link fijo: `workshop_landings_service` abre cada una con anuncios activos y el tablero de Dari dice a qué grupo manda (ADR-W678).
