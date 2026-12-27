// Agendas: la lista de todas, la más nueva arriba. Entra sola cuando alguien agenda (la fila nueva brilla).
// «Nuevas» son las que cuenta Stats; «Todas» suma las que carga el equipo (segunda llamada, pase de triage,
// otra a mano). Buscar y cuáles van en la fila del título; todos los filtros, en una sola fila. Se ordena por
// cualquier columna y tocar una fila abre la ficha del lead.

import { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HUMO_MARCA, Icono } from '../../ui/base';
import { Button, EmptyState, HeaderActions, IconButton, InputGroup, Segmented, Select } from '../../../../components/standard';
import { useDatos, usePermisos } from '../../data/hooks';
import { buscar } from '../../core/datos';
import { useAhora } from '../team/semana';
import Barra from '../stats/Barra';
import { enProcedencia, nombreSegmento, SEGMENTOS, SESIONES, segmentoDe } from '../stats/clasificar';
import { useEnVivo, useFiltros } from '../stats/filtros';
import { useLeads } from '../stats/leads';
import { rangoDe } from '../stats/periodo';
import { estadoDe, estadoFijo, estadosDe } from './estados';
import Fila from './Fila';
import '../stats/stats.css';
import './agendas.css';

const FichaLeadModal = lazy(() => import('../../../../components/ficha/FichaLeadModal'));

