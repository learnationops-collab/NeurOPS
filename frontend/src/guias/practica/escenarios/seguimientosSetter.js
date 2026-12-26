// El escenario de «Que nadie quede sin seguimiento» (ADR-W662): qué contesta cada pedido de Inbox › Conversaciones,
// cuándo un paso está hecho y cómo se corrige la evaluación. Los leads y las formas de la API, en `seguimientosDatos.js`.
import { guardarBorrador } from '../../../pages/inbox/conversaciones/borradores';
import { VACIO, activoGuardado, claveActivo } from '../../../pages/inbox/conversaciones/filtros';
import { NoSePractica } from '../adaptador';
import { antesDeLoPedido, conversacion, crear, decir, esperaRespuesta, fila, repetir, saleSolo } from './seguimientosDatos';

const RENATA = -302, IGNACIO = -303, MARIELA = -304;
const de = (S, id) => {
    const l = S.leads.find((x) => x.id === Number(id));
    if (!l) throw new NoSePractica('Ese lead no es de la práctica');
    return l;
};

function escribir(S, l, { texto, seguimiento }) {
    if (!String(texto || '').trim()) throw new NoSePractica('En la práctica se escribe con texto');
    // Con ayuda, lo equivocado no se guarda: el paso quedaría sin salida. Solo, se guarda y lo dice la evaluación.
    if (S.etapa === 'ayuda' && seguimiento !== true) throw new NoSePractica('Dejá tildada la casilla «Seguimiento» y mandalo de nuevo');
    const respondia = esperaRespuesta(l);
    decir(l, texto.trim(), seguimiento ?? null);
    l.enviados += 1;
    l.marcoRespuesta = respondia && seguimiento === true;
}
function programar(S, l, { texto, horas }) {
    if (!String(texto || '').trim()) throw new NoSePractica('En la práctica se programa un texto');
    const en = Date.now() + Number(horas) * 3600000;
    if (S.etapa === 'ayuda' && !saleSolo(l, en)) throw new NoSePractica('A esa hora ya no sale solo: elegí «Antes del cierre»');
    if (S.etapa === 'ayuda' && antesDeLoPedido(l, en)) throw new NoSePractica('Todavía está de guardia: elegí «Antes del cierre»');
    l.programado = { id: l.id * 1000 - 1, texto: texto.trim(), audio: null, estado: 'programado', detalle: null, enviar_en: new Date(en).toISOString(),
        autor: 'Vos', cadencia: null, vigente: false };
    return l.programado;
}
// Mandarlo desde Instagram deja el mensaje en el chat, marcado, como pasa con el eco de verdad.
function porInstagram(l, texto) {
    if (!l.porInstagram) decir(l, String(texto || '').trim() || 'Seguimiento mandado desde Instagram', true);
    l.porInstagram = true;
    l.enviados += 1;
}

const rutas = [
    ['get', /^\/inbox\/conversaciones$/, (S, { params }) => {
        const b = String(params.buscar || '').trim().toLowerCase();
        return { conversaciones: S.leads.filter((l) => !b || `${l.nombre} ${l.usuario}`.toLowerCase().includes(b)).map((l) => fila(S, l)),
            mediana_respuesta: null, medianas_setters: [], broadcasts: [], human_agent: false };
    }],
    ['get', /^\/inbox\/conversaciones\/(-\d+)$/, (S, { id }) => {
        const l = de(S, id);
        S.abierta = l.id;
        return conversacion(S, l);
    }],
    ['post', /^\/inbox\/conversaciones\/(-\d+)\/escribir$/, (S, { id, cuerpo }) => {
        const l = de(S, id);
        escribir(S, l, cuerpo);
        return { id: l.chat[l.chat.length - 1].id, texto: cuerpo.texto };
    }],
    ['post', /^\/inbox\/conversaciones\/(-\d+)\/seguimientos$/, (S, { id, cuerpo }) => programar(S, de(S, id), cuerpo)],
    ['post', /^\/inbox\/conversaciones\/(-\d+)\/por-instagram$/, (S, { id, cuerpo }) => { porInstagram(de(S, id), cuerpo.texto); return { ok: true }; }],
    ['delete', /^\/inbox\/seguimientos\/(-\d+)$/, (S, { id }) => {
        const l = S.leads.find((x) => x.programado?.id === id);
        if (!l) throw new NoSePractica('Ese seguimiento ya no está programado');
        const s = l.programado;
        l.programado = null;
        return { ...s, estado: 'cancelado' };
    }],
    ['post', /^\/inbox\/mensajes\/(-\d+)\/seguimiento$/, (S, { id, cuerpo }) => {
        const l = S.leads.find((x) => x.chat.some((m) => m.id === id));
        if (!l) throw new NoSePractica('Ese mensaje no es de la práctica');
        l.chat.find((m) => m.id === id).marca = cuerpo.marca;
        if (!cuerpo.marca) l.marcoRespuesta = false;
        return { id, seguimiento: cuerpo.marca };
    }],
];

