// El resumen, en un costado que se abre y se cierra, siempre de lo que se está filtrando: cuánta gente hay, cuánta en cada
// etapa (tocarlas filtra; se pueden sumar varias) y cómo viene el mes. Las estadísticas completas están en Stats.
import { useMemo } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { Button, IconButton } from '../../components/standard';
import { Humo } from '../agendas_v2/ui/base';
import { useContar } from '../agendas_v2/secciones/stats/medir';
import { calcular } from './cuentas';
import { tramoDe } from './tramos';
import { PROTOCOLOS, ayudaDe, dinero, etapasDe, hayFiltros, pasa, pct } from './modelo';

const MES = { k: 'u30' };

/** `casos`: la lista sin filtrar; `filas`: las que pasan el filtro. */
export default function Resumen({ lista, casos, filas, vista, onEtapa, onStats, onCerrar }) {
    const { protocolo } = lista, sumar = (de) => filas.reduce((n, c) => n + (de(c) || 0), 0);
    // Las etapas y el mes se miran con todos los filtros menos el de etapa: si no, las demás quedarían en cero.
    const sinEtapa = useMemo(() => casos.filter((c) => pasa(c, vista, 'etapa')), [casos, vista]);
    const s = useMemo(() => calcular(sinEtapa, tramoDe(MES)), [sinEtapa]);
    const hoy = useMemo(() => calcular(filas, null), [filas]);
    const numero = useContar(filas.length);
    const soloToca = vista.cuales === 'toca', filtrado = hayFiltros(vista);
    const deCuantos = soloToca ? casos.filter((c) => c.toca).length : casos.length;
    const cuenta = useMemo(() => { const m = {}; sinEtapa.forEach((c) => { m[c.etapa] = (m[c.etapa] || 0) + 1; }); return m; }, [sinEtapa]);
    const puestas = vista.filtros?.etapa || [];
    const max = Math.max(1, ...Object.values(cuenta));
    // En Seguimientos cada contacto se reporta en la ficha: no hay embudo del mes que mostrar.
    const fin = PROTOCOLOS[protocolo].fin;
    const tasas = fin ? [['Contacto', s.contactados, s.total], ['Respuesta', s.respondieron, s.contactados], [fin.tasa, s.aceptaron, s.contactados]] : [];

    return (
        <aside className="pt-lado pt-res caja" aria-label="Resumen">
            <Humo clase="humo--tarjeta humo--suave" />
            <header className="pt-lado-cab">
                <h2 className="t-h3">Resumen</h2>
                <IconButton size="sm" label="Cerrar el resumen" icon={<X size={16} aria-hidden="true" />} onClick={onCerrar} />
            </header>

            <div className="pt-res-hoy">
                <b className="tot-n num" aria-label={`${filas.length} ${soloToca ? 'pendientes' : 'personas'}`}>{numero}</b>
                <span>{soloToca ? 'pendientes' : filas.length === 1 ? 'persona' : 'personas'}{filtrado && <em className="num"> de {deCuantos}</em>}</span>
                <dl className="tot-l">
                    {!soloToca && <div><dt>Pendientes</dt><dd className="num">{hoy.paraHoy}</dd></div>}
                    <div className={hoy.atrasados ? 'pt-res--mal' : undefined}><dt>Atrasados</dt><dd className="num">{hoy.atrasados}</dd></div>
                    <div><dt>Sin contactar</dt><dd className="num">{hoy.sinContactar}</dd></div>
                    {lista.monto && <div><dt>{lista.montoDe[0].toUpperCase() + lista.montoDe.slice(1)}</dt><dd className="num">{dinero(sumar(lista.monto))}</dd></div>}
                    {lista.monto && <div><dt>Ya entró</dt><dd className="num">{dinero(sumar((c) => c.plan?.entro))}</dd></div>}
                </dl>
            </div>

            <section aria-label="Etapas">
                <h3 className="pt-res-t">Etapas</h3>
                <div className="pt-res-etapas">
                    {etapasDe(protocolo, cuenta).filter((e) => cuenta[e.id] || !['ganado', 'apagado'].includes(e.id)).map((e, i) => (
                        <button key={e.id} type="button" className="pt-res-e" style={{ '--c': e.color, '--d': i * 40 + 'ms' }} aria-pressed={puestas.includes(e.label)}
                            data-tip={ayudaDe(e.id)} onClick={() => onEtapa(e.id)}>
                            <span className="pt-res-ico" aria-hidden="true"><e.Icono size={14} /></span>
                            <span className="trunc">{e.label}</span>
                            <b className="num">{cuenta[e.id] || 0}</b>
                            <span className="pp-pista"><i style={{ width: ((cuenta[e.id] || 0) / max) * 100 + '%' }} /></span>
                        </button>
                    ))}
                </div>
            </section>

            {fin && <section aria-label="Últimos 30 días">
                <h3 className="pt-res-t">Últimos 30 días</h3>
                <dl className="tot-l pt-res-mes">
                    {tasas.map(([k, a, b]) => <div key={k}><dt>{k}</dt><dd className="num">{pct(a, b)}<small>{a} de {b}</small></dd></div>)}
                    {protocolo !== 'cash' && <div><dt>{PROTOCOLOS[protocolo].dinero}</dt><dd className="num">{dinero(s.cash)}</dd></div>}
                </dl>
            </section>}

            {fin && <Button variant="secondary" size="sm" className="pt-res-ir" icon={<ArrowUpRight size={15} aria-hidden="true" />} onClick={onStats}>Ver Stats</Button>}
        </aside>
    );
}
