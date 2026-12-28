// Herramientas que son una pantalla de Work y no una ventana (ADR-W688): abrirlas por su clave lleva a su ruta.
export const RUTAS = {
    workshop: () => '/workshop',
    'broadcast-taller': ({ tallerId } = {}) => `/workshop?ver=broadcasts${tallerId ? `&taller=${tallerId}` : ''}`,
};