// Cuándo está hecho un paso con ayuda. `hacer` lo deja hecho: así se retoma en la misión donde se cortó.
const esperas = [
    { value: 'filtro', label: 'Pone el filtro «Toca seguimiento»', ok: (S) => activoGuardado(S.yo)?.filtro.toca === true,
        hacer: (S) => { S.conFiltro = true; } },
    { value: 'abre_renata', label: 'Abre el chat de Renata', ok: (S) => S.abierta === RENATA },
    { value: 'escribe_renata', label: 'Le escribe a Renata', ok: (S) => de(S, RENATA).enviados > 0,
        hacer: (S) => escribir(S, de(S, RENATA), { texto: '¿Pudiste ver lo de las horas?', seguimiento: true }) },
    { value: 'abre_ignacio', label: 'Abre el chat de Ignacio', ok: (S) => S.abierta === IGNACIO },
    { value: 'instagram_ignacio', label: 'Le escribe a Ignacio por Instagram', ok: (S) => de(S, IGNACIO).porInstagram,
        hacer: (S) => porInstagram(de(S, IGNACIO), '¿Pudiste pensarlo?') },
    { value: 'siguiente', label: 'Pasa a la conversación siguiente', ok: (S) => S.abierta !== null && S.abierta !== IGNACIO },
    { value: 'programa_mariela', label: 'Programa el seguimiento de Mariela', ok: (S) => Boolean(de(S, MARIELA).programado) },
];

// La evaluación mira cómo quedó cada lead, no qué botones se tocaron ni en qué orden. `tema`: lo que ve la dirección.
const seguido = (l) => l.chat.some((m) => m.marca);
const CRITERIOS = [
    { id: -401, tema: 'Seguimiento dentro de las 24 h', bien: 'Le hiciste el seguimiento desde Work y quedó marcado.',
        pista: 'Está en «Toca seguimiento» y todavía le podés escribir desde Work.',
        falta: (l) => (!l.enviados ? (l.programado ? 'Lo programaste, pero ya tocaba: se le escribe ahora.' : 'Quedó sin seguimiento.')
            : !seguido(l) ? 'Le escribiste, pero sin la marca «Seguimiento».' : null) },
    { id: -402, tema: 'Seguimiento pasadas las 24 h', bien: 'Le hiciste el seguimiento por Instagram.',
        pista: 'Pasaron más de 24 h: el botón para escribirle por Instagram está abajo de la caja.',
        falta: (l) => (l.porInstagram ? null : 'Pasaron más de 24 h y quedó sin seguimiento: va por Instagram.') },
    { id: -403, tema: 'Programar para cuando pidió', bien: 'Quedó programado para cuando sale de la guardia.',
        pista: 'Leé su último mensaje: dice a qué hora puede leerte.',
        falta: (l) => {
            if (l.enviados) return 'Está de guardia y le escribiste igual: había que programarlo.';
            if (!l.programado) return 'Pidió que le escribas cuando salga y no quedó programado.';
            const en = Date.parse(l.programado.enviar_en);
            if (antesDeLoPedido(l, en)) return 'Sale antes de que termine la guardia: pidió 12 horas.';
            return saleSolo(l, en) ? null : 'A esa hora ya no sale solo: iba dentro de las 24 h.';
        } },
    { id: -404, tema: 'Responder a quien ya contestó', bien: 'Le respondiste, sin contarlo como seguimiento.',
        pista: 'Te hizo una pregunta: búscala en «Míos sin respuesta».',
        falta: (l) => (!l.enviados ? 'Te hizo una pregunta y sigue sin respuesta.'
            : l.marcoRespuesta ? 'Le respondiste, pero lo marcaste como seguimiento: era una respuesta.' : null) },
];
const evaluar = (S) => CRITERIOS.map((c) => {
    const l = de(S, c.id);
    const falta = c.falta(l);
    return { id: c.id, nombre: l.nombre, tema: c.tema, ok: !falta, texto: falta || c.bien };
});
/** Una pista del lead que tiene abierto, si le falta algo; si no, del primero que falta. */
function pista(S) {
    const faltan = CRITERIOS.filter((c) => c.falta(de(S, c.id)));
    const c = faltan.find((x) => x.id === S.abierta) || faltan[0];
    return c ? `${de(S, c.id).nombre}: ${c.pista}` : null;
}

const LEADS = [-301, -302, -303, -304, -401, -402, -403, -404];
// Arranca como el Inbox de un setter: lo suyo que espera respuesta. Al retomar, con el filtro que ya había puesto.
const filtroInicial = (S) => JSON.stringify({ vista: 'chats',
    filtro: { ...VACIO, asignado: S.yo, ...(S.conFiltro ? { toca: true } : { cola: 'esperan' }) } });

export default {
    label: 'Inbox › Conversaciones (seguimientos)',
    consigna: 'Dejá los 4 leads como corresponde',
    detalle: 'Tres están en «Toca seguimiento» y uno ya te contestó. Leé cada chat antes de escribir.',
    almacen: (S) => ({ 'inbox-seccion': 'conversaciones', [claveActivo(S.yo)]: filtroInicial(S) }),
    rutas, esperas, crear, evaluar, pista, repetir,
    limpiar: () => LEADS.forEach((id) => guardarBorrador(id, '')),
};
