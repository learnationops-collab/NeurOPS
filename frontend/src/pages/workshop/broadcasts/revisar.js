// Lo que se sabe de un flujo mirando sus mensajes (ADR-W688): cuándo sale cada uno, qué dice y qué le falta. Lo que tiene
// `frena` no deja programarlo (es lo mismo que frena `flujo_doc.falta_en`); lo demás es un aviso.
import { AlertTriangle, CalendarPlus, Check, Clock, FileText, Flame, Image, LayoutTemplate, Link, MessageCircle, Pause, Pencil, Repeat, Tag, Trophy, Upload, Video, X } from 'lucide-react';
import { aInicioUtc } from '../../admin/workshop/agendaTaller';
import { ZONA_TALLER, diaCorto, horaEn } from '../datos/useWorkshopDari';
import { diaDe, sumarDias } from '../datos/useMensajes';
import { NO, SIG, respuestas } from './arbol';

export const DIA = 1440;
export const TIPOS = {
    plantilla: ['Plantilla', LayoutTemplate], dolor: ['Dolor', Flame], caso: ['Caso', Trophy], link: ['Link', Link],
    aviso: ['Aviso', Clock], repe: ['Repetición', Repeat], otro: ['Mensaje', MessageCircle],
};
/** Lo que se puede sumar a un flujo: [tipo, nombre, texto con que arranca]. */
export const PARA_SUMAR = [
    ['plantilla', 'Plantilla', ''], ['dolor', 'Dolor', '¿Te pasó esta semana, {nombre}?\n\nMañana en la clase vemos cómo resolverlo.'],
    ['caso', 'Caso de éxito', 'Te cuento un caso, {nombre}.\n\nEn la clase vemos cómo lo hizo.'], ['link', 'Link del Meet', 'Ya podés entrar, {nombre} 👇'],
    ['aviso', 'Falta poco', 'Ya falta poco, {nombre}. Tené a mano papel y lapicera.'], ['repe', 'Repetición', 'Gracias por venir, {nombre}. Acá tenés la repetición 👇'],
    ['otro', 'En blanco', ''],
];
export const ESTADO_PLANTILLA = { ok: ['Aprobada', Check, 'ok'], rev: ['En revisión', Clock, 'wa'], no: ['Rechazada', AlertTriangle, 'wa'], bor: ['Borrador', Pencil, 't2'] };
export const ENCABEZADOS = { no: ['Sin', X], texto: ['Texto', MessageCircle], imagen: ['Imagen', Image], video: ['Video', Video], doc: ['PDF', FileText] };
export const FUENTES = { eti: Tag, ws: CalendarPlus, csv: Upload };
export const VARIABLES = ['nombre', 'hora', 'fecha', 'meet', 'grupo'];

export const miles = (n) => String(n ?? 0).replace(/\B(?=(\d{3})+$)/g, '.');
export const datosDe = (texto) => Math.max(0, ...[...(texto || '').matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1])));
export const linkBien = (u) => /^https?:\/\/\S+$/.test((u || '').trim()) || /^\{(meet|grupo)\}$/.test((u || '').trim());

// --- Cuándo ---
/** La clase con su inicio en ms. Sin hora cargada se calcula con las 13:30, que es la de siempre, y se avisa. */
export const relojDe = (c) => ({ id: c.id, fecha: c.fecha || c.date, sinHora: !c.inicio_at, ini: Date.parse(c.inicio_at || aInicioUtc(c.fecha || c.date, '13:30')) });
export const alDia = (fecha, hora) => Date.parse(aInicioUtc(fecha, hora || '00:00'));
export function momento(p, clase) {
    if (p.ya && (p.salio || p.cu)) return Date.parse(p.salio || p.cu);
    if (p.modo === 'ahora') return Date.now();
    return p.modo === 'min' ? clase.ini + p.min * 6e4 : alDia(sumarDias(clase.fecha, p.dias), p.hora);
}
export const enOrden = (pasos, clase) => [...pasos].sort((a, b) => (b.modo === 'ahora') - (a.modo === 'ahora') || momento(a, clase) - momento(b, clase));
export const fechaDe = (ms) => diaDe(new Date(ms));
export const dia = (fecha) => diaCorto(fecha).replace(/[,.]/g, '');
export const horaDe = (ms) => horaEn(new Date(ms).toISOString(), ZONA_TALLER);
export const diaHora = (ms) => `${dia(fechaDe(ms))} ${horaDe(ms)}`;
export const diasHasta = (fecha, desde) => Math.round((Date.parse(fecha) - Date.parse(desde)) / 864e5);
/** Minutos -> «45 min», «2 h 30», «3 d». */
export function lapso(m) {
    const n = Math.abs(m);
    if (n >= DIA) return `${Math.floor(n / DIA)} d${n % DIA >= 60 ? ` ${Math.floor((n % DIA) / 60)} h` : ''}`;
    return n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60}` : ''}` : `${n} min`;
}
/** Dónde cae en la línea del flujo, que va de 5 días antes de la clase a 3 después. */
export const enLinea = (ms, clase) => `${Math.max(0, Math.min(100, ((ms - alDia(sumarDias(clase.fecha, -5))) / (8 * 864e5)) * 100))}%`;
export const EJE = [-5, -4, -3, -2, -1, 0, 1, 2];

