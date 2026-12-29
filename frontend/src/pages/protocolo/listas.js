// Cómo se organiza Sales Maximization (ADR-W693 y W694): las secciones del dock y, adentro, sus listas (los tabs). Cada lista
// sale de una de las cuatro fuentes del servidor (`protocolo`) y se queda con lo suyo (`de`); nadie está en dos tabs de Calls a la
// vez. `monto`: la plata que suma la lista y cómo se llama. `dims`: por qué se filtra y se agrupa.
import { BadgeCheck, Ban, BarChart3, CircleDollarSign, FastForward, Flag, Frown, History, ListChecks, PhoneCall, PhoneMissed, PhoneOff, Receipt, Repeat, Route, UserX } from 'lucide-react';
import { ACTIVAS } from './modelo';

const VIEJO = 90 * 864e5;
/** Para «Viejos»: ¿hace más de 90 días de su última call? En Calls entran todas y el período lo pone el filtro (ADR-W697).
 *  A quien se está trabajando se le cuenta hasta el día que se lo contactó: no cambia de lista a mitad del proceso. */
function esVieja(c) {
    if (!c.fecha) return null;
    const hasta = ACTIVAS.includes(c.etapa) && c.t_contacto ? new Date(c.t_contacto).getTime() : Date.now();
    return hasta - new Date(c.fecha).getTime() > VIEJO;
}
// La última call no se tomó: no vino, canceló o la reprogramó y no volvió a agendar.
const sinTomar = (c) => ['no_show', 'cancelo', 'reagendo'].includes(c.resultado?.key);
const objecion = (c, tipo) => !sinTomar(c) && [tipo, tipo + '_ia'].includes(c.objecion_tipo);
// Descalificado: segmento C o D, o el closer lo reportó así. Sin formulario no se sabe: queda solo en Sales calls.
const descalificado = (c) => ['C', 'D'].includes(c.segmento) || c.resultado?.key === 'descalificada';
const calificado = (c) => ['Alfa', 'A', 'B'].includes(c.segmento) && c.resultado?.key !== 'descalificada';

const DE_CALLS = [['nombre', 'Lead'], ['segmento', 'Seg'], ['telefono', 'Número'], ['inversion', 'Inversión'], ['fecha', 'Última call'], ['objecion', 'Objeción'], ['asignado', 'Asignado'], ['etapa', 'Etapa']];
const sin = (columnas, k) => columnas.filter(([x]) => x !== k);
const DIMS_CALLS = ['etapa', 'segmento', 'resultado', 'objecion', 'inversion', 'formacion', 'pais', 'asignado', 'closer'];
const cobro = (...propias) => [['nombre', 'Lead'], ['segmento', 'Seg'], ['telefono', 'Número'], ...propias, ['asignado', 'Asignado'], ['etapa', 'Etapa']];
const DIMS_COBRO = ['etapa', 'para', 'cuota', 'atraso', 'pago', 'programa', 'segmento', 'formacion', 'pais', 'asignado', 'closer'];
const TOCA = { k: 'proxima', asc: true };
// Las llamadas propias que hay que volver a buscar (lo que era «Seguir» en el mazo). `estricto`: el período vale para todas.
const DE_SEGUIR = DE_CALLS.map(([k, n]) => [k, { asignado: 'Closer', etapa: 'Seguimiento' }[k] || n]);
const seguimientos = (tipo) => ({ protocolo: 'seguimientos', de: (c) => c.tipo === tipo, periodo: true, estricto: true, dims: ['etapa', 'resultado', 'objecion', 'segmento', 'inversion', 'formacion', 'pais', 'fuente', 'asignado'], columnas: DE_SEGUIR, vacio: 'Las llamadas que no cerraron aparecen acá.' });

