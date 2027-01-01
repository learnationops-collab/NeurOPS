// Los escenarios de práctica. La clave es la que guarda `guias.practica`; sumar uno es agregar su archivo acá.
// Un escenario: { label, almacen, rutas, esperas, crear(etapa, yo), evaluar(S), pista(S), repetir(S, ids),
// limpiar() }. `almacen`: lo que fija en el navegador, un objeto o una función del estado.
// Con `enVivo` no hay ejemplos: se hace en la cuenta real (EnVivo.jsx) y trae { leer, escuchar, desdeDonde }.
import recibirAgendas from './recibirAgendas';
import seguimientosSetter from './seguimientosSetter';
import triageConfirmaciones from './triageConfirmaciones';

const ESCENARIOS = { triage_confirmaciones: triageConfirmaciones, seguimientos_setter: seguimientosSetter, recibir_agendas: recibirAgendas };

export const escenarioDe = (guia) => ESCENARIOS[guia?.practica] || null;
export const OPCIONES_PRACTICA = Object.entries(ESCENARIOS).map(([value, e]) => ({ value, label: e.label }));
