// Lista de eventos (el eje de Agendamiento, como Thalamus): una tarjeta por calendario, compacta, para verlos
// todos en una pantalla. Activos o Archivados; sueltos, por funnel o por formulario. El funnel se crea y se edita
// desde acá (ModalFunnel). En la vista de closer solo aparecen sus eventos propios, sin agrupar. En solo lectura
// (el setter) no se crea ni se edita nada: quedan los eventos, sus links y la prueba.

import React, { useRef, useState } from 'react';
import { buscar, colorVar, ord } from '../../core/datos';
import { useDatos, usePermisos, useUi } from '../../data/hooks';
import { HUMO_MARCA, Humo, Icono } from '../../ui/base';
import CrearEnBarra from '../../ui/CrearEnBarra';
import { ui } from '../../ui/estadoUi';
import { Button, Card, EmptyState, FieldError, HeaderActions, IconButton, InputGroup, Segmented } from '../../../../components/standard';
import { archivar, restaurar } from './archivo';
import { EstadoEv, crearEvento } from './comun';
import TarjetaEvento from './TarjetaEvento';
import './eventos.css';

const AGRUPAR = [['nada', 'Calendarios', 'calendar'], ['funnel', 'Por funnel', 'funnel'], ['formulario', 'Por formulario', 'form']];

// Caja grande para crear el primer evento.
function Compo({ cm, onCrear, err }) {
    const inp = useRef(null);
    return (
        <section className="compo caja compo--solo">
            <Humo clase="humo--hero" cols={HUMO_MARCA} />
            <div className="compo-txt">
                <span className="compo-icono"><Icono n="plus" s={19} /></span>
                <div style={{ display: 'grid', gap: 4 }}><h2 className="t-h3">{cm ? 'Creá tu primer evento propio' : 'Creá tu primer evento'}</h2></div>
            </div>
            <div className="compo-accion">
                <InputGroup as="form" noValidate onSubmit={ev => { ev.preventDefault(); onCrear(inp.current.value); }}>
                    <label className="sr" htmlFor="nuevo-nombre">Nuevo evento</label>
                    <input ref={inp} id="nuevo-nombre" type="text" maxLength={80} autoComplete="off" placeholder="Nombre, ej. Diagnóstico Workshop"
                        aria-describedby="nuevo-err" aria-invalid={!!err} />
                    <Button variant="primary" icon={<Icono n="plus" />} type="submit">Crear</Button>
                </InputGroup>
                <FieldError id="nuevo-err" hidden={!err}>{err && <span>{err}</span>}</FieldError>
            </div>
        </section>
    );
}

// El título de un grupo: el funnel (con su estado) o el formulario, cuántos calendarios tiene y archivarlo entero.
function TituloGrupo({ f, fo, porFunnel, lista, archivados }) {
    const { lectura } = usePermisos();
    const ref = porFunnel ? f : fo, nombre = ref ? ref.nombre : porFunnel ? 'Sin funnel' : 'Sin formulario';
    return (
        <div className="evt-grupo">
            {porFunnel && f ? <span className="cf-punto" style={{ '--c': colorVar(f.color) }} /> : <Icono n={porFunnel ? 'funnel' : 'form'} s={14} />}
            <h2 className="t-rotulo">{nombre}</h2>
            <span className="t-cap mut40 num">{lista.length}</span>
            {porFunnel && f && <EstadoEv est={f.activo ? { n: 'Activo', c: 'var(--success)' } : { n: 'Pausado', c: 'var(--idle)' }} />}
            {porFunnel && !lectura && (
                <span className="evt-grupo-acc">
                    {f && <IconButton label={'Editar funnel ' + f.nombre} icon={<Icono n="ajustes" s={15} />} size="sm" data-tip="Editar funnel" onClick={() => ui.set({ funnel: { id: f.id } })} />}
                    <IconButton label={(archivados ? 'Restaurar grupo ' : 'Archivar grupo ') + nombre} icon={<Icono n={archivados ? 'desarchivar' : 'archivar'} s={15} />} size="sm"
                        data-tip={archivados ? 'Restaurar el grupo' : 'Archivar el grupo'} onClick={() => (archivados ? restaurar : archivar)(lista, f)} />
                </span>
            )}
        </div>
    );
}

