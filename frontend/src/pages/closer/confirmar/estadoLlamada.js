import { etapaDeConfirmacion } from './etapas';

// El estado de confirmación como lo lee la tarjeta de Llamadas (Mario, 08/12/2026, ADR-W417): Confirmar
// salió del dock y la llamada dice si está confirmada, en confirmación o sin contactar.
const ESTADOS = {
    confirmado: { titulo: 'Confirmada', color: 'var(--cl-success, #3ecf8e)' },
    contactado: { titulo: 'En confirmación', color: 'var(--cl-info, #5aa9ff)' },
    por_contactar: { titulo: 'Sin contactar', color: 'var(--cl-warning, #f5b84a)' },
};

export const estadoDeConfirmacion = (a) => ESTADOS[etapaDeConfirmacion(a)] || ESTADOS.por_contactar;
