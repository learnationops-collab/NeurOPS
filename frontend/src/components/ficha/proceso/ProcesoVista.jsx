import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUp, Check } from 'lucide-react';
import { Button, LinkButton } from '../../standard';
import { GUION, ETAPAS } from './guion';
import { notasDeEtapa } from './lector';
import { progresoEtapa } from './progreso';
import { useProcesoCtx } from './ProcesoContexto';
import Pieza from './piezas/Pieza';
import Sugerencias from './piezas/Sugerencias';

const RADIO = 11;
const VUELTA = 2 * Math.PI * RADIO;

/** El anillo de avance de una etapa: se llena a medida que se dicen las frases; ámbar si quedó a medias. */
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

const estadoDe = (p) => (p.total && p.hechas === p.total ? 'completa' : p.hechas > 0 ? 'parcial' : 'vacia');

/**
 * El riel de etapas, agrupado por bloque. Un toque abre la etapa en la primera frase que falta; la burbuja rosa
 * (cuántas tarjetas para profundizar tiene) lleva a las tarjetas. Completa, a medias (ámbar) o sin cubrir.
 */
export function RielEtapas({ actual, onIr }) {
  const { st, d } = useProcesoCtx();
  return (
    <nav className="pl-riel" aria-label="Etapas del guion">
      {GUION.map((b) => (
        <div key={b.bloque} className="pl-riel-bloque">
          <span className="pl-riel-rotulo">{b.bloque}</span>
          {b.etapas.map((e) => {
            const p = progresoEtapa(e, st);
            const tarjetas = notasDeEtapa(st, d.notas, e.n).length;
            return (
              <div key={e.n} className={`pl-riel-fila pl-riel-fila--${estadoDe(p)}`}>
                <button type="button" className="pl-riel-etapa" aria-current={e.n === actual ? 'step' : undefined}
                  onClick={() => onIr(e.n, 'falta')}>
                  <Anillo pct={p.pct} n={e.n} hecha={p.total > 0 && p.hechas === p.total} />
                  <span className="pl-riel-tx">{e.titulo}</span>
                  {p.total > 0 && <span className="pl-riel-c">{p.hechas}/{p.total}</span>}
                </button>
                {tarjetas > 0 && (
                  <button type="button" className="pl-riel-sb" aria-label={`${tarjetas} para profundizar`}
                    data-tip={`Para profundizar|${tarjetas === 1 ? 'Una tarjeta' : `${tarjetas} tarjetas`} con lo que ya dijo`}
                    onClick={() => onIr(e.n, 'tarjetas')}>{tarjetas}</button>
                )}
              </div>
            );
          })}
        </div>
      ))}
      <div className="pl-riel-leyenda" aria-hidden="true">
        <span><i className="pl-punto pl-punto--completa" />Completa</span>
        <span><i className="pl-punto pl-punto--parcial" />Incompleta</span>
        <span><i className="pl-punto" />Sin cubrir</span>
      </div>
    </nav>
  );
}

/** Una etapa del guion, con sus piezas, «Siguiente» a la que sigue y «Volver arriba». */
export function EtapaVista({ etapa, onIr, onTerminar }) {
  const quieto = useReducedMotion();
  const i = ETAPAS.findIndex((e) => e.n === etapa.n);
  const sig = ETAPAS[i + 1] || null;
  const { st } = useProcesoCtx();
  const p = progresoEtapa(etapa, st);
  const conAncla = etapa.piezas.some((x) => x.t === 'sugs');
  const arriba = () => document.getElementById(`etapa-${etapa.n}`)?.scrollIntoView({ block: 'start', behavior: quieto ? 'auto' : 'smooth' });
  return (
    <motion.section key={etapa.n} id={`etapa-${etapa.n}`} className={`pl-etapa pl-etapa--${estadoDe(p)}`} aria-labelledby={`etapa-${etapa.n}-t`}
      initial={quieto ? false : { opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.26, ease: [0.22, 0.7, 0.2, 1] }}>
      <header className="pl-etapa-cab">
        <span className="pl-etapa-bloque">{etapa.rotulo}</span>
        <h3 id={`etapa-${etapa.n}-t`}>{etapa.titulo}</h3>
        {p.total > 0 && <span className="pl-etapa-c">{p.hechas}/{p.total}</span>}
      </header>
      {!conAncla && <Sugerencias etapa={etapa.n} />}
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
