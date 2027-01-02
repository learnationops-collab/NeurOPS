/**
 * Diferencias: lo que se calcula sin pantalla. Dos lados (Mario, 04/12/2026): «Equipo», lo que reportó
 * el equipo en el sistema, y «Bancos», lo que entró de verdad por Stripe y Hotmart. Cada fila dice qué
 * pasó en pocas palabras y con qué otra fila suelta puede ir (correo o nombre parecido, mismo monto).
 */
import { verMonto } from '../app/montos';

export const PASARELAS = { stripe: 'Stripe', hotmart: 'Hotmart', paypal: 'PayPal' };
/** Los colores de Procesadores, para reconocer la plataforma igual en las dos pantallas. */
export const COLOR_PASARELA = { stripe: 'var(--neu)', hotmart: 'var(--amb)', paypal: 'var(--vio)' };

/** Hasta acá una diferencia es chica (redondeos, un cupón, el cambio de moneda). */
export const UMBRAL_CHICA = 10;

/**
 * El cambio de moneda: Hotmart cobra en la moneda del comprador y convierte de más (entre 4 % y 6 %), y un
 * link de Stripe en moneda local no da justo. Hasta 7 % el servidor da la fila por buena (`cambio`) y no
 * queda pendiente (Mario, 24/12/2026): en noviembre eligió siempre «vale el de equipo».
 */
export const esCambio = (fila) => !!fila.cambio;

export const ESTADOS = {
    monto_distinto: { label: 'Monto distinto', tono: 'warning' },
    sin_reportar: { label: 'Sin reportar', tono: 'info' },
    sin_ingreso: { label: 'Sin ingreso', tono: 'error' },
    coincide: { label: 'Coincide', tono: 'success' },
};

/** El tipo de la fila: el estado, con el monto distinto partido por tamaño. */
export const tipoDe = (fila) => (fila.estado !== 'monto_distinto' ? fila.estado
    : Math.abs(fila.diferencia) < UMBRAL_CHICA ? 'chica' : 'grande');

/** Qué pasó, dicho con los dos lados. */
export const TIPOS = {
    sin_reportar: { label: 'En bancos, no en equipo', tono: 'info' },
    sin_ingreso: { label: 'En equipo, no en bancos', tono: 'error' },
    grande: { label: 'Montos distintos', tono: 'error' },
    chica: { label: 'Diferencia chica', tono: 'warning' },
    coincide: { label: 'Coincide', tono: 'success' },
};

export const FILTROS = [
    { key: 'pendientes', label: 'Pendientes' },
    { key: 'sin_reportar', label: 'En bancos, no en equipo' },
    { key: 'sin_ingreso', label: 'En equipo, no en bancos' },
    { key: 'grande', label: 'Montos distintos' },
    { key: 'chica', label: `Diferencia chica (menos de $${UMBRAL_CHICA})` },
    { key: 'coincide', label: 'Coinciden' },
    { key: 'revisadas', label: 'Revisadas' },
    { key: 'todas', label: 'Todas' },
];

export const REGLA = 'Equipo es lo que se reportó en el sistema; Bancos, lo que entró por Stripe, Hotmart y PayPal. '
    + 'Van juntos si son de la misma persona (mismo correo, el de su ficha, o dos palabras del nombre) y están a 3 '
    + 'días o menos. Primero el mismo monto, después dos o tres cobros que lo sumen y al final la misma persona con '
    + 'otro monto. Lo que queda suelto de un lado se compara con lo suelto del otro: la misma persona en otra '
    + 'plataforma, el mismo monto a menos de 12 horas si no hay otro posible, o un pago que suma justo dos o tres '
    + 'ventas reportadas juntas. Una diferencia de hasta 7 % es el cambio de moneda y no queda pendiente.';

export const pendiente = (fila) => fila.estado !== 'coincide' && !fila.revisada;

/** Si la fila entra en el filtro elegido. */
export const pasaFiltro = (fila, filtro) => {
    if (filtro === 'todas') return true;
    if (filtro === 'revisadas') return !!fila.revisada;
    if (filtro === 'pendientes') return pendiente(fila);
    if (filtro === 'coincide') return fila.estado === 'coincide';
    if (filtro === 'chica' || filtro === 'grande') return tipoDe(fila) === filtro && !fila.revisada;
    return fila.estado === filtro && !fila.revisada;
};

