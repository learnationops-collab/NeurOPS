// Las dos reglas de una estrategia que apuntan a personas (closers o triage): el mínimo diario y el respaldo. Mismo dibujo: qué es
// (con su «?»), quiénes están, con su foto, y sumar otro.

import { atienden, esTriage } from '../../core/datos';
import { almacen, useDatos, usePermisos } from '../../data/hooks';
import { Avatar, Icono } from '../../ui/base';
import Ayuda from '../../ui/Ayuda';
import AvisoRecibe from './AvisoRecibe';
import { Select, Stepper } from '../../../../components/standard';

function ReglaCloser({ nombre, icono, ayuda, ps, ops, onSumar, onQuitar, children }) {
    const { d } = useDatos();
    const { lectura } = usePermisos();
    const elegidos = ps.map(id => d.personas.find(p => p.id === id)).filter(Boolean);
    if (lectura && !ps.length) return null;
    return (
        <div className={'rg' + (ps.length ? ' rg--on' : '')}>
            <span className="rg-tit"><Icono n={icono} s={13} />{nombre}<Ayuda de={nombre}>{ayuda}</Ayuda></span>
            <div className="rg-que">
                {elegidos.map(p => (
                    <span key={p.id} className="rg-p" title={p.nombre}>
                        <Avatar p={p} clase="avatar--xs" />
                        {elegidos.length === 1 && <b className="trunc">{p.nombre.split(' ')[0]}</b>}
                        <AvisoRecibe p={p} s={13} />
                        {!lectura && <button type="button" aria-label={'Quitar a ' + p.nombre + ' de ' + nombre} onClick={() => onQuitar(p.id)}><Icono n="x" s={11} /></button>}
                    </span>
                ))}
                {!lectura && ops.length > 0 && (
                    <Select size="sm" className={'rg-sumar' + (elegidos.length ? ' rg-sumar--otro' : '')} label={'Sumar closer a ' + nombre} value=""
                        options={[{ value: '', label: elegidos.length ? 'Sumar otro' : 'Nadie', icon: elegidos.length ? <Icono n="plus" s={13} /> : undefined },
                            ...ops.map(p => ({ value: p.id, label: p.nombre + (esTriage(d, p) ? ' · Triage' : ''), icon: <Avatar p={p} clase="avatar--xs" /> }))]}
                        onChange={v => v && onSumar(v)} />
                )}
                {!elegidos.length && !ops.length && <span className="rg-nadie">Ya están todos</span>}
                {elegidos.length > 0 && children}
            </div>
        </div>
    );
}

// Los días en que uno de esos closers tiene menos de n agendas, también recibe los leads de esta estrategia, con el
// evento que abrió el lead (ADR-W198).
export function MinimoDiario({ g }) {
    const { d } = useDatos();
    const { lectura } = usePermisos();
    const m = g.minimo || {}, ps = m.ps || [], n = m.n || 5;
    const guardar = (cambio) => {
        const v = { ps, n, ...cambio };
        almacen.editar('grupos', g.id, { minimo: v.ps.length ? v : {} }, true);
    };
    return (
        <ReglaCloser nombre="Mínimo diario" icono="sube" ps={ps} ops={atienden(d).filter(p => !ps.includes(p.id))}
            ayuda="Si ese día tiene menos agendas que el mínimo, también recibe los leads de esta estrategia hasta llegar."
            onSumar={v => guardar({ ps: ps.concat([v]) })} onQuitar={id => guardar({ ps: ps.filter(x => x !== id) })}>
            <span className="rg-n"><Stepper value={n} min={1} max={50} disabled={lectura} label={'Agendas por día de ' + g.nombre} onChange={x => guardar({ n: x })} />por día</span>
        </ReglaCloser>
    );
}

// Closers cuyos horarios el lead ve recién cuando toca «Ningún horario me sirve» en el calendario, o si la
// estrategia no tiene ninguno (ADR-W370). Las agendas que toma desde ahí son de ellos.
export function Respaldo({ g }) {
    const { d } = useDatos();
    const ps = (g.respaldo && g.respaldo.ps) || [];
    const guardar = (nuevos) => almacen.editar('grupos', g.id, { respaldo: nuevos.length ? { ps: nuevos } : {} }, true);
    return (
        <ReglaCloser nombre="Respaldo" icono="capas" ps={ps} ops={atienden(d).filter(p => !ps.includes(p.id) && !g.miembros.includes(p.id))}
            ayuda="Sus horarios aparecen si el lead toca «Ningún horario me sirve» o si no queda ninguno. Si no tiene lugar esos días, se abren los siguientes, hasta 14. Esas agendas son suyas. Sin respaldo, el lead escribe cuándo puede."
            onSumar={v => guardar(ps.concat([v]))} onQuitar={id => guardar(ps.filter(x => x !== id))} />
    );
}
