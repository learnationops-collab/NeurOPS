import { useCallback, useEffect, useState } from 'react';

const CLAVE = 'prd-minimizados';
const MAX = 4;
const leer = () => { try { return JSON.parse(sessionStorage.getItem(CLAVE)) || []; } catch { return []; } };

/** Los guiones que se dejaron a mano en el dock (hasta 4, mientras dure la pestaña del navegador). */
export function useMinimizados() {
    const [minimizados, setMinimizados] = useState(leer);
    useEffect(() => { sessionStorage.setItem(CLAVE, JSON.stringify(minimizados)); }, [minimizados]);
    const minimizar = useCallback((id) => setMinimizados((l) => [...l.filter((x) => x !== id), id].slice(-MAX)), []);
    const sacar = useCallback((id) => setMinimizados((l) => (l.includes(id) ? l.filter((x) => x !== id) : l)), []);
    return { minimizados, minimizar, sacar };
}
