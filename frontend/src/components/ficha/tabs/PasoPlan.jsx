// El plan de cuotas de la venta, de a una decisión por pantalla (ADR-W467, Mario 09/12/2026):
// primero en cuántas cuotas, después cuándo paga. Antes iba todo junto (contador, modo, día y
// cronograma en tres columnas) y no se veía qué cambiaba al tocar una cuota más.
//
// Tocar una cantidad ya avanza; en «¿Cuándo paga?» el cronograma queda al lado de lo que se elige
// y se actualiza solo. «Anterior» vuelve de las fechas a las cuotas antes de salir del paso. La
// Momentum con plan (`momentum_plan`) suma una pantalla adelante: el total del programa.
//
// Los datos son los de siempre (`num_cuotas`, `installmentMode`, `dia_de_pago`, `cuotaMontos`,
// `cuotaFechas`): esto es solo cómo se preguntan.

import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarRange, Minus, Pencil, Plus, Repeat } from 'lucide-react';
import CampoMonto from '../acciones/CampoMonto';
import CronogramaVenta from '../acciones/CronogramaVenta';
import RepartoVenta from '../acciones/RepartoVenta';
import { moneda, round2, sumarMeses } from '../acciones/planCuotas';
import {
  cantidadCuotas, fechasCuotas, montosCuotas, pagadoAntes, saldoVenta, MAXIMO_CUOTAS,
} from '../arbolResultado.venta';
import { BotonesAtras, Pendientes } from './botonera';
import './venta.css';

const SUAVE = [0.22, 0.7, 0.2, 1];

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const sumarDias = (fecha, dias) => {
  const [y, m, d] = String(fecha).split('-').map(Number);
  return iso(new Date(y, m - 1, d + dias));
};

// Si el closer ya pasó por acá (cambió algo del plan que viene puesto), vuelve a las fechas, que es
// donde se ve todo; si no, arranca por la primera pantalla.
const tocado = (r) => cantidadCuotas(r) > 1 || r.installmentMode === 'custom'
  || (r.dia_de_pago !== undefined && Number(r.dia_de_pago) !== 10)
  || Object.keys(r.cuotaMontos || {}).length > 0;

