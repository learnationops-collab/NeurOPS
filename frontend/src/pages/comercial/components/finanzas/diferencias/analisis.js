/**
 * Diferencias › Accionar: lo que la ventana encuentra sola (Mario, 04/12/2026). Mira TODAS las filas,
 * también las que ya tienen pareja, y busca pagos de la misma persona cerca de la fecha: el otro cobro
 * de un pago partido en dos (el que completa la diferencia), otra venta reportada el mismo día (¿está
 * repetida?) o cobros que juntos suman lo reportado. Misma persona: misma persona en la base, mismo
 * correo o parecido, o el nombre parecido, de quien figura en la venta o de quien pagó.
 */
import { money } from '../app/modelo';
import { correoParecido, dia, dias, emailDe, nombreDe, nombreParecido, normal } from './modelo';

const VENTANA = 5;   // días alrededor de la fecha
const VENTANA_CSV = 3;   // los días después de una venta en que el backend busca sus cobros (`VENTANA`)
const r2 = (n) => Math.round(n * 100) / 100;

const identidades = (fila) => [
    ...(fila.venta ? [{ uuid: fila.venta.person_uuid, email: fila.venta.email, nombre: fila.venta.nombre }] : []),
    ...fila.movimientos.map((m) => ({ uuid: m.person_uuid, email: m.email, nombre: m.nombre })),
];

const mismaPersona = (a, b) => (a.uuid && b.uuid && a.uuid === b.uuid)
    || (a.email && b.email && (normal(a.email) === normal(b.email) || correoParecido(a.email, b.email)))
    || (a.nombre && b.nombre && nombreParecido(a.nombre, b.nombre));

const deLaPersona = (ids, otro) => ids.some((i) => mismaPersona(i, otro));
const fechaDe = (fila) => fila.venta?.fecha || fila.movimientos[0]?.fecha;
const suelta = (otra, lado) => !otra.revisada && (lado === 'bancos' ? !otra.venta && otra.movimientos.length > 0 : otra.venta && !otra.movimientos.length);

/** [{texto, monto, fecha, pasarela, fuerte, fila, unible}], lo más importante primero. */
export const analisisDe = (fila, filas, pasarelas = {}) => {
    if (fila.estado === 'coincide') return [];
    const ids = identidades(fila);
    const fecha = fechaDe(fila);
    if (!fecha) return [];
    const falta = fila.venta ? r2(fila.venta.monto - (fila.ingresado || 0)) : 0;
    const hallazgos = [];
    const cobrosAparte = [];

    filas.forEach((otra) => {
        if (otra === fila) return;
        otra.movimientos.forEach((m) => {
            if (dias(m.fecha, fecha) > VENTANA || !deLaPersona(ids, { uuid: m.person_uuid, email: m.email, nombre: m.nombre })) return;
            cobrosAparte.push({ m, otra });
            const base = { monto: m.bruto, fecha: m.fecha, pasarela: m.pasarela, email: m.email, nombre: m.nombre, uuid: m.person_uuid,
                fila: otra, unible: fila.venta && suelta(otra, 'bancos') };
            if (falta > 0.5 && Math.abs(m.bruto - falta) < 1) {
                hallazgos.push({ ...base, fuerte: true, completa: true, peso: 5,
                    texto: `Partido en dos: otro cobro de ${money(m.bruto)} el ${dia(m.fecha)} completa los ${money(fila.venta.monto)}` });
            } else if (otra.venta) {
                hallazgos.push({ ...base, peso: 2, texto: `Otro cobro de la misma persona el ${dia(m.fecha)}, ya va con una venta de ${money(otra.venta.monto)}` });
            } else {
                hallazgos.push({ ...base, peso: 3, texto: `Otro cobro de la misma persona el ${dia(m.fecha)}` });
            }
        });
        const v = otra.venta;
        if (v && dias(v.fecha, fecha) <= VENTANA && deLaPersona(ids, { uuid: v.person_uuid, email: v.email, nombre: v.nombre })) {
            const repetida = fila.venta && Math.abs(v.monto - fila.venta.monto) < 1 && dias(v.fecha, fila.venta.fecha) < 1;
            hallazgos.push({ monto: v.monto, fecha: v.fecha, pasarela: otra.pasarela, email: v.email, nombre: v.nombre, uuid: v.person_uuid, fila: otra, unible: !fila.venta && suelta(otra, 'equipo'),
                fuerte: repetida, peso: repetida ? 4 : 2,
                texto: repetida ? `¿Repetida? Otra venta de la misma persona, mismo monto y mismo día`
                    : `${fila.venta ? 'Otra venta' : 'Una venta'} reportada de la misma persona el ${dia(v.fecha)}` });
        }
    });

    // Varios cobros sueltos de la persona que, con lo que ya llegó, suman lo reportado.
    const sueltos = cobrosAparte.filter(({ otra }) => suelta(otra, 'bancos'));
    if (falta > 0.5 && sueltos.length > 1 && Math.abs(r2(sueltos.reduce((s, x) => s + x.m.bruto, 0)) - falta) < 1) {
        hallazgos.unshift({ monto: falta, fecha, pasarela: null, fila: null, unible: false, fuerte: true, sinVinculo: true, peso: 6,
            texto: `${sueltos.length} cobros más de la misma persona suman los ${money(falta)} que faltan` });
    }
    // El CSV no cubre los días después de la venta (Mario, 04/12/2026: Monica Rocca pagó $250 el 30/11 a
    // las 22:15 y $250 el 1/12 a las 0:07): la otra parte puede estar en un CSV que falta subir.
    const csv = pasarelas[fila.pasarela];
    const sinCubrir = csv?.hasta && new Date(csv.hasta) < new Date(new Date(fecha).getTime() + VENTANA_CSV * 864e5);
    if ((falta > 0.5 || (fila.venta && !fila.movimientos.length)) && sinCubrir && !hallazgos.some((h) => h.completa)) {
        const nombre = fila.pasarela === 'hotmart' ? 'Hotmart' : 'Stripe';
        hallazgos.push({ monto: falta || fila.venta.monto, fecha, pasarela: fila.pasarela, fila: null, unible: false, fuerte: true, sinVinculo: true, peso: 4,
            texto: `El CSV de ${nombre} llega hasta el ${dia(csv.hasta)}: lo que falta puede haber entrado después. Subí el CSV con los días siguientes` });
    }
    return hallazgos.sort((a, b) => b.peso - a.peso).slice(0, 5);
};

