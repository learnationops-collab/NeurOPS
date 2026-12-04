import React from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { Chip } from '../../../standard';
import { COLOR_NOTA, TIPO_NOTA } from '../catalogos';
import { deDonde } from '../lector';
import { useEntrada, useProcesoCtx } from '../ProcesoContexto';
import { hash } from '../texto';
import Frase from './Frase';

/**
 * «Profundizar lo que ya dijo»: las notas del lector (palabras clave y Learnito) que conviene repreguntar en esta
 * etapa, con su cita y sus preguntas. Cada pregunta se tilda y guarda respuesta como cualquier frase; la nota se
 * descarta con la X (queda en `st.nd`).
 */
export default function Sugerencias({ etapa }) {
  const { d, a } = useProcesoCtx();
  const entrada = useEntrada();
  const notas = d.notas.filter((x) => String(x.e) === etapa && ((x.qs && x.qs.length) || x.q));
  if (!notas.length) return null;
  return (
    <div className="pl-sugs">
      {notas.map((x, i) => {
        const preguntas = (x.qs && x.qs.length ? x.qs : [x.q]).map((q) => q.replace(/^!/, ''));
        const h = hash(x.id);
        return (
          <motion.div key={x.id} className="pl-sug" style={{ '--pl-c': COLOR_NOTA[x.t] || COLOR_NOTA.dato }} {...entrada(i)}>
            <div className="pl-sug-cab">
              <Chip color={COLOR_NOTA[x.t] || COLOR_NOTA.dato} subtle>{TIPO_NOTA[x.t] || 'Dato'} · {x.l}</Chip>
              <span className="pl-origen">{deDonde(x)}</span>
              <button type="button" className="pl-saltear" aria-label="Descartar" data-tip="Descartar|No aplica a este lead"
                onClick={() => a.cambiar((p) => ({ ...p, nd: { ...(p.nd || {}), [x.id]: 1 } }))}><X size={14} /></button>
            </div>
            {x.x && <p className="pl-cita">«{x.x}»</p>}
            {preguntas.slice(0, 3).map((q, j) => (
              <Frase key={q} id={`nq_${h}_${j}`} etapa={etapa} clave={`nqa_${h}${j}_${etapa}`} texto={q} cuenta={false} />
            ))}
          </motion.div>
        );
      })}
    </div>
  );
}
