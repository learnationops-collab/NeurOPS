// Mis datos (ADR-W601): todo se cuenta con las listas que manda el backend (`/setter/mis-datos`), así el número y la
// lista que abre no pueden divergir. Lo propio se cuenta de las listas; lo que se compara (otro setter, el equipo, el
// período anterior) llega ya contado por día, canal y grupo (`agregado`), sin nombres. Las dos cosas pasan por la misma
// forma: { lista: [[dia, canal, grupo, n]] }.

// Cada lista: su rótulo, qué es y sus grupos [clave, rótulo, color].
const ETAPAS_HOY = [['apertura', 'Apertura', 'var(--md-gris)'], ['conexion', 'Conexión', 'var(--md-ent)'],
    ['dolor', 'Dolor', 'var(--md-cual)'], ['consecuencia', 'Consecuencia', 'var(--md-cual)'],
    ['compromiso', 'Compromiso', 'var(--md-cual)'], ['propuesta', 'Propuesta', 'var(--md-ent)'],
    ['link', 'Link', 'var(--md-link)'], ['confirmacion', 'Agendó', 'var(--md-show)'],
    ['nolead', 'No lead', 'var(--md-gris2)'], ['inabrible', 'In-abrible', 'var(--md-gris3)'],
    ['sin_fase', 'Sin etapa', 'var(--md-gris3)']];
const OTRA_ETAPA = ['Otra etapa', 'var(--md-gris3)'];

export const LISTAS = {
    entrantes: {
        titulo: 'Entrantes', ayuda: 'Te escribieron por primera vez en el período. Abajo, cómo quedaron.',
        grupos: [['cual', 'Cualificado', 'var(--md-cual)'], ['sin', 'Sin calificar', 'var(--md-gris)'],
            ['nolead', 'No lead', 'var(--md-cmp)'], ['inab', 'In-abrible', 'var(--md-mal)']],
    },
    cualificados: {
        titulo: 'Cualificados', ayuda: 'Entrantes cualificados, agrupados por la etapa en la que están hoy.',
        grupos: ETAPAS_HOY, otro: OTRA_ETAPA,
    },
    dolor: {
        titulo: 'Dolor', ayuda: 'Llegaron a Dolor, o más adelante, en el período. Abajo, dónde están hoy.',
        grupos: ETAPAS_HOY, otro: OTRA_ETAPA,
    },
    ofertas: {
        titulo: 'Ofertas', ayuda: 'Llegaron a la propuesta de agenda, o más adelante, en el período. Abajo, dónde están hoy.',
        grupos: ETAPAS_HOY, otro: OTRA_ETAPA,
    },
    links: {
        titulo: 'Links', ayuda: 'Les mandaste el link de agenda, una vez por conversación. Abajo, dónde están hoy.',
        grupos: [['agendo', 'Agendó', 'var(--md-show)'], ['link', 'Sigue en Link', 'var(--md-link)'],
            ['antes', 'Volvió atrás', 'var(--md-cual)'], ['nolead', 'No lead', 'var(--md-gris2)'],
            ['inab', 'In-abrible', 'var(--md-gris3)']],
    },
    agendas: {
        titulo: 'Agendas', ayuda: 'Agendas que generaste, una por persona, por el día en que se reservaron.',
        grupos: [['venta', 'Venta', 'var(--md-venta)'], ['asistio', 'Se presentó', 'var(--md-show)'],
            ['no_show', 'No show', 'var(--md-mal)'], ['reagendo', 'Reagendada', 'var(--md-info)'],
            ['cancelo', 'Cancelada', 'var(--md-gris2)'], ['descalificada', 'Descalificada', 'var(--md-gris)'],
            ['sin_reporte', 'Sin reporte', 'var(--md-cmp)'], ['por_venir', 'Por venir', 'var(--md-gris3)'],
            ['otro', 'Otro', 'var(--md-gris3)']],
    },
    aperturas: {
        titulo: 'Aperturas', ayuda: 'Conversaciones a las que les escribiste a mano por primera vez.',
        grupos: [['resp', 'Respondió', 'var(--md-show)'], ['sin', 'Sin respuesta', 'var(--md-gris)']],
    },
    seguimientos: {
        titulo: 'Seguimientos', ayuda: 'Los follow-ups que hiciste: tras horas sin respuesta a tu mensaje anterior.',
        // El grupo es «etapa:resp» o «etapa:sin»: la lista los junta por respuesta y el panel los abre por etapa.
        grupos: [['resp', 'Respondió', 'var(--md-show)'], ['sin', 'Sin respuesta', 'var(--md-gris)']],
    },
    bienvenidas: {
        titulo: 'Bienvenidas', ayuda: 'Nuevos seguidores a los que les escribiste primero. No se separan por canal.',
        grupos: [['resp', 'Respondió', 'var(--md-show)'], ['sin', 'Sin respuesta', 'var(--md-gris)']],
    },
};

