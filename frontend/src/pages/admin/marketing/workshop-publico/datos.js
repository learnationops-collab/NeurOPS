import api from '../../../../services/api';
import { div } from '../setting-analizar/cuentas';

/** El público de Workshop (ADR-W716): los pedidos y las cuentas que comparten sus paneles. */
export const pedirPublico = (desde, hasta, base, config = {}) =>
    api.get('/marketing/anuncios/workshop/publico', { params: { desde, hasta, base }, ...config }).then((r) => r.data);

export const pedirListaPublico = (desde, hasta, { que, corte, valor, base }, config = {}) =>
    api.get('/marketing/anuncios/workshop/publico/lista', { params: { desde, hasta, que, corte, valor, base }, ...config }).then((r) => r.data);

/** Los anuncios de Workshop partidos por `corte` ('edad' | 'pais' | 'genero'), pedidos a Meta al abrir. */
export const pedirAudienciaWorkshop = (desde, hasta, corte, config = {}) =>
    api.get('/marketing/anuncios/setting/analizar/audiencia', { params: { desde, hasta, corte, embudo: 'workshop' }, ...config }).then((r) => r.data);

export const SIN = 'sin';
export const suma = (filas, k) => filas.reduce((a, f) => a + (f[k] || 0), 0);
export const parte = (n, total) => (total ? Math.round((100 * n) / total) : null);
/** «32%», o «<1%» si algo hay pero no llega. */
export const pctDe = (n, total) => { const p = parte(n, total); return p == null ? '—' : n > 0 && p === 0 ? '<1%' : `${p}%`; };

/** Lo de Meta y lo de Work por país, en una fila por país. Los que solo tienen un poco de gasto o alguien en la clase van en «Otros». */
export const unirPaises = (filas, meta) => {
    const por = new Map(filas.map((f) => [f.key, { ...f, gasto: 0, leads: 0 }]));
    const gastoTotal = meta ? suma(meta, 'gasto') : 0;
    const otros = { key: 'otros', label: 'Otros', gasto: 0, leads: 0, clase: 0 };
    (meta || []).forEach((m) => {
        const key = m.key.toLowerCase() === 'unknown' ? SIN : m.key;
        const f = por.get(key);
        if (f) { f.gasto += m.gasto; f.leads += m.resultados; } else if (m.gasto >= gastoTotal * 0.02) {
            por.set(key, { key, label: m.label, gasto: m.gasto, leads: m.resultados });
        } else { otros.gasto += m.gasto; otros.leads += m.resultados; }
    });
    [...por.values()].filter((f) => f.key !== SIN && !f.gasto && !f.agendas && !f.llamadas && !f.cash).forEach((f) => {
        otros.clase += f.clase || 0;
        por.delete(f.key);
    });
    const lista = [...por.values()].sort((a, b) => (a.key === SIN) - (b.key === SIN)
        || (b.agendas || 0) - (a.agendas || 0) || b.gasto - a.gasto || (b.clase || 0) - (a.clase || 0));
    if (otros.gasto || otros.clase) lista.push(otros);
    return lista;
};

/** Los que más agendan contra los que más pagan. */
export const lecturaPaises = (filas) => {
    const conPais = filas.filter((f) => f.key !== SIN && f.key !== 'otros');
    const [ag, cash] = [suma(filas, 'agendas'), suma(filas, 'cash')];
    if (!ag || !cash || !conPais.length) return null;
    const mayor = (k) => conPais.reduce((m, f) => ((f[k] || 0) > (m[k] || 0) ? f : m), conPais[0]);
    const [a, c] = [mayor('agendas'), mayor('cash')];
    if (a.key === c.key) return { fuerte: `${a.label} trae el ${parte(a.agendas, ag)}% de las agendas y el ${parte(a.cash, cash)}% del cash.` };
    return {
        fuerte: `${c.label} deja el ${parte(c.cash, cash)}% del cash con el ${parte(c.agendas, ag)}% de las agendas.`,
        resto: `${a.label} trae el ${parte(a.agendas, ag)}% de las agendas y deja el ${parte(a.cash, cash)}% del cash.`,
    };
};

// Con menos presentes que esto, el close rate de un grupo no se compara: una venta lo mueve demasiado.
export const POCOS = 8;

/** El grupo que mejor cierra contra el que peor, entre los que tienen base. */
export const lecturaCierre = (filas, corte) => {
    const conBase = filas.filter((f) => f.key !== SIN && f.presentes >= POCOS);
    if (conBase.length < 2) return null;
    const t = (f) => div(f.cierres, f.presentes);
    const orden = [...conBase].sort((a, b) => t(b) - t(a));
    const [mejor, peor] = [orden[0], orden[orden.length - 1]];
    if (t(mejor) - t(peor) < 0.1) return null;
    const di = (f) => `${Math.round(100 * t(f))}% (${f.cierres} de ${f.presentes})`;
    const quien = (f) => (corte === 'segmento' ? `Segmento ${f.label}` : corte === 'pais' ? f.label : `«${f.label}»`);
    return { fuerte: `${quien(mejor)} cierra el ${di(mejor)}.`, resto: `${quien(peor)}, el ${di(peor)}.` };
};
