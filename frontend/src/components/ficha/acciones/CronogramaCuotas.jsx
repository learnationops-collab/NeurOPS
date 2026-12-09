// El cronograma de cuotas: una fila por cuota con su fecha, su monto y (si se pide) su estado, y el
// cuadre al pie. Lo usan el plan de la venta (`PasoPlan`), la revisión y «Armar plan de cuotas».
//
// Lo que se toca se ve como campo y lo que no, como dato (ADR-W467). La fecha se elige con el
// calendario de la ficha (`SelectorFecha`), no con el del navegador; el monto es `CampoMonto`. La
// última cuota nunca se tipea: absorbe la diferencia para que la suma cierre exacto contra el
// total (mismo criterio que el backend), y por eso va con candado.

import { AlertTriangle, CalendarDays, Check, Equal, Lock } from 'lucide-react';
import { Select } from '../../standard';
import { SelectorFecha } from './piezas';
import CampoMonto from './CampoMonto';
import { cuadre, moneda, repartirParejo, ESTADOS_CUOTA } from './planCuotas';
import '../tabs/venta.css';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** '2027-01-10' → '10 ene 2027'. */
export function fechaLarga(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return y && m && d ? `${d} ${MESES[m - 1]} ${y}` : 'Sin fecha';
}

const ATAJOS_FECHA = [
  { label: 'En 15 días', dias: 15 },
  { label: 'En 1 mes', meses: 1 },
  { label: 'En 2 meses', meses: 2 },
  { label: 'Fin de mes', finDeMes: true },
];

const ESTADOS = ESTADOS_CUOTA.map((e) => ({ value: e.valor, label: e.label }));

// `fechasFijas`: las fechas salen solas del día de pago (plan mensual) y solo se tocan los montos.
// `fechaMinima`: el primer día elegible (ISO); `null` deja elegir cualquiera (un plan que ya existe
// tiene cuotas en el pasado).
export default function CronogramaCuotas({
  total, filas, onCambiar, onRepartir, conEstado = false, soloLectura = false, fechasFijas = false,
  fechaMinima = null,
}) {
  const estado = cuadre(total, filas);
  const cambiar = (i, parche) => onCambiar(filas.map((f, j) => (j === i ? { ...f, ...parche } : f)));
  const parejo = repartirParejo(filas.length, total);
  const aMano = filas.some((f, i) => Math.abs((Number(f.monto) || 0) - parejo[i]) > 0.009);

  return (
    <div className={`fi-cron${conEstado ? ' fi-cron--estado' : ''}${soloLectura ? ' fi-cron--lectura' : ''}`}>
      <ol className="fi-cron-filas">
        {filas.map((fila, i) => {
          const ultima = i === filas.length - 1;
          const negativa = Number(fila.monto) < 0;
          return (
            // La cuota se identifica por su posición en el cronograma.
            <li className="fi-cron-fila" key={i}>
              <span className="fi-cron-n" aria-hidden="true">{i + 1}</span>
              {soloLectura || fechasFijas ? (
                <span key={fila.fecha} className={`fi-cron-dato${soloLectura ? '' : ' fi-cron-dato--vivo'}`}>
                  <CalendarDays aria-hidden="true" />
                  <span className="sr-only">{`Cuota ${i + 1}: `}</span>
                  {fechaLarga(fila.fecha)}
                </span>
              ) : (
                <SelectorFecha
                  valor={fila.fecha || ''}
                  onChange={(fecha) => cambiar(i, { fecha })}
                  presets={ATAJOS_FECHA}
                  minimo={fechaMinima}
                  etiqueta={`Fecha de la cuota ${i + 1}`}
                />
              )}
              {soloLectura ? (
                <b className="fi-cron-dato fi-cron-dato--monto">{moneda(fila.monto)}</b>
              ) : ultima ? (
                // En rojo si quedó negativa: las anteriores suman más que el total.
                <span
                  className={`fi-cron-fijo${negativa ? ' fi-cron-fijo--mal' : ''}`}
                  data-tip="Se ajusta sola|Toma lo que falta para llegar al total"
                >
                  <Lock aria-hidden="true" />
                  <b>{negativa ? `−${moneda(-fila.monto)}` : moneda(fila.monto)}</b>
                  <span className="sr-only">La última cuota se ajusta sola</span>
                </span>
              ) : (
                <CampoMonto
                  valor={fila.monto ?? ''}
                  etiqueta={`Monto de la cuota ${i + 1}`}
                  onCambio={(monto) => cambiar(i, { monto })}
                />
              )}
              {conEstado && (
                <Select
                  value={fila.estado || 'pendiente'}
                  options={ESTADOS}
                  disabled={soloLectura}
                  label={`Estado de la cuota ${i + 1}`}
                  onChange={(v) => cambiar(i, { estado: v })}
                />
              )}
            </li>
          );
        })}
      </ol>

      {!soloLectura && (
        <div className="fi-cron-pie">
          <span className={`fi-cron-cuadre${estado.cuadra ? ' fi-cron-cuadre--ok' : ''}`} role="status">
            {estado.cuadra ? <Check aria-hidden="true" /> : <AlertTriangle aria-hidden="true" />}
            {estado.cuadra ? `Suman ${moneda(estado.suma)}` : estado.mensaje}
          </span>
          {/* Una herramienta sobre la suma, no un guardado: aparece solo si algún monto se tocó. */}
          {onRepartir && aMano && (
            <button type="button" className="pastilla pastilla--sm" onClick={onRepartir}>
              <Equal aria-hidden="true" />
              Repartir parejo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
