import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { toast } from '../components/standard';
import { useAuth } from '../contexts/AuthContext';

// Las guías narradas (ADR-W459, reemplazan al Playbook): la biblioteca, la guía que se reproduce y el
// progreso. Una sola cosa abierta a la vez: abrir la biblioteca corta la guía y reproducir cierra la biblioteca.
const GuiasContext = createContext(null);

const contarPendientes = (guias) => guias.filter(g => g.mia && g.pendiente).length;

// Plazo de 3 días (ADR-W569): mientras corre, un aviso al entrar; vencido, la guía se abre sola y no se cierra
// hasta el último paso. Simulando no se obliga ni se avisa.
const diasQuedan = (g) => Math.max(1, Math.ceil((new Date(g.vence) - Date.now()) / 86400000));
let avisada = false;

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

    useEffect(() => {
        if (!user || user.is_impersonating || enCurso || biblioteca || editor) return;
        const obligatoria = datos.guias.find(g => g.obligatoria);
        if (obligatoria) {
            const desde = obligatoria.vistos < (obligatoria.pasos || []).length ? obligatoria.vistos : 0;
            setEnCurso({ guia: obligatoria, desde, auto: true, obligatoria: true });
            return;
        }
        const nueva = datos.guias.find(g => g.mia && g.pendiente && g.vence);
        if (nueva && !avisada) {
            avisada = true;
            const dias = diasQuedan(nueva);
            toast(`Guía pendiente: «${nueva.titulo}». ${dias === 1 ? 'Queda 1 día' : `Quedan ${dias} días`}; después se abre sola.`,
                'success', { label: 'Verla', onClick: () => setEnCurso({ guia: nueva, desde: nueva.vistos || 0, auto: true }) });
        }
    }, [datos.guias, user, enCurso, biblioteca, editor]);

    // Una guía obligatoria no se corta abriendo la biblioteca.
    const abrirGuias = useCallback(() => {
        if (enCurso?.obligatoria) return;
        setEnCurso(null); setEditor(false); setBiblioteca(true);
    }, [enCurso]);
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
        recargar();
    }, [recargar]);

    // Solo sube: avisa hasta qué paso llegó si es más que lo que ya sabía.
    const marcarVistos = useCallback((guia, vistos) => {
        const conocida = datos.guias.find(g => g.id === guia.id);
        if (!conocida || vistos <= (conocida.vistos || 0)) return;
        setDatos(d => {
            const guias = d.guias.map(g => (g.id === guia.id
                ? { ...g, vistos, pendiente: vistos < (g.pasos || []).length, obligatoria: g.obligatoria && vistos < (g.pasos || []).length } : g));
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
