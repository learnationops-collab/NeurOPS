import { COMPARACIONES } from './filtroTalleres';
import { criteriosDe } from '../../comercial/components/filtroFacetas';
import { DEF_AGENDAS_WS } from './agendasTab/defAgendas';

/**
 * «Estás viendo…»: de qué habla la pestaña abierta, en una frase bajo la cabecera (02/12/2026). Antes cada
 * pestaña tenía su filtro y su renglón «Habla de»; desde el filtro único todas salen de la misma selección
 * de talleres (`useFiltroWorkshop`), y la frase dice qué talleres, qué días y contra qué se compara.
 * Devuelve null mientras faltan los talleres.
 */
const corta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const tramo = (desde, hasta) => (desde === hasta ? `el ${corta(desde)}` : `del ${corta(desde)} al ${corta(hasta)}`);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const diasDe = (talleres) => {
    const dias = talleres.map((t) => t.date).filter(Boolean).sort();
    return dias.length ? tramo(dias[0], dias[dias.length - 1]) : '';
};

/** «los últimos 4 talleres» / «los 32 talleres realizados» / «3 talleres elegidos» / «los 5 talleres del…». */
export const textoSeleccion = (filtro, analizados, total) => {
    const n = analizados.length;
    switch (filtro.modo) {
        case 'ultimos':
            return n >= total ? `los ${plural(total, 'taller realizado', 'talleres realizados')}` : `los últimos ${plural(n, 'taller', 'talleres')}`;
        case 'periodo':
            return filtro.desde && filtro.hasta
                ? `${n === 1 ? 'el taller' : `los ${n} talleres`} ${tramo(filtro.desde, filtro.hasta)}`
                : `${plural(n, 'taller', 'talleres')} del período`;
        case 'elegidos':
            return plural(n, 'taller elegido', 'talleres elegidos');
        default:
            return `los ${plural(total, 'taller realizado', 'talleres realizados')}`;
    }
};

const textoComparacion = (comparacion, comparado) => {
    if (comparacion.modo === 'none') return '';
    if (!comparado) return ', sin talleres con qué comparar';
    const cuantos = plural(comparado.talleres.length, 'taller', 'talleres');
    if (comparacion.modo === 'anteriores') return `, comparados con los ${cuantos} anteriores (${diasDe(comparado.talleres)})`;
    const nombre = COMPARACIONES.find((c) => c.key === comparacion.modo)?.label?.toLowerCase() || 'otra selección';
    return `, comparados con ${nombre}: ${cuantos} ${diasDe(comparado.talleres)}`;
};

// Los días de Meta y de tráfico de la selección, y el aviso si la ventana cubre talleres no elegidos.
const conVentana = (que, ventana, sel) => {
    if (!ventana) return `${que}: ninguno, la selección no tiene talleres.`;
    const aviso = ventana.salteados > 0
        ? ` Incluye ${plural(ventana.salteados, 'taller no elegido que cae', 'talleres no elegidos que caen')} en medio.` : '';
    return `${que} ${tramo(ventana.desde, ventana.hasta)}: los días que llenaron ${sel}.${aviso}`;
};

// El filtro de agendas en palabras: «creadas del 01/11 al 30/11, País: Colombia o México y Segmento: A».
const POR_BASE = { creacion: 'creadas', reunion: 'con reunión', taller: 'por taller' };
const textoAgendas = (ag) => {
    if (!ag) return '';
    const partes = [];
    if (ag.rango) partes.push(`${POR_BASE[ag.base.value]} ${tramo(ag.rango.desde, ag.rango.hasta)}`);
    const porFaceta = new Map();
    criteriosDe(DEF_AGENDAS_WS, ag.filtro.facetas).forEach((c) => porFaceta.set(c.faceta, [...(porFaceta.get(c.faceta) || []), c.valor]));
    const condiciones = [...porFaceta.entries()].map(([faceta, valores]) => `${faceta}: ${valores.join(' o ')}`);
    if (condiciones.length) partes.push(`${ag.filtro.modo === 'no_cumple' ? 'que NO cumplen ' : ''}${condiciones.join(' y ')}`);
    return partes.length ? `, ${partes.join(', ')}` : '';
};

// En las pestañas que suman cifras guardadas por taller, el filtro de agendas no cambia nada: se dice.
const avisoAgendas = (ag) => (ag?.conCondiciones ? ' Las fechas y el filtro de país, segmento o closer solo cambian Analizar.' : '');

export const alcanceDeWorkshop = (pestana, { realizados, filtro, analizados, comparacion, comparado, ventana, ag }) => {
    if (realizados == null || analizados == null) return null;
    const total = realizados.length;
    const sel = textoSeleccion(filtro, analizados, total);
    const fechas = filtro.modo === 'periodo' || !analizados.length ? '' : ` (${diasDe(analizados)})`;
    if (pestana === 'agendas') return `las agendas de ${sel}${fechas}${textoAgendas(ag)}.`;
    if (pestana === 'planificar') return `los talleres que vienen, con los ${plural(total, 'realizado', 'realizados')} como base.`;
    const texto = alcanceDeTalleres(pestana, { total, sel, fechas, comparacion, comparado, ventana });
    return texto && texto + avisoAgendas(ag);
};

const alcanceDeTalleres = (pestana, { total, sel, fechas, comparacion, comparado, ventana }) => {
    switch (pestana) {
        case 'resumen':
            return `${sel}${fechas}${textoComparacion(comparacion, comparado)}.`;
        case 'talleres':
            return `${sel}${fechas}, de ${plural(total, 'realizado', 'realizados')}.`;
        case 'correlaciones':
            return `las correlaciones entre ${sel}${fechas}.`;
        case 'rendimiento':
            return conVentana('el gasto y los anuncios de Meta', ventana, sel);
        case 'trafico':
            return conVentana('las visitas y los clics de las landings', ventana, sel);
        default:
            return null;
    }
};

export default alcanceDeWorkshop;
