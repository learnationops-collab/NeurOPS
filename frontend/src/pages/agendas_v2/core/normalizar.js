// Normalizadores: todo documento que entra (del almacenamiento o de una edición) pasa por acá.
// Son la definición del esquema; las tablas sched_* del backend tienen que aceptar exactamente esto.

import {
    COLORES, CONTACTO, DURACION_MAX, DURACION_MIN, ESTRATEGIAS, FIN_DEF, HORAS, ICONOS_ROL, INTEG_DEF, MS_U, PERM_KEYS, PERM_VIEJOS,
    MARGEN_MAX, TIPOS, TIPOS_CONTACTO, TZ_DEF, conOpciones, icoNombre, zonaValida,
} from './catalogos';
import { abrevDe, clonar, entero, esc, slugify, uid } from './util';

export const COLECCIONES = ['funnels', 'formularios', 'personas', 'grupos', 'eventos', 'roles', 'gracias'];

export function emailOk(m) {
    m = String(m || '').trim().toLowerCase().slice(0, 120);
    return /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/.test(m) ? m : '';
}
export function urlOk(u) { u = String(u || '').trim().slice(0, 500); return /^https:\/\/[^\s<>"']+$/i.test(u) ? u : ''; }
export function fechaOk(f) { return typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : ''; }
export function fotoOk(f) { return typeof f === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(f) && f.length < 150000 ? f : ''; }

// Descripción con formato: solo negrita, cursiva, subrayado, listas, saltos y links http(s). Todo lo demás queda como texto.
const TAGS_OK = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', UL: 'ul', OL: 'ol', LI: 'li', BR: 'br', P: 'p', DIV: 'div', A: 'a' };
export function limpiarHTML(x) {
    x = String(x || '').slice(0, 20000);
    if (!x.trim()) return '';
    if (typeof document === 'undefined') return esc(x.replace(/<[^>]+>/g, ''));
    const t = document.createElement('template');
    t.innerHTML = x;
    const walk = (n) => {
        let out = '';
        n.childNodes.forEach(c => {
            if (c.nodeType === 3) { out += esc(c.nodeValue); return; }
            if (c.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT)$/.test(c.tagName)) return;
            const tag = TAGS_OK[c.tagName], inner = walk(c);
            if (!tag) { out += inner; return; }
            if (tag === 'br') { out += '<br>'; return; }
            if (tag === 'a') {
                const h = c.getAttribute('href') || '';
                out += /^(https?:\/\/|mailto:)/i.test(h) ? '<a href="' + esc(h) + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>' : inner;
                return;
            }
            out += '<' + tag + '>' + inner + '</' + tag + '>';
        });
        return out;
    };
    const r = walk(t.content);
    return r.replace(/<br>/g, '').replace(/<[^>]+>/g, '').trim() ? r : '';
}

export function normalPregunta(q) {
    q = q || {};
    const t = String(q.tipo || 'texto');
    return {
        id: String(q.id || uid('q')).slice(0, 40), tipo: t, titulo: String(q.titulo || '').slice(0, 300), corto: String(q.corto || '').slice(0, 40), ayuda: String(q.ayuda || '').slice(0, 300),
        placeholder: String(q.placeholder || '').slice(0, 80), obligatoria: q.obligatoria !== false, esNombre: q.esNombre === true,
        peso: entero(q.peso, 0, 5, conOpciones(t) ? 1 : 0),
        opciones: (Array.isArray(q.opciones) ? q.opciones : []).slice(0, 60).map(o => {
            o = typeof o === 'string' ? { texto: o } : (o || {});
            // puntosSeg: puntos del segmento en modo suma (-5 a +5); sin ellos la clave no se escribe (publicados idénticos).
            const seg = entero(o.puntosSeg, -5, 5, null);
            return { id: String(o.id || uid('o')).slice(0, 40), texto: String(o.texto || '').slice(0, 200), corto: String(o.corto || '').slice(0, 40), puntos: entero(o.puntos, 0, 10, null), descalifica: o.descalifica === true, ...(seg != null ? { puntosSeg: seg } : {}) };
        }),
        // Si cuenta para el segmento A/B/C/D: 'cuenta', o 'clave' (sin respuesta no hay segmento). Si no cuenta,
        // la clave no se escribe: así los formularios y eventos publicados de antes quedan idénticos.
        ...((q.segmento === 'cuenta' || q.segmento === 'clave') && conOpciones(t) ? { segmento: q.segmento } : {}),
    };
}

// Cortes del segmento (A ≥ a, B ≥ b, C ≥ c), la incertidumbre de los puntos (sigma) y la versión de los puntos.
// En modo 'suma' van en puntos (sigma por pregunta); si no, en % del puntaje. null si no está activo.
export function normalSegmento(s) {
    s = s && typeof s === 'object' ? s : {};
    if (s.activo !== true) return null;
    if (s.modo === 'suma') {
        const a = entero(s.a, -50, 50, 3);
        const b = Math.min(a, entero(s.b, -50, 50, 1));
        return { activo: true, modo: 'suma', a, b, c: Math.min(b, entero(s.c, -50, 50, -1)), sigma: entero(s.sigma, 1, 5, 1), version: String(s.version || '').slice(0, 20), ...normalDinero(s.dinero) };
    }
    const a = entero(s.a, 0, 100, 69);
    const b = Math.min(a, entero(s.b, 0, 100, 54));
    return { activo: true, a, b, c: Math.min(b, entero(s.c, 0, 100, 31)), sigma: entero(s.sigma, 1, 50, 12), version: String(s.version || '').slice(0, 20), ...normalDinero(s.dinero) };
}

// { dinero: { q, ops } } (la pregunta de inversión y las opciones que pueden invertir) o {} si no está.
function normalDinero(d) {
    d = d && typeof d === 'object' ? d : {};
    const ops = (Array.isArray(d.ops) ? d.ops : []).slice(0, 20).map(o => String(o || '').slice(0, 40)).filter(Boolean);
    const q = String(d.q || '').slice(0, 40);
    return q && ops.length ? { dinero: { q, ops } } : {};
}

export function normalReglas(reglas) {
    return (Array.isArray(reglas) ? reglas : []).slice(0, 80).map(r => {
        r = r || {};
        // url: la regla no manda a una estrategia sino a otra página (el lead no agenda).
        const url = urlOk(r.url);
        return {
            id: String(r.id || uid('r')).slice(0, 40), grupo: url ? '' : String(r.grupo || ''), url,
            cond: (Array.isArray(r.cond) ? r.cond : []).slice(0, 8).map(c => { c = c || {}; return { q: String(c.q || ''), ops: (Array.isArray(c.ops) ? c.ops : []).map(String).slice(0, 60) }; }),
            // evento: la sesión que toma el lead de esta regla; sin la clave, la del evento del formulario.
            ...(!url && r.evento ? { evento: String(r.evento).slice(0, 40) } : {}),
        };
    });
}

export function normalForm(id, d) {
    d = d || {};
    const ct = { nombre: true, telefono: true, email: true, instagram: true };
    if (d.contacto && typeof d.contacto === 'object') Object.keys(ct).forEach(k => { ct[k] = d.contacto[k] !== false; });
    const ps = [];
    (Array.isArray(d.preguntas) ? d.preguntas : []).slice(0, 60).forEach(raw => {
        const q = normalPregunta(raw);
        const k = q.esNombre ? 'nombre' : TIPOS_CONTACTO[q.tipo] ? q.tipo : null;
        if (k) { if (!d.contacto) ct[k] = q.obligatoria; return; } // los datos de contacto no van como preguntas
        if (!TIPOS.some(t => t.k === q.tipo)) q.tipo = 'texto';
        q.esNombre = false;
        ps.push(q);
    });
    const fin = d.fin || {};
    return {
        id, nombre: String(d.nombre || 'Sin nombre').slice(0, 80), contacto: ct, preguntas: ps, reglas: normalReglas(d.reglas), resto: String(d.resto || ''),
        // Solo si segmenta: sin la clave, lo publicado antes queda idéntico.
        ...(normalSegmento(d.segmento) ? { segmento: normalSegmento(d.segmento) } : {}),
        // url: la página a la que va el que no califica (la landing de descalificados); vacía, ve el título y el texto.
        // Sin segmentación: cada link va a la persona de su evento. Sin la clave, lo publicado antes queda idéntico.
        ...(d.sinSegmentacion === true ? { sinSegmentacion: true } : {}),
        fin: { titulo: String(fin.titulo || FIN_DEF.titulo).slice(0, 120), texto: String(fin.texto == null ? FIN_DEF.texto : fin.texto).slice(0, 300), url: urlOk(fin.url) },
        orden: Number(d.orden) || 0,
    };
}

export function normalFunnel(id, d) {
    d = d || {};
    const slug = slugify(d.slug) || slugify(d.nombre) || id;
    const anteriores = [];
    (Array.isArray(d.slugs_anteriores) ? d.slugs_anteriores : []).slice(0, 20).forEach(x => {
        x = slugify(x);
        if (x && x !== slug && !anteriores.includes(x)) anteriores.push(x);
    });
    return {
        id, nombre: String(d.nombre || 'Sin nombre').slice(0, 80), slug,
        // Los slugs que tuvo antes: los links ya compartidos con esos slugs siguen andando.
        slugs_anteriores: anteriores,
        color: COLORES.includes(d.color) ? d.color : 'azul', activo: d.activo !== false, orden: Number(d.orden) || 0,
        // Fuera de la lista de Eventos (secciones/eventos/archivo.js). No cambia nada del link.
        archivado: d.archivado === true,
        origenes: (Array.isArray(d.origenes) ? d.origenes : []).slice(0, 30)
            .map(o => { o = o || {}; return { id: String(o.id || ''), nombre: String(o.nombre || '').slice(0, 60), setter: String(o.setter || '') }; })
            .filter(o => o.id && (o.nombre || o.setter)),
        tipo: tipoFunnel(d),
        // Funnel de setting: cada setter activo de NeurOPS tiene su link (?o=<su código>) y la agenda
        // queda a su nombre. No lleva orígenes a mano.
        setting: tipoFunnel(d) === 'setting',
        // Los setters que trabajan este funnel (ids de usuario). Vacío: todos los setters activos.
        setters: [...new Set((Array.isArray(d.setters) ? d.setters : []).slice(0, 200).map(Number).filter(Number.isInteger))].sort((a, b) => a - b),
    };
}

// Para qué cuenta cada funnel en las estadísticas (app/agendas_v2/operacion.py, _fuente). Los funnels
// viejos traían solo `setting: true`.
export const TIPOS_FUNNEL = ['setting', 'vsl', 'workshop', 'otro'];
export function tipoFunnel(d) {
    return TIPOS_FUNNEL.includes(d.tipo) ? d.tipo : (d.setting === true ? 'setting' : 'otro');
}

export function normalHorario(h) {
    const o = {};
    h = h && typeof h === 'object' ? h : {};
    for (let d = 0; d < 7; d++) {
        o[d] = (Array.isArray(h[d]) ? h[d] : []).slice(0, 6).map(r => [HORAS.includes(r && r[0]) ? r[0] : '09:00', HORAS.includes(r && r[1]) ? r[1] : '18:00']);
    }
    return o;
}

export function normalPersona(id, d) {
    d = d || {};
    return {
        id, nombre: String(d.nombre || 'Sin nombre').slice(0, 60), email: emailOk(d.email), rol: String(d.rol || 'closer').slice(0, 40), foto: fotoOk(d.foto),
        nivel: entero(d.nivel, 1, 3, 1), color: COLORES.includes(d.color) ? d.color : 'azul', tz: zonaValida(d.tz) ? d.tz : TZ_DEF,
        horario: normalHorario(d.horario), sesiones: normalSesiones(d.sesiones), orden: Number(d.orden) || 0,
        // Tope de llamadas por semana (lunes a domingo, en su zona); 0 = sin tope.
        llamadas_semana: entero(d.llamadas_semana, 0, 200, 0),
    };
}

// Lo que el closer ajustó de cada evento: {eventoId: {duracion?, margen?}} en minutos. Lo que no ajustó
// no aparece y toma la propuesta del evento.
export function normalSesiones(v) {
    const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {}, out = {};
    Object.entries(o).slice(0, 100).forEach(([k, x]) => {
        x = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
        const s = {};
        if (x.duracion !== '' && x.duracion != null) s.duracion = entero(x.duracion, DURACION_MIN, DURACION_MAX, 45);
        if (x.margen !== '' && x.margen != null) s.margen = entero(x.margen, 0, MARGEN_MAX, 0);
        if (Object.keys(s).length) out[String(k)] = s;
    });
    return out;
}

export function normalGrupo(id, d) {
    d = d || {};
    return {
        id, nombre: String(d.nombre || 'Sin nombre').slice(0, 60), estrategia: ESTRATEGIAS[d.estrategia] ? d.estrategia : 'llenar',
        miembros: (Array.isArray(d.miembros) ? d.miembros : []).map(String).slice(0, 30), pesos: normalPesos(d.pesos), minimo: normalMinimo(d.minimo),
        respaldo: normalRespaldo(d.respaldo), orden: Number(d.orden) || 0,
    };
}

// «Si ningún horario le sirve» (ADR-W370): {ps: [personaId]}; sin nadie, {}.
export function normalRespaldo(v) {
    const ps = [...new Set((v && Array.isArray(v.ps) ? v.ps : []).filter(Boolean).map(String))].slice(0, 30);
    return ps.length ? { ps } : {};
}

// Mínimo diario: {ps: [personaId], n: agendas por día de cada uno}. El viejo {p, n} se lee como ps = [p].
// Sin closers o con 0, no hay mínimo ({}).
export function normalMinimo(v) {
    v = v && typeof v === 'object' ? v : {};
    const ps = [...new Set((Array.isArray(v.ps) ? v.ps : [v.p]).filter(Boolean).map(String))].slice(0, 30);
    const n = entero(v.n, 0, 50, 0);
    return ps.length && n ? { ps, n } : {};
}

// Distribuida: el porcentaje de cada closer {personaId: 0..100}. Sin dato, todos parejo.
function normalPesos(v) {
    const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    return Object.fromEntries(Object.entries(o).slice(0, 30).map(([k, x]) => [String(k), entero(x, 0, 100, 0)]));
}

export function normalEvento(id, d) {
    d = d || {};
    const rs = d.reservas || {}, an = d.antel || {}, pa = d.paso || {}, zn = d.zona || {};
    const dur = entero(d.duracion, DURACION_MIN, DURACION_MAX, 45);
    return {
        id, nombre: String(d.nombre || 'Sin nombre').slice(0, 80), slug: slugify(d.slug) || slugify(d.nombre) || id, funnel: String(d.funnel || ''),
        // margen: después de cada sesión; bloquea la agenda del closer pero el lead no lo ve.
        formulario: String(d.formulario || ''), duracion: dur, margen: entero(d.margen, 0, MARGEN_MAX, 0), activo: d.activo !== false,
        publicado: typeof d.publicado === 'string' ? d.publicado : '', orden: Number(d.orden) || 0, persona: String(d.persona || ''),
        reservas: {
            modo: ['dias', 'rango', 'siempre'].includes(rs.modo) ? rs.modo : 'dias', n: entero(rs.n, 1, 365, 30),
            tipo: rs.tipo === 'habiles' ? 'habiles' : 'corridos', desde: fechaOk(rs.desde), hasta: fechaOk(rs.hasta),
        },
        antel: { n: entero(an.n, 0, 999, 4), u: MS_U[an.u] ? an.u : 'h' },
        paso: { n: entero(pa.n, 1, 720, dur <= 30 ? 30 : 60), u: pa.u === 'h' ? 'h' : 'min', pers: pa.pers === true },
        zona: { modo: zn.modo === 'fija' ? 'fija' : 'auto', tz: zonaValida(zn.tz) ? zn.tz : TZ_DEF },
        desc: limpiarHTML(d.desc), redir: urlOk(d.redir),
        // Indicaciones para el lead: van en la invitación de Google Calendar (texto plano).
        indic: typeof d.indic === 'string' ? d.indic.slice(0, 2000) : '',
        // Página de gracias (colección `gracias`) a la que va el lead al confirmar. No entra en la copia
        // publicada: se toma del evento en vivo.
        gracias: String(d.gracias || ''),
        // Fuera de la lista de Eventos. Tampoco entra en lo publicado: el link sigue igual.
        archivado: d.archivado === true,
    };
}

// Un video de la página de gracias: un archivo subido al volumen (`archivo`, su id) o un link (Loom,
// YouTube, Vimeo o Drive). Si están los dos, manda el archivo.
export function normalVideo(v) {
    v = v || {};
    const a = String(v.archivo || '');
    return { archivo: /^v[a-z0-9]{20}$/.test(a) ? a : '', nombre: String(v.nombre || '').slice(0, 120), url: urlOk(v.url) };
}

// Página de gracias después de agendar: el video que completa la reserva, el del plan y los casos de éxito
// de la Academia. `segundos`: cuánto video antes de mostrar «Ver mi plan».
export function normalGracias(id, d) {
    d = d || {};
    return {
        id, nombre: String(d.nombre || 'Sin nombre').slice(0, 80), video: normalVideo(d.video), plan: normalVideo(d.plan),
        segundos: entero(d.segundos, 0, 60, 5), casos: d.casos !== false, orden: Number(d.orden) || 0,
    };
}

export function normalRol(id, d) {
    d = d || {};
    const ac = [];
    (Array.isArray(d.accesos) ? d.accesos : []).forEach(a => {
        (PERM_VIEJOS[a] || [a]).forEach(k => { if (PERM_KEYS.includes(k) && !ac.includes(k)) ac.push(k); });
    });
    const nom = String(d.nombre || 'Sin nombre').slice(0, 60);
    const ab = String(d.abrev || '').replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9]/g, '').toUpperCase().slice(0, 4);
    return {
        id, nombre: nom, abrev: ab || abrevDe(nom), icono: ICONOS_ROL.some(x => x[0] === d.icono) ? d.icono : icoNombre(nom),
        color: COLORES.includes(d.color) ? d.color : '', atiende: d.atiende === true, accesos: ac, orden: Number(d.orden) || 0,
    };
}

