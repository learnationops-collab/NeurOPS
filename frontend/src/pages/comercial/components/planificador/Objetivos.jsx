import { Crosshair, RotateCcw, Target } from 'lucide-react';
import Cifra from '../Cifra';
import Tip from '../Tip';
import { tocada } from './modelo';
import { SEMANA, ajusteAMeta, esObjetivo } from './objetivosModelo';
import { FUENTES, Tend, cambio, decimal, dinero, entero } from './piezas';

/** Una cantidad de objetivo: entera desde 10, con un decimal por debajo (2.4 ventas por día). */
const cuenta = (v) => (v >= 10 ? entero(v) : decimal(v));
/** El número que muestra un campo sin tocar: redondeado para leerlo, no para guardarlo. */
const mostrar = (v, plata) => (!(v > 0) ? 0 : plata || v >= 100 ? Math.round(v) : Math.round(v * 10) / 10);

/** Un objetivo que se escribe: muestra el del escenario y, al escribir, lo fija. Vacío vuelve a soltarlo. */
const Campo = ({ campo, base, valores, onCambiar, label, plata }) => {
    const puesto = tocada(valores[campo]);
    return (
        <label className="pl-obj-campo" data-movida={puesto ? '1' : '0'}>
            {plata && <span aria-hidden="true">$</span>}
            <input type="number" inputMode="decimal" autoComplete="off" min={0} step="any" name={`obj-${campo}`}
                aria-label={label} value={puesto ? valores[campo] : mostrar(base, plata)}
                onFocus={(e) => e.target.select()}
                onChange={(e) => onCambiar(campo, e.target.value === '' ? null : Number(e.target.value))} />
        </label>
    );
};

/** Una fila: rótulo, día y semana. `escribe`: qué columna se escribe ('dia', 'semana' o 'una' para el ticket). */
const Fila = ({ label, v, f = cuenta, escribe, campo, ctx, total, plata }) => {
    const campoDe = (base) => <Campo campo={campo} base={base} label={`${label}, objetivo`} plata={plata} {...ctx} />;
    if (escribe === 'una') {
        return <tr><th scope="row">{label}</th><td colSpan={2} className="pl-obj-fijo">{campoDe(v)}</td></tr>;
    }
    return (
        <tr className={total ? 'pl-obj-total' : undefined}>
            <th scope="row">{label}</th>
            <td>{escribe === 'dia' ? campoDe(v) : (v > 0 ? f(v) : '—')}</td>
            <td>{escribe === 'semana' ? campoDe(v * SEMANA) : (v > 0 ? f(v * SEMANA) : '—')}</td>
        </tr>
    );
};

const Equipo = ({ clave, label, color, children }) => (
    <article className="pl-obj-eq" style={{ '--c': color }} data-equipo={clave}>
        <h3 className="pl-carril-t"><i aria-hidden="true" />{label}</h3>
        <table className="pl-obj-tabla num">
            <thead><tr><th scope="col"><span className="sr-solo">Qué</span></th><th scope="col">Día</th><th scope="col">Semana</th></tr></thead>
            <tbody>{children}</tbody>
        </table>
    </article>
);

/**
 * Objetivos por equipo (ADR-W550, ADR-W551), el último paso: por día hábil y por semana. Los campos
 * que se escriben (agendas de cada setter por día, Workshop por semana, ventas por semana, ticket y
 * cuotas por semana) mueven el escenario y el cash de arriba. `valores`: lo escrito; `onCambiar(campo, v)`.
 * `cab`: el cash que dan ({ label, valor, base }). Con meta, «Ajustar a la meta» los pone redondos.
 */
