// El equipo del link: closers y triage, la sesión y el margen de cada uno y los cupos que le quedan en cada día
// que el link ofrece. Tocar un número abre esos horarios; el total, los de todos los días.

import { Fragment, useMemo, useState } from 'react';
import { TZ_DEF } from '../../core/catalogos';
import { esTriage } from '../../core/datos';
import { claveDia, fechaClave, gmtTxt, horaTxt } from '../../core/tiempo';
import { almacen, useDatos } from '../../data/hooks';
import { Avatar, Icono } from '../../ui/base';
import { CampoMinutos, conSesion, textoSesion } from '../team/Sesiones';
import { agendasDeVista, googleDeOcupacion, useAhora, useOcupacionGoogle, useZonaVista } from '../team/semana';
import { cuposDe, diasDelLink, equipoDelLink, impedimento } from './cupos';
import { IconButton } from '../../../../components/standard';

const DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const TODOS = '*';
const TIP = {
    'No recibe': 'No recibe de este link|No está en la segmentación del formulario.',
    'Sin horario': 'Sin horario|Se carga en Equipo.',
    'Sin conectar': 'Sin conectar|Le falta el Google Calendar o el WhatsApp.',
};

function Sesion({ x, idBase }) {
    const { p, s } = x, propia = (p.sesiones || {})[s.id], prop = { duracion: s.duracion, margen: s.margen || 0 };
    const guardar = v => almacen.editar('personas', p.id, { sesiones: conSesion(p.sesiones, s.id, v) }, true);
    const set = (campo, v) => guardar({ ...(propia || {}), [campo]: v });
    const de = k => (propia && propia[k] != null ? propia[k] : prop[k]);
    return (
        <div className="evq-s">
            <CampoMinutos id={idBase + '-dur'} label={'Sesión de ' + p.nombre} valor={de('duracion')} onCambio={v => set('duracion', v)} />
            <CampoMinutos margen id={idBase + '-mar'} label={'Margen de ' + p.nombre} valor={de('margen')} onCambio={v => set('margen', v)} />
            {propia && <IconButton size="sm" label={'Volver a la propuesta: ' + textoSesion(prop.duracion, prop.margen)} data-tip={'Volver a la propuesta|' + textoSesion(prop.duracion, prop.margen)}
                icon={<Icono n="volver" s={14} />} onClick={() => guardar(null)} />}
        </div>
    );
}

// Un día: los cupos libres y cuánto de su día queda. Sin horario ese día, un punto.
function Celda({ x, dia, abierta, onClick, quien, i }) {
    const n = x ? x.libres.length : 0;
    if (!x || !x.cupo) return <span className="evq-c evq-c--no" data-dia={dia}><i aria-label="No atiende" /></span>;
    return (
        <button type="button" data-nav="" className={'evq-c' + (n ? '' : ' evq-c--lleno')} data-dia={dia} aria-expanded={n ? abierta : undefined} disabled={!n}
            style={{ '--v': n / x.cupo, '--d': i * 45 + 'ms' }} aria-label={quien + ', ' + dia + ': ' + n + ' de ' + x.cupo + ' libres'} data-tip={n ? undefined : 'Lleno'} onClick={onClick}>
            <b className="num">{n}</b><span aria-hidden="true"><i /></span>
        </button>
    );
}

// Los horarios libres, por día. En «Todos», cada hora con quiénes la tienen.
function Horas({ dias, tz, slotsDe, conQuien }) {
    return (
        <div className="evq-horas">
            {dias.map(x => ({ x, ss: slotsDe(x.clave) })).filter(o => o.ss.length).map(({ x, ss }) => (
                <div key={x.clave}>
                    <b>{fechaClave(x.clave)}</b>
                    <span>{ss.map((s, i) => (
                        <em key={s.t} className="num" style={{ '--d': Math.min(i, 16) * 18 + 'ms' }}>{horaTxt(s.t, tz)}{conQuien && s.ps.map(p => <Avatar key={p.id} p={p} clase="avatar--xs" />)}</em>
                    ))}</span>
                </div>
            ))}
        </div>
    );
}

