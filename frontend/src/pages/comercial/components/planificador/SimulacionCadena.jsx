import { ArrowDown, BadgeCheck, Coins, Megaphone, PhoneCall, Wallet } from 'lucide-react';
import { useMontado } from '../Shared';
import Tip from '../Tip';
import { HAB_MES } from './modelo';
import { PALANCAS, REFE } from './palancas';
import Cifra from '../Cifra';
import { Celda, FUENTES, Tend, cambio, decimal, dinero, entero, veces } from './piezas';

/**
 * La cadena de la Simulación (pedido de Mario, 11/12/2026): de arriba abajo, cada paso con lo que se
 * marca y lo que sale. Inversión y reparto → costo por lead y % que agenda de cada fuente (o las agendas
 * directo) → llamadas por día → show up, presentación, cierre y ticket → señas y cuotas.
 */

/** Un paso de la cadena: el ícono en el riel de la izquierda, el título, lo que sale y sus palancas. */
const Paso = ({ Icono, titulo, tip, sale, children }) => (
    <section className="pl-paso-sim">
        <span className="pl-paso-ico" aria-hidden="true"><Icono size={16} strokeWidth={2.1} /></span>
        <div className="pl-paso-cuerpo">
            <div className="pl-paso-cab">
                <h3 className="pl-paso-t">{titulo}</h3>
                {tip && <Tip texto={tip} titulo={titulo} />}
                {sale && <div className="pl-paso-sale">{sale}</div>}
            </div>
            {children}
        </div>
    </section>
);

/** Lo que sale de un paso: el número, su unidad y el cambio contra la base. */
const Sale = ({ valor, unidad, base, esc, mejor = true }) => (
    <span className="pl-sale num">
        <Cifra tag="b" valor={valor} desdeAnterior /><span>{unidad}</span>
        <Tend pct={cambio(esc, base)} mejor={mejor} />
    </span>
);

/** Una celda de la cadena, con su base y lo que fluye desde el escenario. */
const usarCelda = (p, mes) => (clave, color) => {
    const def = PALANCAS[clave];
    // La base y lo que fluye, con los días hábiles del mes que se mira.
    const sim = { ...p.sim, dia: { base: mes.base.dia, esc: mes.esc.dia } };
    return (
        <Celda key={clave} id={clave} def={def} color={color} refe={REFE[p.linea]} base={def.base(p.sim.perfil, sim)} valor={p.palancas[clave]}
            fluye={def.fluye ? def.fluye(mes.esc.dia, p.palancas) ?? undefined : undefined} onCambiar={(v) => p.mover(clave, v)} />
    );
};

/** El reparto de la inversión entre Setting y Workshop: un solo deslizador con las dos partes. */
const Reparto = ({ p }) => {
    const { esc, base } = p.sim.dia;
    const pct = Math.round(esc.split * 100);
    const movido = p.palancas.split_set !== undefined;
    const fijar = (v) => p.mover('split_set', Math.abs(v - base.split * 100) < 0.5 ? null : v);
    return (
        <div className="pl-reparto" data-movida={movido ? '1' : '0'}>
            <div className="pl-reparto-cab">
                <span className="pl-reparto-lado" style={{ '--c': FUENTES.setting.color }}>
                    <i aria-hidden="true" />Setting <b className="num">{pct}%</b><span className="num mut">{dinero(esc.gastoSet * HAB_MES)}/mes</span>
                </span>
                <span className="pl-reparto-lado pl-reparto-lado--der" style={{ '--c': FUENTES.workshop.color }}>
                    <span className="num mut">{dinero(esc.gastoWs * HAB_MES)}/mes</span><b className="num">{100 - pct}%</b>Workshop<i aria-hidden="true" />
                </span>
            </div>
            <span className="pl-reparto-riel" style={{ '--p': esc.split, '--l': base.split }}>
                <input type="range" min={0} max={100} step={1} value={pct} name="pl-split_set"
                    aria-label="Parte de la inversión para Setting" aria-valuetext={`Setting ${pct}%, Workshop ${100 - pct}%`}
                    onChange={(e) => fijar(Number(e.target.value))} />
                <i className="pl-pal-base" aria-hidden="true" />
            </span>
        </div>
    );
};

/** Una fuente: sus celdas y, entre medio, los leads que salen de la inversión. */
const Fuente = ({ p, mes, clave, titulo, claves, leads, leadsBase, unidadLeads }) => {
    const celda = usarCelda(p, mes);
    const { color } = FUENTES[clave];
    return (
        <div className="pl-carril" style={{ '--c': color }}>
            <p className="pl-carril-t"><i aria-hidden="true" />{titulo}</p>
            {celda(claves[0], color)}
            <p className="pl-flujo num" title="Sale de la inversión ÷ el costo por lead">
                <ArrowDown size={13} aria-hidden="true" /><Cifra tag="b" valor={entero(leads)} desdeAnterior />{unidadLeads}<Tend pct={cambio(leads, leadsBase)} />
            </p>
            <div className="pl-carril-par">
                {celda(claves[1], color)}
                {celda(claves[2], color)}
            </div>
        </div>
    );
};

