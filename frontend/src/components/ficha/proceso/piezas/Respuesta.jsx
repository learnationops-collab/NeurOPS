import React, { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { Chip, Input, Segmented, TextArea } from '../../../standard';
import { CLAVES_OBJECION, OBJECIONES } from '../catalogos';
import { CLAVES_VARIAS, objSel, textoObjecion } from '../lector';
import { useProcesoCtx } from '../ProcesoContexto';
import { NUMEROS, clean, leerNumero, nrm, textoNumero } from '../texto';
import Clasificar from './Clasificar';

/** Marca o desmarca una objeción para trabajar (etapa 5). */
export const alternarObjecion = (a, k) => a.cambiar((p) => {
  const sel = objSel(p);
  const nueva = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k];
  const f = { ...p.f, obj_sel: nueva.join('|') };
  f.objecion = textoObjecion({ ...p, f });
  if (!f.obj_sel) { delete f.obj_sel; delete f.objecion; }
  return { ...p, f };
});

/** «Posible objeción»: lo que escribió suena a una objeción; un toque la marca para trabajar. */
function PosibleObjecion({ valor }) {
  const { st, a } = useProcesoCtx();
  const t = nrm(valor);
  const ks = t ? CLAVES_OBJECION.filter((k) => OBJECIONES[k].re.test(t)) : [];
  if (!ks.length) return null;
  const sel = objSel(st);
  return (
    <div className="pl-fila pl-fila--obj">
      <span className="pl-rotulo pl-rotulo--obj">Posible objeción</span>
      {ks.map((k) => (
        <Chip key={k} as="button" type="button" subtle={!sel.includes(k)} color="#FFB547" aria-pressed={sel.includes(k)}
          icon={sel.includes(k) ? <Check size={13} /> : <Plus size={13} />} onClick={() => alternarObjecion(a, k)}>
          {OBJECIONES[k].l}{sel.includes(k) ? ' · marcada' : ''}
        </Chip>
      ))}
    </div>
  );
}

/** Chips que completan la respuesta con lo que ya nombró («Completar con»). */
function Completar({ clave, valor, onCambio }) {
  const { st, d } = useProcesoCtx();
  const ops = [];
  if (clave === 'problema') d.probs.forEach((x) => ops.push(x.p));
  if (clave === 'a_complemento' && st.f.puntaje_origen === 'Q-banks') ops.push('hace Q-banks');
  if (!ops.length) return null;
  const actual = nrm(valor);
  return (
    <div className="pl-fila">
      <span className="pl-rotulo">Completar con</span>
      {[...new Set(ops)].map((v) => {
        const on = actual.includes(nrm(v));
        return (
          <Chip key={v} as="button" type="button" subtle={!on} aria-pressed={on} icon={on ? <Check size={13} /> : <Plus size={13} />}
            onClick={() => { if (on) return; const cur = String(valor || '').trim().replace(/[.\s]+$/, ''); onCambio(cur ? `${cur}, ${v}` : v.charAt(0).toUpperCase() + v.slice(1)); }}>
            {v}
          </Chip>
        );
      })}
    </div>
  );
}

// Las respuestas de las tarjetas y de los reframes no se vuelven a leer como objeción (ya están en ese flujo).
const SIN_EXTRAS = /^(rfa_|nqa_)/;

/**
 * La respuesta escrita de una frase: crece sola, ofrece completar, separa las respuestas con varias cosas
 * (individual o para otros) y avisa si suena a objeción.
 */
export default function Respuesta({ id = null, clave, placeholder = 'Escribí su respuesta', etiqueta = 'Respuesta', autoFocus = false }) {
  const { st, a } = useProcesoCtx();
  const valor = st.f[clave] || '';
  const cambiar = (v) => a.responder(id, clave, v);
  const extras = !SIN_EXTRAS.test(clave);
  return (
    <div className="pl-resp" data-clave={clave}>
      <TextArea className="pl-area" value={valor} placeholder={placeholder} aria-label={etiqueta} rows={1}
        autoFocus={autoFocus} onChange={(e) => cambiar(e.target.value)} />
      {extras && <Completar clave={clave} valor={valor} onCambio={cambiar} />}
      {CLAVES_VARIAS.includes(clave) && <Clasificar valor={valor} />}
      {extras && <PosibleObjecion valor={valor} />}
    </div>
  );
}