export default function Equipo({ e, editable }) {
    const { d, reservas, elegibles } = useDatos();
    const ahora = useAhora(), tz = useZonaVista() || TZ_DEF;
    const [abierto, setAbierto] = useState(null);   // {q, k}: quién (o '*') y qué día (null: todos)
    const { dias, desde, hasta } = useMemo(() => diasDelLink(e, tz, ahora), [e, tz, ahora]);
    const google = useOcupacionGoogle(desde, hasta, dias.length > 0);
    const filas = useMemo(() => {
        const ocupan = agendasDeVista(reservas, google).ocupan, gDe = googleDeOcupacion(google);
        return equipoDelLink(d, e).map(x => {
            const no = impedimento(x, elegibles), g = gDe(x.p.id);
            return { ...x, id: x.p.id + '/' + x.s.id, no, sinLeer: !no && (google === 'error' || (!!g && g.estado === 'error')),
                cupos: no ? {} : cuposDe({ p: x.p, s: x.s, e, tz, ahora, hasta, reservas: ocupan(x.p.id), google: g }) };
        });
    }, [d, e, elegibles, reservas, google, tz, ahora, hasta]);
    if (!filas.length) return <p className="t-sm mut">Sumá closers en Equipo.</p>;

    const activas = filas.filter(f => !f.no), cargando = google == null && dias.length > 0;
    const libresDe = (f, k) => (f.cupos[k] ? f.cupos[k].libres : []);
    const totalDe = f => dias.reduce((n, x) => n + libresDe(f, x.clave).length, 0);
    // Cada hora una sola vez, con quiénes la tienen.
    const deTodos = k => {
        const m = new Map();
        activas.forEach(f => libresDe(f, k).forEach(t => m.set(t, [...(m.get(t) || []), f.p])));
        return [...m].sort((a, b) => a[0] - b[0]).map(([t, ps]) => ({ t, ps }));
    };
    const cupoTodos = k => ({ libres: activas.flatMap(f => libresDe(f, k)), cupo: activas.reduce((n, f) => n + (f.cupos[k] ? f.cupos[k].cupo : 0), 0) });
    const tocar = (q, k) => setAbierto(a => (a && a.q === q && a.k === k ? null : { q, k }));
    const esta = (q, k) => !!abierto && abierto.q === q && abierto.k === k;
    const nombreDia = (x) => DOW[x.dow] + ' ' + x.d;

    const linea = (q, nombre, cupos, total) => (
        <div className={'evq-d' + (cargando ? ' evq-d--carga' : '')} aria-busy={cargando}>
            {dias.map((x, i) => (cargando ? <span key={x.clave} className="evq-c evq-c--no" data-dia={nombreDia(x)}><i /></span>
                : <Celda key={x.clave} x={cupos(x.clave)} dia={nombreDia(x)} i={i} quien={nombre} abierta={esta(q, x.clave)} onClick={() => tocar(q, x.clave)} />))}
            <button type="button" data-nav="" className="evq-t num" disabled={cargando || !total} aria-expanded={esta(q, null)} aria-label={'Todos los horarios de ' + nombre} onClick={() => tocar(q, null)}>
                {cargando ? '…' : total}<Icono n="chevron-down" s={13} />
            </button>
        </div>
    );
    const detalle = (q, slotsDe, conQuien) => abierto && abierto.q === q && !cargando && (
        <Horas key={q + abierto.k} dias={dias.filter(x => abierto.k == null || x.clave === abierto.k)} tz={tz} slotsDe={slotsDe} conQuien={conQuien} />
    );
    return (
        <div className={'evq' + (editable ? '' : ' evq--fija')} style={{ '--n': dias.length }}>
            <div className="evq-f evq-f--cab" aria-hidden="true">
                <span />{editable && <span className="evq-s"><span>Sesión</span><span>Margen</span></span>}
                <span className="evq-d">{dias.map((x, i) => <span key={x.clave}>{i === 0 && x.clave === claveDia(ahora, tz) ? 'Hoy' : nombreDia(x)}</span>)}<span data-tip={'Tu hora|' + gmtTxt(tz)}>Libres</span></span>
            </div>
            {filas.map(f => (
                <Fragment key={f.id}>
                    <div className={'evq-f' + (f.no ? ' evq-f--no' : '')}>
                        <span className="evq-q"><Avatar p={f.p} clase="avatar--sm" /><span><b className="trunc">{f.p.nombre}</b><em className={esTriage(d, f.p) ? 'evq-tr' : undefined}>{esTriage(d, f.p) ? 'Triage' : 'Closer'}</em></span>
                            {f.sinLeer && <i className="evq-ojo" data-tip="No se pudo leer su Google Calendar|Puede tener menos lugar."><Icono n="alerta" s={15} /></i>}</span>
                        {editable && (f.no === 'No recibe' ? <span /> : <Sesion x={f} idBase={'evq-' + f.p.id + '-' + f.s.id} />)}
                        {f.no ? <span className="evq-nada" data-tip={TIP[f.no]}>{f.no}</span> : linea(f.id, f.p.nombre, k => f.cupos[k], totalDe(f))}
                    </div>
                    {detalle(f.id, k => libresDe(f, k).map(t => ({ t })), false)}
                </Fragment>
            ))}
            {activas.length > 1 && (
                <>
                    <div className="evq-f evq-f--todos">
                        <span className="evq-q"><span className="evq-ico"><Icono n="users" s={16} /></span><span><b>Todos</b></span></span>
                        {editable && <span />}
                        {linea(TODOS, 'todo el equipo', cupoTodos, activas.reduce((n, f) => n + totalDe(f), 0))}
                    </div>
                    {detalle(TODOS, deTodos, true)}
                </>
            )}
            {!dias.length && <p className="t-sm mut">Las fechas de reserva ya pasaron.</p>}
        </div>
    );
}
