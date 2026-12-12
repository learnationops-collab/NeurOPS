import { RotateCcw } from 'lucide-react';
import Cifra from '../Cifra';
import { Segmented, useMontado } from '../Shared';
import Tip from '../Tip';
import { GRUPOS, PALANCAS, cuantasTocadas } from './palancas';
import { PARTES, Palanca, Tend, cambio, dinero } from './piezas';
import Resultado from './SimulacionResultado';

const BASES = [{ key: 'mes', label: 'Este mes' }, { key: '30', label: '30 días' }, { key: '90', label: '90 días' }];

/** Los meses del escenario: el cash de cada uno, partido por lo que lo compone. Tocar uno lo abre. */
const Meses = ({ sim, foco, onFoco }) => {
    const montado = useMontado();
    const tope = Math.max(...sim.meses.flatMap(m => [m.base.cash, m.esc.cash]), 1);
    return (
        <div className="pl-meses" role="group" aria-label="Mes que se mira">
            {sim.meses.map((m, i) => (
                <button key={m.clave} type="button" className="pl-mes" aria-pressed={i === foco} onClick={() => onFoco(i)}>
                    <span className="pl-mes-l">{m.etiqueta}{m.actual && <em>en curso</em>}</span>
                    <Cifra className="pl-mes-n num" valor={dinero(m.esc.cash)} desdeAnterior />
                    <span className="pl-mes-barra" title={PARTES.map(p => `${p.label} ${dinero(m.esc[p.clave])}`).join(' · ')}>
                        {PARTES.map(p => (
                            <i key={p.clave} style={{ width: `${montado ? (m.esc[p.clave] / tope) * 100 : 0}%`, background: p.color }} />
                        ))}
                        <b style={{ left: `${(m.base.cash / tope) * 100}%` }} aria-hidden="true" />
                    </span>
                    <span className="pl-mes-pie num">
                        <Tend pct={cambio(m.esc.cash, m.base.cash)} titulo={`Base: ${dinero(m.base.cash)}`} />
                        <span className="mut" title="El cash menos la inversión en anuncios y las comisiones">queda {dinero(m.esc.queda)}</span>
                    </span>
                </button>
            ))}
        </div>
    );
};

const Grupo = ({ grupo, sim, palancas, mover }) => {
    const tocadas = cuantasTocadas(palancas, grupo.palancas);
    return (
        <section className="pl-grupo" style={{ '--c': grupo.color }}>
            <h3 className="pl-grupo-t"><i aria-hidden="true" />{grupo.titulo}
                {tocadas > 0 && <span className="cuenta num" title={`${tocadas} cambiadas`}>{tocadas}</span>}
            </h3>
            {grupo.palancas.map(clave => {
                const def = PALANCAS[clave];
                return (
                    <Palanca key={clave} id={clave} def={def} base={def.base(sim.perfil, sim)} valor={palancas[clave]}
                        fluye={def.fluye ? def.fluye(sim.dia.esc) : undefined} onCambiar={(v) => mover(clave, v)} />
                );
            })}
        </section>
    );
};

/** Simulación: los meses que vienen si se mueve una palanca. La base es una ventana real. */
const Simulacion = ({ p }) => {
    const { sim } = p;
    const foco = Math.min(p.foco, sim.meses.length - 1);
    const mes = sim.meses[foco];
    const tocadas = cuantasTocadas(p.palancas);
    return (
        <div className="pl">
            <div className="pl-sim-barra">
                <span className="pl-campo">
                    <span className="pl-campo-l">Base<Tip titulo="Base" texto="De dónde sale el valor de partida de cada palanca: el ritmo y las tasas de este mes, de los últimos 30 días o de los últimos 90." /></span>
                    <Segmented opciones={BASES} valor={p.linea} onChange={p.setLinea} ariaLabel="Base de la simulación" chico />
                </span>
                <label className="pl-campo">
                    <span className="pl-campo-l">Capacidad libre<Tip titulo="Capacidad libre" texto="Cuántas llamadas más pueden tomar los closers de hoy antes de saturarse. Pasado ese tope, las agendas de más quedan sin atender." /></span>
                    <span className="pl-pal-campo">
                        <input type="number" inputMode="numeric" autoComplete="off" name="capacidad-libre" min={0} max={200} step={5} value={p.holgura}
                            onChange={(e) => p.setHolgura(Math.max(0, Math.min(200, Number(e.target.value) || 0)))} />
                        <span aria-hidden="true">%</span>
                    </span>
                </label>
                <button type="button" className="btn btn--linea btn--sm pl-sim-reset" onClick={p.restablecer} disabled={!tocadas}>
                    <RotateCcw size={13} aria-hidden="true" />Volver a la base{tocadas > 0 && <span className="cuenta num">{tocadas}</span>}
                </button>
            </div>
            {sim.respaldo && <p className="t-cap mut">El mes recién empieza: la base usa los últimos 14 días.</p>}
            <Meses sim={sim} foco={foco} onFoco={p.setFoco} />
            <div className="pl-sim">
                <p className="pl-flota num" aria-hidden="true">
                    <span>{mes.etiqueta}</span><b>{dinero(mes.esc.cash)}</b><Tend pct={cambio(mes.esc.cash, mes.base.cash)} />
                </p>
                <div className="pl-grupos">
                    {GRUPOS.map(g => <Grupo key={g.clave} grupo={g} sim={sim} palancas={p.palancas} mover={p.mover} />)}
                </div>
                <Resultado mes={mes} sim={sim} meta={p.meta} setMeta={p.setMeta} />
            </div>
        </div>
    );
};

export default Simulacion;
