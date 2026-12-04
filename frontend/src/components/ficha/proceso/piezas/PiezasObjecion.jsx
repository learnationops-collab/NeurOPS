import React from 'react';
import { motion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import { Chip, Input, Segmented } from '../../../standard';
import { AYUDAS, CLAVES_OBJECION, OBJECIONES, RESPUESTAS_REFRAME } from '../catalogos';
import { FRASES, textoReframe } from '../frasesDinamicas';
import { ayudasConocidas, ayudasTodas, cuentaObjeciones, lista, objSel, textoObjecion } from '../lector';
import { useEntrada, useProcesoCtx } from '../ProcesoContexto';
import { joinY } from '../texto';
import Frase from './Frase';
import Ramas from './Ramas';
import { alternarObjecion } from './Respuesta';

/** Deja `f.ayuda` (el hueco [academia] y la validación) al día con lo que marcó. */
const conAyuda = (p, ctx, f) => {
  const nuevo = { ...p, f };
  return { ...nuevo, f: { ...f, ayuda: joinY(ayudasTodas(nuevo, ctx)) } };
};

/** Etapa 5 · Ayuda previa: ¿buscó ayuda? Sí abre qué usó y qué le faltó; No abre qué lo frenó y qué cambió. */
export function PiezaAyuda() {
  const { st, ctx, d, a, texto } = useProcesoCtx();
  const entrada = useEntrada();
  const y = st.c.yayu || null;
  const conocidas = ayudasConocidas(st, ctx);
  const usadas = lista(st.f.ayuda_usado);
  const alternarUso = (l) => a.cambiar((p) => {
    const sel = lista(p.f.ayuda_usado);
    const nueva = sel.includes(l) ? sel.filter((x) => x !== l) : [...sel, l];
    return conAyuda(p, ctx, { ...p.f, ayuda_usado: nueva.join('|') });
  });
  return (
    <>
      <Frase id="qayu" etapa="5" texto={texto(FRASES.ayuda(d).texto)}>
        <Segmented size="sm" value={y} label="¿Buscó ayuda?" options={[{ value: 'Y', label: 'Sí' }, { value: 'N', label: 'No' }]}
          onChange={(v) => a.cambiar((p) => {
            const c = { ...p.c };
            if (c.yayu === v) delete c.yayu; else { c.yayu = v; c.qayu = c.qayu && c.qayu !== 'skip' ? c.qayu : 1; }
            return { ...p, c };
          })} />
      </Frase>
      {y === 'Y' && (
        <motion.div {...entrada()}>
          <div className="pl-fila" role="group" aria-label="Qué usó">
            <span className="pl-rotulo">Qué usó</span>
            {AYUDAS.filter(([l]) => !conocidas.includes(l)).map(([l]) => (
              <Chip key={l} as="button" type="button" subtle={!usadas.includes(l)} aria-pressed={usadas.includes(l)}
                onClick={() => alternarUso(l)}>{l}</Chip>
            ))}
            {usadas.includes('Otro') && (
              <Input className="pl-otro" value={st.f.ayuda_otro || ''} maxLength={60} placeholder="¿Cuál?" aria-label="Otro recurso" autoFocus
                onChange={(e) => a.cambiar((p) => conAyuda(p, ctx, { ...p.f, ayuda_otro: e.target.value }))} />
            )}
          </div>
          <Frase id="qayuf" etapa="5" clave="ayuda_falta" placeholder="Lo que le faltó, en sus palabras" texto={texto(FRASES.ayudaFalta(d).texto)} />
        </motion.div>
      )}
      {y === 'N' && (
        <motion.div {...entrada()}>
          <Frase id="qayun" etapa="5" clave="ayuda_freno" placeholder="Lo que lo frenó, en sus palabras"
            texto="No te lo pregunto para juzgarte, sino para entender cómo pensás: ¿qué te frenó de buscarla antes?" />
          {String(st.f.ayuda_freno || '').trim() && (
            <Frase id="qcamb" etapa="5" clave="ayuda_cambio" texto={texto(FRASES.ayudaCambio(d).texto)} />
          )}
        </motion.div>
      )}
    </>
  );
}

/** Etapa 5 · Las objeciones para trabajar: las que más salieron primero; con número, cuántas veces apareció. */
export function PiezaObjeciones() {
  const { st, ctx, a } = useProcesoCtx();
  const cuenta = cuentaObjeciones(st, ctx);
  const sel = objSel(st);
  const orden = [...CLAVES_OBJECION].sort((x, y) => cuenta[y] - cuenta[x]);
  return (
    <div className="pl-objeciones">
      <span className="pl-rotulo">Objeciones para trabajar</span>
      <div className="pl-fila" role="group" aria-label="Objeciones">
        {[...orden, 'otra'].map((k) => {
          const on = sel.includes(k);
          return (
            <Chip key={k} as="button" type="button" subtle={!on} color="#FFB547" aria-pressed={on}
              icon={on ? <Check size={13} /> : <Plus size={13} />} onClick={() => alternarObjecion(a, k)}
              data-tip={cuenta[k] ? `Salió ${cuenta[k] === 1 ? 'una vez' : `${cuenta[k]} veces`}` : undefined}>
              {k === 'otra' ? 'Otra' : OBJECIONES[k].l}
              {cuenta[k] > 0 && <span className="pl-cuenta">{cuenta[k]}</span>}
            </Chip>
          );
        })}
        {sel.includes('otra') && (
          <Input className="pl-otro" value={st.f.objecion_otra || ''} maxLength={60} placeholder="¿Cuál?" aria-label="Otra objeción" autoFocus
            onChange={(e) => a.cambiar((p) => {
              const f = { ...p.f, objecion_otra: e.target.value };
              return { ...p, f: { ...f, objecion: textoObjecion({ ...p, f }) } };
            })} />
        )}
      </div>
    </div>
  );
}

const VIGENTE = [
  { v: 'si', label: 'Sí, todavía', g: 'Sigue vigente: pasá al paso 3, el reframe.' },
  { v: 'no', label: 'No, ahora es distinto', q: '¿Y qué cambió?' },
  { v: 'ext', label: 'Algo externo', q: 'Ok, pero más allá de eso, ¿qué cambió en vos? ¿Qué tenés distinto hoy, comparado con hace [tiempo]?' },
];

/** Etapa 5 · Debilitar la objeción, paso 2: ¿sigue vigente? */
export function SigueVigente() {
  const { d, texto } = useProcesoCtx();
  return (
    <Frase id="qsv" etapa="5" texto={texto(FRASES.vigente(d).texto)}>
      <Ramas id="sv" opciones={VIGENTE} marca="qsv" clave={(v) => (v === 'no' ? 'sv_cambio' : `sv_${v}`)} />
    </Frase>
  );
}

/** Etapa 5 · Debilitar la objeción, paso 3: el reframe de cada objeción marcada, parte por parte. */
export function Reframes() {
  const { st, d, texto } = useProcesoCtx();
  const entrada = useEntrada();
  const sel = objSel(st);
  return (
    <div className="pl-reframes">
      <p className="pl-nota">Una sola vez y corto. El resto se trabaja en las etapas que siguen.</p>
      {sel.filter((k) => OBJECIONES[k]).map((k, n) => (
        <motion.div key={k} className="pl-reframe" {...entrada(n)}>
          <div className="pl-fila">
            <Chip color="#FFB547">{OBJECIONES[k].l}</Chip>
            <span className="pl-origen">{OBJECIONES[k].src}</span>
          </div>
          {OBJECIONES[k].parts.map((parte, i) => {
            const id = `rf_${k}_${i}`;
            const yn = RESPUESTAS_REFRAME[`${k}_${i}`];
            const t = texto(textoReframe(d, k, i, parte));
            if (!yn) return <Frase key={id} id={id} etapa="5" clave={`rfa_${k}_${i}`} texto={t} />;
            return (
              <Frase key={id} id={id} etapa="5" texto={t}>
                <Ramas id={`ryn_${k}_${i}`} opciones={yn} marca={id} clave={(v) => `rfa_${k}_${i}_${v.toLowerCase()}`} />
              </Frase>
            );
          })}
        </motion.div>
      ))}
      {sel.includes('otra') && (
        <p className="pl-nota">Para una objeción nueva no hay reframe guardado: usá Aclarar y ¿Sigue vigente?, y anotá lo que responde.</p>
      )}
    </div>
  );
}
