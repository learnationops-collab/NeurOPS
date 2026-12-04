import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { Segmented } from '../../../standard';
import { useEntrada, useProcesoCtx } from '../ProcesoContexto';
import Respuesta from './Respuesta';
import Texto from './Texto';

/**
 * Qué respondió, entre respuestas cerradas, y lo que abre cada una: `g` una guía (seguís), `s` qué decirle,
 * `q` una repregunta con su respuesta, `c` qué decirle y si entró. Elegir la misma otra vez la desmarca.
 * `marca` (opcional) es la frase a la que pertenece: elegir una respuesta la deja dicha. Cada opción puede traer su
 * `rotulo` y su `ph` (placeholder); elegirla pone el foco en lo que hay que anotar.
 */
export default function Ramas({ id, opciones, marca = null, clave = (v) => `${id}_${v}`, etiqueta = 'Qué responde' }) {
  const { st, a, texto } = useProcesoCtx();
  const entrada = useEntrada();
  const valor = st.c[id] || null;
  const elegida = opciones.find((o) => o.v === valor);
  const [recien, setRecien] = useState(null);
  const elegir = (v) => {
    setRecien(v);
    a.cambiar((p) => {
      const c = { ...p.c };
      if (c[id] === v) delete c[id]; else { c[id] = v; if (marca) c[marca] = c[marca] && c[marca] !== 'skip' ? c[marca] : 1; }
      return { ...p, c };
    });
  };
  return (
    <div className="pl-ramas">
      <Segmented size="sm" value={valor} label={etiqueta} options={opciones.map((o) => ({ value: o.v, label: o.label }))} onChange={elegir} />
      {elegida && (
        <motion.div key={elegida.v} className={`pl-rama${elegida.g ? ' pl-rama--guia' : ''}`} {...entrada()}>
          {elegida.g && <p className="pl-guia"><ArrowRight size={15} aria-hidden="true" />{elegida.g}</p>}
          {(elegida.s || elegida.c) && (
            <p className="pl-decile"><span className="pl-rotulo">Decile</span><Texto texto={texto(elegida.s || elegida.c)} /></p>
          )}
          {elegida.c && (
            <button type="button" className="pl-entro" aria-pressed={!!st.c[`${clave(elegida.v)}_ok`]}
              onClick={() => a.alternar(`${clave(elegida.v)}_ok`)}>
              <span className={`pl-tick${st.c[`${clave(elegida.v)}_ok`] ? ' pl-tick--on' : ''}`} aria-hidden="true">
                {st.c[`${clave(elegida.v)}_ok`] && <Check size={13} strokeWidth={3} />}
              </span>
              Entró
            </button>
          )}
          {elegida.q && (
            <>
              <p className="pl-decile">
                <span className="pl-rotulo">{elegida.rotulo || (elegida.opcional ? 'Preguntale · anotá solo si suma' : 'Preguntale')}</span>
                <Texto texto={texto(elegida.q)} />
              </p>
              <Respuesta clave={clave(elegida.v)} autoFocus={recien === elegida.v}
                placeholder={elegida.ph || (elegida.opcional ? 'Opcional: lo que te dijo, si suma' : 'Lo que responde')} />
            </>
          )}
        </motion.div>
      )}
    </div>
  );
}
