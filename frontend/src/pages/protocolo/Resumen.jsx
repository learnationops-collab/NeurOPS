// El resumen, en un costado que se abre y se cierra: cuánto hay pendiente, cuánta gente en cada etapa (tocar una
// filtra la lista) y cómo viene el mes. Las estadísticas completas están en Stats.
import { useMemo } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { Button, IconButton } from '../../components/standard';
import { Humo } from '../agendas_v2/ui/base';
import { useContar } from '../agendas_v2/secciones/stats/medir';
import { calcular } from './cuentas';
import { tramoDe } from './tramos';
import { PROTOCOLOS, ayudaDe, dinero, etapasDe, pct } from './modelo';

const MES = { k: 'u30' };

export default function Resumen({ protocolo, casos, etapa, onEtapa, onStats, onCerrar }) {
    const s = useMemo(() => calcular(casos, tramoDe(MES)), [casos]);
    const pendientes = useContar(s.paraHoy);
    const cuenta = useMemo(() => { const m = {}; casos.forEach((c) => { m[c.etapa] = (m[c.etapa] || 0) + 1; }); return m; }, [casos]);
    const max = Math.max(1, ...Object.values(cuenta));
    const tasas = [['Contacto', s.contactados, s.total], ['Respuesta', s.respondieron, s.contactados], [PROTOCOLOS[protocolo].fin.tasa, s.aceptaron, s.contactados]];

    return (
        <aside className="pt-lado pt-res caja" aria-label="Resumen">
            <Humo clase="humo--tarjeta humo--suave" />
            <header className="pt-lado-cab">
                <h2 className="t-h3">Resumen</h2>
                <IconButton size="sm" label="Cerrar el resumen" icon={<X size={16} aria-hidden="true" />} onClick={onCerrar} />
            </header>

            <div className="pt-res-hoy">
                <b className="tot-n num" aria-label={`${s.paraHoy} pendientes`}>{pendientes}</b>
                <span>pendientes</span>
                <dl className="tot-l">
                    <div className={s.atrasados ? 'pt-res--mal' : undefined}><dt>Atrasados</dt><dd className="num">{s.atrasados}</dd></div>
                    <div><dt>Sin contactar</dt><dd className="num">{s.sinContactar}</dd></div>
                </dl>
            </div>

            <section aria-label="Etapas">
                <h3 className="pt-res-t">Etapas</h3>
                <div className="pt-res-etapas">
                    {etapasDe(protocolo, cuenta).filter((e) => cuenta[e.id] || !['ganado', 'apagado'].includes(e.id)).map((e, i) => (
                        <button key={e.id} type="button" className="pt-res-e" style={{ '--c': e.color, '--d': i * 40 + 'ms' }} aria-pressed={etapa === e.id}
                            data-tip={ayudaDe(e.id)} onClick={() => onEtapa(etapa === e.id ? '' : e.id)}>
                            <span className="pt-res-ico" aria-hidden="true"><e.Icono size={14} /></span>
                            <span className="trunc">{e.label}</span>
                            <b className="num">{cuenta[e.id] || 0}</b>
                            <span className="pp-pista"><i style={{ width: ((cuenta[e.id] || 0) / max) * 100 + '%' }} /></span>
                        </button>
                    ))}
                </div>
            </section>

            <section aria-label="Últimos 30 días">
                <h3 className="pt-res-t">Últimos 30 días</h3>
                <dl className="tot-l pt-res-mes">
                    {tasas.map(([k, a, b]) => <div key={k}><dt>{k}</dt><dd className="num">{pct(a, b)}<small>{a} de {b}</small></dd></div>)}
                    <div><dt>{PROTOCOLOS[protocolo].dinero}</dt><dd className="num">{dinero(s.cash)}</dd></div>
                </dl>
            </section>

            <Button variant="secondary" size="sm" className="pt-res-ir" icon={<ArrowUpRight size={15} aria-hidden="true" />} onClick={onStats}>Ver Stats</Button>
        </aside>
    );
}
