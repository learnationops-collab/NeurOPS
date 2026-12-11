/**
 * Las cuentas de Setting › Change (ADR-W520). El backend manda unidades (palabra × anuncio) con siete sumas por día;
 * acá se filtran, se suman y se calcula la cifra elegida. Todo es puro: la pantalla solo dibuja lo que sale de acá.
 */

const NOMBRE_FUNNEL = { lead_magnet: 'Lead magnet', direct: 'Direct sale', otro: 'Sin funnel' };
const SEP = '␟';

/** Por qué se puede filtrar y abrir una cifra. `de`: la clave de la unidad en esa dimensión. */
export const DIMS = [
    { key: 'funnel', label: 'Funnel', todos: 'Todos los funnels', de: (u) => u.funnel || 'otro', nombre: (k) => NOMBRE_FUNNEL[k] || k },
    { key: 'campana', label: 'Campaña', todos: 'Todas las campañas', de: (u) => u.campana, nombre: (k) => k },
    {
        key: 'conjunto', label: 'Conjunto', todos: 'Todos los conjuntos', de: (u) => `${u.campana}${SEP}${u.conjunto}`,
        nombre: (k) => k.split(SEP)[1], sub: (k) => k.split(SEP)[0],
    },
    { key: 'anuncio', label: 'Creativo', todos: 'Todos los creativos', de: (u) => u.anuncio, nombre: (k) => k },
    { key: 'palabra', label: 'Palabra clave', todos: 'Todas las palabras', de: (u) => u.palabra, nombre: (k) => k },
];
export const DIM = Object.fromEntries(DIMS.map(d => [d.key, d]));

/** ¿La unidad pasa los filtros? `salvo`: una dimensión que no se mira (la del propio desplegable). */
export const pasa = (u, filtros, salvo = null) => DIMS.every(d => (
    d.key === salvo || !filtros[d.key]?.length || filtros[d.key].includes(d.de(u))
));

/** Las siete sumas por día de esas unidades en un rango (`actual`, `previo`, `semana`). */
export const sumar = (unidades, rango, n, cuantas) => {
    const salida = Array.from({ length: cuantas }, () => new Array(n).fill(0));
    unidades.forEach(u => {
        const v = u.v[rango];
        if (!v) return;
        Object.entries(v).forEach(([k, vals]) => {
            const fila = salida[Number(k)];
            for (let i = 0; i < n; i += 1) fila[i] += vals[i] || 0;
        });
    });
    return salida;
};

const redondo = (v) => Math.round(v * 100) / 100;

/** La cifra por día: lo que se suma, tal cual; una tasa, sobre las sumas de ese día (0 si no hubo base). */
export const serieDe = (m, sumas, idx) => {
    if (!m.de) return sumas[idx[m.key]].map(redondo);
    const [a, b, por] = m.de;
    const arriba = sumas[idx[a]], abajo = sumas[idx[b]];
    return arriba.map((x, i) => (abajo[i] ? redondo((x * por) / abajo[i]) : 0));
};

/** La cifra del tramo [0, hasta): lo que se suma, sumado; una tasa, la del tramo (no el promedio de los días). */
export const totalDe = (m, sumas, idx, hasta) => {
    const s = (k) => sumas[idx[k]].slice(0, hasta).reduce((x, y) => x + y, 0);
    if (!m.de) return s(m.key);
    const [a, b, por] = m.de;
    const abajo = s(b);
    return abajo ? (s(a) * por) / abajo : null;
};

/** El cambio contra la referencia: puntos en un %, por ciento en el resto. `bueno`: si mejoró. */
export const cambio = (m, ahora, antes) => {
    if (ahora === null || antes === null || antes === undefined) return null;
    let valor;
    let modo;
    if (m.unidad === '%') {
        valor = Math.round((ahora - antes) * 10) / 10;
        modo = 'pts';
    } else {
        if (!antes) return null;
        valor = Math.round(((ahora - antes) / antes) * 1000) / 10;
        modo = 'pct';
    }
    const sube = valor >= 0;
    return { valor, modo, sube, bueno: m.mejor === 'bajo' ? !sube : sube };
};

