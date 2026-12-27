// Los casos de un protocolo y lo que se les puede hacer. Marcar un paso mueve la fila al instante con la etapa
// calculada acá (optimista.js); el servidor guarda de fondo y, si falla, la persona vuelve a donde estaba y avisa
// (ADR-W673). El aviso trae «Deshacer» (el servidor lo permite un rato, mientras nadie haya marcado otro paso).
import { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import api from '../../services/api';
import { useDatosCacheados } from '../../services/cacheDeVistas';
import { toast } from '../../components/standard';
import { mensajeDeError } from '../../components/ficha/fichaApi';
import { ACCIONES } from './modelo';
import { despuesDe } from './optimista';

const quieto = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
/** Un cambio de la lista se ve como un proceso: lo que se va se desvanece y el resto se acomoda (View Transitions). */
export function conTransicion(cambio) {
    if (!document.startViewTransition || quieto()) cambio();
    else document.startViewTransition(() => flushSync(cambio));
}

const TANDA = 300;  // lo que el servidor acepta por pedido
/** Pide de a tandas y junta las respuestas en una. */
async function porTandas(lista, pedir) {
    const junto = {};
    for (let i = 0; i < lista.length; i += TANDA) {
        const { data } = await pedir(lista.slice(i, i + TANDA));
        Object.entries(data).forEach(([k, v]) => { junto[k] = [...(junto[k] || []), ...v]; });
    }
    return junto;
}

export function useCasos(protocolo, { meses }) {
    const [version, setVersion] = useState(0);
    const fresco = useRef(false);            // «Actualizar» pide la lista recién armada, sin lo que recuerda el servidor
    const cola = useRef(Promise.resolve());  // los pasos se guardan de a uno y en orden
    const turno = useRef({ n: 0, de: {} });  // el último paso pedido para cada persona: una respuesta vieja no lo pisa
    const clave = `protocolo:${protocolo}:${meses}`;
    const { datos, error, cargando, setDatos } = useDatosCacheados(clave,
        (signal) => {
            const params = { meses, ...(fresco.current ? { fresco: 1 } : {}) };
            fresco.current = false;
            return api.get(`/protocolo/${protocolo}/casos`, { params, signal }).then((r) => r.data);
        }, { version });
    const tope = datos?.max_seguimientos;

    const aplicar = useCallback((parciales, movida = false) => {
        if (!parciales.length) return;
        const por = Object.fromEntries(parciales.map((p) => [p.id, p]));
        const cambio = () => setDatos((prev) => (prev ? { ...prev, casos: prev.casos.map((c) => (por[c.id] ? { ...c, ...por[c.id] } : c)) } : prev));
        if (movida) conTransicion(cambio); else cambio();
    }, [setDatos]);
    const enOrden = useCallback((pedir) => {
        const p = cola.current.then(pedir, pedir);
        cola.current = p.catch(() => {});
        return p;
    }, []);

    const deshacer = useCallback((eventos) => {
        enOrden(() => porTandas(eventos, (tanda) => api.post(`/protocolo/${protocolo}/deshacer`, { eventos: tanda })))
            .then((r) => { aplicar(r.casos, true); toast('Deshecho'); })
            .catch((e) => toast(mensajeDeError(e), 'error'));
    }, [protocolo, aplicar, enOrden]);

    /** Marca un paso (`clave` de ACCIONES) en una o varias personas; `extra`: {motivo, nota}. `alHecho` avisa a quien
     *  lo pidió para que muestre el tilde un instante antes de que la fila se mueva. Devuelve true: ya está en pantalla. */
    const marcar = useCallback(async (casos, claveAccion, extra = {}, { alHecho } = {}) => {
        const def = ACCIONES[claveAccion];
        if (!def?.accion || !casos.length) return false;
        const n = ++turno.current.n;
        casos.forEach((c) => { turno.current.de[c.id] = n; });
        const vigentes = (lista) => lista.filter((c) => turno.current.de[c.id] === n);
        const agendas = Object.fromEntries(casos.filter((c) => c.appointment_id).map((c) => [c.id, c.appointment_id]));
        enOrden(() => porTandas(casos.map((c) => c.id), (ids) => api.post(`/protocolo/${protocolo}/accion`, { client_ids: ids, accion: def.accion, agendas, ...extra }))).then((r) => {
            aplicar(vigentes(r.casos));
            toast(casos.length > 1 ? `${def.hecho} · ${casos.length} personas` : def.hecho, 'success', { label: 'Deshacer', onClick: () => deshacer(r.eventos) });
        }, (e) => {
            aplicar(vigentes(casos), true);  // no se guardó: cada uno vuelve a donde estaba
            toast(mensajeDeError(e), 'error');
        });
        if (alHecho) { alHecho(); await espera(quieto() ? 0 : 240); }
        aplicar(casos.map((c) => ({ id: c.id, ...despuesDe(c, def.accion, { ...extra, tope, grupo: protocolo === 'cash' }) })), true);
        return true;
    }, [protocolo, aplicar, deshacer, enOrden, tope]);

    /** Pasa personas a la lista de alguien (`id` null: quedan sin asignar). Se ve al instante, como los pasos. */
    const asignar = useCallback((casos, id, quien) => {
        const antes = casos.map((c) => ({ id: c.id, asignado_id: c.asignado_id ?? null }));
        const pasar = (lista, a) => porTandas(lista, (ids) => api.post(`/protocolo/${protocolo}/asignar`, { client_ids: ids, persona_id: a }));
        const volver = () => {
            const grupos = Map.groupBy ? Map.groupBy(antes, (c) => c.asignado_id) : antes.reduce((m, c) => m.set(c.asignado_id, [...(m.get(c.asignado_id) || []), c]), new Map());
            aplicar(antes, true);
            enOrden(async () => { for (const [a, l] of grupos) await pasar(l.map((c) => c.id), a); }).then(() => toast('Deshecho'), (e) => { aplicar(antes.map((c) => ({ ...c, asignado_id: id })), true); toast(mensajeDeError(e), 'error'); });
        };
        aplicar(casos.map((c) => ({ id: c.id, asignado_id: id })), true);
        enOrden(() => pasar(casos.map((c) => c.id), id)).then(
            () => toast((id == null ? 'Sin asignar' : `Asignado a ${quien}`) + (casos.length > 1 ? ` · ${casos.length} personas` : ''), 'success', { label: 'Deshacer', onClick: volver }),
            (e) => { aplicar(antes, true); toast(mensajeDeError(e), 'error'); });
    }, [protocolo, aplicar, enOrden]);

    return { datos, error, cargando, marcar, asignar, recargar: () => { fresco.current = true; setVersion((v) => v + 1); } };
}
