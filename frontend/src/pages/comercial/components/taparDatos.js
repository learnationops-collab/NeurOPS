// «Tapar los datos» del dashboard (ADR-W468): para mostrar la pantalla sin mostrar los números.
//
// Las cifras del dashboard salen por decenas de piezas distintas (tiles, barras, donas, embudos,
// tablas, SVG): una lista de clases se quedaría corta con el primer panel nuevo. Se marca por lo
// que ES un dato: todo texto con una cifra lleva `data-tapado` en su elemento, y el CSS lo
// desenfoca. Un observador marca lo que llega después (datos que cargan, cifras que cuentan).

import { useLayoutEffect } from 'react';
import './taparDatos.css';

const ATRIBUTO = 'data-tapado';
const CON_CIFRA = /\d/;
// «1ª», «2ª +»: son rótulos de pestañas, no datos.
const ORDINAL = /^\s*\d+\s*[ªº]/;
const SIN_TEXTO = new Set(['STYLE', 'SCRIPT', 'TEXTAREA', 'OPTION']);

export const esDato = (texto) => CON_CIFRA.test(texto || '') && !ORDINAL.test(texto);

/** Marca (y desmarca) los elementos de `raiz` según tengan o no un texto propio con cifras. */
export const marcar = (raiz) => {
    if (!raiz || raiz.nodeType !== 1) return;
    const conDato = new Set();
    const paseo = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let nodo = paseo.nextNode(); nodo; nodo = paseo.nextNode()) {
        const el = nodo.parentElement;
        if (el && !SIN_TEXTO.has(el.tagName) && esDato(nodo.nodeValue)) conDato.add(el);
    }
    [raiz, ...raiz.querySelectorAll(`[${ATRIBUTO}]`)].forEach((el) => {
        if (!conDato.has(el)) el.removeAttribute(ATRIBUTO);
    });
    conDato.forEach((el) => el.setAttribute(ATRIBUTO, ''));
};

const limpiar = (raiz) => {
    raiz.removeAttribute(ATRIBUTO);
    raiz.querySelectorAll(`[${ATRIBUTO}]`).forEach((el) => el.removeAttribute(ATRIBUTO));
};

/**
 * Tapa las cifras dentro de `raiz` (un elemento, no un ref) mientras `activo`.
 * `useLayoutEffect` y no `useEffect`: al recargar con los datos tapados no se ve un cuadro sin tapar.
 */
export default function useTaparDatos(raiz, activo) {
    useLayoutEffect(() => {
        if (!raiz || !activo || typeof MutationObserver === 'undefined') return undefined;
        marcar(raiz);
        const observador = new MutationObserver((cambios) => {
            const tocados = new Set();
            cambios.forEach((c) => {
                const el = c.target.nodeType === 1 ? c.target : c.target.parentElement;
                if (el) tocados.add(el);
            });
            tocados.forEach((el) => { if (raiz.contains(el)) marcar(el); });
        });
        observador.observe(raiz, { childList: true, characterData: true, subtree: true });
        return () => {
            observador.disconnect();
            limpiar(raiz);
        };
    }, [raiz, activo]);
}
