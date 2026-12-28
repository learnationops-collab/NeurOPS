// Los seguimientos de las llamadas (ADR-W694): los mismos que estaban en «Seguir», uno por agenda. «No respondió» y las
// demás salidas de la fila se guardan solas y traen «Deshacer»; lo que decide la llamada se reporta en la ficha.
import { useCallback, useState } from 'react';
import api from '../../services/api';
import { useDatosCacheados } from '../../services/cacheDeVistas';
import { toast } from '../../components/standard';
import { mensajeDeError } from '../../components/ficha/fichaApi';
import { conTransicion } from './useCasos';
import { OBJECIONES } from './modelo';

export function useSeguimientos() {
    const [version, setVersion] = useState(0);
    const { datos, error, cargando, setDatos } = useDatosCacheados('protocolo:seguimientos',
        (signal) => api.get('/sales-max/seguimientos', { params: { todas: 1 }, signal }).then((r) => r.data), { version });
    const recargar = useCallback(() => setVersion((v) => v + 1), []);
    const enCasos = useCallback((fn) => conTransicion(() => setDatos((d) => (d ? { ...d, casos: fn(d.casos) } : d))), [setDatos]);

    /** Una acción de la fila (`triage_seguir_service.accion`). Devuelve true si quedó. */
    const accion = useCallback(async (caso, cuerpo) => {
        try {
            const { data } = await api.post(`/sales-max/seguimientos/${caso.id}/accion`, cuerpo);
            enCasos((l) => (data.caso ? l.map((c) => (c.id === caso.id ? { ...c, ...data.caso } : c)) : l.filter((c) => c.id !== caso.id)));
            const volver = () => api.post(`/sales-max/seguimientos/${caso.id}/accion`, { accion: 'deshacer', antes: data.antes })
                .then(() => { enCasos((l) => (l.some((c) => c.id === caso.id) ? l.map((c) => (c.id === caso.id ? caso : c)) : [...l, caso])); toast('Deshecho'); }, (e) => toast(mensajeDeError(e), 'error'));
            const hecho = { no_respondio: data.caso ? `No respondió: contacto ${data.caso.intentos}` : 'Seguimiento cerrado', mas_adelante: 'Queda para más adelante', no_interesa: 'Seguimiento cerrado', agendo: 'Agendada' }[cuerpo.accion];
            toast(`${caso.nombre} · ${hecho}`, 'success', data.antes ? { label: 'Deshacer', onClick: volver } : null);
            return true;
        } catch (e) { toast(mensajeDeError(e), 'error'); return false; }
    }, [enCasos]);

    /** Marca si la objeción fue logística o de miedo (`tipo` null: sin clasificar). */
    const objetar = useCallback((casos, tipo) => {
        const de = Object.fromEntries(casos.map((c) => [c.id, c.objecion_tipo ?? null]));
        const poner = (v) => enCasos((l) => l.map((c) => (c.id in de ? { ...c, objecion_tipo: v(c.id) } : c)));
        const guardar = (ids, v) => api.post('/sales-max/seguimientos/objecion', { ids, tipo: v });
        const deshacer = () => {
            poner((id) => de[id]);
            Promise.all([...new Set(Object.values(de))].map((v) => guardar(casos.filter((c) => de[c.id] === v).map((c) => c.id), v))).then(() => toast('Deshecho'), (e) => toast(mensajeDeError(e), 'error'));
        };
        poner(() => tipo);
        guardar(casos.map((c) => c.id), tipo).then(
            () => toast((tipo ? `Objeción: ${OBJECIONES.find((o) => o.id === tipo).label}` : 'Objeción sin clasificar') + (casos.length > 1 ? ` · ${casos.length} personas` : ''), 'success', { label: 'Deshacer', onClick: deshacer }),
            (e) => { poner((id) => de[id]); toast(mensajeDeError(e), 'error'); });
    }, [enCasos]);
    return { datos, error, cargando, accion, objetar, recargar };
}
