import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { leerConLearnito } from '../fichaApi';
import { TIPO_NOTA } from './catalogos';
import { TITULO_ETAPA } from './guion';
import { fuentes } from './lector';
import { hash } from './texto';

const CLAVE = 'proceso_learnito';
const PAUSA = 4000;
const RESPIRO = 15000;

/**
 * Learnito lee lo anotado (y lo que Work ya sabía) y devuelve notas con la etapa donde repreguntar, como el «Analizar
 * con IA» del artifact. Prendido, lee solo unos segundos después de cada cambio; «Leer ahora» lo fuerza. Las notas
 * quedan en el proceso (`st.ia`) y se ven como las del lector por palabras clave, firmadas «Learnito».
 */
export default function useLearnito({ appt, st, ctx, cambiar }) {
  const [prendido, setPrendido] = useState(() => { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } });
  const [leyendo, setLeyendo] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const ultima = useRef('');
  const hasta = useRef(0);
  const timer = useRef(null);

  const src = useMemo(() => fuentes(st, ctx), [st.f, ctx]); // eslint-disable-line react-hooks/exhaustive-deps
  const firma = useMemo(() => hash(JSON.stringify(src.map((x) => [x.n, x.a]))), [src]);

  const leer = useCallback(async (aMano) => {
    if (leyendo || appt == null) return;
    if (!src.some((x) => x.n !== 'ctx')) { setMensaje('Anotá alguna respuesta y lo leo.'); return; }
    if (!aMano && firma === ultima.current) return;
    setLeyendo(true);
    setMensaje('Learnito está leyendo…');
    try {
      const r = await leerConLearnito(appt, {
        examen: st.f.examen || ctx.examen || '',
        fuentes: src.slice(0, 80).map((x) => ({
          etapa: x.n === 'ctx' ? 'antes' : x.n,
          titulo: x.n === 'ctx' ? (x.origen || 'Work') : (TITULO_ETAPA[x.n] || ''),
          pregunta: String(x.q || '').slice(0, 200),
          respuesta: String(x.a || '').slice(0, 600),
        })),
      });
      const notas = (r?.notas || []).filter((x) => x && TIPO_NOTA[x.tipo] && typeof x.texto === 'string').slice(0, 8)
        .map((x) => ({ id: `a_${hash(`${x.tipo}|${x.texto}`)}`, t: x.tipo, l: String(x.titulo || '').slice(0, 40), x: String(x.texto).slice(0, 140),
          e: TITULO_ETAPA[String(x.etapa)] ? Number(x.etapa) : 4, q: String(x.pregunta || '').slice(0, 200), from: [] }));
      ultima.current = firma;
      hasta.current = Date.now() + RESPIRO;
      cambiar((p) => ({ ...p, ia: notas }));
      setMensaje(notas.length ? `Leído a las ${new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}` : 'Sin hallazgos nuevos.');
    } catch (e) {
      const codigo = e?.response?.status;
      if (codigo === 503) { setPrendido(false); setMensaje('Learnito no está disponible. Sigue la lectura por palabras clave.'); }
      else if (codigo === 429) { hasta.current = Date.now() + 60000; setMensaje('Mucho uso seguido. Retomo en un minuto.'); }
      else setMensaje('No pude leer ahora. Probá de nuevo.');
    } finally {
      setLeyendo(false);
    }
  }, [appt, src, firma, leyendo, st.f.examen, ctx.examen, cambiar]);

  // Prendido: lee solo, con una pausa después del último cambio y sin pisarse con la lectura anterior.
  useEffect(() => {
    if (!prendido) return undefined;
    clearTimeout(timer.current);
    const espera = Math.max(PAUSA, hasta.current - Date.now());
    timer.current = setTimeout(() => leer(false), espera);
    return () => clearTimeout(timer.current);
  }, [prendido, firma]); // eslint-disable-line react-hooks/exhaustive-deps

  const alternar = useCallback(() => {
    setPrendido((p) => {
      const v = !p;
      try { localStorage.setItem(CLAVE, v ? '1' : '0'); } catch { /* sin almacenamiento: queda en memoria */ }
      if (!v) setMensaje('');
      return v;
    });
  }, []);

  return { prendido, leyendo, mensaje, alternar, leerAhora: () => leer(true) };
}