export function normalPerfil(p) {
    p = p || {};
    return {
        nombre: String(p.nombre || '').slice(0, 60), apellido: String(p.apellido || '').slice(0, 60), funcion: String(p.funcion || '').slice(0, 60),
        foto: fotoOk(p.foto), persona: String(p.persona || ''),
    };
}

export function normalInteg(d) {
    d = d || {};
    const o = clonar(INTEG_DEF);
    Object.keys(o).forEach(k => {
        const x = d[k] || {};
        Object.keys(o[k]).forEach(c => {
            o[k][c] = typeof o[k][c] === 'boolean' ? (x[c] == null ? o[k][c] : x[c] === true) : String(x[c] || '').replace(/[^0-9]/g, '').slice(0, 20);
        });
    });
    return o;
}

export const NORM = { funnels: normalFunnel, formularios: normalForm, personas: normalPersona, grupos: normalGrupo, eventos: normalEvento, roles: normalRol, gracias: normalGracias };

// Las preguntas de contacto no se guardan: se arman al vuelo con los textos fijos de CONTACTO.
export function contactoPreguntas(f) {
    return CONTACTO.map(c => normalPregunta({
        id: 'c-' + c.k, tipo: c.tipo, titulo: c.titulo, ayuda: c.ayuda, placeholder: c.placeholder,
        obligatoria: f.contacto[c.k], esNombre: c.k === 'nombre', peso: 0,
    }));
}
export function preguntasFlujo(f) { return contactoPreguntas(f).concat(f.preguntas); }