// --- Qué dice ---
export const esPlantilla = (p) => p.pl != null;
const valorDe = (v) => (v && typeof v === 'object' ? v.fijo || '' : `{${v || 'nombre'}}`);
/** El texto de un mensaje; el de una plantilla, con sus datos puestos. */
export function textoDe(p, ficha) {
    if (!esPlantilla(p)) return p.tx;
    return (ficha?.tx || '').replace(/\{\{(\d+)\}\}/g, (_, n) => valorDe(p.par[n - 1] ?? (n === '1' ? 'nombre' : 'hora')));
}
/** Con los datos de verdad, para mostrarlo como lo ve la persona. */
export const comoSeVe = (texto, variables = {}) => (texto || '').replace(/\{(\w+)\}/g, (todo, v) => (v === 'nombre' ? 'Laura' : variables[v] || todo));
/** La respuesta de un botón, si la tiene: la de la plantilla llega recién cuando se guarda. */
export const contesta = (b) => (b.re && b.re.tx != null ? b.re : null);

// --- Qué le falta ---
/** Un mensaje común a todos solo les llega a los que escribieron hace menos de 24 h: a cuántos sería ahora, si ya se contó. */
function sinPlantilla(p, { estimados = {}, abiertos = {} }) {
    const [todos, hoy] = [estimados[p.id], abiertos[p.id]];
    if (p.a !== 'todos' || !todos || hoy == null) return 'Solo le llega a quien ya respondió. En esta salida va una plantilla';
    if (p.modo !== 'ahora') return `Solo le llega a quien escriba en las 24 h de antes: hoy serían ${miles(hoy)} de ${miles(todos)}. Para que llegue a todos va una plantilla`;
    return hoy < todos ? `Hoy les llega a ${miles(hoy)} de ${miles(todos)}: el resto no escribió en las últimas 24 h` : '';
}
/** `cuentas`: {estimados, abiertos} por mensaje, de `useEditor`. */
export function revisar(f, clase, ficha, { conInvitacion, cuentas = {} } = {}) {
    const van = enOrden(f.pasos, clase).filter((p) => p.on && !p.ya);
    const salida = [];
    van.forEach((p) => {
        const pon = (t, frena) => salida.push({ id: p.id, n: p.n, t, frena: !!frena });
        const antes = p.de && f.pasos.find((x) => x.id === p.de.p);
        const c = momento(p, clase);
        const fi = ficha(p.pl);
        if (antes?.on && !antes.ya && c < momento(antes, clase)) pon(`Sale antes que «${antes.n}», que va primero`);
        if (esPlantilla(p)) {
            if (!p.pl) pon('Falta elegir la plantilla', true);
            else if (fi === null) pon('La plantilla ya no existe', true);
            else if (fi && fi.st !== 'ok') pon(`La plantilla no está aprobada: ${ESTADO_PLANTILLA[fi.st][0].toLowerCase()}`, true);
        } else {
            if (!p.tx.trim()) pon(p.img ? 'La imagen necesita un texto' : 'Está vacío', true);
            const conPlantilla = f.pasos.some((q) => q.on && esPlantilla(q) && c >= momento(q, clase) && c - momento(q, clase) <= DIA * 6e4);
            if (['todos', 'no'].includes(p.a)) { const t = sinPlantilla(p, cuentas); if (t) pon(t); }
            else if (!conPlantilla && !conInvitacion) pon('No hay una plantilla en las 24 h de antes: casi nadie lo recibe');
        }
        const malo = [...textoDe(p, fi).matchAll(/\{([^{}]*)\}/g)].find((m) => !VARIABLES.includes(m[1]));
        if (malo) pon(`{${malo[1]}} no existe`);
        p.bt.forEach((b) => {
            const re = contesta(b);
            if (!esPlantilla(p) && !b.t.trim()) pon('Hay un botón sin texto', true);
            if (!esPlantilla(p) && b.tipo === 'link' && !linkBien(b.url)) pon(`«${b.t || 'Botón'}» no tiene un link válido`, true);
            if (re && !re.her && !re.tx.trim() && !re.pon && !re.sac && !re.asi) pon(`«${b.t}» no contesta nada`);
            if (re?.lk && !re.her && (!re.lk.t.trim() || !linkBien(re.lk.url))) pon(`La respuesta de «${b.t}» tiene un link sin terminar`);
        });
    });
    return salida;
}

/** Cómo está el flujo: [texto, ícono, color]. */
export function estadoDe(f) {
    if (f.on) return ['Programado', Check, 'ok'];
    if (f.hecho) return ['Ya salió', Check, 'ok'];
    return f.pz ? ['Pausado', Pause, 'wa'] : ['Borrador', Pencil, 't2'];
}
/** Lo que no deja programarlo, en pocas palabras, o ''. */
export function faltaPara(f, errores) {
    if (!f.pasos.some((p) => p.on)) return 'Falta agregar mensajes';
    if (!f.principal && !f.gente?.cargados) return 'Falta elegir a quién le llega';
    return errores.some((e) => e.frena) ? 'Hay algo para completar' : '';
}
/** Los que un flujo en marcha todavía no tiene programados: se sumaron después de prenderlo. */
export const sinProgramar = (f, clase) => (f.on ? f.pasos.filter((p) => p.on && !p.ya && p.st === 'borrador' && (p.modo === 'ahora' || momento(p, clase) > Date.now())) : []);
export const aQuienDe = (p) => ({ todos: 'A todos', no: 'No respondieron', tocaron: `Tocaron «${p.av}»`, etiqueta: `Con la etiqueta «${p.av}»` }[p.a]);
export const SALIDAS = { [SIG]: 'Siguiente paso', [NO]: 'Si no responde' };
export const tieneRespuestas = (p) => respuestas(p).length > 0;
