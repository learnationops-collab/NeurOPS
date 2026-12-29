// El checklist de los huecos sin llamadas (ADR-W694), lo que se abre al tocar «Sales Maximization» en el calendario:
// 1. Cash collected (cobros, calls, viejos y Clase Mario: «Empezar» abre a la primera persona y pone a contar el tiempo),
// 2. las tareas (propias o las que sumó la dirección) y 3. el reporte. Al costado, el Flowmodoro.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, CheckCheck, ClipboardList, PhoneCall, Play, Plus, X } from 'lucide-react';
import { Avatar, Button, EmptyState, IconButton, Input, SkeletonPanel } from '../../components/standard';
import { Humo } from '../agendas_v2/ui/base';
import Flowmodoro from '../../salesMax/Flowmodoro';
import { DE_CASH, colorDe, duracion } from '../../salesMax/colas';
import { useFoco } from '../../salesMax/foco';

export function Paso({ n, titulo, hecho, onHecho, detalle, aura, children }) {
    return (
        <section className={'caja sm-paso' + (hecho ? ' sm-paso--hecho' : '')} style={{ '--d': (n || 1) * 60 + 'ms' }} aria-label={titulo}>
            <Humo clase="humo--tarjeta humo--suave" cols={aura} />
            <header>
                {n == null ? null : onHecho
                    ? <button type="button" className="sm-num num" role="checkbox" aria-checked={hecho} aria-label={titulo} data-tip={hecho ? 'Marcar como pendiente' : 'Marcar como hecho'} onClick={() => onHecho(!hecho)}><span>{n}</span><Check size={18} aria-hidden="true" /></button>
                    : <span className="sm-num num"><span>{n}</span><Check size={18} aria-hidden="true" /></span>}
                <h2>{titulo}</h2>
                {detalle}
            </header>
            {children}
        </section>
    );
}

export function Tareas({ tareas, onAgregar, onTildar, onBorrar }) {
    const [texto, setTexto] = useState('');
    const sumar = (e) => { e.preventDefault(); if (texto.trim()) { onAgregar(texto.trim()); setTexto(''); } };
    return (
        <div className="sm-tareas">
            {tareas.map((t) => (
                <div key={t.id} className={'sm-tarea' + (t.hecha ? ' sm-tarea--hecha' : '')}>
                    <label>
                        <input type="checkbox" className="pt-tilde" checked={t.hecha} disabled={t.nueva} onChange={(e) => onTildar(t, e.target.checked)} />
                        <span>{t.titulo}</span>
                    </label>
                    {!t.propia && t.por && <span className="sm-tarea-de" data-tip={`La sumó ${t.por}`}><Avatar name={t.por} color={colorDe(t.por_id)} size="xs" /></span>}
                    {t.propia && !t.nueva && <IconButton size="sm" variant="ghost" className="sm-tarea-x" label={`Borrar ${t.titulo}`} icon={<X size={14} aria-hidden="true" />} onClick={() => onBorrar(t)} />}
                </div>
            ))}
            {onAgregar && <form className="sm-sumar" onSubmit={sumar}>
                <Input aria-label="Agregar una tarea" name="tarea" placeholder="Agregar una tarea…" maxLength={200} autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} />
                <IconButton type="submit" label="Agregar la tarea" icon={<Plus size={17} aria-hidden="true" />} disabled={!texto.trim()} />
            </form>}
        </div>
    );
}

