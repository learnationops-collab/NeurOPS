import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Check, Maximize2, Minimize2, Pause, Play } from 'lucide-react';
import { IconButton, Select } from '../../standard';
import { EXAMENES, PAIS_EXAMEN } from './catalogos';
import { useProcesoCtx } from './ProcesoContexto';

const REFERENCIA = 60; // minutos de una llamada completa, para el ritmo

const transcurrido = (ses, ahora) => (ses ? (ses.acc || 0) + (ses.since ? ahora - ses.since : 0) : 0);
const reloj = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** El ritmo contra una llamada de 60 minutos: lo recorrido del guion contra lo esperado a esta altura. */
function ritmo(pc, min) {
  if (min < 3) return null;
  const esperado = Math.min(100, (min / REFERENCIA) * 100);
  if (pc >= esperado - 8) return ['En ritmo', 'ok'];
  if (pc >= esperado - 20) return ['Un poco lento', 'mid'];
  return ['Apurate', 'bad'];
}

/**
 * La cabecera del proceso: el lead, su examen, la etapa abierta, el avance, el reloj de la llamada (arranca solo con
 * la primera frase tildada; se pausa y sigue con un toque) y el guardado.
 */
export default function BarraProceso({ etapa, guardado, onReintentar, amplia, onAmplia }) {
  const { st, ctx, a } = useProcesoCtx();
  const quieto = useReducedMotion();
  const ses = st.ses || null;
  const corriendo = !!ses?.since;
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => {
    if (!corriendo) return undefined;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [corriendo]);

  const ms = transcurrido(ses, ahora);
  const pc = st.pc || 0;
  const min = Math.floor(ms / 60000);
  const r = ses ? ritmo(pc, ms / 60000) : null;
  const examen = st.f.examen || ctx.examen || '';
  const alternarReloj = () => a.cambiar((p) => {
    const s = p.ses || { acc: 0, since: null };
    const t = Date.now();
    const st0 = s.st || t;
    return { ...p, ses: s.since ? { st: st0, acc: (s.acc || 0) + (t - s.since), since: null } : { st: st0, acc: s.acc || 0, since: t } };
  });

  return (
    <div className="pl-barra">
      <div className="pl-barra-lead">
        <span className="pl-barra-nombre">{ctx.nombre || 'Lead'}</span>
        {etapa && <span className="pl-barra-etapa" aria-live="polite">{etapa.n} · {etapa.titulo}</span>}
        <Select size="sm" label="Examen" value={examen} onChange={(v) => a.anotar('examen', v)}
          options={[{ value: '', label: 'Examen' }, ...EXAMENES.map((x) => ({ value: x, label: PAIS_EXAMEN[x] ? `${PAIS_EXAMEN[x].split(' ')[0]} ${x}` : x }))]} />
      </div>
      <div className="pl-barra-avance" role="progressbar" aria-label="Avance del guion" aria-valuenow={pc} aria-valuemin={0} aria-valuemax={100}>
        <motion.span className="pl-barra-lleno" initial={false} animate={{ width: `${pc}%` }}
          transition={quieto ? { duration: 0 } : { duration: 0.5, ease: [0.22, 0.7, 0.2, 1] }} />
      </div>
      <div className="pl-barra-acciones">
        <button type="button" className={`pl-reloj${corriendo ? ' pl-reloj--on' : ''}`} onClick={alternarReloj}
          data-tip={corriendo ? 'Tiempo de la llamada|Tocá para pausar' : ses ? 'En pausa|Tocá para seguir' : 'Arrancar el reloj|Arranca solo con la primera frase'}>
          {corriendo ? <Pause size={14} /> : <Play size={14} />}
          <span>{ses ? reloj(ms) : 'Iniciar'}</span>
        </button>
        {r && <span className={`pl-ritmo pl-ritmo--${r[1]}`} data-tip={`Ritmo|Referencia: ${REFERENCIA} min para todo el guion. Llevás ${pc}% en ${min} min.`}>{r[0]}</span>}
        <span className={`pl-guardado pl-guardado--${guardado.estado}`} aria-live="polite"
          data-tip={guardado.estado === 'error' ? `No se guardó|${guardado.motivo || 'Tocá para reintentar'}` : 'Se guarda solo'}>
          {guardado.estado === 'error'
            ? <button type="button" onClick={onReintentar}><AlertTriangle size={14} />Reintentar</button>
            : guardado.estado === 'guardando' ? 'Guardando' : <><Check size={14} />Guardado</>}
        </span>
        {onAmplia && (
          <IconButton size="sm" icon={amplia ? <Minimize2 size={16} /> : <Maximize2 size={16} />} label={amplia ? 'Achicar' : 'Pantalla completa'}
            data-tip={amplia ? 'Achicar' : 'Pantalla completa'} onClick={() => onAmplia(!amplia)} />
        )}
      </div>
    </div>
  );
}
