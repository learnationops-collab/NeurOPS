import { useMemo, useState } from 'react';
import { BarChart3, CalendarCheck, Coins, Crown, Presentation, Rows } from 'lucide-react';
import { Select, SkeletonKpi, SkeletonPanel } from '../../../../components/standard';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { Fichas } from '../../../comercial/components/MiniGraficos';
import { Panel, PanelCab, Tabs, Tile, Vacio, v } from '../../../comercial/components/PiezasAnalizar';
import api from '../../../../services/api';
import { div, num, usd } from './cuentas';
import './tiles.css';
import './cierre.css';

const pedirCierre = (desde, hasta, config = {}) =>
    api.get('/marketing/anuncios/setting/cierre', { params: { desde, hasta }, ...config }).then((r) => r.data);

const p0 = (x) => (x == null ? '—' : `${Math.round(x * 100)}%`);

/**
 * Las cifras de «Desde la agenda» (ADR-W523): cada una con su numerador y denominador, para la tasa de una palabra y
 * la de todo Setting. `mejor: 'bajo'` no hay: todas suben cuando van bien. `base`: lo mínimo para que la tasa diga algo.
 */
const CIFRAS = [
    { key: 'show_up', rot: 'Show up', color: 'success', a: 'asistieron', b: 'base', de: 'se presentaron de', sobre: 'agendas que ya pasaron', base: 3 },
    { key: 'presentacion', rot: 'Presentación', color: 'info', a: 'presentaron', b: 'asistieron', de: 'vieron la oferta de', sobre: 'presentes', base: 3 },
    { key: 'decisores', rot: 'Tomadores de decisión', color: 'brand-secondary', a: 'decisores', b: 'con_dato_decisor', de: 'con el que decide, de', sobre: 'presentes con dato', base: 3 },
    { key: 'close', rot: 'Close rate', color: 'error', a: 'cierres', b: 'asistieron', de: 'compraron de', sobre: 'presentes', base: 3 },
    { key: 'close_pres', rot: 'Close s/ presentación', color: 'error', a: 'cierres', b: 'presentaron', de: 'compraron de', sobre: 'presentaciones', base: 3 },
    { key: 'cualif', rot: '% cualificados', color: 'cat-6', a: 'cualificados', b: 'entrantes', de: 'cualificados de', sobre: 'entrantes', base: 10 },
    { key: 'ticket', rot: 'Ticket promedio', color: 'warning', plata: true, a: 'cash_cierres', b: 'cierres', de: 'en', sobre: 'ventas', base: 1 },
    { key: 'cash', rot: 'Cash collected', color: 'success', plata: true, suma: true, a: 'cash' },
];
const CIFRA = Object.fromEntries(CIFRAS.map((c) => [c.key, c]));
const valorDe = (c, x) => (c.suma ? x[c.a] : div(x[c.a], x[c.b]));
const texto = (c, val) => (c.plata ? usd(val) : p0(val));
const UNO = { ventas: 'venta', presentes: 'presente', 'presentes con dato': 'presente con dato', entrantes: 'entrante', 'agendas que ya pasaron': 'agenda que ya pasó' };
const sobre = (c, n) => (n === 1 ? UNO[c.sobre] || c.sobre : c.sobre);

/**
 * Show up y close rate de las llamadas del período (por fecha de reunión, Mario 17/12/2026), en dos tarjetas (Mario 31/12/2026):
 * en la llamada (agendas, decisores, presentación) y cómo cierra (por presentación, con seña). El ticket está en Cash collected.
 * `baja`: el panel al que
 * baja el botón de profundizar; sin él, no hay botón.
 * Van sueltas: la grilla (`.sa-tiles`) la pone quien las usa.
 */
export const TilesCierre = ({ t, ver, de = 'Setting', baja }) => (
    <>
        <Tile label="Show up" valor={p0(div(t.asistieron, t.base))} color={v('success')}
            help={`De las personas con llamada de ${de} en el período que ya pasó (con o sin reporte), cuántas se presentaron: ${num(t.asistieron)} de ${num(t.base)}. Agendas: esas personas, por la fecha de la llamada. Decisores: presentes que estaban con el que decide, sobre los que el closer respondió. Presentación: presentes a los que se les mostró la oferta.`}
            humo={[v('success')]} baja={baja}
            ver={ver && (() => ver('agendas', { titulo: `Agendas de ${de}` }))}
            sub={<Fichas cols={3} items={[
                { clave: 'ag', Icono: CalendarCheck, rot: 'Agendas', valor: num(t.base), color: v('success'),
                    titulo: `${num(t.asistieron)} de ${num(t.base)} se presentaron · ${num(t.personas)} con llamada en el período` },
                { clave: 'dec', Icono: Crown, rot: 'Decisores', pct: 100 * (div(t.decisores, t.con_dato_decisor) || 0), base: t.con_dato_decisor, color: v('brand-secondary'),
                    titulo: `${t.decisores} de ${t.con_dato_decisor} con el dato · ${t.asistieron - t.con_dato_decisor} sin responder` },
                { clave: 'pre', Icono: Presentation, rot: 'Presentación', pct: 100 * (div(t.presentaron, t.asistieron) || 0), base: t.asistieron, color: v('info'),
                    titulo: `${t.presentaron} de ${t.asistieron} presentes vieron la oferta` },
            ]} />} />
        <Tile label="Close rate by call" valor={p0(div(t.cierres, t.asistieron))} color={v('error')}
            help="Por llamada tomada: de los que se presentaron, cuántos compraron (pago completo o split pay, aunque paguen después del período). Por presentación: sobre los que vieron la oferta. Con seña: contando también a los que dejaron seña."
            humo={[v('error')]} baja={baja}
            ver={ver && (() => ver('ventas', { titulo: `Ventas de ${de}` }))}
            sub={<Fichas cols={2} items={[
                { clave: 'cp', Icono: Presentation, rot: 'Por presentación', pct: 100 * (div(t.cierres, t.presentaron) || 0), base: t.presentaron, color: v('error'),
                    titulo: `${t.cierres} ventas de ${t.presentaron} presentaciones` },
                { clave: 'sn', Icono: Coins, rot: 'Con seña', pct: 100 * (div(t.cierres + t.senas, t.asistieron) || 0), base: t.asistieron, color: v('brand-secondary'),
                    titulo: `${t.cierres} ventas y ${t.senas} señas de ${t.asistieron} presentes` },
            ]} />} />
    </>
);