/** `pendientes`: {cola: cuántos esperan}, null mientras carga. `onEmpezar(cola)`: a trabajar de a uno. `onVer(cola)`: la lista. */
export default function Hoy({ hoy, pendientes, conMazo, onEmpezar, onVer }) {
    const { hoy: tiempo, abierto } = useFoco();
    const { datos, error } = hoy;
    if (!datos) return error ? <EmptyState title="No se pudo traer tu día" action={<Button onClick={hoy.recargar}>Reintentar</Button>}>Revisá la conexión y probá de nuevo.</EmptyState> : <SkeletonPanel title={false} rows={7} rowHeight={64} />;
    const { tareas, checks, hechos, meta } = datos;
    const faltan = tareas.filter((t) => !t.hecha).length, total = DE_CASH.reduce((n, c) => n + (hechos[c.id] || 0), 0);
    const listas = [checks.cash, tareas.length > 0 && !faltan, checks.reporte];
    const sugerida = abierto?.foco || DE_CASH.find((c) => pendientes[c.id])?.id || 'cuotas';
    return (
        <div className="sm-hoy">
            <div className="sm-pasos">
                <Paso n={1} titulo="Cash collected" hecho={listas[0]} onHecho={(v) => hoy.marcar('cash', v)} aura={['var(--fc-verde)', 'var(--brand-primary)', 'var(--fc-turquesa)', 'var(--brand-navy)']}
                    detalle={conMazo && <span className="sm-meta num" data-tip="Personas contactadas hoy|El objetivo del día"><b>{total}</b> de {meta}<span className="pp-pista" style={{ '--c': 'var(--success)' }}><i style={{ width: Math.min(100, (total / meta) * 100) + '%' }} /></span></span>}>
                    <ol className="sm-colas">
                        {DE_CASH.map((c, i) => {
                            const p = pendientes[c.id], h = hechos[c.id] || 0;
                            return (
                                <li key={c.id} className={abierto?.foco === c.id ? 'sm-cola sm-cola--va' : 'sm-cola'} style={{ '--c': c.c, '--d': 120 + i * 60 + 'ms' }}>
                                    <button type="button" className="sm-cola-v" onClick={() => onVer(c)} aria-label={`Ver ${c.label}`}>
                                        <span className="sm-ico" aria-hidden="true"><c.Icono size={18} /></span>
                                        <span className="sm-cola-t"><b>{c.label}</b>
                                            <small className="num">{[h ? `${h} hoy` : null, tiempo.por_foco[c.id] ? duracion(tiempo.por_foco[c.id]) : null].filter(Boolean).join(' · ') || 'Sin empezar'}</small></span>
                                        <span className="sm-cola-n num">{p ?? '–'}<small>{p === 1 ? 'pendiente' : 'pendientes'}</small></span>
                                    </button>
                                    <Button variant={sugerida === c.id ? 'primary' : 'secondary'} icon={p === 0 ? <CheckCheck size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />} disabled={!p} onClick={() => onEmpezar(c)}>{p === 0 ? 'Al día' : 'Empezar'}</Button>
                                </li>
                            );
                        })}
                    </ol>
                </Paso>
                <Paso n={2} titulo="Tareas" hecho={listas[1]} aura={['var(--fc-violeta)', 'var(--brand-primary)', 'var(--brand-secondary)', 'var(--brand-navy)']} detalle={faltan > 0 && <span className="pt-cuenta num">{faltan}</span>}>
                    <Tareas tareas={tareas} onAgregar={hoy.agregar} onTildar={hoy.tildar} onBorrar={hoy.borrar} />
                </Paso>
                <Paso n={3} titulo="Reporte" hecho={listas[2]} onHecho={(v) => hoy.marcar('reporte', v)} aura={['var(--fc-ambar)', 'var(--brand-primary)', 'var(--brand-secondary)', 'var(--brand-navy)']}>
                    {conMazo && (
                        <div className="sm-links">
                            <Link to="/closer/deck?step=calls" className="sm-link"><PhoneCall size={16} aria-hidden="true" />Llamadas sin reportar<b className={'num' + (datos.sin_reportar ? ' sm-link--falta' : '')}>{datos.sin_reportar}</b><ArrowRight size={15} aria-hidden="true" /></Link>
                            <Link to="/closer/deck?view=report" className="sm-link"><ClipboardList size={16} aria-hidden="true" />Diario<ArrowRight size={15} aria-hidden="true" /></Link>
                        </div>
                    )}
                </Paso>
            </div>
            <Flowmodoro sugerida={sugerida} bloques={datos.bloques} />
        </div>
    );
}