export const normal = (texto) => String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export const textoDeFila = (fila) => [
    fila.venta?.nombre, fila.venta?.email, fila.venta?.tipo_pago, PASARELAS[fila.pasarela], fila.reportado, fila.ingresado,
    ...fila.movimientos.flatMap((m) => [m.nombre, m.email, m.nota]),
].map(normal).join(' ');

export const dia = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '—');
/** Día y hora («30/11 · 22:23»): a qué hora se reportó o se cobró. */
export const diaHora = (iso) => (iso ? `${dia(iso)} · ${iso.slice(11, 16)}` : '—');
export const nCobros = (n) => `${n} ${n === 1 ? 'cobro' : 'cobros'}`;
export const esTransferencia = (medio) => normal(medio).includes('transfer');
export const nombreDe = (fila) => fila.venta?.nombre || fila.movimientos[0]?.nombre || fila.movimientos[0]?.cliente_nombre
    || fila.movimientos[0]?.email || 'Sin nombre';
export const emailDe = (fila) => fila.venta?.email || fila.movimientos[0]?.email || null;

/** Cuánto se quedó la pasarela de esos cobros (si el CSV trae el neto). */
export const comisionDe = (cobros) => {
    const con = cobros.filter((m) => m.neto != null && !m.bruto_desconocido);
    return con.length ? Math.round(con.reduce((s, m) => s + (m.bruto - m.neto), 0) * 100) / 100 : null;
};

/** Lo que dice el toast de un CSV subido. */
export const resumenDeCarga = (r) => {
    const nombre = r.archivo || 'El archivo';
    if (!r.nuevas && r.corregidas) return `${nombre}: ${r.corregidas} ${r.corregidas === 1 ? 'cobro corregido' : 'cobros corregidos'}`;
    if (!r.nuevas) return `${nombre}: ya estaba subido (${nCobros(r.repetidas)} repetidos)`;
    return [`${nombre}: ${r.nuevas} ${r.nuevas === 1 ? 'cobro nuevo' : 'cobros nuevos'} de ${PASARELAS[r.pasarela]}`,
        r.repetidas ? `${r.repetidas} ya estaban` : null,
        r.corregidas ? `${r.corregidas} ${r.corregidas === 1 ? 'corregido' : 'corregidos'}` : null,
        r.omitidas ? `${r.omitidas} ${r.omitidas === 1 ? 'fila omitida' : 'filas omitidas'}` : null,
        // El cierre de mes de la verificación de pagos (ADR-W106).
        r.verificacion?.verificados ? `${r.verificacion.verificados} pagos verificados` : null,
        r.verificacion?.no_cuadran ? `${r.verificacion.no_cuadran} no cuadran` : null,
    ].filter(Boolean).join(' · ');
};

// ------------------------------------------------------------------------------------------------
// Con qué puede ir una fila suelta

const MOTIVOS = { misma_persona: 'misma persona', mismo_monto: 'mismo monto', otra_pasarela: 'otra plataforma' };
// Nombres de pila tan comunes que compartirlos no dice nada.
const COMUNES = new Set(['maria', 'jose', 'juan', 'luis', 'carlos', 'jesus', 'manuel', 'daniel', 'david', 'andrea',
    'laura', 'paula', 'carla', 'jorge', 'miguel', 'angel', 'ana', 'del', 'los', 'las']);

const local = (email) => normal(String(email || '').split('@')[0]).replace(/[^a-z]/g, '');
const palabras = (nombre) => normal(nombre).split(/[^a-z]+/).filter((p) => p.length >= 4 && !COMUNES.has(p));

const distancia = (a, b) => {
    const fila = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
        let previo = fila[0];
        fila[0] = i;
        for (let j = 1; j <= b.length; j += 1) {
            const guardado = fila[j];
            fila[j] = Math.min(fila[j] + 1, fila[j - 1] + 1, previo + (a[i - 1] === b[j - 1] ? 0 : 1));
            previo = guardado;
        }
    }
    return fila[b.length];
};

