import React from 'react';
import { Sparkles } from 'lucide-react';
import { notasDeEtapa } from '../lector';
import { useProcesoCtx } from '../ProcesoContexto';
import Tarjeta from './Tarjeta';

/**
 * «Profundizar lo que ya dijo»: las notas del lector (palabras clave y Learnito) que conviene repreguntar en esta
 * etapa, una tarjeta cada una. Van arriba de la etapa o donde el guion las ancla (`{ t: 'sugs' }`).
 */
export default function Sugerencias({ etapa }) {
  const { st, d } = useProcesoCtx();
  const notas = notasDeEtapa(st, d.notas, etapa);
  if (!notas.length) return null;
  return (
    <div className="pl-sugs">
      <span className="pl-sugs-cab"><Sparkles size={14} aria-hidden="true" />Profundizar lo que ya dijo</span>
      {notas.map((x, i) => <Tarjeta key={x.id} nota={x} etapa={etapa} i={i} />)}
    </div>
  );
}
