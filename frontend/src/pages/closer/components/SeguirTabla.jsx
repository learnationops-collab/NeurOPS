// La tabla de una pestaña de Seguir (Mario, 13/12/2026: «el formato de tabla, adaptarlo para todo lo demás»):
// los seguimientos de un tipo, atrasados y de hoy, y los del pool sin fecha si se tildan en «Cuándo».
// Los filtros son desplegables con tildes; sin nada tildado, atrasados y de hoy. Tocar una fila abre el seguimiento.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlarmClock, ArrowDown, ArrowUp, CalendarClock, DollarSign, Hash, Hourglass, Inbox, Megaphone, PhoneCall, GraduationCap } from 'lucide-react';
import GruposCobro from './GruposCobro';
import { nuevaRegla, pasaReglas, grupo, hojas, compilar, usePersonal } from './Reglas';
import { Hueso, escalonDe, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
import api from '../../../services/api';
import { TIPOS, estadoDe, estimateEarning, money, resultChip, retrasoWhen } from './seguimientosPiezas';

const PROGRAMAS = { AL: 'Ace Learners', RR: 'Residency Roadmap', SI: 'Specialist Initiative' };
const TONO = { 'late-v6': 'rose', 'now-v6': 'amber', 'soon-v6': 'azul' };

const reglasPorDefecto = () => grupo([nuevaRegla('cuando')]);
const opcionesDe = (filas, de) => [...new Set(filas.map(f => de(f.item)).filter(Boolean))].sort().map(v => ({ value: v, label: String(v) }));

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
 * verPool: sube cada vez que el riel pide ver el pool sin fecha de esta pestaña.
 * excluir: clientes que ya están en otra tabla (las cuotas, en Cobros).
 */
export default function SeguirTabla({ busqueda = '', tipo, items, poolCount = 0, verPool = 0, earnings, onOpen, refreshKey = 0, excluir = null, titulo = null, escalonar = false }) {
    const cobro = tipo === 'cerrada';
    const [arbol, cambiar] = usePersonal('tabla-' + tipo, reglasPorDefecto);
    const conPool = hojas(arbol).some(r => r.prop === 'cuando' && r.vals.includes('pool'));
    const sumarPool = () => {
        if (!conPool) cambiar(grupo([arbol, nuevaRegla('cuando', { vals: ['pool'] })], 'o'));
    };
    const pedidoDelRiel = useRef(verPool);
    useEffect(() => {
        if (verPool === pedidoDelRiel.current) return;
        pedidoDelRiel.current = verPool;
        sumarPool();
    }, [verPool]); // eslint-disable-line react-hooks/exhaustive-deps
    const [orden, setOrden] = useState({ col: 'cuando', dir: 1 });
    const [pool, setPool] = useState(null);
    const [entrando, abrirEntrada] = useVentanaDeEntrada();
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
        const vistos = new Set();
        const de = (lista, sinFecha) => (lista || []).flatMap(item => {
            if (vistos.has(item.id) || (excluir && excluir.has(item.client_id))) return [];
            vistos.add(item.id);
            const dias = item.dias_retraso || 0;
            return [{ item, sinFecha, peso: sinFecha ? 1e6 : -dias, gana: estimateEarning(item, tipo, earnings) }];
        });
        return [...de(items, false), ...(conPool ? de(pool, true) : [])];
    }, [items, pool, conPool, excluir, tipo, earnings]);

    // Las opciones de las reglas salen de lo que hay en la tabla.
    const propiedades = useMemo(() => [
        { clave: 'cuando', label: 'Cuándo', icon: <CalendarClock size={14} />, color: '#d9a441', tipo: 'lista', placeholder: 'Atrasados y para hoy', opciones: [] },
        { clave: 'llamada', label: 'Llamada', icon: <Hourglass size={14} />, color: '#8B5CF6', tipo: 'tiempo', unidad: 'semanas', valor: (i) => i.days_since_call ?? null },
        ...(cobro
            ? [{ clave: 'programa', label: 'Programa', icon: <GraduationCap size={14} />, color: '#3B82F6', tipo: 'lista',
                opciones: opcionesDe(filas, i => i.programa_nombre || PROGRAMAS[i.programa_code]), valor: (i) => i.programa_nombre || PROGRAMAS[i.programa_code] }]
            : [{ clave: 'resultado', label: 'Resultado', icon: <PhoneCall size={14} />, color: '#3B82F6', tipo: 'lista',
                opciones: opcionesDe(filas, i => resultChip(i.closer_result)?.label), valor: (i) => resultChip(i.closer_result)?.label },
            { clave: 'intento', label: 'Intento', icon: <Hash size={14} />, color: '#FF3FA4', tipo: 'lista',
                opciones: [1, 2, 3].map(n => ({ value: n, label: `Seguimiento ${n}` })), valor: (i) => i.seguimiento_intento }]),
        { clave: 'origen', label: 'Origen', icon: <Megaphone size={14} />, color: '#8B5CF6', tipo: 'lista', opciones: opcionesDe(filas, i => i.origin), valor: (i) => i.origin },
        { clave: 'gana', label: cobro ? 'Comisión' : 'Podrías ganar', icon: <DollarSign size={14} />, color: '#2fbf8f', tipo: 'numero', prefijo: '$',
            valor: (i) => estimateEarning(i, tipo, earnings) },
    ], [filas, cobro, tipo, earnings]);

    const visibles = useMemo(() => {
        const col = COLUMNAS(cobro).find(c => c.clave === orden.col);
        const prueba = compilar(arbol, r => r.prop === 'cuando'
            ? f => r.vals.includes(f.sinFecha ? 'pool' : f.peso < 0 ? 'atrasados' : 'hoy')
            : f => pasaReglas(f.item, [r], propiedades));
        const normalizar = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const consulta = normalizar(busqueda.trim());
        const lista = filas.filter(f => (!consulta || normalizar(f.item.lead_name).includes(consulta)) && (!prueba || prueba(f)));
        return col?.ordena ? lista.sort((a, b) => col.ordena(a, b) * orden.dir) : lista;
    }, [filas, arbol, propiedades, orden, cobro, busqueda]);

    const nAtrasados = (items || []).filter(i => (i.dias_retraso || 0) > 0 && !(excluir && excluir.has(i.client_id))).length;
    const nHoy = (items || []).filter(i => (i.dias_retraso || 0) <= 0 && !(excluir && excluir.has(i.client_id))).length;
    // En Cobros, si las cuotas ya los muestran a todos y no hay pool, esta tabla no aporta.
    if (titulo && nAtrasados + nHoy === 0 && !poolCount) return null;

    const CUANDO = [
        { value: 'atrasados', label: 'Atrasados', meta: String(nAtrasados), icon: <AlarmClock size={14} />, iconColor: 'var(--cl-mal, #F5A99C)' },
        { value: 'hoy', label: 'Para hoy', meta: String(nHoy), icon: <CalendarClock size={14} />, iconColor: 'var(--cl-aviso, #F3D08A)' },
        { value: 'pool', label: 'Sin fecha', meta: String(poolCount), icon: <Inbox size={14} />, iconColor: 'var(--cl-azul, #BFD3FF)' },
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
                <GruposCobro clave={'tabla-' + tipo} arbol={arbol} cambiar={cambiar} orden={orden} setOrden={setOrden}
                    propiedades={[{ ...propiedades[0], opciones: CUANDO }, ...propiedades.slice(1)]}
                    limpiar={() => { cambiar(reglasPorDefecto()); setOrden({ col: 'cuando', dir: 1 }); }} />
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
                        ? <>Al día. <button type="button" onClick={sumarPool}>Ver los {poolCount} sin fecha</button></>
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
