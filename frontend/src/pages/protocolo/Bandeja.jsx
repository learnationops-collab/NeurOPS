// La lista de un protocolo: lo que está filtrando (el filtro vive al lado del buscador), la tabla y, con filas
// tildadas, las etapas para moverlas todas juntas. Entra mostrando solo lo pendiente.
import { useMemo, useState } from 'react';
import { CheckCheck, Inbox, PhoneMissed, SearchX, StickyNote, UserMinus, UserPlus, X } from 'lucide-react';
import { Button, EmptyState, IconButton, BRAND_AURA } from '../../components/standard';
import Tabla from './Tabla';
import { Pasos } from './Acciones';
import { Puestos } from './Filtro';
import { TIPOS_OBJECION, agrupar, bajaPrimero, hayFiltros, ordenar } from './modelo';

/** `casos`: la lista sin filtrar; `filas`: las que pasan el filtro. */
export default function Bandeja({ lista, casos, filas: pasan, vista, setVista, onLimpiar, periodo, onPeriodo, mias, equipo, onAsignar, onObjecion, abierto, onAbrir, onPaso, tope, seguir = null }) {
    const { protocolo } = lista;
    const [elegidos, setElegidos] = useState(() => new Set());
    const [hechos, setHechos] = useState(() => new Set());
    const filas = useMemo(() => ordenar(pasan, vista.orden), [pasan, vista.orden]);
    const grupos = useMemo(() => agrupar(filas, vista.grupo), [filas, vista.grupo]);
    const tildados = useMemo(() => filas.filter((c) => elegidos.has(c.id)), [filas, elegidos]);
    const yo = equipo.find((p) => p.yo);

    const elegir = (cuales, v) => setElegidos((prev) => { const s = new Set(prev); cuales.forEach((c) => (v ? s.add(c.id) : s.delete(c.id))); return s; });
    const soltar = () => setElegidos(new Set());
    const ordenarPor = (k) => setVista({ orden: vista.orden.k === k ? { k, asc: !vista.orden.asc } : { k, asc: !bajaPrimero(k) } });
    // Lo que se movió queda marcado un momento: si la fila sigue en la lista, se ve que cambió.
    const paso = async (cuales, etapa, op) => {
        const ok = await onPaso(cuales, etapa, op);
        if (!ok) return;
        const ids = cuales.map((c) => c.id);
        setElegidos((prev) => { const s = new Set(prev); ids.forEach((id) => s.delete(id)); return s; });
        setHechos(new Set(ids));
        setTimeout(() => setHechos((h) => (ids.some((id) => h.has(id)) ? new Set() : h)), 1800);
    };

    return (
        <>
            {casos.length > 0 && <Puestos lista={lista} casos={casos} vista={vista} setVista={setVista} periodo={periodo} onPeriodo={onPeriodo} mias={mias} onLimpiar={onLimpiar} />}

            {tildados.length > 0 && (
                <div className="pt-lote" role="region" aria-label="Pasar las elegidas a otra etapa">
                    <span className="pt-lote-n"><b className="num">{tildados.length}</b> {tildados.length === 1 ? 'elegida' : 'elegidas'}</span>
                    <div className="pt-lote-acc">
                        {seguir ? <Button icon={<PhoneMissed size={15} aria-hidden="true" />} onClick={() => { seguir.noRespondieron(tildados); soltar(); }}>No respondieron</Button>
                            : <Pasos casos={tildados} protocolo={protocolo} onPaso={(etapa, op) => paso(tildados, etapa, op)} />}
                        <span className="pt-lote-ico">
                            {!seguir && <IconButton size="sm" label="Marcar con nota" data-tip="Marcar con nota" icon={<StickyNote size={15} aria-hidden="true" />} onClick={() => paso(tildados, null, { conNota: true })} />}
                            {(seguir || protocolo === 'cash') && TIPOS_OBJECION.map((o) => <IconButton key={o.id} size="sm" label={`Objeción: ${o.label}`} data-tip={`Objeción|${o.label}`} icon={<o.Icono size={15} style={{ color: o.c }} aria-hidden="true" />} onClick={() => { onObjecion(tildados, o.id); soltar(); }} />)}
                            {!seguir && yo && tildados.some((c) => c.asignado_id !== yo.id) && <IconButton size="sm" label="Asignármelas" data-tip="Asignármelas|Pasan a tu lista." icon={<UserPlus size={15} aria-hidden="true" />} onClick={() => { onAsignar(tildados, yo.id); soltar(); }} />}
                            {!seguir && yo && tildados.some((c) => c.asignado_id === yo.id) && <IconButton size="sm" label="Desasignármelas" data-tip="Desasignármelas|Quedan sin asignar." icon={<UserMinus size={15} aria-hidden="true" />} onClick={() => { onAsignar(tildados.filter((c) => c.asignado_id === yo.id), null); soltar(); }} />}
                        </span>
                    </div>
                    <IconButton size="sm" variant="ghost" label="Quitar la selección" data-tip="Quitar la selección" icon={<X size={15} aria-hidden="true" />} onClick={soltar} />
                </div>
            )}

            {!casos.length ? (
                <EmptyState aura={BRAND_AURA} icon={<span className="icono-m"><Inbox size={19} aria-hidden="true" /></span>} title={seguir ? 'Sin seguimientos' : mias ? 'No tenés a nadie asignado' : 'La lista está vacía'}
                    action={onPeriodo && periodo.k !== 'todo' ? <Button onClick={onLimpiar}>Ver todo el período</Button> : undefined}>
                    {mias && !seguir ? 'Pasá a «Todas» y tomá de ahí.' : lista.vacio}
                </EmptyState>
            ) : !filas.length && vista.cuales === 'toca' && !hayFiltros(vista) ? (
                <EmptyState aura={BRAND_AURA} icon={<span className="icono-m"><CheckCheck size={19} aria-hidden="true" /></span>} title="Nada pendiente"
                    action={<Button onClick={() => setVista({ cuales: 'todas' })}>Ver todas las etapas</Button>}>
                    Lo de hoy ya está hecho.
                </EmptyState>
            ) : !filas.length ? (
                <EmptyState icon={<span className="icono-m"><SearchX size={19} aria-hidden="true" /></span>} title="Nadie con esos filtros" action={<Button onClick={onLimpiar}>Limpiar filtros</Button>}>
                    Probá con otro nombre o sacá un filtro.
                </EmptyState>
            ) : (
                <Tabla key={`${mias}|${vista.cuales}|${JSON.stringify(vista.filtros)}|${vista.grupo}|${vista.orden.k}|${vista.orden.asc}`} lista={lista} protocolo={protocolo} seguir={seguir} grupos={grupos} orden={vista.orden} onOrden={ordenarPor}
                    elegidos={elegidos} onElegir={elegir} abierto={abierto} onAbrir={onAbrir} onPaso={paso} hechos={hechos} tope={tope} equipo={equipo} mias={mias} onAsignar={onAsignar} onObjecion={onObjecion} />
            )}
        </>
    );
}
