// Pendientes de reuniones: lo que sigue abierto, por persona (tareas y preguntas), con el último estado visto.
import { Avatar, Chip, EmptyState, Skeleton, SkeletonPanel } from '../../../components/standard';
import { ESTADO_PREGUNTA, ESTADO_TAREA, diaCorto, fechaCorta } from './filtros';

export default function Pendientes({ reuniones, equipo, persona, cargando, abrir }) {
    if (cargando) return <Skeleton label="Cargando los pendientes…"><SkeletonPanel rows={6} rowHeight={52} /></Skeleton>;
    const nombre = (e) => (e ? equipo.find(p => p.email === e)?.nombre || e : 'Sin dueño');
    const grupos = {};
    for (const r of reuniones) {
        const origen = `${r.origen === 'loom' ? r.titulo : (r.serie || r.titulo)} · ${fechaCorta(r.fecha)}`;
        for (const t of r.abierto?.tareas || []) (grupos[t.hace || ''] ||= []).push({ ...t, tipo: 'tarea', origen, rid: r.id, key: `${r.id}-${t.k}` });
        for (const q of r.abierto?.preguntas || []) (grupos[q.a] ||= []).push({ ...q, titulo: q.texto, tipo: 'pregunta', origen, rid: r.id, key: `${r.id}-${q.id}` });
    }
    const lista = Object.entries(grupos).filter(([e]) => !persona || e === persona).sort((a, b) => b[1].length - a[1].length);
    if (!lista.length) return <EmptyState title="Nada abierto">Todo lo que salió de las reuniones está hecho o respondido.</EmptyState>;
    return (
        <div className="rl-pend">
            {lista.map(([email, items]) => (
                <section key={email || 'nadie'} className="rl-persona">
                    <header><Avatar name={nombre(email)} size="sm" /><b>{nombre(email)}</b><span className="rl-badge rl-badge--abierta">{items.length} abiertas</span></header>
                    {items.map(i => {
                        const e = i.tipo === 'tarea' ? ESTADO_TAREA[i.estado] || ESTADO_TAREA.abierta : ESTADO_PREGUNTA[i.estado] || ESTADO_PREGUNTA.abierta;
                        return (
                            <button key={i.key} type="button" className="rl-pi" onClick={() => abrir(i.rid)}>
                                <b>{i.titulo}</b>
                                <span className="rl-item-s"><span>{i.origen}</span>
                                    <Chip subtle color={e.c}>{e.t}{i.fecha ? ` · ${diaCorto(i.fecha)}` : ''}</Chip></span>
                            </button>
                        );
                    })}
                </section>
            ))}
        </div>
    );
}
