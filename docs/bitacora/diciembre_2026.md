# Bitácora · diciembre 2026

### 01/12/2026 · Reporte «Aceptó, paga después» y eliminar solo la agenda (ADR-W309)
- «¿Se cerró la venta?» suma «Aceptó, paga después»: pide la fecha de pago y deja la llamada como Show up, sin venta ni objeción, en seguimiento para ese día ([arbolResultado.preguntas.js](../../frontend/src/components/ficha/arbolResultado.preguntas.js), [arbolResultado.payload.js](../../frontend/src/components/ficha/arbolResultado.payload.js), [ficha_acciones_service.py](../../app/services/ficha_acciones_service.py)). Caso: Adrián Arboleda, upsell que paga el 5.
- El botón de la pestaña Confirmación dice «Eliminar esta agenda» y avisa que el lead, sus pagos y sus otras agendas quedan; antes decía «Eliminar lead» aunque borraba solo la agenda ([SubEliminar.jsx](../../frontend/src/components/ficha/tabs/confirmacion/SubEliminar.jsx)). Caso: Sadid Ayma, alumna activa con una agenda de workshop.

### 01/12/2026 · Marketing: el ojo abre el creativo completo (ADR-W310)
- En Testeo, Escalado y Apagado el ojo va en el creativo (el conjunto, si tiene uno solo) y abre el guion entero, con gasto, resultados y costo de cada hook y cada CTA, y «Gana» en la más barata ([pagina.html](../../app/marketing_app/pagina.html)).
