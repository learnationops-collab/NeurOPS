import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Esqueleto, Hueso, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
import { TIPOS, estimateEarning } from './seguimientosPiezas';
import CuotasPorCobrar from './CuotasPorCobrar';
import SeguirTabla from './SeguirTabla';
import RailSeguir from './RailSeguir';
import { RUTA } from '../../../salesMax/colas';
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

// `refreshKey` sube desde CloserWorkflowPage cada vez que una acción toca el mazo (resolver un
// seguimiento, programar el siguiente, registrar una venta...). Sin esa señal, el panel se
// quedaba con la lista vieja y el seguimiento recién hecho solo desaparecía al recargar la página.
// `onTopPending` (opcional): a quién seguir primero, con la misma prioridad que ya usa esta
// pestaña (cobros -> hot -> fríos) — lo consume "Tu siguiente paso" en CloserWorkflowPage.
// Desde el 28/12/2026 (ADR-W694) acá quedan solo los cobros: las llamadas tomadas y sin tomar son «Seguimientos» de Sales
// Maximization, y a esto se llega desde Cash («Cuotas por vencer»).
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
    const navigate = useNavigate();
    // El riel pide ver el pool sin fecha: sube este contador y la tabla suma «Sin fecha» a su regla «Cuándo».
    const [verPool, setVerPool] = useState(0);
    const [cash, setCash] = useState(null);
    // La barra de arriba del espacio del closer (`#ws-barra`): ahí van el título y el alcance; sin ella, sobre la tabla.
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
    // Lo que puede dejar todo lo asignado de hoy.
    const comision = useMemo(() => Object.keys(TIPOS).reduce((s, t) => s + (grouped[t] || []).reduce((x, i) => x + estimateEarning(i, t, earnings), 0), 0), [grouped, earnings]);

    const [barraAlcance, setBarraAlcance] = useState(null);
    const barra = (
        <div className="sg-barra">
            <button type="button" className="sg-volver" onClick={() => navigate(`${RUTA}?s=cobros`)}><ArrowLeft size={16} aria-hidden="true" />Cobros</button>
            <div ref={setBarraAlcance} />
        </div>
    );
    const riel = rielPool && createPortal(
        <RailSeguir goal={goal} cash={cash} comision={comision} sinFecha={poolCounts.cerrada || 0} onSinFecha={() => setVerPool(n => n + 1)} />, rielPool);

    return (
        <div className="space-y-5 sg-seguir">
            {arriba ? createPortal(barra, arriba) : barra}
            {riel}
            <div className="sg-panel space-y-5">
                {/* Cobros: primero las cuotas (vencidas, de hoy y de la semana); después, los cobros que no tienen cuota a la vista. */}
                <CuotasPorCobrar busqueda={busqueda} limpiarBusqueda={limpiarBusqueda} barraAlcance={barraAlcance} refreshKey={refreshKey} onOpen={(item) => openLead(item, 'cerrada')} onResumen={setCash} />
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
                    <SeguirTabla busqueda={busqueda} tipo="cerrada" items={grouped.cerrada || []} poolCount={poolCounts.cerrada || 0} verPool={verPool}
                        earnings={earnings} onOpen={openLead} refreshKey={refreshKey} escalonar={hoyEntrando}
                        excluir={cash?.ids || null} titulo="Otros cobros" />
                )}
            </div>
        </div>
    );
};

export default SeguimientosPane;
