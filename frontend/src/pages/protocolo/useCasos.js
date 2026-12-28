// Los casos de un protocolo y lo que se les puede hacer. Marcar un paso mueve la fila al instante con la etapa
// calculada acá (optimista.js); el servidor guarda de fondo y, si falla, la persona vuelve a donde estaba y avisa
// (ADR-W673). El aviso trae «Deshacer» (el servidor lo permite un rato, mientras nadie haya marcado otro paso).
import { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import api from '../../services/api';
import { useDatosCacheados } from '../../services/cacheDeVistas';
import { toast } from '../../components/standard';
import { mensajeDeError } from '../../components/ficha/fichaApi';
import { OBJECIONES, PASOS } from './modelo';
import { despuesDe } from './optimista';

const quieto = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
/** Un cambio de la lista se ve como un proceso: lo que se va se desvanece y el resto se acomoda (View Transitions). */
export function conTransicion(cambio) {
    if (!document.startViewTransition || quieto()) cambio();
    else document.startViewTransition(() => flushSync(cambio));
}

const ids = (casos) => casos.map((c) => c.id);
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

    /** Pasa a una etapa (`etapa`, de PASOS) a una o varias personas; `extra`: {motivo, nota}. `alHecho` avisa a quien
     *  lo pidió para que muestre el tilde un instante antes de que la fila se mueva. Devuelve true: ya está en pantalla. */
    const marcar = useCallback(async (casos, etapa, extra = {}, { alHecho } = {}) => {
        const def = PASOS[etapa];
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

    /** Cambia un dato de varias personas (`campo`) a `v`. Se ve al instante, como los pasos, y se puede deshacer.
     *  `pedir(casos, v)` lo guarda en el servidor. */
    const poner = useCallback((casos, campo, v, pedir, hecho) => {
        const antes = casos.map((c) => ({ id: c.id, [campo]: c[campo] ?? null }));
        const guardar = (lista, x) => porTandas(lista, (tanda) => pedir(tanda, x));
        const volver = () => {
            const grupos = casos.reduce((m, c) => m.set(c[campo] ?? null, [...(m.get(c[campo] ?? null) || []), c]), new Map());
            aplicar(antes, true);
            enOrden(async () => { for (const [x, l] of grupos) await guardar(l, x); }).then(() => toast('Deshecho'), (e) => { aplicar(casos.map((c) => ({ id: c.id, [campo]: v })), true); toast(mensajeDeError(e), 'error'); });
        };
        aplicar(casos.map((c) => ({ id: c.id, [campo]: v })), true);
        enOrden(() => guardar(casos, v)).then(
            () => toast(hecho + (casos.length > 1 ? ` · ${casos.length} personas` : ''), 'success', { label: 'Deshacer', onClick: volver }),
            (e) => { aplicar(antes, true); toast(mensajeDeError(e), 'error'); });
    }, [aplicar, enOrden]);
    /** Pasa personas a la lista de alguien (`id` null: quedan sin asignar). */
    const asignar = useCallback((casos, id, quien) => poner(casos, 'asignado_id', id,
        (l, v) => api.post(`/protocolo/${protocolo}/asignar`, { client_ids: ids(l), persona_id: v }), id == null ? 'Sin asignar' : `Asignado a ${quien}`), [protocolo, poner]);
    /** Marca si la objeción fue logística o de miedo (`tipo` null: sin clasificar), en la llamada que la tiene. */
    const objetar = useCallback((casos, tipo) => poner(casos, 'objecion_tipo', tipo,
        (l, v) => api.post(`/protocolo/${protocolo}/objecion`, { client_ids: ids(l), tipo: v, agendas: Object.fromEntries(l.filter((c) => c.objecion_de).map((c) => [c.id, c.objecion_de])) }),
        tipo ? `Objeción: ${OBJECIONES.find((o) => o.id === tipo).label}` : 'Objeción sin clasificar'), [protocolo, poner]);

    /** Se registró una venta o un pago desde acá: si todavía no estaba en el proceso, entra, para que esa plata se cuente. */
    const trasVenta = useCallback((caso) => {
        const accion = protocolo === 'cash' ? !caso.t_contacto && 'contactado' : !caso.t_acepto && caso.etapa !== 'ganado' && 'acepto';
        if (!accion) return Promise.resolve();
        return enOrden(() => api.post(`/protocolo/${protocolo}/accion`, { client_ids: [caso.id], accion, agendas: caso.appointment_id ? { [caso.id]: caso.appointment_id } : {} }))
            .catch((e) => toast(mensajeDeError(e), 'error'));
    }, [protocolo, enOrden]);

    return { datos, error, cargando, marcar, asignar, objetar, trasVenta, recargar: () => { fresco.current = true; setVersion((v) => v + 1); } };
}
