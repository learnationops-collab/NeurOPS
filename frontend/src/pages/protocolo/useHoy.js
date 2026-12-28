// El checklist de hoy (ADR-W694): los huecos sin llamadas, las tareas y lo hecho. Tildar y agregar se ven al instante y se
// guardan de fondo; si algo no se guardó, vuelve a como estaba y avisa.
import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../services/api';
import { useDatosCacheados } from '../../services/cacheDeVistas';
import { toast } from '../../components/standard';
import { mensajeDeError } from '../../components/ficha/fichaApi';
import { recibir } from '../../salesMax/foco';

/** `activo`: se está mirando el checklist. Al volver a él se pide de nuevo: lo hecho en las colas cambió. `dia` (AAAA-MM-DD):
 *  otro día, el de un hueco del calendario; lo que se agrega queda para ese día. */
export function useHoy(activo, dia = null) {
    const [version, setVersion] = useState(0);
    const { datos, error, setDatos } = useDatosCacheados(`salesmax:hoy:${dia || ''}`,
        (signal) => api.get('/sales-max/hoy', { params: { dia: dia || undefined }, signal }).then((r) => { if (!dia) recibir(r.data.foco); return r.data; }), { version });
    const entro = useRef(false);
    useEffect(() => { if (activo && entro.current) setVersion((v) => v + 1); entro.current = true; }, [activo]);

    const cambiar = useCallback((fn) => setDatos((d) => (d ? { ...d, ...fn(d) } : d)), [setDatos]);
    const enTareas = useCallback((fn) => cambiar((d) => ({ tareas: fn(d.tareas) })), [cambiar]);
    const falla = (volver) => (e) => { volver(); toast(mensajeDeError(e), 'error'); };

    const agregar = useCallback((titulo) => {
        const id = `n${Date.now()}`;
        enTareas((l) => [...l, { id, titulo, hecha: false, propia: true, nueva: true }]);
        return api.post('/sales-max/tareas', { titulo, fecha: dia || undefined }).then(
            (r) => enTareas((l) => l.map((t) => (t.id === id ? r.data.tareas[0] : t))), falla(() => enTareas((l) => l.filter((t) => t.id !== id))));
    }, [enTareas, dia]);
    const tildar = useCallback((tarea, hecha) => {
        const poner = (v) => enTareas((l) => l.map((t) => (t.id === tarea.id ? { ...t, hecha: v } : t)));
        poner(hecha);
        api.patch(`/sales-max/tareas/${tarea.id}`, { hecha }).catch(falla(() => poner(!hecha)));
    }, [enTareas]);
    const borrar = useCallback((tarea) => {
        enTareas((l) => l.filter((t) => t.id !== tarea.id));
        api.delete(`/sales-max/tareas/${tarea.id}`).catch(falla(() => enTareas((l) => [...l, tarea])));
    }, [enTareas]);
    const marcar = useCallback((clave, hecho) => {
        const poner = (v) => cambiar((d) => ({ checks: { ...d.checks, [clave]: v } }));
        poner(hecho);
        api.put('/sales-max/check', { clave, hecho }).catch(falla(() => poner(!hecho)));
    }, [cambiar]);
    return { datos, error, agregar, tildar, borrar, marcar, recargar: () => setVersion((v) => v + 1) };
}
