import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlarmClock, CalendarClock, X } from 'lucide-react';
import { IconButton, Select } from '../../../components/standard';
import { Esqueleto, Hueso, Renglon, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
import { TIPOS, ORDEN_TIPOS, MESES_LLAMADA, enMes, textoDeItem, estimateEarning, money, SeguimientoCard, HuesoCard, PoolBotones } from './seguimientosPiezas';
import CuotasPorCobrar from './CuotasPorCobrar';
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
// pestaña (cobros -> hot -> fríos) — lo consume "Tu siguiente paso" en CloserWorkflowPage para
// mostrar un único botón en vez de una lista de bandejas (pedido del usuario, 28/ago/2026).
// `rielPool`: el nodo del riel derecho donde van los botones del pool (null con el riel cerrado).
const SeguimientosPane = ({ selectedDate, onOpenLead, refreshKey = 0, onTopPending, rielPool = null }) => {
    // Lo último que se vio de este día (cacheDeVistas): al volver a la pestaña se ve al instante, sin
    // esqueleto, y se actualiza en silencio por detrás.
    const recuerdo = leerCache(`closer:seguimientos:${selectedDate}`)?.datos;
    const [grouped, setGrouped] = useState(recuerdo?.grouped || { no_tomada: [], tomada: [], cerrada: [] });
    const [poolCounts, setPoolCounts] = useState(recuerdo?.poolCounts || { no_tomada: 0, tomada: 0, cerrada: 0 });
    const [goal, setGoal] = useState(recuerdo?.goal || { hechos: 0, meta: 50, faltan: 50, pct: 0 });
    const [earnings, setEarnings] = useState(leerCache('closer:ganancias')?.datos || null);
    const [loading, setLoading] = useState(!recuerdo);
    const [openPool, setOpenPool] = useState(null);
    const [mesLlamada, setMesLlamada] = useState(() => localStorage.getItem('seguir:mes-llamada') || '');
    const elegirMes = (v) => { setMesLlamada(v); localStorage.setItem('seguir:mes-llamada', v); };
    const [poolItems, setPoolItems] = useState([]);
    const [poolLoading, setPoolLoading] = useState(false);
    const [poolFilters, setPoolFilters] = useState({ sub: '', days_since: '', programa: '', deuda: '' });
    // Buscador del pool: filtra en el cliente sobre lo que ya llegó, sin volver a pedir. Es una
    // lista de decenas de filas, no de miles: ir al backend por cada letra sería peor.
    const [poolQuery, setPoolQuery] = useState('');
    // La sección del pool abierto: al elegirlo desde el riel se baja hasta ella.
    const poolRef = useRef(null);

    // La pantalla completa de "Cargando seguimientos..." solo tiene sentido cuando no hay nada que
    // mostrar todavía (primer render o cambio de día). En una recarga por acción, la lista se
    // reemplaza en silencio para no hacer parpadear el panel entero.
    const loadedDateRef = useRef(recuerdo ? selectedDate : null);
    const loadedPoolRef = useRef(null);
    // Las filas entran escalonadas sólo en la tanda que reemplaza al esqueleto o que aparece al
    // desplegar una lista; una por una, después, entran sin esperar (ver `useVentanaDeEntrada`).
    // Una ventana por lista: la de "Asignados para hoy" y la del pool no se pisan.
    const [hoyEntrando, abrirEntradaDeHoy] = useVentanaDeEntrada();
    const [poolEntrando, abrirEntradaDelPool] = useVentanaDeEntrada();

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
    // renovación/upsell): no cambian de un minuto a otro como la lista de seguimientos — se piden
    // aparte y se refrescan solo con `refreshKey` (una venta nueva puede moverlas), no con cada
    // cambio de `selectedDate`.
    useEffect(() => {
        api.get('/closer/followups/earnings-stats')
            .then(res => { guardarCache('closer:ganancias', res.data); setEarnings(res.data); })
            .catch(err => console.error('Error cargando estadísticas de ganancia potencial', err));
    }, [refreshKey]);

    const fetchPool = useCallback(async () => {
        if (!openPool) return;
        const poolSignature = JSON.stringify([openPool, poolFilters]);
        const conEsqueleto = loadedPoolRef.current !== poolSignature;
        if (conEsqueleto) setPoolLoading(true);
        try {
            const params = new URLSearchParams({ tipo: openPool });
            if (poolFilters.sub) params.set('sub', poolFilters.sub);
            if (poolFilters.days_since) params.set('days_since', poolFilters.days_since);
            if (openPool === 'cerrada' && poolFilters.programa) params.set('programa', poolFilters.programa);
            if (openPool === 'cerrada' && poolFilters.deuda) params.set('deuda', poolFilters.deuda);
            const res = await api.get(`/closer/followups/pool?${params.toString()}`);
            setPoolItems(res.data.items);
        } catch (err) {
            console.error('Error cargando pool de seguimientos', err);
        } finally {
            loadedPoolRef.current = JSON.stringify([openPool, poolFilters]);
            setPoolLoading(false);
            if (conEsqueleto) abrirEntradaDelPool();
        }
    }, [openPool, poolFilters, refreshKey, abrirEntradaDelPool]);

    useEffect(() => { fetchPool(); }, [fetchPool]);

    // A quién seguir primero, en el mismo orden de prioridad que ya define `TIPOS` (cobros -> hot
    // -> fríos): primero lo asignado para hoy; si ya está todo resuelto, se busca en el pool sin
    // fecha con una consulta liviana (un solo tipo, se usa solo el primer item). Pedido del
    // usuario (28/ago/2026): "que sea uno [un botón] que me lleve a seguir a alguien... como
    // prioridad va a tomar algún cobro" — antes esta pestaña no exponía ningún lead concreto hacia
    // afuera, así que "Tu siguiente paso" no podía ofrecer una sola acción como sí hace con
    // Confirmar/Reportar.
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

    const togglePool = (tipo) => {
        // Abrir un pool es desplegar una lista: si ya estaba cargada (se cerró y se vuelve a abrir
        // la misma) las filas aparecen en este mismo render, sin esqueleto de por medio, y entran
        // escalonadas igual. Si hay que pedirla, la ventana se vuelve a abrir al llegar los datos.
        if (openPool !== tipo) abrirEntradaDelPool();
        setOpenPool(prev => (prev === tipo ? null : tipo));
        setPoolFilters({ sub: '', days_since: '', programa: '', deuda: '' });
        // El buscador se limpia con los demás filtros: arrastrarlo entre categorías dejaba la
        // lista nueva vacía sin motivo visible.
        setPoolQuery('');
    };
    useEffect(() => {
        if (openPool) poolRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [openPool]);

    // "Llamadas cerradas" abre el modal de seguimiento de cobro (segventa: deuda, plan de
    // cuotas, "¿qué pasó con el cobro?") — mismo modal que el resto de seguimientos, no el
    // resumen general del cliente (se quitó como destino por defecto).
    const openLead = (item, tipo) => onOpenLead(buildLeadPayload(item, tipo));

    // Los botones del pool: en el riel si está abierto (`rielPool` es su lugar), si no arriba de todo.
    const pool = <PoolBotones counts={poolCounts} abierto={openPool} onToggle={togglePool} enRiel={!!rielPool} />;
    const poolEnSuLugar = rielPool ? createPortal(pool, rielPool) : pool;
    const cuotas = <CuotasPorCobrar refreshKey={refreshKey} onOpen={(item) => openLead(item, 'cerrada')} />;

    // Mientras carga, la forma de lo que viene: la meta y una grilla de tarjetas en hueso (ver `Huesos.jsx`).
    if (loading) {
        return (
            <div className="space-y-6">
                {poolEnSuLugar}
                {cuotas}
                <Esqueleto rotulo="Cargando seguimientos…" className="space-y-6">
                    <div className="bg-[#111219]/95 border border-slate-900 rounded-[2rem] p-6 flex items-center gap-6 flex-wrap" aria-hidden="true">
                        <Hueso alto={32} ancho={84} style={{ margin: '4px 0' }} />
                        <div className="flex-1 min-w-[180px]">
                            <b className="text-sm font-black text-white block">Objetivo de seguimientos del día</b>
                            <Renglon alto={24}><Hueso alto={10} ancho="36%" /></Renglon>
                            <Hueso alto={8} radio={999} style={{ marginTop: 8 }} />
                        </div>
                    </div>
                    <div className="sg-grid">{[0, 1, 2, 3, 4, 5].map(i => <HuesoCard key={i} paso={i + 1} />)}</div>
                </Esqueleto>
            </div>
        );
    }

    // Todos los asignados hasta hoy, de los tres tipos (Mario, 07/12/2026: antes solo se veían los cobros
    // y decía «todos resueltos» con 10 de llamadas pendientes). Mario, 08/12: por tipo, primero las
    // llamadas no tomadas, después las tomadas y los cobros (`ORDEN_TIPOS`); adentro de cada tipo, el
    // más atrasado primero. El filtro de mes mira la fecha de la llamada.
    const asignados = ORDEN_TIPOS.flatMap(tipo => (grouped[tipo] || []).map(item => ({ item, tipo })));
    const todos = asignados.filter(x => enMes(x.item.call_date, mesLlamada));
    const porTipo = (a, b) => (ORDEN_TIPOS.indexOf(a.tipo) - ORDEN_TIPOS.indexOf(b.tipo))
        || ((b.item.dias_retraso || 0) - (a.item.dias_retraso || 0));
    const atrasados = todos.filter(x => (x.item.dias_retraso || 0) > 0).sort(porTipo);
    const paraHoy = todos.filter(x => (x.item.dias_retraso || 0) <= 0).sort(porTipo);
    const totalPotencial = todos.reduce((s, x) => s + estimateEarning(x.item, x.tipo, earnings), 0);
    const q = poolQuery.trim().toLowerCase();
    const poolVisibles = q ? poolItems.filter(item => textoDeItem(item).includes(q)) : poolItems;

    // Una grilla por tipo, con su rótulo, en el orden de `ORDEN_TIPOS`.
    const grilla = (lista) => ORDEN_TIPOS.filter(t => lista.some(x => x.tipo === t)).map(t => {
        const deTipo = lista.filter(x => x.tipo === t);
        return (
            <div key={t} className="sg-tipo">
                <div className={`sg-tipo__cab sg-tipo__cab--${TIPOS[t].cls}`}>
                    <span aria-hidden="true">{TIPOS[t].icon}</span>{TIPOS[t].label}<b>{deTipo.length}</b>
                </div>
                <div className="sg-grid">
                    {deTipo.map(({ item, tipo }, i) => (
                        <SeguimientoCard key={`${tipo}-${item.id}`} item={item} tipo={tipo} earnings={earnings} orden={i}
                            escalonar={hoyEntrando} onClick={() => openLead(item, tipo)} />
                    ))}
                </div>
            </div>
        );
    });

    return (
        <div className="space-y-6">
            {poolEnSuLugar}

            {/* Lo primero: las cuotas que hay que cobrar (vencidas, de hoy y de la semana). */}
            {cuotas}

            {/* Lo que se abrió del pool, arriba de todo: se eligió desde el riel y tiene que verse. */}
            {openPool && (
                <section className="sg-sec sg-sec--pool" ref={poolRef}>
                    <div className="sg-sec__cab">
                        <span className="sg-sec__ico" aria-hidden="true">{TIPOS[openPool].icon}</span>
                        <div className="flex-1 min-w-0">
                            <h3>Pool · {TIPOS[openPool].label}</h3>
                            <p>{TIPOS[openPool].desc}. Elegí a quién seguir.</p>
                        </div>
                        <IconButton icon={<X size={16} />} label="Cerrar el pool" size="sm" onClick={() => togglePool(openPool)} />
                    </div>
                    <div className="flex flex-wrap gap-2 mb-4">
                        <input
                            type="search"
                            value={poolQuery}
                            onChange={(e) => setPoolQuery(e.target.value)}
                            placeholder="Buscar por nombre, @ig, teléfono…"
                            aria-label="Buscar en el pool"
                            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200 placeholder:text-slate-600 min-w-[220px] flex-1"
                        />
                        <Select size="sm" value={poolFilters.days_since} label="Fecha de la call"
                            onChange={(v) => setPoolFilters(prev => ({ ...prev, days_since: v }))}
                            options={[{ value: '', label: 'Fecha de la call: cualquiera' }, { value: '14', label: 'Últimos 14 días' },
                                { value: '30', label: 'Entre 15 y 30 días' }, { value: '+30', label: 'Más de 30 días' }]} />
                        {openPool === 'cerrada' && (
                            <>
                                <Select size="sm" value={poolFilters.programa} label="Programa"
                                    onChange={(v) => setPoolFilters(prev => ({ ...prev, programa: v }))}
                                    options={[{ value: '', label: 'Programa: todos' }, { value: 'AL', label: 'Ace Learners' },
                                        { value: 'RR', label: 'Residency Roadmap' }, { value: 'SI', label: 'Specialist Initiative' }]} />
                                <Select size="sm" value={poolFilters.deuda} label="Deuda"
                                    onChange={(v) => setPoolFilters(prev => ({ ...prev, deuda: v }))}
                                    options={[{ value: '', label: 'Deuda: cualquiera' }, { value: 'con', label: 'Con saldo pendiente' },
                                        { value: 'sin', label: 'Al día' }]} />
                            </>
                        )}
                    </div>
                    {poolLoading ? (
                        <Esqueleto rotulo="Cargando el pool…" className="sg-grid">
                            {[0, 1, 2, 3].map(i => <HuesoCard key={i} paso={i} />)}
                        </Esqueleto>
                    ) : poolVisibles.length === 0 ? (
                        <div className="sg-vacio">
                            {q && poolItems.length > 0
                                ? `Ninguno de los ${poolItems.length} coincide con «${poolQuery.trim()}».`
                                : 'Sin leads en esta categoría con estos filtros.'}
                        </div>
                    ) : (
                        <>
                            {q && <div className="text-[11px] font-bold text-slate-500 mb-2">{`${poolVisibles.length} de ${poolItems.length}`}</div>}
                            <div className="sg-grid">
                                {poolVisibles.map((item, i) => (
                                    <SeguimientoCard key={item.id} item={item} tipo={openPool} earnings={earnings} orden={i}
                                        escalonar={poolEntrando} onClick={() => openLead(item, openPool)} />
                                ))}
                            </div>
                        </>
                    )}
                </section>
            )}

            {/* Meta diaria + ganancia potencial de lo asignado */}
            <div className="bg-[#111219]/95 border border-slate-900 rounded-[2rem] p-6 flex items-center gap-6 flex-wrap">
                <div className="text-4xl font-black text-white">{goal.hechos}<span className="text-lg text-slate-500">/{goal.meta}</span></div>
                <div className="flex-1 min-w-[180px]">
                    <b className="text-sm font-black text-white block">Objetivo de seguimientos del día</b>
                    <span className="text-xs text-slate-400">
                        {goal.faltan > 0 ? `Te faltan ${goal.faltan} para la meta.` : 'Meta cumplida. 🏅'}
                    </span>
                    <div className="h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden mt-2">
                        <div className="h-full rounded-full bg-gradient-to-r from-pink-500 to-violet-500 transition-all" style={{ width: `${goal.pct}%` }} />
                    </div>
                </div>
                {earnings && todos.length > 0 && (
                    <div className="text-right pl-6 border-l border-slate-900 shrink-0">
                        <div className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--ln-brand-2-text, #8C99E0)' }}>Ganancia potencial</div>
                        <div className="text-3xl font-black" style={{ color: 'var(--ln-success-text, #7DEAC0)' }}>{money(totalPotencial)}</div>
                    </div>
                )}
            </div>

            {asignados.length > 0 && (
                <div className="sg-filtro">
                    <Select size="sm" value={mesLlamada} label="Mes de la llamada" onChange={elegirMes} options={MESES_LLAMADA} />
                    {mesLlamada && <span>{todos.length} de {asignados.length}</span>}
                </div>
            )}

            {todos.length === 0 && (
                <div className="sg-vacio sg-vacio--ok">
                    {asignados.length ? 'No hay seguimientos de llamadas de ese mes.' : '✓ No tenés seguimientos atrasados ni para hoy.'}
                </div>
            )}

            {atrasados.length > 0 && (
                <section className="sg-sec sg-sec--atrasados">
                    <div className="sg-sec__cab">
                        <span className="sg-sec__ico" aria-hidden="true"><AlarmClock size={18} /></span>
                        <div className="flex-1 min-w-0">
                            <h3>Atrasados</h3>
                            <p>Traban el reporte del día hasta que los resuelvas</p>
                        </div>
                        <span className="sg-sec__n">{atrasados.length}</span>
                    </div>
                    {grilla(atrasados)}
                </section>
            )}

            {paraHoy.length > 0 && (
                <section className="sg-sec">
                    <div className="sg-sec__cab">
                        <span className="sg-sec__ico" aria-hidden="true"><CalendarClock size={18} /></span>
                        <div className="flex-1 min-w-0">
                            <h3>Para hoy</h3>
                            <p>Llamadas no tomadas, tomadas y cobros</p>
                        </div>
                        <span className="sg-sec__n">{paraHoy.length}</span>
                    </div>
                    {grilla(paraHoy)}
                </section>
            )}
        </div>
    );
};

export default SeguimientosPane;
