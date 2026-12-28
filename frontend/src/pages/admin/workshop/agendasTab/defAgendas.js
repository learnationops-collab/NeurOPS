import { TABLAS } from '../../../comercial/components/tablasDef';

/**
 * Pestaña Agendas de Workshop (ADR-W326): las agendas de los talleres elegidos, filtradas con las MISMAS facetas
 * que Revisar › Agendas de la Dirección comercial (`tablasDef`), más el taller y el embudo de cada una.
 */
const DE_REVISAR = Object.fromEntries(TABLAS.agendas.facetas.map((fa) => [fa.key, fa]));

const claseDe = (iso) => (iso ? `Clase del ${iso.slice(8, 10)}/${iso.slice(5, 7)}` : null);

export const EMBUDO = { vivo: 'Taller en vivo', landing: 'Grabación' };

export const DEF_AGENDAS_WS = {
    facetas: [
        { key: 'taller', label: 'Taller', de: (f) => f.taller || null },
        { key: 'embudo', label: 'Embudo', de: (f) => EMBUDO[f.embudo] || null },
        // De qué anuncio vino y qué clase mostraba la landing en ese momento (ADR-W683). Solo si reservó desde el mismo navegador.
        { key: 'anuncio', label: 'Anuncio', de: (f) => f.anuncio || null },
        { key: 'clic_taller', label: 'Semana del anuncio', de: (f) => (f.anuncio ? claseDe(f.clic_taller) : null) },
        DE_REVISAR.closer,
        DE_REVISAR.fuente,
        DE_REVISAR.canal,
        DE_REVISAR.segmento,
        DE_REVISAR.pais,
        { ...DE_REVISAR.post_call, label: 'Resultado' },
        DE_REVISAR.asistio,
        DE_REVISAR.presento,
    ],
};

/** Con qué fecha cae cada agenda en un día: cuándo se creó, cuándo es la reunión o el día de su taller. */
export const BASES = [
    { value: 'creacion', label: 'Creación', dia: (f) => f.creada?.slice(0, 10) || null },
    { value: 'reunion', label: 'Reunión', dia: (f) => f.fecha?.slice(0, 10) || null },
    { value: 'taller', label: 'Taller', dia: (f) => f.taller_fecha?.slice(0, 10) || null },
];
export const baseDe = (valor) => BASES.find((b) => b.value === valor) || BASES[0];

/** Por qué se colorean las barras de cada día. `tono`: el color propio de un grupo (el del chip del resultado). */
export const COLORES = [
    { value: 'closer', label: 'Closer', de: (f) => f.closer || 'Sin closer' },
    { value: 'fuente', label: 'Fuente', de: (f) => f.fuente || 'Sin fuente' },
    { value: 'embudo', label: 'Embudo', de: (f) => EMBUDO[f.embudo] || 'Otro' },
    { value: 'anuncio', label: 'Anuncio', de: (f) => f.anuncio || 'Sin dato del anuncio' },
    { value: 'pais', label: 'País', de: (f) => f.pais_nombre || 'Sin país' },
    { value: 'resultado', label: 'Resultado', de: (f) => f.post_call?.label || 'Sin resultado',
        tono: (f) => (f.post_call?.tone ? `var(--${f.post_call.tone})` : null) },
];
export const colorDe = (valor) => COLORES.find((c) => c.value === valor) || COLORES[0];

/** El filtro de agendas en la URL (`af`): `{f: facetas, m: modo}` sin vacíos y en orden, así dos iguales dan el mismo texto. */
export const leerFiltro = (texto) => {
    try {
        const dato = JSON.parse(texto || '{}');
        return { facetas: dato.f && typeof dato.f === 'object' ? dato.f : {}, modo: dato.m === 'no_cumple' ? 'no_cumple' : 'todas' };
    } catch (e) {
        console.error(`Filtro de agendas en la URL: ${e}`);
        return { facetas: {}, modo: 'todas' };
    }
};

export const escribirFiltro = ({ facetas, modo }) => {
    const f = Object.fromEntries(Object.keys(facetas || {}).sort()
        .filter((k) => (facetas[k] || []).length).map((k) => [k, [...facetas[k]].sort()]));
    if (!Object.keys(f).length) return null;
    return JSON.stringify(modo === 'no_cumple' ? { f, m: modo } : { f });
};
