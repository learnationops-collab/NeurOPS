import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

// Las guías narradas (ADR-W459, reemplazan al Playbook): la biblioteca, la guía que se reproduce y el
// progreso. Una sola cosa abierta a la vez: abrir la biblioteca corta la guía y reproducir cierra la biblioteca.
const GuiasContext = createContext(null);

const contarPendientes = (guias) => guias.filter(g => g.mia && g.pendiente).length;

export function GuiasProvider({ children }) {
    const { user } = useAuth();
    const [datos, setDatos] = useState({ guias: [], pendientes: 0, edita: false });
    const [biblioteca, setBiblioteca] = useState(false);
    const [editor, setEditor] = useState(false);
    const [enCurso, setEnCurso] = useState(null); // { guia, desde, auto, prueba }

    const recargar = useCallback(() => {
        if (!user) return;
        api.get('/guias', { skipBugReport: true }).then(r => setDatos(r.data)).catch(() => { });
    }, [user]);
    useEffect(() => { recargar(); }, [recargar]);

    const abrirGuias = useCallback(() => { setEnCurso(null); setEditor(false); setBiblioteca(true); }, []);
    const cerrarGuias = useCallback(() => setBiblioteca(false), []);
    const abrirEditor = useCallback(() => { setEnCurso(null); setBiblioteca(false); setEditor(true); }, []);
    const cerrarEditor = useCallback(() => { setEditor(false); recargar(); }, [recargar]);
    // `prueba`: desde el editor, sin guardar progreso (la guía puede no estar guardada).
    const reproducir = useCallback((guia, desde = 0, { auto = true, prueba = false } = {}) => {
        setBiblioteca(false);
        setEditor(false);
        setEnCurso({ guia, desde, auto, prueba, volverAlEditor: prueba });
    }, []);
    const detener = useCallback(() => {
        setEnCurso(actual => {
            if (actual?.volverAlEditor) setEditor(true);
            return null;
        });
    }, []);

    // Solo sube: avisa hasta qué paso llegó si es más que lo que ya sabía.
    const marcarVistos = useCallback((guia, vistos) => {
        const conocida = datos.guias.find(g => g.id === guia.id);
        if (!conocida || vistos <= (conocida.vistos || 0)) return;
        setDatos(d => {
            const guias = d.guias.map(g => (g.id === guia.id
                ? { ...g, vistos, pendiente: vistos < (g.pasos || []).length } : g));
            return { ...d, guias, pendientes: contarPendientes(guias) };
        });
        api.post(`/guias/${guia.id}/progreso`, { vistos }, { skipBugReport: true }).catch(() => { });
    }, [datos.guias]);

    const valor = useMemo(() => ({
        ...datos, pendingCount: datos.pendientes, biblioteca, editor, enCurso,
        abrirGuias, cerrarGuias, abrirEditor, cerrarEditor, reproducir, detener, marcarVistos, recargar,
    }), [datos, biblioteca, editor, enCurso, abrirGuias, cerrarGuias, abrirEditor, cerrarEditor, reproducir, detener,
        marcarVistos, recargar]);
    return <GuiasContext.Provider value={valor}>{children}</GuiasContext.Provider>;
}

const VACIO = { guias: [], pendientes: 0, pendingCount: 0, edita: false, abrirGuias: () => { }, reproducir: () => { } };
export const useGuias = () => useContext(GuiasContext) || VACIO;
