// Lo que comparten las pantallas de «Resultado» al pie: las dos salidas hacia atrás y la línea de
// lo que falta para seguir. Viven aparte para que un paso con vista propia (`PasoPlan`) use las
// mismas piezas que el formulario genérico de `TabResultado`.

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, RotateCcw } from 'lucide-react';

// Lo que falta para seguir, en una línea: un punto que late y cada faltante como un chip que entra
// solo (Mario, 23/10/2026: el bloque grande con título repetía lo que el campo ya decía).
export function Pendientes({ lista, reducido }) {
  return (
    <AnimatePresence initial={false}>
      {lista.length > 0 && (
        <motion.div
          className="fi-faltan"
          role="status"
          initial={reducido ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducido ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
        >
          <i aria-hidden="true" />
          <span>Falta</span>
          {lista.map((f) => (
            <motion.b key={f} layout={!reducido} initial={reducido ? false : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}>
              {f.replace(/^(Completá|Elegí|Cargá)\s+/i, '')}
            </motion.b>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// A la izquierda de la botonera, como el «Anterior» del wizard de venta: el avance queda a la
// derecha, donde el closer ya tiene la mano. «Empezar de nuevo» va al lado (Mario, 23/10/2026):
// son las dos salidas hacia atrás y se leen juntas.
export function BotonesAtras({ onAnterior, onReiniciar, reducido, disabled = false }) {
  if (!onAnterior && !onReiniciar) return null;
  const tap = reducido || disabled ? undefined : { scale: 0.97 };
  return (
    <span className="fi-atras">
      {onAnterior && (
        // Redondo, solo la flecha (ADR-W584); el nombre lo lleva para el lector de pantalla.
        <motion.button type="button" className="btn btn--linea fi-atras-redondo" aria-label="Anterior" title="Anterior"
          disabled={disabled} whileTap={tap} onClick={onAnterior}>
          <ArrowLeft />
        </motion.button>
      )}
      {onReiniciar && (
        <motion.button type="button" className="btn btn--linea" disabled={disabled} whileTap={tap} onClick={onReiniciar}>
          <RotateCcw /> Empezar de nuevo
        </motion.button>
      )}
    </span>
  );
}
