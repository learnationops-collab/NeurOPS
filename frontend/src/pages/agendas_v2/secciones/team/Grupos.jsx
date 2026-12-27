// Estrategias: cada una es una lista de closers y una forma de repartir los leads, en una tarjeta baja: cómo
// reparte arriba; abajo quiénes reciben y, a la derecha, el mínimo diario y el respaldo. La segmentación del
// formulario elige la estrategia; si nadie tiene lugar, pasa a la siguiente (lo dice el paso entre tarjetas).

import { Fragment, useCallback, useState } from 'react';
import { COLOR_EST, ESTRATEGIAS, ICO_EST } from '../../core/catalogos';
import { closers, colorVar, esCloser, horasSemana, maxOrden, ord } from '../../core/datos';
import { almacen, useDatos, usePermisos } from '../../data/hooks';
import Ayuda from '../../ui/Ayuda';
import { HUMO_MARCA, Avatar, Icono } from '../../ui/base';
import { toast } from '../../ui/toast';
import { useOrdenable } from '../../ui/useOrdenable';
import { avisoPrioridad, textoEstrategia } from './cobertura';
import { CampoNombre, Compo, Nivel, colorNivel } from './comun';
import ElegirCloser, { useUsuariosReales } from './ElegirCloser';
import GlifoEstrategia from './GlifoEstrategia';
import { MinimoDiario, Respaldo } from './ReglaCloser';
import Reparto from './Reparto';
import { pesosTras } from './pesos';
import { Card, ConfirmDelete, EmptyState, Grid, IconButton, Segmented } from '../../../../components/standard';
import './estrategias.css';

const SUGERIDAS = ['Ultra cualificado', 'Medio cualificado', 'General'];
const QUE_HACE = {
    llenar: 'Todos los leads van al primero hasta llenar sus próximos 7 días; después, al segundo.',
    horario: 'El lead ve los horarios de todos. Si dos están libres a la misma hora, va al primero de la lista.',
    repartir: 'Cada closer recibe su porcentaje de las agendas.',
};

// Lo que le falta a un closer de Team para recibir agendas. Calendar y WhatsApp salen de su cuenta
// de la app (por email); en modo local no se saben y no llevan chip.
function listoDe(p, usuarios) {
    const u = usuarios && usuarios.find(x => x.email && x.email.toLowerCase() === (p.email || '').toLowerCase());
    const sabe = Array.isArray(usuarios) && usuarios.length > 0;
    return {
        id: p.id, nombre: p.nombre, extra: 'Top ' + p.nivel, horarios: horasSemana(p) > 0,
        calendar: sabe ? !!(u && u.calendar) : undefined, whatsapp: sabe ? !!(u && u.whatsapp) : undefined,
    };
}

export function crearGrupo(d, nombre) {
    nombre = String(nombre || '').replace(/\s+/g, ' ').trim();
    if (!nombre) return 'Escribí un nombre.';
    almacen.crear('grupos', { nombre, estrategia: /medio|general/i.test(nombre) ? 'repartir' : 'llenar', miembros: [], orden: maxOrden(d, 'grupos') + 1 });
    return '';
}

// Al borrar una prioridad, las reglas de los formularios que la usaban quedan sin destino.
function borrarGrupo(g) {
    almacen.getState().d.formularios.forEach(f => {
        const usa = f.reglas.some(r => r.grupo === g.id) || f.resto === g.id;
        if (!usa) return;
        almacen.editar('formularios', f.id, {
            reglas: f.reglas.map(r => (r.grupo === g.id ? { ...r, grupo: '' } : r)),
            resto: f.resto === g.id ? '' : f.resto,
        });
    });
    almacen.flush();
    almacen.borrar('grupos', g.id);
    toast(g.nombre + ' eliminada');
}

const SinHorario = ({ p }) => (horasSemana(p) ? null : (
    <span className="pm-aviso" role="img" aria-label="Sin horario" data-tip="Sin horario|No recibe leads hasta que cargue horario."><Icono n="alerta" s={14} /></span>
));

function Miembro({ p, j, solo, ordenable, onQuitar }) {
    const { d } = useDatos();
    return (
        <div data-item={p.id} className={'pm' + ordenable.claseItem(p.id)} style={{ '--c': colorVar(p.color) }}>
            {!solo && <button type="button" className="grip pm-grip" {...ordenable.grip(p.id, 'Mover ' + p.nombre)}><Icono n="grip" /></button>}
            <span className="pm-av"><Avatar p={p} clase="avatar--sm" />{!solo && <i className="pm-num num">{j + 1}</i>}</span>
            <span className="pm-txt"><b className="trunc">{p.nombre}</b>{esCloser(d, p) && <Nivel n={p.nivel} />}</span>
            <SinHorario p={p} />
            <button type="button" className="pm-x" aria-label={'Quitar a ' + p.nombre} onClick={() => onQuitar(p.id)}><Icono n="x" s={13} /></button>
        </div>
    );
}

