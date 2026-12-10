// En el teléfono, con el teclado abierto, el chat ocupa solo lo visible (visualViewport) y el dock se esconde: si no,
// el teclado tapaba la caja de escribir y el dock quedaba flotando encima de ella.
import { useEffect, useState } from 'react';

const ANGOSTO = '(max-width: 640px)';
const MINIMO_TECLADO = 120;

export default function useTecladoMovil(abierto) {
    const [visible, setVisible] = useState(null);
    useEffect(() => {
        const vv = window.visualViewport;
        if (!abierto || !vv) return undefined;
        const medir = () => {
            const teclado = window.matchMedia(ANGOSTO).matches && window.innerHeight - vv.height > MINIMO_TECLADO;
            setVisible(teclado ? { top: vv.offsetTop, height: vv.height } : null);
        };
        medir();
        vv.addEventListener('resize', medir);
        vv.addEventListener('scroll', medir);
        return () => {
            vv.removeEventListener('resize', medir);
            vv.removeEventListener('scroll', medir);
            setVisible(null);
        };
    }, [abierto]);
    useEffect(() => {
        document.documentElement.classList.toggle('chats-teclado', Boolean(visible));
        return () => document.documentElement.classList.remove('chats-teclado');
    }, [visible]);
    return visible;
}
