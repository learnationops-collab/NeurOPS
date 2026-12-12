import { Target } from 'lucide-react';
import Tip from '../Tip';
import { SEMANA } from './objetivosModelo';
import { FUENTES, decimal, dinero, entero } from './piezas';

/** Una cantidad de objetivo: entera desde 10, con un decimal por debajo (2.4 ventas por día). */
const cuenta = (v) => (v >= 10 ? entero(v) : decimal(v));

/**
 * Los equipos y sus filas. `foco`: la columna que manda para ese número (Setting se mide por día,
 * Workshop por semana). `fijo`: un valor que no se suma por semana (el ticket).
 */
const EQUIPOS = [
    { clave: 'setting', ...FUENTES.setting, fuente: true, filas: [
        { clave: 'mensajesSet', label: 'Mensajes entrantes', f: cuenta },
        { clave: 'agSet', label: 'Agendas', f: cuenta, foco: 'dia' },
        { clave: 'gastoSet', label: 'Inversión', f: dinero },
    ] },
    { clave: 'workshop', ...FUENTES.workshop, fuente: true, filas: [
        { clave: 'leadsWs', label: 'Leads', f: cuenta },
        { clave: 'agWs', label: 'Agendas', f: cuenta, foco: 'semana' },
        { clave: 'gastoWs', label: 'Inversión', f: dinero },
    ] },
    { clave: 'closing', label: 'Closing', color: 'var(--brand-primary)', filas: [
        { clave: 'llamadas', label: 'Llamadas', f: cuenta },
        { clave: 'asist', label: 'Se presentan', f: cuenta },
        { clave: 'ventas', label: 'Ventas', f: cuenta, foco: 'ambos' },
        { clave: 'ticket', label: 'Ticket promedio', f: dinero, fijo: true },
        { clave: 'nuevas', label: 'New cash', f: dinero },
    ] },
    { clave: 'cobranza', label: 'Cobranza', color: 'var(--cat-6)', filas: [
        { clave: 'cuotas', label: 'Cuotas cobradas', f: dinero, foco: 'semana' },
        { clave: 'senasN', label: 'Señas', f: cuenta },
    ] },
];

const Celda = ({ v, f, fuerte }) => (
    <td className={fuerte ? 'pl-obj-fuerte' : undefined}>{v > 0 ? f(v) : '—'}</td>
);

/**
 * Objetivos por día hábil y por semana de cada equipo. `o`: de `objetivosSim` u `objetivosProy`.
 * `sub`: para qué son (el mes y el cash). Con `setMeta` muestra su propio campo de meta.
 */
const Objetivos = ({ o, sub, tip, meta, setMeta, placeholder }) => (
    <section id="pl-objetivos" className="panel caja pl-obj" aria-label="Objetivos por equipo">
        <div className="pl-obj-cab">
            <span className="pl-paso-ico" aria-hidden="true"><Target size={16} strokeWidth={2.1} /></span>
            <h2 className="t-h3">Objetivos</h2>
            <Tip titulo="Objetivos" texto={tip} />
            <span className="pl-obj-sub num">{sub}</span>
            {setMeta && (
                <label className="pl-obj-meta">
                    <span className="pl-campo-l">Meta</span>
                    <span className="pl-pal-campo pl-pal-campo--ancho">
                        <span aria-hidden="true">$</span>
                        <input type="number" inputMode="decimal" autoComplete="off" name="meta-objetivos" min={0} step={1000}
                            value={meta} placeholder={placeholder} aria-label="Meta de cash del mes" onChange={(e) => setMeta(e.target.value)} />
                    </span>
                </label>
            )}
        </div>
        <div className="pl-obj-grid">
            {EQUIPOS.filter(eq => !eq.fuente || o.fuentes).map(eq => (
                <article key={eq.clave} className="pl-obj-eq" style={{ '--c': eq.color }}>
                    <h3 className="pl-carril-t"><i aria-hidden="true" />{eq.label}</h3>
                    <table className="pl-obj-tabla num">
                        <thead><tr><th scope="col"><span className="sr-solo">Qué</span></th><th scope="col">Día</th><th scope="col">Semana</th></tr></thead>
                        <tbody>
                            {eq.filas.map(x => (
                                <tr key={x.clave}>
                                    <th scope="row">{x.label}</th>
                                    {x.fijo
                                        ? <td colSpan={2} className="pl-obj-fijo">{o[x.clave] > 0 ? x.f(o[x.clave]) : '—'}</td>
                                        : <>
                                            <Celda v={o[x.clave]} f={x.f} fuerte={x.foco === 'dia' || x.foco === 'ambos'} />
                                            <Celda v={o[x.clave] * SEMANA} f={x.f} fuerte={x.foco === 'semana' || x.foco === 'ambos'} />
                                        </>}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </article>
            ))}
        </div>
    </section>
);

export default Objetivos;