/** Las llamadas del día, partidas por fuente. */
const Llamadas = ({ d }) => {
    const montado = useMontado();
    const partes = [
        { clave: 'setting', v: d.agSet }, { clave: 'workshop', v: d.agWs }, { clave: 'otras', v: d.agOtras },
    ].filter(x => x.v > 0.01);
    return (
        <span className="pl-llamadas-barra" role="img"
            aria-label={partes.map(x => `${FUENTES[x.clave].label} ${decimal(x.v)} por día`).join(', ')}>
            {partes.map(x => (
                <i key={x.clave} title={`${FUENTES[x.clave].label}: ${decimal(x.v)} por día`}
                    style={{ flexGrow: montado ? x.v : 0.0001, background: FUENTES[x.clave].color }} />
            ))}
        </span>
    );
};

const SimulacionCadena = ({ p, mes }) => {
    // El día hábil del mes que se mira: la inversión del mes se reparte entre sus días hábiles.
    const e = mes.esc;
    const b = mes.base;
    const d = e.dia;
    const db = b.dia;
    const celda = usarCelda(p, mes);
    return (
        <div className="panel pl-cadena">
            <Paso Icono={Wallet} titulo="Inversión"
                tip="Lo que se invierte en anuncios por mes y cómo se reparte entre Setting y Workshop. ROAS: new cash del mes por cada dólar invertido."
                sale={e.roas !== null && <Sale valor={veces(e.roas)} unidad="ROAS" base={b.roas} esc={e.roas} />}>
                <div className="pl-inversion">
                    {celda('inversion')}
                    <Reparto p={p} />
                </div>
            </Paso>
            <Paso Icono={Megaphone} titulo="Fuentes"
                tip="Con el costo por lead, la inversión da los leads; con el % que agenda, las agendas. También podés escribir las agendas directo.">
                <div className="pl-carriles">
                    <Fuente p={p} mes={mes} clave="setting" titulo="Setting" claves={['cpl_set', 'conv_set', 'ag_set']}
                        leads={d.leadsSet} leadsBase={db.leadsSet} unidadLeads="mensajes por día" />
                    <Fuente p={p} mes={mes} clave="workshop" titulo="Workshop" claves={['cpl_ws', 'conv_ws', 'ag_ws']}
                        leads={d.leadsWs * 5} leadsBase={db.leadsWs * 5} unidadLeads="leads por semana" />
                </div>
            </Paso>
            <Paso Icono={PhoneCall} titulo="Llamadas"
                tip="Las agendas de las tres fuentes por día hábil. Las que haya se atienden: no hay tope por closer."
                sale={<Sale valor={decimal(d.llamadas)} unidad="por día" base={db.llamadas} esc={d.llamadas} />}>
                <div className="pl-llamadas">
                    <div className="pl-llamadas-total">
                        <Llamadas d={d} />
                        <p className="t-sm mut num"><b>{entero(e.agendas)}</b> en {mes.etiqueta}</p>
                    </div>
                    {celda('ag_otras', FUENTES.otras.color)}
                </div>
            </Paso>
            <Paso Icono={BadgeCheck} titulo="Closing"
                sale={<Sale valor={entero(e.ventas)} unidad={`ventas en ${mes.etiqueta}`} base={b.ventas} esc={e.ventas} />}>
                <div className="pl-celdas pl-celdas--4">
                    {['show_up', 'presentacion', 'cierre', 'ticket'].map(k => celda(k))}
                </div>
                <p className="pl-cuenta num">
                    <span><b>{entero(e.asist)}</b> se presentan</span>
                    <span><b>{entero(e.pres)}</b> presentaciones</span>
                    <span><b>{entero(e.ventas)}</b> ventas</span>
                    <span><b>{dinero(e.nuevas)}</b> new cash</span>
                </p>
            </Paso>
            <Paso Icono={Coins} titulo="Señas y cuotas"
                sale={<Sale valor={dinero(e.senas + e.cuotas)} unidad="de señas y cuotas" base={b.senas + b.cuotas} esc={e.senas + e.cuotas} />}>
                <div className="pl-celdas pl-celdas--3">
                    {['senas', 'conv_senas', 'cuotas'].map(k => celda(k))}
                </div>
            </Paso>
        </div>
    );
};

export default SimulacionCadena;
