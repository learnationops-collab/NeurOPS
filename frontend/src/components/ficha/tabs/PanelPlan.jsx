// El plan de pagos que se va armando, al lado de la cuota que se edita (ADR-W584): cuántas están
// listas, cuánto se asignó, una barra proporcional a los montos y la línea de tiempo de las cuotas
// con la distancia entre una y otra. Tocar una fila vuelve a esa cuota.

import { moneda } from '../acciones/planCuotas';
import { aFecha, distancia, fechaMedia } from './planVenta';

export default function PanelPlan({ n, actual, fechas, montos, saldo, sena, onIr }) {
  const listas = fechas.filter(Boolean).length;
  const asignado = montos.reduce((a, m, k) => a + (fechas[k] ? m : 0), 0);
  const falta = Math.max(0, saldo - asignado);

  return (
    <aside className="fi-pc-panel" aria-label="Plan de pagos">
      <div className="fi-pc-panel-cab">
        <b>Plan de pagos</b>
        <small>{`${listas} de ${n} ${n === 1 ? 'lista' : 'listas'}`}</small>
      </div>
      <div className="fi-pc-asignado">
        <span>Asignado <b>{moneda(asignado)}</b> de {moneda(saldo)}</span>
        <small data-cubierto={falta < 0.01 ? '1' : undefined}>{falta < 0.01 ? 'Cubierto' : `Falta ${moneda(falta)}`}</small>
      </div>
      <div className="fi-pc-barra" aria-hidden="true">
        {montos.map((m, k) => (
          <i key={k} style={{ flexGrow: Math.max(m, saldo / 50) }}
            data-estado={fechas[k] ? 'lista' : k === actual ? 'actual' : undefined} />
        ))}
      </div>
      <ol className="fi-pc-linea">
        {montos.map((m, k) => {
          const lista = !!fechas[k];
          const esActual = k === actual;
          const dist = distancia(k, fechas);
          return (
            <li key={k} data-estado={esActual ? 'actual' : lista ? 'lista' : 'pendiente'}>
              <span className="fi-pc-nodo-col" aria-hidden="true">
                <span className="fi-pc-nodo">{k + 1}</span>
                {k < n - 1 && <span className="fi-pc-tramo" data-lleno={lista && fechas[k + 1] ? '1' : undefined} />}
              </span>
              <button type="button" className="fi-pc-fila" aria-current={esActual ? 'step' : undefined}
                onClick={() => onIr(k)}>
                <span className="fi-pc-fila-txt">
                  <b>{sena ? 'Resto' : `Cuota ${k + 1}`} · {moneda(m)}</b>
                  <small>{lista ? fechaMedia(aFecha(fechas[k])) : esActual ? 'Falta la fecha' : 'Sin fecha'}</small>
                </span>
                {dist && <span className="fi-pc-dist" data-tip={dist.tip}>{dist.texto}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
