import { Crown, Headphones, PhoneCall, Presentation } from 'lucide-react';
import Cifra from '../../../comercial/components/Cifra';
import { useEntrada } from '../workshop-publico/useEntrada';
import { div, num } from './cuentas';
import './dibujos-cierre.css';

const p0 = (x) => (x == null ? '—' : `${Math.round(x * 100)}%`);
const ancho = (n, de) => ({ width: `${100 * Math.min(1, div(n, de) || 0)}%` });

/** Una rama del show up: su barra se llena con los presentes. Toca y abre la lista. */
const Rama = ({ Icono, rot, n, de, color, orden, titulo, onClick }) => (
    <button type="button" className="dcr-rama" style={{ '--c': color }} onClick={onClick} title={titulo}>
        <span className="dcr-rot"><Icono size={14} strokeWidth={2.2} aria-hidden="true" />{rot}</span>
        <span className="dcr-riel" aria-hidden="true"><i data-m="barra" data-n={orden} style={ancho(n, de)} /></span>
        <Cifra className="dcr-n" valor={p0(div(n, de))} />
    </button>
);

const Hoja = ({ Icono, rot, n, de, color, orden, titulo }) => (
    <span className="dcr-hoja" style={{ '--c': color }} title={titulo}>
        <span className="dcr-rot"><Icono size={13} strokeWidth={2.2} aria-hidden="true" />{rot}<b>{p0(div(n, de))}</b></span>
        <span className="dcr-riel" aria-hidden="true"><i data-m="barra" data-n={orden} style={ancho(n, de)} /></span>
    </span>
);

/**
 * Show up (Mario, 31/12/2026: «menos texto y más representación»): el total se abre en sus dos ramas, closers y triage, y de la de
 * closers cuelgan decisores y presentación, que salen solo de esos presentes. Las cuentas van en el `title`.
 */
export const RamasShowUp = ({ t, lista }) => {
    const fueron = t.asistieron + t.triage_asistieron;
    const llamadas = t.base + t.triage_base;
    const caja = useEntrada([fueron, llamadas, t.asistieron, t.decisores, t.presentaron].join());
    return (
        <div className="dcr" ref={caja}>
            <p className="dcr-total" title={`${num(fueron)} de ${num(llamadas)} llamadas`}><Cifra className="kpi-n" valor={p0(div(fueron, llamadas))} /></p>
            <div className="dcr-ramas">
                <div className="dcr-brazo">
                    <Rama Icono={PhoneCall} rot="Closers" n={t.asistieron} de={t.base} color="var(--success)" orden={0}
                        titulo={`${num(t.asistieron)} de ${num(t.base)} se presentaron con un closer`} onClick={lista('closing', 'Llamadas con closers')} />
                    <div className="dcr-hojas">
                        <Hoja Icono={Crown} rot="Decisores" n={t.decisores} de={t.con_dato_decisor} color="var(--brand-secondary)" orden={3}
                            titulo={`${num(t.decisores)} de ${num(t.con_dato_decisor)} con el dato · ${num(t.asistieron - t.con_dato_decisor)} sin responder`} />
                        <Hoja Icono={Presentation} rot="Presentación" n={t.presentaron} de={t.asistieron} color="var(--info)" orden={5}
                            titulo={`${num(t.presentaron)} de ${num(t.asistieron)} presentes con el closer vieron la oferta`} />
                    </div>
                </div>
                <div className="dcr-brazo">
                    <Rama Icono={Headphones} rot="Triage" n={t.triage_asistieron} de={t.triage_base} color="var(--cat-3)" orden={1}
                        titulo={`${num(t.triage_asistieron)} de ${num(t.triage_base)} se presentaron al triage`} onClick={lista('triage', 'Llamadas de triage')} />
                </div>
            </div>
        </div>
    );
};

/**
 * Close rate: las mismas ventas sobre dos bases. El largo de cada barra es su base (presentes, presentaciones), así el tramo de ventas
 * mide igual en las dos y se ve por qué la segunda tasa es más alta. El tramo claro son las señas.
 */
export const BarrasCloseRate = ({ t }) => {
    const senas = t.cierres + t.senas;
    const caja = useEntrada([t.cierres, senas, t.asistieron, t.presentaron].join());
    const filas = [
        { k: 'call', Icono: PhoneCall, rot: 'By call', de: t.asistieron, que: 'llamadas tomadas por closers' },
        { k: 'pres', Icono: Presentation, rot: 'Por presentación', de: t.presentaron, que: 'presentaciones' },
    ];
    const mayor = Math.max(t.asistieron, t.presentaron);
    return (
        <div className="dcc" ref={caja}>
            <p className="dcc-ley"><span>Venta</span><span>Con seña</span></p>
            {filas.map(({ k, Icono, rot, de, que }, i) => (
                <div key={k} className="dcc-fila" title={`${num(t.cierres)} ventas y ${num(t.senas)} señas de ${num(de)} ${que}`}>
                    <span className="dcr-rot"><Icono size={14} strokeWidth={2.2} aria-hidden="true" />{rot}</span>
                    <Cifra className="dcc-n" valor={p0(div(t.cierres, de))} />
                    <Cifra className="dcc-s" valor={p0(div(senas, de))} />
                    <span className="dcc-riel" style={ancho(de, mayor)} aria-hidden="true">
                        <i data-m="barra" data-n={i * 2 + 3} className="dcc-con" style={ancho(senas, de)} />
                        <i data-m="barra" data-n={i * 2} style={ancho(t.cierres, de)} />
                    </span>
                </div>
            ))}
        </div>
    );
};
