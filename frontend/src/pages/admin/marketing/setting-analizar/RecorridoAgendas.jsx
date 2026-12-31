import { ArrowRight } from 'lucide-react';
import { Tip } from '../../../comercial/components/Shared';
import Cifra from '../../../comercial/components/Cifra';
import { useEntrada } from '../workshop-publico/useEntrada';
import { div, num } from './cuentas';

const TRAMOS = [
    { k: 'directo', rot: 'Closing directo', color: 'var(--success)' },
    { k: 'por_triage', rot: 'Closing por triage', color: 'var(--info)' },
    { k: 'solo_triage', rot: 'Solo triage', color: 'var(--cat-3)' },
    { k: 'sin_llamada', rot: 'Sin su llamada todavía', color: 'color-mix(in srgb, var(--text-muted) 55%, transparent)' },
];

/**
 * El recorrido de las agendas (Mario, 31/12/2026, ADR-W719): cuántas fueron directo a un closer, cuántas llegaron por el triage,
 * cuántas quedaron en el triage y cuántas esperan su llamada; a la derecha, qué parte del triage pasa a closing. Cada tramo abre su
 * lista.
 */
const RecorridoAgendas = ({ t, lista }) => {
    const vivos = TRAMOS.filter((x) => t[x.k]);
    const total = vivos.reduce((n, x) => n + t[x.k], 0);
    const caja = useEntrada(`${vivos.map((x) => t[x.k]).join()}`);
    if (!total) return null;
    const paso = div(t.triage_pasaron, t.triage_asistieron);
    return (
        <section className="kpi caja sa-rec" ref={caja}>
            <div className="sa-rec-via">
                <div className="kpi-cab">
                    <p className="t-eyebrow">Recorrido de las agendas</p>
                    <Tip titulo="Recorrido de las agendas" texto="Personas, una vez cada una. Closing directo: hablaron con un closer sin pasar por el triage. Closing por triage: el triage las pasó a un closer. Solo triage: no pasaron. Sin su llamada todavía: agendaron en el período y la llamada es más adelante, se canceló o se reagendó." />
                </div>
                <div className="sa-rec-barra" data-m="barra" aria-hidden="true">
                    {vivos.map((x) => <i key={x.k} style={{ flexGrow: t[x.k], background: x.color }} />)}
                </div>
                <div className="sa-rec-ley">
                    {vivos.map((x) => (
                        <button key={x.k} type="button" onClick={lista(x.k, x.rot)} title="Ver la lista">
                            <span><i style={{ background: x.color }} aria-hidden="true" />{x.rot}</span>
                            <b>{num(t[x.k])}</b><small>{Math.round((100 * t[x.k]) / total)}%</small>
                        </button>
                    ))}
                </div>
            </div>
            {t.triage_asistieron > 0 && (
                <button type="button" className="sa-rec-paso" onClick={lista('pasaron', 'Pasaron de triage a closing')} title="Ver la lista">
                    <span className="sa-rec-rot">Triage <ArrowRight size={13} aria-hidden="true" /> Closing</span>
                    <Cifra className="sa-rec-n" valor={`${Math.round(100 * paso)}%`} />
                    <small>{num(t.triage_pasaron)} de {num(t.triage_asistieron)} que fueron al triage</small>
                </button>
            )}
        </section>
    );
};

export default RecorridoAgendas;
