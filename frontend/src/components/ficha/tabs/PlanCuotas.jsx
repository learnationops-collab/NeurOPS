// El plan de cuotas de una venta nueva (ADR-W584, mockup aprobado el 16/12/2026). Reemplaza a
// `PasoPlan` en la venta (la Momentum con plan lo sigue usando).
//
// 1. «Quedan $X. ¿En cuántas cuotas?»: de 1 a 6, sin montos.
// 2. Cuota k de n: «¿De cuánto?» (sugiere partes iguales de lo que falta; la última es lo que
//    falta) y «¿Cuándo?» (la semana, el mes y atajos). No avanza solo: «Aceptar cuota k».
// Al lado, el plan que se va armando. Una seña es lo mismo con una sola cuota: «¿Cuándo paga el resto?».
//
// Guarda en los campos de siempre: `num_cuotas`, `installmentMode: 'custom'`, `cuotaMontos`, `cuotaFechas`.

import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Check } from 'lucide-react';
import CampoMonto from '../acciones/CampoMonto';
import { moneda } from '../acciones/planCuotas';
import { saldoVenta } from '../arbolResultado.venta';
import { MAXIMO_CUOTAS_VENTA } from '../arbolResultado.elite';
import { BotonesAtras, Pendientes } from './botonera';
import PanelPlan from './PanelPlan';
import SemanaCuota from './SemanaCuota';
import { conFecha, fechasElegidas, montosPlan } from './planVenta';
import './planCuotas.css';

const SUAVE = [0.16, 1, 0.3, 1];

