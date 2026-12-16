// Fechas y montos del plan de cuotas de la venta (`PlanCuotas`, ADR-W584), sin React.
//
// Cada cuota se arma de a una: cuánto y cuándo. El monto que no se tocó sugiere partes iguales de lo
// que falta después de las anteriores; la última es siempre lo que falta (no se tipea). Al aceptar
// una cuota su monto queda escrito en `cuotaMontos`, así el payload (`repartirCuotas`) dice lo mismo.

import { round2 } from '../acciones/planCuotas';

export const aFecha = (v) => { const [y, m, d] = String(v).split('-').map(Number); return new Date(y, m - 1, d); };
export const aIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const masDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const masMeses = (d, n) => {
  const x = new Date(d.getFullYear(), d.getMonth() + n, 1);
  x.setDate(Math.min(d.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
  return x;
};
export const lunesDe = (d) => masDias(d, -((d.getDay() + 6) % 7));
export const hoy = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };

const sinPuntos = (t) => t.replace(/[.,]/g, '');
export const fechaLarga = (d) => sinPuntos(d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }));
export const fechaMedia = (d) => sinPuntos(d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }));
export const mesLargo = (y, m) => {
  const t = new Date(y, m, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  return t[0].toUpperCase() + t.slice(1);
};

/** Las fechas elegidas, una por cuota (undefined la que falta). */
export const fechasElegidas = (r, n) => Array.from({ length: n }, (_, k) => r.cuotaFechas?.[k + 1] || undefined);

/** Montos de cada cuota y la sugerencia «iguales» de cada una. */
export function montosPlan(r, n, saldo) {
  const montos = [];
  const sugeridos = [];
  let resto = round2(saldo);
  for (let k = 0; k < n; k += 1) {
    if (k === n - 1) { montos.push(round2(resto)); sugeridos.push(round2(resto)); break; }
    const sug = Math.max(0, round2(resto / (n - k)));
    const aMano = r.cuotaMontos?.[k + 1];
    const v = aMano === undefined || aMano === '' || aMano === null ? sug : Math.max(0, round2(parseFloat(aMano) || 0));
    sugeridos.push(sug);
    montos.push(v);
    resto = round2(resto - v);
  }
  return { montos, sugeridos };
}

/** La primera fecha posible de la cuota k: el día siguiente a la anterior (o a hoy). */
export function minimaDe(k, fechas) {
  const base = k > 0 && fechas[k - 1] ? aFecha(fechas[k - 1]) : hoy();
  return masDias(base, 1);
}

/** Elegir la fecha de la cuota k borra las de después que quedaron antes o el mismo día. */
export function conFecha(r, n, k, valor) {
  const cuotaFechas = {};
  fechasElegidas(r, n).forEach((f, i) => {
    if (i === k) cuotaFechas[i + 1] = valor;
    else if (f && !(i > k && f <= valor)) cuotaFechas[i + 1] = f;
  });
  return cuotaFechas;
}

/** Los atajos de fecha: desde hoy la primera, desde la anterior las demás. */
export function atajosDe(k, fechas) {
  const h = hoy();
  if (k === 0) return [['1 semana', masDias(h, 7)], ['15 días', masDias(h, 15)], ['1 mes', masMeses(h, 1)]];
  if (!fechas[k - 1]) return [];
  const prev = aFecha(fechas[k - 1]);
  return [['+15 días', masDias(prev, 15)], ['+1 mes', masMeses(prev, 1)], ['+2 meses', masMeses(prev, 2)]];
}

/** «+30 días» desde la anterior (o desde hoy), con su globito. */
export function distancia(k, fechas) {
  if (!fechas[k]) return null;
  const desde = k === 0 ? hoy() : (fechas[k - 1] ? aFecha(fechas[k - 1]) : null);
  if (!desde) return null;
  const n = Math.round((aFecha(fechas[k]) - desde) / 864e5);
  const m = Math.round(n / 30.4);
  return {
    texto: `+${n} días`,
    tip: `${k === 0 ? 'Desde hoy' : `Desde la cuota ${k}`}: ${n} días${n >= 28 ? ` (≈ ${m} ${m === 1 ? 'mes' : 'meses'})` : ''}`,
  };
}

/** Los días del mes `m` (0-11) en semanas de lunes a domingo, con los de los meses vecinos. */
export function diasDelMes(y, m) {
  const ini = new Date(y, m, 1);
  const off = (ini.getDay() + 6) % 7;
  const enMes = new Date(y, m + 1, 0).getDate();
  return Array.from({ length: Math.ceil((off + enMes) / 7) * 7 }, (_, k) => {
    const d = new Date(y, m, 1 - off + k);
    return { d, iso: aIso(d), enMes: d.getMonth() === m };
  });
}
