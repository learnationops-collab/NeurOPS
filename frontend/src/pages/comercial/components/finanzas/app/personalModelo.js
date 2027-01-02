import { r2, sum } from './modelo';
import { TAPADO, montosOcultos } from './montos';

/**
 * La cuenta de Finanzas › Personal (31/12/2026), sin React.
 *
 * Hay dos bolsillos: el Profit de la empresa (dólares) y lo que ya está en reales. Los gastos en dólares
 * salen del primero y los que son en reales, del segundo. Un gasto pagado DESPUÉS de la última foto de su
 * bolsillo todavía está adentro del saldo, así que se resta; uno pagado antes ya no está. Lo que falta
 * pagar no baja el total: baja lo que se puede gastar. Un monto negativo es un descuento o un reintegro.
 */
export const CATEGORIAS = [['casa', 'Depto nuevo', '#3F83D6'], ['comida', 'Alimentación', '#D9743A'], ['anterior', 'Depto anterior', '#8B6CF0'],
    ['salud', 'Salud y servicios', '#B58420'], ['transporte', 'Transporte y ocio', '#E0448F'], ['otros', 'Otros', '#8A93A8']];
const ORDEN = CATEGORIAS.map(([k]) => k);
export const categoriaDe = (id) => CATEGORIAS.find(([k]) => k === id) || CATEGORIAS[CATEGORIAS.length - 1];

export const plata = (n, moneda = 'BRL', dec = 2) => {
    const simbolo = moneda === 'BRL' ? 'R$' : 'US$';
    if (montosOcultos()) return `${simbolo} ${TAPADO}`;
    const v = Number(n) || 0;
    const txt = Math.abs(v).toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return `${v < 0 ? '−' : ''}${simbolo} ${txt}`;
};
export const aReales = (n, moneda, tasa) => (moneda === 'BRL' ? Number(n) : Number(n) * tasa);

const pagadoDespues = (gastos, moneda, desde) => sum(gastos.filter((g) => g.moneda === moneda && g.pagado_at && Date.parse(g.pagado_at) > desde), (g) => g.monto);

/** Todo en reales, con `tasa` reales por dólar; `profit` en dólares y `profitDesde`, cuándo se tomaron sus saldos (ms). */
export const personalDe = ({ saldo, saldoAt, gastos, tasa, profit, profitDesde }) => {
    const reales = r2(saldo - pagadoDespues(gastos, 'BRL', Date.parse(saldoAt)));
    const dolares = r2(profit - pagadoDespues(gastos, 'USD', profitDesde));
    const total = r2(reales + dolares * tasa);
    const pendientes = gastos.filter((g) => !g.pagado_at);
    const porCategoria = CATEGORIAS.map(([id, n, c]) => ({ id, n, c, v: sum(pendientes.filter((g) => categoriaDe(g.categoria)[0] === id), (g) => aReales(g.monto, g.moneda, tasa)) }))
        .filter((x) => x.v > 0);
    const porPagar = sum(pendientes, (g) => aReales(g.monto, g.moneda, tasa));
    return { reales, dolares, total, porCategoria, porPagar, libre: r2(total - porPagar) };
};

/** Lo pagado en el mes `mes` (YYYY-MM), en reales. */
export const pagadoEnMes = (gastos, mes, tasa) => sum(gastos.filter((g) => g.pagado_at && g.fecha.startsWith(mes)), (g) => aReales(g.monto, g.moneda, tasa));

/** Lo que falta pagar: por fecha, y las del mismo día juntas por categoría, en el orden en que se cargaron. */
export const enOrden = (a, b) => a.fecha.localeCompare(b.fecha) || ORDEN.indexOf(categoriaDe(a.categoria)[0]) - ORDEN.indexOf(categoriaDe(b.categoria)[0]) || a.id - b.id;
