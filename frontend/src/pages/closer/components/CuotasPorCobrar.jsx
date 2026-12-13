// Cuotas por cobrar, arriba de todo en Seguir (Mario, 12/12/2026: «lo primero que me debería aparecer es
// las cuotas que tengo pendientes de cobrar… esta persona hizo una seña, le toca pagar hoy»). Una tarjeta por
// cliente; tocarla abre su cobro (el mismo modal de «Cobros»). «Mías» por defecto; un admin puede ver «Todas».
// Filtros (ADR-W572): cuándo vence (o venció), señas por convertir o cuotas de quienes ya pagan, y si es
// cobrable. Cada tarjeta se marca cobrable o no, y «Pedir update» le pregunta a quien le cobra qué pasó.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, CalendarCheck, CircleDollarSign, Clock, Reply, PhoneCall, Send, ThumbsDown, ThumbsUp, Wallet } from 'lucide-react';
import { Aura, Input, Segmented, Select } from '../../../components/standard';
import toast from 'react-hot-toast';
import { Hueso, escalonDe, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
import api from '../../../services/api';
import { guardarCache, leerCache } from '../../../services/cacheDeVistas';
import { money } from './seguimientosPiezas';
import PedirUpdateCobro from './PedirUpdateCobro';

const CLAVE = 'closer:cuotas-por-cobrar';
const ALCANCES = [{ value: 'mias', label: 'Mías' }, { value: 'todas', label: 'Todas' }];

const GRUPOS = [
    { clave: 'vencidas', label: 'vencidas', cls: 'rose', es: (d) => d < 0 },
    { clave: 'hoy', label: 'hoy', cls: 'amber', es: (d) => d === 0 },
    { clave: 'semana', label: 'por vencer', cls: 'emerald', es: (d) => d > 0 },
];
const grupoDe = (dias) => GRUPOS.find(g => g.es(dias));

// Rango de días respecto de hoy (negativo = vencida hace N días).
const INF = 100000;
// Desplegable con tildes (Mario: «permíteme seleccionar más de uno»): sin nada tildado, vencidas y próximos 7 días.
const CUANDO_DEFECTO = [-INF, 7];
const CUANDO = [
    { value: 'hoy', label: 'Vencen hoy', rango: [0, 0] },
    { value: 'prox7', label: 'Por vencer · 7 días', rango: [0, 7] },
    { value: 'prox14', label: 'Por vencer · 14 días', rango: [0, 14] },
    { value: 'venc7', label: 'Vencidas · últimos 7 días', rango: [-7, -1] },
    { value: 'venc30', label: 'Vencidas · último mes', rango: [-30, -1] },
    { value: 'venc45', label: 'Vencidas · hasta 45 días', rango: [-45, -1] },
    { value: 'venc30mas', label: 'Vencidas · más de 30 días', rango: [-INF, -31] },
    { value: 'vencidas', label: 'Todas las vencidas', rango: [-INF, -1] },
    { value: 'rango', label: 'Elegir fechas…', rango: null },
];
const TIPOS = [
    { value: '', label: 'Señas y cuotas' },
    { value: 'sena', label: 'Señas por convertir' },
    { value: 'cuota', label: 'Cuotas de quienes ya pagan' },
];
const COBRABLE = [
    { value: '', label: 'Cobrables y sin marcar' },
    { value: 'si', label: 'Cobrables' },
    { value: 'sin', label: 'Sin marcar' },
    { value: 'no', label: 'No cobrables' },
    { value: 'todas', label: 'Todas' },
];
const pasaCobrable = (c, filtro) => ({
    '': c !== false, si: c === true, sin: c == null, no: c === false, todas: true,
}[filtro]);

const isoHoy = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const diasDesdeHoy = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${isoHoy()}T00:00:00`)) / 864e5);

const cuando = (dias, fecha) => {
    if (dias < 0) return `${-dias}d atrasada`;
    if (dias === 0) return 'Hoy';
    if (dias === 1) return 'Mañana';
    return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' });
};

const recordar = (k, def) => localStorage.getItem(`seguir:cuotas-${k}`) ?? def;
const useRecordadoLista = (k) => {
    const [v, setV] = useState(() => { try { const x = JSON.parse(recordar(k, '[]')); return Array.isArray(x) ? x : []; } catch { return []; } });
    return [v, (nuevo) => { setV(nuevo); localStorage.setItem(`seguir:cuotas-${k}`, JSON.stringify(nuevo)); }];
};
const useRecordado = (k, def) => {
    const [v, setV] = useState(() => recordar(k, def));
    return [v, (nuevo) => { setV(nuevo); localStorage.setItem(`seguir:cuotas-${k}`, nuevo); }];
};

// El total cuenta hasta su valor al entrar y cada vez que cambia.
const quieto = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const useCuenta = (valor, ms = 700) => {
    const [v, setV] = useState(quieto ? valor : 0);
    const desde = useRef(0);
    useEffect(() => {
        if (quieto) return undefined;
        const ini = desde.current;
        const t0 = performance.now();
        let id;
        const paso = (t) => {
            const p = Math.min(1, (t - t0) / ms);
            setV(ini + (valor - ini) * (1 - (1 - p) ** 3));
            if (p < 1) id = requestAnimationFrame(paso);
            else desde.current = valor;
        };
        id = requestAnimationFrame(paso);
        return () => cancelAnimationFrame(id);
    }, [valor, ms]);
    return quieto ? valor : v;
};

const tipoDe = (item) => {
    const c = item.cuota;
    if (c.agendado) return { icon: <PhoneCall size={15} />, txt: item.tras_sena ? 'Seña · agendado' : 'Agendado', tip: 'Cobro agendado para esta fecha' };
    if (item.tras_sena) return { icon: <CircleDollarSign size={15} />, txt: 'Saldo seña', tip: 'Dejó una seña: le toca pagar el resto' };
    return { icon: <CalendarCheck size={15} />, txt: item.cuotas_plan ? `Cuota ${c.numero_cuota} de ${item.cuotas_plan}` : `Cuota ${c.numero_cuota || ''}`, tip: 'Cuota del plan' };
};

const Pedido = ({ pedido }) => {
    if (!pedido) return <span className="cz-nada" aria-label="Sin update">—</span>;
    if (pedido.respondido) {
        return <span className="cz-pedido cz-pedido--ok" title={pedido.respuesta || ''}><Reply size={12} aria-hidden="true" />{pedido.para || 'Respondió'}</span>;
    }
    return <span className="cz-pedido cz-pedido--espera" title="Update pedido, sin respuesta todavía"><Clock size={12} aria-hidden="true" />{pedido.para || 'Triage'}</span>;
};

// 👍 / 👎 en una sola píldora: marcan cobrable o no; tocar la marcada la quita.
export const Voto = ({ valor, onVotar, etiqueta = '' }) => (
    <span className="cz-voto" role="group" aria-label="¿Cobrable?">
        <button type="button" className="cz-voto__si" aria-pressed={valor === true} title={valor === true ? 'Cobrable · tocá para quitar' : `Marcar ${etiqueta}cobrable`}
            onClick={(e) => { e.stopPropagation(); onVotar(valor === true ? null : true); }}><ThumbsUp size={14} aria-hidden="true" /></button>
        <button type="button" className="cz-voto__no" aria-pressed={valor === false} title={valor === false ? 'No cobrable · tocá para quitar' : `Marcar ${etiqueta}no cobrable`}
            onClick={(e) => { e.stopPropagation(); onVotar(valor === false ? null : false); }}><ThumbsDown size={14} aria-hidden="true" /></button>
    </span>
);

// La barrita de urgencia: más atrasada, más alta su intensidad (0 a 1, tope a los 60 días).
const urgencia = (dias) => (dias >= 0 ? 0.25 : Math.min(1, 0.4 + (-dias / 60) * 0.6));

const CuotaFila = ({ item, orden, escalonar, elegido, onElegir, onOpen, onMarcar, onPedir }) => {
    const c = item.cuota;
    const mas = item.cuotas.length - 1;
    const tipo = tipoDe(item);
    const g = grupoDe(c.dias);
    return (
        <tr className={`cz-fila cz-fila--${g.cls}${item.cobrable === false ? ' cz-fila--no' : ''}${elegido ? ' is-elegida' : ''}`} onClick={() => onOpen(item)}
            style={{ '--u': urgencia(c.dias), animationDelay: `${escalonar ? escalonDe(orden) : 0}ms` }}>
            <td className="cz-check" onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" checked={elegido} onChange={onElegir} aria-label={`Elegir a ${item.lead_name}`} />
            </td>
            <td className="cz-cliente">
                <button type="button" className="cz-nombre" onClick={(e) => { e.stopPropagation(); onOpen(item); }}>{item.lead_name}</button>
                {item.programa_nombre && <small>{item.programa_nombre}</small>}
            </td>
            <td className="cz-tipo"><span title={tipo.tip}>{tipo.icon}{tipo.txt}</span></td>
            <td className="cz-vence"><span>{cuando(c.dias, c.fecha_vencimiento)}</span></td>
            <td className="cz-monto">
                {mas > 0 && <small title={`${mas} cuota${mas === 1 ? '' : 's'} más · ${money(item.por_cobrar)} en total`}>+{mas}</small>}
                <b>{money(c.monto)}</b>
            </td>
            <td className="cz-update"><Pedido pedido={item.pedido} /></td>
            <td className="cz-acciones">
                <Voto valor={item.cobrable} onVotar={(v) => onMarcar([item], v)} />
                <button type="button" className="cz-pedir" title={`Pedir update${item.cobra ? ` a ${item.cobra.nombre}` : ''}`}
                    aria-label={`Pedir update de ${item.lead_name}`} onClick={(e) => { e.stopPropagation(); onPedir([item]); }}>
                    <Send size={14} aria-hidden="true" />
                </button>
            </td>
        </tr>
    );
};

const COLUMNAS = [
    { clave: 'cliente', label: 'Cliente', ordena: (a, b) => a.lead_name.localeCompare(b.lead_name, 'es') },
    { clave: 'tipo', label: 'Tipo' },
    { clave: 'vence', label: 'Vence', ordena: (a, b) => a.cuota.dias - b.cuota.dias },
    { clave: 'monto', label: 'Monto', ordena: (a, b) => a.cuota.monto - b.cuota.monto, cls: 'cz-th--der' },
    { clave: 'update', label: 'Update' },
    { clave: 'acciones', label: '', cls: 'cz-th--der' },
];

const CuotasPorCobrar = ({ refreshKey = 0, onOpen }) => {
    const [alcance, elegirAlcance] = useRecordado('alcance', 'mias');
    const [cuandoF, setCuando] = useRecordadoLista('cuandos');
    const conRango = cuandoF.includes('rango');
    const [tipoF, setTipo] = useRecordado('tipo', '');
    const [cobrableF, setCobrable] = useRecordado('cobrable', '');
    const [desde, setDesde] = useRecordado('desde', isoHoy());
    const [hasta, setHasta] = useRecordado('hasta', isoHoy());
    const [datos, setDatos] = useState(() => leerCache(`${CLAVE}:${alcance}`)?.datos || null);
    const items = datos?.items ?? null;
    const puedeTodas = !!datos?.puede_ver_todas;
    const [entrando, abrirEntrada] = useVentanaDeEntrada();
    const sinCache = useRef(items === null);
    const [cargando, setCargando] = useState(false);
    const [recarga, setRecarga] = useState(0);
    const [pidiendo, setPidiendo] = useState(null);
    const [orden, setOrden] = useState({ col: 'vence', dir: 1 });
    // Las filas tildadas: «Pedir update» es para esas (Mario: «es de los específicos, no de todos»).
    const [elegidos, setElegidos] = useState(() => new Set());
    const alternar = (id) => setElegidos(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const ordenar = (col) => setOrden(o => (o.col === col ? { col, dir: -o.dir } : { col, dir: col === 'monto' ? -1 : 1 }));

    // Cuántos días hacia adelante hacen falta: 14 para los filtros fijos, hasta la fecha elegida con «Elegir fechas».
    const diasAdelante = conRango ? Math.min(365, Math.max(14, diasDesdeHoy(hasta))) : 14;

    useEffect(() => {
        let vivo = true;
        api.get(`/closer/followups/cuotas?alcance=${alcance}&dias=${diasAdelante}`)
            .then(res => {
                if (!vivo) return;
                const nuevos = { items: res.data.items || [], puede_ver_todas: !!res.data.puede_ver_todas };
                setDatos(nuevos);
                if (sinCache.current) { sinCache.current = false; abrirEntrada(); }
                guardarCache(`${CLAVE}:${alcance}`, nuevos);
            })
            .catch(err => { console.error('Error cargando las cuotas por cobrar', err); if (vivo) setDatos(prev => prev || { items: [] }); })
            .finally(() => { if (vivo) setCargando(false); });
        return () => { vivo = false; };
    }, [refreshKey, recarga, alcance, diasAdelante, abrirEntrada]);

    // Cambiar Mías / Todas: lo recordado de ese alcance al instante, o la lista actual atenuada hasta que llega.
    const cambiarAlcance = (v) => {
        if (v === alcance) return;
        const guardado = leerCache(`${CLAVE}:${v}`)?.datos;
        if (guardado) setDatos(guardado); else setCargando(true);
        abrirEntrada();
        elegirAlcance(v);
    };

    const rangos = cuandoF.length === 0 ? [CUANDO_DEFECTO] : cuandoF.map(v => (v === 'rango'
        ? [diasDesdeHoy(desde <= hasta ? desde : hasta), diasDesdeHoy(desde <= hasta ? hasta : desde)]
        : CUANDO.find(o => o.value === v)?.rango)).filter(Boolean);
    const claveRangos = JSON.stringify(rangos);

    // Un cliente entra si alguna de sus cuotas cae en el rango; la tarjeta muestra la primera que cae.
    const lista = useMemo(() => (items || []).flatMap(item => {
        const c = item.cuotas.find(x => rangos.some(([a, b]) => x.dias >= a && x.dias <= b));
        if (!c) return [];
        if (tipoF === 'sena' && !item.tras_sena) return [];
        if (tipoF === 'cuota' && item.tras_sena) return [];
        if (!pasaCobrable(item.cobrable, cobrableF)) return [];
        return [{ ...item, cuota: c }];
    }), [items, claveRangos, tipoF, cobrableF]); // eslint-disable-line react-hooks/exhaustive-deps

    const ordenada = useMemo(() => {
        const col = COLUMNAS.find(c => c.clave === orden.col);
        return col?.ordena ? [...lista].sort((a, b) => col.ordena(a, b) * orden.dir) : lista;
    }, [lista, orden]);

    const visiblesElegidos = lista.filter(i => elegidos.has(i.client_id));
    const todosElegidos = lista.length > 0 && visiblesElegidos.length === lista.length;
    const elegirTodos = () => setElegidos(todosElegidos ? new Set() : new Set(lista.map(i => i.client_id)));
    const objetivo = visiblesElegidos.length ? visiblesElegidos : lista;

    const total = lista.reduce((s, i) => s + (i.por_cobrar || 0), 0);
    const vencido = lista.reduce((s, i) => s + (i.vencido || 0), 0);
    const cuenta = useCuenta(total);

    // Marcar cobrable / no cobrable / sin marcar, una tarjeta o todas las filtradas. Se ve al instante y se
    // deshace si el servidor no la guarda.
    const marcar = (cuales, valor) => {
        const ids = new Set(cuales.map(i => i.client_id));
        const antes = datos;
        const cambiar = (d) => ({ ...d, items: d.items.map(i => (ids.has(i.client_id) ? { ...i, cobrable: valor } : i)) });
        setDatos(cambiar);
        api.post('/closer/followups/cuotas/cobrable', { client_ids: [...ids], cobrable: valor })
            .then(() => {
                guardarCache(`${CLAVE}:${alcance}`, cambiar(antes));
                if (ids.size > 1) toast.success(`${ids.size} marcadas como ${valor ? 'cobrables' : valor === false ? 'no cobrables' : 'sin marcar'}`);
            })
            .catch(() => { setDatos(antes); toast.error('No se pudo guardar la marca'); });
    };

    if (items === null) {
        return (
            <section className="sg-sec sg-sec--cuotas" aria-busy="true">
                <div className="sg-sec__cab">
                    <span className="sg-sec__ico" aria-hidden="true"><Wallet size={18} /></span>
                    <h3 className="flex-1">Cuotas por cobrar</h3>
                </div>
                <div className="cz-tabla-caja" aria-hidden="true">
                    {[0, 1, 2, 3].map(i => (
                        <div key={i} className="cz-hueso">
                            <Hueso alto={16} ancho={16} radio={5} paso={i} />
                            <Hueso alto={14} ancho="28%" paso={i} />
                            <Hueso alto={22} ancho={90} radio={999} paso={i} style={{ marginLeft: 'auto' }} />
                            <Hueso alto={16} ancho={60} paso={i} />
                            <Hueso alto={30} ancho={110} radio={999} paso={i} />
                        </div>
                    ))}
                </div>
            </section>
        );
    }
    if (items.length === 0 && !puedeTodas) return null;

    return (
        <section className="sg-sec sg-sec--cuotas">
            <Aura colors={['#FF3FA4', '#8B5CF6', '#3B82F6']} soft className="cz-aura" />
            <div className="sg-sec__cab">
                <span className="sg-sec__ico" aria-hidden="true"><Wallet size={18} /></span>
                <h3 className="min-w-0">Cuotas por cobrar</h3>
                {puedeTodas && <Segmented size="sm" value={alcance} options={ALCANCES} onChange={cambiarAlcance} label="De quién" />}
                <span className="sg-cuotas__grupos">
                    {GRUPOS.map(g => {
                        const n = lista.filter(i => g.es(i.cuota.dias)).length;
                        return n ? <span key={g.clave} className={`sg-cuotas__grupo sg-tipo__cab--${g.cls}`}><b>{n}</b>{g.label}</span> : null;
                    })}
                </span>
                <span className="sg-cuotas__total" title={vencido > 0 ? `${money(vencido)} ya vencido` : undefined}>
                    {vencido > 0 && total > 0 && <span className="sg-cuotas__barra" aria-hidden="true"><i style={{ width: `${Math.round((vencido / total) * 100)}%` }} /></span>}
                    {lista.length > 0 && <b>{money(cuenta)}</b>}
                </span>
            </div>

            <div className="sg-cuotas__filtros">
                <Select size="sm" multiple value={cuandoF} options={CUANDO} onChange={setCuando} label="Cuándo vence"
                    placeholder="Vencidas y próximos 7 días" />
                {conRango && (
                    <span className="sg-cuotas__fechas">
                        <Input variant="date" type="date" value={desde} max={hasta} onChange={(e) => e.target.value && setDesde(e.target.value)} aria-label="Desde" />
                        <span aria-hidden="true">→</span>
                        <Input variant="date" type="date" value={hasta} min={desde} onChange={(e) => e.target.value && setHasta(e.target.value)} aria-label="Hasta" />
                    </span>
                )}
                <Select size="sm" value={tipoF} options={TIPOS} onChange={setTipo} label="Señas o cuotas" />
                <Select size="sm" value={cobrableF} options={COBRABLE} onChange={setCobrable} label="Cobrable" />
                {lista.length > 0 && (
                    <span className="sg-cuotas__tanda">
                        <span className={`cz-tanda__txt${visiblesElegidos.length ? ' is-elegidas' : ''}`}>
                            {visiblesElegidos.length ? `${visiblesElegidos.length} elegida${visiblesElegidos.length === 1 ? '' : 's'}` : `Las ${lista.length}`}
                        </span>
                        <Voto valor={undefined} etiqueta={`${visiblesElegidos.length ? 'las elegidas' : `las ${lista.length}`} como `}
                            onVotar={(v) => v !== null && marcar(objetivo, v)} />
                        <button type="button" className="cz-pedir cz-pedir--ancho" disabled={!visiblesElegidos.length}
                            title={visiblesElegidos.length ? 'Preguntar en Ágora qué pasó con las elegidas' : 'Tildá las filas a las que querés pedir update'}
                            onClick={() => setPidiendo(visiblesElegidos)}>
                            <Send size={14} aria-hidden="true" />Pedir update{visiblesElegidos.length ? ` · ${visiblesElegidos.length}` : ''}
                        </button>
                    </span>
                )}
            </div>

            {lista.length === 0 && <div className="sg-vacio" style={{ color: '#34d399' }}>✓ Nada por cobrar con estos filtros.</div>}
            {lista.length > 0 && (
                <div className="cz-tabla-caja" style={{ opacity: cargando ? 0.45 : 1 }}>
                    <table className="cz-tabla">
                        <thead>
                            <tr>
                                <th className="cz-check" scope="col">
                                    <input type="checkbox" checked={todosElegidos} aria-label="Elegir todas"
                                        ref={(el) => { if (el) el.indeterminate = visiblesElegidos.length > 0 && !todosElegidos; }}
                                        onChange={elegirTodos} />
                                </th>
                                {COLUMNAS.map(col => (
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
                            {ordenada.map((item, i) => (
                                <CuotaFila key={item.client_id} item={item} orden={i} escalonar={entrando} elegido={elegidos.has(item.client_id)}
                                    onElegir={() => alternar(item.client_id)} onOpen={onOpen} onMarcar={marcar} onPedir={setPidiendo} />
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {pidiendo && (
                <PedirUpdateCobro items={pidiendo} onCerrar={() => setPidiendo(null)}
                    onEnviado={() => { setPidiendo(null); setElegidos(new Set()); setRecarga(n => n + 1); }} />
            )}
        </section>
    );
};

export default CuotasPorCobrar;
