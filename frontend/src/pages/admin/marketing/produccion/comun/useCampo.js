import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Un campo de texto que se guarda solo: muestra lo que se escribe al instante y lo guarda 420 ms después de la
 * última tecla (y al salir del campo). Lo que llega del servidor reemplaza el texto solo si no hay nada sin guardar.
 * Devuelve las props para un `Input` o `TextArea`: `{ value, onChange, onBlur }`.
 */
export function useCampo(externo, guardar, ms = 420) {
    const [valor, setValor] = useState(externo ?? '');
    const pendiente = useRef(null);
    const ultimo = useRef(guardar);
    useLayoutEffect(() => { ultimo.current = guardar; });

    useEffect(() => {
        if (!pendiente.current) setValor(externo ?? '');
    }, [externo]);
    useEffect(() => () => {
        if (pendiente.current) { clearTimeout(pendiente.current.t); ultimo.current(pendiente.current.v); }
    }, []);

    const soltar = () => {
        if (!pendiente.current) return;
        clearTimeout(pendiente.current.t);
        const v = pendiente.current.v;
        pendiente.current = null;
        ultimo.current(v);
    };
    const onChange = (e) => {
        const v = typeof e === 'string' ? e : e.target.value;
        setValor(v);
        if (pendiente.current) clearTimeout(pendiente.current.t);
        pendiente.current = { v, t: setTimeout(soltar, ms) };
    };
    return { value: valor, onChange, onBlur: soltar };
}
