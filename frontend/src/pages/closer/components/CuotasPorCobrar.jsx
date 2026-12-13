// Cuotas por cobrar, arriba de todo en Seguir (Mario, 12/12/2026: «lo primero que me debería aparecer es
// las cuotas que tengo pendientes de cobrar… esta persona hizo una seña, le toca pagar hoy»). Vencidas, de
// hoy y de los próximos 7 días, una tarjeta por cliente. Tocarla abre el cobro de ese cliente (el mismo modal
// de «Cobros»), donde se marca pagada o se reagenda. «Mías» por defecto; un admin puede ver «Todas».
import { useEffect, useRef, useState } from 'react';
import { CalendarCheck, CircleDollarSign, PhoneCall, Wallet } from 'lucide-react';
import { Segmented } from '../../../components/standard';
import { Hueso, Renglon, escalonDe, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
import api from '../../../services/api';
import { guardarCache, leerCache } from '../../../services/cacheDeVistas';
import { money } from './seguimientosPiezas';

const CLAVE = 'closer:cuotas-por-cobrar';
const ALCANCES = [{ value: 'mias', label: 'Mías' }, { value: 'todas', label: 'Todas' }];

const GRUPOS = [
    { clave: 'vencidas', label: 'vencidas', cls: 'rose', es: (d) => d < 0 },
    { clave: 'hoy', label: 'hoy', cls: 'amber', es: (d) => d === 0 },
    { clave: 'semana', label: 'en 7 días', cls: 'emerald', es: (d) => d > 0 },
];

const cuando = (dias, fecha) => {
    if (dias < 0) return `${-dias}d atrasada`;
    if (dias === 0) return 'Hoy';
    if (dias === 1) return 'Mañana';
    return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' });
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

const CuotaCard = ({ item, cls, orden, escalonar, onClick }) => {
    const c = item.cuota;
    const mas = item.cuotas.length - 1;
    const tipo = c.agendado
        ? { icon: <PhoneCall size={15} />, txt: 'Agendado', tip: 'Cobro agendado para esta fecha' }
        : item.tras_sena
        ? { icon: <CircleDollarSign size={15} />, txt: 'Saldo seña', tip: 'Dejó una seña: le toca pagar el resto' }
        : { icon: <CalendarCheck size={15} />, txt: item.cuotas_plan ? `Cuota ${c.numero_cuota} de ${item.cuotas_plan}` : `Cuota ${c.numero_cuota}`, tip: 'Cuota del plan' };
    return (
        <button type="button" className={`sg-card sg-card--${cls} sg-cuota`} onClick={onClick}
            style={{ animationDelay: `${escalonar ? escalonDe(orden) : 0}ms` }}>
            <span className="sg-card__top">
                <span className="sg-card__tipo" title={tipo.tip} aria-hidden="true">{tipo.icon}</span>
                <span className="sg-card__tipo-txt">{tipo.txt}</span>
                <span className="sg-card__cuando sg-cuota__cuando">{cuando(c.dias, c.fecha_vencimiento)}</span>
            </span>
            <b className="sg-card__nombre">{item.lead_name}</b>
            <span className="sg-card__pie">
                <span className="sg-card__fuente">{item.programa_nombre || item.instagram || ''}</span>
                <span className="sg-cuota__monto">
                    {mas > 0 && <small title={`${mas} cuota${mas === 1 ? '' : 's'} más · ${money(item.por_cobrar)} en total`}>+{mas}</small>}
                    <b>{money(c.monto)}</b>
                </span>
            </span>
        </button>
    );
};

const CuotasPorCobrar = ({ refreshKey = 0, onOpen }) => {
    const [alcance, setAlcance] = useState(() => localStorage.getItem('seguir:cuotas-alcance') || 'mias');
    const elegirAlcance = (v) => { setAlcance(v); localStorage.setItem('seguir:cuotas-alcance', v); };
    const clave = `${CLAVE}:${alcance}`;
    const [datos, setDatos] = useState(() => leerCache(clave)?.datos || null);
    const items = datos?.items ?? null;
    const puedeTodas = !!datos?.puede_ver_todas;
    const [entrando, abrirEntrada] = useVentanaDeEntrada();
    const sinCache = useRef(items === null);
    const [cargando, setCargando] = useState(false);

    useEffect(() => {
        let vivo = true;
        api.get(`/closer/followups/cuotas?alcance=${alcance}`)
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
    }, [refreshKey, alcance, abrirEntrada]);

    // Cambiar Mías / Todas: lo recordado de ese alcance al instante, o la lista actual atenuada hasta que llega.
    const cambiarAlcance = (v) => {
        if (v === alcance) return;
        const guardado = leerCache(`${CLAVE}:${v}`)?.datos;
        if (guardado) setDatos(guardado); else setCargando(true);
        abrirEntrada();
        elegirAlcance(v);
    };

    const lista = items || [];
    const total = lista.reduce((s, i) => s + (i.por_cobrar || 0), 0);
    const vencido = lista.reduce((s, i) => s + (i.vencido || 0), 0);
    const cuenta = useCuenta(total);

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
    if (lista.length === 0 && !puedeTodas) return null;

    const grupoDe = (dias) => GRUPOS.find(g => g.es(dias));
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
                    {vencido > 0 && <span className="sg-cuotas__barra" aria-hidden="true"><i style={{ width: `${Math.round((vencido / total) * 100)}%` }} /></span>}
                    {lista.length > 0 && <b>{money(cuenta)}</b>}
                </span>
            </div>
            {lista.length === 0 && <div className="sg-vacio" style={{ color: '#34d399' }}>✓ Nada por cobrar esta semana.</div>}
            <div className="sg-grid sg-grid--llena" style={{ opacity: cargando ? 0.45 : 1, transition: 'opacity .2s' }}>
                {lista.map((item, i) => (
                    <CuotaCard key={item.client_id} item={item} cls={grupoDe(item.cuota.dias).cls} orden={i} escalonar={entrando}
                        onClick={() => onOpen(item)} />
                ))}
            </div>
        </section>
    );
};

export default CuotasPorCobrar;
