import { PAISES } from '../../../agendas_v2/core/catalogos';

// Los países donde hay más leads: la hora que cada uno ve en la landing (crear-evento y las de clase).
const ORDEN = ['MX', 'CO', 'PE', 'EC', 'VE', 'BO', 'CL', 'AR', 'ES', 'US'];

// Nombre corto donde el del catálogo no entra en la tarjeta.
const CORTO = { US: 'EE. UU.' };

export const PAISES_LANDING = ORDEN.map((c) => {
    const pais = PAISES.find((p) => p.c === c);
    return { c, n: CORTO[c] || pais.n, zona: pais.z[0][0] };
});

export const LANDING_EVENTO = 'https://institute.thelearnation.com/crear-evento/';

const formato = (opciones, zona, idioma = 'es') => new Intl.DateTimeFormat(idioma, { ...opciones, timeZone: zona });

/** '20:00' en esa zona. */
export const horaEn = (iso, zona) => formato({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, zona).format(new Date(iso));

/** 'YYYY-MM-DD' en esa zona. */
export const diaEn = (iso, zona) => formato({ year: 'numeric', month: '2-digit', day: '2-digit' }, zona, 'en-CA').format(new Date(iso));

/** 'mar' en esa zona: para marcar al país donde el taller cae otro día. */
export const diaSemanaEn = (iso, zona) => formato({ weekday: 'short' }, zona).format(new Date(iso)).replace('.', '');
