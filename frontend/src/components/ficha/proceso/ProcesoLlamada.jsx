import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import BarraProceso from './BarraProceso';
import { derivados } from './frasesDinamicas';
import { ETAPAS, etapaDe } from './guion';
import { textoListo } from './huecos';
import LoCentral from './LoCentral';
import { useNavegar } from './navegar';
import { ProcesoContexto } from './ProcesoContexto';
import { EtapaVista, RielEtapas } from './ProcesoVista';
import useLearnito from './useLearnito';
import useProceso from './useProceso';
import './proceso.css';
import './proceso-lectura.css';

const etapaDelHash = () => {
  const m = (typeof window !== 'undefined' ? window.location.hash : '').match(/^#etapa-(\d+)$/);
  return m && etapaDe(m[1]) ? m[1] : null;
};

/**
 * Pestaña Resultado › Proceso: el guion de discovery para seguir DURANTE la llamada (ADR-W349). Una etapa por vez
 * con «Siguiente», el riel para saltar a cualquiera, «Lo central» al costado y todo personalizado con lo que Work
 * ya sabe del lead. Lo anotado se guarda solo en la agenda; `onCambio` avisa a Resultado (para precargar).
 */
export default function ProcesoLlamada({ ficha, onCambio, amplia, onAmplia, onTerminar }) {
  const quieto = useReducedMotion();
  const proc = useProceso(ficha, { onCambio });
  const { st, ctx, guardado, guardarYa, irA } = proc;
  const appt = ficha?.identidad?.appointment_id ?? null;
  const learnito = useLearnito({ appt, st, ctx, cambiar: proc.cambiar });

  const etapa = etapaDe(st.etapa) || ETAPAS[0];
  const { ir, conDestino } = useNavegar(etapa.n, irA, quieto);
  const d = useMemo(() => derivados(st, ctx), [st, ctx]);
  const texto = useCallback((t, pieza) => textoListo(d, t, pieza), [d]);
  const valor = useMemo(() => ({ st, ctx, d, a: proc, texto, ir }), [st, ctx, d, proc, texto, ir]);

  // Un link con #etapa-6 abre esa etapa.
  const desdeHash = useRef(etapaDelHash());
  useEffect(() => { if (desdeHash.current) irA(desdeHash.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const primera = useRef(true);
  useEffect(() => {
    if (primera.current && !desdeHash.current) { primera.current = false; return; }
    primera.current = false;
    if (conDestino) return; // la lleva `useNavegar` hasta el destino
    document.getElementById(`etapa-${etapa.n}`)?.scrollIntoView({ block: 'start', behavior: quieto ? 'auto' : 'smooth' });
  }, [etapa.n]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ProcesoContexto.Provider value={valor}>
      <div className="pl">
        <BarraProceso etapa={etapa} guardado={guardado} onReintentar={guardarYa} amplia={amplia} onAmplia={onAmplia} />
        <div className="pl-cuerpo">
          <RielEtapas actual={etapa.n} onIr={ir} />
          <div className="pl-main">
            <EtapaVista key={etapa.n} etapa={etapa} onIr={irA} onTerminar={() => { guardarYa(); onTerminar?.(); }} />
          </div>
          <LoCentral learnito={learnito} onIr={ir} />
        </div>
      </div>
    </ProcesoContexto.Provider>
  );
}