const Objetivos = ({ o, sub, tip, cab, meta, setMeta, valores, onCambiar }) => {
    const ctx = { valores, onCambiar };
    const puestos = Object.keys(valores).filter(k => esObjetivo(k) && tocada(valores[k]));
    const falta = tocada(meta) ? Number(meta) - o.cash : null;
    const ajustar = () => Object.entries(ajusteAMeta(o)).forEach(([k, v]) => onCambiar(k, v));
    return (
        <section id="pl-objetivos" className="panel caja pl-obj" aria-label="Objetivos por equipo">
            <div className="pl-obj-cab">
                <span className="pl-paso-ico" aria-hidden="true"><Target size={16} strokeWidth={2.1} /></span>
                <h2 className="t-h3">Objetivos</h2>
                <Tip titulo="Objetivos" texto={tip} />
                <span className="pl-obj-sub num">{sub}</span>
                <span className="pl-ysi-cierre num">
                    <span className="mut">{cab.label}</span><Cifra tag="b" valor={dinero(cab.valor)} desdeAnterior />
                    <Tend pct={cambio(cab.valor, cab.base)} titulo={`Sin cambios: ${dinero(cab.base)}`} />
                </span>
            </div>
            <div className="pl-obj-meta">
                <label className="pl-campo-l" htmlFor="pl-obj-meta-in">Meta de cash</label>
                <span className="pl-pal-campo pl-pal-campo--ancho">
                    <span aria-hidden="true">$</span>
                    <input id="pl-obj-meta-in" type="number" inputMode="decimal" autoComplete="off" name="meta-objetivos" min={0} step={1000}
                        value={meta} placeholder={String(Math.round(o.cash / 1000) * 1000)} onChange={(e) => setMeta(e.target.value)} />
                </span>
                {falta !== null && (
                    <span className="t-sm num" aria-live="polite">
                        {Math.abs(falta) < 1 ? 'Llegás justo' : falta > 0 ? <>Faltan <b>{dinero(falta)}</b></> : <>Sobran <b>{dinero(-falta)}</b></>}
                    </span>
                )}
                {falta !== null && Math.abs(falta) >= 1 && o.k !== null && (
                    <button type="button" className="btn btn--cta btn--sm" onClick={ajustar}>
                        <Crosshair size={13} aria-hidden="true" />Ajustar a la meta
                    </button>
                )}
                {puestos.length > 0 && (
                    <button type="button" className="btn btn--linea btn--sm pl-obj-soltar" onClick={() => puestos.forEach(k => onCambiar(k, null))}>
                        <RotateCcw size={13} aria-hidden="true" />Soltar objetivos<span className="cuenta num">{puestos.length}</span>
                    </button>
                )}
            </div>
            <div className="pl-obj-grid">
                {o.fuentes && (
                    <Equipo clave="setting" {...FUENTES.setting}>
                        {o.setters.length
                            ? o.setters.map(x => <Fila key={x.clave} label={x.nombre} v={x.valor} escribe="dia" campo={x.clave} ctx={ctx} />)
                            : <Fila label="Agendas" v={o.agSet} escribe="dia" campo="ag_set" ctx={ctx} />}
                        {o.setters.length > 0 && <Fila label="Total agendas" v={o.agSet} total />}
                        <Fila label="Mensajes entrantes" v={o.mensajesSet} />
                        <Fila label="Inversión" v={o.gastoSet} f={dinero} />
                    </Equipo>
                )}
                {o.fuentes && (
                    <Equipo clave="workshop" {...FUENTES.workshop}>
                        <Fila label="Agendas" v={o.agWs} escribe="semana" campo="ag_ws" ctx={ctx} />
                        <Fila label="Leads" v={o.leadsWs} />
                        <Fila label="Inversión" v={o.gastoWs} f={dinero} />
                    </Equipo>
                )}
                <Equipo clave="closing" label="Closing" color="var(--brand-primary)">
                    <Fila label="Llamadas" v={o.llamadas} />
                    <Fila label="Se presentan" v={o.asist} />
                    <Fila label="Ventas" v={o.ventas} escribe="semana" campo="ventas_sem" ctx={ctx} />
                    <Fila label="Ticket promedio" v={o.ticket} escribe="una" campo="ticket" ctx={ctx} plata />
                    <Fila label="New cash" v={o.nuevas} f={dinero} />
                </Equipo>
                <Equipo clave="cobranza" label="Cobranza" color="var(--cat-6)">
                    <Fila label="Cuotas cobradas" v={o.cuotas} f={dinero} escribe="semana" campo="cuotas_sem" ctx={ctx} plata />
                    <Fila label="Señas" v={o.senasN} />
                </Equipo>
            </div>
        </section>
    );
};

export default Objetivos;
