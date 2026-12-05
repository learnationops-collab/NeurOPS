import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Plus, Search, X } from 'lucide-react';
import { Chip, InputGroup, LinkButton } from '../../../standard';
import { ESPECIALIDADES } from '../catalogos';
import { lista } from '../lector';
import { useEntrada, useProcesoCtx } from '../ProcesoContexto';
import { nrm } from '../texto';
import Frase from './Frase';

/** Deja las especialidades elegidas y lo que se deriva: la elegida (si es una) y el texto del hueco. */
const conEspecialidades = (p, arr) => {
  const f = { ...p.f, esp_sel: arr.join('|') };
  const c = { ...p.c };
  if (!arr.includes(f.esp_elegida)) f.esp_elegida = '';
  if (arr.length === 1) [f.esp_elegida] = arr;
  f.especialidad = f.esp_elegida || arr.join(', ');
  if (arr.length) c.qesp = c.qesp || 1; else delete c.qesp;
  if (arr.length > 1 && f.esp_elegida) c.qesp2 = c.qesp2 || 1; else delete c.qesp2;
  return { ...p, f, c };
};

/** Etapa 2: ¿a qué especialidad? Varias se pueden marcar; con más de una, cuál elegiría y por qué. */
export default function PiezaEspecialidad() {
  const { st, a } = useProcesoCtx();
  const entrada = useEntrada();
  const [abierto, setAbierto] = useState(false);
  const [buscar, setBuscar] = useState('');
  const sel = lista(st.f.esp_sel);
  const poner = (arr) => a.cambiar((p) => conEspecialidades(p, arr));
  const alternar = (v) => poner(sel.includes(v) ? sel.filter((x) => x !== v) : [...sel, v]);
  const q = nrm(buscar.trim());
  const items = ESPECIALIDADES.filter((t) => !q || nrm(t).includes(q));
  const nueva = buscar.trim() && !ESPECIALIDADES.some((t) => nrm(t) === q) ? buscar.trim().replace(/\|/g, '') : null;

  return (
    <>
      <Frase id="qesp" texto="¿A qué especialidad?" etapa="2">
        <div className="pl-fila" data-clave="especialidad">
          {sel.map((t) => (
            <Chip key={t} color="#FF3FA4" icon={null}>
              {t}
              <button type="button" className="pl-chip-x" aria-label={`Quitar ${t}`} onClick={() => alternar(t)}><X size={12} /></button>
            </Chip>
          ))}
          <LinkButton icon={<Plus size={14} />} aria-expanded={abierto} onClick={() => { setAbierto((v) => !v); setBuscar(''); }}>
            {sel.length ? 'Agregar otra' : 'Elegir especialidad'}
          </LinkButton>
        </div>
        {abierto && (
          <motion.div className="pl-buscador" {...entrada()}>
            <InputGroup prefix={<Search size={15} />}>
              <input type="search" value={buscar} autoFocus placeholder="Buscar especialidad" aria-label="Buscar especialidad"
                onChange={(e) => setBuscar(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setAbierto(false); }} />
            </InputGroup>
            <ul className="pl-lista">
              {items.map((t) => (
                <li key={t}>
                  <button type="button" aria-pressed={sel.includes(t)} onClick={() => alternar(t)}>
                    <span className="pl-check" aria-hidden="true">{sel.includes(t) && <Check size={13} />}</span>{t}
                  </button>
                </li>
              ))}
              {nueva && (
                <li><button type="button" onClick={() => { alternar(nueva); setBuscar(''); }}><Plus size={13} aria-hidden="true" />Agregar {nueva}</button></li>
              )}
            </ul>
          </motion.div>
        )}
      </Frase>
      {sel.length > 1 && (
        <motion.div {...entrada()}>
          <Frase id="qesp2" texto="Si tuvieras que elegir una sola, ¿cuál sería?" etapa="2">
            <div className="pl-fila" role="group" aria-label="Elegida">
              {sel.map((t) => (
                <Chip key={t} as="button" type="button" subtle={st.f.esp_elegida !== t} aria-pressed={st.f.esp_elegida === t}
                  onClick={() => a.cambiar((p) => conEspecialidades({ ...p, f: { ...p.f, esp_elegida: p.f.esp_elegida === t ? '' : t } }, sel))}>{t}</Chip>
              ))}
            </div>
          </Frase>
          <Frase id="qesp3" texto="¿Por qué esa y no las otras?" clave="esp_porque" etapa="2" />
        </motion.div>
      )}
    </>
  );
}
