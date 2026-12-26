// Moverse por las cajas que se desplazan: traer algo a la vista y saber qué parte se ve.

const seDesplaza = (caja) => /auto|scroll/.test(getComputedStyle(caja).overflowY);

/**
 * Trae `el` a la vista moviendo solo las cajas que se desplazan (`scrollIntoView` también corría la página entera).
 * Uno más alto que su caja se muestra desde arriba.
 */
export function mostrar(el) {
    for (let caja = el.parentElement; caja; caja = caja.parentElement) {
        const pagina = caja === document.scrollingElement;
        if (caja.scrollHeight <= caja.clientHeight + 1 || !(pagina || seDesplaza(caja))) continue;
        const arriba = pagina ? 0 : Math.max(0, caja.getBoundingClientRect().top);
        const abajo = pagina ? window.innerHeight : Math.min(window.innerHeight, caja.getBoundingClientRect().bottom);
        const r = el.getBoundingClientRect();
        if (r.top >= arriba && r.bottom <= abajo) continue;
        const alto = abajo - arriba;
        caja.scrollTop += r.height > alto - 24 ? r.top - arriba - 12 : r.top - arriba - (alto - r.height) / 2;
    }
}

/** El rectángulo de `el` recortado a lo que dejan ver las cajas que lo contienen. Si no se ve nada, el entero. */
export function parteVisible(el) {
    const r = el.getBoundingClientRect();
    let { top, bottom } = r;
    for (let n = el; n.parentElement && getComputedStyle(n).position !== 'fixed'; n = n.parentElement) {
        const caja = n.parentElement;
        if (caja === document.scrollingElement || caja === document.body || !seDesplaza(caja)) continue;
        const c = caja.getBoundingClientRect();
        top = Math.max(top, c.top);
        bottom = Math.min(bottom, c.bottom);
    }
    if (bottom - top < 2) ({ top, bottom } = r);
    return { left: r.left, top, width: r.width, height: bottom - top };
}
