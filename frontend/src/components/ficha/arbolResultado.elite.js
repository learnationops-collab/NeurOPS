// Elite Learners (ADR-W584) y los colores del registro de venta, sin React.
//
// EL es la oferta a medida que se arma cuando no cierra ni Ace Learners ni Residency Roadmap: el
// closer anota qué le ofreció (sesiones individuales, grupales por semana, correcciones por
// ejecución y otra cosa). Viaja como `oferta_elite` y queda en `Sale.offer_detail`.

// La paleta de Learnation por significado (mockup aprobado, 16/12/2026).
export const COLOR = {
  verde: '#2EE6C8', rojo: '#FF5C7A', amarillo: '#FFB547', lila: '#7D8BFF', magenta: '#FF3FA4', violeta: '#B07CFF',
};
const POR_TONO = { success: COLOR.verde, error: COLOR.rojo, warning: COLOR.amarillo, info: COLOR.lila };
/** El color de una opción: el suyo, o el de su tono (sí verde, no rojo, después amarillo). */
export const colorDeOpcion = (o = {}) => o.color || POR_TONO[o.tono] || null;

// Del más completo al más simple. `icono` es el nombre del ícono de lucide (lo resuelve la pantalla).
export const PROGRAMAS_VENTA = [
  { valor: 'SI', label: 'Specialist Initiative', color: COLOR.amarillo, icono: 'Crown', tip: 'El programa más completo.' },
  { valor: 'RR', label: 'Residency Roadmap', color: COLOR.magenta, icono: 'Map', tip: '' },
  { valor: 'EL', label: 'Elite Learners', color: COLOR.violeta, icono: 'Gem', tip: 'A medida, cuando no cierra ni AL ni RR.', nuevo: true },
  { valor: 'AL', label: 'Ace Learners', color: COLOR.lila, icono: 'Rocket', tip: 'Cuesta 500 USD.' },
  { valor: 'LT', label: 'Low Ticket', color: COLOR.verde, icono: 'Ticket', tip: '100 USD por mes.' },
];

export const esElite = (r = {}) => r.programa === 'EL';

export const MAXIMO_GRUPALES = 5;
export const OFERTA_ITEMS = [
  { clave: 'individuales', label: 'Individuales', sub: 'sesiones 1 a 1', maximo: 99 },
  { clave: 'grupales', label: 'Grupales semanales', sub: 'días por semana', maximo: MAXIMO_GRUPALES },
  { clave: 'correcciones', label: 'Correcciones', sub: 'por ejecución', maximo: 99 },
];

/** La oferta como se guarda: números enteros y el texto libre recortado. */
export function ofertaElite(r = {}) {
  const o = r.oferta_elite || {};
  const n = (v, max) => Math.max(0, Math.min(max, Math.trunc(Number(v) || 0)));
  return {
    individuales: n(o.individuales, 99),
    grupales: n(o.grupales, MAXIMO_GRUPALES),
    correcciones: n(o.correcciones, 99),
    otro: String(o.otro || '').trim(),
  };
}

export const ofertaVacia = (r = {}) => {
  const o = ofertaElite(r);
  return !o.individuales && !o.grupales && !o.correcciones && !o.otro;
};

/** «4 individuales · 2 días de grupales · 3 correcciones por ejecución · otra cosa». */
export function ofertaEnTexto(r = {}) {
  const o = ofertaElite(r);
  return [
    o.individuales && `${o.individuales} ${o.individuales === 1 ? 'individual' : 'individuales'}`,
    o.grupales && `${o.grupales} ${o.grupales === 1 ? 'día' : 'días'} de grupales por semana`,
    o.correcciones && `${o.correcciones} ${o.correcciones === 1 ? 'corrección' : 'correcciones'} por ejecución`,
    o.otro,
  ].filter(Boolean).join(' · ');
}

// Cómo paga, con su color. «Ya es alumno» abre Renovación y Upsell en la misma pantalla.
export const COLOR_TIPO_PAGO = {
  'Seña': COLOR.amarillo, parcial: COLOR.lila, completo: COLOR.verde, alumno: COLOR.magenta,
  Renovacion: COLOR.magenta, Upsell: COLOR.magenta,
};

export const MAXIMO_CUOTAS_VENTA = 6;