export default function PlanCuotas({
  respuestas: r, contexto, pendientes = [], puede, onCambiar, onContinuar, onAnterior, onReiniciar, reducido,
}) {
  const sena = r.tipo_pago_simple === 'Seña';
  const saldo = saldoVenta(r, contexto);
  const elegidas = Math.trunc(Number(r.num_cuotas) || 0);
  const n = sena ? 1 : Math.min(MAXIMO_CUOTAS_VENTA, elegidas);
  const [fase, setFase] = useState(() => (sena || (elegidas > 0 && r.cuotaFechas?.[1]) ? 'fechas' : 'cant'));
  const [cur, setCur] = useState(0);
  const titulo = useRef(null);
  const idMonto = useId();

  // La seña es una sola cuota, con fecha a mano.
  useEffect(() => {
    if (sena && (r.num_cuotas !== 1 || r.installmentMode !== 'custom')) onCambiar({ num_cuotas: 1, installmentMode: 'custom' });
  }, [sena]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { titulo.current?.focus({ preventScroll: true }); }, [fase, cur]);

  const fechas = fechasElegidas(r, n);
  const { montos, sugeridos } = montosPlan(r, n, saldo);
  const ultima = cur === n - 1;
  const monto = montos[cur] || 0;
  const listo = n > 0 && fechas.every(Boolean) && montos.every((m) => m > 0);
  const error = fase !== 'fechas' || monto > 0 ? ''
    : ultima ? 'Las cuotas anteriores ya cubren todo. Bajá alguna para que esta tenga monto.' : 'Cargá el monto de esta cuota.';

  const elegirCantidad = (k) => {
    if (k !== elegidas) onCambiar({ num_cuotas: k, installmentMode: 'custom', cuotaMontos: {}, cuotaFechas: {} });
    setCur(0);
    setFase('fechas');
  };
  const ponerMonto = (v) => onCambiar({ cuotaMontos: { ...(r.cuotaMontos || {}), [cur + 1]: v } });
  const iguales = () => {
    const resto = { ...(r.cuotaMontos || {}) };
    delete resto[cur + 1];
    onCambiar({ cuotaMontos: resto });
  };
  // Al aceptar, el monto que se ve queda escrito: el payload reparte con los mismos números.
  const fijarHasta = (k) => {
    const cuotaMontos = { ...(r.cuotaMontos || {}) };
    for (let i = 0; i <= Math.min(k, n - 2); i += 1) cuotaMontos[i + 1] = String(montos[i]);
    return cuotaMontos;
  };

  const aceptaCuota = fase === 'fechas' && !ultima;
  const puedeSeguir = fase === 'cant' ? false : aceptaCuota ? monto > 0 && !!fechas[cur] : listo && puede;
  const seguir = () => {
    if (!puedeSeguir) return;
    if (aceptaCuota) { onCambiar({ cuotaMontos: fijarHasta(cur) }); setCur(cur + 1); return; }
    onCambiar({ cuotaMontos: fijarHasta(n - 2) });
    onContinuar();
  };
  const atras = fase === 'fechas' && !sena
    ? () => (cur > 0 ? setCur(cur - 1) : setFase('cant'))
    : onAnterior;
  const tap = reducido ? undefined : { scale: 0.97 };

  const enunciado = sena ? '¿Cuándo paga el resto?'
    : fase === 'cant' ? `Quedan ${moneda(saldo)}. ¿En cuántas cuotas?` : `Cuota ${cur + 1} de ${n}`;

  return (
    <div className="fi-pc">
      <h3 className="ln-t-h3" ref={titulo} tabIndex={-1}>{enunciado}</h3>

      {fase === 'cant' ? (
        <div className="fi-pc-cant" role="group" aria-label="Cantidad de cuotas">
          {Array.from({ length: MAXIMO_CUOTAS_VENTA }, (_, i) => i + 1).map((k, i) => (
            <motion.button key={k} type="button" className="fi-op fi-op--color fi-pc-cant-op" aria-pressed={elegidas === k}
              style={{ '--c': '#FF3FA4', animationDelay: `${i * 40}ms` }}
              whileTap={reducido ? undefined : { scale: 0.97 }} onClick={() => elegirCantidad(k)}>
              <span className="fi-humo fi-humo--tile" aria-hidden="true"><i /><i /><i /></span>
              <b>{k}</b>
              <small>{k === 1 ? 'cuota' : 'cuotas'}</small>
            </motion.button>
          ))}
        </div>
      ) : (
        <div className="fi-pc-cuerpo">
          <motion.div key={cur} className="fi-pc-editor"
            initial={reducido ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: SUAVE }}>
            {!sena && (
              <div className="fi-pc-bloque">
                <span className="fi-pc-paso" data-ok={monto > 0 ? '1' : undefined}>{monto > 0 ? <Check /> : 1}</span>
                <small id={idMonto} className="fi-pc-rotulo">¿De cuánto?</small>
                {ultima ? (
                  <div className="fi-pc-fijo" data-falta={monto > 0 ? undefined : '1'}>
                    <b>{moneda(monto)}</b>
                    <small>Es lo que falta</small>
                  </div>
                ) : (
                  <>
                    <CampoMonto grande idRotulo={idMonto} invalido={!!error}
                      valor={r.cuotaMontos?.[cur + 1] ?? String(sugeridos[cur] ?? '')}
                      onCambio={ponerMonto}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); seguir(); } }} />
                    <button type="button" className="fi-pc-chip" aria-pressed={monto === sugeridos[cur]} onClick={iguales}>
                      {`Iguales: ${moneda(sugeridos[cur] || 0)}`}
                    </button>
                  </>
                )}
              </div>
            )}
            <div className="fi-pc-bloque">
              {!sena && <span className="fi-pc-paso" data-ok={fechas[cur] ? '1' : undefined}>{fechas[cur] ? <Check /> : 2}</span>}
              <small className="fi-pc-rotulo">¿Cuándo?</small>
              <SemanaCuota key={cur} k={cur} fechas={fechas}
                onElegir={(iso) => onCambiar({ cuotaFechas: conFecha(r, n, cur, iso) })} />
            </div>
            {error && (
              <p className="fi-pc-error" role="alert"><AlertTriangle aria-hidden="true" /> {error}</p>
            )}
          </motion.div>
          <PanelPlan n={n} actual={cur} fechas={fechas} montos={montos} saldo={saldo} sena={sena} onIr={setCur} />
        </div>
      )}

      <Pendientes lista={fase === 'fechas' && !aceptaCuota ? pendientes : []} reducido={reducido} />

      <div className="fi-botonera" style={{ marginTop: 'var(--space-6)' }}>
        <BotonesAtras onAnterior={atras} onReiniciar={onReiniciar} reducido={reducido} />
        {fase === 'fechas' && (
          <motion.button type="button" className="btn btn--cta" disabled={!puedeSeguir}
            whileTap={puedeSeguir ? tap : undefined} onClick={seguir}>
            {aceptaCuota ? `Aceptar cuota ${cur + 1}` : 'Continuar'} <ArrowRight />
          </motion.button>
        )}
      </div>
    </div>
  );
}
