/**
 * El recorrido de una llamada contado en tres momentos (ADR-W425, Mario 08/12/2026): se confirmó o
 * no, se presentó o no, y en qué terminó. Cada momento es `{clave, tono, texto}`; el tono es uno de
 * los del sistema (success, error, warning, info, idle) y siempre va con su texto.
 */
const RESULTADO = {
    venta: ['success', 'Compró'],
    sena: ['warning', 'Dejó una seña'],
    seguimiento: ['warning', 'Quedó en seguimiento'],
    segunda_llamada: ['info', 'Agendó 2ª llamada'],
};

export const LLAMADA = { primera: '1ª llamada', segunda: '2ª llamada', momentum: 'Momentum',
    'segunda:presentacion': '2ª de presentación', 'segunda:seguimiento': '2ª de seguimiento' };

export const rotuloDeLlamada = (a) => (a.tipo_llamada === 'segunda' && LLAMADA[`segunda:${a.segunda_de}`])
    || LLAMADA[a.tipo_llamada] || 'Llamada';

export const momentosDe = (a, ahora = new Date()) => {
    const post = a.post_call;
    const futura = a.fecha && new Date(a.fecha) > ahora;
    const confirmacion = a.pre_call === 'confirmada' ? ['success', 'Se confirmó']
        : a.pre_call === 'cancelo' ? ['error', 'Canceló antes de la llamada']
            : (a.asistio ? ['idle', 'No se confirmó'] : ['idle', 'Sin confirmar']);
    const momentos = [{ clave: 'confirmacion', tono: confirmacion[0], texto: confirmacion[1] }];
    if (a.pre_call === 'cancelo' && post !== 'reagendo') return momentos;

    const asistencia = a.asistio ? ['success', 'Se presentó']
        : post === 'no_show' ? ['error', 'No se presentó']
            : post === 'cancelo' ? ['error', 'Canceló']
                : post === 'reagendo' ? ['warning', 'Reagendó']
                    : futura ? ['info', 'Todavía no fue'] : ['warning', 'Falta reportarla'];
    momentos.push({ clave: 'asistencia', tono: asistencia[0], texto: asistencia[1] });
    if (!a.asistio) return momentos;

    if (a.presento === true) momentos.push({ clave: 'oferta', tono: 'success', texto: 'Vio la oferta' });
    if (a.presento === false) momentos.push({ clave: 'oferta', tono: 'idle', texto: 'No se le presentó la oferta' });
    const fin = RESULTADO[post];
    if (fin) momentos.push({ clave: 'resultado', tono: fin[0], texto: fin[1] });
    return momentos;
};

/** El tono del punto de la línea: el del último momento. */
export const tonoDe = (momentos) => momentos[momentos.length - 1]?.tono || 'idle';
