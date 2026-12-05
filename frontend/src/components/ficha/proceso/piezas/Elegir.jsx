import React from 'react';
import { Chip } from '../../../standard';
import { useProcesoCtx } from '../ProcesoContexto';

/** La fila «Elegí qué nombrar»: qué de lo que dijo entra en la frase. Se recuerda en `pk_<id>`. */
export default function Elegir({ id, rotulo, cands, sel }) {
  const { a } = useProcesoCtx();
  const alternar = (v) => {
    const nueva = sel.includes(v) ? sel.filter((x) => x !== v) : [...sel, v];
    a.cambiar((p) => ({ ...p, f: { ...p.f, [`pk_${id}`]: nueva.join('|') } }));
  };
  return (
    <div className="pl-fila pl-elegir" role="group" aria-label={rotulo}>
      <span className="pl-rotulo">{rotulo}</span>
      {cands.map((c) => (
        <Chip key={c} as="button" type="button" subtle={!sel.includes(c)} aria-pressed={sel.includes(c)} onClick={() => alternar(c)}>{c}</Chip>
      ))}
    </div>
  );
}