// Las bienvenidas no son entrantes de un canal: el filtro de canal no las toca.
const SIN_CANAL = new Set(['bienvenidas']);

export const ETAPAS_FU = [['entrantes', 'Entrantes'], ['dolor', 'Dolor'], ['oferta', 'Oferta'], ['link', 'Link']];
// El grupo con que se muestra un ítem: en seguimientos, solo la respuesta.
export const grupoVisible = (lista, g) => (lista === 'seguimientos' ? String(g).split(':').pop() : g);

export const grupoDe = (lista, g) => {
    g = grupoVisible(lista, g);
    const def = LISTAS[lista];
    const f = def.grupos.find(([k]) => k === g);
    return f ? { k: f[0], l: f[1], c: f[2] } : { k: g, l: def.otro?.[0] || g, c: def.otro?.[1] || 'var(--md-gris3)' };
};

/** Las listas propias, contadas como el `agregado` del backend. */
export function agregar(listas) {
    const salida = {};
    Object.entries(listas || {}).forEach(([k, items]) => {
        const m = new Map();
        items.forEach((x) => {
            const clave = `${x.dia}|${x.canal}|${x.grupo}`;
            m.set(clave, (m.get(clave) || 0) + 1);
        });
        salida[k] = [...m.entries()].map(([c, n]) => { const [d, ca, g] = c.split('|'); return [d, ca === 'null' ? null : ca, g, n]; });
    });
    return salida;
}

const pasa = (lista, canal) => (fila) => !canal || SIN_CANAL.has(lista) || fila[1] === canal;
// `grupos`: una lista de grupos o una función que dice si un grupo entra.
const entra = (grupos) => (fila) => !grupos || (typeof grupos === 'function' ? grupos(fila[2]) : grupos.includes(fila[2]));
export const respondio = (g) => String(g).endsWith('resp');

/** Cuántos hay en una lista, con el canal elegido y, si se pide, solo esos grupos. */
export function contar(ag, lista, canal, grupos = null) {
    return (ag?.[lista] || []).filter(pasa(lista, canal)).filter(entra(grupos)).reduce((a, f) => a + f[3], 0);
}

/** Por grupo: { grupo: n }. */
export function porGrupo(ag, lista, canal) {
    const s = {};
    (ag?.[lista] || []).filter(pasa(lista, canal)).forEach((f) => { s[f[2]] = (s[f[2]] || 0) + f[3]; });
    return s;
}

/** Por día, sobre el eje `dias` (ISO): [n, n, ...]. */
export function porDia(ag, lista, canal, dias, grupos = null) {
    const s = {};
    (ag?.[lista] || []).filter(pasa(lista, canal)).filter(entra(grupos)).forEach((f) => { s[f[0]] = (s[f[0]] || 0) + f[3]; });
    return dias.map((d) => s[d] || 0);
}

export const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);

const SHOW = ['asistio', 'venta'];
const CON_RESULTADO = ['asistio', 'venta', 'no_show', 'sin_reporte'];

