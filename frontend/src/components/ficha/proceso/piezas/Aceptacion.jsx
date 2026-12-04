import React from 'react';
import { Chip, Segmented, TextArea } from '../../../standard';
import { CLAVES_OBJECION, OBJECIONES } from '../catalogos';
import { intentosAceptacion, lista } from '../lector';
import { useProcesoCtx } from '../ProcesoContexto';

const PIDE = /¿no\?|¿cierto\?|¿creés que|o todavía no estás en ese punto|¿Estás en ese punto o todavía no\?/i;
const NO_PIDE = /Me dijiste que venís con|¿me explico\?|filtro de agua/;

/** Las frases de cierre de las etapas 6 a 10 («¿no?», «¿cierto?») preguntan si entró. */
export const pideAceptacion = (etapa, texto) => {
  const n = Number(etapa);
  return n >= 6 && n <= 10 && PIDE.test(texto) && !NO_PIDE.test(texto);
};

/**
 * «¿Entró?»: si el lead aceptó la frase al primer intento, después de reformular o no. Con «No entró» se marca la
 * objeción que puso y se abre otro intento. Alimenta el termómetro de «Lo central».
 */
export default function Aceptacion({ id }) {
  const { st, a } = useProcesoCtx();
  const intentos = intentosAceptacion(st, id);
  const poner = (i, v) => a.cambiar((p) => {
    let arr = intentosAceptacion(p, id);
    arr = arr[i] === v ? arr.slice(0, i) : [...arr.slice(0, i), v];
    const f = { ...p.f, [`acc_${id}`]: arr.join(',') };
    if (!arr.length) delete f[`acc_${id}`];
    return { ...p, f, c: arr.length ? { ...p.c, [id]: p.c[id] || 1 } : p.c };
  });
  const objecion = (i, k) => a.cambiar((p) => {
    const clave = `aco_${id}_${i}`;
    const sel = lista(p.f[clave]);
    return { ...p, f: { ...p.f, [clave]: (sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k]).join('|') } };
  });

  const filas = [];
  for (let i = 0; i <= intentos.length && i < 6; i += 1) {
    if (i > 0 && intentos[i - 1] !== 'N') break;
    const ops = [{ value: 'Y', label: 'Entró' }, { value: 'N', label: 'No entró' }, ...(i >= 1 ? [{ value: 'P', label: 'Pasar a la siguiente' }] : [])];
    filas.push(
      <div key={i} className="pl-acc">
        <span className="pl-rotulo">{i ? `Intento ${i + 1}` : '¿Entró?'}</span>
        <Segmented size="sm" value={intentos[i] || null} options={ops} label={i ? `Intento ${i + 1}` : '¿Entró?'} onChange={(v) => poner(i, v)} />
        {intentos[i] === 'N' && (
          <div className="pl-acc-obj">
            <div className="pl-fila">
              {[...CLAVES_OBJECION, 'otra'].map((k) => {
                const on = lista(st.f[`aco_${id}_${i}`]).includes(k);
                return <Chip key={k} as="button" type="button" subtle={!on} aria-pressed={on} color="#FFB547" onClick={() => objecion(i, k)}>{k === 'otra' ? 'Otra' : OBJECIONES[k].l}</Chip>;
              })}
            </div>
            <TextArea className="pl-area" rows={1} value={st.f[`acn_${id}_${i + 1}`] || ''} placeholder="Qué te dijo y cómo lo reformulaste"
              aria-label="Nota del intento" onChange={(e) => a.anotar(`acn_${id}_${i + 1}`, e.target.value)} />
          </div>
        )}
      </div>,
    );
  }
  const ultimo = intentos[intentos.length - 1];
  return <div className={`pl-accs${ultimo === 'Y' ? ' pl-accs--si' : ultimo ? ' pl-accs--no' : ''}`}>{filas}</div>;
}
