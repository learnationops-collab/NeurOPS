import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../services/api';
import { toast } from '../components/standard';
import { useAuth } from '../contexts/AuthContext';
import { plazoDe } from './estados';
import { escenarioDe } from './practica/escenarios';

// Las guías narradas (ADR-W459, reemplazan al Playbook): la biblioteca, la guía que se reproduce y el
// progreso. Una sola cosa abierta a la vez: abrir la biblioteca corta la guía y reproducir cierra la biblioteca.
const GuiasContext = createContext(null);

const contarPendientes = (guias) => guias.filter(g => g.mia && g.pendiente).length;

// Mientras corre el plazo, un aviso al entrar. Vencida, una crítica se abre sola y no se cierra hasta terminarla
// (ADR-W569); una normal solo avisa (ADR-W658). Lo decide el servidor (`obligatoria`). Simulando no se obliga ni se avisa.
let avisada = false;

export function GuiasProvider({ children }) {
    const { user } = useAuth();
    const [datos, setDatos] = useState({ guias: [], pendientes: 0, edita: false });
    const [biblioteca, setBiblioteca] = useState(false);
    const [editor, setEditor] = useState(false);
    const [enCurso, setEnCurso] = useState(null); // { guia, desde, auto, prueba, directo }
    // Lo que se guarda de una guía va de a un pedido por vez: el primero crea la fila del avance de esa persona.
    const cola = useRef(Promise.resolve());

    const recargar = useCallback(() => {
        if (!user) return;
        api.get('/guias', { skipBugReport: true }).then(r => setDatos(r.data)).catch(() => { });
    }, [user]);
    useEffect(() => { recargar(); }, [recargar]);

    useEffect(() => {
        if (!user || user.is_impersonating || enCurso || biblioteca || editor) return;
        const obligatoria = datos.guias.find(g => g.obligatoria);
        if (obligatoria) {
            const desde = !obligatoria.practica && obligatoria.vistos < (obligatoria.pasos || []).length ? obligatoria.vistos : 0;
            setEnCurso({ guia: obligatoria, desde, auto: true, obligatoria: true });
            return;
        }
        const nueva = datos.guias.find(g => g.mia && g.pendiente && g.vence);
        if (nueva && !avisada) {
            avisada = true;
            toast(`Guía pendiente: «${nueva.titulo}». ${plazoDe(nueva)}.`, 'success',
                { label: escenarioDe(nueva)?.enVivo ? 'Hacerla' : nueva.practica ? 'Practicarla' : 'Verla', onClick: () => setEnCurso({ guia: nueva, desde: nueva.practica ? 0 : nueva.vistos || 0, auto: true }) });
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
    // `prueba`: desde el editor, sin guardar progreso (la guía puede no estar guardada). `directo`: en una con práctica,
    // empezar justo en `desde` y no en la primera misión sin hacer.
    const reproducir = useCallback((guia, desde = 0, { auto = true, prueba = false, directo = false } = {}) => {
        setBiblioteca(false);
        setEditor(false);
        setEnCurso({ guia, desde, auto, prueba, directo, volverAlEditor: prueba });
    }, []);
    // `recargar: false`: el servidor no se enteró de algo y, si se le pregunta, la guía se volvería a abrir sola.
    const detener = useCallback(({ recargar: pedir = true } = {}) => {
        setEnCurso(actual => {
            if (actual?.volverAlEditor) setEditor(true);
            return null;
        });
        if (pedir) cola.current.then(recargar); // después de lo que falte guardar
    }, [recargar]);

    const enFila = useCallback((pedir) => {
        const turno = cola.current.then(pedir).then(r => r.data, () => null);
        cola.current = turno;
        return turno;
    }, []);
    const simulando = Boolean(user?.is_impersonating);
    const ponerAvance = useCallback((id, avance) => setDatos(d => {
        const guias = d.guias.map(g => (g.id === id ? { ...g, ...avance, obligatoria: g.obligatoria && avance.pendiente && !avance.pospuesta_hasta } : g));
        return { ...d, guias, pendientes: contarPendientes(guias) };
    }), []);
    // Uso y evaluación (ADR-W658). Devuelven si se guardó; simulando no se guarda nada y no es un error.
    const mandar = useCallback(async (guia, ruta, cuerpo) => {
        if (simulando) return true;
        const avance = await enFila(() => api.post(`/guias/${guia.id}/${ruta}`, cuerpo, { skipBugReport: true }));
        if (avance) ponerAvance(guia.id, avance);
        return Boolean(avance);
    }, [simulando, enFila, ponerAvance]);
    const registrar = useCallback((guia, evento) => mandar(guia, 'eventos', { eventos: [evento] }), [mandar]);
    const evaluar = useCallback((guia, fallos, segundos) => mandar(guia, 'evaluacion', { fallos, segundos }), [mandar]);
    useEffect(() => {
        if (enCurso && !enCurso.prueba) registrar(enCurso.guia, { tipo: 'abierta' });
    }, [enCurso, registrar]);

    // Solo sube: avisa hasta qué paso llegó si es más que lo que ya sabía.
    const marcarVistos = useCallback((guia, vistos) => {
        const conocida = datos.guias.find(g => g.id === guia.id);
        if (!conocida || vistos <= (conocida.vistos || 0)) return;
        setDatos(d => {
            const guias = d.guias.map(g => (g.id === guia.id
                ? { ...g, vistos, pendiente: g.pendiente && vistos < (g.pasos || []).length, obligatoria: g.obligatoria && vistos < (g.pasos || []).length } : g));
            return { ...d, guias, pendientes: contarPendientes(guias) };
        });
        if (!simulando) enFila(() => api.post(`/guias/${guia.id}/progreso`, { vistos }, { skipBugReport: true }));
    }, [datos.guias, enFila, simulando]);

    const valor = useMemo(() => ({
        ...datos, pendingCount: datos.pendientes, biblioteca, editor, enCurso,
        abrirGuias, cerrarGuias, abrirEditor, cerrarEditor, reproducir, detener, marcarVistos, recargar,
        registrar, evaluar,
    }), [datos, biblioteca, editor, enCurso, abrirGuias, cerrarGuias, abrirEditor, cerrarEditor, reproducir, detener,
        marcarVistos, recargar, registrar, evaluar]);
    return <GuiasContext.Provider value={valor}>{children}</GuiasContext.Provider>;
}

const VACIO = { guias: [], pendientes: 0, pendingCount: 0, edita: false, abrirGuias: () => { }, reproducir: () => { } };
export const useGuias = () => useContext(GuiasContext) || VACIO;
