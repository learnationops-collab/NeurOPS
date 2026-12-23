import api from '../../../../../services/api';

// Marketing › Producción lee y escribe el mismo almacén que Learnation Marketing (`app/marketing_app`):
// documentos JSON por colección, con «set» (reemplaza), «update» (fusiona objetos; listas y demás
// reemplazan) y una revisión por colección para saber si algo cambió sin bajar todo.
const BASE = '/marketing-app';

/** La colección entera, o `{unchanged: true}` si su revisión sigue siendo `rev`. */
export const leerColeccion = (nombre, rev) => api.get(`${BASE}/db/col`, { params: { path: nombre, ...(rev ? { rev } : {}) } })
    .then((r) => r.data);

/** Un documento: `{id, exists, data, version}`. */
export const leerDoc = (col, id) => api.get(`${BASE}/db/doc`, { params: { path: `${col}/${id}` } }).then((r) => r.data);
export const guardarDoc = (col, id, data) => api.put(`${BASE}/db/doc`, { path: `${col}/${id}`, data }).then((r) => r.data);
export const actualizarDoc = (col, id, data) => api.patch(`${BASE}/db/doc`, { path: `${col}/${id}`, data }).then((r) => r.data);
export const borrarDoc = (col, id) => api.delete(`${BASE}/db/doc`, { params: { path: `${col}/${id}` } }).then((r) => r.data);

/** Una herramienta de un conector (`Meta Ads MCP`, `Google Drive`, `Learnation Work`): devuelve su `payload`. */
export const conector = (server, tool, input = {}) => api.post(`${BASE}/mcp`, { server, tool, input }).then((r) => r.data.payload);

/** El mensaje de un error del almacén o de un conector, para mostrar. */
export const mensajeDe = (e, porDefecto = 'No se pudo guardar') => e?.response?.data?.message || e?.message || porDefecto;

/** Las entidades de `ads_get_ad_entities`: el conector manda la lista como texto JSON. */
export function entidadesDe(payload) {
    const l = payload?.ad_entities;
    return typeof l === 'string' ? JSON.parse(l) : l || [];
}
