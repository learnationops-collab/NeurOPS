// Ruta de aterrizaje de cada rol: a dónde va un usuario recién logueado, a dónde
// lo devuelve ProtectedRoute si entra a una ruta ajena y a dónde abre la pestaña
// de simulación desde Equipo. Es la ÚNICA lista: antes vivía repetida en
// LoginPage, App.jsx y TeamManagementPage, y al sumar el rol `hiring` se
// actualizaron dos de las tres copias — el login no lo conocía, caía en
// `navigate('/login')` y el usuario quedaba clavado en el formulario.
//
// Al agregar un rol nuevo, alcanza con sumarlo acá.
export const ROLE_LANDING_PATHS = {
    // Operaciones: desde el 10/10/2026 el admin no tiene vista propia (lo que era solo suyo pasó ahí).
    admin: '/ops/dashboard',
    operator: '/ops/dashboard',
    // "Mis agendas": desde el 10/10/2026 Cualificación ya no es una sección del setter.
    setter: '/setter/deck?step=agendas',
    triage: '/triage/deck',
    closer: '/closer/deck?step=calls',
    // El dashboard comercial, no el hub de Ventas: es la pantalla desde la que el director
    // trabaja el día (analizar, revisar y el reporte diario). Ventas le queda a un clic en el
    // dock. Esto también decide dónde cae una simulación desde Equipo: aterrizar en la pantalla
    // vieja hacía parecer que el dashboard nuevo no se había desplegado.
    director_comercial: '/admin/comercial',
    // Marketing unificado (ADR-W453): el área Marketing del Portal entra ahí.
    director_marketing: '/marketing',
    hiring: '/admin/hiring',
    // Talent solo con la búsqueda de Closer (ADR-W193).
    hiring_closers: '/admin/hiring',
    // Solo Marketing › Workshop › New Workshop (ADR-W473) y Broadcasts (ADR-W526): la página le muestra esas vistas y nada más.
    workshop: '/marketing',
};

// Rol desconocido -> /login: el fallback `*` del router ya manda ahí, así que es
// el destino real de cualquier ruta inventada; explicitarlo evita un rebote.
export const roleLandingPath = (role) => ROLE_LANDING_PATHS[role] || '/login';
