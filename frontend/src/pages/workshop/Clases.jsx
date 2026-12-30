// Clases: cómo le fue a cada una. Arriba se elige; abajo su embudo y lo que costó.
import { useState } from 'react';
import { History } from 'lucide-react';
import { useWk } from './contexto';
import { Hueso, Vacio, plural } from './piezas';
import { diaCorto } from './datos/useWorkshopDari';

const VIVO = 'var(--sr1)';
const RESTO = 'var(--sr2)';
const VENTA = 'var(--sr3)';
const div = (a, b) => (b > 0 && a != null ? a / b : null);
const usd = (n) => (n == null ? 'Sin dato' : `US$ ${n.toLocaleString('es', { minimumFractionDigits: n < 100 ? 2 : 0, maximumFractionDigits: n < 100 ? 2 : 0 })}`);
const veces = (n) => (n == null ? 'Sin dato' : `${n.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`);
const pct = (a, b, de) => (b > 0 ? `${Math.round((a / b) * 100)}% ${de}` : '');
const dia = (f) => diaCorto(f).replace(/[,.]/g, '');

const embudoDe = (t) => [
    ['Clics en unirme', t.leads, RESTO, (g) => `${usd(div(g, t.leads))} cada uno`],
    ['Entraron al grupo', t.whatsapp_leads, RESTO, (g) => `${usd(div(g, t.whatsapp_leads))} cada uno`],
    ['Pico en la sala', t.show_up, VIVO, () => pct(t.show_up, t.whatsapp_leads, 'del grupo')],
    ['Inicio del pitch', t.pitch_leads, VIVO, () => pct(t.pitch_leads, t.show_up, 'del vivo')],
    ['Fin del pitch', t.pitch_final_leads, VIVO, () => pct(t.pitch_final_leads, t.pitch_leads, 'del pitch')],
    ['Aplicaron', t.aplicaciones_form, RESTO, (g) => `${usd(div(g, t.aplicaciones_form))} cada uno`],
    ['Agendaron', t.agendas_exitosas, RESTO, (g) => `${usd(div(g, t.agendas_exitosas))} cada uno`],
    ['Compraron', t.sales, VENTA, (g) => `${usd(div(g, t.sales))} cada uno`],
];

const cifrasDe = (t) => {
    const g = t.inversion || 0;
    return [
        [veces(div(t.cash_ventas, g)), 'ROAS de ventas nuevas', `${usd(t.cash_ventas)} en ventas nuevas`],
        [veces(div(t.cash_collected, g)), 'ROAS total', `${usd(t.cash_collected)} con señas y cuotas`],
        [usd(div(g, t.whatsapp_leads)), 'por lead real', `Gasto ÷ ${t.whatsapp_leads || 0} en el grupo nuevo`],
        [usd(div(g, t.leads)), 'por lead según Meta', `Gasto ÷ ${t.leads || 0} clics`],
        [usd(div(g, t.agendas_exitosas)), 'por agenda', plural(t.agendas_exitosas || 0, 'agenda')],
        [usd(div(g, t.sales)), 'por venta', plural(t.sales || 0, 'venta')],
    ];
};

export default function Clases() {
    const { clases } = useWk();
    const [id, setId] = useState(null);
    if (!clases.lista) return <main className="main cla">{clases.error ? <Vacio Icono={History} titulo={clases.error} /> : <><div className="cla-t"><Hueso n={4} alto="76px" /></div><Hueso /></>}</main>;
    if (!clases.lista.length) return <main className="main"><Vacio Icono={History} titulo="Todavía no hay clases terminadas" detalle="Cuando termine la primera, acá ves cómo le fue" /></main>;
    const t = clases.lista.find((x) => x.id === id) || clases.lista[0];
    const embudo = embudoDe(t);
    const tope = Math.max(1, ...embudo.map(([, n]) => n || 0));
    return (
        <main className="main cla">
            <section className="cla-t sc" aria-label="Clases anteriores">
                {clases.lista.map((x) => {
                    const r = div(x.cash_ventas, x.inversion);
                    return (
                        <button key={x.id} type="button" className="k-st" aria-pressed={x.id === t.id} onClick={() => setId(x.id)}>
                            <span><b className="cla-d">{dia(x.date)}</b><span className="t2 sm">{plural(x.sales || 0, 'venta')}, {usd(x.cash_ventas || 0)}</span></span>
                            <span className="cla-r"><b className={r >= 1 ? 'ok' : 'wa'}>{r == null ? 'Sin gasto' : veces(r)}</b><span className="t2 sm">ROAS</span></span>
                        </button>
                    );
                })}
            </section>
            <section className="cla-b" key={t.id}>
                <div className="pn sc cla-e" role="list" aria-label={`Embudo del ${dia(t.date)}`}>
                    <p className="t2 sm cla-l"><span><i style={{ background: RESTO }} />Grupo y agenda</span><span><i style={{ background: VIVO }} />En vivo</span><span><i style={{ background: VENTA }} />Ventas</span></p>
                    {embudo.map(([texto, n, color, detalle]) => (
                        <div key={texto} role="listitem" data-tip={`${texto}: ${n ?? 'sin dato'}|${n ? detalle(t.inversion || 0) : ''}`}>
                            <span>{texto}</span><div className="br" style={{ width: `${Math.sqrt((n || 0) / tope) * 100}%`, background: color }} /><b>{n ?? 'Sin dato'}</b>
                        </div>
                    ))}
                </div>
                <div className="pn sc cla-k">
                    {cifrasDe(t).map(([n, texto, tip]) => <div key={texto} data-tip={tip}><b className="big">{n}</b><span className="t2 sm">{texto}</span></div>)}
                    <p className="t2 sm">Gasto {usd(t.inversion || 0)}{t.inversion_de_meta ? ', de Meta' : ''}</p>
                </div>
            </section>
        </main>
    );
}