export const EsqueletoCierre = () => [0, 1].map((i) => <SkeletonKpi key={i} className="kpi" step={i} detail />);

const ORDEN = [{ value: 'cifra', label: 'Mejor a peor' }, { value: 'volumen', label: 'Más agendas' }];

/** Una palabra en el ranking: barra hasta su cifra, la marca de Setting y su cuenta al pasar el mouse. */
const FilaRanking = ({ x, c, max, ref0, i, onClick }) => {
    const val = valorDe(c, x);
    const den = c.suma ? x.ventas : x[c.b];
    const poca = !c.suma && den < c.base;
    const arriba = val != null && ref0 != null && val >= ref0;
    const color = poca ? 'var(--text-muted)' : c.suma ? v(c.color) : arriba ? v('success') : v('error');
    const cuenta = c.suma ? `${num(x.ventas)} ${x.ventas === 1 ? 'venta' : 'ventas'}` : `${c.plata ? usd(x[c.a]) : num(x[c.a])} ${c.de} ${num(den)} ${sobre(c, den)}`;
    return (
        <button type="button" className={`sa-ck-fila${poca ? ' sa-ck-poca' : ''}`} style={{ '--i': i, '--c': color }} onClick={onClick}
            title={`${x.nombre} · ${texto(c, val)}\n${cuenta}${ref0 != null && !c.suma ? `\nSetting: ${texto(c, ref0)}` : ''}${poca ? '\nPoca base para leer la tasa' : ''}`}>
            <span className="sa-ck-nom trunc">{x.nombre}</span>
            <span className="sa-ck-pista">
                <i style={{ '--w': val == null ? 0 : val / max }} />
                {ref0 != null && !c.suma && <em style={{ left: `${(100 * ref0) / max}%` }} aria-hidden="true" />}
            </span>
            <b>{val == null ? '—' : texto(c, val)}</b>
            <small>{cuenta}</small>
        </button>
    );
};

const COLS = ['show_up', 'presentacion', 'decisores', 'close', 'close_pres', 'ticket'];

/** La tabla: una fila por palabra con todas las tasas, coloreadas contra la de Setting. */
const Tabla = ({ filas, t, onAbrir }) => {
    const celda = (k, x) => {
        const c = CIFRA[k];
        const val = valorDe(c, x);
        const ref0 = valorDe(c, t);
        const poca = (x[c.b] || 0) < c.base;
        const tono = val == null || poca ? '' : val >= ref0 ? ' sa-ck-bien' : ' sa-ck-mal';
        return <span key={k} className={`sa-ck-n${tono}`} title={`${c.plata ? usd(x[c.a]) : num(x[c.a])} ${c.de} ${num(x[c.b])} ${sobre(c, x[c.b])}`}>{val == null ? '—' : texto(c, val)}</span>;
    };
    return (
        <div className="sa-ck-tabla" role="table">
            <div className="sa-ck-tr sa-ck-cab" role="row">
                <span>Palabra</span><span>Llamadas</span>{COLS.map((k) => <span key={k}>{CIFRA[k].rot.replace('Tomadores de decisión', 'Decisores').replace('Ticket promedio', 'Ticket')}</span>)}<span>Ventas</span><span>Cash</span><span>% cash</span>
            </div>
            {filas.map((x, i) => (
                <button key={x.clave} type="button" className="sa-ck-tr" role="row" style={{ '--i': i }} onClick={() => onAbrir(x)}>
                    <span className="sa-ck-nom trunc">{x.nombre}</span>
                    <span className="sa-ck-n">{num(x.personas)}</span>
                    {COLS.map((k) => celda(k, x))}
                    <span className="sa-ck-n">{num(x.ventas)}</span>
                    <span className="sa-ck-n">{x.cash ? usd(x.cash) : '—'}</span>
                    <span className="sa-ck-n sa-ck-sh"><i style={{ '--w': div(x.cash, t.cash) || 0 }} />{p0(div(x.cash, t.cash))}</span>
                </button>
            ))}
            <div className="sa-ck-tr sa-ck-total" role="row">
                <span className="sa-ck-nom">Setting</span>
                <span className="sa-ck-n">{num(t.personas)}</span>
                {COLS.map((k) => <span key={k} className="sa-ck-n">{texto(CIFRA[k], valorDe(CIFRA[k], t))}</span>)}
                <span className="sa-ck-n">{num(t.ventas)}</span>
                <span className="sa-ck-n">{usd(t.cash)}</span>
                <span className="sa-ck-n">100%</span>
            </div>
        </div>
    );
};

