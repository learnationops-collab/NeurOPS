import { AlertTriangle, Flag } from 'lucide-react';
import { useEffect, useRef } from 'react';
import Cifra from '../Cifra';
import { Humo, useMontado } from '../Shared';
import Tip from '../Tip';
import { paraLlegar } from './modelo';
import { Dato, Tend, cambio, decimal, dinero, dinero2, entero, porc, veces } from './piezas';

const igual = (a, b) => Math.abs((a || 0) - (b || 0)) < 1e-6 * Math.max(1, Math.abs(a || 0));

/** Una cifra del resultado: el escenario grande y, si cambió, la base al lado. */
const Res = ({ label, tip, f, base, esc, mejor = true, grande }) => (
    <div className={`pl-res${grande ? ' pl-res--g' : ''}`}>
        <span className="pl-dato-l">{label}{tip && <Tip texto={tip} titulo={label} />}</span>
        <span className="pl-res-v num">
            {grande ? <Cifra valor={f(esc)} desdeAnterior /> : <b>{f(esc)}</b>}
            {esc !== null && base !== null && !igual(base, esc) && <Tend pct={cambio(esc, base)} mejor={mejor} titulo={`Base: ${f(base)}`} />}
        </span>
        {esc !== null && base !== null && !igual(base, esc) && <span className="pl-res-b num mut40">base {f(base)}</span>}
    </div>
);

const PASOS = [
    { clave: 'leads', label: 'Leads' }, { clave: 'agendas', label: 'Agendas' }, { clave: 'asist', label: 'Se presentaron' },
    { clave: 'pres', label: 'Presentaciones' }, { clave: 'ventas', label: 'Ventas' },
];

/** El embudo del mes, base contra escenario: dos barras finas por paso. */
const Pasos = ({ mes }) => {
    const montado = useMontado();
    return (
        <div className="pl-pasos">
            {PASOS.map(({ clave, label }) => {
                const b = mes.base[clave];
                const e = mes.esc[clave];
                const tope = Math.max(b, e, 1);
                const w = (v) => `${montado ? (v / tope) * 100 : 0}%`;
                return (
                    <div key={clave} className="pl-paso" title={`${label}: base ${entero(b)}, escenario ${entero(e)}`}>
                        <span className="pl-paso-l">{label}</span>
                        <span className="pl-paso-barras">
                            <i className="pl-paso-base" style={{ width: w(b) }} />
                            <i className="pl-paso-esc" style={{ width: w(e) }} />
                        </span>
                        <span className="pl-paso-n num"><b>{entero(e)}</b>{!igual(b, e) && <Tend pct={cambio(e, b)} />}</span>
                    </div>
                );
            })}
            <ul className="pl-leyenda">
                <li><i className="pl-muestra" style={{ '--c': 'var(--idle)' }} />Base</li>
                <li><i className="pl-muestra" style={{ '--c': 'var(--brand-secondary)' }} />Escenario</li>
            </ul>
        </div>
    );
};

/** La meta al revés: cuánto de cada paso hace falta para llegar a un cash, con las tasas del escenario. */
const Meta = ({ mes, meta, setMeta }) => {
    const r = paraLlegar(mes.esc, meta);
    return (
        <div className="pl-meta">
            <label className="pl-campo">
                <span className="pl-campo-l"><Flag size={13} aria-hidden="true" />Meta de cash para {mes.etiqueta}
                    <Tip titulo="Meta" texto="Escribí un cash y te dice cuánto de cada paso hace falta para llegar, con las tasas y los costos del escenario. Las cuotas y los otros cobros se dan por fijos." /></span>
                <span className="pl-pal-campo pl-pal-campo--ancho">
                    <span aria-hidden="true">$</span>
                    <input type="number" inputMode="decimal" autoComplete="off" name="meta-cash" min={0} step={1000} value={meta}
                        placeholder={String(Math.round(mes.esc.cash / 1000) * 1000)} onChange={(e) => setMeta(e.target.value)} />
                </span>
            </label>
            {r && (r.falta <= 0
                ? <p className="t-sm" aria-live="polite">Con este escenario ya llegás: sobran <b className="num">{dinero(-r.falta)}</b>.</p>
                : (
                    <div className="pl-datos" aria-live="polite">
                        <Dato label="Ventas" valor={entero(Math.ceil(r.ventas))} />
                        <Dato label="Se presentan" valor={entero(Math.ceil(r.asist))} />
                        <Dato label="Agendas" valor={entero(Math.ceil(r.agendas))} />
                        <Dato label="Leads" valor={entero(Math.ceil(r.leads))} />
                        <Dato label="Inversión" valor={dinero(r.gasto)} />
                        <Dato label="Faltan" valor={dinero(r.falta)} />
                    </div>
                ))}
        </div>
    );
};

