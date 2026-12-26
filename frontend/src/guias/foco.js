// Encontrar en la pantalla real el elemento que señala un paso, y dónde poner el foco y la tarjeta.
// `objetivo` es un data-guia o el texto que se ve (el rótulo de un botón, una pestaña, un título): así una guía
// no depende de tocar cada componente. Si hay varios, gana el más chico que se ve.

const CANDIDATOS = 'button, a, [role="tab"], [role="button"], [role="menuitem"], [role="option"], label, summary, '
    + 'h1, h2, h3, h4, th, legend, [data-guia]';
const norm = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();

function seVe(el) {
    if (el.closest('[data-guia-reproductor]')) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
}

const area = (el) => { const r = el.getBoundingClientRect(); return r.width * r.height; };
const elMasChico = (lista) => lista.sort((a, b) => area(a) - area(b))[0] || null;

export function buscarObjetivo(objetivo, raiz = document) {
    if (!objetivo || !raiz) return null;
    const t = norm(objetivo);
    // data-guia sin importar mayúsculas: «Dock» encuentra data-guia="dock".
    const directos = [...raiz.querySelectorAll('[data-guia]')].filter(el => norm(el.getAttribute('data-guia')) === t).filter(seVe);
    if (directos.length) return elMasChico(directos);
    const conAtributo = [...raiz.querySelectorAll('[aria-label], [title], [data-tip]')].filter(seVe);
    const atributo = (el) => [el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('data-tip')].map(norm);
    const exactoAttr = conAtributo.filter(el => atributo(el).includes(t));
    const cands = [...raiz.querySelectorAll(CANDIDATOS)].filter(seVe);
    const exactoTexto = cands.filter(el => norm(el.textContent) === t);
    if (exactoTexto.length || exactoAttr.length) return elMasChico([...exactoTexto, ...exactoAttr]);
    const empieza = [
        ...cands.filter(el => norm(el.textContent).startsWith(t)),
        ...conAtributo.filter(el => atributo(el).some(a => a.startsWith(t))),
    ];
    return elMasChico(empieza);
}

/**
 * Trae `el` a la vista moviendo solo las cajas que se desplazan (`scrollIntoView` también corría la página entera).
 * Uno más alto que su caja se muestra desde arriba.
 */
export function mostrar(el) {
    for (let caja = el.parentElement; caja; caja = caja.parentElement) {
        const pagina = caja === document.scrollingElement;
        if (caja.scrollHeight <= caja.clientHeight + 1 || !(pagina || /auto|scroll/.test(getComputedStyle(caja).overflowY))) continue;
        const arriba = pagina ? 0 : Math.max(0, caja.getBoundingClientRect().top);
        const abajo = pagina ? window.innerHeight : Math.min(window.innerHeight, caja.getBoundingClientRect().bottom);
        const r = el.getBoundingClientRect();
        if (r.top >= arriba && r.bottom <= abajo) continue;
        const alto = abajo - arriba;
        caja.scrollTop += r.height > alto - 24 ? r.top - arriba - 12 : r.top - arriba - (alto - r.height) / 2;
    }
}

/** Espera hasta `ms` a que aparezca (la pantalla puede estar cargando o cambiando de sección). */
export function esperarObjetivo(objetivo, ms = 1500) {
    return new Promise(resolve => {
        const inicio = Date.now();
        const mirar = () => {
            const el = buscarObjetivo(objetivo);
            if (el || Date.now() - inicio >= ms) resolve(el);
            else setTimeout(mirar, 120);
        };
        mirar();
    });
}

/** El rectángulo del foco y la posición de la tarjeta (ancho `tw`, alto `th`) donde no lo tapa. */
export function ubicar(el, tw, th) {
    const W = window.innerWidth, H = window.innerHeight, m = 16;
    if (!el) return { foco: null, tarjeta: { left: (W - tw) / 2, top: Math.max(m, (H - th) / 2) } };
    const r = el.getBoundingClientRect(), pad = 6;
    const foco = { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 };
    const { left: x, top: y, width: w, height: h } = foco;
    let left, top;
    if (x + w + m + tw < W) { left = x + w + m; top = y; } // a la derecha
    else if (x - m - tw > 0) { left = x - m - tw; top = y; } // a la izquierda
    else if (y - m - th > 0) { left = x + w / 2 - tw / 2; top = y - m - th; } // arriba
    else { left = x + w / 2 - tw / 2; top = y + h + m; } // abajo
    return {
        foco,
        tarjeta: { left: Math.min(Math.max(m, left), W - tw - m), top: Math.min(Math.max(m, top), H - th - m) },
    };
}
