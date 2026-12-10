// El número de la pestaña, como en las apps de mensajería: «(3) Work». Cada fuente (el chat, el Inbox) publica lo suyo y
// el título muestra la suma. Si una pantalla cambia el título, se le vuelve a poner el número.
const cuentas = new Map();
const PREFIJO = /^\(\d+\+?\)\s*/;
let observador = null;

const total = () => [...cuentas.values()].reduce((s, n) => s + n, 0);

function aplicar() {
    const base = document.title.replace(PREFIJO, '');
    const n = total();
    const nuevo = n ? `(${n > 99 ? '99+' : n}) ${base}` : base;
    if (document.title !== nuevo) document.title = nuevo;
}

function observar() {
    const titulo = document.querySelector('title');
    if (observador || !titulo) return;
    observador = new MutationObserver(aplicar);
    observador.observe(titulo, { childList: true, characterData: true, subtree: true });
}

/** Fija lo no leído de una fuente (`clave`); 0 la saca del título. */
export function fijarCuentaPestana(clave, n) {
    if (typeof document === 'undefined') return;
    const valor = Math.max(0, Number(n) || 0);
    if (valor) cuentas.set(clave, valor); else cuentas.delete(clave);
    observar();
    aplicar();
}
