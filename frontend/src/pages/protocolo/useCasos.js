// Los casos de un protocolo y lo que se les puede hacer. Cada paso se marca en el servidor y vuelve la etapa nueva;
// el aviso trae «Deshacer» (el servidor lo permite un rato, mientras nadie haya marcado otro paso).
// La fila se mueve al instante con la etapa calculada acá (optimista.js) y nada queda bloqueado mientras el servidor
// guarda: si falla, la persona vuelve a donde estaba y avisa (ADR-W673).
import { useCallback, useRef, useState } from 'react';
import api from '../../services/api';
import { useDatosCacheados } from '../../services/cacheDeVistas';
import { toast } from '../../components/standard';
import { mensajeDeError } from '../../components/ficha/fichaApi';
import { ACCIONES } from './modelo';
import { despuesDe } from './optimista';

export function useCasos(protocolo, { meses, alcance }) {
    const [version, setVersion] = useState(0);
    const fresco = useRef(false);  // «Actualizar» pide la lista recién armada, sin lo que recuerda el servidor
    const clave = `protocolo:${protocolo}:${meses}:${alcance}`;
    const { datos, error, cargando, setDatos } = useDatosCacheados(clave,
        (signal) => {
            const params = { meses, alcance, ...(fresco.current ? { fresco: 1 } : {}) };
            fresco.current = false;
            return api.get(`/protocolo/${protocolo}/casos`, { params, signal }).then((r) => r.data);
        }, { version });
    const tope = datos?.max_seguimientos;

    const aplicar = useCallback((parciales) => {
        const por = Object.fromEntries(parciales.map((p) => [p.id, p]));
        setDatos((prev) => (prev ? { ...prev, casos: prev.casos.map((c) => (por[c.id] ? { ...c, vuelta: false, ...por[c.id] } : c)) } : prev));
    }, [setDatos]);

    const deshacer = useCallback((eventos) => {
        api.post(`/protocolo/${protocolo}/deshacer`, { eventos })
            .then((r) => { aplicar(r.data.casos); toast('Deshecho'); })
            .catch((e) => toast(mensajeDeError(e), 'error'));
    }, [protocolo, aplicar]);

    /** Marca un paso (`clave` de ACCIONES) en una o varias personas. Devuelve si salió bien. */
    const marcar = useCallback(async (casos, claveAccion, extra = {}) => {
        const def = ACCIONES[claveAccion];
        if (!def?.accion || !casos.length) return false;
        aplicar(casos.map((c) => ({ id: c.id, ...despuesDe(c, def.accion, { motivo: extra.motivo, tope, grupo: protocolo === 'cash' }) })));
        try {
            const agendas = Object.fromEntries(casos.filter((c) => c.appointment_id).map((c) => [c.id, c.appointment_id]));
            const r = await api.post(`/protocolo/${protocolo}/accion`, { client_ids: casos.map((c) => c.id), accion: def.accion, agendas, ...extra });
            aplicar(r.data.casos);
            const texto = casos.length > 1 ? `${def.hecho} · ${casos.length} personas` : def.hecho;
            toast(texto, 'success', { label: 'Deshacer', onClick: () => deshacer(r.data.eventos) });
            return true;
        } catch (e) {
            aplicar(casos);  // no se guardó: cada uno vuelve a donde estaba
            toast(mensajeDeError(e), 'error');
            return false;
        }
    }, [protocolo, aplicar, deshacer, tope]);

    return { datos, error, cargando, marcando: false, marcar, recargar: () => { fresco.current = true; setVersion((v) => v + 1); } };
}