/** Atajos de una duración con lo que ya se sabe: desde que se recibió, desde el primer intento. */
function atajosDuracion(st, clave) {
  const out = [];
  if (st.c.yint === 'Y' && ['tiempo', 'tiempo_prob', 'tiempo_sol'].includes(clave)) out.push('desde el primer intento');
  if (clean(st.f.graduado) && ['tiempo', 'tiempo_prob'].includes(clave)) out.push(`desde que se recibió, hace ${clean(st.f.graduado)}`);
  return out;
}

/** Una cantidad con su unidad: «2 años», «3 horas por día». Chips rápidos y, en las duraciones, un detalle. */
export function Duracion({ id = null, clave, tipo = 'dur' }) {
  const { st, a } = useProcesoCtx();
  const K = NUMEROS[tipo];
  const valor = st.f[clave] || '';
  const leido = leerNumero(valor, tipo);
  const [unidad, setUnidad] = useState(leido?.u || K.d);
  const u = leido?.u || unidad;
  const poner = (v) => a.responder(id, clave, v);
  const rapidos = [...atajosDuracion(st, clave), ...K.q.map(([n, uu]) => textoNumero(n, uu, tipo))];
  return (
    <div className="pl-dur" data-clave={clave}>
      <div className="pl-fila">
        <Input variant="number" type="number" inputMode="numeric" min={0} max={K.max} placeholder="—" aria-label="Cantidad"
          value={leido ? leido.n : ''}
          onChange={(e) => { const n = parseInt(e.target.value, 10); poner(Number.isNaN(n) ? '' : textoNumero(Math.max(0, Math.min(K.max, n)), u, tipo)); }} />
        {K.u.length > 1 ? (
          <Segmented size="sm" value={u} label="Unidad" options={K.u.map((x) => ({ value: x[0], label: x[2] }))}
            onChange={(v) => { setUnidad(v); if (leido) poner(textoNumero(leido.n, v, tipo)); }} />
        ) : <span className="pl-unidad">{K.u[0][2]}</span>}
      </div>
      <div className="pl-fila">
        {rapidos.map((t) => (
          <Chip key={t} as="button" type="button" subtle={valor !== t} aria-pressed={valor === t} onClick={() => poner(valor === t ? '' : t)}>{t}</Chip>
        ))}
      </div>
      {tipo === 'dur' && (
        <Input className="pl-detalle" value={st.f[`${clave}_x`] || ''} maxLength={90} placeholder="+ Detalle opcional · ej.: desde que reprobaste el examen"
          aria-label="Detalle opcional" onChange={(e) => a.anotar(`${clave}_x`, e.target.value)} />
      )}
    </div>
  );
}

/** Un porcentaje: número y barra, sincronizados. */
export function Porcentaje({ id = null, clave, etiqueta }) {
  const { st, a } = useProcesoCtx();
  const n = parseFloat(st.f[clave]);
  const v = Number.isNaN(n) ? '' : String(Math.round(n));
  const poner = (x) => {
    const limpio = x === '' ? '' : String(Math.max(0, Math.min(100, Math.round(+x))));
    a.responder(id, clave, limpio);
  };
  return (
    <div className={`pl-pct${v === '' ? ' pl-pct--vacio' : ''}`} data-clave={clave}>
      <div className="pl-fila">
        <Input variant="number" type="number" inputMode="numeric" min={0} max={100} placeholder="—" aria-label={etiqueta}
          value={v} onChange={(e) => poner(e.target.value)} />
        <span className="pl-unidad">%</span>
      </div>
      <input type="range" className="pl-rango" min={0} max={100} step={1} value={v || 0} aria-label={`${etiqueta}, barra`}
        style={{ '--v': `${v || 0}%` }} onChange={(e) => poner(e.target.value)} />
      <span className="pl-escala" aria-hidden="true"><span>0</span><span>50</span><span>100</span></span>
    </div>
  );
}