/**
 * Cuánto aportó cada grupo de `dim` al cambio de la cifra contra la referencia, sobre los mismos `hasta` días.
 *
 * En lo que se suma, su diferencia. En una tasa (arriba / abajo), su arriba sobre el abajo del total: así cuenta su
 * nivel y su peso, y la suma de los aportes es el cambio de la tasa del total. Un grupo que creció con una tasa baja
 * resta aunque su propia tasa no se haya movido.
 */
export const aportes = (m, unidades, dim, refKey, idx, n, cuantas, hasta) => {
    const d = DIM[dim];
    const grupos = new Map();
    unidades.forEach(u => {
        const k = d.de(u);
        if (!grupos.has(k)) grupos.set(k, []);
        grupos.get(k).push(u);
    });
    const tramo = (sumas, k) => sumas[idx[k]].slice(0, hasta).reduce((x, y) => x + y, 0);
    const todasAhora = sumar(unidades, 'actual', n, cuantas);
    const todasAntes = refKey ? sumar(unidades, refKey, n, cuantas) : null;
    const baseAhora = m.de ? tramo(todasAhora, m.de[1]) : null;
    const baseAntes = m.de && todasAntes ? tramo(todasAntes, m.de[1]) : null;
    const filas = [];
    grupos.forEach((us, k) => {
        const ahoraS = sumar(us, 'actual', n, cuantas);
        const antesS = refKey ? sumar(us, refKey, n, cuantas) : null;
        const ahora = totalDe(m, ahoraS, idx, hasta);
        const antes = antesS ? totalDe(m, antesS, idx, hasta) : null;
        const volumen = m.de ? tramo(ahoraS, m.de[1]) : ahora;
        const volumenAntes = antesS ? (m.de ? tramo(antesS, m.de[1]) : antes) : 0;
        let aporte = null;
        if (antesS) {
            if (!m.de) aporte = (ahora || 0) - (antes || 0);
            else {
                const [a, , por] = m.de;
                const parte = (s, base) => (base ? (tramo(s, a) * por) / base : 0);
                aporte = parte(ahoraS, baseAhora) - parte(antesS, baseAntes);
            }
        }
        if (!volumen && !volumenAntes && !aporte) return;
        filas.push({ key: k, nombre: d.nombre(k), sub: d.sub ? d.sub(k) : null, ahora, antes, volumen, volumenAntes, aporte });
    });
    return filas;
};

/** Los grupos de `dim` con su serie, los `tope` de más volumen y el resto junto: el reparto de las barras. */
export const reparto = (m, unidades, dim, idx, n, cuantas, tope = 6) => {
    const d = DIM[dim];
    const grupos = new Map();
    unidades.forEach(u => {
        const k = d.de(u);
        if (!grupos.has(k)) grupos.set(k, []);
        grupos.get(k).push(u);
    });
    const volumen = (s) => (m.de ? s[idx[m.de[1]]] : s[idx[m.key]]).reduce((x, y) => x + y, 0);
    const lista = [...grupos.entries()].map(([k, us]) => {
        const s = sumar(us, 'actual', n, cuantas);
        return { k, s, vol: volumen(s) };
    }).filter(g => g.vol > 0).sort((a, b) => b.vol - a.vol);
    const top = lista.slice(0, tope).map((g, j) => ({ nombre: d.nombre(g.k), k: j, vals: serieDe(m, g.s, idx) }));
    const resto = lista.slice(tope);
    if (resto.length && !m.de) {
        const s = sumar(resto.flatMap(g => grupos.get(g.k)), 'actual', n, cuantas);
        top.push({ nombre: 'Otros', otros: true, k: top.length, vals: serieDe(m, s, idx) });
    }
    return top;
};
