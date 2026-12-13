import { useState, useEffect, useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Esqueleto, Hueso, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
import { TIPOS, estimateEarning } from './seguimientosPiezas';
import CuotasPorCobrar from './CuotasPorCobrar';
import SeguirTabla from './SeguirTabla';
import RailSeguir from './RailSeguir';
import api from '../../../services/api';
import { guardarCache, leerCache } from '../../../services/cacheDeVistas';
import './seguimientos-v7.css';

// Payload del modal de seguimiento — compartido entre el click de una fila (`openLead`) y el
// aviso hacia CloserWorkflowPage de a quién seguir primero (`onTopPending`, ver más abajo) para
// no mantener el mapeo de campos en dos lugares.
const buildLeadPayload = (item, tipo) => ({
    id: item.id,
    client_id: item.client_id,
    person_uuid: item.person_uuid || null,
    lead_name: item.lead_name,
    instagram: item.instagram,
    phone: item.phone,
    examen: item.examen,
    origin: item.origin,
    fase: 'seg',
    tipo,
    seguimiento_intento: item.seguimiento_intento,
    closer_notes: item.closer_notes,
    call_date: item.call_date,
    enrollment_date: item.enrollment_date,
    deuda: item.deuda,
    programa_nombre: item.programa_nombre,
    programa_code: item.programa_code,
    proxima_cuota: item.proxima_cuota,
    // Sin esto el modal no sabía en qué momento del cobro está el cliente y abría siempre el
    // formulario de contacto, aunque la fila que acabás de tocar dijera "no tiene plan de cuotas".
    etapa_cobro: item.etapa_cobro
});

// Las pestañas de Seguir (Mario, 13/12/2026: «arriba pondría tabs… cobros, tomadas y sin tomar, y a partir de eso
// se modifican los filtros»). La marca se desliza hasta la elegida.
const PESTANAS = ['cerrada', 'tomada', 'no_tomada'];
function Pestanas({ tab, onTab, cuentas }) {
    const caja = useRef(null);
    const [marca, setMarca] = useState(null);
    useLayoutEffect(() => {
        const medir = () => {
            const b = caja.current?.querySelector('[aria-selected="true"]');
            if (b) setMarca({ left: b.offsetLeft, width: b.offsetWidth });
        };
        medir();
        const ro = new ResizeObserver(medir);
        if (caja.current) ro.observe(caja.current);
        return () => ro.disconnect();
    }, [tab, cuentas.cerrada, cuentas.tomada, cuentas.no_tomada]);
    const conFlechas = (e) => {
        const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!paso) return;
        e.preventDefault();
        const sig = PESTANAS[(PESTANAS.indexOf(tab) + paso + PESTANAS.length) % PESTANAS.length];
        onTab(sig);
        requestAnimationFrame(() => caja.current?.querySelector('[aria-selected="true"]')?.focus());
    };
    return (
        <div ref={caja} className={`sg-tabs sg-tabs--${TIPOS[tab].cls}`} role="tablist" aria-label="Seguimientos" onKeyDown={conFlechas}>
            {marca && <span className="sg-tabs__marca" aria-hidden="true" style={{ transform: `translateX(${marca.left}px)`, width: marca.width }} />}
            {PESTANAS.map(t => {
                const T = TIPOS[t];
                return (
                    <button key={t} type="button" role="tab" id={`sg-tab-${t}`} aria-selected={tab === t} aria-controls="sg-panel" tabIndex={tab === t ? 0 : -1}
                        aria-label={`${T.pestana} · ${cuentas[t]}`} className="sg-tab" onClick={() => onTab(t)}>
                        <T.Icono size={15} aria-hidden="true" /><span>{T.pestana}</span><b>{cuentas[t]}</b>
                    </button>
                );
            })}
        </div>
    );
}

