// Cuántos renglones ocupa un texto en una tarjeta del mapa. Se mide con la letra real y cortando por palabras, porque el mapa
// necesita el alto antes de dibujar: si diera de menos, el final del mensaje quedaría tapado.
const LETRA = "500 13px Montserrat, 'Helvetica Neue', Arial, 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif";
const TOPE_GUARDADO = 600;
let pincel;
const guardado = new Map();

function ancho(texto) {
    if (pincel === undefined) {
        pincel = document.createElement('canvas').getContext?.('2d') || null;
        if (pincel) pincel.font = LETRA;
    }
    return pincel ? pincel.measureText(texto).width : texto.length * 7.6;
}

function deLinea(linea, entra) {
    let [n, x] = [1, 0];
    (linea.match(/\S+\s*|\s+/g) || []).forEach((palabra) => {
        const w = ancho(palabra.trimEnd());
        if (x > 0 && x + w > entra) { n += 1; x = 0; }
        if (w > entra) n += Math.ceil(w / entra) - 1;   // un link largo se parte
        x += w > entra ? w % entra : ancho(palabra);
    });
    return n;
}

export function renglones(texto, entra) {
    const clave = `${entra}|${texto}`;
    if (!guardado.has(clave)) {
        if (guardado.size > TOPE_GUARDADO) guardado.clear();
        guardado.set(clave, (texto || ' ').split('\n').reduce((n, l) => n + deLinea(l, entra), 0));
    }
    return guardado.get(clave);
}

/** Avisa cuando la letra terminó de cargar: lo medido antes era con otra. */
export function alCargarLetra(listo) {
    let sigue = true;
    document.fonts?.load?.(LETRA).then(() => { if (sigue) { guardado.clear(); listo(); } }).catch(() => {});
    return () => { sigue = false; };
}
