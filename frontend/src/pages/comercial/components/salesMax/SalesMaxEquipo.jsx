// «Sales Maximization» de la dirección comercial (ADR-W694): por persona, cuánto de sus horas sin llamadas trabajó, en qué, y
// qué logró (contactos, respuestas y cierres). Se tildan filas para sumarles una tarea; abrir una muestra su día.
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, BadgeCheck, ListChecks, MessageCircle, Plus, Send, Timer } from 'lucide-react';
import { Avatar, Button, EmptyState, SkeletonPanel } from '../../../../components/standard';
import api from '../../../../services/api';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { COLAS, colaDe, colorDe, duracion, reloj } from '../../../../salesMax/colas';
import { useAhora } from '../../../../salesMax/foco';
import { rangoDePeriodo } from '../triage/periodo';
import DetallePersona from './DetallePersona';
import NuevaTarea from './NuevaTarea';
import './salesMaxEquipo.css';

const ORDEN = { nombre: (p) => p.nombre.toLowerCase(), dedicado: (p) => -p.dedicado_s, contactos: (p) => -p.contactos, respuestas: (p) => -p.respuestas, cierres: (p) => -p.cierres, tareas: (p) => -p.tareas_pendientes };
const COLUMNAS = [['nombre', 'Persona'], ['dedicado', 'Tiempo'], ['contactos', 'Contactos'], ['respuestas', 'Respuestas'], ['cierres', 'Cierres'], ['tareas', 'Tareas']];
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const suma = (l, k) => l.reduce((n, p) => n + p[k], 0);

/** Lo trabajado sobre lo libre, con el color de cada cola. Quien trabajó más que sus horas libres llena la barra. */
function Barra({ p }) {
    const total = Math.max(p.libre_s, p.dedicado_s, 1);
    return (
        <span className="sme-barra" aria-hidden="true">
            {COLAS.filter((c) => p.por_foco[c.id]).map((c) => <i key={c.id} style={{ width: (p.por_foco[c.id] / total) * 100 + '%', '--c': c.c }} data-tip={`${c.label}|${duracion(p.por_foco[c.id])}`} />)}
        </span>
    );
}

/** En qué está ahora, con el reloj corriendo. */
function Ahora({ foco, t0 }) {
    const ahora = useAhora(true), c = colaDe(foco.foco);
    return <em className="sme-ahora num" style={{ '--c': c.c }}><i aria-hidden="true" />{c.label} · {reloj(foco.segundos + (ahora - t0) / 1000)}</em>;
}

function Cifra({ Icono: I, c, label, valor, detalle, i }) {
    return (
        <div className="sme-cifra" style={{ '--c': c, '--d': i * 50 + 'ms' }}>
            <span className="sme-ico" aria-hidden="true"><I size={17} /></span>
            <span><small>{label}</small><b className="num">{valor}</b></span>
            {detalle && <em className="num">{detalle}</em>}
        </div>
    );
}

