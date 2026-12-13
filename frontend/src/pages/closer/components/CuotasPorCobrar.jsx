// Cuotas por cobrar, arriba de todo en Seguir (Mario, 12/12/2026: «lo primero que me debería aparecer es
// las cuotas que tengo pendientes de cobrar… esta persona hizo una seña, le toca pagar hoy»). Una tarjeta por
// cliente; tocarla abre su cobro (el mismo modal de «Cobros»). «Mías» por defecto; un admin puede ver «Todas».
// Filtros (ADR-W572): cuándo vence (o venció), señas por convertir o cuotas de quienes ya pagan, y si es
// cobrable. Cada tarjeta se marca cobrable o no, y «Pedir update» le pregunta a quien le cobra qué pasó.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck, CircleDollarSign, Clock, Reply, PhoneCall, Send, ThumbsDown, ThumbsUp, Wallet } from 'lucide-react';
import { Button, IconButton, Input, Segmented, Select } from '../../../components/standard';
import toast from 'react-hot-toast';
import { Hueso, Renglon, escalonDe, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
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
const CUANDO = [
    { value: '', label: 'Vencidas y próximos 7 días', rango: [-INF, 7] },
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
    if (!pedido) return null;
    if (pedido.respondido) {
        return <small className="meta-v6 ok sg-cuota__pedido" title={pedido.respuesta || ''}><Reply size={12} aria-hidden="true" />{pedido.para || 'Respondió'} respondió</small>;
    }
    return <small className="meta-v6 w sg-cuota__pedido" title="Update pedido, sin respuesta todavía"><Clock size={12} aria-hidden="true" />Update a {pedido.para || 'triage'}</small>;
};

const CuotaCard = ({ item, cls, orden, escalonar, onOpen, onMarcar, onPedir }) => {
    const c = item.cuota;
    const mas = item.cuotas.length - 1;
    const tipo = tipoDe(item);
    const abrir = () => onOpen(item);
    const parar = (fn) => (e) => { e.stopPropagation(); fn(); };
    return (
        <div role="button" tabIndex={0} className={`sg-card sg-card--${cls} sg-cuota${item.cobrable === false ? ' sg-cuota--no' : ''}`}
            onClick={abrir} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrir(); } }}
            title={item.programa_nombre || undefined} style={{ animationDelay: `${escalonar ? escalonDe(orden) : 0}ms` }}>
            <span className="sg-card__top">
                <span className="sg-card__tipo" title={tipo.tip} aria-hidden="true">{tipo.icon}</span>
                <span className="sg-card__tipo-txt">{tipo.txt}</span>
                <span className="sg-card__cuando sg-cuota__cuando">{cuando(c.dias, c.fecha_vencimiento)}</span>
            </span>
            <b className="sg-card__nombre">{item.lead_name}</b>
            {item.pedido && <span className="chips-v6"><Pedido pedido={item.pedido} /></span>}
            <span className="sg-card__pie">
                <span className="sg-cuota__acciones">
                    <IconButton size="sm" icon={<ThumbsUp size={14} />} label={item.cobrable === true ? 'Cobrable (quitar la marca)' : 'Marcar cobrable'}
                        pressed={item.cobrable === true} className={item.cobrable === true ? 'sg-cuota__si' : ''}
                        onClick={parar(() => onMarcar([item], item.cobrable === true ? null : true))} />
                    <IconButton size="sm" icon={<ThumbsDown size={14} />} label={item.cobrable === false ? 'No cobrable (quitar la marca)' : 'Marcar no cobrable'}
                        pressed={item.cobrable === false} className={item.cobrable === false ? 'sg-cuota__nope' : ''}
                        onClick={parar(() => onMarcar([item], item.cobrable === false ? null : false))} />
                    <IconButton size="sm" icon={<Send size={14} />} label={`Pedir update${item.cobra ? ` a ${item.cobra.nombre}` : ''}`}
                        onClick={parar(() => onPedir([item]))} />
                </span>
                <span className="sg-cuota__monto">
                    {mas > 0 && <small title={`${mas} cuota${mas === 1 ? '' : 's'} más · ${money(item.por_cobrar)} en total`}>+{mas}</small>}
                    <b>{money(c.monto)}</b>
                </span>
            </span>
        </div>
    );
};

