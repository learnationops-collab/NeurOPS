// Los flujos de una clase (/api/whatsapp/flujos, ADR-W688) y su historial. Lo que se cambia se ve al instante y se guarda solo:
// se manda el documento entero con la versión sobre la que se editó y, si alguien lo cambió antes, llega el suyo.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api from '../../../services/api';
import { toast } from '../../../components/standard';
import { mensajeDe } from './useWorkshopDari';

const ESPERA = 700;
/** Lo que se edita; lo demás (cómo está, cómo le fue, a cuántos llega) lo dice el servidor. */
const cuerpo = ({ n, rep, lote, desc, pasos }) => ({ n, rep, lote, desc, pasos });
/** Lo del servidor que no pisa lo que se está escribiendo. */
const leido = (pasos, frescos) => pasos.map((p) => {
    const f = frescos.find((x) => x.id === p.id);
    if (!f) return p;
    // Lo que contesta la plantilla lo sabe el servidor.
    const bt = f.pl === p.pl ? p.bt.map((b) => { const s = f.bt.find((x) => x.id === b.id); return s ? { ...b, pre: s.pre, re: b.re?.her ? s.re : b.re } : b; }) : p.bt;
    return { ...p, bt, paso: f.paso, st: f.st, cu: f.cu, sigue: f.sigue, ya: f.ya, salio: f.salio, env: f.env };
});
const escribiendo = () => !!document.activeElement?.closest?.('[data-deshace]');

/** `mirando`: si están a la vista se vuelven a pedir cada minuto; si no, quedan para poder deshacer desde otra pantalla.
 *  `inicio`: cuándo empieza la clase; si cambia, cambian las horas de los mensajes. */
