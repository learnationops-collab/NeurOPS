// Los escenarios de práctica. La clave es la que guarda `guias.practica`; sumar uno es agregar su archivo acá.
// Un escenario: { label, almacen, rutas, esperas, crear(etapa), evaluar(S), pista(S), repetir(S, ids), limpiar() }.
import triageConfirmaciones from './triageConfirmaciones';

const ESCENARIOS = { triage_confirmaciones: triageConfirmaciones };

export const escenarioDe = (guia) => ESCENARIOS[guia?.practica] || null;
export const OPCIONES_PRACTICA = Object.entries(ESCENARIOS).map(([value, e]) => ({ value, label: e.label }));
