import { useSyncExternalStore } from 'react';

/**
 * Los montos de Finanzas y el ojito que los tapa (Mario, 02/01/2027): para abrir Finanzas con alguien al
 * lado o compartiendo pantalla. Queda como se dejó, por navegador.
 *
 * Dos formatos a propósito. `money` dice siempre el monto: es el de lo que SALE de la pantalla (el mensaje
 * a cada persona, el PDF del recibo, las notas que se guardan). `verMonto` es el de lo que se VE. Un monto
 * nuevo en pantalla va con `verMonto`; si se usara en lo que se guarda, quedaría «$••••» escrito.
 */
export const TAPADO = '••••';
const CLAVE = 'finanzas.montos.ocultos';

const leer = () => { try { return localStorage.getItem(CLAVE) === 'si'; } catch { return false; } };
let ocultos = leer();
const oyentes = new Set();

export const montosOcultos = () => ocultos;
export const ocultarMontos = (valor) => {
    ocultos = !!valor;
    try { localStorage.setItem(CLAVE, ocultos ? 'si' : 'no'); } catch { /* sin almacenamiento: dura mientras la página está abierta */ }
    oyentes.forEach((f) => f());
};
const suscribir = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
/** Quien lo usa se vuelve a dibujar al tocar el ojito, con todo lo que tiene adentro. */
export const useMontosOcultos = () => useSyncExternalStore(suscribir, montosOcultos, () => false);

export const money = (n, dec = 2) => {
    const v = Number(n) || 0;
    const txt = Math.abs(v).toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return `${v < 0 ? '−' : ''}$${txt}`;
};
export const verMonto = (n, dec = 2) => (ocultos ? `$${TAPADO}` : money(n, dec));
/** Un texto ya escrito (la nota de una revisión) con sus montos tapados. */
export const verTexto = (texto) => (ocultos && texto ? texto.replace(/\$\s?\d(?:[\d.,]*\d)?/g, `$${TAPADO}`) : texto);
