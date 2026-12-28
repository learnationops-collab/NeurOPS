// El detalle de una reunión en la herramienta Reuniones: dónde avisó Learnito, resumen, decisiones y trabas, avisos,
// preguntas, propuestas (1:1) y las tareas con su estado en Leadership.
import { useState } from 'react';
import { FileText, MessageSquare, Play, Repeat } from 'lucide-react';
import { Avatar, Button, Chip, ConfirmDelete, EmptyState, Input, Select, Skeleton, SkeletonPanel } from '../../../components/standard';
import { ESTADO_TAREA, diaCorto, fechaCorta } from './filtros';
import Preguntas from './Preguntas';
import Propuestas from './Propuestas';

const CANAL = { reuniones: 'Reuniones', equipo: 'Equipo', fulfillment: 'Fulfillment', desarrollo: 'Desarrollo', ventas: 'Ventas' };

function Lineas({ titulo, items, vacio }) {
    return (
        <div className="rl-caja">
            <p className="rl-rotulo">{titulo}</p>
            {items?.length
                ? items.map((x, i) => <p key={i} className="rl-linea">{x.minuto && <span className="rl-marca">{x.minuto}</span>}<span>{x.texto}</span></p>)
                : <p className="rl-vacio">{vacio}</p>}
        </div>
    );
}

function Tareas({ d, accion, haciendo }) {
    const citas = Object.fromEntries((d.analisis?.tareas || []).map(t => [t.k, t]));
    const filas = (d.tarjeta?.personas || []).flatMap(p => p.tareas.map(t => ({ ...t, quien: p })));
    const sinDueno = (d.analisis?.tareas || []).filter(t => !t.hace && !['descartada', 'eliminada', 'propuesta'].includes(t.local));
    const delegables = (d.tarjeta?.delegables || []).map(p => ({ value: p.email, label: p.nombre }));
    const [borrando, setBorrando] = useState(null);
    if (!filas.length && !sinDueno.length) return <p className="rl-vacio">Todavía no salió ninguna tarea de esta reunión.</p>;
    return (
        <div className="rl-tabla">
            {filas.map(t => {
                const e = ESTADO_TAREA[t.estado] || ESTADO_TAREA.abierta;
                const c = citas[t.k] || {};
                return (
                    <div key={t.k} className="rl-fila">
                        <span className="rl-fila-t">{t.titulo}</span>
                        <span className="rl-quien"><Avatar name={t.quien.nombre} size="xs" />{t.quien.yo ? 'Vos' : t.quien.nombre}</span>
                        <Chip subtle color={e.c}>{e.t}{t.fecha && t.estado !== 'hecha' ? ` · ${diaCorto(t.fecha)}` : ''}</Chip>
                        {(c.cita || t.minuto) && <span className="rl-cita">{t.minuto && <span className="rl-marca">{t.minuto}</span>}{c.cita}</span>}
                        {borrando === t.k && <ConfirmDelete name={t.titulo} detail="También se elimina en Leadership."
                            onCancel={() => setBorrando(null)} onConfirm={() => { setBorrando(null); accion({ accion: 'eliminar', tarea: t.k }, 'Eliminada'); }} />}
                        {borrando !== t.k && t.acciones?.length > 0 && (
                            <span className="rl-acc">
                                {t.acciones.includes('eliminar') && <Button variant="ghost" disabled={haciendo} onClick={() => setBorrando(t.k)}>Eliminar</Button>}
                                {t.acciones.includes('fecha') && <Input type="date" aria-label="Para cuándo" defaultValue={t.fecha || ''} disabled={haciendo}
                                    onChange={(ev) => accion({ accion: 'fecha', tarea: t.k, valor: ev.target.value }, ev.target.value ? 'Fecha cambiada en Leadership' : 'Quedó sin fecha')} />}
                                {t.acciones.includes('delegar') && <Select size="sm" value="" label="Delegar" disabled={haciendo}
                                    options={[{ value: '', label: 'Delegar a…' }, ...delegables]}
                                    onChange={(v) => { const e = v?.target ? v.target.value : v; if (e) accion({ accion: 'delegar', tarea: t.k, valor: e }, 'Delegada'); }} />}
                                {t.acciones.includes('aceptar') && <Button variant="primary" disabled={haciendo} onClick={() => accion({ accion: 'aceptar', tarea: t.k }, 'Aceptada: ya está en tu Leadership')}>Aceptar</Button>}
                                {t.acciones.includes('espera') && <Button variant="ghost" disabled={haciendo} onClick={() => accion({ accion: 'espera', tarea: t.k }, 'En espera: sale de lo que te piden hasta que la retomes')}>En espera</Button>}
                                {t.acciones.includes('reanudar') && <Button disabled={haciendo} onClick={() => accion({ accion: 'reanudar', tarea: t.k }, 'Retomada')}>Retomar</Button>}
                                {t.acciones.includes('reabrir') && <Button disabled={haciendo} onClick={() => accion({ accion: 'reabrir', tarea: t.k }, 'Reabierta en Leadership')}>Reabrir</Button>}
                                {t.acciones.includes('hecha') && <Button disabled={haciendo} onClick={() => accion({ accion: 'hecha', tarea: t.k }, 'Hecha en Leadership')}>Hecha</Button>}
                            </span>
                        )}
                    </div>
                );
            })}
            {sinDueno.map(t => (
                <div key={t.k} className="rl-fila">
                    <span className="rl-fila-t">{t.titulo}</span>
                    <span className="rl-quien">¿Quién?</span>
                    <Chip subtle color={ESTADO_TAREA.sin_crear.c}>Sin dueño</Chip>
                    {t.cita && <span className="rl-cita">{t.minuto && <span className="rl-marca">{t.minuto}</span>}{t.cita}</span>}
                </div>
            ))}
        </div>
    );
}

