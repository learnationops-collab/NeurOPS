// La lista de un protocolo: los filtros en una sola fila, como en Agendas (en el teléfono, los de siempre y el resto
// en «Filtrar»), la tabla y, con filas tildadas, los pasos en lote. Entra mostrando solo lo pendiente.
import { useMemo, useState } from 'react';
import { ArrowDownUp, CheckCheck, Inbox, Layers, SearchX, StickyNote, UserMinus, UserPlus, X, Zap } from 'lucide-react';
import { Button, EmptyState, FilterGroup, FilterMenu, FilterOptions, IconButton, Select, BRAND_AURA } from '../../components/standard';
import Tabla from './Tabla';
import Periodo from './Periodo';
import { ACCIONES, COLUMNAS, PROTOCOLOS, accionesEnComun, agrupar, bajaPrimero, dimensionesDe, elegiblesDe, etapaDe, opcionesDe, ordenar, pasa } from './modelo';

const icono = (I, c) => <I size={14} style={c ? { color: c } : undefined} aria-hidden="true" />;
const etapasOp = (protocolo) => [{ value: 'toca', label: 'Pendientes', icon: icono(Zap, 'var(--brand-secondary)') }, { value: '', label: 'Todas las etapas', short: 'Etapa' },
    ...elegiblesDe(protocolo).map((id) => { const e = etapaDe(id); return { value: id, label: e.label, icon: icono(e.Icono, e.color) }; })];
const ETAPAS_OP = { cash: etapasOp('cash'), cuotas: etapasOp('cuotas') };
const CORTO = { segmento: ['Segmento', 'Todos los segmentos'], resultado: ['Qué pasó', 'Cualquier resultado'], inversion: ['Inversión', 'Cualquier inversión'], formacion: ['Formación', 'Cualquier formación'],
    pais: ['País', 'Todos los países'], atraso: ['Atraso', 'Cualquier atraso'], programa: ['Programa', 'Todos los programas'], asignado: ['Asignado', 'Todo el equipo'] };

