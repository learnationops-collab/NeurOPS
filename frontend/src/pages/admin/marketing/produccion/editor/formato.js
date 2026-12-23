// El texto con formato de los guiones orgánicos (negrita, cursiva, subrayado y resaltado), guardado igual que en
// Learnation Marketing: el bloque es HTML solo si tiene formato; si no, es texto plano.
const PERMITIDAS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'MARK', 'SPAN', 'BR', 'DIV', 'P']);
export const esRico = (t) => /<\/?(b|strong|i|em|u|mark|span|br|div|p)\b[^>]*>/i.test(String(t || ''));
const escapar = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Deja solo las etiquetas y los estilos de formato. Se lee en un documento inerte: nada de lo pegado se ejecuta ni se carga. */
function limpiar(html) {
    const caja = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body;
    const pasar = (nodo) => [...nodo.childNodes].forEach((n) => {
        if (n.nodeType === Node.TEXT_NODE) return;
        if (n.nodeType !== Node.ELEMENT_NODE || /^(SCRIPT|STYLE)$/.test(n.tagName)) { n.remove(); return; }
        pasar(n);
        if (!PERMITIDAS.has(n.tagName)) { n.replaceWith(...n.childNodes); return; }
        const s = n.style;
        const css = [s.backgroundColor && `background-color:${s.backgroundColor}`, s.color && `color:${s.color}`,
            /^(bold|[67]00)$/.test(s.fontWeight) && 'font-weight:700', s.fontStyle === 'italic' && 'font-style:italic',
            `${s.textDecoration} ${s.textDecorationLine}`.includes('underline') && 'text-decoration:underline'].filter(Boolean).join(';');
        [...n.attributes].forEach((a) => n.removeAttribute(a.name));
        if (css) n.setAttribute('style', css);
    });
    pasar(caja);
    return caja.innerHTML;
}
/** Lo guardado, listo para dibujar. */
export const aHtml = (t) => (esRico(t) ? limpiar(t) : escapar(t).replace(/\n/g, '<br>'));
/** Lo escrito, listo para guardar: sin formato queda como texto plano. */
export function deHtml(html) {
    const h = limpiar(html).replace(/^(<br>)+$/i, '');
    if (esRico(h)) return h;
    return new DOMParser().parseFromString(h, 'text/html').body.textContent || '';
}
