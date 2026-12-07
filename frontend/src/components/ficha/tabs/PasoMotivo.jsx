// El motivo de No asistió / Canceló / Reagenda (ADR-W379, Mario 07/12/2026). «Motivo» arriba, el
// texto ocupa tres cuartos del ancho y todo el alto, y al costado van los tres botones como bloques
// redondeados que llenan ese alto: «Continuar» (el más grande), «Anterior» y «Empezar de nuevo».
// La barrita se llena mientras se escribe y, cuando alcanza, «Continuar» se enciende. ⌘/Ctrl + Enter también continúa.
import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, RotateCcw } from 'lucide-react';
import './pasoMotivo.css';

const SALIDA = [0.16, 1, 0.3, 1];

export default function PasoMotivo({
  valor, onCambiar, minimo, puede, onContinuar, onAnterior, onReiniciar, reducido: forzado, etiqueta = 'Motivo', placeholder,
}) {
  const id = useId();
  const reducido = useReducedMotion() || forzado;
  const n = String(valor || '').trim().length;
  const listo = n >= minimo;
  const entra = (i) => (reducido ? {} : {
    initial: { opacity: 0, y: 8, filter: 'blur(4px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { duration: 0.42, ease: SALIDA, delay: 0.05 * i },
  });
  const alTeclear = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && puede) { e.preventDefault(); onContinuar(); }
  };

  return (
    <div className="fi-mot">
      <motion.label htmlFor={id} className="fi-mot-tit ln-t-h3" {...entra(0)}>Motivo</motion.label>
      <motion.div className="ln-field fi-mot-campo" {...entra(1)}>
        <textarea id={id} autoFocus value={valor || ''} placeholder={placeholder}
          aria-label={etiqueta} onChange={(e) => onCambiar(e.target.value)} onKeyDown={alTeclear} />
        <small className={`fi-mot-cuenta${listo ? ' fi-mot-cuenta--listo' : ''}`} aria-live="polite">
          {listo ? <><Check aria-hidden="true" /> Listo</> : `${n}/${minimo}`}
        </small>
        <div className={`fi-mot-riel${listo ? ' fi-mot-riel--listo' : ''}`} aria-hidden="true">
          <motion.i initial={false} animate={{ scaleX: Math.min(1, n / minimo) }}
            transition={reducido ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 30 }} />
        </div>
      </motion.div>
      <motion.div className="fi-mot-acciones" {...entra(2)}>
        <motion.button type="button" className={`btn btn--cta fi-mot-btn fi-mot-seguir${puede ? ' fi-mot-seguir--on' : ''}`}
          disabled={!puede} onClick={onContinuar} whileTap={reducido || !puede ? undefined : { scale: 0.97 }}>
          <ArrowRight aria-hidden="true" /> Continuar
        </motion.button>
        {onAnterior && (
          <motion.button type="button" className="btn btn--linea fi-mot-btn" onClick={onAnterior}
            whileTap={reducido ? undefined : { scale: 0.97 }}>
            <ArrowLeft aria-hidden="true" /> Anterior
          </motion.button>
        )}
        {onReiniciar && (
          <motion.button type="button" className="btn btn--linea fi-mot-btn" onClick={onReiniciar}
            whileTap={reducido ? undefined : { scale: 0.97 }}>
            <RotateCcw aria-hidden="true" /> Empezar de nuevo
          </motion.button>
        )}
      </motion.div>
    </div>
  );
}