/** El mes elegido con el escenario puesto: el cash, de qué está hecho, lo que cuesta y lo que queda. */
const Resultado = ({ mes, sim, meta, setMeta }) => {
    const { base: b, esc: e } = mes;
    const sinAtender = sim.dia.esc.sinAtender;
    const par = (clave) => ({ base: b[clave], esc: e[clave] });
    // El panel acompaña al scroll. Si es más alto que la ventana, CSS necesita su alto para dejarlo
    // subir hasta que se vea el final (ver `.pl-resultado`).
    const ref = useRef(null);
    useEffect(() => {
        const el = ref.current;
        if (!el || typeof ResizeObserver === 'undefined') return undefined;
        const ro = new ResizeObserver(() => el.style.setProperty('--alto', `${el.offsetHeight}px`));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    return (
        <section ref={ref} className="panel caja pl-resultado" aria-label={`Resultado de ${mes.etiqueta}`}>
            <Humo colores={['var(--brand-secondary)', 'var(--brand-primary)', 'var(--cat-6)']} tarjeta />
            <h2 className="t-h3 pl-resultado-t">{mes.etiqueta}{mes.actual && <span className="t-cap mut">lo cobrado más lo que falta</span>}</h2>
            <Res grande label="Cash" f={dinero} {...par('cash')} tip="Todo lo que entra en el mes, en neto: ventas nuevas, cuotas, señas y otros cobros." />
            <div className="pl-res-grid">
                <Res label="New cash" f={dinero} {...par('nuevas')} />
                <Res label="Cuotas" f={dinero} {...par('cuotas')} />
                <Res label="Señas" f={dinero} {...par('senas')} />
                <Res label="Ventas" f={decimal} {...par('ventas')} />
                <Res label="Queda" f={dinero} {...par('queda')} tip="El cash menos la inversión en anuncios y las comisiones de closers y setters." />
                <Res label="Inversión" f={dinero} {...par('gasto')} mejor={null} />
                <Res label="Comisiones" f={dinero} {...par('comisiones')} mejor={null} />
                <Res label="ROAS" f={veces} {...par('roas')} tip="New cash por cada dólar invertido en anuncios." />
                <Res label="Costo por venta" f={dinero} {...par('cac')} mejor={false} />
                <Res label="Costo por agenda" f={dinero2} {...par('costoAgenda')} mejor={false} />
                <Res label="Costo por calificado" f={dinero2} {...par('cplCalif')} mejor={false} />
                <Res label="Close rate" f={porc} {...par('closeRate')} />
            </div>
            {sinAtender > 0.05 && (
                <p className="pl-aviso t-sm">
                    <AlertTriangle size={15} aria-hidden="true" />
                    <span><b>Los closers no dan abasto.</b> Quedan {decimal(sinAtender)} agendas por día sin atender: sumá closers o subí la capacidad libre.</span>
                </p>
            )}
            <Pasos mes={mes} />
            <Meta mes={mes} meta={meta} setMeta={setMeta} />
        </section>
    );
};

export default Resultado;
