/**
 * Planificador: lectura de las series diarias que manda `GET /comercial/planificador`.
 *
 * Cada cifra trae un valor por día desde `datos.desde` hasta `datos.hasta` (ayer). Con eso se suma
 * cualquier ventana, se arma la historia mes a mes y se mide la tendencia, sin otro pedido. Lo que cuenta
 * personas (se presentaron, presentaciones, ventas, señas) y el ticket vienen ya sumados por ventana
 * en `datos.ventanas`, con las reglas de Analizar.
 */

const DIA_MS = 86400000;

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
    'septiembre', 'octubre', 'noviembre', 'diciembre'];

const dos = (n) => String(n).padStart(2, '0');
export const aIso = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const deIso = (s) => new Date(`${s}T12:00:00`);
export const div = (a, b) => (b > 0 ? a / b : 0);

/** Días de lunes a viernes entre dos fechas, ambas incluidas (misma regla que el backend). */
export const habiles = (desde, hasta) => {
    let n = 0;
    for (let t = desde.getTime(); t <= hasta.getTime(); t += DIA_MS) {
        const dia = new Date(t).getDay();
        if (dia !== 0 && dia !== 6) n += 1;
    }
    return n;
};

const indice = (datos, iso) => Math.round((deIso(iso).getTime() - deIso(datos.desde).getTime()) / DIA_MS);

/** La suma de cada cifra entre dos fechas ISO, ambas incluidas. */
export const sumar = (datos, desdeIso, hastaIso) => {
    const a = Math.max(0, indice(datos, desdeIso));
    const salida = {};
    Object.entries(datos.serie).forEach(([clave, valores]) => {
        const b = Math.min(valores.length - 1, indice(datos, hastaIso));
        let total = 0;
        for (let i = a; i <= b; i += 1) total += valores[i];
        salida[clave] = total;
    });
    return salida;
};

/**
 * Una ventana lista para el modelo: `s` (sumas de las series), `p` (personas, de Analizar), días,
 * hábiles, ticket y closers. `clave`: 'mes', '7', '14', '30', '60', '90' o 'anterior'. null si no existe.
 */
export const ventanaDe = (datos, clave) => {
    const v = datos.ventanas[clave];
    if (!v) return null;
    return {
        clave, desde: v.desde, hasta: v.hasta, dias: v.dias, habiles: v.habiles,
        s: sumar(datos, v.desde, v.hasta),
        p: { personas: v.personas, asistieron: v.asistieron, presentaciones: v.presentaciones,
            ventas: v.ventas, senas: v.senas },
        ticket: v.ticket, closers: v.closers,
    };
};

/** Los días del mes en curso: los que ya cerraron (hasta ayer) y los que faltan, hoy incluido. */
export const diasDelMes = (hoyIso) => {
    const hoy = deIso(hoyIso);
    const ayer = new Date(hoy.getTime() - DIA_MS);
    const primero = new Date(hoy.getFullYear(), hoy.getMonth(), 1, 12);
    const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0, 12);
    const habTotal = habiles(primero, ultimo);
    const habPasados = primero <= ayer ? habiles(primero, ayer) : 0;
    return {
        mes: hoy.getMonth(), etiqueta: MESES[hoy.getMonth()],
        total: ultimo.getDate(), pasados: hoy.getDate() - 1, restantes: ultimo.getDate() - hoy.getDate() + 1,
        habTotal, habPasados, habRestantes: habTotal - habPasados,
        // Lunes a sábado, como cuenta el equipo los días de trabajo (ADR-W560).
        labTotal: deTrabajo(primero, ultimo), labRestantes: deTrabajo(hoy, ultimo),
        // Para dibujar el calendario (ADR-W562).
        anio: hoy.getFullYear(), primerDia: primero.getDay(), hoyDia: hoy.getDate(),
    };
};

/**
 * Las fiestas que vienen marcadas por mes (ADR-W560, ADR-W562): en diciembre, 24, 25, 26, 30 y 31. En el
 * calendario de la Proyección se tocan los días para marcarlos o desmarcarlos y se guardan con el escenario.
 */
export const FIESTAS_POR_MES = { 11: [24, 25, 26, 30, 31] };

/** El día `d` del mes es de trabajo (lunes a sábado). */
export const esDeTrabajo = (dias, d) => new Date(dias.anio, dias.mes, d, 12).getDay() !== 0;

/**
 * Los días de fiesta que cuentan: sólo los de trabajo de hoy en adelante. `pedido`: la lista guardada,
 * un número (de antes de ADR-W562: los marcados del mes primero, después desde el final) o nada (los del mes).
 */
export const fiestasDe = (dias, pedido) => {
    const libres = [];
    for (let d = dias.hoyDia; d <= dias.total; d += 1) if (esDeTrabajo(dias, d)) libres.push(d);
    const orden = (xs) => [...new Set(xs)].sort((x, y) => x - y);
    if (Array.isArray(pedido)) return orden(pedido.map(Number).filter(d => libres.includes(d)));
    const base = (FIESTAS_POR_MES[dias.mes] || []).filter(d => libres.includes(d));
    const n = pedido === null || pedido === undefined ? base.length : Math.max(0, Math.round(Number(pedido) || 0));
    return orden([...base, ...libres.filter(d => !base.includes(d)).reverse()].slice(0, n));
};

