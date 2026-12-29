// Cómo se organiza Sales Maximization (ADR-W693, W694 y W698): las secciones del dock y, adentro, sus listas (los tabs). Cada
// lista sale de una de las tres fuentes del servidor (`protocolo`) y se queda con lo suyo (`de`); nadie está en dos tabs a la vez,
// salvo en Clase Mario, que tiene a todos. `monto`: la plata que suma la lista y cómo se llama. `dims`: por qué se filtra y se
// agrupa. `ambito`: las listas que comparten «Mías / Todas».
import { BadgeCheck, Ban, BarChart3, CircleDollarSign, FastForward, Flag, Frown, GraduationCap, History, ListChecks, PhoneMissed, Receipt, Route, UserX } from 'lucide-react';

/** Calls son las llamadas de los últimos 60 días; Viejos, las de antes. Lo decide el servidor (`vieja`, protocolo_casos.py). */
const DIAS_CALLS = 60;
// La última call no se tomó: no vino, canceló o la reprogramó y no volvió a agendar.
const sinTomar = (c) => ['no_show', 'cancelo', 'reagendo'].includes(c.resultado?.key);
const objecion = (c, tipo) => !sinTomar(c) && [tipo, tipo + '_ia'].includes(c.objecion_tipo);
// Descalificado: segmento C o D, o el closer lo reportó así. Sin formulario no se sabe: queda solo en Clase Mario.
const descalificado = (c) => ['C', 'D'].includes(c.segmento) || c.resultado?.key === 'descalificada';
const calificado = (c) => ['Alfa', 'A', 'B'].includes(c.segmento) && c.resultado?.key !== 'descalificada';

const DE_CALLS = [['nombre', 'Lead'], ['segmento', 'Seg'], ['telefono', 'Número'], ['inversion', 'Inversión'], ['fecha', 'Última call'], ['objecion', 'Objeción'], ['asignado', 'Asignado'], ['etapa', 'Etapa']];
const sin = (columnas, k) => columnas.filter(([x]) => x !== k);
const DIMS_CALLS = ['etapa', 'segmento', 'resultado', 'objecion', 'inversion', 'formacion', 'pais', 'asignado', 'closer'];
const cobro = (...propias) => [['nombre', 'Lead'], ['segmento', 'Seg'], ['telefono', 'Número'], ...propias, ['asignado', 'Asignado'], ['etapa', 'Etapa']];
const DIMS_COBRO = ['etapa', 'para', 'cuota', 'atraso', 'pago', 'programa', 'segmento', 'formacion', 'pais', 'asignado', 'closer'];
const TOCA = { k: 'proxima', asc: true };
// `dias`: hasta cuánto para atrás llega la lista; el filtro de período no ofrece más.
const calls = (de) => ({ protocolo: 'cash', ambito: 'calls', de: (c) => c.vieja === false && de(c), periodo: true, dias: DIAS_CALLS, dims: DIMS_CALLS, columnas: DE_CALLS });
const viejos = (de) => ({ protocolo: 'cash', ambito: 'viejos', de: (c) => c.vieja === true && de(c), dims: ['etapa', 'antiguedad', ...DIMS_CALLS.slice(1)], columnas: DE_CALLS });

const LISTAS = {
    cuotas: { protocolo: 'cuotas', label: 'Cuotas', Icono: Receipt, c: 'var(--brand-secondary)', de: (c) => c.lista === 'cuotas', monto: (c) => c.vencido, montoDe: 'vencido', dims: DIMS_COBRO,
        columnas: cobro(['plan', 'Plan'], ['entro', 'Entró'], ['debe', 'Debe'], ['vencido', 'Vencido']), vacio: 'Nadie tiene cuotas vencidas en los últimos 4 meses.' },
    senas: { protocolo: 'cuotas', label: 'Señas', Icono: Flag, c: 'var(--warning)', de: (c) => c.lista === 'senas', monto: (c) => c.plan?.falta, montoDe: 'por cobrar', dims: DIMS_COBRO,
        columnas: cobro(['plan', 'Plan'], ['entro', 'Seña'], ['falta', 'Falta'], ['vence', 'Vence']), vacio: 'No hay señas sin completar.' },
    adelantos: { protocolo: 'adelantos', label: 'Adelantos y upsells', corto: 'Adelantos', Icono: FastForward, c: 'var(--success)', de: () => true, monto: (c) => c.plan?.falta, montoDe: 'para adelantar', dims: DIMS_COBRO,
        columnas: cobro(['para', 'Para'], ['plan', 'Plan'], ['falta', 'Falta'], ['vence', 'Próxima']), orden: { k: 'vence', asc: true }, vacio: 'Nadie está al día con algo por adelantar o por subir.' },
    noshow: { ...calls(sinTomar), label: 'No shows', Icono: UserX, c: 'var(--error)', vacio: 'No hay no shows en este período.' },
    logistica: { ...calls((c) => objecion(c, 'logistica')), label: 'No cierre logístico', corto: 'Logística', Icono: Route, c: 'var(--pt-contactado)', vacio: 'No hay no cierres logísticos en este período.' },
    miedo: { ...calls((c) => objecion(c, 'miedo')), label: 'No cierre por miedo', corto: 'Miedo', Icono: Frown, c: 'var(--pt-agendada)', vacio: 'No hay no cierres por miedo en este período.' },
    calificados: { ...viejos(calificado), label: 'Calificados', Icono: BadgeCheck, c: 'var(--success)', vacio: 'No hay leads viejos calificados.' },
    descalificados: { ...viejos(descalificado), label: 'Descalificados', Icono: Ban, c: 'var(--idle)', vacio: 'No hay leads viejos descalificados.' },
    sales: { protocolo: 'cash', ambito: 'sales', label: 'Clase Mario', Icono: GraduationCap, de: () => true, periodo: true, completa: true, dims: DIMS_CALLS, columnas: DE_CALLS, vacio: 'No hay agendas sin cerrar en este período.' },
};
// En «No shows» nadie habló: la objeción no dice nada.
LISTAS.noshow.columnas = sin(DE_CALLS, 'objecion');
Object.entries(LISTAS).forEach(([id, l]) => { l.id = id; l.ambito ||= l.protocolo; l.orden ||= TOCA; l.corto ||= l.label; });
export { LISTAS };

export const SECCIONES = [
    { id: 'hoy', label: 'Hoy', Icono: ListChecks, listas: [] },
    { id: 'cobros', label: 'Cash', Icono: CircleDollarSign, listas: ['cuotas', 'senas', 'adelantos'] },
    { id: 'calls', label: 'Calls', Icono: PhoneMissed, listas: ['noshow', 'logistica', 'miedo'] },
    { id: 'viejos', label: 'Viejos', Icono: History, listas: ['calificados', 'descalificados'] },
    { id: 'sales', label: 'Clase Mario', Icono: GraduationCap, listas: ['sales'] },
    { id: 'stats', label: 'Stats', Icono: BarChart3, listas: [] },
];
// Los links de antes: `?s=installments` abre las cuotas y los de Seguimientos, las llamadas.
const ANTES = { installments: 'cobros', seguimientos: 'calls' };
export const seccionDe = (id) => SECCIONES.find((s) => s.id === (ANTES[id] || id)) || SECCIONES[0];
