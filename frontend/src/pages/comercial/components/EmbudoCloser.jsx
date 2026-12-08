import { useState } from 'react';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import { PASOS_CLOSER, destinoDeCanal, destinoDeFuente } from './destinos';
import { Panel, PanelCab, Tabs, Vacio } from './PiezasAnalizar';

/**
 * El embudo del closer (ADR-W430): cuatro bandas que se angostan de verdad, cada una del ancho de su paso al
 * del siguiente. Por PERSONA (ADR-W421). Las pestañas lo cortan por dónde vino la agenda: la fuente
 * (`por_fuente`, la misma regla del corte «Fuente» de Segmentos) o las que pasaron por triage (`por_canal`).
 * Cada banda abre su lista en Revisar con ese mismo corte.
 */
const FUENTES = ['Setting', 'Workshop', 'Otras'];
const ANCHO_MIN = 9;

// Cada corte: de dónde sale su número en un paso y cómo se corta la lista.
const CORTES = {
    todos: { rotulo: 'Todos', n: (p) => p.n, destino: (d) => d },
    ...Object.fromEntries(FUENTES.map(f => [f, {
        rotulo: f, n: (p) => p.por_fuente?.[f] || 0, destino: (d) => destinoDeFuente(d, f),
    }])),
    triage: { rotulo: 'Triage', n: (p) => p.por_canal?.triage || 0, destino: (d) => destinoDeCanal(d, 'triage') },
};

const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);

const EmbudoCloser = ({ funnel, irA, className }) => {
    const [corte, setCorte] = useState('todos');
    const conFuente = Boolean(funnel?.[0]?.por_fuente);
    const claves = ['todos',
        ...(conFuente ? FUENTES.filter(f => f !== 'Otras' || CORTES.Otras.n(funnel[0]) > 0) : []),
        ...(funnel?.[0]?.por_canal ? ['triage'] : [])];
    const def = CORTES[claves.includes(corte) ? corte : 'todos'];
    const pasos = (funnel || []).map(p => ({ ...p, n: def.n(p), voc: PASOS_CLOSER[p.paso] || {} }));
    const tope = pasos[0]?.n || 0;
    const ancho = (n) => (tope && n > 0 ? Math.max(ANCHO_MIN, (n / tope) * 100) : ANCHO_MIN);
    // El cuello: la conversión más baja desde el segundo salto (el primero es el show up, que no es de la llamada).
    const tasas = pasos.map((p, i) => (i ? pct(p.n, pasos[i - 1].n) : null));
    const cuello = tasas.reduce((peor, t, i) => (i >= 2 && t !== null && (peor === null || t < tasas[peor]) ? i : peor), null);
    const descartadas = corte === 'todos' ? funnel?.[0]?.descartadas : 0;
    const ops = claves.map(k => [k, <>{CORTES[k].rotulo}<span className="tc-cuenta">{CORTES[k].n(funnel[0])}</span></>]);
    return (
        <Panel id="p-embudo" className={className} cab={
            <PanelCab titulo="Embudo"
                ayuda="Por persona: cada lead cuenta una vez. El % es cuántas pasaron del paso anterior. Tocá una banda para ver la lista.">
                {claves.length > 1 && <Tabs valor={def === CORTES[corte] ? corte : 'todos'} onChange={setCorte} ops={ops} aria="De dónde vino la agenda" />}
            </PanelCab>
        }>
            {!tope ? <Vacio texto={corte === 'todos' ? 'Sin llamadas en el período.' : `Sin personas de ${def.rotulo} en el período.`} /> : (
                <div className="tc-emb" key={corte}>
                    {pasos.map((p, i) => {
                        const sig = pasos[i + 1];
                        const arriba = ancho(p.n);
                        const abajo = sig ? ancho(sig.n) : Math.max(ANCHO_MIN, arriba * 0.82);
                        const ir = p.n ? abrir(irA, def.destino(p.voc.destino)) : undefined;
                        const Banda = ir ? 'button' : 'span';
                        const titulo = [p.voc.ayuda, i === 1 && p.show_up != null && corte === 'todos'
                            ? `Show up de la 1ª llamada: ${p.show_up}%.` : null].filter(Boolean).join(' ');
                        return (
                            <div key={p.paso} className="tc-emb-paso">
                                <span className="tc-emb-id" title={titulo || undefined}>
                                    <span className="tc-emb-nom">{p.paso}</span>
                                    <b className="tc-emb-n">{p.n}</b>
                                </span>
                                <Banda className="tc-emb-banda" {...(ir ? { type: 'button', onClick: ir,
                                    'aria-label': `${p.paso}: ${p.n}. Ver la lista` } : {})}>
                                    <i style={{
                                        '--a': `${(100 - arriba) / 2}%`, '--b': `${(100 - abajo) / 2}%`, '--i': i,
                                        '--c': `color-mix(in oklab, var(--ramp-a), var(--ramp-b) ${Math.round((i / Math.max(pasos.length - 1, 1)) * 100)}%)`,
                                        opacity: p.n ? 1 : 0.25,
                                    }} />
                                </Banda>
                                <span className="tc-emb-tasa" data-cuello={i === cuello ? '1' : undefined}
                                    title={i ? `${p.n} de ${pasos[i - 1].n} · ${pasos[i - 1].paso}` : undefined}>
                                    {i > 0 && <b>{tasas[i] === null ? '—' : `${tasas[i]}%`}</b>}
                                    {i === cuello && <span className="tc-chip tc-chip--dn" title="El paso donde más personas se caen">Cuello</span>}
                                    {i === 0 && descartadas > 0 && (
                                        <button type="button" className="tc-chip tc-ir" onClick={abrir(irA, p.voc.destinoDescartadas)}
                                            title="Agendas descartadas: están contadas en Personas. Ver la lista">
                                            {descartadas} desc.
                                        </button>
                                    )}
                                </span>
                            </div>
                        );
                    })}
                </div>
            )}
        </Panel>
    );
};

export default EmbudoCloser;
