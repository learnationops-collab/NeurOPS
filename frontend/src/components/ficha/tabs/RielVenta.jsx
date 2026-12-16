// El riel de arriba de la venta (ADR-W584): una estación por pantalla, con tilde en las que ya
// pasaron, la que toca latiendo y el tramo recorrido lleno con el degradé de Learnation.

import { Check } from 'lucide-react';

const NOMBRE = {
  que_registra: 'Registro', venta_datos: 'Datos', programa: 'Programa', oferta_elite: 'Oferta', tipo_pago: 'Pago',
  liquidar: 'Saldo', venta_montos: 'Montos', venta_plan: 'Cuotas', venta_detalles: 'Detalles', refs_ask: 'Referido',
  refs_filas: 'Referidos', pago_que: 'Qué paga', pago_monto: 'Monto',
};

export default function RielVenta({ progreso }) {
  const pasos = (progreso.pasos || []).filter((k) => NOMBRE[k]);
  if (!pasos.length) return null;
  const iActual = progreso.listo ? pasos.length : pasos.indexOf(progreso.pasos[progreso.paso - 1]);
  const lleno = Math.min(Math.max(iActual, 0), pasos.length - 1) / Math.max(1, pasos.length - 1);
  return (
    <div className="fi-riel" role="progressbar" aria-label="Avance de la venta" aria-valuemin={1}
      aria-valuemax={pasos.length} aria-valuenow={Math.min(iActual + 1, pasos.length)}
      aria-valuetext={progreso.listo ? 'Revisión' : `${NOMBRE[pasos[iActual]] || ''}, paso ${iActual + 1} de ${pasos.length}`}>
      <span className="fi-riel-via" aria-hidden="true"><i style={{ transform: `scaleX(${lleno})` }} /></span>
      {pasos.map((k, i) => {
        const estado = i < iActual ? 'hecho' : i === iActual ? 'actual' : 'pendiente';
        return (
          <span key={k} className="fi-riel-est" data-estado={estado}>
            <span className="fi-riel-punto">{estado === 'hecho' && <Check aria-hidden="true" />}</span>
            <small>{NOMBRE[k]}</small>
          </span>
        );
      })}
    </div>
  );
}
