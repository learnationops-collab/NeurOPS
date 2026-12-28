// El checklist de otro día (ADR-W694): se abre al tocar un hueco del calendario que no es de hoy. De uno que viene se ve cuánto
// hay libre y se le dejan tareas; de uno que pasó, lo que se hizo y el tiempo. Trabajar es siempre en el de hoy.
import { ArrowRight, CalendarRange } from 'lucide-react';
import { Button, EmptyState, SkeletonPanel } from '../../components/standard';
import { LineaDelDia } from '../../salesMax/Flowmodoro';
import { DE_CASH, duracion } from '../../salesMax/colas';
import { Paso, Tareas } from './Hoy';

const rotulo = (dia, hoy) => {
    const d = new Date(`${dia}T12:00:00`), dif = Math.round((d - new Date(`${hoy}T12:00:00`)) / 864e5);
    const t = d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
    return dif === 1 ? 'Mañana' : dif === -1 ? 'Ayer' : t[0].toUpperCase() + t.slice(1);
};

/** `dia`: lo de `useHoy(…, dia)`. `onHoy`: volver al checklist de hoy. */
export default function OtroDia({ dia, onHoy }) {
    const { datos, error } = dia;
    if (!datos) return error ? <EmptyState title="No se pudo traer ese día" action={<Button onClick={dia.recargar}>Reintentar</Button>}>Revisá la conexión y probá de nuevo.</EmptyState> : <SkeletonPanel title={false} rows={4} rowHeight={64} />;
    const viene = datos.dia > datos.hoy, faltan = datos.tareas.filter((t) => !t.hecha).length;
    const libre = datos.bloques.reduce((n, [a, b]) => n + (b - a) / 1000, 0);
    return (
        <div className="sm-pasos sm-otro">
            <Paso titulo={rotulo(datos.dia, datos.hoy)} aura={['var(--brand-secondary)', 'var(--brand-primary)', 'var(--fc-turquesa)', 'var(--brand-navy)']}
                detalle={<Button variant="secondary" icon={<ArrowRight size={15} aria-hidden="true" />} onClick={onHoy}>Ir a hoy</Button>}>
                <div className="sm-otro-n num">
                    <span><CalendarRange size={16} aria-hidden="true" /><b>{duracion(libre)}</b>sin llamadas</span>
                    {!viene && DE_CASH.map((c) => <span key={c.id} style={{ '--c': c.c }}><c.Icono size={16} aria-hidden="true" /><b>{datos.hechos[c.id] || 0}</b>{c.label}{datos.foco.por_foco[c.id] ? ` · ${duracion(datos.foco.por_foco[c.id])}` : ''}</span>)}
                </div>
                <LineaDelDia bloques={datos.bloques} tramos={datos.foco.tramos} ahora={0} />
            </Paso>
            {(viene || datos.tareas.length > 0) && (
                <Paso titulo="Tareas" aura={['var(--fc-violeta)', 'var(--brand-primary)', 'var(--brand-secondary)', 'var(--brand-navy)']} detalle={faltan > 0 && <span className="pt-cuenta num">{faltan}</span>}>
                    <Tareas tareas={datos.tareas} onAgregar={viene ? dia.agregar : null} onTildar={dia.tildar} onBorrar={dia.borrar} />
                </Paso>
            )}
        </div>
    );
}
