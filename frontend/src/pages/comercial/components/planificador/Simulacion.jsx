import { RotateCcw } from 'lucide-react';
import { Segmented, useMontado } from '../Shared';
import Tip from '../Tip';
import { cuantasTocadas } from './palancas';
import { PARTES, Tend, cambio, corto, dinero } from './piezas';
import SimulacionCadena from './SimulacionCadena';
import Resultado from './SimulacionResultado';
import Guardar from './Guardar';
import Objetivos from './Objetivos';
import { objetivosSim } from './objetivosModelo';

const BASES = [{ key: 'mes', label: 'Este mes' }, { key: '30', label: '30 días' }, { key: '90', label: '90 días' }];

/** Los meses del escenario, como pestañas: el cash de cada uno y cuánto cambia contra la base. */
const Meses = ({ sim, foco, onFoco }) => {
    const montado = useMontado();
    const tope = Math.max(...sim.meses.flatMap(m => [m.base.cash, m.esc.cash]), 1);
    return (
        <div className="pl-meses" role="tablist" aria-label="Mes que se mira">
            {sim.meses.map((m, i) => (
                <button key={m.clave} type="button" role="tab" className="pl-mes" aria-selected={i === foco} onClick={() => onFoco(i)}
                    title={PARTES.map(x => `${x.label} ${dinero(m.esc[x.clave])}`).join(' · ')}>
                    <span className="pl-mes-l">{m.etiqueta}{m.actual && <em>en curso</em>}</span>
                    <span className="pl-mes-n num">{corto(m.esc.cash)}<Tend pct={cambio(m.esc.cash, m.base.cash)} titulo={`Base: ${dinero(m.base.cash)}`} /></span>
                    <span className="pl-mes-barra" aria-hidden="true">
                        {PARTES.map(x => (
                            <i key={x.clave} style={{ width: `${montado ? (m.esc[x.clave] / tope) * 100 : 0}%`, background: x.color }} />
                        ))}
                    </span>
                </button>
            ))}
        </div>
    );
};

/** Simulación: los meses que vienen si cambia algo de la cadena. La base es una ventana real. */
const Simulacion = ({ p }) => {
    const { sim } = p;
    const foco = Math.min(p.foco, sim.meses.length - 1);
    const mes = sim.meses[foco];
    const tocadas = cuantasTocadas(p.palancas);
    return (
        <div className="pl">
            <div className="pl-sim-barra">
                <span className="pl-campo">
                    <span className="pl-campo-l">Base<Tip titulo="Base" texto="De dónde sale el valor de partida de cada número: el ritmo y las tasas de este mes, de los últimos 30 días o de los últimos 90." /></span>
                    <Segmented opciones={BASES} valor={p.linea} onChange={p.setLinea} ariaLabel="Base de la simulación" chico />
                </span>
                <button type="button" className="btn btn--linea btn--sm pl-sim-reset" onClick={p.restablecer} disabled={!tocadas}>
                    <RotateCcw size={13} aria-hidden="true" />Volver a la base{tocadas > 0 && <span className="cuenta num">{tocadas}</span>}
                </button>
                <Guardar p={p} clave="simulacion" />
            </div>
            {sim.respaldo && <p className="t-cap mut">El mes recién empieza: la base usa los últimos 14 días.</p>}
            <Meses sim={sim} foco={foco} onFoco={p.setFoco} />
            <div className="pl-sim">
                <p className="pl-flota num" aria-hidden="true">
                    <span>{mes.etiqueta}</span><b>{dinero(mes.esc.cash)}</b><Tend pct={cambio(mes.esc.cash, mes.base.cash)} />
                </p>
                <SimulacionCadena p={p} mes={mes} />
                <Resultado mes={mes} />
            </div>
            <Objetivos o={objetivosSim(mes, p.meta)} meta={p.meta} setMeta={p.setMeta} valores={p.palancas} onCambiar={p.mover}
                cab={{ label: `Cash de ${mes.etiqueta}`, valor: mes.esc.cash, base: mes.base.cash }}
                sub={mes.actual ? `${mes.etiqueta} · lo que queda` : mes.etiqueta}
                tip={`Lo que tiene que lograr cada equipo por día hábil y por semana (5 días hábiles) para que ${mes.etiqueta} cierre así. Escribí objetivos redondos en los campos (agendas de cada setter, de Workshop, ventas, ticket, cuotas): mueven todo el escenario y el cash. Las agendas de cada setter salen de cuántas sacó en la base elegida.`} />
        </div>
    );
};

export default Simulacion;