export default function Detalle({ d, fila, equipo, yo, admin, accion, haciendo, reintentar }) {
    if (!fila) return <div className="rl-detalle"><EmptyState title="Elegí una reunión">A la izquierda están las que leyó Learnito.</EmptyState></div>;
    if (!d) return <div className="rl-detalle"><Skeleton label="Abriendo la reunión…"><SkeletonPanel rows={6} rowHeight={44} /></Skeleton></div>;
    const a = d.analisis || {};
    const loom = d.origen === 'loom';
    const avisoChat = d.avisada
        ? (loom ? `Lo pegó ${d.tarjeta?.autor?.nombre || 'alguien'} en el chat; Learnito respondió con las tareas.`
            : `Learnito le mandó a cada uno lo suyo, en privado, en ${CANAL[d.canal] || d.canal}.`)
        : d.grupal ? 'Todavía no llegó al chat: Learnito lo reintenta solo.' : 'Es una 1:1: no va al chat. Lo que propone Learnito se revisa acá.';
    const propuestas = (a.tareas || []).filter(t => t.local === 'propuesta');

    return (
        <article className="rl-detalle">
            <header className="rl-cab">
                <div>
                    <p className="rl-rotulo">{loom ? `Loom de ${d.tarjeta?.autor?.nombre || ''}` : d.grupal ? 'Reunión del equipo' : 'Reunión 1:1'}</p>
                    <h2>{loom ? d.titulo : `${d.serie || d.titulo} · ${fechaCorta(d.fecha)}`}</h2>
                    <div className="rl-gente">{(d.tarjeta?.gente || []).map(g => <Avatar key={g.email} name={g.nombre} size="sm" />)}</div>
                </div>
                <div className="rl-links">
                    {!loom && d.links?.notas && <Button onClick={() => window.open(d.links.notas, '_blank', 'noopener')} icon={<FileText size={14} />}>Notas</Button>}
                    {d.links?.grabacion && <Button onClick={() => window.open(d.links.grabacion, '_blank', 'noopener')} icon={<Play size={14} />}>{loom ? 'Ver en Loom' : 'Grabación'}</Button>}
                    {d.links?.transcripcion && <Button onClick={() => window.open(d.links.transcripcion, '_blank', 'noopener')}>Transcripción</Button>}
                </div>
            </header>

            {d.estado === 'error' ? (
                <EmptyState title="Learnito no pudo leer esta reunión" action={admin && <Button onClick={reintentar}>Reintentar</Button>}>{d.error}</EmptyState>
            ) : <>
                <p className="rl-aviso"><MessageSquare size={14} aria-hidden="true" />{avisoChat}</p>
                {a.resumen && <p className="rl-resumen">{a.resumen}</p>}
                {(a.avisos || []).map((v, i) => (
                    <p key={i} className="rl-arrastra"><Repeat size={14} aria-hidden="true" /><span><b>{equipo.find(p => p.email === v.a)?.nombre || v.a}</b>: {v.texto}</span></p>
                ))}
                {(a.decisiones?.length > 0 || a.trabas?.length > 0) && (
                    <div className="rl-dos">
                        <Lineas titulo="Decisiones" items={a.decisiones} vacio="No se tomó ninguna." />
                        <Lineas titulo="Trabas" items={a.trabas} vacio="Nadie mencionó trabas." />
                    </div>
                )}
                <Preguntas d={d} accion={accion} haciendo={haciendo} />
                {propuestas.length > 0 && <Propuestas propuestas={propuestas} equipo={equipo} accion={accion} haciendo={haciendo} />}
                <section>
                    <p className="rl-rotulo">Tareas que salieron</p>
                    <Tareas d={d} accion={accion} haciendo={haciendo} />
                </section>
            </>}
        </article>
    );
}
