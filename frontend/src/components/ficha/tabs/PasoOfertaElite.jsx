// «¿Qué le ofreciste?» (ADR-W584): solo en Elite Learners. Tres contadores con − y + (individuales,
// grupales por semana hasta 5, correcciones por ejecución), cada uno con su «?» animado, y «Sumar
// otra cosa» para lo que no entra en los tres. Guarda `oferta_elite`.

import { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Minus, PenLine, Plus, User, Users } from 'lucide-react';
import { OFERTA_ITEMS, ofertaElite, ofertaVacia } from '../arbolResultado.elite';
import { BotonesAtras } from './botonera';
import ExplicaOferta from './ExplicaOferta';

const ICONOS = { individuales: User, grupales: Users, correcciones: PenLine };

function Contador({ item, valor, onValor, alDerecha }) {
  const [dir, setDir] = useState(0);
  const Icono = ICONOS[item.clave];
  const poner = (v, d) => { setDir(d); onValor(Math.max(0, Math.min(item.maximo, v))); };
  // La paridad cambia la clase y reinicia la animación: el número entra de arriba al sumar y de abajo al restar.
  const anim = dir ? `fi-of-n--${dir > 0 ? 'sube' : 'baja'}${valor % 2}` : '';
  return (
    <div className="fi-of-item">
      <div className="fi-of-cab">
        <span className="fi-of-ico" aria-hidden="true"><Icono /></span>
        <span className="fi-of-tit"><b>{item.label}</b><small>{item.sub}</small></span>
        <ExplicaOferta clave={item.clave} label={item.label} n={valor} alDerecha={alDerecha} />
      </div>
      <div className="fi-of-paso" role="group" aria-label={item.label}>
        <button type="button" className="fi-of-btn" aria-label={`Una menos: ${item.label}`} disabled={valor <= 0}
          onClick={() => poner(valor - 1, -1)}><Minus /></button>
        <input className={`fi-of-n ${anim}`} type="number" inputMode="numeric"
          min={0} max={item.maximo} value={String(valor)} aria-label={`Cantidad: ${item.label}`}
          onChange={(e) => poner(Math.floor(Number(e.target.value) || 0), 0)} />
        <button type="button" className="fi-of-btn fi-of-btn--mas" aria-label={`Una más: ${item.label}`}
          disabled={valor >= item.maximo} onClick={() => poner(valor + 1, 1)}><Plus /></button>
      </div>
    </div>
  );
}

export default function PasoOfertaElite({ respuestas, onCambiar, onContinuar, onAnterior, onReiniciar, reducido }) {
  const oferta = ofertaElite(respuestas);
  const [conOtra, setConOtra] = useState(!!oferta.otro);
  const vacia = ofertaVacia(respuestas);
  const poner = (parche) => onCambiar({ oferta_elite: { ...(respuestas.oferta_elite || {}), ...parche } });
  const tap = reducido ? undefined : { scale: 0.97 };

  return (
    <>
      <h3 className="ln-t-h3">¿Qué le ofreciste?</h3>
      <div className="fi-of">
        {OFERTA_ITEMS.map((item, i) => (
          <Contador key={item.clave} item={item} valor={oferta[item.clave]}
            alDerecha={i === OFERTA_ITEMS.length - 1} onValor={(v) => poner({ [item.clave]: v })} />
        ))}
      </div>
      {conOtra ? (
        <label className="fi-of-otra">
          <small className="fi-pc-rotulo">Otra cosa</small>
          <textarea rows={2} autoFocus value={respuestas.oferta_elite?.otro || ''}
            placeholder="Lo que le ofreciste que no entra arriba"
            onChange={(e) => poner({ otro: e.target.value })} />
        </label>
      ) : (
        <button type="button" className="fi-of-sumar" onClick={() => setConOtra(true)}>
          <Plus aria-hidden="true" /> Sumar otra cosa
        </button>
      )}
      {vacia && (
        <p className="fi-pc-error" role="status"><AlertTriangle aria-hidden="true" /> Cargá al menos una cosa para seguir.</p>
      )}
      <div className="fi-botonera" style={{ marginTop: 'var(--space-6)' }}>
        <BotonesAtras onAnterior={onAnterior} onReiniciar={onReiniciar} reducido={reducido} />
        <motion.button type="button" className="btn btn--cta" disabled={vacia} whileTap={vacia ? undefined : tap}
          onClick={() => { if (!vacia) onContinuar(); }}>
          Continuar <ArrowRight />
        </motion.button>
      </div>
    </>
  );
}
