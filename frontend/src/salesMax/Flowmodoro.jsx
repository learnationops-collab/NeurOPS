// «Max», el tiempo de Sales Maximization (ADR-W694 y W700): el reloj de lo que corre, parar con descanso, y lo esperado (las horas
// libres de llamadas de hoy) contra lo obtenido. El aro se llena con esa parte; abajo, el día dibujado.
import { Coffee, Pause, Play, Timer } from 'lucide-react';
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
    const total = hoy.segundos + va;
    const esperado = bloques.reduce((n, [a, b]) => n + (b - a) / 1000, 0);
    // Sin horas libres hoy no hay contra qué medir: una vuelta es una hora.
    const parte = descanso && !abierto ? falta / (descanso.total / 1000) : esperado ? Math.min(1, total / esperado) : (va % 3600) / 3600;
    const suma = (id) => (hoy.por_foco[id] || 0) + (abierto?.foco === id ? va : 0);
    const usadas = COLAS.filter((c) => suma(c.id) > 0);
    return (
        <section className="caja sm-flow" style={{ '--c': descanso && !abierto ? 'var(--fc-turquesa)' : 'var(--brand-secondary)' }} aria-label="Max">
            <Humo clase="humo--tarjeta humo--suave" cols={['var(--brand-secondary)', 'var(--brand-primary)', 'var(--fc-violeta)', 'var(--brand-navy)']} />
            <div className={'sm-aro' + (abierto ? ' sm-aro--va' : '')}>
                <svg viewBox="0 0 200 200" aria-hidden="true">
                    <circle cx="100" cy="100" r={RADIO} className="sm-aro-fondo" />
                    <circle cx="100" cy="100" r={RADIO} className="sm-aro-va" strokeDasharray={VUELTA} strokeDashoffset={VUELTA * (1 - parte)} data-vacio={parte ? undefined : ''} />
                </svg>
                <div className="sm-aro-c">
                    <span className="sm-aro-cola">{descanso && !abierto ? <Coffee size={15} aria-hidden="true" /> : <Timer size={15} aria-hidden="true" />}{descanso && !abierto ? 'Descanso' : 'Max'}</span>
                    <b className="num" role="timer">{reloj(descanso && !abierto ? falta : va)}</b>
                    {abierto ? <Button variant="secondary" icon={<Pause size={15} aria-hidden="true" />} onClick={() => parar({ descansar: true })}>Parar</Button>
                        : <Button variant="primary" icon={<Play size={15} aria-hidden="true" />} onClick={() => { terminarDescanso(); empezar(sugerida); }}>{descanso || total ? 'Seguir' : 'Empezar'}</Button>}
                </div>
            </div>
            <div className="sm-flow-hoy">
                <dl className="sm-vs">
                    <div data-tip="Esperado|Tus horas libres de llamadas, hoy"><dt>Esperado</dt><dd className="num">{duracion(esperado)}</dd></div>
                    <div className="sm-vs-o" data-tip="Obtenido|Lo que trabajaste en Sales Maximization, hoy"><dt>Obtenido</dt><dd className="num">{duracion(total)}</dd></div>
                </dl>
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
