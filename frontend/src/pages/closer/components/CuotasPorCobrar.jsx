// Cuotas por cobrar, arriba de todo en Seguir (Mario, 12/12/2026: «lo primero que me debería aparecer es
// las cuotas que tengo pendientes de cobrar… esta persona hizo una seña, le toca pagar hoy»). Vencidas, de
// hoy y de los próximos 7 días, una tarjeta por cliente. Tocarla abre el cobro de ese cliente (el mismo modal
// de «Cobros»), donde se marca pagada o se reagenda.
import { useEffect, useRef, useState } from 'react';
import { CalendarCheck, CircleDollarSign, Wallet } from 'lucide-react';
import { Hueso, Renglon, escalonDe, useVentanaDeEntrada } from '../../../components/huesos/Huesos';
import api from '../../../services/api';
import { guardarCache, leerCache } from '../../../services/cacheDeVistas';
import { money } from './seguimientosPiezas';

const CLAVE = 'closer:cuotas-por-cobrar';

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
    const tipo = item.tras_sena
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
    const [items, setItems] = useState(() => leerCache(CLAVE)?.datos || null);
    const [entrando, abrirEntrada] = useVentanaDeEntrada();
    const sinCache = useRef(items === null);

    useEffect(() => {
        let vivo = true;
        api.get('/closer/followups/cuotas')
            .then(res => {
                if (!vivo) return;
                const lista = res.data.items || [];
                setItems(lista);
                if (sinCache.current) { sinCache.current = false; abrirEntrada(); }
                guardarCache(CLAVE, lista);
            })
            .catch(err => { console.error('Error cargando las cuotas por cobrar', err); if (vivo) setItems(prev => prev || []); });
        return () => { vivo = false; };
    }, [refreshKey, abrirEntrada]);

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
    if (lista.length === 0) return null;

    const grupoDe = (dias) => GRUPOS.find(g => g.es(dias));
    return (
        <section className="sg-sec sg-sec--cuotas">
            <div className="sg-sec__cab">
                <span className="sg-sec__ico" aria-hidden="true"><Wallet size={18} /></span>
                <h3 className="min-w-0">Cuotas por cobrar</h3>
                <span className="sg-cuotas__grupos">
                    {GRUPOS.map(g => {
                        const n = lista.filter(i => g.es(i.cuota.dias)).length;
                        return n ? <span key={g.clave} className={`sg-cuotas__grupo sg-tipo__cab--${g.cls}`}><b>{n}</b>{g.label}</span> : null;
                    })}
                </span>
                <span className="sg-cuotas__total" title={vencido > 0 ? `${money(vencido)} ya vencido` : undefined}>
                    {vencido > 0 && <span className="sg-cuotas__barra" aria-hidden="true"><i style={{ width: `${Math.round((vencido / total) * 100)}%` }} /></span>}
                    <b>{money(cuenta)}</b>
                </span>
            </div>
            <div className="sg-grid sg-grid--llena">
                {lista.map((item, i) => (
                    <CuotaCard key={item.client_id} item={item} cls={grupoDe(item.cuota.dias).cls} orden={i} escalonar={entrando}
                        onClick={() => onOpen(item)} />
                ))}
            </div>
        </section>
    );
};

export default CuotasPorCobrar;