// `refreshKey` sube desde CloserWorkflowPage cada vez que una acción toca el mazo (resolver un
// seguimiento, programar el siguiente, registrar una venta...). Sin esa señal, el panel se
// quedaba con la lista vieja y el seguimiento recién hecho solo desaparecía al recargar la página.
// `onTopPending` (opcional): a quién seguir primero, con la misma prioridad que ya usa esta
// pestaña (cobros -> hot -> fríos) — lo consume "Tu siguiente paso" en CloserWorkflowPage.
// `rielPool`: el nodo del riel derecho donde van las estadísticas (null con el riel cerrado).
const SeguimientosPane = ({ busqueda, limpiarBusqueda, selectedDate, onOpenLead, refreshKey = 0, onTopPending, rielPool = null }) => {
    // Lo último que se vio de este día (cacheDeVistas): al volver a la pestaña se ve al instante, sin
    // esqueleto, y se actualiza en silencio por detrás.
    const recuerdo = leerCache(`closer:seguimientos:${selectedDate}`)?.datos;
    const [grouped, setGrouped] = useState(recuerdo?.grouped || { no_tomada: [], tomada: [], cerrada: [] });
    const [poolCounts, setPoolCounts] = useState(recuerdo?.poolCounts || { no_tomada: 0, tomada: 0, cerrada: 0 });
    const [goal, setGoal] = useState(recuerdo?.goal || { hechos: 0, meta: 50, faltan: 50, pct: 0 });
    const [earnings, setEarnings] = useState(leerCache('closer:ganancias')?.datos || null);
    const [loading, setLoading] = useState(!recuerdo);
    const [tab, setTab] = useState(() => { const t = localStorage.getItem('seguir:pestana'); return PESTANAS.includes(t) ? t : 'cerrada'; });
    const elegirTab = useCallback((t) => { setTab(t); localStorage.setItem('seguir:pestana', t); }, []);
    // El riel pide ver el pool sin fecha de una pestaña: sube su contador y la tabla suma «Sin fecha» a su regla «Cuándo».
    const [verPoolDe, setVerPoolDe] = useState({ cerrada: 0, tomada: 0, no_tomada: 0 });
    const [cash, setCash] = useState(null);
    // La barra de arriba del espacio del closer (`#ws-barra`): ahí van las pestañas; sin ella, sobre la tabla.
    const [arriba, setArriba] = useState(null);
    useEffect(() => { setArriba(document.getElementById('ws-barra')); }, []);

    const loadedDateRef = useRef(recuerdo ? selectedDate : null);
    const [hoyEntrando, abrirEntradaDeHoy] = useVentanaDeEntrada();

    const fetchMain = useCallback(async () => {
        const claveCache = `closer:seguimientos:${selectedDate}`;
        // Otro día que ya se vio: se muestra lo recordado en vez del esqueleto.
        const guardado = loadedDateRef.current !== selectedDate ? leerCache(claveCache)?.datos : null;
        if (guardado) {
            setGrouped(guardado.grouped);
            setPoolCounts(guardado.poolCounts);
            setGoal(guardado.goal);
            loadedDateRef.current = selectedDate;
            setLoading(false);
        }
        const conEsqueleto = loadedDateRef.current !== selectedDate;
        if (conEsqueleto) setLoading(true);
        try {
            const [todayRes, countsRes, goalRes] = await Promise.all([
                api.get(`/closer/followups/today?selected_date=${selectedDate}`),
                api.get('/closer/followups/pool-counts'),
                api.get(`/closer/followups/goal?selected_date=${selectedDate}`)
            ]);
            setGrouped(todayRes.data.grouped);
            setPoolCounts(countsRes.data);
            setGoal(goalRes.data);
            guardarCache(claveCache, { grouped: todayRes.data.grouped, poolCounts: countsRes.data, goal: goalRes.data });
        } catch (err) {
            console.error('Error cargando seguimientos', err);
        } finally {
            loadedDateRef.current = selectedDate;
            setLoading(false);
            if (conEsqueleto) abrirEntradaDeHoy();
        }
    }, [selectedDate, refreshKey, abrirEntradaDeHoy]);

    useEffect(() => { fetchMain(); }, [fetchMain]);

    // Estadísticas para la ganancia potencial (ticket promedio, promedio de señas, promedio de
    // renovación/upsell): se refrescan solo con `refreshKey` (una venta nueva puede moverlas).
    useEffect(() => {
        api.get('/closer/followups/earnings-stats')
            .then(res => { guardarCache('closer:ganancias', res.data); setEarnings(res.data); })
            .catch(err => console.error('Error cargando estadísticas de ganancia potencial', err));
    }, [refreshKey]);

    // A quién seguir primero, en el mismo orden de prioridad que ya define `TIPOS` (cobros -> hot
    // -> fríos): primero lo asignado para hoy; si ya está todo resuelto, se busca en el pool sin
    // fecha con una consulta liviana (un solo tipo, se usa solo el primer item).
    useEffect(() => {
        if (!onTopPending || loading) return;
        const todayTipo = Object.keys(TIPOS).find(t => grouped[t]?.length > 0);
        if (todayTipo) {
            const item = grouped[todayTipo][0];
            onTopPending({ item, tipo: todayTipo, source: 'today', payload: buildLeadPayload(item, todayTipo) });
            return;
        }
        const poolTipo = Object.keys(TIPOS).find(t => poolCounts[t] > 0);
        if (!poolTipo) {
            onTopPending(null);
            return;
        }
        let cancelled = false;
        api.get(`/closer/followups/pool?tipo=${poolTipo}`)
            .then(res => {
                if (cancelled) return;
                const item = (res.data.items || [])[0];
                onTopPending(item ? { item, tipo: poolTipo, source: 'pool', payload: buildLeadPayload(item, poolTipo) } : null);
            })
            .catch(() => { if (!cancelled) onTopPending(null); });
        return () => { cancelled = true; };
    }, [grouped, poolCounts, loading, onTopPending]);

    // "Llamadas cerradas" abre el modal de seguimiento de cobro (segventa: deuda, plan de
    // cuotas, "¿qué pasó con el cobro?") — mismo modal que el resto de seguimientos.
    const openLead = (item, tipo) => onOpenLead(buildLeadPayload(item, tipo));
    // Desde el riel: ir a la pestaña con su pool sin fecha a la vista.
    const verPool = (t) => {
        elegirTab(t);
        setVerPoolDe(prev => ({ ...prev, [t]: prev[t] + 1 }));
    };

    // Lo pendiente de cada pestaña, atrasado y de hoy; y lo que puede dejar todo lo asignado.
    // En Cobros cuentan los clientes: los de las cuotas (vencidas o por vencer) más los cobros que no están ahí.
    const pendientes = useMemo(() => Object.fromEntries(PESTANAS.map(t => {
        const lista = (grouped[t] || []).filter(i => t !== 'cerrada' || !cash?.ids?.has(i.client_id));
        const atrasados = lista.filter(i => (i.dias_retraso || 0) > 0).length;
        const cuotas = t === 'cerrada' && cash ? { v: cash.nVencidos, r: cash.n - cash.nVencidos } : { v: 0, r: 0 };
        return [t, { atrasados: atrasados + cuotas.v, hoy: lista.length - atrasados + cuotas.r }];
    })), [grouped, cash]);
    const comision = useMemo(() => PESTANAS.reduce((s, t) => s + (grouped[t] || []).reduce((x, i) => x + estimateEarning(i, t, earnings), 0), 0), [grouped, earnings]);
    const cuentas = Object.fromEntries(PESTANAS.map(t => [t, pendientes[t].atrasados + pendientes[t].hoy]));

    const [barraAlcance, setBarraAlcance] = useState(null);
    const pestanas = (
        <div className="sg-barra">
            <Pestanas tab={tab} onTab={elegirTab} cuentas={cuentas} />
            {tab === 'cerrada' && <div ref={setBarraAlcance} />}
        </div>
    );
    const riel = rielPool && createPortal(
        <RailSeguir goal={goal} cash={cash} comision={comision} poolCounts={poolCounts} onPool={verPool} />, rielPool);

    return (
        <div className="space-y-5 sg-seguir">
            {arriba ? createPortal(pestanas, arriba) : pestanas}
            {riel}
            <div id="sg-panel" role="tabpanel" aria-labelledby={`sg-tab-${tab}`} key={tab} className="sg-panel space-y-5">
                {/* Cobros: primero las cuotas (vencidas, de hoy y de la semana); después, los cobros que no tienen cuota a la vista. */}
                {tab === 'cerrada' && <CuotasPorCobrar busqueda={busqueda} limpiarBusqueda={limpiarBusqueda} barraAlcance={barraAlcance} refreshKey={refreshKey} onOpen={(item) => openLead(item, 'cerrada')} onResumen={setCash} />}
                {loading ? (
                    <Esqueleto rotulo="Cargando seguimientos…" className="cz-tabla-caja">
                        {[0, 1, 2, 3].map(i => (
                            <div key={i} className="cz-hueso" aria-hidden="true">
                                <Hueso alto={14} ancho="26%" paso={i} /><Hueso alto={22} ancho={130} radio={6} paso={i} />
                                <Hueso alto={22} ancho={84} radio={999} paso={i} style={{ marginLeft: 'auto' }} /><Hueso alto={16} ancho={54} paso={i} />
                            </div>
                        ))}
                    </Esqueleto>
                ) : (
                    <SeguirTabla key={tab} busqueda={busqueda} tipo={tab} items={grouped[tab] || []} poolCount={poolCounts[tab] || 0}
                        verPool={verPoolDe[tab]}
                        earnings={earnings} onOpen={openLead} refreshKey={refreshKey} escalonar={hoyEntrando}
                        excluir={tab === 'cerrada' ? cash?.ids || null : null} titulo={tab === 'cerrada' ? 'Otros cobros' : null} />
                )}
            </div>
            {/* Las cuotas se piden aunque se esté en otra pestaña: el riel y la cuenta de «Cobros» salen de ahí. */}
            {tab !== 'cerrada' && <div hidden><CuotasPorCobrar refreshKey={refreshKey} onOpen={() => {}} onResumen={setCash} /></div>}
        </div>
    );
};

export default SeguimientosPane;
