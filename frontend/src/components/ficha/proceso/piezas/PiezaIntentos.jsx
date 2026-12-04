import React from 'react';
import { motion } from 'framer-motion';
import { Chip, LinkButton, Segmented } from '../../../standard';
import { FRASES } from '../frasesDinamicas';
import { fechaExamen } from '../progreso';
import { useEntrada, useProcesoCtx } from '../ProcesoContexto';
import Frase from './Frase';
import Respuesta, { Porcentaje } from './Respuesta';
import { Select } from '../../../standard';
import { MESES } from '../catalogos';

/** Etapa 2: ¿ya lo intentó? Cuántas veces, cuánto sacó y por qué no pasó (por intento o en general). */
export function PiezaIntentos() {
  const { st, a } = useProcesoCtx();
  const entrada = useEntrada();
  const y = st.c.yint || null;
  const n = parseInt(st.f.int_n || '0', 10);
  const modo = st.f.int_modo || 'ind';
  return (
    <Frase id="qint" etapa="2" texto="¿Ya lo intentaste anteriormente?">
      <Segmented size="sm" value={y} label="¿Ya lo intentó?" options={[{ value: 'Y', label: 'Sí' }, { value: 'N', label: 'No' }]}
        onChange={(v) => a.cambiar((p) => {
          const c = { ...p.c };
          if (c.yint === v) { delete c.yint; delete c.qint; } else { c.yint = v; c.qint = c.qint || 1; }
          return { ...p, c };
        })} />
      {y === 'N' && <p className="pl-guia">Es su primera vez: seguí a la fecha.</p>}
      {y === 'Y' && (
        <motion.div className="pl-sub" {...entrada()}>
          <div className="pl-fila" role="group" aria-label="Cantidad de intentos">
            <span className="pl-rotulo">¿Cuántas veces?</span>
            {[1, 2, 3, 4, 5].map((k) => (
              <Chip key={k} as="button" type="button" subtle={n !== k} aria-pressed={n === k}
                onClick={() => a.anotar('int_n', n === k ? '' : String(k))}>{k === 5 ? '5 o más' : k}</Chip>
            ))}
          </div>
          <div className="pl-fila">
            <span className="pl-rotulo">El porqué de no haber pasado</span>
            <Segmented size="sm" value={modo} label="Modo" options={[{ value: 'ind', label: 'Por intento' }, { value: 'gen', label: 'En general' }]}
              onChange={(v) => a.anotar('int_modo', v)} />
          </div>
          {[...Array(n)].map((_, i) => {
            const k = i + 1;
            return (
              <div key={k} className="pl-intento">
                <span className="pl-rotulo">{n > 1 ? (k === n ? `Intento ${k} · el último` : `Intento ${k}`) : 'Su intento'}</span>
                <Porcentaje clave={`int_p${k}`} etiqueta="¿Cuánto sacaste?" />
                {k === n && st.f.puntaje_actual && !String(st.f[`int_p${k}`] || '').trim() && (
                  <LinkButton onClick={() => a.anotar(`int_p${k}`, st.f.puntaje_actual)}>Usar lo que ya dijo: {st.f.puntaje_actual}%</LinkButton>
                )}
                {modo === 'ind' && <><span className="pl-rotulo">¿Por qué no pasó?</span><Respuesta clave={`int_w${k}`} placeholder="Lo que te dice" etiqueta="¿Por qué no pasó?" /></>}
              </div>
            );
          })}
          {n > 0 && modo === 'gen' && <><span className="pl-rotulo">¿Por qué no pasó, en general?</span><Respuesta clave="int_wgen" placeholder="Lo que te dice" etiqueta="¿Por qué no pasó, en general?" /></>}
          <p className="pl-nota">Si está cerca del objetivo: O sea, no estás tan lejos.</p>
        </motion.div>
      )}
    </Frase>
  );
}

/** Etapa 2: la fecha del examen, propuesta según el examen (o mes, año y día a mano). */
export function PiezaFecha() {
  const { st, a, texto } = useProcesoCtx();
  const fx = fechaExamen(st);
  const anios = [0, 1, 2, 3].map((i) => new Date().getFullYear() + i);
  const propia = (k, v) => a.cambiar((p) => {
    const f = { ...p.f, [k]: v };
    const c = { ...p.c };
    if (f.fx_m && f.fx_y) c.qfecha = c.qfecha || 1;
    return { ...p, f, c };
  });
  return (
    <Frase id="qfecha" etapa="2" texto={texto(fx.texto)}>
      {fx.conChips && (
        <div className="pl-fila" data-clave={fx.propia ? undefined : 'fecha_examen'}>
          {fx.chips.map((ch) => (
            <Chip key={ch.y} as="button" type="button" subtle={!ch.on} aria-pressed={ch.on}
              onClick={() => a.cambiar((p) => ({ ...p, f: { ...p.f, fx_c: '', fecha_anio: String(ch.y) }, c: { ...p.c, qfecha: p.c.qfecha || 1 } }))}>{ch.label}</Chip>
          ))}
          <Chip as="button" type="button" subtle={st.f.fx_c !== '1'} aria-pressed={st.f.fx_c === '1'}
            onClick={() => a.anotar('fx_c', st.f.fx_c === '1' ? '' : '1')}>Otra fecha</Chip>
        </div>
      )}
      {fx.propia && (
        <div className="pl-fila" data-clave="fecha_examen">
          <Select size="sm" label="Mes" value={st.f.fx_m || ''} onChange={(v) => propia('fx_m', v)}
            options={[{ value: '', label: 'Mes' }, ...MESES.map((m, i) => ({ value: String(i + 1), label: m }))]} />
          <Select size="sm" label="Año" value={st.f.fx_y || ''} onChange={(v) => propia('fx_y', v)}
            options={[{ value: '', label: 'Año' }, ...anios.map((y) => ({ value: String(y), label: String(y) }))]} />
          <input className="pl-dia ui-input ui-input--number" type="number" inputMode="numeric" min={1} max={31} placeholder="Día" aria-label="Día (opcional)"
            value={st.f.fx_d || ''} onChange={(e) => propia('fx_d', e.target.value === '' ? '' : String(Math.max(1, Math.min(31, parseInt(e.target.value, 10) || 1))))} />
          {fx.faltan && <span className="pl-unidad">{fx.faltan}</span>}
        </div>
      )}
      {fx.nota && <p className="pl-nota">{fx.nota}</p>}
    </Frase>
  );
}

/** Etapa 4: el cuello de botella, armado con los problemas que ya nombró (y anotado solo si ya los dijo). */
export function PiezaCuello() {
  const { d, texto } = useProcesoCtx();
  const armada = FRASES.cuello(d);
  return <Frase id="qcb" etapa="4" clave="problema" texto={texto(armada.texto)} />;
}