/**
 * `dias` sin las fiestas (una lista de días). `quedan`: días de trabajo que faltan (lunes a sábado). El
 * ritmo es por día de lunes a viernes (lo del sábado ya está adentro), así que `habRestantes` se achica
 * en la misma proporción: 14 de lunes a viernes × 12 de 17 días de trabajo ≈ 9.9.
 */
export const conDiasMenos = (dias, fiestas) => {
    const menos = fiestas.length;
    const quedan = Math.max(0, dias.labRestantes - menos);
    const k = dias.labRestantes > 0 ? quedan / dias.labRestantes : 0;
    return { ...dias, fiestas, menos, quedan, labTotal: dias.labTotal - menos, habSinMenos: dias.habRestantes, habRestantes: dias.habRestantes * k };
};

/** Días de trabajo (lunes a sábado) entre dos fechas, con las dos (ADR-W560). */
const deTrabajo = (desde, hasta) => {
    let n = 0;
    for (let t = desde.getTime(); t <= hasta.getTime(); t += DIA_MS) if (new Date(t).getDay() !== 0) n += 1;
    return n;
};

/** Los meses que se simulan, empezando por el actual, con sus días hábiles. */
export const mesesAdelante = (hoyIso, cuantos) => {
    const hoy = deIso(hoyIso);
    const actual = diasDelMes(hoyIso);
    return Array.from({ length: cuantos }, (_, i) => {
        const primero = new Date(hoy.getFullYear(), hoy.getMonth() + i, 1, 12);
        const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + i + 1, 0, 12);
        return {
            clave: aIso(primero).slice(0, 7), etiqueta: MESES[primero.getMonth()], actual: i === 0,
            habiles: i === 0 ? actual.habTotal : habiles(primero, ultimo),
            restantes: i === 0 ? actual.habRestantes : habiles(primero, ultimo),
        };
    });
};

/**
 * La historia mes a mes de una cifra: cada mes cerrado de la serie con su `total`, cuánto llevaba
 * `hastaDia` (al mismo día del mes que ayer) y el `resto`; y el mes en curso con lo `hecho`.
 */
export const historiaDe = (datos, clave) => {
    const valores = datos.serie[clave];
    const inicio = deIso(datos.desde);
    const corte = diasDelMes(datos.hoy).pasados;
    const mesActual = datos.hoy.slice(0, 7);
    const meses = new Map();
    valores.forEach((v, i) => {
        const d = new Date(inicio.getTime() + i * DIA_MS);
        const k = aIso(d).slice(0, 7);
        const m = meses.get(k) || { clave: k, etiqueta: MESES[d.getMonth()], total: 0, hastaDia: 0 };
        m.total += v;
        if (d.getDate() <= corte) m.hastaDia += v;
        meses.set(k, m);
    });
    const cerrados = [...meses.values()].filter(m => m.clave !== mesActual)
        .map(m => ({ ...m, resto: m.total - m.hastaDia }));
    return { cerrados, hecho: meses.get(mesActual)?.total || 0 };
};

/** El promedio de los últimos `n` meses cerrados de una historia: `{total, hastaDia, resto, error}`. */
export const promedioDe = (historia, n = 3) => {
    const ultimos = historia.cerrados.slice(-n);
    if (!ultimos.length) return { total: 0, hastaDia: 0, resto: 0, error: 0.5, meses: 0 };
    const media = (campo) => ultimos.reduce((a, m) => a + m[campo], 0) / ultimos.length;
    const resto = media('resto');
    // Cuánto se movió el resto entre esos meses: el rango de la cuota proyectada.
    const desvio = Math.sqrt(ultimos.reduce((a, m) => a + (m.resto - resto) ** 2, 0) / ultimos.length);
    return { total: media('total'), hastaDia: media('hastaDia'), resto, meses: ultimos.length,
        error: resto > 0 ? Math.min(0.6, desvio / resto) : 0.5 };
};

/** Ritmo diario de los últimos `reciente` días contra los `previo` anteriores: `{ahora, antes, pct}`. */
export const tendenciaDe = (datos, claves, reciente = 7, previo = 28) => {
    const lista = [].concat(claves);
    const n = datos.serie[lista[0]].length;
    const media = (a, b) => {
        let total = 0;
        lista.forEach(c => { for (let i = Math.max(0, a); i < b; i += 1) total += datos.serie[c][i]; });
        return b - Math.max(0, a) > 0 ? total / (b - Math.max(0, a)) : 0;
    };
    const ahora = media(n - reciente, n);
    const antes = media(n - reciente - previo, n - reciente);
    return { ahora, antes, pct: antes > 0 ? ((ahora - antes) / antes) * 100 : null };
};

/** Las últimas `semanas` sumas semanales de una o varias cifras, de la más vieja a la más nueva. */
export const porSemana = (datos, claves, semanas = 10) => {
    const lista = [].concat(claves);
    const n = datos.serie[lista[0]].length;
    return Array.from({ length: semanas }, (_, k) => {
        const fin = n - (semanas - 1 - k) * 7;
        let total = 0;
        lista.forEach(c => { for (let i = Math.max(0, fin - 7); i < fin; i += 1) total += datos.serie[c][i]; });
        return total;
    });
};