export default function ListaEventos() {
    const { d } = useDatos();
    const { evAgrupar, evCuales } = useUi();
    const { modoCloser: cm, lectura } = usePermisos();
    const [err, setErr] = useState('');
    const todos = ord(d, 'eventos').filter(e => !cm || e.persona === cm.id);
    const crear = (v) => {
        const m = crearEvento(d, v, { cm }) ? '' : 'Escribí un nombre.';
        setErr(m);
        return m;
    };

    if (!todos.length) {
        return lectura ? <EmptyState>Todavía no hay eventos.</EmptyState>
            : <Compo cm={cm} onCrear={crear} err={err} />;
    }

    const archivados = evCuales === 'archivados', es = todos.filter(e => e.archivado === archivados), nArch = todos.filter(e => e.archivado).length;
    const agrupar = cm ? 'nada' : (evAgrupar || 'nada'), porFunnel = agrupar === 'funnel';
    const grupos = new Map();
    es.forEach(e => {
        const k = porFunnel ? e.funnel : agrupar === 'formulario' ? e.formulario : 'todo';
        if (!grupos.has(k)) grupos.set(k, []);
        grupos.get(k).push(e);
    });
    // Un funnel sin calendarios no genera agendas: agrupado por funnel aparece igual, con lo que le falta como acción.
    if (porFunnel) ord(d, 'funnels').forEach(f => { if (f.archivado === archivados && !d.eventos.some(e => e.funnel === f.id)) grupos.set(f.id, []); });

    return (
        <>
            <HeaderActions>
                <div className="ev-top">
                    {cm && <span className="ev-mios"><Icono n="user" s={14} />Tus eventos</span>}
                    <Segmented size="sm" label="Cuáles" itemProps={{ 'data-nav': '' }} value={archivados ? 'archivados' : 'activos'} onChange={v => ui.set({ evCuales: v })}
                        options={[{ value: 'activos', label: 'Activos', count: todos.length - nArch }, { value: 'archivados', label: 'Archivados', count: nArch }]} />
                    <Segmented hidden={!!cm} size="sm" className="ev-agr" label="Agrupar" value={agrupar} onChange={v => ui.set({ evAgrupar: v })}
                        options={AGRUPAR.map(([value, label, icono]) => ({ value, label: <span className="sr">{label}</span>, icon: <Icono n={icono} s={15} />, props: { 'data-nav': '', 'data-tip': label, 'aria-label': label } }))} />
                    {!cm && !lectura && <Button className="ev-funnel" icon={<Icono n="plus" />} aria-label="Nuevo funnel" data-tip="Nuevo funnel" onClick={() => ui.set({ funnel: {} })}><span>Funnel</span><Icono n="funnel" s={15} /></Button>}
                    <CrearEnBarra label="Nuevo evento" ph="Nuevo evento…" onCrear={crear} hidden={lectura} />
                </div>
            </HeaderActions>
            {!grupos.size && (
                <EmptyState icon={<span className="icono-m"><Icono n="archivar" s={19} /></span>} title={archivados ? 'Nada archivado' : 'Todo está archivado'}
                    action={!archivados && <Button data-nav="" onClick={() => ui.set({ evCuales: 'archivados' })}>Ver archivados</Button>} />
            )}
            {[...grupos.entries()].map(([k, lista]) => {
                const f = porFunnel ? buscar(d, 'funnels', k) : null;
                return (
                    <React.Fragment key={k || '-'}>
                        {agrupar !== 'nada' && <TituloGrupo f={f} fo={porFunnel ? null : buscar(d, 'formularios', k)} porFunnel={porFunnel} lista={lista} archivados={archivados} />}
                        {lista.length ? <div className="evt-grid">{lista.map(e => <TarjetaEvento key={e.id} d={d} e={e} enFunnel={porFunnel} />)}</div> : (
                            <Card className="evt-vacio">
                                <span className="t-sm mut">Sin calendarios: no genera agendas.</span>
                                {!lectura && <Button icon={<Icono n="plus" />} onClick={() => ui.set({ funnel: { id: f.id } })}>Agregar agendamiento</Button>}
                            </Card>
                        )}
                    </React.Fragment>
                );
            })}
        </>
    );
}
