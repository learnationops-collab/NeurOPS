// Datos del lienzo (ADR-W299) que no trae Embudos: los flujos del bot del embudo, el elegido con su grafo y sus
// métricas, y las campañas vigentes que apuntan a él (sus palabras son el disparador).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { inboxApi } from '../../api';

const CLAVE = 'inbox-lienzo-flujo';
const leer = () => { try { return Number(window.localStorage.getItem(CLAVE)) || null; } catch { return null; } };
const guardar = (id) => { try { window.localStorage.setItem(CLAVE, String(id)); } catch { /* sin almacenamiento */ } };

export function useLienzo(embudo) {
    const [flujos, setFlujos] = useState(null);
    const [elegido, setElegido] = useState(leer);
    const [flujo, setFlujo] = useState(null);
    const [campanas, setCampanas] = useState([]);

    useEffect(() => { inboxApi.flujos().then(setFlujos, () => setFlujos([])); }, []);
    // Los flujos de este embudo (los que no dicen embudo son de Conversión), del que más entra al que menos.
    const delEmbudo = useMemo(() => (flujos || [])
        .filter((f) => (f.embudo_id ?? null) === (embudo?.pk ?? null) && f.estado !== 'borrador')
        .sort((a, b) => (b.metricas?.entradas || 0) - (a.metricas?.entradas || 0)), [flujos, embudo]);
    const actual = delEmbudo.find((f) => f.id === elegido) || delEmbudo[0] || null;

    const cargarFlujo = useCallback(() => {
        if (!actual) { setFlujo(null); return Promise.resolve(); }
        return inboxApi.flujo(actual.id).then(setFlujo, () => setFlujo(null));
    }, [actual?.id]); // eslint-disable-line react-hooks/exhaustive-deps
    const cargarCampanas = useCallback(() => inboxApi.campanas().then((d) => setCampanas(d.campanas || []), () => setCampanas([])), []);
    useEffect(() => { cargarFlujo(); }, [cargarFlujo]);
    // Los chequeos de «Publicar» (los mismos de la revisión): marcan con ⚠ la caja que tiene un problema.
    const [chequeos, setChequeos] = useState(null);
    useEffect(() => {
        if (!flujo?.id) { setChequeos(null); return; }
        inboxApi.revisionFlujo(flujo.id).then((d) => setChequeos(d.chequeos || []), () => setChequeos([]));
    }, [flujo]);
    const problemas = useMemo(() => {
        const m = {};
        (chequeos || []).forEach((c) => c.problemas.forEach((p) => { if (p.nodo) (m[p.nodo] ||= []).push(p); }));
        return m;
    }, [chequeos]);
    useEffect(() => { cargarCampanas(); }, [cargarCampanas]);

    const propias = useMemo(() => campanas.filter((c) => actual && c.flujo_id === actual.id && c.vigente), [campanas, actual]);
    const palabras = useMemo(() => propias.flatMap((c) => c.palabras.map((texto) => ({ texto, campana: c.nombre }))), [propias]);
    const prueba = useMemo(() => (flujo?.grafo?.disparadores || []).flatMap((d) => d.palabras || []), [flujo]);
    const elegir = (id) => { setElegido(id); guardar(id); };
    const todos = useMemo(() => (flujos || []).filter((f) => f.estado !== 'borrador')
        .sort((a, b) => (b.metricas?.entradas || 0) - (a.metricas?.entradas || 0)), [flujos]);
    return { flujos: delEmbudo, todos, cargando: flujos === null, actual, flujo: flujo && actual && flujo.id === actual.id ? flujo : null,
        campanas: propias, palabras, prueba, elegir, cargarFlujo, cargarCampanas, chequeos, problemas };
}