export function useFlujos(tallerId, mirando, inicio) {
    const [estado, setEstado] = useState(null);   // {taller, flujos, clase, meta, hoy, variables, asignables}
    const [error, setError] = useState('');
    const [guardando, setGuardando] = useState({});
    const flujos = useRef([]);
    const cola = useRef({});   // {id: {reloj, yendo, sucio}}

    const poner = useCallback((lista) => { flujos.current = lista; setEstado((e) => (e ? { ...e, flujos: lista } : e)); }, []);
    const cambiar = useCallback((id, f) => poner(flujos.current.map((x) => (x.id === id ? f(x) : x))), [poner]);

    const recargar = useCallback(() => {
        if (!tallerId) return Promise.resolve();
        return api.get('/whatsapp/flujos', { params: { taller: tallerId } }).then((r) => {
            // Lo que todavía no se guardó queda como está en pantalla.
            const lista = r.data.flujos.map((f) => { const aca = flujos.current.find((x) => x.id === f.id); const c = cola.current[f.id]; return aca && (c?.reloj || c?.yendo) ? { ...aca, gente: f.gente } : f; });
            flujos.current = lista;
            setEstado({ ...r.data, taller: tallerId, flujos: lista });
            setError('');
        }).catch((e) => setError(mensajeDe(e, 'No se pudieron cargar los flujos')));
    }, [tallerId]);

    useEffect(() => { flujos.current = []; setEstado(null); }, [tallerId]);
    useEffect(() => {
        if (!mirando) return undefined;
        recargar();
        const cada = setInterval(() => { if (document.visibilityState === 'visible' && !escribiendo()) recargar(); }, 60000);
        return () => clearInterval(cada);
    }, [mirando, recargar, inicio]);

    const mandar = useCallback(async (id) => {
        const c = cola.current[id] || (cola.current[id] = {});
        clearTimeout(c.reloj);
        c.reloj = null;
        if (c.yendo) { c.otra = true; return c.yendo; }
        const f = flujos.current.find((x) => x.id === id);
        if (!f) return null;
        setGuardando((g) => ({ ...g, [id]: true }));
        c.yendo = api.put(`/whatsapp/flujos/${id}`, { ...cuerpo(f), v: f.v }).then((r) => {
            const g = r.data.flujo;
            // Lo escrito queda como está en pantalla (el servidor recorta lo que está a medias): del suyo, los estados.
            cambiar(id, (x) => ({ ...x, ...g, ...cuerpo(x), gente: g.gente || x.gente, pasos: leido(x.pasos, g.pasos) }));
            return true;
        }).catch((e) => {
            if (e?.response?.status === 409 && e.response.data?.flujo) cambiar(id, () => e.response.data.flujo);
            toast(mensajeDe(e, 'No se guardó. Revisá la conexión'), 'error');
            return false;
        }).finally(() => {
            c.yendo = null;
            setGuardando((g) => ({ ...g, [id]: false }));
            if (c.otra) { c.otra = false; mandar(id); }
        });
        return c.yendo;
    }, [cambiar]);

    /** Cambia el flujo en pantalla y lo guarda al ratito. `ya`: enseguida. */
    const editar = useCallback((id, f, ya) => {
        cambiar(id, f);
        const c = cola.current[id] || (cola.current[id] = {});
        clearTimeout(c.reloj);
        if (ya) return mandar(id);
        c.reloj = setTimeout(() => mandar(id), ESPERA);
        return null;
    }, [cambiar, mandar]);

    /** Que no quede nada por guardar antes de prenderlo, copiarlo o salir. */
    const asentar = useCallback(async (id) => {
        const c = cola.current[id];
        if (c?.reloj) await mandar(id);
        while (cola.current[id]?.yendo) await cola.current[id].yendo;   // puede haber otra vuelta
    }, [mandar]);
    useEffect(() => () => { Object.entries(cola.current).forEach(([id, c]) => { if (c.reloj) mandar(Number(id)); }); }, [mandar]);   // la cola de ahora, no la del montaje

    const acciones = useMemo(() => {
        const con = (id) => (r) => { if (r.data.flujo) cambiar(id, () => r.data.flujo); return r.data; };
        const post = (id, que, datos) => asentar(id).then(() => api.post(`/whatsapp/flujos/${id}/${que}`, datos)).then(con(id));
        return {
            nuevo: (n, copia) => (typeof copia === 'number' ? asentar(copia) : Promise.resolve()).then(() => api.post('/whatsapp/flujos', { taller: tallerId, n, copia }))
                .then((r) => { poner([...flujos.current, r.data.flujo]); return r.data.flujo; }),
            quitar: (id) => asentar(id).then(() => api.delete(`/whatsapp/flujos/${id}`)).then(() => poner(flujos.current.filter((f) => f.id !== id))),
            volver: (id) => api.post(`/whatsapp/flujos/${id}/volver`).then((r) => { poner([...flujos.current.filter((f) => f.id !== id), r.data.flujo].sort((a, b) => b.principal - a.principal || a.id - b.id)); return r.data.flujo; }),
            prender: (id) => post(id, 'prender'), apagar: (id) => post(id, 'apagar'), repetir: (id, si) => post(id, 'repetir', { si }),
            sumarFuente: (id, fuente) => post(id, 'fuentes', fuente),
            quitarFuente: (id, fid) => asentar(id).then(() => api.delete(`/whatsapp/flujos/${id}/fuentes/${fid}`)).then(con(id)),
            etiqueta: (id, etiqueta) => asentar(id).then(() => api.put(`/whatsapp/flujos/${id}/etiqueta`, { etiqueta })).then(con(id)),
            gente: (id) => asentar(id).then(() => api.get(`/whatsapp/flujos/${id}/gente`)).then((r) => { cambiar(id, (f) => ({ ...f, gente: r.data.gente })); return r.data; }),
        };
    }, [asentar, cambiar, poner, tallerId]);

    return { ...(estado || {}), listo: estado?.taller === tallerId, error, guardando, recargar, editar, asentar, uno: (id) => flujos.current.find((f) => f.id === id), ...acciones };
}

/** Cómo le fue a cada envío: {envios, link_clase, hoy}. */
export function useEnvios(tallerId) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState('');
    const pedir = useCallback(() => api.get('/whatsapp/flujos/historial', { params: { taller: tallerId } })
        .then((r) => { setDatos({ ...r.data, taller: tallerId }); setError(''); }).catch((e) => setError(mensajeDe(e, 'No se pudo cargar el historial'))), [tallerId]);
    useEffect(() => {
        if (!tallerId) return undefined;
        pedir();
        const cada = setInterval(() => { if (document.visibilityState === 'visible') pedir(); }, 60000);
        return () => clearInterval(cada);
    }, [pedir, tallerId]);
    return { datos: datos?.taller === tallerId ? datos : null, error, recargar: pedir };
}
