// El Flowmodoro en grande (ADR-W694): el tiempo que corre en la cola que se está trabajando, parar con descanso y el día
// dibujado: los huecos sin llamadas y, encima, los tramos trabajados con el color de cada cola.
import { Coffee, Pause, Play } from 'lucide-react';
import { Button } from '../components/standard';
import { Humo } from '../pages/agendas_v2/ui/base';
import { COLAS, colaDe, duracion, hora, reloj } from './colas';
import { empezar, parar, terminarDescanso, useAhora, useFoco } from './foco';
import './salesMax.css';

const RADIO = 92, VUELTA = 2 * Math.PI * RADIO;

/** `bloques`: [[inicio, fin]] en ms. `tramos`: [{foco, inicio, fin, segundos}]. */
export function LineaDelDia({ bloques, tramos, abierto = null, ahora }) {
    const hechos = [...tramos.map((t) => ({ foco: t.foco, a: new Date(t.inicio).getTime(), b: new Date(t.inicio).getTime() + t.segundos * 1000 })),
        ...(abierto ? [{ foco: abierto.foco, a: abierto.desde, b: ahora, va: true }] : [])];
    const puntas = [...bloques.flat(), ...hechos.flatMap((h) => [h.a, h.b])];
    if (!puntas.length) return null;
    const HORA = 36e5, desde = Math.floor(Math.min(...puntas) / HORA) * HORA, hasta = Math.max(desde + 4 * HORA, Math.ceil(Math.max(...puntas) / HORA) * HORA);
    const x = (t) => ((Math.min(hasta, Math.max(desde, t)) - desde) / (hasta - desde)) * 100 + '%', w = (a, b) => ((Math.min(hasta, b) - Math.max(desde, a)) / (hasta - desde)) * 100 + '%';
    const horas = (hasta - desde) / HORA, cada = horas > 12 ? 4 : horas > 6 ? 2 : 1;
    return (
        <div className="sm-dia" role="img" aria-label={`Tiempo dedicado: ${duracion(hechos.reduce((n, h) => n + (h.b - h.a) / 1000, 0))}`}>
            <div className="sm-dia-pista">
                {bloques.map(([a, b]) => <i key={a} className="sm-dia-hueco" style={{ left: x(a), width: w(a, b) }} data-tip={`Sin llamadas|${hora(a)} a ${hora(b)}`} />)}
                {hechos.map((h) => <i key={h.a} className={'sm-dia-tramo' + (h.va ? ' sm-dia-tramo--va' : '')} style={{ left: x(h.a), width: w(h.a, h.b), '--c': colaDe(h.foco).c }} data-tip={`${colaDe(h.foco).label}|${duracion((h.b - h.a) / 1000)} · ${hora(h.a)}`} />)}
                {ahora >= desde && ahora <= hasta && <b className="sm-dia-ahora" style={{ left: x(ahora) }} />}
            </div>
            <div className="sm-dia-horas num" aria-hidden="true">
                {Array.from({ length: Math.floor(horas / cada) + 1 }, (_, i) => desde + i * cada * HORA).map((t) => <span key={t} style={{ left: x(t) }}>{hora(t).slice(0, 2)}</span>)}
            </div>
        </div>
    );
}

/** `sugerida`: la cola que arranca el botón si no está contando. */
export default function Flowmodoro({ sugerida, bloques = [] }) {
    const { abierto, descanso, hoy } = useFoco();
    const ahora = useAhora(!!(abierto || descanso));
    const va = abierto ? (ahora - abierto.desde) / 1000 : 0, falta = descanso ? Math.max(0, descanso.hasta - ahora) / 1000 : 0;
    const cola = colaDe(abierto?.foco || sugerida), total = hoy.segundos + va;
    const parte = descanso && !abierto ? falta / (descanso.total / 1000) : (va % 3600) / 3600;  // una vuelta es una hora
    const suma = (id) => (hoy.por_foco[id] || 0) + (abierto?.foco === id ? va : 0);
    const usadas = COLAS.filter((c) => suma(c.id) > 0);
    return (
        <section className="caja sm-flow" style={{ '--c': descanso && !abierto ? 'var(--fc-turquesa)' : cola.c }} aria-label="Flowmodoro">
            <Humo clase="humo--tarjeta humo--suave" cols={[cola.c, 'var(--brand-primary)', 'var(--brand-secondary)', 'var(--brand-navy)']} />
            <div className={'sm-aro' + (abierto ? ' sm-aro--va' : '')}>
                <svg viewBox="0 0 200 200" aria-hidden="true">
                    <circle cx="100" cy="100" r={RADIO} className="sm-aro-fondo" />
                    <circle cx="100" cy="100" r={RADIO} className="sm-aro-va" strokeDasharray={VUELTA} strokeDashoffset={VUELTA * (1 - (abierto || descanso ? parte : 0))} />
                </svg>
                <div className="sm-aro-c">
                    <span className="sm-aro-cola">{descanso && !abierto ? <Coffee size={15} aria-hidden="true" /> : <cola.Icono size={15} aria-hidden="true" />}{descanso && !abierto ? 'Descanso' : cola.label}</span>
                    <b className="num" role="timer">{reloj(descanso && !abierto ? falta : va)}</b>
                    {abierto ? <Button variant="secondary" icon={<Pause size={15} aria-hidden="true" />} onClick={() => parar({ descansar: true })}>Parar</Button>
                        : <Button variant="primary" icon={<Play size={15} aria-hidden="true" />} onClick={() => { terminarDescanso(); empezar(sugerida); }}>{descanso || total ? 'Seguir' : 'Empezar'}</Button>}
                </div>
            </div>
            <div className="sm-flow-hoy">
                <span>Hoy<b className="num">{duracion(total)}</b></span>
                <LineaDelDia bloques={bloques} tramos={hoy.tramos} abierto={abierto} ahora={ahora} />
                {usadas.length > 0 && (
                    <ul className="sm-usos">
                        {usadas.map((c) => <li key={c.id} style={{ '--c': c.c }}><i aria-hidden="true" />{c.label}<b className="num">{duracion(suma(c.id))}</b></li>)}
                    </ul>
                )}
            </div>
        </section>
    );
}
