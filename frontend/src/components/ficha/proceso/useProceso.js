import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { guardarProceso } from '../fichaApi';
import { conAutomaticos } from './automaticos';
import { contextoDe, estadoInicial } from './contexto';
import { progresoTotal } from './progreso';

const ESPERA = 900;

/**
 * El estado del proceso de una agenda y su autoguardado.
 *
 * `st` = {c, f, nd, ia, cl, ses, etapa}: `c` lo marcado (frases dichas, Sí/No, opciones), `f` lo anotado. Arranca
 * con lo que ya está guardado en la agenda (`ficha.proceso`) o, la primera vez, con lo que Work ya sabe del lead
 * (`estadoInicial`). Cada cambio se guarda solo, con una pausa, en `PUT /ficha/<id>/proceso`; al cerrar la ficha
 * se manda lo que quedaba pendiente.
 */
export default function useProceso(ficha, { onCambio } = {}) {
  const appt = ficha?.identidad?.appointment_id ?? null;
  const ctx = useMemo(() => contextoDe(ficha), [ficha]);
  const [st, setSt] = useState(() => normalizar(ficha?.proceso) || estadoInicial(ctx));
  const [guardado, setGuardado] = useState({ estado: 'listo', en: ficha?.proceso?.actualizado || null });
  const pendiente = useRef(null);
  const timer = useRef(null);
  const apptRef = useRef(appt);

  // Otra agenda: se arranca de nuevo con lo suyo.
  useEffect(() => {
    if (apptRef.current === appt) return;
    apptRef.current = appt;
    setSt(normalizar(ficha?.proceso) || estadoInicial(ctx));
  }, [appt]); // eslint-disable-line react-hooks/exhaustive-deps

  const enviar = useCallback(async () => {
    clearTimeout(timer.current);
    const estado = pendiente.current;
    pendiente.current = null;
    if (!estado || apptRef.current == null) return;
    setGuardado((g) => ({ ...g, estado: 'guardando' }));
    try {
      const r = await guardarProceso(apptRef.current, estado);
      setGuardado({ estado: 'listo', en: r?.actualizado || new Date().toISOString() });
    } catch (e) {
      // Se reintenta con el próximo cambio: no se pierde lo anotado, sigue en pantalla.
      pendiente.current = pendiente.current || estado;
      setGuardado((g) => ({ ...g, estado: 'error', motivo: e?.response?.data?.message || e?.message }));
    }
  }, []);

  useEffect(() => () => { if (pendiente.current) enviar(); }, [enviar]);
  useEffect(() => {
    const salir = () => { if (pendiente.current) enviar(); };
    window.addEventListener('pagehide', salir);
    return () => window.removeEventListener('pagehide', salir);
  }, [enviar]);

  /** Cambia el estado con una función (`prev → nuevo`) y agenda el guardado. */
  // Después de cada cambio se aplica lo automático (cuello de botella, reloj): `automaticos.js`.
  const sucio = useRef(false);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const cambiar = useCallback((fn) => {
    setSt((prev) => {
      const cambiado = fn(prev);
      const nuevo = conAutomaticos(cambiado, ctxRef.current, progresoTotal(cambiado).hechas);
      if (nuevo === prev) return prev;
      sucio.current = true;
      const { pct, porEtapa } = progresoTotal(nuevo);
      return { ...nuevo, pc: pct, stp: porEtapa };
    });
  }, []);
  // Al abrir: lo automático con lo que ya está (sin cambios, no se guarda nada).
  useEffect(() => { cambiar((p) => p); }, [appt, cambiar]);

  // El guardado y el aviso hacia afuera van en un efecto, no dentro del `setSt`: ahí correrían dos veces en
  // StrictMode y avisarían al padre en medio de un render.
  const cambioRef = useRef(onCambio);
  cambioRef.current = onCambio;
  useEffect(() => {
    if (!sucio.current) return;
    sucio.current = false;
    pendiente.current = st;
    clearTimeout(timer.current);
    timer.current = setTimeout(enviar, ESPERA);
    cambioRef.current?.(st);
  }, [st, enviar]);

  const acciones = useMemo(() => ({
    cambiar,
    marcar: (id, v) => cambiar((p) => ({ ...p, c: conValor(p.c, id, v) })),
    alternar: (id, v = 1) => cambiar((p) => ({ ...p, c: conValor(p.c, id, p.c[id] === v ? undefined : v) })),
    anotar: (k, v) => cambiar((p) => ({ ...p, f: conValor(p.f, k, v) })),
    // Anotar la respuesta de una frase la deja dicha; borrarla la desmarca (si no estaba salteada).
    responder: (id, k, v) => cambiar((p) => {
      const lleno = String(v ?? '').trim() !== '';
      const antes = p.c[id];
      const c = id ? conValor(p.c, id, lleno ? (antes && antes !== 'skip' && antes !== 'auto' ? antes : 1) : (antes === 'skip' ? 'skip' : undefined)) : p.c;
      const f = conValor(p.f, k, v);
      if (k === 'problema') delete f.problema_auto; // editado a mano: ya no se llena solo
      return { ...p, c, f };
    }),
    irA: (n) => cambiar((p) => (p.etapa === n ? p : { ...p, etapa: n })),
    guardarYa: enviar,
  }), [cambiar, enviar]);

  return { st, ctx, guardado, ...acciones };
}

const conValor = (obj, k, v) => {
  const o = { ...obj };
  if (v === undefined || v === null || v === '') delete o[k]; else o[k] = v;
  return o;
};

function normalizar(guardado) {
  if (!guardado || typeof guardado !== 'object' || !guardado.c || !guardado.f) return null;
  return { nd: {}, ia: [], cl: {}, ses: null, etapa: '0', ...guardado };
}