/** `quien`: el id de la persona que se abre al entrar (desde el calendario del equipo). */
export default function SalesMaxEquipo({ period, rango, quien, onAbrirFila }) {
    const fechas = rangoDePeriodo(period, rango), unDia = fechas.desde === fechas.hasta;
    const [version, setVersion] = useState(0);
    const [orden, setOrden] = useState('dedicado');
    const [elegidas, setElegidas] = useState(() => new Set());
    const [abierta, setAbierta] = useState(quien ? Number(quien) : null);
    const [tarea, setTarea] = useState(null);  // ids de a quién
    const { datos, error, setDatos } = useDatosCacheados(`salesmax:equipo:${fechas.desde}:${fechas.hasta}`,
        (signal) => api.get('/sales-max/equipo', { params: fechas, signal }).then((r) => ({ ...r.data, t: Date.now() })), { version });
    // Lo que está pasando se pone al día solo, con la pestaña a la vista.
    useEffect(() => {
        const id = setInterval(() => { if (!document.hidden) setVersion((v) => v + 1); }, 60000);
        return () => clearInterval(id);
    }, []);
    const personas = useMemo(() => {
        const f = ORDEN[orden];
        return [...(datos?.personas || [])].sort((a, b) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : a.nombre.localeCompare(b.nombre)));
    }, [datos, orden]);

    if (!datos) return error ? <EmptyState title="No se pudo traer al equipo" action={<Button onClick={() => setVersion((v) => v + 1)}>Reintentar</Button>}>Revisá la conexión y probá de nuevo.</EmptyState> : <SkeletonPanel title={false} rows={7} rowHeight={56} />;
    if (!personas.length) return <EmptyState title="Todavía no hay nadie">Acá aparecen los closers y triage activos.</EmptyState>;

    const tildar = (id, si) => setElegidas((s) => { const n = new Set(s); if (si) n.add(id); else n.delete(id); return n; });
    const todas = personas.every((p) => elegidas.has(p.id)), algunas = elegidas.size > 0;
    const enTarea = (id, d) => setDatos((x) => (x ? { ...x, personas: x.personas.map((p) => (p.id === id ? { ...p, tareas_pendientes: Math.max(0, p.tareas_pendientes + (d.pendientes || 0)), tareas_hechas: Math.max(0, p.tareas_hechas + (d.hechas || 0)) } : p)) } : x));
    const dedicado = suma(personas, 'dedicado_s'), libre = suma(personas, 'libre_s'), contactos = suma(personas, 'contactos'), respuestas = suma(personas, 'respuestas');
    const hechas = suma(personas, 'tareas_hechas'), pendientes = suma(personas, 'tareas_pendientes');
    return (
        <div className="sme">
            <div className="sme-cifras">
                <Cifra i={0} Icono={Timer} c="#FF3FA4" label="Tiempo dedicado" valor={duracion(dedicado)} detalle={libre > 0 && `${pct(dedicado, libre)}% de ${duracion(libre)}`} />
                <Cifra i={1} Icono={Send} c="#317DE9" label="Contactos" valor={contactos} detalle={dedicado > 1800 && `${(contactos / (dedicado / 3600)).toFixed(1).replace('.', ',')} por hora`} />
                <Cifra i={2} Icono={MessageCircle} c="#17A2B8" label="Respuestas" valor={respuestas} detalle={contactos > 0 && `${pct(respuestas, contactos)}%`} />
                <Cifra i={3} Icono={BadgeCheck} c="#3B9555" label="Cierres" valor={suma(personas, 'cierres')} />
                <Cifra i={4} Icono={ListChecks} c="#8B6CF0" label="Tareas" valor={hechas} detalle={pendientes > 0 && `${pendientes} pendientes`} />
            </div>
            <section className="panel sme-panel">
                <header className="sme-cab">
                    <h2 className="t-h3">Equipo</h2>
                    <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setTarea([...elegidas])}>{algunas ? `Agregar tarea a ${elegidas.size}` : 'Agregar tarea'}</Button>
                </header>
                <table className="sme-tabla">
                    <thead>
                        <tr>
                            <th className="sme-c-tilde"><input type="checkbox" className="sme-tilde" aria-label="Elegir a todos" checked={todas} ref={(el) => { if (el) el.indeterminate = algunas && !todas; }} onChange={(e) => setElegidas(new Set(e.target.checked ? personas.map((p) => p.id) : []))} /></th>
                            {COLUMNAS.map(([k, n]) => <th key={k} data-c={k} aria-sort={orden === k ? 'descending' : 'none'}><button type="button" onClick={() => setOrden(k)}>{n}<ChevronDown size={13} aria-hidden="true" /></button></th>)}
                            <th className="sme-c-ir"><span className="sr-only">Abrir</span></th>
                        </tr>
                    </thead>
                    {personas.map((p, i) => {
                        const si = abierta === p.id, abrir = () => setAbierta(si ? null : p.id);
                        return (
                            <tbody key={p.id} className={(si ? 'sme-abierta' : '') + (elegidas.has(p.id) ? ' sme-elegida' : '')} style={{ '--d': Math.min(i, 12) * 28 + 'ms' }}>
                                <tr onClick={abrir}>
                                    <td className="sme-c-tilde" onClick={(e) => e.stopPropagation()}><input type="checkbox" className="sme-tilde" aria-label={`Elegir a ${p.nombre}`} checked={elegidas.has(p.id)} onChange={(e) => tildar(p.id, e.target.checked)} /></td>
                                    <th scope="row"><span className="sme-quien"><Avatar name={p.nombre} color={colorDe(p.id)} size="sm" /><span><b>{p.nombre}</b>{p.ahora ? <Ahora foco={p.ahora} t0={datos.t} /> : <em>{p.rol === 'triage' ? 'Triage' : 'Closer'}</em>}</span></span></th>
                                    <td data-c="dedicado"><span className="sme-tiempo num"><b>{duracion(p.dedicado_s)}</b><small>{p.con_horario ? `de ${duracion(p.libre_s)}` : 'Sin horario cargado'}</small></span><Barra p={p} /></td>
                                    <td className="num" data-n="Contactos">{p.contactos || <i>–</i>}</td>
                                    <td className="num" data-n="Respuestas">{p.respuestas || <i>–</i>}{p.contactos > 0 && p.respuestas > 0 && <small>{pct(p.respuestas, p.contactos)}%</small>}</td>
                                    <td className="num" data-n="Cierres">{p.cierres || <i>–</i>}</td>
                                    <td className="num" data-n="Tareas">{p.tareas_hechas + p.tareas_pendientes ? <>{p.tareas_hechas}<small>de {p.tareas_hechas + p.tareas_pendientes}</small></> : <i>–</i>}</td>
                                    <td className="sme-c-ir"><button type="button" aria-expanded={si} aria-label={`Ver a ${p.nombre}`} onClick={(e) => { e.stopPropagation(); abrir(); }}><ChevronDown size={17} aria-hidden="true" /></button></td>
                                </tr>
                                {si && <tr className="sme-det"><td colSpan={8}><DetallePersona persona={p} fechas={fechas} unDia={unDia} version={version} onTarea={() => setTarea([p.id])} onCambio={(d) => enTarea(p.id, d)} onAbrirFila={onAbrirFila} /></td></tr>}
                            </tbody>
                        );
                    })}
                </table>
            </section>
            {tarea && <NuevaTarea personas={personas} iniciales={tarea} onCerrar={() => setTarea(null)} onLista={() => { setTarea(null); setElegidas(new Set()); setVersion((v) => v + 1); }} />}
        </div>
    );
}
