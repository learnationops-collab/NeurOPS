// Agendas: la lista de todas, la más nueva arriba. Entra sola cuando alguien agenda (la fila nueva brilla).
// «Nuevas» son las que cuenta Stats; «Todas» suma las que carga el equipo (segunda llamada, pase de triage,
// otra a mano). Se ordena por cualquier columna y tocar una fila abre la ficha del lead.

import { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Avatar, HUMO_MARCA, Icono } from '../../ui/base';
import { Button, EmptyState, HeaderActions, InputGroup, Segmented, Select } from '../../../../components/standard';
import { useDatos, usePermisos } from '../../data/hooks';
import { buscar } from '../../core/datos';
import { useAhora } from '../team/semana';
import Barra from '../stats/Barra';
import { enProcedencia, nombreSegmento, SEGMENTOS, SESIONES, segmentoDe } from '../stats/clasificar';
import { useEnVivo, useFiltros } from '../stats/filtros';
import { useLeads } from '../stats/leads';
import { diaHora, rangoDe } from '../stats/periodo';
import '../stats/stats.css';

const FichaLeadModal = lazy(() => import('../../../../components/ficha/FichaLeadModal'));

const VIA = { segunda: '2ª llamada', pase: 'Pasó de triage', adicional: 'Adicional', manual: 'La cargó el equipo' };
const TANDA = 60;
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Sin acción pendiente que mostrar, una agenda futura está «Agendada» y una que ya fue, «Pasó».
function estadoDe(l, ahora) {
    if (l.estado === 'cancelada') return { n: 'Cancelada', c: 'var(--error)', o: 3 };
    if (l.inicio != null && l.inicio < ahora) return { n: 'Pasó', c: 'var(--idle)', o: 2 };
    if (l.estado === 'reagendada') return { n: 'Reagendada', c: 'var(--warning)', o: 1 };
    return { n: 'Agendada', c: 'var(--success)', o: 0 };
}
function hace(t, ahora) {
    const m = Math.max(0, Math.round((ahora - t) / 60000));
    return m < 1 ? 'recién' : m < 60 ? 'hace ' + m + ' min' : m < 1440 && new Date(t).getDate() === new Date(ahora).getDate() ? 'hace ' + Math.floor(m / 60) + ' h' : '';
}

const COLUMNAS = [
    ['nombre', 'Lead'], ['seg', 'Segmento'], ['persona', 'Con quién'], ['proc', 'Procedencia'], ['t', 'Agendó'], ['inicio', 'Sesión'], ['estado', 'Estado'],
];

