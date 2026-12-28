// El riel derecho del Workspace (25/11/2026): cómo va la sección y lo que
// queda hoy en cada sección, que lleva a su pestaña.
import { CalendarCheck, ChevronRight, ClipboardCheck, Flame, MessageCircle, Zap } from 'lucide-react';
import '../confirmar/confirmar.css';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function Progreso({ titulo, hechas, total, detalle }) {
    const pct = total ? Math.round((hechas / total) * 100) : 0;
    return (
        <section className="rail-sec">
            <h3 className="rail-h">{titulo}</h3>
            <p className="rail-cifra"><b>{hechas}</b><span>de {total}</span><em>{pct}%</em></p>
            <div className="rail-barra" role="img" aria-label={`${hechas} de ${total}`}>
                {hechas > 0 && <i style={{ flexGrow: hechas, '--c': 'var(--cl-magenta, #FF3FA4)' }} />}
            </div>
            {detalle && <p className="rail-nota">{detalle}</p>}
        </section>
    );
}

function Hoy({ filas, racha, xp, onIr }) {
    return (
        <section className="rail-sec">
            <h3 className="rail-h">Hoy</h3>
            <ul className="rail-hoy">
                {filas.map(f => (
                    <li key={f.k}>
                        <button type="button" className={f.n ? '' : 'rail-hoy--cero'} aria-current={f.activa || undefined} onClick={() => onIr(f.k)}>
                            <f.Icono aria-hidden="true" /><span>{f.titulo}</span><b>{f.n}</b><ChevronRight className="rail-flecha" aria-hidden="true" />
                        </button>
                    </li>
                ))}
            </ul>
            <div className="rail-logros">
                <span title="Días seguidos con el día cerrado"><Flame aria-hidden="true" />{plural(racha, 'día', 'días')}</span>
                <span title="Puntos de hoy"><Zap aria-hidden="true" />{xp} XP</span>
            </div>
        </section>
    );
}

/**
 * paso: 'confirmations' | 'calls' | 'seguimientos' | otro.
 * progreso: { titulo, hechas, total, detalle }. pendientes: { confirmations, calls, seguimientos }.
 */
export default function RailResumen({ paso, progreso, pendientes, racha, xp, onIr }) {
    const filas = [
        { k: 'confirmations', titulo: 'Por confirmar', Icono: CalendarCheck, n: pendientes.confirmations },
        { k: 'calls', titulo: 'Por reportar', Icono: ClipboardCheck, n: pendientes.calls },
        { k: 'seguimientos', titulo: 'Por seguir', Icono: MessageCircle, n: pendientes.seguimientos },
    ].map(f => ({ ...f, activa: f.k === paso }));
    return (
        <>
            {progreso && <Progreso {...progreso} />}
            <Hoy filas={filas} racha={racha} xp={xp} onIr={onIr} />
        </>
    );
}