const CuotasPorCobrar = ({ refreshKey = 0, onOpen }) => {
    const [alcance, elegirAlcance] = useRecordado('alcance', 'mias');
    const [cuandoF, setCuando] = useRecordado('cuando', '');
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

    // Cuántos días hacia adelante hacen falta: 14 para los filtros fijos, hasta la fecha elegida con «Elegir fechas».
    const diasAdelante = cuandoF === 'rango' ? Math.min(365, Math.max(14, diasDesdeHoy(hasta))) : 14;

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

    const rango = cuandoF === 'rango'
        ? [diasDesdeHoy(desde <= hasta ? desde : hasta), diasDesdeHoy(desde <= hasta ? hasta : desde)]
        : (CUANDO.find(o => o.value === cuandoF) || CUANDO[0]).rango;

    // Un cliente entra si alguna de sus cuotas cae en el rango; la tarjeta muestra la primera que cae.
    const lista = useMemo(() => (items || []).flatMap(item => {
        const c = item.cuotas.find(x => x.dias >= rango[0] && x.dias <= rango[1]);
        if (!c) return [];
        if (tipoF === 'sena' && !item.tras_sena) return [];
        if (tipoF === 'cuota' && item.tras_sena) return [];
        if (!pasaCobrable(item.cobrable, cobrableF)) return [];
        return [{ ...item, cuota: c }];
    }), [items, rango[0], rango[1], tipoF, cobrableF]); // eslint-disable-line react-hooks/exhaustive-deps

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
                <div className="sg-grid" aria-hidden="true">
                    {[0, 1, 2].map(i => (
                        <div key={i} className="sg-card sg-card--hueso">
                            <span className="sg-card__top"><Hueso alto={28} ancho={28} radio={9} paso={i} /><Hueso alto={22} ancho={80} radio={8} paso={i} style={{ marginLeft: 'auto' }} /></span>
                            <Renglon alto={26}><Hueso alto={17} ancho="60%" paso={i} /></Renglon>
                            <span className="sg-card__pie"><Hueso alto={12} ancho="40%" paso={i} /><Hueso alto={26} ancho={70} paso={i} /></span>
                        </div>
                    ))}
                </div>
            </section>
        );
    }
    if (items.length === 0 && !puedeTodas) return null;

    return (
        <section className="sg-sec sg-sec--cuotas">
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
                <Select size="sm" value={cuandoF} options={CUANDO} onChange={setCuando} label="Cuándo vence" />
                {cuandoF === 'rango' && (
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
                        <IconButton size="sm" icon={<ThumbsUp size={14} />} label={`Marcar las ${lista.length} como cobrables`} onClick={() => marcar(lista, true)} />
                        <IconButton size="sm" icon={<ThumbsDown size={14} />} label={`Marcar las ${lista.length} como no cobrables`} onClick={() => marcar(lista, false)} />
                        <Button size="sm" icon={<Send size={14} />} onClick={() => setPidiendo(lista)}>Pedir update · {lista.length}</Button>
                    </span>
                )}
            </div>

            {lista.length === 0 && <div className="sg-vacio" style={{ color: '#34d399' }}>✓ Nada por cobrar con estos filtros.</div>}
            <div className="sg-grid sg-grid--llena" style={{ opacity: cargando ? 0.45 : 1, transition: 'opacity .2s' }}>
                {lista.map((item, i) => (
                    <CuotaCard key={item.client_id} item={item} cls={grupoDe(item.cuota.dias).cls} orden={i} escalonar={entrando}
                        onOpen={onOpen} onMarcar={marcar} onPedir={setPidiendo} />
                ))}
            </div>

            {pidiendo && (
                <PedirUpdateCobro items={pidiendo} onCerrar={() => setPidiendo(null)}
                    onEnviado={() => { setPidiendo(null); setRecarga(n => n + 1); }} />
            )}
        </section>
    );
};

export default CuotasPorCobrar;