/** El panel por palabra clave: una cifra por vez en ranking, o todas en la tabla. */
const PorClave = ({ c: d, ver }) => {
    const [vista, setVista] = useState('ranking');
    const [cifra, setCifra] = useState('close');
    const [orden, setOrden] = useState('cifra');
    const c = CIFRA[cifra];
    const t = d.total;
    const ref0 = valorDe(c, t);
    const filas = useMemo(() => {
        const con = d.claves.filter((x) => (c.suma ? x.cash > 0 : vista === 'tabla' ? x.personas > 0 : (x[c.b] || 0) > 0));
        if (orden === 'volumen') return [...con].sort((a, b) => b.personas - a.personas || b.cash - a.cash);
        // Las de poca base, al final: una tasa sobre dos personas no compite con una sobre cuarenta.
        const poca = (x) => !c.suma && (x[c.b] || 0) < c.base;
        return [...con].sort((a, b) => poca(a) - poca(b) || (valorDe(c, b) ?? -1) - (valorDe(c, a) ?? -1));
    }, [d.claves, c, orden, vista]);
    const max = Math.max(...filas.map((x) => valorDe(c, x) || 0), c.suma ? 0 : ref0 || 0, c.plata ? 1 : 0.01);
    const abrir = (x) => ver(c.key === 'cash' || c.key === 'ticket' || c.key === 'close' ? 'ventas' : 'agendas',
        { clave: x.clave, titulo: `${c.key === 'cash' || c.key === 'ticket' || c.key === 'close' ? 'Ventas' : 'Agendas'} · ${x.nombre}` });
    return (
        <Panel id="p-cierre-claves" cab={(
            <PanelCab titulo="Desde la agenda, por palabra clave"
                ayuda="Lo que pasa después de agendar, por la palabra que trajo a cada persona: show up, presentación, tomadores de decisión, close rate y ticket. La línea blanca es Setting entero; en verde, las palabras que lo superan. Las de poca base van al final, en gris. Tocá una para ver sus agendas o sus ventas.">
                <span className="sa-ck-ctrl">
                    {vista === 'ranking' && (
                        <Select size="sm" label="Cifra" value={cifra} onChange={setCifra}
                            options={CIFRAS.map((x) => ({ value: x.key, label: x.rot, meta: texto(x, valorDe(x, t)) }))} />
                    )}
                    <Select size="sm" label="Orden" value={orden} onChange={setOrden} options={ORDEN} />
                    <Tabs valor={vista} onChange={setVista} aria="Vista por palabra clave"
                        ops={[['ranking', 'Ranking', BarChart3], ['tabla', 'Tabla', Rows]]} />
                </span>
            </PanelCab>
        )}>
            {!filas.length ? <Vacio texto="Sin agendas de Setting en el período." /> : vista === 'tabla' ? (
                <Tabla filas={filas} t={t} onAbrir={(x) => ver('agendas', { clave: x.clave, titulo: `Agendas · ${x.nombre}` })} />
            ) : (
                <div className="sa-ck" key={cifra}>
                    {filas.map((x, i) => <FilaRanking key={x.clave} x={x} c={c} max={max} ref0={c.suma ? null : ref0} i={i} onClick={() => abrir(x)} />)}
                </div>
            )}
        </Panel>
    );
};

/**
 * Setting › Dashboard › Desde la agenda (ADR-W523): lo que Closing ve de sus llamadas, pero de las personas de Setting y
 * por la palabra clave que las trajo. Se pide aparte (`/setting/cierre`) para no demorar los paneles de arriba.
 * `parte`: 'tiles' (la fila de tiles) o 'claves' (el panel por palabra).
 */
const Cierre = ({ rango, version, ver, parte, antes }) => {
    const { datos: d, error } = useDatosCacheados(`mk:setting-cierre:${rango.desde}:${rango.hasta}`,
        (signal) => pedirCierre(rango.desde, rango.hasta, { signal }), { version });
    if (error && !d) return null;
    if (parte === 'tiles') return <div className="tc-kpis sa-tiles">{antes}{d ? <TilesCierre t={d.total} ver={ver} baja="p-cierre-claves" /> : <EsqueletoCierre />}</div>;
    if (!d) return <SkeletonPanel className="panel" rows={6} rowHeight={40} step={2} />;
    return <PorClave c={d} ver={ver} />;
};

export default Cierre;
