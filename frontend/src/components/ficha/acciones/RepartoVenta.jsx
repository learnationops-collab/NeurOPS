// De dónde sale y a dónde va la plata de la venta, de un vistazo: una barra partida en lo que ya
// había pagado, lo que entra hoy y lo que queda (rayado: todavía no se cobró), con cada cifra al
// lado de su tramo (ADR-W467). Reemplaza al recuadro «Saldo a financiar», que dejaba la cuenta a
// cargo del closer: «estoy cobrando 500 ahora, pero no me dice el resto».

import { useEffect } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { moneda } from './planCuotas';
import '../tabs/venta.css';

// La cifra rueda hasta el valor nuevo en vez de saltar; con movimiento reducido, salta.
function Cifra({ valor, quieto }) {
  const mv = useMotionValue(valor);
  const texto = useTransform(mv, (v) => moneda(Math.round(v * 100) / 100));
  useEffect(() => {
    if (quieto) { mv.set(valor); return undefined; }
    const control = animate(mv, valor, { duration: 0.32, ease: [0.22, 1, 0.36, 1] });
    return () => control.stop();
  }, [valor, quieto, mv]);
  return <motion.b className="fi-reparto-cifra">{texto}</motion.b>;
}

/**
 * `tramos`: [{ clave, label, valor, tono }] en el orden en que se leen; `tono` es `info` (ya
 * pagó), `success` (entra hoy) o `warning` (queda). Un tramo en cero no ocupa barra, pero el que
 * lleva `siempre` muestra igual su cifra (el «Queda $0» también es un dato).
 */
export default function RepartoVenta({ tramos, etiqueta = 'Reparto de la venta' }) {
  const quieto = useReducedMotion();
  const total = tramos.reduce((a, t) => a + Math.max(0, t.valor), 0);
  const visibles = tramos.filter((t) => t.valor > 0.009 || t.siempre);
  const resumen = visibles.map((t) => `${t.label} ${moneda(t.valor)}`).join(', ');

  return (
    <div className="fi-reparto" role="group" aria-label={`${etiqueta}: ${resumen || 'sin montos todavía'}`}>
      <div className="fi-reparto-barra" aria-hidden="true">
        {total > 0.009
          ? tramos.filter((t) => t.valor > 0.009).map((t) => (
            <i key={t.clave} data-tono={t.tono} style={{ flexGrow: t.valor }}
              data-tip={`${t.label}|${moneda(t.valor)} · ${Math.round((t.valor / total) * 100)}%`} />
          ))
          : <i data-tono="vacio" style={{ flexGrow: 1 }} />}
      </div>
      <div className="fi-reparto-leyenda" aria-hidden="true">
        {visibles.map((t) => (
          <span key={t.clave} className="fi-reparto-item" data-tono={t.tono}>
            <small><i />{t.label}</small>
            <Cifra valor={Math.max(0, t.valor)} quieto={quieto} />
          </span>
        ))}
      </div>
    </div>
  );
}