export default function PasoPlan({
  pregunta, respuestas, contexto, pendientes = [], puede, onCambiar, onContinuar, onAnterior, onReiniciar,
  reducido,
}) {
  const conTotal = pregunta.campos.some((c) => c.campo === 'precio_total');
  const campoCuotas = pregunta.campos.find((c) => c.campo === 'num_cuotas') || {};
  const campoModo = pregunta.campos.find((c) => c.campo === 'installmentMode') || {};
  const pantallas = [...(conTotal ? ['total'] : []), 'cuotas', 'fechas'];

  const [sub, setSub] = useState(() => (conTotal && !(parseFloat(respuestas.precio_total) > 0) ? 'total'
    : tocado(respuestas) ? 'fechas' : 'cuotas'));
  const [sentido, setSentido] = useState(0); // 0: recién montado, no se anima
  const titulo = useRef(null);
  const marca = useId();
  const idDia = useId();
  const idTotal = useId();

  const idx = pantallas.indexOf(sub);
  const ir = (destino) => {
    setSentido(pantallas.indexOf(destino) > idx ? 1 : -1);
    setSub(destino);
  };
  // Al cambiar de pantalla el foco va al título nuevo: con teclado o lector no queda en un botón que ya no está.
  useEffect(() => { if (sentido !== 0) titulo.current?.focus({ preventScroll: true }); }, [sub, sentido]);

  const saldo = saldoVenta(respuestas, contexto);
  const n = cantidadCuotas(respuestas);
  const maximo = campoCuotas.maximo ?? MAXIMO_CUOTAS;
  const atajos = [1, ...(campoCuotas.atajos || [])];
  const modo = respuestas.installmentMode === 'custom' ? 'custom' : 'monthly';
  const dia = Math.max(1, Math.min(31, Math.trunc(Number(respuestas.dia_de_pago) || 10)));
  const negativa = montosCuotas(respuestas, contexto).some((m) => m < 0);

  // Otra cantidad es otro reparto: los montos tocados a mano eran de las cuotas de antes.
  const elegirCantidad = (k, avanza = false) => {
    if (k !== n) onCambiar({ num_cuotas: k, cuotaMontos: {} });
    if (avanza) ir('fechas');
  };
  const cadaCuota = (k) => (k === 1 ? moneda(saldo) : `${moneda(round2(saldo / k))} c/u`);

  // «Cada 15 días» y «Cada mes» reparten las fechas desde la de la primera cuota.
  const ritmo = (paso) => {
    const primera = fechasCuotas(respuestas)[0];
    const cuotaFechas = {};
    for (let i = 0; i < n; i += 1) cuotaFechas[i + 1] = paso === 'mes' ? sumarMeses(primera, i) : sumarDias(primera, 15 * i);
    onCambiar({ cuotaFechas });
  };

  const ultima = idx === pantallas.length - 1;
  const puedeSeguir = sub === 'total' ? parseFloat(respuestas.precio_total) > 0
    : sub === 'fechas' ? puede && !negativa : true;
  const seguir = () => {
    if (!puedeSeguir) return;
    if (ultima) onContinuar(); else ir(pantallas[idx + 1]);
  };
  const tap = reducido ? undefined : { scale: 0.97 };

  return (
    <div className="fi-plan">
      <motion.div
        key={sub}
        className="fi-plan-sub"
        initial={reducido || sentido === 0 ? false : { opacity: 0, x: 14 * sentido }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.26, ease: SUAVE }}
      >
        {sub === 'total' && (
          <>
            <h3 className="ln-t-h3" ref={titulo} tabIndex={-1}>¿Cuánto vale el programa?</h3>
            <div className="fi-plan-total">
              <div className="ln-field-wrap">
                <small id={idTotal} className="fi-plan-rotulo">Total del programa</small>
                <CampoMonto
                  grande
                  requerido
                  autoFocus
                  idRotulo={idTotal}
                  valor={respuestas.precio_total ?? ''}
                  onCambio={(v) => onCambiar({ precio_total: v })}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); seguir(); } }}
                />
              </div>
              {pagadoAntes(contexto) > 0 && (
                <RepartoVenta etiqueta="Reparto del programa" tramos={[
                  { clave: 'antes', label: 'Ya pagó', valor: pagadoAntes(contexto), tono: 'info' },
                  { clave: 'queda', label: 'Queda', valor: saldo, tono: 'warning', siempre: true },
                ]} />
              )}
            </div>
          </>
        )}

        {sub === 'cuotas' && (
          <>
            <h3 className="ln-t-h3" ref={titulo} tabIndex={-1}>{`¿En cuántas cuotas paga los ${moneda(saldo)}?`}</h3>
            <div className="fi-cuo-grilla" role="group" aria-label="Cantidad de cuotas">
              {atajos.map((k) => (
                <motion.button
                  key={k}
                  type="button"
                  className="fi-cuo"
                  aria-pressed={n === k}
                  whileHover={reducido ? undefined : { y: -2 }}
                  whileTap={reducido ? undefined : { scale: 0.98 }}
                  onClick={() => elegirCantidad(k, true)}
                >
                  <span className="fi-humo" aria-hidden="true"><i /><i /><i /></span>
                  <b className="fi-cuo-n">{k}</b>
                  <span className="fi-cuo-lbl">{k === 1 ? 'cuota' : 'cuotas'}</span>
                  <small className="fi-cuo-monto">{cadaCuota(k)}</small>
                </motion.button>
              ))}
              {/* El contador de siempre, para las cantidades que no tienen atajo (hasta 12). */}
              <div className="fi-cuo fi-cuo--otra" role="group" aria-label="Otra cantidad"
                data-activa={atajos.includes(n) ? undefined : '1'}>
                <span className="fi-cuo-paso">
                  <button type="button" className="ibtn" aria-label="Una cuota menos"
                    disabled={n <= 1} onClick={() => elegirCantidad(n - 1)}><Minus /></button>
                  <b className="fi-cuo-n" aria-live="polite">{n}</b>
                  <button type="button" className="ibtn" aria-label="Una cuota más"
                    disabled={n >= maximo} onClick={() => elegirCantidad(n + 1)}><Plus /></button>
                </span>
                <span className="fi-cuo-lbl">Otra cantidad</span>
                <small className="fi-cuo-monto">{cadaCuota(n)}</small>
              </div>
            </div>
          </>
        )}

        {sub === 'fechas' && (
          <>
            <div className="fi-plan-cab">
              <h3 className="ln-t-h3" ref={titulo} tabIndex={-1}>¿Cuándo paga?</h3>
              <button type="button" className="pastilla pastilla--sm" onClick={() => ir('cuotas')}
                data-tip="Cambiar la cantidad de cuotas">
                <Pencil aria-hidden="true" />
                {n === 1 ? `1 cuota de ${moneda(saldo)}` : `${n} cuotas · ${moneda(saldo)}`}
              </button>
              <div className="fi-seg fi-plan-modo" role="group" aria-label={campoModo.label || 'Fechas'}>
                {(campoModo.opciones || ['monthly', 'custom']).map((m) => (
                  <button key={m} type="button" className="fi-seg-op" aria-pressed={modo === m}
                    onClick={() => onCambiar({ installmentMode: m })}>
                    {modo === m && (
                      <motion.span className="fi-seg-marca" aria-hidden="true"
                        {...(reducido ? {} : {
                          layoutId: `fi-plan-modo-${marca}`,
                          transition: { type: 'spring', bounce: 0.18, duration: 0.36 },
                        })} />
                    )}
                    {campoModo.etiquetas?.[m] || m}
                  </button>
                ))}
              </div>
            </div>

            {modo === 'monthly' ? (
              <div className="fi-plan-cuerpo fi-plan-cuerpo--mensual">
                <div className="fi-plan-dias" role="group" aria-labelledby={idDia}>
                  <small id={idDia} className="fi-plan-rotulo">Día del mes</small>
                  <div className="fi-plan-dias-grilla">
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <button key={d} type="button" className="fi-dia" aria-pressed={dia === d}
                        data-tip={d > 28 ? 'Si el mes no tiene ese día|Se cobra el último del mes' : undefined}
                        onClick={() => onCambiar({ dia_de_pago: d })}>
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
                <CronogramaVenta respuestas={respuestas} contexto={contexto} onCambiar={onCambiar} />
              </div>
            ) : (
              <div className="fi-plan-cuerpo">
                {n > 1 && (
                  <div className="fi-plan-ritmo" role="group" aria-label="Repartir las fechas desde la primera cuota">
                    <button type="button" className="pastilla pastilla--sm" onClick={() => ritmo('quincena')}
                      data-tip="Desde la fecha de la cuota 1">
                      <CalendarRange aria-hidden="true" /> Cada 15 días
                    </button>
                    <button type="button" className="pastilla pastilla--sm" onClick={() => ritmo('mes')}
                      data-tip="Desde la fecha de la cuota 1">
                      <Repeat aria-hidden="true" /> Cada mes
                    </button>
                  </div>
                )}
                <CronogramaVenta respuestas={respuestas} contexto={contexto} onCambiar={onCambiar} />
              </div>
            )}
          </>
        )}
      </motion.div>

      <Pendientes lista={ultima ? pendientes : []} reducido={reducido} />

      <div className="fi-botonera" style={{ marginTop: 'var(--space-6)' }}>
        <BotonesAtras
          onAnterior={idx > 0 ? () => ir(pantallas[idx - 1]) : onAnterior}
          onReiniciar={onReiniciar}
          reducido={reducido}
        />
        <motion.button type="button" className="btn btn--cta" disabled={!puedeSeguir} whileTap={puedeSeguir ? tap : undefined}
          onClick={seguir}>
          Continuar <ArrowRight />
        </motion.button>
      </div>
    </div>
  );
}
