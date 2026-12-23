import { useEffect, useState } from 'react';

const VACIO = { cols: null, grupo: '', orden: '', filtros: {} };

/** Cómo mira cada uno la tabla de una pestaña: columnas, agrupar, orden y filtros. Se recuerda en este navegador. */
export function usePreferencias(id) {
    const clave = `prd-tabla:${id}`;
    const [pref, setPref] = useState(() => {
        try { return { ...VACIO, ...JSON.parse(localStorage.getItem(clave)) }; } catch { return VACIO; }
    });
    useEffect(() => { localStorage.setItem(clave, JSON.stringify(pref)); }, [clave, pref]);
    return { pref, poner: (cambio) => setPref((p) => ({ ...p, ...cambio })), limpiar: () => setPref(VACIO) };
}
