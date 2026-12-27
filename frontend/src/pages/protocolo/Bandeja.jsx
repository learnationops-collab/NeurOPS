// La bandeja: el riel de etapas, la barra (buscar, agrupar, filtrar), la tabla y, con filas tildadas, los pasos en lote.
import { useMemo, useState } from 'react';
import { ArrowDownUp, CheckCheck, Inbox, Layers, Search, SearchX, X } from 'lucide-react';
import { Button, EmptyState, FilterGroup, FilterMenu, FilterOptions, InputGroup, Select, BRAND_AURA } from '../../components/standard';
import Riel from './Riel';
import Tabla from './Tabla';
import { ACCIONES, COLUMNAS, PROTOCOLOS, accionesEnComun, agrupar, bajaPrimero, dimension, dimensionesDe, opcionesDe, ordenar, pasa } from './modelo';

export default function Bandeja({ protocolo, casos, vista, setVista, abierto, onAbrir, onPaso, tope, ocupado }) {
    const [elegidos, setElegidos] = useState(() => new Set());
    const [seccion, setSeccion] = useState(null);
    const dims = dimensionesDe(protocolo).filter((d) => d.k !== 'etapa');
    const filtros = vista.filtros || {};
    const puestos = dims.filter((d) => filtros[d.k] != null);

    const filas = useMemo(() => ordenar(casos.filter((c) => pasa(c, { etapa: vista.etapa, q: vista.q, filtros })), vista.orden),
        [casos, vista.etapa, vista.q, vista.filtros, vista.orden]); // eslint-disable-line react-hooks/exhaustive-deps
    const grupos = useMemo(() => agrupar(filas, vista.grupo), [filas, vista.grupo]);
    const tildados = useMemo(() => casos.filter((c) => elegidos.has(c.id)), [casos, elegidos]);

    const elegir = (cuales, v) => setElegidos((prev) => { const s = new Set(prev); cuales.forEach((c) => (v ? s.add(c.id) : s.delete(c.id))); return s; });
    const ordenarPor = (k) => setVista({ orden: vista.orden.k === k ? { k, asc: !vista.orden.asc } : { k, asc: !bajaPrimero(k) } });
    const filtrar = (k, v) => setVista({ filtros: { ...filtros, [k]: v } });
    const limpiar = () => setVista({ filtros: {}, q: '' });
    const paso = async (cuales, clave) => { if (await onPaso(cuales, clave)) setElegidos(new Set()); };
    const abierta = dims.find((d) => d.k === seccion) || dims[0];

    return (
        <>
            <Riel protocolo={protocolo} casos={casos} etapa={vista.etapa} onEtapa={(e) => setVista({ etapa: e })} />
            <div className="pt-barra">
                <InputGroup prefix={<Search size={15} aria-hidden="true" />} className="pt-q">
                    <input type="search" placeholder="Buscar…" name="buscar" spellCheck={false} aria-label="Buscar por nombre, número o Instagram" enterKeyHint="search" autoComplete="off"
                        value={vista.q} onChange={(e) => setVista({ q: e.target.value })} />
                </InputGroup>
                <Select size="sm" label="Agrupar" value={vista.grupo} onChange={(v) => setVista({ grupo: v })}
                    options={[{ value: '', label: 'Sin agrupar', icon: <Layers size={14} /> }, ...dimensionesDe(protocolo).map((d) => ({ value: d.k, label: d.label }))]} />
                <Select size="sm" label="Ordenar" value={COLUMNAS[protocolo].some(([k]) => k === vista.orden.k) ? vista.orden.k : 'proxima'}
                    onChange={(k) => setVista({ orden: { k, asc: !bajaPrimero(k) } })}
                    options={[{ value: 'proxima', label: 'Lo que toca', icon: <ArrowDownUp size={14} /> }, ...COLUMNAS[protocolo].map(([k, n]) => ({ value: k, label: n }))]} />
                <FilterMenu label="Filtrar" count={filas.length} active={puestos.length} section={abierta.k} onSection={setSeccion} onClear={() => setVista({ filtros: {} })}
                    summary={puestos.map((d) => ({ key: d.k, text: filtros[d.k], onRemove: () => filtrar(d.k, null) }))}
                    sections={dims.map((d) => ({ key: d.k, label: d.label, value: filtros[d.k] || '' }))}>
                    <FilterGroup title={abierta.label}>
                        <FilterOptions value={filtros[abierta.k] ?? null} onChange={(v) => filtrar(abierta.k, v)} options={opcionesDe(casos, abierta.k)} />
                    </FilterGroup>
                </FilterMenu>
            </div>

            {tildados.length > 0 && (
                <div className="pt-lote" role="region" aria-label="Pasos para las elegidas">
                    <span className="pt-lote-n"><b className="num">{tildados.length}</b> {tildados.length === 1 ? 'elegida' : 'elegidas'}</span>
                    <div className="pt-lote-acc">
                        {accionesEnComun(tildados, protocolo).map((clave) => {
                            const { Icono, label } = ACCIONES[clave];
                            return <Button key={clave} icon={<Icono size={14} aria-hidden="true" />} disabled={ocupado} onClick={() => paso(tildados, clave)}>{label}</Button>;
                        })}
                        {!accionesEnComun(tildados, protocolo).length && <small>Están en etapas distintas: no hay un paso en común.</small>}
                    </div>
                    <Button variant="ghost" icon={<X size={14} aria-hidden="true" />} onClick={() => setElegidos(new Set())}>Soltar</Button>
                </div>
            )}

            {!casos.length ? (
                <EmptyState aura={BRAND_AURA} icon={<span className="pt-ico-m"><Inbox size={19} /></span>} title="La lista está vacía">
                    No hay {PROTOCOLOS[protocolo].quienes} en este período.
                </EmptyState>
            ) : !filas.length && vista.etapa === 'toca' && !vista.q && !puestos.length ? (
                <EmptyState aura={BRAND_AURA} icon={<span className="pt-ico-m"><CheckCheck size={19} /></span>} title="Bandeja al día"
                    action={<Button onClick={() => setVista({ etapa: 'todas' })}>Ver todas</Button>}>
                    Lo de hoy ya está hecho.
                </EmptyState>
            ) : !filas.length ? (
                <EmptyState icon={<span className="pt-ico-m"><SearchX size={19} /></span>} title="Nadie con esa búsqueda"
                    action={(vista.q || puestos.length > 0) ? <Button onClick={limpiar}>Limpiar</Button> : <Button onClick={() => setVista({ etapa: 'todas' })}>Ver todas</Button>}>
                    {vista.q || puestos.length ? 'Probá con otro nombre o sacá un filtro.' : `Nadie en ${dimension('etapa').label.toLowerCase()} «${vista.etapa}».`}
                </EmptyState>
            ) : (
                <Tabla key={`${vista.etapa}|${vista.grupo}|${vista.orden.k}|${vista.orden.asc}`} protocolo={protocolo} grupos={grupos} orden={vista.orden} onOrden={ordenarPor} elegidos={elegidos} onElegir={elegir}
                    abierto={abierto} onAbrir={onAbrir} onPaso={paso} tope={tope} ocupado={ocupado} />
            )}
        </>
    );
}
