import React from 'react';
import { motion } from 'framer-motion';
import { Segmented } from '../../../standard';
import { FRASES, elegidos } from '../frasesDinamicas';
import { alegriasConClase } from '../lector';
import { useEntrada, useProcesoCtx } from '../ProcesoContexto';
import { hash } from '../texto';
import Frase from './Frase';
import Texto from './Texto';

// Casos que son uno u otro: se elige con un selector y se ve solo el elegido.
const EXCLUYENTES = [['No se abrió', 'Se abrió'], ['Sí corto', 'Sí con convicción'], ['Individual', 'Para otros']];
const esPregunta = (col) => col === 'Hacés' || col === 'Preguntás';
const sinEtiquetas = (t) => t.replace(/<[^>]+>/g, '').replace(/\(.*?\)/g, '').trim();

/** La condición del caso: lo que pasa y, entre paréntesis en el guion, el ejemplo («mejorar mi estudio»). */
function Condicion({ texto }) {
  const m = texto.match(/^([\s\S]*?)\s*\(([\s\S]+)\)\s*$/);
  // Las condiciones son texto fijo del guion (`guion.js`), con <i> para la cita: no viene de ningún usuario.
  return (
    <span className="pl-cond">
      <span dangerouslySetInnerHTML={{ __html: m ? m[1] : texto }} />
      {m && <span className="pl-cond-ej" dangerouslySetInnerHTML={{ __html: m[2] }} />}
    </span>
  );
}

/** Lo que se hace en el caso: una pregunta para tildar (con su respuesta) o una indicación. */
function Celda({ col, celda, varias, etapa }) {
  const { d, texto } = useProcesoCtx();
  const base = typeof celda === 'string' ? celda : celda.texto;
  const din = typeof celda === 'string' ? null : celda.din;
  const armada = din ? FRASES[din](d) : { texto: base };
  if (esPregunta(col) && base.includes('?')) {
    const id = `o_${hash(base)}`;
    return <Frase id={id} texto={texto(armada.texto)} clave={`c_${id}`} etapa={etapa} elegir={armada.elegir} cuenta={false} />;
  }
  return (
    <p className="pl-indica">
      {varias && <span className="pl-rotulo">{col}</span>}
      <Texto texto={texto(armada.texto)} />
    </p>
  );
}

/** Etapa 8: si lo que eligió de placer futuro es para otros (marcado en «Individual / Para otros»), se sugiere ese caso. */
function casoSugerido(st, ctx, rotulos) {
  if (!rotulos.includes('Para otros') || !rotulos.includes('Individual')) return null;
  const todas = alegriasConClase(st, ctx, 6);
  if (!todas.length) return null;
  const sel = elegidos(st, 'pf1', todas.map((x) => x.v), todas.slice(0, 1).map((x) => x.v));
  return todas.some((x) => sel.includes(x.v) && x.clase === 'otros') ? 'Para otros' : 'Individual';
}

/**
 * «Si pasa X, hacés Y». Cada caso tiene su Sí/No: el Sí abre lo que se hace. Si los casos son excluyentes (se abrió
 * o no), se elige uno con un selector.
 */
export default function Casos({ pieza, etapa }) {
  const { st, ctx, a } = useProcesoCtx();
  const entrada = useEntrada();
  const { columnas, filas } = pieza;
  const ids = filas.map((f) => `y_${etapa}_${hash(f[0])}`);
  const rotulos = filas.map((f) => sinEtiquetas(f[0]));
  const excluyente = EXCLUYENTES.some((g) => g.length === rotulos.length && g.every((l) => rotulos.includes(l)));
  // «No identifica problemas» no aplica si ya nombró su cuello de botella.
  const visible = (f) => !(/No identifica problemas/.test(f[0]) && String(st.f.problema || '').trim());
  const varias = columnas.length > 2;

  if (excluyente) {
    const elegido = ids.findIndex((id) => st.c[id] === 'Y');
    const sugerido = elegido < 0 ? casoSugerido(st, ctx, rotulos) : null;
    const elegir = (i) => a.cambiar((p) => {
      const c = { ...p.c };
      const ya = c[ids[i]] === 'Y';
      ids.forEach((id) => delete c[id]);
      if (!ya) c[ids[i]] = 'Y';
      return { ...p, c };
    });
    return (
      <div className="pl-casos pl-casos--x">
        <div className="pl-fila">
          <span className="pl-rotulo">{columnas[0].replace(/^Si\b/, '').trim() || 'Qué pasó'}</span>
          <Segmented size="sm" value={elegido >= 0 ? elegido : null} label="Qué pasó"
            options={rotulos.map((l, i) => ({ value: i, label: l }))} onChange={elegir} />
          {sugerido && <span className="pl-origen" data-tip="Sale de lo que marcaste como individual o para otros">Sugerido: {sugerido}</span>}
        </div>
        {elegido >= 0 && (
          <motion.div key={elegido} className="pl-caso-cuerpo" {...entrada()}>
            {filas[elegido].slice(1).map((celda, j) => (
              <Celda key={j} col={columnas[j + 1]} celda={celda} varias={varias} etapa={etapa} />
            ))}
          </motion.div>
        )}
      </div>
    );
  }

  return (
    <div className="pl-casos">
      {filas.map((f, i) => (visible(f) ? (
        <div key={ids[i]} className={`pl-caso${st.c[ids[i]] === 'Y' ? ' pl-caso--si' : ''}${st.c[ids[i]] === 'N' ? ' pl-caso--no' : ''}`}>
          <div className="pl-caso-cab">
            <span className="pl-caso-si">Si</span>
            <Condicion texto={f[0]} />
            <Segmented size="sm" value={st.c[ids[i]] || null} label="¿Se dio este caso?"
              options={[{ value: 'Y', label: 'Sí' }, { value: 'N', label: 'No' }]}
              onChange={(v) => a.alternar(ids[i], v)} />
          </div>
          {st.c[ids[i]] === 'Y' && (
            <motion.div className="pl-caso-cuerpo" {...entrada()}>
              {f.slice(1).map((celda, j) => (
                <Celda key={j} col={columnas[j + 1]} celda={celda} varias={varias} etapa={etapa} />
              ))}
            </motion.div>
          )}
        </div>
      ) : null))}
    </div>
  );
}
