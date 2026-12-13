// La tabla de una pestaña de Seguir (Mario, 13/12/2026: «el formato de tabla, adaptarlo para todo lo demás»):
// los seguimientos de un tipo, atrasados y de hoy, y los del pool sin fecha si se tildan en «Cuándo».
// Los filtros son desplegables con tildes; sin nada tildado, atrasados y de hoy. Tocar una fila abre el seguimiento.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlarmClock, ArrowDown, ArrowUp, CalendarClock, CalendarDays, Inbox, PhoneCall, GraduationCap } from 'lucide-react';
import { Select } from '../../../components/standard';
import { Hueso, escalonDe, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
import api from '../../../services/api';
import { TIPOS, enMes, estadoDe, estimateEarning, money, resultChip, retrasoWhen } from './seguimientosPiezas';

const MESES = [
    { value: 'este', label: 'Este mes', icon: <CalendarDays size={14} /> },
    { value: 'pasado', label: 'Mes pasado', icon: <CalendarDays size={14} /> },
    { value: 'antes', label: 'Más viejas', icon: <CalendarDays size={14} /> },
];
const PROGRAMAS = { AL: 'Ace Learners', RR: 'Residency Roadmap', SI: 'Specialist Initiative' };
const TONO = { 'late-v6': 'rose', 'now-v6': 'amber', 'soon-v6': 'azul' };

const useLista = (clave) => {
    const [v, setV] = useState(() => { try { const x = JSON.parse(localStorage.getItem(clave) || '[]'); return Array.isArray(x) ? x : []; } catch { return []; } });
    return [v, (n) => { setV(n); localStorage.setItem(clave, JSON.stringify(n)); }];
};

const COLUMNAS = (cobro) => [
    { clave: 'lead', label: cobro ? 'Cliente' : 'Lead', ordena: (a, b) => a.item.lead_name.localeCompare(b.item.lead_name, 'es') },
    { clave: 'estado', label: 'Estado' },
    { clave: 'extra', label: cobro ? 'Programa' : 'Resultado' },
    { clave: 'cuando', label: 'Cuándo', ordena: (a, b) => a.peso - b.peso },
    ...(cobro ? [] : [{ clave: 'llamada', label: 'Llamada', ordena: (a, b) => (a.item.days_since_call ?? 1e6) - (b.item.days_since_call ?? 1e6) }]),
    { clave: 'gana', label: cobro ? 'Comisión' : 'Podrías ganar', cls: 'cz-th--der', ordena: (a, b) => a.gana - b.gana },
];

/**
 * tipo: 'cerrada' | 'tomada' | 'no_tomada'. items: los asignados hasta hoy. poolCount: cuántos hay sin fecha.
 * cuando / onCuando: lo tildado en «Cuándo» (lo guarda el panel: el riel también abre el pool).
 * excluir: clientes que ya están en otra tabla (las cuotas, en Cobros).
 */
export default function SeguirTabla({ tipo, items, poolCount = 0, cuando, onCuando, earnings, onOpen, refreshKey = 0, excluir = null, titulo = null, escalonar = false }) {
    const cobro = tipo === 'cerrada';
    const [meses, setMeses] = useLista(`seguir:meses-${tipo}`);
    const [extras, setExtras] = useLista(`seguir:extra-${tipo}`);
    const [orden, setOrden] = useState({ col: 'cuando', dir: 1 });
    const [pool, setPool] = useState(null);
    const [entrando, abrirEntrada] = useVentanaDeEntrada();
    const conPool = cuando.includes('pool');
    const pedido = useRef(false);

    useEffect(() => {
        if (!conPool) return undefined;
        let vivo = true;
        api.get(`/closer/followups/pool?tipo=${tipo}`)
            .then(res => { if (vivo) { setPool(res.data.items || []); if (!pedido.current) { pedido.current = true; abrirEntrada(); } } })
            .catch(err => { console.error('Error cargando el pool de seguimientos', err); if (vivo) setPool([]); });
        return () => { vivo = false; };
    }, [conPool, tipo, refreshKey, abrirEntrada]);

    const filas = useMemo(() => {
        const ver = cuando.length ? cuando : ['atrasados', 'hoy'];
        const vistos = new Set();
        const de = (lista, sinFecha) => (lista || []).flatMap(item => {
            if (vistos.has(item.id) || (excluir && excluir.has(item.client_id))) return [];
            vistos.add(item.id);
            const dias = item.dias_retraso || 0;
            if (!sinFecha && !ver.includes(dias > 0 ? 'atrasados' : 'hoy')) return [];
            return [{ item, sinFecha, peso: sinFecha ? 1e6 : -dias, gana: estimateEarning(item, tipo, earnings) }];
        });
        return [...de(items, false), ...(conPool ? de(pool, true) : [])];
    }, [items, pool, conPool, cuando, excluir, tipo, earnings]);

    // Las opciones del tercer filtro salen de lo que hay: resultados de la llamada, o programas en Cobros.
    const opcionesExtra = useMemo(() => {
        const mapa = new Map();
        filas.forEach(({ item }) => {
            if (cobro) { if (item.programa_code) mapa.set(item.programa_code, PROGRAMAS[item.programa_code] || item.programa_nombre || item.programa_code); }
            else { const r = resultChip(item.closer_result); if (r) mapa.set(r.label, r.label); }
        });
        return [...mapa].map(([value, label]) => ({ value, label, icon: cobro ? <GraduationCap size={14} /> : <PhoneCall size={14} /> }));
    }, [filas, cobro]);

    const visibles = useMemo(() => {
        const col = COLUMNAS(cobro).find(c => c.clave === orden.col);
        const pasa = ({ item }) => (meses.length === 0 || meses.some(m => enMes(item.call_date, m)))
            && (extras.length === 0 || extras.includes(cobro ? item.programa_code : resultChip(item.closer_result)?.label));
        const lista = filas.filter(pasa);
        return col?.ordena ? lista.sort((a, b) => col.ordena(a, b) * orden.dir) : lista;
    }, [filas, meses, extras, orden, cobro]);

    const nAtrasados = (items || []).filter(i => (i.dias_retraso || 0) > 0 && !(excluir && excluir.has(i.client_id))).length;
    const nHoy = (items || []).filter(i => (i.dias_retraso || 0) <= 0 && !(excluir && excluir.has(i.client_id))).length;
    // En Cobros, si las cuotas ya los muestran a todos y no hay pool, esta tabla no aporta.
    if (titulo && nAtrasados + nHoy === 0 && !poolCount) return null;

    const CUANDO = [
        { value: 'atrasados', label: 'Atrasados', meta: String(nAtrasados), icon: <AlarmClock size={14} />, iconColor: '#F5A99C' },
        { value: 'hoy', label: 'Para hoy', meta: String(nHoy), icon: <CalendarClock size={14} />, iconColor: '#F3D08A' },
        { value: 'pool', label: 'Sin fecha', meta: String(poolCount), icon: <Inbox size={14} />, iconColor: '#BFD3FF' },
    ];
    const columnas = COLUMNAS(cobro);
    const ordenar = (col) => setOrden(o => (o.col === col ? { col, dir: -o.dir } : { col, dir: col === 'gana' ? -1 : 1 }));
    const total = visibles.reduce((s, f) => s + f.gana, 0);
    const cargandoPool = conPool && pool === null;
    const T = TIPOS[tipo];

    return (
        <section className={`sg-sec st st--${T.cls}`}>
            <div className="st-filtros">
                {titulo && <h3 className="st-titulo"><T.Icono size={16} aria-hidden="true" />{titulo}</h3>}
                <Select size="sm" multiple value={cuando} options={CUANDO} onChange={onCuando} label="Cuándo" placeholder="Atrasados y para hoy" />
                <Select size="sm" multiple value={meses} options={MESES} onChange={setMeses} label="Mes de la llamada" placeholder="Llamadas de cualquier mes" />
                {opcionesExtra.length > 1 && (
                    <Select size="sm" multiple value={extras.filter(v => opcionesExtra.some(o => o.value === v))} options={opcionesExtra} onChange={setExtras}
                        label={cobro ? 'Programa' : 'Resultado'} placeholder={cobro ? 'Todos los programas' : 'Cualquier resultado'} />
                )}
                <span className="st-cuenta">
                    <b key={visibles.length}>{visibles.length}</b>
                    {earnings && total > 0 && <em title={cobro ? 'Tu comisión sobre lo que deben' : 'Tu comisión estimada si cierran'}>{money(total)}</em>}
                </span>
            </div>

            {cargandoPool && visibles.length === 0 ? (
                <div className="cz-tabla-caja" aria-busy="true">
                    {[0, 1, 2].map(i => (
                        <div key={i} className="cz-hueso" aria-hidden="true">
                            <Hueso alto={14} ancho="26%" paso={i} /><Hueso alto={22} ancho={130} radio={6} paso={i} />
                            <Hueso alto={22} ancho={84} radio={999} paso={i} style={{ marginLeft: 'auto' }} /><Hueso alto={16} ancho={54} paso={i} />
                        </div>
                    ))}
                </div>
            ) : visibles.length === 0 ? (
                <div className="sg-vacio st-vacio">
                    {filas.length ? 'Ninguno con estos filtros.' : poolCount && !conPool
                        ? <>Al día. <button type="button" onClick={() => onCuando([...cuando, 'pool'])}>Ver los {poolCount} sin fecha</button></>
                        : 'Al día.'}
                </div>
            ) : (
                <div className="cz-tabla-caja">
                    <table className="cz-tabla st-tabla">
                        <thead>
                            <tr>
                                {columnas.map(col => (
                                    <th key={col.clave} className={col.cls} scope="col"
                                        aria-sort={orden.col === col.clave ? (orden.dir > 0 ? 'ascending' : 'descending') : undefined}>
                                        {col.ordena ? (
                                            <button type="button" onClick={() => ordenar(col.clave)} className={orden.col === col.clave ? 'is-activo' : ''}>
                                                {col.label}
                                                {orden.col === col.clave && (orden.dir > 0 ? <ArrowUp size={12} aria-hidden="true" /> : <ArrowDown size={12} aria-hidden="true" />)}
                                            </button>
                                        ) : col.label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {visibles.map(({ item, sinFecha, gana }, i) => {
                                const when = sinFecha ? { cls: 'soon-v6', text: 'Sin fecha' } : retrasoWhen(item.dias_retraso || 0);
                                const estado = estadoDe(item, tipo);
                                const res = resultChip(item.closer_result);
                                const tono = sinFecha ? 'azul' : TONO[when.cls];
                                return (
                                    <tr key={item.id} className={`cz-fila st-fila st-fila--${tono}`} onClick={() => onOpen(item, tipo)}
                                        style={{ '--u': sinFecha ? 0.2 : Math.min(1, 0.35 + ((item.dias_retraso || 0) / 30) * 0.65),
                                            animationDelay: `${escalonar || entrando ? escalonDe(i) : 0}ms` }}>
                                        <td className="cz-cliente st-lead">
                                            <button type="button" className="cz-nombre" onClick={(e) => { e.stopPropagation(); onOpen(item, tipo); }}>{item.lead_name}</button>
                                            <small>{[item.origin, item.owner_closer_name ? `de ${item.owner_closer_name}` : null].filter(Boolean).join(' · ') || 'Sin origen'}</small>
                                        </td>
                                        <td><small className={`estado-v6 ${estado.tono || ''}`}><i aria-hidden="true" /><span>{estado.texto}</span></small></td>
                                        <td className="st-extra">
                                            {cobro ? (item.programa_nombre || <span className="cz-nada">—</span>)
                                                : res ? <small className={`meta-v6 ${res.cls}`}>{res.label}</small> : <span className="cz-nada">—</span>}
                                            {!cobro && item.seguimiento_sub && <small className="meta-v6">{item.seguimiento_sub}</small>}
                                        </td>
                                        <td className="cz-vence"><span>{when.text}</span></td>
                                        {!cobro && <td className="st-llamada">{item.days_since_call != null ? `hace ${item.days_since_call} d` : <span className="cz-nada">—</span>}</td>}
                                        <td className="cz-monto">{earnings ? <b>{money(gana)}</b> : <span className="cz-nada">—</span>}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
