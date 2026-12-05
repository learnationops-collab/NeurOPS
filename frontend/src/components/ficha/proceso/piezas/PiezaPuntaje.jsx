import React from 'react';
import { Chip, Input } from '../../../standard';
import { useProcesoCtx } from '../ProcesoContexto';
import Frase from './Frase';
import { Porcentaje } from './Respuesta';

const ORIGENES = ['Simulacro anterior', 'Examen anterior', 'Q-banks', 'Estimación suya', 'Otro', 'No lo midió'];

/** Etapa 2: el puntaje que lo dejaría tranquilo (o el número que se pone si dice que no hay uno fijo). */
export function PiezaPuntaje() {
  const { st, a } = useProcesoCtx();
  const noFijo = !!st.c.nofijo;
  return (
    <Frase id="qpt1" etapa="2" clave="puntaje" sinRespuesta
      texto="¿Cuál es el puntaje que te dejaría tranquilo para decir: llego a ese número y estoy confiado?">
      {!noFijo && <Porcentaje id="qpt1" clave="puntaje" etiqueta="Puntaje que debería tener" />}
      <div className="pl-fila">
        <Chip as="button" type="button" subtle={!noFijo} aria-pressed={noFijo} onClick={() => a.alternar('nofijo')}>
          Dice que no hay puntaje fijo, que depende de quién saque más
        </Chip>
      </div>
      {noFijo && (
        <div className="pl-sub">
          <p className="pl-decile"><span className="pl-rotulo">Decile</span>Un alumno me decía: si empiezo a sacar 90% voy mucho más confiado. ¿Cuál sería ese número para vos?</p>
          <Porcentaje id="qpt1" clave="puntaje" etiqueta="Su número" />
        </div>
      )}
    </Frase>
  );
}

/** Etapa 2: en qué puntaje está hoy y de dónde sale ese número. */
export function PiezaPuntajeActual() {
  const { st, a } = useProcesoCtx();
  const origen = st.f.puntaje_origen || '';
  const elegir = (o) => a.cambiar((p) => {
    const f = { ...p.f, puntaje_origen: p.f.puntaje_origen === o ? '' : o };
    const c = { ...p.c };
    if (f.puntaje_origen === 'No lo midió') c.qpt2 = c.qpt2 || 1;
    else if (!String(f.puntaje_actual || '').trim()) delete c.qpt2;
    return { ...p, f, c };
  });
  return (
    <Frase id="qpt2" etapa="2" clave="puntaje_actual" sinRespuesta texto="¿Y en qué puntaje estás hoy?">
      {origen !== 'No lo midió' && <Porcentaje id="qpt2" clave="puntaje_actual" etiqueta="Puntaje actual" />}
      <div className="pl-fila" role="group" aria-label="De dónde sale ese puntaje">
        {ORIGENES.map((o) => (
          <Chip key={o} as="button" type="button" subtle={origen !== o} aria-pressed={origen === o} onClick={() => elegir(o)}>{o}</Chip>
        ))}
        {origen === 'Otro' && (
          <Input className="pl-otro" value={st.f.puntaje_origen_otro || ''} maxLength={60} placeholder="¿Cuál?" aria-label="Otro origen del puntaje"
            autoFocus onChange={(e) => a.anotar('puntaje_origen_otro', e.target.value)} />
        )}
      </div>
    </Frase>
  );
}
