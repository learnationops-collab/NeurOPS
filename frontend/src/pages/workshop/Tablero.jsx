// El tablero del Workshop (ADR-W688): junta los datos de la clase, arma lo que comparten las pantallas y muestra la elegida.
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { RelojCtx, WkCtx } from './contexto';
import Arriba from './Arriba';
import Clases from './Clases';
import General from './General';
import Links from './Links';
import Mensajes from './Mensajes';
import { AvisosCajon, AyudaCajon } from './cajones/AvisosCajon';
import ClaseCajon from './cajones/ClaseCajon';
import { NuevoCajon, TodosCajon } from './cajones/MensajesCajon';
import { Hueso } from './piezas';
import { useAcciones } from './datos/acciones';
import { avisosDe } from './datos/avisos';
import { guionDe } from './datos/guion';
import { teclaDeHistoria, useHistoria } from './datos/historia';
import { faseDe, useAhora } from './datos/tiempo';
import { useClases } from './datos/useClases';
import { useEnvios, useFlujos } from './datos/useFlujos';
import { diaDe, hoyTaller, useMensajes } from './datos/useMensajes';
import { useVivo } from './datos/useSala';
import { ZONA_TALLER, horaEn } from './datos/useWorkshopDari';

const EnVivo = lazy(() => import('./vivo/EnVivo'));
const Broadcasts = lazy(() => import('./broadcasts/Broadcasts'));
const PANTALLAS = { general: General, mensajes: Mensajes, vivo: EnVivo, broadcasts: Broadcasts, links: Links, clases: Clases };
const NADA = { mensajes: [], variables: {} };

/** Los días que faltan mandar de la invitación: {dia, hora, n}. */
const invitacionesDe = (broadcast) => (broadcast?.pasos || []).filter((p) => p.estado === 'programado' && String(p.id).startsWith('d') && p.momento)
    .map((p) => ({ dia: diaDe(p.momento), hora: horaEn(p.momento, ZONA_TALLER) }));

export default function Tablero({ W, sec, ir, params, onMarcas }) {
    const { datos } = W;
    const { taller } = datos;
    const M = useMensajes(taller.id);
    const envios = useEnvios(taller.id);
    const vivo = useVivo(taller);
    const historia = useHistoria();
    const acciones = useAcciones(W, M, historia);
    const ahora = useAhora(15000);
    // La clase de Broadcasts es la de la dirección (`taller`) o la de ahora. Queda la última al ir a otra pantalla, para deshacer.
    const enBroadcasts = sec === 'broadcasts';
    const [claseBc, setClaseBc] = useState(null);
    const pedida = enBroadcasts ? Number(params.get('taller')) || taller.id : claseBc;
    if (pedida !== claseBc) setClaseBc(pedida);
    const flujos = useFlujos(pedida, enBroadcasts, taller.inicio_at);
    const clases = useClases(taller.id, ['vivo', 'broadcasts', 'clases'].includes(sec));
    const [sel, setSel] = useState(null);
    const [cajon, setCajon] = useState(null);   // {que, ...datos}

    const fase = taller.inicio_at ? faseDe(taller.inicio_at, ahora) : 'antes';
    const enVivo = !!vivo?.abierta || fase === 'vivo';
    const mensajes = M.datos || NADA;
    const guion = useMemo(() => guionDe(mensajes.mensajes, { fecha: taller.date, inicio: taller.inicio_at, ahora }), [mensajes.mensajes, taller.date, taller.inicio_at, ahora]);
    const verMensaje = useCallback((id) => { setSel(id); ir('mensajes'); }, [ir]);
    const abrirCajon = useCallback((que, extra) => setCajon({ que, ...extra }), []);
    const cerrar = useCallback(() => setCajon(null), []);
    const avisos = useMemo(() => avisosDe({ datos, landings: W.landings, mensajes: guion, ahora, verMensaje, abrirCajon }), [datos, W.landings, guion, ahora, verMensaje, abrirCajon]);

    const porVer = guion.filter((m) => m.c === 'late' || m.c === 'fix').length;
    useEffect(() => { onMarcas({ porVer, enVivo }); }, [onMarcas, porVer, enVivo]);
    useEffect(() => {
        const tecla = (e) => { if (!document.querySelector('.wk-capa')) teclaDeHistoria(e, historia); };
        document.addEventListener('keydown', tecla);
        return () => document.removeEventListener('keydown', tecla);
    }, [historia]);

    const dias = Math.round((Date.parse(hoyTaller()) - Date.parse(taller.date)) / 864e5);
    const valor = {
        W, datos, taller, sec, ir, params, landings: W.landings, revisando: W.revisando, revisarLandings: W.revisarLandings, mensajes, guion, sel, verMensaje, estandar: M.estandar,
        envios: envios.datos?.envios, invitaciones: invitacionesDe(mensajes.broadcast), recargarEnvios: envios.recargar, flujos, claseBc: pedida, vivo, enVivo, dentro: vivo?.dentro, fase, clases, avisos, abrirCajon, historia, acciones, proximoDia: dias,
    };
    const Pantalla = PANTALLAS[sec];
    return (
        <WkCtx.Provider value={valor}>
            <RelojCtx.Provider value={ahora}>
                <Arriba />
                {!M.datos && ['general', 'mensajes'].includes(sec) ? <main className="main"><Hueso /></main>
                    : <Suspense fallback={<main className="main"><Hueso /></main>}><Pantalla key={sec} /></Suspense>}
                {enVivo && <div className="marco" aria-hidden="true" />}
                {cajon?.que === 'clase' && <ClaseCajon onCerrar={cerrar} />}
                {cajon?.que === 'siguiente' && <ClaseCajon siguiente onCerrar={cerrar} />}
                {cajon?.que === 'avisos' && <AvisosCajon onCerrar={cerrar} />}
                {cajon?.que === 'ayuda' && <AyudaCajon onCerrar={cerrar} />}
                {cajon?.que === 'nuevo' && <NuevoCajon dias={cajon.dias} onCerrar={cerrar} />}
                {cajon?.que === 'todos' && <TodosCajon onCerrar={cerrar} />}
            </RelojCtx.Provider>
        </WkCtx.Provider>
    );
}
