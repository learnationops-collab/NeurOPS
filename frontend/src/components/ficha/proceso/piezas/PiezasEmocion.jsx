import React from 'react';
import { motion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import { Chip, TextArea } from '../../../standard';
import { preguntaMotor, preguntaOrigen } from '../frasesDinamicas';
import { VALIDACIONES_GENERALES, capaDe, focoEmocional, itemsEmocionales, sugerenciasValidacion } from '../lector';
import { useEntrada, useProcesoCtx } from '../ProcesoContexto';
import { hash, nrm } from '../texto';
import Frase from './Frase';

/** Etapa 3 · Frase 3: la validación, armada con lo que ya dijo (cada sugerencia se suma o se quita con un toque). */
export function PiezaValidacion() {
  const { st, ctx, a, texto } = useProcesoCtx();
  const valor = String(st.f.validacion || '');
  const partes = valor.split(/\s+y\s+|,\s*/).map((x) => x.trim()).filter(Boolean);
  const sugeridas = sugerenciasValidacion(st, ctx);
  const alternar = (s) => {
    const ya = partes.some((x) => nrm(x) === nrm(s));
    const nuevas = ya ? partes.filter((x) => nrm(x) !== nrm(s)) : [...partes, s];
    a.cambiar((p) => ({ ...p, f: { ...p.f, validacion: nuevas.join(' y ') }, c: { ...p.c, qvalid: nuevas.length ? (p.c.qvalid || 1) : p.c.qvalid } }));
  };
  const chip = (s) => {
    const on = partes.some((x) => nrm(x) === nrm(s));
    return (
      <Chip key={s} as="button" type="button" subtle={!on} aria-pressed={on} icon={on ? <Check size={13} /> : <Plus size={13} />}
        onClick={() => alternar(s)}>{s}</Chip>
    );
  };
  return (
    <Frase id="qvalid" etapa="3" texto={texto('Por lo que me contaste, [validación], así que estoy seguro de que lo tenés claro.')}>
      <TextArea value={valor} rows={1} placeholder="Armá la validación o tocá una sugerencia" aria-label="Validación"
        onChange={(e) => a.anotar('validacion', e.target.value)} />
      {sugeridas.length > 0 && <div className="pl-fila"><span className="pl-rotulo">Con lo que ya dijo</span>{sugeridas.map(chip)}</div>}
      <div className="pl-fila"><span className="pl-rotulo">Para adaptar</span>{VALIDACIONES_GENERALES.map(chip)}</div>
    </Frase>
  );
}

const CAPAS = [null, ['Profesional', 'Aclarar'], ['Personal, de cualquiera', 'Concretar'], ['Propia, con escena', 'Motor']];
const RECHAZO = /no quiero|no me gusta|cansad|harto|no me veo|para siempre|no aguanto|a las corridas|podrid|sin tiempo|no doy mas/;

/** Etapa 3 · Bajar capas: en qué capa está lo último que dijo y qué preguntar después. Con varias cosas, cuál bajar. */
export function PiezaCapa() {
  const { st, a } = useProcesoCtx();
  const entrada = useEntrada();
  const items = itemsEmocionales(st);
  const foco = focoEmocional(st);
  let ultima = '';
  ['emocional', 'a_aclarar', 'a_concretar', 'a_origen', 'a_motor'].forEach((k) => {
    const v = String(st.f[k] || '').trim();
    if (v) ultima = k === 'emocional' ? (foco || v) : v;
  });
  const capa = capaDe(ultima);
  const sigue = !capa ? '' : capa === 3 ? 'Motor' : RECHAZO.test(nrm(ultima)) ? 'Origen' : CAPAS[capa][1];
  return (
    <div className="pl-capa" data-capa={capa}>
      {items.length > 1 && (
        <div className="pl-capa-items" role="group" aria-label="Cuál bajar">
          {items.map((x, i) => (
            <motion.button key={x} type="button" className="pl-capa-item" aria-pressed={x === foco} {...entrada(i)}
              onClick={() => a.anotar('emo_foco', String(i))}>
              <span className="pl-capa-tx">«{x}»</span>
              <span className="pl-capa-m" data-c={capaDe(x)} aria-hidden="true"><i /><i /><i /></span>
            </motion.button>
          ))}
        </div>
      )}
      <div className="pl-capa-lectura">
        <span className="pl-capa-m pl-capa-m--grande" data-c={capa} role="img" aria-label={capa ? `Capa ${capa}` : 'Sin leer'}><i /><i /><i /></span>
        <span className="pl-capa-n">{capa ? `Capa ${capa} · ${CAPAS[capa][0]}` : 'Cuando responda, acá ves en qué capa está'}</span>
        {sigue && <Chip color="#2EE6C8" subtle>{capa === 3 ? 'Llegaste · sigue Motor' : `Sigue ${sigue}`}</Chip>}
      </div>
    </div>
  );
}

/** Etapa 3 · Origen o Motor: la pregunta armada con lo que dijo y, si dijo varias cosas, las otras para preguntar. */
export function PiezaDinamica({ id }) {
  const { st, texto } = useProcesoCtx();
  const entrada = useEntrada();
  const items = itemsEmocionales(st);
  const foco = focoEmocional(st) || String(st.f.emocional || '').trim();
  const escena = String(st.f.a_concretar || '').trim() || String(st.f.a_aclarar || '').trim() || foco;
  const fn = id === 'org' ? preguntaOrigen : preguntaMotor;
  const principal = id === 'org' ? foco : escena;
  const base = principal ? fn(principal) : (id === 'org' ? '¿Cómo llegaste a la conclusión de que [sus palabras]?' : '¿Y qué es lo que te mueve a buscar eso?');
  const otras = [...new Set([...items, ...String(st.f.a_concretar || '').split(/\n|;/).map((x) => x.trim())])]
    .filter((x) => x && nrm(x) !== nrm(principal));
  return (
    <>
      <Frase id={`q_${id}`} etapa="3" clave={id === 'org' ? 'a_origen' : 'a_motor'} texto={texto(base)} />
      {otras.length > 0 && (
        <motion.div className="pl-alternas" {...entrada()}>
          <span className="pl-rotulo">También podés preguntar por</span>
          {otras.map((x) => {
            const k = `${id}_${hash(nrm(x))}`;
            return <Frase key={k} id={`q${k}`} etapa="3" clave={k} texto={texto(fn(x))} cuenta={false} />;
          })}
        </motion.div>
      )}
    </>
  );
}