function Prioridad({ g, i, ordenable, usuarios }) {
    const { d } = useDatos();
    const { lectura } = usePermisos();
    const [borrando, setBorrando] = useState(false);
    const ms = g.miembros.map(id => d.personas.find(p => p.id === id)).filter(Boolean);
    const libres = closers(d).filter(p => !g.miembros.includes(p.id)), pc = colorNivel(i + 1);
    const reordenar = useCallback((ids) => almacen.editar('grupos', g.id, { miembros: ids }, true), [g.id]);
    const { contenedor: omCont, ...om } = useOrdenable(ms.map(p => p.id), reordenar, { horizontal: true });
    const conBarra = g.estrategia === 'repartir' && ms.length > 1;
    const cambiarMiembros = (ids) => almacen.editar('grupos', g.id, { miembros: ids, pesos: pesosTras(g, ids) }, true);
    const quitar = (id) => cambiarMiembros(g.miembros.filter(x => x !== id));
    const aviso = avisoPrioridad(d, g), nForms = d.formularios.filter(f => f.resto === g.id || f.reglas.some(r => r.grupo === g.id)).length;
    const msOrden = om.lista.map(id => ms.find(p => p.id === id)).filter(Boolean);

    return (
        <Card as="article" data-item={g.id} className={'pr' + ordenable.claseItem(g.id)} style={{ '--pc': pc }}
            aura={i ? ['var(--brand-primary)', 'var(--brand-navy)', pc, 'var(--brand-navy)'] : HUMO_MARCA} soft={!!i}>
            <div className="pr-orden"><span className="pr-n num">{i + 1}</span></div>
            <div className="pr-cab">
                <label className="sr" htmlFor={'gn-' + g.id}>Nombre de la estrategia</label>
                <CampoNombre className="pr-nom" id={'gn-' + g.id} maxLength={60} valor={g.nombre} onGuardar={v => almacen.editar('grupos', g.id, { nombre: v })} />
                <Segmented radio size="sm" className="pr-est" label="Cómo reparte" value={g.estrategia}
                    onChange={k => almacen.editar('grupos', g.id, { estrategia: k }, true)}
                    options={Object.keys(ESTRATEGIAS).map(k => ({ value: k, label: ESTRATEGIAS[k], icon: <Icono n={ICO_EST[k]} s={14} />, props: { style: { '--ec': COLOR_EST[k] }, 'data-tip': ESTRATEGIAS[k] + '|' + QUE_HACE[k] } }))} />
                <Ayuda de={ESTRATEGIAS[g.estrategia]}>{textoEstrategia(d, g)}</Ayuda>
                <button type="button" className="grip" {...ordenable.grip(g.id, 'Mover estrategia ' + g.nombre)}><Icono n="grip" /></button>
                <IconButton label={'Eliminar estrategia ' + g.nombre} icon={<Icono n="basura" s={15} />} size="sm" danger onClick={() => setBorrando(true)} />
            </div>
            <div className="pr-cuerpo">
                <GlifoEstrategia k={g.estrategia} colores={ms.map(p => colorVar(p.color))} />
                {conBarra ? <Reparto g={g} ms={ms} lectura={lectura} onQuitar={quitar} aviso={p => <SinHorario p={p} />} /> : (
                    <div className="pr-flujo lista--h" ref={omCont}>
                        {msOrden.map((p, j) => <Miembro key={p.id} p={p} j={j} solo={ms.length < 2} ordenable={om} onQuitar={quitar} />)}
                    </div>
                )}
                {libres.length > 0 && !lectura && (
                    <div className={'pm-sumar' + (ms.length ? ' pm-sumar--otro' : '')} data-tip={ms.length ? 'Sumar closer' : undefined}>
                        <ElegirCloser opciones={libres.map(p => listoDe(p, usuarios))} onElegir={v => cambiarMiembros(g.miembros.concat([v]))} />
                    </div>
                )}
                <div className="pr-reglas"><MinimoDiario g={g} /><Respaldo g={g} /></div>
            </div>
            {aviso && <p className="pr-aviso"><Icono n="alerta" s={14} />{aviso}</p>}
            {borrando && (
                <ConfirmDelete className="pr-borrar" name={g.nombre} detail={nForms ? (nForms > 1 ? 'La usan ' + nForms + ' formularios: sus reglas quedan' : 'La usa 1 formulario: su regla queda') + ' sin destino.' : null}
                    icon={<Icono n="basura" />} onCancel={() => setBorrando(false)} onConfirm={() => borrarGrupo(g)} />
            )}
        </Card>
    );
}

export default function Grupos() {
    const { d } = useDatos();
    const { lectura } = usePermisos();
    const usuarios = useUsuariosReales(!lectura);
    const gs = ord(d, 'grupos');
    const reordenar = useCallback((ids) => {
        ids.forEach((id, i) => almacen.editar('grupos', id, { orden: i + 1 }));
        almacen.flush();
    }, []);
    const { contenedor: ordenCont, ...orden } = useOrdenable(gs.map(g => g.id), reordenar);

    // Crear va en la fila del título (Team.jsx); acá, solo con la lista vacía.
    if (!gs.length) {
        return lectura ? <EmptyState>Todavía no hay estrategias.</EmptyState> : (
            <Compo tit="Nueva estrategia" soloTit="Creá tus estrategias" ph="Nombre, ej. Ultra cualificado" onCrear={v => crearGrupo(d, v)}
                sug={(
                    <div className="compo-sug">
                        <span className="t-rotulo">Rápido</span>
                        {SUGERIDAS.map(n => <button key={n} type="button" className="sug" onClick={() => crearGrupo(d, n)}><Icono n="plus" />{n}</button>)}
                    </div>
                )} />
        );
    }
    return (
        <Grid variant="list" ref={ordenCont}>
            {orden.lista.map(id => gs.find(g => g.id === id)).filter(Boolean).map((g, i) => (
                <Fragment key={g.id}>
                    <Prioridad g={g} i={i} ordenable={orden} usuarios={usuarios} />
                    {i < gs.length - 1 && <p className="pr-sigue" style={{ '--pc': colorNivel(i + 1) }}><Icono n="baja" s={14} />Si nadie tiene lugar</p>}
                </Fragment>
            ))}
        </Grid>
    );
}
