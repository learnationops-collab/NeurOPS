/**
 * El recorrido de una llamada contado en pasos (ADR-W425, rehecho en ADR-W429): se confirmó o no,
 * se presentó o no, vio la oferta y en qué terminó. Cada paso es `{clave, tono, texto, icono}`; el
 * tono es uno de los del sistema (success, error, warning, info, idle) y siempre va con su texto;
 * `icono` es el nombre del dibujo que pinta el componente.
 */
const RESULTADO = {
    venta: ['success', 'Compró', 'compra'],
    sena: ['warning', 'Dejó una seña', 'sena'],
    seguimiento: ['warning', 'Quedó en seguimiento', 'seguimiento'],
    segunda_llamada: ['info', 'Agendó 2ª llamada', 'llamada'],
};

// Mario (08/12/2026): «es primera llamada, segunda llamada», sin «de seguimiento» ni «de presentación».
export const LLAMADA = { primera: '1ª llamada', segunda: '2ª llamada', momentum: 'Momentum' };

export const rotuloDeLlamada = (a) => LLAMADA[a.tipo_llamada] || 'Llamada';

const paso = (clave, [tono, texto, icono]) => ({ clave, tono, texto, icono });

export const pasosDe = (a, ahora = new Date()) => {
    const post = a.post_call;
    const futura = a.fecha && new Date(a.fecha) > ahora;
    const pasos = [paso('confirmacion', a.pre_call === 'confirmada' ? ['success', 'Se confirmó', 'confirmo']
        : a.pre_call === 'cancelo' ? ['error', 'Canceló antes', 'cancelo']
            : ['idle', 'Sin confirmar', 'espera'])];
    if (a.pre_call === 'cancelo' && post !== 'reagendo') return pasos;

    pasos.push(paso('asistencia', a.asistio ? ['success', 'Se presentó', 'presente']
        : post === 'no_show' ? ['error', 'No se presentó', 'ausente']
            : post === 'cancelo' ? ['error', 'Canceló', 'cancelo']
                : post === 'reagendo' ? ['warning', 'Reagendó', 'reagendo']
                    : futura ? ['info', 'Todavía no fue', 'espera'] : ['warning', 'Falta reportarla', 'falta']));
    if (!a.asistio) return pasos;

    if (a.presento === true) pasos.push(paso('oferta', ['success', 'Vio la oferta', 'oferta']));
    if (a.presento === false) pasos.push(paso('oferta', ['idle', 'Sin oferta', 'sinOferta']));
    if (RESULTADO[post]) pasos.push(paso('resultado', RESULTADO[post]));
    return pasos;
};

/** El tono del punto de la llamada: el de su último paso. */
export const tonoDe = (pasos) => pasos[pasos.length - 1]?.tono || 'idle';
