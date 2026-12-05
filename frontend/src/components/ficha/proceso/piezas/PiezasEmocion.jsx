import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import { Chip, TextArea } from '../../../standard';
import { preguntaMotor, preguntaOrigen } from '../frasesDinamicas';
import {
  VALIDACIONES_GENERALES, capaActual, capaDe, claseDe, focoEmocional, itemsEmocionales, sugerenciasValidacion,
} from '../lector';
import { useEntrada, useProcesoCtx } from '../ProcesoContexto';
import { hash, nrm } from '../texto';
import { IconoClase, ParaQuien } from './Clasificar';
import Frase from './Frase';

/** Quita una sugerencia de la validación (con su « y » o «, » de unión), como el artifact. */
function sinSugerencia(cur, v) {
  const i = cur.toLowerCase().indexOf(v.toLowerCase());
  if (i < 0) return cur;
  let ini = i;
  let fin = i + v.length;
  if (cur.slice(fin, fin + 3) === ' y ') fin += 3;
  else if (cur.slice(ini - 3, ini) === ' y ') ini -= 3;
  else if (cur.slice(fin, fin + 2) === ', ') fin += 2;
  else if (cur.slice(ini - 2, ini) === ', ') ini -= 2;
  return (cur.slice(0, ini) + cur.slice(fin)).trim();
}

/** Etapa 3 · Frase 3: la validación, armada con lo que ya dijo (cada sugerencia se suma o se quita con un toque). */
export function PiezaValidacion() {
  const { st, ctx, a, texto } = useProcesoCtx();
  const area = useRef(null);
  const valor = String(st.f.validacion || '');
  const sugeridas = sugerenciasValidacion(st, ctx);
  const alternar = (s) => {
    const cur = valor.trim();
    const ya = nrm(cur).includes(nrm(s));
    const nuevo = ya ? sinSugerencia(cur, s) : (cur ? `${cur.replace(/[.\s]+$/, '')} y ${s}` : s);
    a.cambiar((p) => {
      const c = { ...p.c };
      if (!nuevo) delete c.qvalid; else c.qvalid = c.qvalid && c.qvalid !== 'skip' ? c.qvalid : 1;
      return { ...p, f: { ...p.f, validacion: nuevo }, c };
    });
    // Una frase para adaptar trae [lo que cambia]: queda seleccionado para escribir encima.
    if (!ya && /\[/.test(s)) {
      setTimeout(() => {
        const t = area.current;
        if (!t) return;
        const i = t.value.indexOf('[');
        t.focus();
        t.setSelectionRange(i, t.value.indexOf(']', i) + 1);
      }, 0);
    }
  };
  const chip = (s) => {
    const on = nrm(valor).includes(nrm(s));
    return (
      <Chip key={s} as="button" type="button" subtle={!on} aria-pressed={on} icon={on ? <Check size={13} /> : <Plus size={13} />}
        onClick={() => alternar(s)}>{s}</Chip>
    );
  };
  return (
    <Frase id="qvalid" etapa="3" texto={texto('Por lo que me contaste, [validación], así que estoy seguro de que lo tenés claro.')}>
      <div className="pl-resp" data-clave="validacion">
        <TextArea ref={area} value={valor} rows={1} placeholder="Armá la validación o tocá una sugerencia" aria-label="Validación"
          onChange={(e) => a.responder('qvalid', 'validacion', e.target.value)} />
      </div>
      <div className="pl-fila"><span className="pl-rotulo">Con lo que ya te dijo</span>{sugeridas.map(chip)}</div>
      {!sugeridas.length && <p className="pl-nota">Cuando anotes especialidad, puntaje, intentos o años de médico, acá aparecen frases listas para usar.</p>}
      <div className="pl-fila"><span className="pl-rotulo">Frases para adaptar</span>{VALIDACIONES_GENERALES.map(chip)}</div>
      <p className="pl-nota">Si no te dio nada de qué agarrarte, salteá esta frase y andá directo a la pregunta.</p>
    </Frase>
  );
}

const CAPAS = [null, 'Profesional', 'Personal, de cualquiera', 'Propia, con escena'];

/**
 * Etapa 3 · Bajar capas: en qué capa está lo último que dijo y qué preguntar después (esa pregunta se marca
 * «Sugerida»). Si dijo varias cosas, se elige cuál bajar y se marca si cada una es individual o para otros.
 */
export function PiezaCapa() {
  const { st, a } = useProcesoCtx();
  const entrada = useEntrada();
  const items = itemsEmocionales(st);
  const foco = focoEmocional(st);
  const { ultima, clave, capa, sigue } = capaActual(st);
  const verUltima = !(items.length > 1 && clave === 'emocional');
  return (
    <div className="pl-capa" data-capa={capa}>
      {items.length > 1 && (
        <div className="pl-capa-items" role="group" aria-label="Cuál bajar">
          <span className="pl-rotulo">Dijo varias cosas · elegí cuál bajar</span>
          {items.map((x, i) => (
            <motion.div key={x} className={`pl-capa-item pl-capa-item--${claseDe(st, x)}${x === foco ? ' pl-capa-item--foco' : ''}`} {...entrada(i)}>
              <button type="button" className="pl-capa-elegir" aria-pressed={x === foco} onClick={() => a.anotar('emo_foco', String(i))}>
                <IconoClase clase={claseDe(st, x)} />
                <span className="pl-capa-tx">«{x}»</span>
              </button>
              <ParaQuien texto={x} />
              <span className="pl-capa-m" data-c={capaDe(x)} aria-hidden="true"><i /><i /><i /></span>
              <span className="pl-capa-c">Capa {capaDe(x)}</span>
            </motion.div>
          ))}
        </div>
      )}
      {verUltima && (
        <div className="pl-capa-ultima">
          <span className="pl-rotulo">Lo último que dijo</span>
          <p className={ultima ? 'pl-capa-cita' : 'pl-nota'}>{ultima ? `«${ultima}»` : 'Cuando responda la pregunta de arriba, acá ves en qué capa está.'}</p>
        </div>
      )}
      <div className="pl-capa-lectura">
        <span className="pl-capa-m pl-capa-m--grande" data-c={capa} role="img" aria-label={capa ? `Capa ${capa} · ${CAPAS[capa]}` : 'Sin leer'}><i /><i /><i /></span>
        <span className="pl-capa-n">{capa ? `Capa ${capa} · ${CAPAS[capa]}` : 'Capa —'}</span>
        {sigue && <Chip color="#2EE6C8" subtle>{capa === 3 ? 'Llegaste. Siguiente: Motor' : `Siguiente: ${sigue}`}</Chip>}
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
  const clave = id === 'org' ? 'a_origen' : 'a_motor';
  const principal = id === 'org' ? foco : escena;
  const base = principal ? fn(principal) : (id === 'org' ? '¿Cómo llegaste a la conclusión de que [sus palabras]?' : '¿Y qué es lo que te mueve a buscar eso?');
  const otras = [...new Set([...items, ...String(st.f.a_concretar || '').split(/\n|;/).map((x) => x.trim())])]
    .filter((x) => x && nrm(x) !== nrm(principal));
  return (
    <>
      <Frase id={`q_${id}`} etapa="3" clave={clave} texto={texto(base)} sugerida={capaActual(st).sugerida === clave} />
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
