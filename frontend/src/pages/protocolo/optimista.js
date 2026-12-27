// La etapa que va a devolver el servidor al marcar un paso, calculada acá para que la fila se mueva al instante
// (ADR-W673). Es el espejo de `estado_de` + `cerrar_estado` (app/services/protocolo_casos.py): si cambia allá,
// cambia acá. Cuando llega la respuesta, lo del servidor pisa esto.
const CADENCIA = [2, 3, 5];
const DIAS_PROPUESTA = 2;
const DIAS_MENSUAL = 30;
const CERRADAS = ['grupo', 'agendada', 'apagado', 'ganado'];

// El servidor cuenta los días en UTC.
const enDias = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

/** `accion`: contacto, seguimiento, respondio, rechazo, acepto, apago o reabrio. `tope`: máximo de seguimientos.
 *  `grupo`: el protocolo termina al entrar al grupo de WhatsApp (Cash). */
export function despuesDe(caso, accion, { motivo = null, tope = 4, grupo = false, nota = null } = {}) {
    const e = { nota: nota || caso.nota || null, etapa: caso.etapa, intentos: caso.intentos || 0, proxima: caso.proxima ?? null, motivo: caso.motivo ?? null, vuelta: false };
    if (accion === 'reabrio') Object.assign(e, { etapa: 'bandeja', intentos: 0, proxima: null, motivo: null });
    else if (accion === 'contacto') {
        if (['bandeja', 'seguimiento', 'apagado', 'salio'].includes(e.etapa)) {
            e.intentos = e.etapa === 'seguimiento' ? e.intentos + 1 : 1;
            Object.assign(e, { etapa: 'seguimiento', motivo: null, proxima: enDias(CADENCIA[Math.min(e.intentos, CADENCIA.length) - 1]) });
        } else if (e.etapa === 'propuesta' || e.etapa === 'acepto') {
            e.intentos += 1;
            e.proxima = enDias(DIAS_PROPUESTA);
        } else if (e.etapa === 'mensual') e.proxima = enDias(DIAS_MENSUAL);
    } else if (accion === 'seguimiento') Object.assign(e, { etapa: 'seguimiento', intentos: 1, motivo: null, proxima: enDias(CADENCIA[0]) });
    else if (accion === 'respondio') Object.assign(e, { etapa: 'propuesta', intentos: 0, motivo: null, proxima: enDias(DIAS_PROPUESTA) });
    else if (accion === 'rechazo') Object.assign(e, { etapa: 'mensual', intentos: 0, proxima: enDias(DIAS_MENSUAL) });
    else if (accion === 'acepto') Object.assign(e, grupo ? { etapa: 'grupo', intentos: 0, proxima: null } : { etapa: 'acepto', intentos: 0, proxima: enDias(0) });
    else if (accion === 'apago') Object.assign(e, { etapa: 'apagado', proxima: null, motivo });
    e.toca = !CERRADAS.includes(e.etapa) && (e.etapa === 'bandeja' || e.etapa === 'acepto' || (!!e.proxima && e.proxima <= enDias(0)));
    e.apagar = (e.etapa === 'seguimiento' || e.etapa === 'propuesta') && e.intentos >= tope;
    return e;
}