/** Los números del tablero, de un agregado y un canal. `personas` divide las cantidades (el promedio del equipo). */
export function medidas(ag, canal, personas = 1) {
    const c = (lista, grupos) => contar(ag, lista, canal, grupos) / personas;
    const entrantes = c('entrantes');
    const cualificados = c('entrantes', ['cual']);
    const noLead = c('entrantes', ['nolead']);
    const inab = c('entrantes', ['inab']);
    const agendas = c('agendas');
    const show = c('agendas', SHOW);
    const conResultado = c('agendas', CON_RESULTADO);
    const ventas = c('agendas', ['venta']);
    const aperturas = c('aperturas');
    const apResp = c('aperturas', respondio);
    const bnv = c('bienvenidas');
    const bnvResp = c('bienvenidas', respondio);
    const seg = c('seguimientos');
    const segResp = c('seguimientos', respondio);
    const porEtapa = ETAPAS_FU.map(([k, l]) => ({
        k, l, n: c('seguimientos', (g) => g.startsWith(`${k}:`)), resp: c('seguimientos', (g) => g === `${k}:resp`),
    }));
    return {
        entrantes, cualificados, noLead, inab, dolor: c('dolor'), ofertas: c('ofertas'), links: c('links'), agendas, show, ventas, conResultado,
        aperturas, apResp, bnv, bnvResp, seg, segResp, porEtapa,
        tasas: {
            cualificacion: pct(cualificados, entrantes), apertura: pct(aperturas, entrantes),
            respuesta: pct(apResp, aperturas), bienvenidas: pct(bnvResp, bnv),
            showUp: pct(show, conResultado), seguimientos: pct(segResp, seg),
        },
    };
}

/* ---------------- fechas ---------------- */

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const deIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

export const PERIODOS = [
    { value: 'hoy', label: 'Hoy' }, { value: 'semana', label: 'Esta semana' }, { value: 'mes', label: 'Este mes' },
    { value: 'anterior', label: 'Mes anterior' }, { value: 'rango', label: 'Personalizado' },
];

/** { desde, hasta } (ISO) de un período, en el día local. */
export function rangoDe(periodo, desde, hasta, hoy = new Date()) {
    const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    if (periodo === 'hoy') return { desde: iso(h), hasta: iso(h) };
    if (periodo === 'semana') {
        const lunes = new Date(h); lunes.setDate(h.getDate() - ((h.getDay() + 6) % 7));
        return { desde: iso(lunes), hasta: iso(h) };
    }
    if (periodo === 'anterior') {
        return { desde: iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)), hasta: iso(new Date(h.getFullYear(), h.getMonth(), 0)) };
    }
    if (periodo === 'rango' && desde && hasta) return desde <= hasta ? { desde, hasta } : { desde: hasta, hasta: desde };
    return { desde: iso(new Date(h.getFullYear(), h.getMonth(), 1)), hasta: iso(h) };
}

export function diasEntre(desde, hasta) {
    const salida = [];
    for (let d = deIso(desde); iso(d) <= hasta; d.setDate(d.getDate() + 1)) salida.push(iso(d));
    return salida;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const diaLargo = (s) => { const d = deIso(s); return `${DIAS[d.getDay()]} ${d.getDate()}`; };
export const diaCorto = (s) => { const d = deIso(s); return `${d.getDate()}/${d.getMonth() + 1}`; };

/** «del 1 al 18 de diciembre», «del 24/11 al 3/12», «18 de diciembre». */
export function textoRango(desde, hasta) {
    const a = deIso(desde), b = deIso(hasta);
    if (desde === hasta) return `${a.getDate()} de ${MESES[a.getMonth()]}`;
    if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
        if (a.getDate() === 1 && deIso(iso(new Date(b.getFullYear(), b.getMonth() + 1, 0))).getDate() === b.getDate()) return MESES[a.getMonth()];
        return `del ${a.getDate()} al ${b.getDate()} de ${MESES[a.getMonth()]}`;
    }
    return `del ${diaCorto(desde)} al ${diaCorto(hasta)}`;
}

export const hora = (en) => {
    if (!en) return '';
    const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(en) ? en : `${en}Z`);
    return d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
};
