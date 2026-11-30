// Las fases del setting (ADR-W184, estructura de setting de Mario, 20/11/2026): subdividen las tres etapas
// (Automática, Manual, Agendamiento). El servidor guarda solo el id (app/automatizaciones/fases.py). Lo que se
// manda en cada fase vive en la Guía del setting, editable desde el Inbox (`../guia/`, ADR-W197).

export const TRAMOS = {
    auto: { nombre: 'Automática', color: 'var(--info)' },
    manual: { nombre: 'Manual', color: '#7D63E6' },
    agenda: { nombre: 'Agendamiento', color: 'var(--warning)' },
    salida: { nombre: 'Sale del embudo', color: 'var(--error)' },
};

export const FASES = [
    { id: 'apertura', n: 1, tramo: 'auto', label: 'Apertura' },
    { id: 'conexion', n: 2, tramo: 'manual', label: 'Conexión y situación actual', corto: 'Conexión' },
    { id: 'dolor', n: 3, tramo: 'manual', label: 'Dolor' },
    { id: 'consecuencia', n: 4, tramo: 'manual', label: 'Consecuencia / urgencia', corto: 'Consecuencia' },
    { id: 'compromiso', n: 5, tramo: 'manual', label: 'Compromiso' },
    { id: 'propuesta', n: 6, tramo: 'manual', label: 'Propuesta de agenda', corto: 'Propuesta' },
    { id: 'link', n: 7, tramo: 'agenda', label: 'Link' },
    { id: 'confirmacion', n: 8, tramo: 'agenda', label: 'Confirmación' },
    { id: 'nolead', n: '×', tramo: 'salida', label: 'No lead (descalificado)', corto: 'No lead' },
    { id: 'inabrible', n: '–', tramo: 'salida', label: 'In-abrible' },
];

const BASE = FASES.filter((f) => f.tramo !== 'salida');
const SALIDAS = FASES.filter((f) => f.tramo === 'salida');

/**
 * Conversión puede sumar etapas entre las de siempre (ADR-W307). El servidor las manda en `/inbox/estado`
 * (`fases_conversion`: [{id, nombre, tramo}]) y quedan acá, en la misma lista, para todo lo que la importa. Las de
 * siempre conservan su nombre largo y corto.
 */
export function fijarFasesConversion(lista) {
    if (!Array.isArray(lista) || !lista.length) return;
    const embudo = lista.map((f, i) => {
        const base = BASE.find((b) => b.id === f.id);
        return base ? { ...base, n: i + 1 } : { id: f.id, n: i + 1, tramo: TRAMOS[f.tramo] ? f.tramo : 'manual', label: f.nombre, nueva: true };
    });
    FASES.splice(0, FASES.length, ...embudo, ...SALIDAS);
}

const embudo = () => FASES.filter((f) => f.tramo !== 'salida').map((f) => f.id);
export const delEmbudo = () => FASES.filter((f) => f.tramo !== 'salida');
export const faseDe = (id) => FASES.find((f) => f.id === id) || FASES[0];
export const corto = (f) => f.corto || f.label;
export const colorDe = (f) => (TRAMOS[f.tramo] || TRAMOS.manual).color;
export const ordenDe = (id) => embudo().indexOf(id);
/** La que sigue en el embudo, o null en la última y en las salidas. */
export const siguiente = (id) => { const e = embudo(); const i = e.indexOf(id); return i >= 0 && i < e.length - 1 ? faseDe(e[i + 1]) : null; };
