// Los pasos de la pantalla del lead, sin React: qué se muestra primero, seguir, volver atrás, el lead que vuelve
// y los cortes de la segmentación. Cada función recibe el estado y devuelve el nuevo.

import { FIN_DEF, conOpciones, detectarPais } from '../core/catalogos';
import { buscar } from '../core/datos';
import { grupoPorReglas, limpiarRespuesta, opcionDescalifica, validarRespuesta } from '../core/formulario';
import { normalForm, preguntasFlujo } from '../core/normalizar';
import { rutaGracias } from './gracias/contenido';

// Lo fijo de esta pantalla: preguntas (con las de contacto adelante), textos del evento y reglas de agenda.
export function armarCtx(form, ev, persona, d) {
    const fo = form ? (form.contacto ? form : normalForm('x', form)) : null;
    const preguntas = (fo ? preguntasFlujo(fo) : []).map(q => ({ ...q, opciones: q.opciones.filter(x => x.texto.trim()) }));
    let per = persona || (ev && ev.persona) || null;
    const perId = typeof per === 'string' ? per : per ? per.id : null;
    if (typeof per === 'string') per = buscar(d, 'personas', per) || null;
    return {
        form: fo, evento: ev, preguntas, fin: fo ? fo.fin : FIN_DEF,
        eyebrow: ev ? ev.nombre : per ? 'Llamada con ' + per.nombre : fo ? fo.nombre : 'Llamada',
        // La duración que ve el lead es la propuesta del evento; al agendar se le confirma la del closer.
        dur: ev ? ev.duracion : per && per.ldur ? per.ldur : 45, margen: ev ? ev.margen || 0 : 0, eventoId: ev ? ev.id : '',
        reglas: fo ? fo.reglas || [] : null, resto: fo ? fo.resto || '' : '', segmento: fo ? fo.segmento : null, persona: perId,
        ag: ev ? { reservas: ev.reservas, antel: ev.antel, paso: ev.paso } : null,
        // Después de confirmar: la página de gracias del evento si tiene una; si no, su link de redirección.
        redir: ev ? (ev.gracias ? window.location.origin + rutaGracias(ev.gracias) : ev.redir) : '', tzFija: ev && ev.zona && ev.zona.modo === 'fija' ? ev.zona.tz : '',
    };
}

// resp/fin/finUrl: la prueba por segmento arranca con el lead de prueba ya cargado (o directo en el fin).
export function estadoInicial(ctx, { desde = 0, ejemplo = '', resp = null, fin = false, finUrl = '' } = {}, enfocar = true) {
    const p0 = detectarPais();
    return {
        idx: Math.min(desde || 0, ctx.preguntas.length), resp: resp ? { ...resp } : {}, ejemplo: ejemplo || '', tel: (resp && resp['c-telefono']) || '',
        pais: p0.c, tz: ctx.tzFija || p0.tz, mes: null, dia: null, hora: null,
        error: '', errN: 0, paisAbierto: false, zonaAbierta: false, busca: '',
        fin: !!fin, finUrl: finUrl || '', listo: false, slot: null, asigFinal: null, recalc: 0, vuelta: 0,
        // El lead que vuelve: buscando (la pregunta, WhatsApp o correo, con la que se lo busca), visto (con
        // cuál se lo reconoció: no se lo vuelve a buscar con la otra), reco (lo que se encontró) y su paso,
        // siYaTiene (lo que eligió con la sesión que ya tenía), guardados/tapados (confirmó sus datos guardados),
        // previas (ya respondió este formulario) y usaPrevias (null: no eligió; true: las confirmó; false: responde).
        buscando: '', visto: '', recoN: 0, reco: null, siYaTiene: null, guardados: false, tapados: null, consultor: null,
        previas: null, usaPrevias: null, mas: false, retomado: false, invitacion: '', durReal: null,
        foco: enfocar ? 'entra' : null, focoN: enfocar ? 1 : 0,
    };
}

// Pide mover el foco después de pintar: 'entra' (primer campo del paso nuevo) o un selector.
export const conFoco = (p, foco) => ({ ...p, foco, focoN: p.focoN + 1 });

