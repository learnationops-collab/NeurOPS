import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUp, Check } from 'lucide-react';
import { Button, LinkButton } from '../../standard';
import { GUION, ETAPAS } from './guion';
import { useProcesoCtx } from './ProcesoContexto';
import Pieza from './piezas/Pieza';
import Sugerencias from './piezas/Sugerencias';

const RADIO = 11;
const VUELTA = 2 * Math.PI * RADIO;

/** El anillo de avance de una etapa (sin números: se llena a medida que se dicen las frases). */
function Anillo({ pct, n, hecha }) {
  const quieto = useReducedMotion();
  return (
    <span className="pl-anillo" aria-hidden="true">
      <svg viewBox="0 0 28 28" width="28" height="28">
        <circle className="pl-anillo-fondo" cx="14" cy="14" r={RADIO} />
        <motion.circle className="pl-anillo-lleno" cx="14" cy="14" r={RADIO} strokeDasharray={VUELTA}
          initial={false} animate={{ strokeDashoffset: VUELTA * (1 - pct / 100) }}
          transition={quieto ? { duration: 0 } : { duration: 0.5, ease: [0.22, 0.7, 0.2, 1] }} />
      </svg>
      <span className="pl-anillo-n">{hecha ? <Check size={12} strokeWidth={3} /> : n}</span>
    </span>
  );
}

/** El riel de etapas, agrupado por bloque: cualquier etapa se abre con un toque. */
export function RielEtapas({ actual, onIr }) {
  const { st } = useProcesoCtx();
  return (
    <nav className="pl-riel" aria-label="Etapas del guion">
      {GUION.map((b) => (
        <div key={b.bloque} className="pl-riel-bloque">
          <span className="pl-riel-rotulo">{b.bloque}</span>
          {b.etapas.map((e) => {
            const pct = st.stp?.[e.n] || 0;
            return (
              <button key={e.n} type="button" className="pl-riel-etapa" aria-current={e.n === actual ? 'step' : undefined}
                onClick={() => onIr(e.n)}>
                <Anillo pct={pct} n={e.n} hecha={pct >= 100} />
                <span className="pl-riel-tx">{e.titulo}</span>
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** Una etapa del guion, con sus piezas, «Siguiente» a la que sigue y «Volver arriba». */
export function EtapaVista({ etapa, onIr, onTerminar }) {
  const quieto = useReducedMotion();
  const i = ETAPAS.findIndex((e) => e.n === etapa.n);
  const sig = ETAPAS[i + 1] || null;
  const arriba = () => document.getElementById(`etapa-${etapa.n}`)?.scrollIntoView({ block: 'start', behavior: quieto ? 'auto' : 'smooth' });
  return (
    <motion.section key={etapa.n} id={`etapa-${etapa.n}`} className="pl-etapa" aria-labelledby={`etapa-${etapa.n}-t`}
      initial={quieto ? false : { opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.26, ease: [0.22, 0.7, 0.2, 1] }}>
      <header className="pl-etapa-cab">
        <span className="pl-etapa-bloque">{etapa.rotulo}</span>
        <h3 id={`etapa-${etapa.n}-t`}>{etapa.titulo}</h3>
      </header>
      <Sugerencias etapa={etapa.n} />
      {etapa.piezas.map((p, k) => <Pieza key={p.id || `${p.t}${k}`} pieza={p} etapa={etapa.n} />)}
      <footer className="pl-etapa-pie">
        <LinkButton icon={<ArrowUp size={14} />} onClick={arriba}>Volver arriba</LinkButton>
        {sig
          ? <Button variant="primary" icon={<ArrowRight size={15} />} onClick={() => onIr(sig.n)}>Siguiente · {sig.titulo}</Button>
          : <Button variant="primary" icon={<Check size={15} />} onClick={onTerminar}>Ir a Resultado</Button>}
      </footer>
    </motion.section>
  );
}
