import api from '../../services/api';

/**
 * Analizar › Marketing de Dirección comercial (ADR-W360, `app/api/direccion_marketing.py`). `periodo`: los parámetros del
 * header (`period`, `start_date`, `end_date`) o `{ desde, hasta }`.
 */
export const pedirMarketingDireccion = (periodo, config = {}) =>
    api.get('/direccion-marketing', { params: periodo, ...config }).then((r) => r.data);

/** La lista de una cifra: `{ fuente, metrica, clave? }`, con las fechas que usó la cifra. */
export const pedirRegistrosDireccion = (fechas, cual, config = {}) =>
    api.get('/direccion-marketing/registros', { params: { ...fechas, ...cual }, ...config }).then((r) => r.data);
