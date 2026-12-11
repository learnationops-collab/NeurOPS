// La herramienta «Reuniones» (ADR-W518, mockup docs/mockups/analisis-reuniones/): auditar lo que salió de cada
// reunión del equipo y de cada Loom que Learnito leyó. Las tareas de las grupales Learnito ya las mandó al chat; acá se
// ve cómo van, qué preguntas siguen abiertas y se revisan las propuestas de las 1:1. Los filtros se aplican al momento.
import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Video } from 'lucide-react';
import { EmptyState, Input, Segmented, Select, Skeleton, SkeletonRow, Toaster, Tooltip } from '../../../components/standard';
import useReuniones from './useReuniones';
import { ESTADOS_FILTRO, fechaCorta, pasa } from './filtros';
import Detalle from './Detalle';
import Pendientes from './Pendientes';
import Canales from './Canales';
import './reuniones.css';

const VACIO = { q: '', serie: '', persona: '', estado: '' };

function Fila({ r, activa, onClick }) {
    const c = r.cuentas || {};
    return (
        <button type="button" className={`rl-item${activa ? ' is-activa' : ''}`} onClick={onClick}>
            <span className="rl-item-t">
                {r.origen === 'loom' ? <Video size={14} aria-hidden="true" /> : <CalendarCheck size={14} aria-hidden="true" />}
                <span>{r.origen === 'loom' ? r.titulo : (r.serie || r.titulo)}</span>
            </span>
            <span className="rl-item-s">
                <span>{fechaCorta(r.fecha)}</span>
                {!r.grupal && r.origen !== 'loom' && <span className="rl-badge">1:1</span>}
                {r.estado === 'error' && <span className="rl-badge rl-badge--mal">No se pudo leer</span>}
                {c.propuestas > 0 && <span className="rl-badge rl-badge--prop">{c.propuestas} por revisar</span>}
                {c.preguntas > 0 && <span className="rl-badge rl-badge--mal">{c.preguntas} {c.preguntas === 1 ? 'pregunta' : 'preguntas'}</span>}
                {c.abiertas > 0 && <span className="rl-badge rl-badge--abierta">{c.abiertas} abiertas</span>}
                {c.tareas > 0 && !c.abiertas && !c.preguntas && <span className="rl-badge rl-badge--ok">Todo hecho</span>}
            </span>
        </button>
    );
}

export default function ReunionesVentana({ item }) {
    const r = useReuniones(item?.nota ? Number(item.nota) : null);
    const [vista, setVista] = useState('salio');
    const [f, setF] = useState(VACIO);
    const cambiar = (k) => (v) => setF(x => ({ ...x, [k]: v?.target ? v.target.value : v }));

    const reuniones = r.lista?.reuniones;
    const visibles = useMemo(() => (reuniones || []).filter(x => pasa(x, f)), [reuniones, f]);
    const equipo = r.lista?.equipo || [];
    const series = useMemo(() => [...new Set((reuniones || []).filter(x => x.origen === 'meet' && x.serie).map(x => x.serie))], [reuniones]);
    const elegida = visibles.find(x => x.id === r.sel) ? r.sel : visibles[0]?.id;
    const { sel, setSel } = r;
    // Abierta de nuevo desde otro link del chat: va a esa reunión.
    useEffect(() => { if (item?.nota) { setSel(Number(item.nota)); setVista('salio'); } }, [item?.nota, setSel]);
    useEffect(() => { if (elegida && elegida !== sel) setSel(elegida); }, [elegida, sel, setSel]);

    const pendientes = (reuniones || []).reduce((n, x) => n + (x.abierto?.tareas.length || 0) + (x.abierto?.preguntas.length || 0), 0);
    const vistas = [
        { value: 'salio', label: 'Lo que salió' },
        { value: 'pendientes', label: 'Pendientes', count: pendientes || undefined },
        ...(r.lista?.admin ? [{ value: 'canales', label: 'Canales' }] : []),
    ];

    return (
        <div className="rl">
            <div className="rl-barra">
                <Segmented size="sm" value={vista} options={vistas} onChange={setVista} label="Vista" />
                {vista !== 'canales' && <>
                    <Input value={f.q} onChange={cambiar('q')} placeholder="Buscar en reuniones" aria-label="Buscar" className="rl-buscar" />
                    <Select size="sm" value={f.serie} onChange={cambiar('serie')} label="Reunión"
                        options={[{ value: '', label: 'Todas las reuniones' }, ...series.map(s => ({ value: s, label: s })), { value: 'looms', label: 'Looms' }]} />
                    <Select size="sm" value={f.persona} onChange={cambiar('persona')} label="Persona"
                        options={[{ value: '', label: 'Todo el equipo' }, ...equipo.map(p => ({ value: p.email, label: p.nombre }))]} />
                    {vista === 'salio' && <Select size="sm" value={f.estado} onChange={cambiar('estado')} label="Estado" options={ESTADOS_FILTRO} />}
                    {(f.q || f.serie || f.persona || f.estado) && <button type="button" className="rl-limpiar" onClick={() => setF(VACIO)}>Limpiar</button>}
                </>}
            </div>

            {r.error && <EmptyState title="No se pudieron cargar las reuniones">{r.error}</EmptyState>}

            {!r.error && vista === 'salio' && (
                <div className="rl-cuerpo">
                    <aside className="rl-lista">
                        {reuniones == null
                            ? <Skeleton label="Cargando las reuniones…">{[0, 1, 2, 3, 4].map(i => <SkeletonRow key={i} cells={['70%', '45%']} height={58} step={i} />)}</Skeleton>
                            : visibles.length
                                ? visibles.map(x => <Fila key={x.id} r={x} activa={x.id === elegida} onClick={() => r.setSel(x.id)} />)
                                : <p className="rl-vacio">{reuniones.length ? 'Ninguna reunión con esos filtros.' : 'Learnito todavía no leyó ninguna reunión.'}</p>}
                    </aside>
                    <Detalle d={r.detalle} fila={visibles.find(x => x.id === elegida)} equipo={equipo} yo={r.lista?.yo}
                        admin={r.lista?.admin} accion={r.accion} haciendo={r.haciendo} reintentar={r.reintentar} />
                </div>
            )}

            {!r.error && vista === 'pendientes' && (
                <Pendientes reuniones={(reuniones || []).filter(x => pasa(x, { ...f, estado: '' }))} equipo={equipo} persona={f.persona}
                    cargando={reuniones == null} abrir={(id) => { setF(VACIO); r.setSel(id); setVista('salio'); }} />
            )}

            {vista === 'canales' && <Canales />}
            <Toaster />
            <Tooltip />
        </div>
    );
}