const LISTAS = {
    cuotas: { protocolo: 'cuotas', label: 'Cuotas', Icono: Receipt, c: 'var(--brand-secondary)', de: (c) => c.lista === 'cuotas', monto: (c) => c.vencido, montoDe: 'vencido', dims: DIMS_COBRO,
        columnas: cobro(['plan', 'Plan'], ['entro', 'Entró'], ['debe', 'Debe'], ['vencido', 'Vencido']), vacio: 'Nadie tiene cuotas vencidas en los últimos 4 meses.' },
    senas: { protocolo: 'cuotas', label: 'Señas', Icono: Flag, c: 'var(--warning)', de: (c) => c.lista === 'senas', monto: (c) => c.plan?.falta, montoDe: 'por cobrar', dims: DIMS_COBRO,
        columnas: cobro(['plan', 'Plan'], ['entro', 'Seña'], ['falta', 'Falta'], ['vence', 'Vence']), vacio: 'No hay señas sin completar.' },
    adelantos: { protocolo: 'adelantos', label: 'Adelantos y upsells', corto: 'Adelantos', Icono: FastForward, c: 'var(--success)', de: () => true, monto: (c) => c.plan?.falta, montoDe: 'para adelantar', dims: DIMS_COBRO,
        columnas: cobro(['para', 'Para'], ['plan', 'Plan'], ['falta', 'Falta'], ['vence', 'Próxima']), orden: { k: 'vence', asc: true }, vacio: 'Nadie está al día con algo por adelantar o por subir.' },
    noshow: { protocolo: 'cash', label: 'Sin tomar', Icono: UserX, c: 'var(--error)', de: sinTomar, periodo: true, dims: DIMS_CALLS, columnas: DE_CALLS, vacio: 'No hay calls sin tomar en este período.' },
    logistica: { protocolo: 'cash', label: 'No cierre logístico', corto: 'Logística', Icono: Route, c: 'var(--pt-contactado)', de: (c) => objecion(c, 'logistica'), periodo: true, dims: DIMS_CALLS, columnas: DE_CALLS, vacio: 'No hay no cierres logísticos en este período.' },
    miedo: { protocolo: 'cash', label: 'No cierre por miedo', corto: 'Miedo', Icono: Frown, c: 'var(--pt-agendada)', de: (c) => objecion(c, 'miedo'), periodo: true, dims: DIMS_CALLS, columnas: DE_CALLS, vacio: 'No hay no cierres por miedo en este período.' },
    calificados: { protocolo: 'cash', label: 'Calificados', Icono: BadgeCheck, c: 'var(--success)', de: (c) => esVieja(c) && calificado(c), dims: ['etapa', 'antiguedad', ...DIMS_CALLS.slice(1)], columnas: DE_CALLS, vacio: 'No hay leads viejos calificados.' },
    descalificados: { protocolo: 'cash', label: 'Descalificados', Icono: Ban, c: 'var(--idle)', de: (c) => esVieja(c) && descalificado(c), dims: ['etapa', 'antiguedad', ...DIMS_CALLS.slice(1)], columnas: DE_CALLS, vacio: 'No hay leads viejos descalificados.' },
    sales: { protocolo: 'cash', label: 'Sales calls', Icono: PhoneCall, de: () => true, periodo: true, completa: true, dims: DIMS_CALLS, columnas: DE_CALLS, vacio: 'No hay agendas sin cerrar en este período.' },
    tomadas: { ...seguimientos('tomada'), label: 'Tomadas', Icono: PhoneCall, c: 'var(--pt-seguimiento)' },
    sintomar: { ...seguimientos('no_tomada'), label: 'Sin tomar', Icono: PhoneOff, c: 'var(--pt-agendada)' },
};
// En «Sin tomar» nadie habló: la objeción no dice nada.
LISTAS.noshow.columnas = sin(DE_CALLS, 'objecion');
Object.entries(LISTAS).forEach(([id, l]) => { l.id = id; l.orden ||= TOCA; l.corto ||= l.label; });
export { LISTAS };

export const SECCIONES = [
    { id: 'hoy', label: 'Hoy', Icono: ListChecks, listas: [] },
    { id: 'cobros', label: 'Cash', Icono: CircleDollarSign, listas: ['cuotas', 'senas', 'adelantos'] },
    { id: 'calls', label: 'Calls', Icono: PhoneMissed, listas: ['noshow', 'logistica', 'miedo'] },
    { id: 'viejos', label: 'Viejos', Icono: History, listas: ['calificados', 'descalificados'] },
    { id: 'sales', label: 'Sales calls', Icono: PhoneCall, listas: ['sales'] },
    { id: 'seguimientos', label: 'Seguimientos', Icono: Repeat, listas: ['tomadas', 'sintomar'] },
    { id: 'stats', label: 'Stats', Icono: BarChart3, listas: [] },
];
// Los links de antes: `?s=installments` abre las cuotas.
const ANTES = { installments: 'cobros' };
export const seccionDe = (id) => SECCIONES.find((s) => s.id === (ANTES[id] || id)) || SECCIONES[0];
