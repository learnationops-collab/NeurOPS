// Deshacer y rehacer en todo el Workshop (ADR-W688): cada cambio anota cómo volver atrás y cómo repetirse. Los que se hacen
// seguido sobre lo mismo (escribir, mover) se juntan en uno.
import { useCallback, useMemo, useRef, useState } from 'react';
import { toast } from '../../../components/standard';

const TOPE = 60;
const SEGUIDO = 1500;

export function useHistoria() {
    const pila = useRef({ atras: [], adelante: [], ocupada: false });
    const [cuantos, setCuantos] = useState([0, 0]);
    const contar = () => setCuantos([pila.current.atras.length, pila.current.adelante.length]);

    /** `paso`: {deshacer, rehacer, junta?}. */
    const anotar = useCallback((paso) => {
        const p = pila.current;
        const ultimo = p.atras[p.atras.length - 1];
        const t = Date.now();
        if (paso.junta && ultimo?.junta === paso.junta && t - ultimo.t < SEGUIDO) Object.assign(ultimo, { rehacer: paso.rehacer, t });
        else p.atras = [...p.atras, { ...paso, t }].slice(-TOPE);
        p.adelante = [];
        contar();
    }, []);

    const mover = useCallback(async (de, a, que) => {
        const p = pila.current;
        if (p.ocupada || !p[de].length) return;
        p.ocupada = true;
        const paso = p[de][p[de].length - 1];
        try {
            await paso[que]();
            p[de] = p[de].slice(0, -1);
            p[a] = [...p[a], { ...paso, t: 0 }];
        } catch {
            p[de] = p[de].slice(0, -1);   // ya no se puede: que no trabe a los anteriores
            toast(que === 'deshacer' ? 'No se pudo deshacer' : 'No se pudo rehacer', 'error');
        } finally {
            p.ocupada = false;
            contar();
        }
    }, []);

    return useMemo(() => ({
        anotar, hayAtras: cuantos[0] > 0, hayAdelante: cuantos[1] > 0,
        deshacer: () => mover('atras', 'adelante', 'deshacer'), rehacer: () => mover('adelante', 'atras', 'rehacer'),
    }), [anotar, mover, cuantos]);
}

/** Ctrl Z y Ctrl Y (o ⌘). Escribiendo en un campo deshace el navegador, salvo en los que guardan solos (`data-deshace`). */
export function teclaDeHistoria(e, historia) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const tecla = e.key.toLowerCase();
    if (tecla !== 'z' && tecla !== 'y') return;
    if (e.target.closest?.('input, textarea') && !e.target.closest('[data-deshace]')) return;
    e.preventDefault();
    if (tecla === 'y' || e.shiftKey) historia.rehacer();
    else historia.deshacer();
}