export default function Bandeja({ protocolo, casos, vista, setVista, onLimpiar, periodo, onPeriodo, mias, equipo, onAsignar, abierto, onAbrir, onPaso, tope }) {
    const [elegidos, setElegidos] = useState(() => new Set());
    const [hechos, setHechos] = useState(() => new Set());
    const [seccion, setSeccion] = useState(null);
    const filtros = vista.filtros || {};
    const dims = useMemo(() => dimensionesDe(protocolo).filter((d) => CORTO[d.k] && !(mias && d.k === 'asignado')), [protocolo, mias]);
    const puestos = dims.filter((d) => filtros[d.k] != null);
    const opciones = useMemo(() => Object.fromEntries(dims.map((d) => [d.k, opcionesDe(casos, d.k)])), [casos, dims]);

    const filas = useMemo(() => ordenar(casos.filter((c) => pasa(c, vista)), vista.orden),
        [casos, vista.cuales, vista.etapa, vista.q, vista.filtros, vista.orden]); // eslint-disable-line react-hooks/exhaustive-deps
    const grupos = useMemo(() => agrupar(filas, vista.grupo), [filas, vista.grupo]);
    const tildados = useMemo(() => filas.filter((c) => elegidos.has(c.id)), [filas, elegidos]);
    const comunes = accionesEnComun(tildados, protocolo);
    const yo = equipo.find((p) => p.yo);

    const elegir = (cuales, v) => setElegidos((prev) => { const s = new Set(prev); cuales.forEach((c) => (v ? s.add(c.id) : s.delete(c.id))); return s; });
    const soltar = () => setElegidos(new Set());
    const ordenarPor = (k) => setVista({ orden: vista.orden.k === k ? { k, asc: !vista.orden.asc } : { k, asc: !bajaPrimero(k) } });
    const filtrar = (k, v) => setVista({ filtros: { ...filtros, [k]: v || null } });
    const elegirEtapa = (v) => setVista(v === 'toca' ? { etapa: '', cuales: 'toca' } : { etapa: v, cuales: 'todas' });
    const filtrado = !!(vista.q || vista.etapa || puestos.length);
    // Lo que se movió queda marcado un momento: si la fila sigue en la lista, se ve que cambió.
    const paso = async (cuales, clave, op) => {
        const ok = await onPaso(cuales, clave, op);
        if (!ok) return;
        const ids = cuales.map((c) => c.id);
        setElegidos((prev) => { const s = new Set(prev); ids.forEach((id) => s.delete(id)); return s; });
        setHechos(new Set(ids));
        setTimeout(() => setHechos((h) => (ids.some((id) => h.has(id)) ? new Set() : h)), 1800);
    };
    const abierta = dims.find((d) => d.k === seccion) || dims[0];

    return (
        <>
            <div className="est-barra est-barra--corta pt-filtros">
                {onPeriodo && <Periodo valor={periodo} onChange={onPeriodo} label="Última call" vacio="Última call" />}
                <Select label="Etapa" value={vista.etapa || (vista.cuales === 'toca' ? 'toca' : '')} onChange={elegirEtapa} options={ETAPAS_OP[protocolo]} />
                {dims.map((d) => (
                    <Select key={d.k} label={d.label} className="pt-no-tel" value={filtros[d.k] || ''} onChange={(v) => filtrar(d.k, v)}
                        options={[{ value: '', label: CORTO[d.k][1], short: CORTO[d.k][0] }, ...opciones[d.k].map((o) => ({ value: o.value, label: o.label, meta: o.count })),
                            ...(filtros[d.k] && !opciones[d.k].some((o) => o.value === filtros[d.k]) ? [{ value: filtros[d.k], label: filtros[d.k], meta: 0 }] : [])]} />
                ))}
                <Select label="Agrupar" value={vista.grupo} onChange={(v) => setVista({ grupo: v })}
                    options={[{ value: '', label: 'Sin agrupar', short: 'Agrupar', icon: icono(Layers) }, ...dimensionesDe(protocolo).map((d) => ({ value: d.k, label: 'Por ' + d.label.toLowerCase() }))]} />
                <Select label="Ordenar" className="pt-solo-tel" value={COLUMNAS[protocolo].some(([k]) => k === vista.orden.k) ? vista.orden.k : ''}
                    onChange={(k) => setVista({ orden: { k: k || 'proxima', asc: !bajaPrimero(k) } })}
                    options={[{ value: '', label: 'Lo que toca', short: 'Ordenar', icon: icono(ArrowDownUp) }, ...COLUMNAS[protocolo].map(([k, n]) => ({ value: k, label: n }))]} />
                <span className="pt-solo-tel">
                    <FilterMenu label="Filtrar" count={filas.length} active={puestos.length} section={abierta.k} onSection={setSeccion} onClear={() => setVista({ filtros: {} })}
                        summary={puestos.map((d) => ({ key: d.k, text: filtros[d.k], onRemove: () => filtrar(d.k, null) }))}
                        sections={dims.map((d) => ({ key: d.k, label: d.label, value: filtros[d.k] || '' }))}>
                        <FilterGroup title={abierta.label}>
                            <FilterOptions value={filtros[abierta.k] ?? null} onChange={(v) => filtrar(abierta.k, v)} options={opciones[abierta.k]} />
                        </FilterGroup>
                    </FilterMenu>
                </span>
                {filtrado && <IconButton label="Limpiar filtros" data-tip="Limpiar filtros" icon={<X size={16} aria-hidden="true" />} onClick={onLimpiar} />}
            </div>

            {tildados.length > 0 && (
                <div className="pt-lote" role="region" aria-label="Pasos para las elegidas">
                    <span className="pt-lote-n"><b className="num">{tildados.length}</b> {tildados.length === 1 ? 'elegida' : 'elegidas'}</span>
                    <div className="pt-lote-acc">
                        {comunes.map((clave) => {
                            const { Icono, label } = ACCIONES[clave];
                            return <Button key={clave} size="sm" icon={<Icono size={15} aria-hidden="true" />} onClick={() => paso(tildados, clave)}>{label}</Button>;
                        })}
                        {!comunes.length && <small>Etapas distintas: sin paso en común</small>}
                        <span className="pt-lote-ico">
                            {comunes.length > 0 && <IconButton size="sm" label="Marcar con nota" data-tip="Marcar con nota" icon={<StickyNote size={15} aria-hidden="true" />} onClick={() => paso(tildados, null, { conNota: true })} />}
                            {yo && tildados.some((c) => c.asignado_id !== yo.id) && <IconButton size="sm" label="Asignármelas" data-tip="Asignármelas|Pasan a tu lista." icon={<UserPlus size={15} aria-hidden="true" />} onClick={() => { onAsignar(tildados, yo.id); soltar(); }} />}
                            {yo && tildados.some((c) => c.asignado_id === yo.id) && <IconButton size="sm" label="Desasignármelas" data-tip="Desasignármelas|Quedan sin asignar." icon={<UserMinus size={15} aria-hidden="true" />} onClick={() => { onAsignar(tildados.filter((c) => c.asignado_id === yo.id), null); soltar(); }} />}
                        </span>
                    </div>
                    <IconButton size="sm" variant="ghost" label="Quitar la selección" data-tip="Quitar la selección" icon={<X size={15} aria-hidden="true" />} onClick={soltar} />
                </div>
            )}

            {!casos.length ? (
                <EmptyState aura={BRAND_AURA} icon={<span className="icono-m"><Inbox size={19} aria-hidden="true" /></span>} title={mias ? 'No tenés a nadie asignado' : 'La lista está vacía'}>
                    {mias ? 'Pasá a «Todas» y tomá de ahí.' : `No hay ${PROTOCOLOS[protocolo].quienes} en este período.`}
                </EmptyState>
            ) : !filas.length && vista.cuales === 'toca' && !filtrado ? (
                <EmptyState aura={BRAND_AURA} icon={<span className="icono-m"><CheckCheck size={19} aria-hidden="true" /></span>} title="Nada pendiente"
                    action={<Button onClick={() => elegirEtapa('')}>Ver todas las etapas</Button>}>
                    Lo de hoy ya está hecho.
                </EmptyState>
            ) : !filas.length ? (
                <EmptyState icon={<span className="icono-m"><SearchX size={19} aria-hidden="true" /></span>} title="Nadie con esos filtros" action={<Button onClick={onLimpiar}>Limpiar filtros</Button>}>
                    Probá con otro nombre o sacá un filtro.
                </EmptyState>
            ) : (
                <Tabla key={`${mias}|${vista.cuales}|${vista.etapa}|${vista.grupo}|${vista.orden.k}|${vista.orden.asc}`} protocolo={protocolo} grupos={grupos} orden={vista.orden} onOrden={ordenarPor}
                    elegidos={elegidos} onElegir={elegir} abierto={abierto} onAbrir={onAbrir} onPaso={paso} hechos={hechos} tope={tope} equipo={equipo} mias={mias} onAsignar={onAsignar} />
            )}
        </>
    );
}
