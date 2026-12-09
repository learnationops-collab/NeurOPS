// Marketing › Rendimiento (ADR-W444, W449): cómo se juzga una palabra clave contra las referencias de Ajustes.
// El backend solo cuenta (rendimiento_setting_service); los costos, el tono, el veredicto y el diagnóstico salen de acá.

/** Las cifras que se juzgan: `costo` = más bajo es mejor. */
export const CIFRAS = {
    ent: { label: 'Costo por entrante', costo: true },
    cual: { label: 'Costo por cualificado', costo: true },
    pcual: { label: '% cualificado en la conversación', pct: true },
    age: { label: 'Costo por agenda', costo: true },
    ab: { label: '% de agendas A+B', pct: true },
    cac: { label: 'CAC (costo por venta)', costo: true },
    roas: { label: 'ROAS New Cash', veces: true },
};

export const ETAPAS = [
    { value: 'auto', label: 'Automático' }, { value: 'cual', label: 'Cualificado' },
    { value: 'agenda', label: 'Agenda' }, { value: 'venta', label: 'Venta' },
];

const div = (a, b) => (b ? a / b : null);

/** Las cifras de una fila (o del total). `cohorte`: ventas de quienes entraron en el período; si no, las cobradas. */
export const metricasDe = (r, cohorte = true) => {
    const ventas = cohorte ? r.ventas_cohorte : r.ventas;
    const nc = cohorte ? r.new_cash_cohorte : r.new_cash;
    return {
        ventas, nc,
        ent: div(r.gasto, r.entrantes), cual: div(r.gasto, r.cualificados),
        pcual: r.entrantes ? (r.cualificados * 100) / r.entrantes : null,
        age: div(r.gasto, r.agendas), ab: r.agendas ? (r.agendas_ab * 100) / r.agendas : null,
        cac: ventas && r.gasto ? r.gasto / ventas : null, roas: r.gasto ? nc / r.gasto : null,
    };
};

/** El valor de referencia de una cifra: el fijo o el promedio histórico (null si la historia no tiene dato). */
export const refDe = (refs, k) => {
    const c = refs?.cifras?.[k];
    if (!c) return null;
    return c.modo === 'fijo' ? c.fijo : c.hist;
};

/** Cuánto mejor (+) o peor (−) que la referencia, como fracción. */
export const desvio = (refs, k, v) => {
    const ref = refDe(refs, k);
    if (v == null || !ref) return null;
    return CIFRAS[k].costo ? (ref - v) / ref : (v - ref) / ref;
};

/** ok · warn (hasta 25 % peor) · err · gris (sin dato o sin volumen). */
export const tonoDe = (refs, k, v, conDatos = true) => {
    if (!conDatos) return 'gris';
    const d = desvio(refs, k, v);
    if (d == null) return 'gris';
    return d >= 0 ? 'ok' : d >= -0.25 ? 'warn' : 'err';
};

/** Lo que alcanza cada etapa para juzgar con ella. */
export const suficiencia = (r, minimos, m = metricasDe(r)) => ({
    e: r.entrantes >= minimos.min_e,
    a: r.agendas >= minimos.min_a,
    v: m.ventas >= minimos.min_v && (r.dias ?? 0) >= minimos.madurez,
});

const CLAVES_DE_ETAPA = { cual: ['cual', 'pcual'], agenda: ['age', 'ab'], venta: ['cac', 'roas'] };
const NOMBRE_DE_ETAPA = { cual: 'cualificado', agenda: 'agenda', venta: 'venta' };

/** Escalar · mantener · revisar · cortar, con la etapa más avanzada que tiene datos (o la que se eligió). */
export const veredictoDe = (r, refs, minimos, juzgar, cohorte) => {
    const m = metricasDe(r, cohorte);
    const ok = suficiencia(r, minimos, m);
    let etapa = juzgar;
    if (etapa === 'auto') etapa = ok.v ? 'venta' : ok.a ? 'agenda' : ok.e ? 'cual' : null;
    const alcanza = { venta: ok.v, agenda: ok.a, cual: ok.e }[etapa];
    if (!etapa || !alcanza) {
        const madurando = r.dias != null && r.dias < minimos.madurez;
        return { v: 'temprano', t: 'Pocos datos', e: madurando ? `${r.dias} días: en maduración` : 'Falta volumen' };
    }
    const d = Math.min(...CLAVES_DE_ETAPA[etapa].map((k) => desvio(refs, k, m[k]) ?? -1));
    const e = `Juzgada por ${NOMBRE_DE_ETAPA[etapa]}`;
    if (d >= 0.15) return { v: 'escalar', t: 'Escalar', e };
    if (d >= 0) return { v: 'mantener', t: 'Mantener', e };
    return d >= -0.25 ? { v: 'revisar', t: 'Revisar', e } : { v: 'cortar', t: 'Cortar', e };
};

/** Las dos calidades juntas (cualificación en la conversación y % A+B): qué arreglar. Null sin volumen. */
export const diagnosticoDe = (r, refs, minimos) => {
    if (r.entrantes < minimos.min_e || r.agendas < minimos.min_a) return null;
    const m = metricasDe(r);
    const rc = refDe(refs, 'pcual'), ra = refDe(refs, 'ab');
    if (rc == null || ra == null) return null;
    const cu = m.pcual >= rc, ab = m.ab >= ra;
    if (cu && ab) return { t: 'Perfil y conversación bien', tono: 'ok', largo: 'Trae buen perfil y pasa la conversación.' };
    if (cu) return { t: 'Agenda C/D: revisar el filtro', tono: 'warn', largo: 'Pasa la conversación pero llega con perfil C/D: revisar las preguntas del flujo o el creativo.' };
    if (ab) return { t: 'Se pierde en la conversación', tono: 'warn', largo: 'El perfil es bueno pero se pierde en la conversación: mirarlo en Ventas › Analizar con los setters.' };
    return { t: 'Público equivocado', tono: 'err', largo: 'Trae al público equivocado: cortar o cambiar el creativo.' };
};

const SUMAN = ['gasto', 'entrantes', 'cualificados', 'agendas', 'agendas_ab', 'ventas', 'new_cash', 'ventas_cohorte', 'new_cash_cohorte'];

/** El total de las filas, con la misma forma que una fila. */
export const totalDe = (filas) => {
    const t = Object.fromEntries(SUMAN.map((k) => [k, filas.reduce((s, r) => s + (r[k] || 0), 0)]));
    t.desc = ['apertura', 'setter', 'formulario', 'closer'].reduce((d, k) => ({ ...d, [k]: filas.reduce((s, r) => s + (r.desc?.[k] || 0), 0) }), {});
    return t;
};