// Guarda limpio lo escrito en la pregunta actual (sin espacios de más; Instagram sin @).
function fijarTexto(p, preguntas) {
    const q = preguntas[p.idx];
    if (!q || conOpciones(q.tipo)) return p;
    return { ...p, resp: { ...p.resp, [q.id]: limpiarRespuesta(q, p.resp[q.id]) } };
}

// Lo que la segmentación decide al terminar las preguntas: {url} (una regla lo manda a otra página) o
// {no} (lo manda a «No califica»). En los dos casos no agenda. Con persona fija no hay segmentación.
export function cortePorReglas(ctx, resp) {
    if (!ctx || !ctx.form || ctx.persona) return { url: '', no: false };
    const r = grupoPorReglas(ctx.form, resp);
    return { url: r.url || '', no: !!r.no };
}

// Con qué se reconoce al lead que vuelve: su WhatsApp o su correo (el que deje primero).
const IDENTIFICA = ['c-telefono', 'c-email'];
const primeraDelForm = (preguntas) => preguntas.findIndex(q => !q.id.startsWith('c-'));

// Ya respondió este formulario: antes de la primera pregunta se le pregunta si sigue todo igual.
export function ofrecePrevias(p, preguntas) {
    return !!p.previas && p.usaPrevias === null && !p.listo && !p.fin && !p.reco && p.idx < preguntas.length && p.idx === primeraDelForm(preguntas);
}

// reconocer: el proveedor sabe buscar al lead que vuelve; al dejar el WhatsApp o el correo se lo busca
// antes de seguir (con el segundo, solo si con el primero no apareció).
// ctx: al terminar las preguntas, una regla con url (o a «No califica») corta como un descalificado.
export function seguirDe(p, preguntas, reconocer = false, ctx = null) {
    if (p.idx >= preguntas.length || p.listo || p.fin || p.buscando || p.reco || ofrecePrevias(p, preguntas)) return p;
    const q = preguntas[p.idx], p1 = fijarTexto(p, preguntas);
    const err = validarRespuesta(q, p1.resp[q.id] || '');
    if (err) return { ...p1, error: err, errN: p1.errN + 1 };
    const cerrado = { ...p1, error: '', paisAbierto: false, zonaAbierta: false };
    if (reconocer && IDENTIFICA.includes(q.id) && p1.resp[q.id] && (!p1.visto || p1.visto === q.id)) {
        return { ...cerrado, buscando: q.id, visto: '', recoN: p1.recoN + 1, guardados: false, tapados: null, siYaTiene: null, previas: null, usaPrevias: null };
    }
    if (opcionDescalifica(q, p1.resp)) return conFoco({ ...cerrado, fin: true }, 'entra');
    const corte = p1.idx + 1 >= preguntas.length ? cortePorReglas(ctx, p1.resp) : { url: '', no: false };
    if (corte.url) return conFoco({ ...cerrado, fin: true, finUrl: corte.url }, 'entra');
    if (corte.no) return conFoco({ ...cerrado, fin: true }, 'entra');
    return conFoco({ ...cerrado, idx: p1.idx + 1, busca: '' }, 'entra');
}

// Hay a dónde volver.
export const puedeVolver = (p) => !p.listo && !p.fin && (p.idx > 0 || !!p.reco);
// Número que crece con cada paso: la pregunta y, dentro de ella, si sigue todo igual / la pregunta / ya tiene sesión.
// En el calendario: elegir día / elegir hora / confirmar.
export const ordenDe = (p, preguntas) => p.idx * 4 + (p.idx >= preguntas.length ? 1 + (p.dia ? 1 : 0) + (p.hora != null ? 1 : 0)
    : p.reco ? 2 : ofrecePrevias(p, preguntas) ? 0 : 1);

