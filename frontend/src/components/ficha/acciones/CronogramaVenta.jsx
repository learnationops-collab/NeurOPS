// El cronograma que se va a crear con la venta: las fechas y los montos salen de las respuestas
// (`fechasCuotas`, `montosCuotas`) y lo que el closer toca vuelve a ellas. Lo usan el paso del plan
// (`PasoPlan`) y la revisión, en solo lectura.

import CronogramaCuotas from './CronogramaCuotas';
import { saldoVenta, montosCuotas, fechasCuotas } from '../arbolResultado.venta';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Mañana: una cuota del plan nuevo no puede vencer hoy ni antes (lo mismo que avisa la revisión). */
export const manana = () => {
  const d = new Date();
  return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
};

export default function CronogramaVenta({ respuestas, contexto, onCambiar, soloLectura = false }) {
  const saldo = saldoVenta(respuestas, contexto);
  const montos = montosCuotas(respuestas, contexto);
  const filas = fechasCuotas(respuestas).map((fecha, i) => ({ fecha, monto: montos[i] }));
  const mensual = respuestas.installmentMode !== 'custom';

  const escribir = (nuevas) => {
    const cuotaMontos = {};
    const cuotaFechas = {};
    nuevas.forEach((f, i) => {
      if (i < nuevas.length - 1) cuotaMontos[i + 1] = f.monto;
      cuotaFechas[i + 1] = f.fecha;
    });
    // En el plan mensual las fechas salen del día de pago: guardarlas las congelaría aunque
    // después se cambie el día.
    onCambiar(mensual ? { cuotaMontos } : { cuotaMontos, cuotaFechas });
  };

  return (
    <CronogramaCuotas
      total={saldo}
      filas={filas}
      soloLectura={soloLectura}
      fechasFijas={mensual}
      fechaMinima={manana()}
      onCambiar={escribir}
      onRepartir={() => onCambiar({ cuotaMontos: {} })}
    />
  );
}