export default function Agendas() {
    const { d } = useDatos();
    const { modoCloser: cm } = usePermisos();
    const { st, setEst, lista, setLista } = useFiltros();
    const { leads, otras, ejemplo, error } = useLeads();
    const [ficha, setFicha] = useState(null);
    const [cuantas, setCuantas] = useState(TANDA);
    const [entrada] = useState(() => Date.now());
    const caja = useRef(null);
    const ahora = useAhora();
    useEnVivo();

    const calc = useMemo(() => {
        if (!leads) return null;
        const nuevas = leads.filter(l => l.agenda), todas = nuevas.concat(otras);
        const reloj = Math.max(ahora, ...todas.map(l => l.t)), r = rangoDe(st, reloj), q = plano(lista.q.trim());
        const pasa = l => l.t >= r.desde && l.t <= r.hasta && (cm ? l.closer === cm.id : !st.closer || l.closer === st.closer) && enProcedencia(st.proc, l)
            && (!lista.seg || segmentoDe(l).k === lista.seg) && (!lista.sesion || l.sesion === lista.sesion)
            && (!q || plano([l.nombre, (buscar(d, 'personas', l.closer) || {}).nombre, l.setter, l.proc.g, l.proc.hijo].join(' ')).includes(q));
        const n = nuevas.filter(pasa), o = otras.filter(pasa);
        const valor = {
            nombre: l => plano(l.nombre), seg: l => SEGMENTOS.indexOf(segmentoDe(l)) + 1 || 9, persona: l => plano((buscar(d, 'personas', l.closer) || {}).nombre),
            proc: l => plano(l.proc.g + ' ' + l.proc.hijo), t: l => l.t, inicio: l => l.inicio || 0, estado: l => estadoDe(l, ahora).o,
        }[lista.orden];
        const filas = (lista.cuales === 'todas' ? n.concat(o) : n).sort((a, b) => { const x = valor(a), y = valor(b); return (x < y ? -1 : x > y ? 1 : a.t - b.t) * (lista.asc ? 1 : -1); });
        return { filas, nNuevas: n.length, nTodas: n.length + o.length, opciones: todas };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [leads, otras, d, ahora, cm, st.periodo, st.desde, st.hasta, st.proc, st.closer, lista.q, lista.seg, lista.sesion, lista.cuales, lista.orden, lista.asc]);

    if (!calc) {
        return (
            <EmptyState icon={<span className="icono-m"><Icono n="calendar" s={19} /></span>} title={error ? 'No se pudieron traer las agendas' : 'Cargando agendas…'}>
                {error && 'Revisá la conexión y volvé a entrar.'}
            </EmptyState>
        );
    }
    const { filas, nNuevas, nTodas, opciones } = calc;
    const ordenar = (k) => setLista(lista.orden === k ? { asc: !lista.asc } : { orden: k, asc: k !== 't' && k !== 'inicio' });
    const filtrado = lista.q || lista.seg || lista.sesion || st.proc || st.closer;
    const limpiar = () => { setLista({ q: '', seg: '', sesion: '' }); setEst({ proc: '', closer: '' }); };

    return (
        <>
            <HeaderActions>
                <div className="barra">
                    {ejemplo && <span className="aviso-ej"><Icono n="alerta" />Datos de ejemplo</span>}
                    <Segmented label="Cuáles" itemProps={{ 'data-nav': '' }} value={lista.cuales} onChange={v => setLista({ cuales: v })}
                        options={[{ value: 'nuevas', label: 'Nuevas', count: nNuevas }, { value: 'todas', label: 'Todas', count: nTodas }]} />
                </div>
            </HeaderActions>
            <Barra d={d} st={st} setEst={setEst} agendas={opciones} cm={cm} />
            <div className="ag-filtros">
                <InputGroup prefix={<Icono n="lupa" />} className="ag-q">
                    <input type="search" data-nav="" placeholder="Buscar" aria-label="Buscar en las agendas" value={lista.q} onChange={e => { setLista({ q: e.target.value }); setCuantas(TANDA); }} />
                </InputGroup>
                <Select data-nav="" label="Segmento" value={lista.seg} onChange={v => setLista({ seg: v })}
                    options={[{ value: '', label: 'Todos los segmentos' }, ...SEGMENTOS.map(s => ({ value: s.k, label: nombreSegmento(s.k), icon: <i className="ag-punto" style={{ background: s.c }} /> })), { value: 'sin', label: 'Sin segmento' }]} />
                <Select data-nav="" label="Sesión" value={lista.sesion} onChange={v => setLista({ sesion: v })}
                    options={[{ value: '', label: 'Closing y triage' }, ...Object.keys(SESIONES).map(k => ({ value: k, label: SESIONES[k].n, icon: <i className="ag-punto" style={{ background: SESIONES[k].c }} /> }))]} />
                {filtrado && <Button data-nav="" icon={<Icono n="x" />} onClick={limpiar}>Limpiar</Button>}
            </div>
            {!filas.length ? (
                <EmptyState aura={HUMO_MARCA} icon={<span className="icono-m"><Icono n="calendar" s={19} /></span>} title="Ninguna agenda en este período" />
            ) : (
                <div className="ag-caja" ref={caja}>
                    <table className="ag-tabla">
                        <thead>
                            <tr>{COLUMNAS.map(([k, n]) => (
                                <th key={k} scope="col" aria-sort={lista.orden === k ? (lista.asc ? 'ascending' : 'descending') : 'none'}>
                                    <button type="button" data-nav="" onClick={() => ordenar(k)}>{n}<Icono n={lista.orden === k && lista.asc ? 'chevron-up' : 'chevron-down'} s={13} /></button>
                                </th>
                            ))}</tr>
                        </thead>
                        <tbody>
                            {filas.slice(0, cuantas).map((l, i) => {
                                const p = buscar(d, 'personas', l.closer), s = segmentoDe(l), e = estadoDe(l, ahora), nueva = l.t > entrada - 60000, cuando = hace(l.t, ahora);
                                const abrir = ejemplo ? undefined : () => setFicha(l.id);
                                return (
                                    <tr key={l.id} className={nueva ? 'ag-nueva' : undefined} style={{ '--d': Math.min(i, 14) * 22 + 'ms' }} onClick={abrir}>
                                        <th scope="row"><button type="button" data-nav="" onClick={ev => { ev.stopPropagation(); if (abrir) abrir(); }}>{l.nombre || 'Lead'}</button>{l.via && <em>{VIA[l.via]}</em>}</th>
                                        <td data-l="Segmento"><span className={'seg-letra' + (s.k === 'Alfa' ? ' seg-letra--alfa' : '')} style={{ '--c': s.c }} data-tip={nombreSegmento(s.k)}>{s.letra}</span></td>
                                        <td data-l="Con quién"><span className="ag-quien">{p && <Avatar p={p} clase="avatar--sm" />}<span>{p ? p.nombre : 'Sin asignar'}<em style={{ color: SESIONES[l.sesion].c }}>{SESIONES[l.sesion].n}</em></span></span></td>
                                        <td data-l="Procedencia"><span className="ag-proc" style={{ '--c': l.proc.c }}><i /><span>{l.proc.g}{l.proc.hijo && l.proc.hijo !== 'Link general' && <em>{l.proc.hijo}</em>}</span></span></td>
                                        <td data-l="Agendó" className="num">{cuando || diaHora(l.t)}</td>
                                        <td data-l="Sesión" className="num ag-fuerte">{l.inicio != null ? diaHora(l.inicio) : '–'}</td>
                                        <td data-l="Estado"><span className="ag-estado" style={{ '--c': e.c }}><i />{e.n}</span></td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    {filas.length > cuantas && <div className="ag-mas"><Button data-nav="" onClick={() => setCuantas(n => n + TANDA * 2)}>Ver más · quedan {filas.length - cuantas}</Button></div>}
                </div>
            )}
            {ficha != null && createPortal(<Suspense fallback={null}><FichaLeadModal appointmentId={ficha} onCerrar={() => setFicha(null)} /></Suspense>, document.body)}
        </>
    );
}