export function atrasDe(p, preguntas) {
    if (p.listo || p.fin) return p;
    // Desde "no es tu primera vez" se vuelve a donde se lo reconoció (WhatsApp o correo).
    if (p.reco) return conFoco({ ...p, reco: null, siYaTiene: null }, 'entra');
    // En el calendario se deshace la hora y después el día, antes de volver a las preguntas.
    if (p.idx >= preguntas.length && p.hora != null) return conFoco({ ...p, hora: null, zonaAbierta: false }, '.rv-hora[data-t="' + p.hora + '"]');
    if (p.idx >= preguntas.length && p.dia) return conFoco({ ...p, dia: null, mes: p.dia.slice(0, 7), zonaAbierta: false }, '.rv-dia[data-k="' + p.dia + '"]');
    if (p.idx === 0) return p.buscando ? { ...p, buscando: '' } : p;
    const p1 = { ...fijarTexto(p, preguntas), buscando: '' };
    let idx = Math.min(p1.idx, preguntas.length) - 1;
    // Confirmó sus respuestas guardadas: las preguntas se saltearon, así que se vuelve a preguntarle si sigue igual.
    if (p1.usaPrevias && preguntas[idx] && !preguntas[idx].id.startsWith('c-')) {
        return conFoco({ ...p1, idx: primeraDelForm(preguntas), usaPrevias: null, error: '', busca: '' }, 'entra');
    }
    // Confirmó sus datos guardados: las preguntas de contacto se saltearon, así que se vuelve a donde se lo reconoció.
    if (p1.guardados && preguntas[idx] && preguntas[idx].id.startsWith('c-')) {
        idx = Math.max(0, preguntas.findIndex(q => q.id === (p1.visto || 'c-email')));
        return conFoco({ ...p1, idx, guardados: false, tapados: null, siYaTiene: null, previas: null, usaPrevias: null, error: '', busca: '' }, 'entra');
    }
    return conFoco({ ...p1, idx, error: '', busca: '', paisAbierto: false, zonaAbierta: false }, 'entra');
}

// El lead que vuelve: su nombre viene escrito (lo puede corregir en la pregunta).
function conNombre(p, r) {
    const nom = r && r.datos ? r.datos.nombre_completo || r.datos.nombre : '';
    return nom && !p.resp['c-nombre'] ? { ...p, resp: { ...p.resp, 'c-nombre': nom } } : p;
}

// El lead que vuelve con los datos completos no los escribe de nuevo: se saltean las preguntas de contacto.
// Si le faltan, sigue después del correo con el nombre precargado.
export function usarGuardados(p, r, preguntas) {
    const base = { ...p, buscando: '', reco: null, busca: '', previas: r.respuestas || null, usaPrevias: null };
    if (!r.completos) return conFoco({ ...conNombre(base, r), idx: p.idx + 1 }, 'entra');
    const i = preguntas.findIndex(q => !q.id.startsWith('c-'));
    const resp = { ...p.resp, ...(r.resp || {}) };
    if (!resp['c-nombre'] && r.datos.nombre) resp['c-nombre'] = r.datos.nombre;
    return conFoco({ ...base, resp, guardados: true, tapados: r.datos, idx: i < 0 ? preguntas.length : i }, 'entra');
}

// Sí, sigue igual: se saltean las preguntas y termina como si las hubiera respondido (calendario, «No
// califica» u otra página). La API no manda las respuestas: dice cómo termina y el servidor las completa.
export function elegirPrevias(p, si, preguntas, ctx) {
    if (!ofrecePrevias(p, preguntas)) return p;
    if (!si) return conFoco({ ...p, usaPrevias: false }, 'entra');
    const resp = { ...p.resp, ...(p.previas.resp || {}) };
    let corte = p.previas.resp ? null : { url: p.previas.url || '', no: !!p.previas.no };
    if (!corte) corte = preguntas.some(q => opcionDescalifica(q, resp)) ? { url: '', no: true } : cortePorReglas(ctx, resp);
    const p1 = { ...p, resp, usaPrevias: true, idx: preguntas.length, busca: '', error: '' };
    if (corte.url) return conFoco({ ...p1, fin: true, finUrl: corte.url }, 'entra');
    if (corte.no) return conFoco({ ...p1, fin: true }, 'entra');
    return conFoco(p1, 'entra');
}