/** Lo que se compara de una fila: su monto, fecha, procesador y quién. */
export const propioDe = (fila) => ({
    monto: fila.venta?.monto ?? fila.ingresado, fecha: fechaDe(fila), pasarela: fila.pasarela,
    email: emailDe(fila), nombre: nombreDe(fila), uuid: fila.venta?.person_uuid || fila.movimientos[0]?.person_uuid,
});

/**
 * Qué une a dos pagos y qué no (Mario, 04/12/2026): [texto, true (une) | false (no) | null (dato)].
 * La fecha siempre se dice: mismo día o cuántos días antes o después.
 */
export const vinculoDe = (propio, otro, completa = false) => {
    const L = [];
    if (propio.uuid && otro.uuid && propio.uuid === otro.uuid) L.push(['Misma persona', true]);
    const d = Math.round((new Date(otro.fecha) - new Date(propio.fecha)) / 86400000);
    L.push(d === 0 ? ['Mismo día', true] : [`${Math.abs(d)} ${Math.abs(d) === 1 ? 'día' : 'días'} ${d > 0 ? 'después' : 'antes'}`, null]);
    if (completa) L.push(['Completa lo que falta', true]);
    else L.push(Math.abs((otro.monto || 0) - (propio.monto || 0)) < 1 ? ['Mismo monto', true] : ['Otro monto', false]);
    if (propio.pasarela && otro.pasarela) L.push(propio.pasarela === otro.pasarela ? ['Mismo procesador', true] : ['Otro procesador', false]);
    if (propio.email && otro.email) {
        L.push(normal(propio.email) === normal(otro.email) ? ['Mismo correo', true]
            : correoParecido(propio.email, otro.email) ? ['Correo parecido', true] : ['Otro correo', false]);
    }
    if (propio.nombre && otro.nombre) {
        L.push(normal(propio.nombre) === normal(otro.nombre) ? ['Mismo nombre', true]
            : nombreParecido(propio.nombre, otro.nombre) ? ['Nombre parecido', true] : ['Otro nombre', false]);
    }
    return L;
};