export const correoParecido = (a, b) => {
    const [x, y] = [local(a), local(b)];
    if (x.length < 4 || y.length < 4) return false;
    const corto = Math.min(x.length, y.length);
    return x === y || (corto >= 5 && (x.includes(y) || y.includes(x))) || (corto >= 6 && distancia(x, y) <= 2);
};

export const nombreParecido = (a, b) => {
    const otras = palabras(b);
    return palabras(a).some((p) => otras.some((q) => q === p || (Math.min(p.length, q.length) >= 5 && distancia(p, q) <= 1)));
};

const ladoDe = (fila) => (fila.venta && !fila.movimientos.length ? 'equipo'
    : !fila.venta && fila.movimientos.length ? 'bancos' : null);

const datosDe = (fila) => (fila.venta
    ? { nombre: fila.venta.nombre, email: fila.venta.email, monto: fila.venta.monto, fecha: fila.venta.fecha, pasarela: fila.pasarela }
    : { nombre: fila.movimientos[0]?.nombre, email: fila.movimientos[0]?.email, monto: fila.ingresado,
        fecha: fila.movimientos[0]?.fecha, pasarela: fila.pasarela });

export const dias = (a, b) => Math.abs(new Date(a) - new Date(b)) / 86400000;

/**
 * Las filas del otro lado con las que puede ir una fila suelta, lo más probable primero: las que ve el
 * backend (misma persona, mismo monto, otra plataforma) y, entre lo suelto de los dos lados, correo o
 * nombre parecido y el mismo monto cerca. Cada pista trae sus razones en pocas palabras.
 */
export const pistasDe = (fila, filas) => {
    const lado = ladoDe(fila);
    if (!lado || fila.estado === 'coincide') return [];
    const propio = datosDe(fila);
    const pistas = new Map();
    const sumar = (otra, datos, razon, peso, ocupado = false) => {
        const clave = otra?.clave || `${datos.nombre}|${datos.monto}|${datos.fecha}`;
        const p = pistas.get(clave) || { clave, fila: otra, ...datos, razones: [], peso: 0, ocupado };
        if (!p.razones.includes(razon)) { p.razones.push(razon); p.peso += peso; }
        pistas.set(clave, p);
    };
    (fila.candidatos || []).forEach((c) => {
        const otra = filas.find((f) => (c.tipo === 'venta' ? f.venta?.id === c.id : f.movimientos.some((m) => m.id === c.id)));
        sumar(otra, { nombre: c.nombre, email: c.email, monto: c.monto, fecha: c.fecha, pasarela: c.pasarela, id: c.id, tipo: c.tipo },
            MOTIVOS[c.motivo] || c.motivo, c.motivo === 'misma_persona' ? 3 : 1, c.ocupado);
    });
    const opuesto = lado === 'equipo' ? 'bancos' : 'equipo';
    filas.forEach((otra) => {
        if (otra === fila || ladoDe(otra) !== opuesto || otra.revisada) return;
        const d = datosDe(otra);
        if (dias(d.fecha, propio.fecha) > 10) return;
        if (propio.email && d.email && normal(propio.email) !== normal(d.email) && correoParecido(propio.email, d.email)) sumar(otra, d, 'correo parecido', 3);
        if (nombreParecido(propio.nombre, d.nombre)) sumar(otra, d, 'nombre parecido', 2);
        if (Math.abs(d.monto - propio.monto) < 1 && dias(d.fecha, propio.fecha) <= 3) sumar(otra, d, 'mismo monto', 1);
    });
    return [...pistas.values()].sort((a, b) => b.peso - a.peso).slice(0, 4);
};

/** La pista en una línea: «¿Flor MacQuhae? · $150,00 · mismo día · mismo monto». */
export const pistaCorta = (p, fila) => {
    const f = fila && (fila.venta?.fecha || fila.movimientos[0]?.fecha);
    const d = f && p.fecha ? Math.round((new Date(p.fecha) - new Date(f)) / 86400000) : null;
    const cuando = d == null ? null : d === 0 ? 'mismo día' : `${Math.abs(d)} ${Math.abs(d) === 1 ? 'día' : 'días'} ${d > 0 ? 'después' : 'antes'}`;
    return [`¿${p.nombre || 'Sin nombre'}?`, verMonto(p.monto), cuando, ...p.razones].filter(Boolean).join(' · ');
};
