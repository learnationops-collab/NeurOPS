// Paso 3 del asistente (ADR-W475): a quién dejar afuera al mandar (los que ya agendaron, los clientes, los alumnos)
// y, al lado, cuántos quedan: el embudo de la audiencia y el tope de 24 h del número. Las bajas quedan fuera siempre.
import { motion, useReducedMotion } from 'framer-motion';
import { CalendarCheck2, GraduationCap, UserCheck } from 'lucide-react';
import { Switch, toast } from '../../../components/standard';
import { CuentaAnimada } from './PasoSumar';
import { mensajeDe } from './useBroadcastTaller';

const DESCARTES = [
    { key: 'agendados', label: 'Ya agendaron llamada', tip: 'Tienen una agenda o una cita, abierta o pasada', Icono: CalendarCheck2 },
    { key: 'clientes', label: 'Ya son clientes', tip: 'Compraron alguna vez', Icono: UserCheck },
    { key: 'alumnos', label: 'Alumnos activos', tip: 'Con una suscripción vigente', Icono: GraduationCap },
];

/** Una barra del embudo: crece desde la izquierda; las que restan van en rojo. */
function Tramo({ rotulo, n, de, tipo, i }) {
    const reducir = useReducedMotion();
    const ancho = de ? Math.max(Math.abs(n) / de, n ? 0.012 : 0) : 0;
    return (
        <div className={`bta-eb bta-eb--${tipo}`}>
            <span>{rotulo}</span>
            <i><motion.em initial={reducir ? false : { scaleX: 0 }} animate={{ scaleX: ancho }}
                transition={{ duration: 0.7, delay: reducir ? 0 : 0.08 * i, ease: [0.16, 1, 0.3, 1] }} /></i>
            <b>{tipo === 'resta' ? `−${Math.abs(n)}` : n}</b>
        </div>
    );
}

function Embudo({ plan }) {
    const a = plan.audiencia;
    const restas = [
        ...DESCARTES.filter((d) => a.descartados[d.key]).map((d) => [d.label, a.descartados[d.key]]),
        ...(a.descartados.bajas ? [['Se dieron de baja', a.descartados.bajas]] : []),
        ...(a.descartados.no_entrega ? [['WhatsApp no les entrega', a.descartados.no_entrega]] : []),
    ];
    return (
        <div className="bta-embudo">
            <Tramo rotulo="Cargados" n={a.cargados} de={a.cargados} tipo="total" i={0} />
            {restas.map(([t, n], j) => <Tramo key={t} rotulo={t} n={n} de={a.cargados} tipo="resta" i={j + 1} />)}
            <Tramo rotulo="Les llega" n={a.se_puede} de={a.cargados} tipo="fin" i={restas.length + 1} />
        </div>
    );
}

function Tope({ plan }) {
    const { hoy, audiencia: a } = plan;
    const libres = Math.max(0, hoy.tope - hoy.usados);
    const pct = (n) => `${Math.min(100, (n / Math.max(hoy.tope, 1)) * 100)}%`;
    return (
        <div className="bta-tope-caja">
            <div className="bta-tope" role="img" aria-label={`${hoy.usados} de ${hoy.tope} del tope de 24 horas usados; quedan ${libres}`}
                data-tip={`Tope del número en 24 h: ${hoy.tope}|${hoy.usados} ya usados · quedan ${libres}`}>
                <i style={{ width: pct(hoy.usados) }} />
                <i style={{ width: pct(Math.min(a.se_puede, libres)) }} />
            </div>
            <small>Tope de 24 h · quedan <b>{libres}</b> de {hoy.tope}</small>
            {a.se_puede > libres && (
                <p className="bta-alerta" role="note">Hoy no entran todos: los que no entren salen cuando se libere el tope.</p>
            )}
        </div>
    );
}

export default function PasoDescartar({ datos }) {
    const { plan } = datos;
    const descartar = (key, valor) => datos.guardar({ descartes: { ...plan.descartes, [key]: valor } })
        .catch((e) => toast(mensajeDe(e, 'No se pudo guardar'), 'error'));
    return (
        <div className="bta-dos">
            <div className="bta-col">
                <h2 className="bta-titulo">¿A quién dejamos afuera?</h2>
                <div className="bta-lista">
                    {DESCARTES.map(({ key, label, tip, Icono }) => (
                        <label key={key} className="bta-desc" data-on={plan.descartes[key] || undefined}>
                            <span className="bta-fuente-ic" aria-hidden="true"><Icono /></span>
                            <span className="bta-desc-t" data-tip={`${label}|${tip}`}>{label}</span>
                            <b className="bta-desc-n">{plan.audiencia.posibles[key] || 0}</b>
                            <Switch checked={plan.descartes[key]} label={`Dejar afuera: ${label}`} onChange={(v) => descartar(key, v)} />
                        </label>
                    ))}
                </div>
                <p className="bta-bajada">Los que pidieron la baja quedan afuera siempre.</p>
            </div>
            <aside className="bta-audiencia bta-audiencia--embudo" aria-label="A cuántos les llega">
                <b className="bta-grande"><CuentaAnimada valor={plan.audiencia.se_puede} /></b>
                <span className="bta-audiencia-t">les llega</span>
                <Embudo plan={plan} />
                <Tope plan={plan} />
            </aside>
        </div>
    );
}
