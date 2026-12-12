// Paso 3 (ADR-W522): a quién dejamos afuera. Cuatro descartes que se apagan; las bajas y el equipo, siempre. A la
// derecha, el embudo: cuántos hay en la lista, cuántos saca cada descarte y a cuántos les llega.
import { AlertTriangle, CalendarCheck2, GraduationCap, Repeat, UserCheck } from 'lucide-react';
import { Bars, Switch, toast } from '../../../components/standard';
import { CuentaAnimada } from '../broadcastTaller/PasoSumar';
import { Opcion } from './PasoQuien';
import { mensajeDe } from './useBroadcasts';

const DESCARTES = [
    { key: 'agendados', Icono: CalendarCheck2, t: 'Agendaron llamada', s: 'En los últimos 30 días o con la cita por delante' },
    { key: 'clientes', Icono: UserCheck, t: 'Ya compraron alguna vez', s: 'Incluye a los ex alumnos' },
    { key: 'alumnos', Icono: GraduationCap, t: 'Estudiantes activos', s: 'Con suscripción vigente' },
    { key: 'recientes', Icono: Repeat, t: 'Recibieron otro mensaje hace poco', s: 'Un broadcast o un recordatorio en los últimos 7 días' },
];
const ROJO = 'var(--ln-danger, #c8433a)';

const tiene = (b, texto) => b.cargas.some((c) => (c.origen || '').startsWith(texto));

export default function PasoAfuera({ b, abierto }) {
    const a = b.audiencia;
    const conActivos = tiene(b, 'Academia · Estudiantes activos');
    const choca = tiene(b, 'Academia · Estudiantes inactivos') && b.descartes.clientes;
    const cambiar = (key) => abierto.guardar({ descartes: { [key]: !b.descartes[key] } })
        .catch((e) => toast(mensajeDe(e, 'No se pudo guardar'), 'error'));
    const restas = [
        ...DESCARTES.filter((d) => b.descartes[d.key] && a.descartados[d.key]).map((d) => [d.key, d.t, a.descartados[d.key]]),
        ...(a.descartados.bajas ? [['bajas', 'Pidieron la baja', a.descartados.bajas]] : []),
        ...(a.descartados.no_entrega ? [['no_entrega', 'WhatsApp no les entrega', a.descartados.no_entrega]] : []),
        ...(a.descartados.equipo ? [['equipo', 'Son del equipo', a.descartados.equipo]] : []),
    ];
    const items = [
        { key: 'total', label: 'En la lista', value: a.cargados, display: a.cargados, color: 'var(--ln-text-faint, #8a8ea0)' },
        ...restas.map(([key, label, n]) => ({ key, label, value: n, display: `−${n}`, color: ROJO })),
        { key: 'fin', label: 'Les llega', value: a.se_puede, display: a.se_puede, color: 'var(--ln-success, #1f9d6b)' },
    ];
    return (
        <div className="bwz-col">
            <h2 className="bwz-q">¿A quién dejamos afuera?</h2>
            <p className="bwz-hint">A esta gente no le llega nada de este broadcast. Los que pidieron la baja, los números del equipo y aquellos a los que WhatsApp no les entrega quedan afuera siempre.</p>
            <div className="bwz-split">
                <div className="bwz-col">
                    <div className="bwz-opts">
                        {DESCARTES.map((d) => (
                                <Opcion key={d.key} on={b.descartes[d.key]} Icono={d.Icono} t={d.t} color={ROJO}
                                    s={d.key === 'alumnos' && conActivos ? 'Sumaste estudiantes activos: apagalo para mandarles' : d.s}
                                    onClick={() => cambiar(d.key)}
                                    extra={<span className="bwz-n">{a.posibles[d.key] || 0}</span>}>
                                    <Switch checked={b.descartes[d.key]} />
                                </Opcion>
                        ))}
                    </div>
                    {choca && (
                        <p className="bwz-aviso" role="note"><AlertTriangle aria-hidden="true" />
                            Sumaste estudiantes inactivos y estás dejando afuera a los que compraron: eso los saca a todos. Apagá «Ya compraron alguna vez».</p>
                    )}
                    {conActivos && b.descartes.alumnos && (
                        <p className="bwz-aviso" role="note"><AlertTriangle aria-hidden="true" />
                            Sumaste estudiantes activos y «Estudiantes activos» los deja afuera. Apagalo para mandarles.</p>
                    )}
                </div>
                <aside className="bwz-aside" aria-label="A cuántos les llega">
                    <span className="bwz-lbl">Les llega</span>
                    <b className="bwz-big bwz-big--ok"><CuentaAnimada valor={a.se_puede} /></b>
                    <Bars variant="rows" label="De la lista a los que les llega" items={items} className="bwz-embudo" />
                </aside>
            </div>
        </div>
    );
}
