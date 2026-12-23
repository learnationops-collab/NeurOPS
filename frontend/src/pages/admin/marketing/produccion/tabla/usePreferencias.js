import { useEffect, useState } from 'react';

const VACIO = { cols: null, grupo: '', grupo2: '', orden: '', dir: 'asc', filtros: {}, pie: {} };

/** Cómo mira cada uno la tabla de una pestaña: columnas, agrupar, orden, filtros y las cuentas del pie. Se recuerda en este navegador. */
export function usePreferencias(id) {
    const clave = `prd-vista:${id}`;
    const [pref, setPref] = useState(() => {
        try { return { ...VACIO, ...JSON.parse(localStorage.getItem(clave)) }; } catch { return VACIO; }
    });
    useEffect(() => { localStorage.setItem(clave, JSON.stringify(pref)); }, [clave, pref]);
    return { pref, poner: (cambio) => setPref((p) => ({ ...p, ...cambio })), limpiar: () => setPref(VACIO) };
}
