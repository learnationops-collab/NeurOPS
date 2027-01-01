// Una guía en vivo puede sacar a la persona de Work (el permiso de Google) y seguir cuando vuelve: el slug queda en la
// pestaña y se lee una sola vez, al cargar la página.
const CLAVE = 'guia_sigue';
let slug = null;
try { slug = sessionStorage.getItem(CLAVE); sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }

export const slugARetomar = slug;
/** true una sola vez, para la guía que se estaba haciendo. */
export function retoma(guia) {
    if (!slug || guia.slug !== slug) return false;
    slug = null;
    return true;
}
export function marcarRetomar(guia) {
    try { if (guia) sessionStorage.setItem(CLAVE, guia.slug); else sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
}