const TANDA = 60;
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Los anchos son fijos (agendas.css): ordenar o filtrar cambia las filas, nunca las columnas.
const COLUMNAS = [
    ['seg', 'Seg', 'Segmento'], ['nombre', 'Lead'], ['persona', 'Con quién'], ['proc', 'Procedencia'], ['t', 'Agendó'], ['inicio', 'Sesión'], ['estado', 'Estado'],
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
        const enEstado = l => !lista.estado || estadoDe(l, ahora).k === lista.estado;
        const n0 = nuevas.filter(pasa), o0 = otras.filter(pasa), n = n0.filter(enEstado), o = o0.filter(enEstado);
        const valor = {
            nombre: l => plano(l.nombre), seg: l => SEGMENTOS.indexOf(segmentoDe(l)) + 1 || 9, persona: l => plano((buscar(d, 'personas', l.closer) || {}).nombre),
            proc: l => plano(l.proc.g + ' ' + l.proc.hijo), t: l => l.t, inicio: l => l.inicio || 0, estado: l => estadoDe(l, ahora).o,
        }[lista.orden];
        const filas = (lista.cuales === 'todas' ? n.concat(o) : n).sort((a, b) => { const x = valor(a), y = valor(b); return (x < y ? -1 : x > y ? 1 : a.t - b.t) * (lista.asc ? 1 : -1); });
        return { filas, nNuevas: n.length, nTodas: n.length + o.length, opciones: todas, estados: estadosDe(lista.cuales === 'todas' ? n0.concat(o0) : n0, ahora) };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [leads, otras, d, ahora, cm, st.periodo, st.desde, st.hasta, st.proc, st.closer, lista.q, lista.seg, lista.sesion, lista.estado, lista.cuales, lista.orden, lista.asc]);

    if (!calc) {
        return (
            <EmptyState icon={<span className="icono-m"><Icono n="calendar" s={19} /></span>} title={error ? 'No se pudieron traer las agendas' : 'Cargando agendas…'}>
                {error && 'Revisá la conexión y volvé a entrar.'}
            </EmptyState>
        );
    }
    const { filas, nNuevas, nTodas, opciones, estados } = calc;
    // El estado elegido sigue en la lista aunque ahora no haya ninguna.
    if (lista.estado && !estados.some(e => e.k === lista.estado)) estados.push({ ...estadoFijo(lista.estado), v: 0 });
    const ordenar = (k) => setLista(lista.orden === k ? { asc: !lista.asc } : { orden: k, asc: k !== 't' && k !== 'inicio' });
    const filtrado = lista.q || lista.seg || lista.sesion || lista.estado || st.proc || st.closer;
    const limpiar = () => { setLista({ q: '', seg: '', sesion: '', estado: '' }); setEst({ proc: '', closer: '' }); };

    return (
        <>
            <HeaderActions>
                <div className="barra">
                    {ejemplo && <span className="aviso-ej"><Icono n="alerta" />Datos de ejemplo</span>}
                    {filtrado && <IconButton data-nav="" label="Limpiar filtros" data-tip="Limpiar filtros" icon={<Icono n="x" s={16} />} onClick={limpiar} />}
                    <InputGroup prefix={<Icono n="lupa" />} className="ag-q">
                        <input type="search" data-nav="" placeholder="Buscar…" aria-label="Buscar en las agendas" autoComplete="off" spellCheck={false} value={lista.q} onChange={e => { setLista({ q: e.target.value }); setCuantas(TANDA); }} />
                    </InputGroup>
                    <Segmented label="Cuáles" itemProps={{ 'data-nav': '' }} value={lista.cuales} onChange={v => setLista({ cuales: v })}
                        options={[{ value: 'nuevas', label: 'Nuevas', count: nNuevas }, { value: 'todas', label: 'Todas', count: nTodas }]} />
                </div>
            </HeaderActions>
            <Barra corta d={d} st={st} setEst={setEst} agendas={opciones} cm={cm} despues={(
                <>
                    <Select data-nav="" label="Segmento" value={lista.seg} onChange={v => setLista({ seg: v })}
                        options={[{ value: '', label: 'Todos los segmentos', short: 'Segmento' }, ...SEGMENTOS.map(s => ({ value: s.k, label: nombreSegmento(s.k), icon: <span className="seg-letra seg-letra--xs" style={{ '--c': s.c }}>{s.letra}</span> })), { value: 'sin', label: 'Sin segmento' }]} />
                    <Select data-nav="" label="Sesión" value={lista.sesion} onChange={v => setLista({ sesion: v })}
                        options={[{ value: '', label: 'Closing y triage', short: 'Sesión' }, ...Object.keys(SESIONES).map(k => ({ value: k, label: SESIONES[k].n, icon: <i className="ag-tc" style={{ '--c': SESIONES[k].c }}>{SESIONES[k].n[0]}</i> }))]} />
                    <Select data-nav="" label="Estado" value={lista.estado} onChange={v => setLista({ estado: v })}
                        options={[{ value: '', label: 'Todos los estados', short: 'Estado' }, ...estados.map(e => ({ value: e.k, label: e.n, meta: e.v, icon: <Icono n={e.i} s={15} />, iconColor: e.c }))]} />
                </>
            )} />
            {!filas.length ? (
                <EmptyState aura={HUMO_MARCA} icon={<span className="icono-m"><Icono n="calendar" s={19} /></span>} title="Ninguna agenda en este período" />
            ) : (
                <div className="ag-caja" ref={caja}>
                    <table className="ag-tabla">
                        <thead>
                            <tr>{COLUMNAS.map(([k, n, largo]) => (
                                <th key={k} scope="col" className={'ag-c-' + k} aria-sort={lista.orden === k ? (lista.asc ? 'ascending' : 'descending') : 'none'}>
                                    <button type="button" data-nav="" aria-label={largo} data-tip={largo} onClick={() => ordenar(k)}>{n}<Icono n={lista.orden === k && lista.asc ? 'chevron-up' : 'chevron-down'} s={13} /></button>
                                </th>
                            ))}</tr>
                        </thead>
                        <tbody>
                            {filas.slice(0, cuantas).map((l, i) => (
                                <Fila key={l.id} l={l} p={buscar(d, 'personas', l.closer)} i={i} ahora={ahora} nueva={l.t > entrada - 60000} onAbrir={ejemplo ? undefined : () => setFicha(l.id)} />
                            ))}
                        </tbody>
                    </table>
                    {filas.length > cuantas && <div className="ag-mas"><Button data-nav="" onClick={() => setCuantas(n => n + TANDA * 2)}>Ver más · quedan {filas.length - cuantas}</Button></div>}
                </div>
            )}
            {ficha != null && createPortal(<Suspense fallback={null}><FichaLeadModal appointmentId={ficha} onCerrar={() => setFicha(null)} /></Suspense>, document.body)}
        </>
    );
}
