// Los leads que miden Stats y el mapa de calor del flujo. Con la API son los reales
// (GET /agendas-v2/estadisticas, últimos 180 días): los que agendaron y los que dejaron sus datos y se
// cayeron antes. En modo local (tests, VITE_AGENDAS_LOCAL) son los de ejemplo (datosEjemplo.js).
// Cada lead: {t, ev, llego, desc, agenda, score, closer, setter, origen, grupo, hora, dow} y, si agendó,
// {id, nombre, segmento, inicio, estado}. `completar` le suma de dónde vino (proc) y qué sesión es (sesion).
// `otras`: las agendas que carga el equipo (segunda llamada, pase de triage…): solo para la lista de Agendas.
// `llego`: 0 entró, 1 dejó el contacto, 2..n+1 respondió cada pregunta, n+2 llegó al calendario, n+3 agendó.

import { useEffect, useMemo, useState } from 'react';
import api from '../../../../services/api';
import { MODO_LOCAL } from '../../data/modo';
import { useDatos } from '../../data/hooks';
import { buscar, nombreOrigen } from '../../core/datos';
import { slugify } from '../../core/util';
import { tipoFunnel } from '../../core/normalizar';
import { datosEjemplo } from './datosEjemplo';
import { procedenciaDe, sesionDeLead } from './clasificar';

const DIA = 86400000;
// Lo traído se reusa un rato (cambiar de sección no vuelve a pedir); una agenda nueva lo renueva al
// momento y, con la pestaña a la vista, se vuelve a pedir cada 30 s (los que se caen no avisan).
const VIGENCIA = 30000;

let cache = null; // {t, clave, crudos: {leads, otras}}
let enCurso = null;

function traer(clave) {
    if (cache && cache.clave === clave && Date.now() - cache.t < VIGENCIA) return Promise.resolve(cache.crudos);
    if (enCurso && enCurso.clave === clave) return enCurso.p;
    const p = api.get('/agendas-v2/estadisticas', { skipBugReport: true }).then(({ data }) => {
        const lista = (k) => (data && Array.isArray(data[k]) ? data[k] : []);
        const crudos = { leads: lista('leads'), otras: lista('otras') };
        cache = { t: Date.now(), clave, crudos };
        return crudos;
    }).finally(() => { if (enCurso && enCurso.p === p) enCurso = null; });
    enCurso = { clave, p };
    return p;
}

// El nombre del link por el que entró (?o=). En un funnel de setting el código es el del setter
// (codigo_setter): se muestra su nombre. Si no, el de la procedencia del funnel (por su nombre en slug o
// por su id) y, si no aparece, el slug tal cual.
function nombreDeOrigen(d, l) {
    if (!l.origen) return 'Directo';
    const e = buscar(d, 'eventos', l.ev), f = e && buscar(d, 'funnels', e.funnel);
    if (f && tipoFunnel(f) === 'setting' && l.setter) return l.setter;
    const o = f ? (f.origenes || []).find(x => slugify(nombreOrigen(d, x)) === l.origen || x.id === l.origen) : null;
    if (o) return nombreOrigen(d, o);
    if (l.setter) return l.setter;
    // Un código de setter que ya no se reconoce (el setter dejó el funnel o la cuenta).
    return f && tipoFunnel(f) === 'setting' && /^[0-9a-z]{6}$/.test(l.origen) && /\d/.test(l.origen) ? 'Setter (' + l.origen + ')' : l.origen;
}

export function normalizarLeads(d, crudos) {
    return crudos.map(l => {
        const h = l.inicio != null ? new Date(l.inicio) : null;
        return {
            ...l, origen: nombreDeOrigen(d, l), origenCrudo: l.origen,
            // El horario de la agenda en la zona de quien mira.
            hora: h ? h.getHours() : null, dow: h ? h.getDay() : null,
        };
    });
}

const completar = (d, leads) => leads.map(l => (l.agenda ? { ...l, proc: procedenciaDe(d, l), sesion: sesionDeLead(d, l) } : { ...l, proc: procedenciaDe(d, l) }));

/** {leads, otras, ejemplo, cargando, error}. leads null mientras carga o sin eventos. */
export function useLeads() {
    const { d, reservas } = useDatos();
    const clave = MODO_LOCAL ? '' : String(reservas.length) + '/' + (reservas.length ? reservas[reservas.length - 1].id : '');
    const [est, setEst] = useState({ clave: null, crudos: null, error: false });
    const [vuelta, setVuelta] = useState(0);

    useEffect(() => {
        if (MODO_LOCAL) return undefined;
        const t = setInterval(() => { if (document.visibilityState !== 'hidden') setVuelta(v => v + 1); }, VIGENCIA);
        return () => clearInterval(t);
    }, []);

    useEffect(() => {
        if (MODO_LOCAL) return undefined;
        let vivo = true;
        traer(clave).then(
            crudos => { if (vivo) setEst({ clave, crudos, error: false }); },
            () => { if (vivo) setEst(x => ({ ...x, clave, error: true })); },
        );
        return () => { vivo = false; };
    }, [clave, vuelta]);

    const listos = useMemo(() => {
        if (MODO_LOCAL) { const x = datosEjemplo(d); return { leads: x ? completar(d, x.leads) : null, otras: [] }; }
        if (!est.crudos) return { leads: null, otras: [] };
        return { leads: completar(d, normalizarLeads(d, est.crudos.leads)), otras: completar(d, normalizarLeads(d, est.crudos.otras)) };
    }, [d, est.crudos]);

    return { ...listos, ejemplo: MODO_LOCAL, cargando: !MODO_LOCAL && !est.crudos && !est.error, error: est.error };
}

// Alcance por paso de un evento en los últimos 30 días, para el mapa de calor del flujo.
// reach: [0] entraron (null con datos reales: no se cuenta), [1] contacto, [2..n+1] preguntas,
// [n+2] llegaron al calendario, [n+3] agendaron.
export function reachEvento(d, e, leads, ahora = Date.now()) {
    const fo = buscar(d, 'formularios', e.formulario), n = fo ? fo.preguntas.length : 0, desde = ahora - 30 * DIA;
    const ls = leads.filter(l => l.ev === e.id && l.t >= desde);
    const reach = [];
    for (let i = 0; i <= n + 3; i++) reach.push(ls.filter(l => l.agenda || l.llego >= i).length);
    if (!MODO_LOCAL) reach[0] = null;
    return reach;
}
