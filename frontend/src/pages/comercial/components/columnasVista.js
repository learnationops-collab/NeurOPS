import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Qué columnas ve cada uno en Revisar, en qué orden y con qué ancho (ADR-W440, como «Columnas» de Learnation Marketing).
 *
 * Parte de las columnas de la definición (`cols`) más las opcionales (`extra`, ocultas de entrada). Lo elegido se guarda
 * en el navegador por tabla y vista (`clave`); una columna nueva de la definición aparece sola, al final de su lugar.
 * La de la flecha (`ver`) no se elige: va siempre al final.
 */
const FIJAS = new Set(['ver']);
const leer = (clave) => {
    try { return JSON.parse(localStorage.getItem(`rev-cols:${clave}`)) || null; } catch { return null; }
};

export const ANCHO_MIN = 64;

export const useColumnasVista = (clave, cols, extra = []) => {
    const todas = useMemo(() => [...cols.filter(c => !FIJAS.has(c.key)), ...extra.filter(e => !cols.some(c => c.key === e.key))],
        [cols, extra]);
    const fijas = useMemo(() => cols.filter(c => FIJAS.has(c.key)), [cols]);
    const [guardado, setGuardado] = useState(() => leer(clave));
    useEffect(() => { setGuardado(leer(clave)); }, [clave]);

    const estado = useMemo(() => {
        const g = guardado || {};
        const keys = todas.map(c => c.key);
        const orden = [...(g.orden || []).filter(k => keys.includes(k)), ...keys.filter(k => !(g.orden || []).includes(k))];
        const ocultas = new Set(g.ocultas || extra.map(e => e.key));
        return { orden, ocultas, anchos: g.anchos || {} };
    }, [guardado, todas, extra]);

    const guardar = useCallback((cambio) => setGuardado((previo) => {
        const base = { orden: estado.orden, ocultas: [...estado.ocultas], anchos: estado.anchos, ...(previo || {}) };
        const nuevo = { ...base, ...cambio(base) };
        try { localStorage.setItem(`rev-cols:${clave}`, JSON.stringify(nuevo)); } catch { /* sin almacenamiento: dura la sesión */ }
        return nuevo;
    }), [clave, estado]);

    const porKey = useMemo(() => Object.fromEntries(todas.map(c => [c.key, c])), [todas]);
    const lista = estado.orden.map(k => ({ ...porKey[k], visible: !estado.ocultas.has(k) }));
    const visibles = lista.filter(c => c.visible).map(({ visible, ...c }) => (estado.anchos[c.key]
        ? { ...c, width: `${estado.anchos[c.key]}px`, min: Math.min(c.min || 0, estado.anchos[c.key]) } : c));

    return {
        cols: [...visibles, ...fijas],
        lista,
        personalizada: !!guardado,
        alternar: (key) => guardar(b => {
            const ocultas = new Set(b.ocultas);
            if (ocultas.has(key)) ocultas.delete(key);
            // Siempre queda al menos una: una tabla sin columnas no se puede leer ni volver a armar desde la fila.
            else if (lista.filter(c => c.visible).length > 1) ocultas.add(key);
            return { ocultas: [...ocultas] };
        }),
        // Ocultar todo deja la primera visible (el lead), que es por donde se abre cada fila.
        ponerTodas: (mostrar) => guardar(() => ({ ocultas: mostrar ? [] : lista.slice(1).map(c => c.key) })),
        mover: (desde, hasta) => guardar((b) => {
            const orden = [...b.orden];
            const [k] = orden.splice(desde, 1);
            orden.splice(hasta, 0, k);
            return { orden };
        }),
        ancho: (key, px) => guardar(b => ({ anchos: { ...b.anchos, [key]: Math.max(ANCHO_MIN, Math.round(px)) } })),
        restablecer: () => {
            try { localStorage.removeItem(`rev-cols:${clave}`); } catch { /* nada que borrar */ }
            setGuardado(null);
        },
    };
};
