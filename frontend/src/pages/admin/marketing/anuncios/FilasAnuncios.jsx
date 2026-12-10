import { useEffect, useRef } from 'react';
import { Archive, ArchiveRestore, ChevronRight, FolderInput, Tags } from 'lucide-react';
import { Celda } from './CeldasTabla';
import MenuFila from './MenuFila';
import { textoMeta } from './metricas';

/** Las filas de la tabla de Rendimiento como árbol (ADR-W458): una campaña o un conjunto, que se abre en el
 *  lugar; una palabra clave (un anuncio), con sus acciones en «⋯»; y el pie con lo elegido y el total. */

export const ORIGEN = { meta: 'Meta', manual: 'a mano', anterior: 'carga vieja' };

const Punto = ({ meta }) => {
    const estado = !meta?.anuncios ? 'sin' : meta.activos ? 'activo' : 'pausado';
    const titulo = { sin: 'Sin anuncio en Meta', activo: 'Con anuncios activos en Meta', pausado: 'Sus anuncios de Meta no están activos' }[estado];
    return <i className={`mk-punto mk-punto--${estado}`} title={titulo} aria-label={titulo} role="img" />;
};

// La verificación contra Meta de la palabra (ADR-W489): solo se marca lo que no quedó validado, para que sus costos
// y tasas no se lean como ciertos.
const SELLO_META = { rev: ['Revisar con Meta', 'var(--warning)'], mal: ['No coincide con Meta', 'var(--error)'] };
export const SelloMeta = ({ v }) => {
    const sello = v && SELLO_META[v.veredicto];
    if (!sello) return null;
    const m = v.mensajes;
    const titulo = `Conversaciones: Work ${m.work}, Meta ${m.meta ?? 'sin dato'}. Gasto: Work ${v.gasto.work ?? '—'}, Meta ${v.gasto.meta ?? '—'}. `
        + 'Su costo por conversación es solo una pista: decidí con sus agendas, ventas y ROAS (ADR-W496).';
    return <span className="chip mk-chip" style={{ '--c': sello[1] }} title={titulo}>{sello[0]}</span>;
};

const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const palabras = (n) => contar(n, 'palabra clave', 'palabras clave');

/** Un casillero que también sabe estar «en parte» (una campaña con algunas de sus palabras elegidas). */
export const Casilla = ({ estado, onCambiar, label }) => {
    const ref = useRef(null);
    useEffect(() => { if (ref.current) ref.current.indeterminate = estado === 'parte'; }, [estado]);
    return <input ref={ref} type="checkbox" checked={estado === 'si'} onChange={onCambiar} aria-label={label} />;
};

const esControl = (el) => Boolean(el.closest('input,button,a,label,select'));

// Teclado de la tabla: ↑ ↓ se mueven, → abre o entra, ← cierra o sube al padre, Enter abre, espacio elige.
const teclas = ({ abierta = null, onAbrir = null, onElegir }) => (e) => {
    if (e.target !== e.currentTarget) return;
    const tr = e.currentTarget;
    const ir = (otra) => otra?.focus();
    if (e.key === 'ArrowDown') ir(tr.nextElementSibling);
    else if (e.key === 'ArrowUp') ir(tr.previousElementSibling);
    else if (e.key === 'ArrowRight' && abierta === false) onAbrir();
    else if (e.key === 'ArrowRight' && abierta) ir(tr.nextElementSibling);
    else if (e.key === 'ArrowLeft' && abierta) onAbrir();
    else if (e.key === 'ArrowLeft') ir(tr.parentElement.querySelector(`tr[data-id="${CSS.escape(tr.dataset.padre || '')}"]`));
    else if (e.key === 'Enter' && onAbrir) onAbrir();
    else if (e.key === ' ') onElegir();
    else return;
    e.preventDefault();
};

/** Una campaña o un conjunto. `nodo`: de `armarArbol`; `sel`: 'si', 'no' o 'parte'. */
export const FilaGrupo = ({ nodo, prof, abierta, onAbrir, sel, onElegir, piezas, moneda, refs }) => {
    const g = nodo.fila;
    const detalle = nodo.tipo === 'campana'
        ? `${contar(nodo.hijos.length, 'conjunto', 'conjuntos')} · ${palabras(nodo.claves.length)}`
        : palabras(nodo.claves.length);
    return (
        <tr className={`mk-fila-arbol mk-fila-arbol--${nodo.tipo}${prof ? ' mk-fila-hija' : ''}${sel === 'si' ? ' mk-fila--elegida' : ''}`}
            data-id={nodo.id} data-padre={nodo.padre || ''} tabIndex={0} aria-level={prof + 1} aria-expanded={abierta}
            onClick={(e) => { if (!esControl(e.target)) onAbrir(); }} onKeyDown={teclas({ abierta, onAbrir, onElegir })}>
            <td className="mk-col-sel">
                <Casilla estado={sel} onCambiar={onElegir} label={`Elegir ${g.nombre} para el gráfico`} />
            </td>
            <td className="mk-col-nombre">
                <div className="mk-nombre mk-nombre-arbol" style={{ '--prof': prof }}>
                    <button type="button" className={`mk-arbol-abrir${abierta ? ' is-abierta' : ''}`} aria-expanded={abierta}
                        aria-label={`${abierta ? 'Cerrar' : 'Abrir'} ${g.nombre}`} onClick={onAbrir}>
                        <ChevronRight size={14} aria-hidden="true" />
                    </button>
                    <div className="mk-nombre-txt">
                        <span className="mk-nombre-kw trunc" title={g.nombre}>{g.nombre}</span>
                        <span className="mk-nombre-sub trunc">{detalle}{g.origenes.length === 1 && ` · ${ORIGEN[g.origenes[0]]}`}</span>
                    </div>
                </div>
            </td>
            {piezas.map((p) => <Celda key={p.key} fila={g} pieza={p} moneda={moneda} refs={refs} />)}
            <td className="mk-col-acc" />
        </tr>
    );
};

/**
 * Una palabra clave. En el árbol cuelga de su conjunto (`id`, `padre`, `prof`); sin agrupar (`plano`) dice
 * debajo su campaña y su conjunto. `enVarios`: en cuántos conjuntos aparece (sus cifras son las de toda ella).
 */
export const FilaAnuncio = ({ f, id, padre = null, prof = 0, plano = false, enVarios = 0, elegida, onElegir, onEditar, onArchivar, onVerEnMeta = null, subtitulo, piezas, moneda, refs }) => {
    const sub = plano && f.campana
        ? `${f.campana} › ${f.conjunto ?? 'Sin conjunto'}`
        : [subtitulo(f, textoMeta(f.meta)), enVarios && `en ${enVarios} conjuntos`].filter(Boolean).join(' · ');
    const acciones = f.clave === null ? [] : [
        { key: 'mover', label: f.campana ? 'Cambiar campaña y conjunto' : 'Elegir campaña y conjunto', Icono: FolderInput, onElegir: () => onEditar(f) },
        ...(onVerEnMeta && f.meta?.anuncios ? [{ key: 'meta', label: 'Ver sus anuncios en Meta', Icono: Tags, onElegir: () => onVerEnMeta(f) }] : []),
        f.archivado
            ? { key: 'archivar', label: 'Volver a mostrar', Icono: ArchiveRestore, onElegir: () => onArchivar(f, false) }
            : { key: 'archivar', label: 'Archivar: esconderla de la tabla', Icono: Archive, onElegir: () => onArchivar(f, true) },
    ];
    return (
        <tr className={`mk-fila-arbol mk-fila-arbol--anuncio${prof ? ' mk-fila-hija' : ''}${elegida ? ' mk-fila--elegida' : ''}${f.archivado ? ' mk-fila--archivada' : ''}`}
            data-id={id} data-padre={padre || ''} tabIndex={0} aria-level={plano ? undefined : prof + 1}
            onClick={(e) => { if (!esControl(e.target)) onElegir(); }} onKeyDown={teclas({ onElegir })}>
            <td className="mk-col-sel">
                <input type="checkbox" checked={elegida} onChange={onElegir} aria-label={`Ver ${f.nombre} en el gráfico`} />
            </td>
            <td className="mk-col-nombre">
                <div className="mk-nombre mk-nombre-arbol" style={{ '--prof': prof }}>
                    {!plano && <span className="mk-arbol-hueco" aria-hidden="true" />}
                    <Punto meta={f.meta} />
                    <div className="mk-nombre-txt">
                        <span className="mk-nombre-kw trunc" title={f.nombre}>{f.nombre}</span>
                        {sub && <span className="mk-nombre-sub trunc" title={(f.meta?.nombres || []).join(' · ')}>{sub}</span>}
                    </div>
                    <SelloMeta v={f.verificacion} />
                    {f.archivado && <span className="chip mk-chip" style={{ '--c': 'var(--idle)' }}>Archivada</span>}
                </div>
            </td>
            {piezas.map((p) => <Celda key={p.key} fila={f} pieza={p} moneda={moneda} refs={refs} />)}
            <td className="mk-col-acc">{acciones.length > 0 && <MenuFila nombre={f.nombre} acciones={acciones} />}</td>
        </tr>
    );
};

/** El pie: con filas elegidas, su suma arriba del total. */
export const PieDeResultados = ({ cantidad, unidad, totales, piezas, moneda, elegidas = null }) => (
    <tfoot>
        {elegidas && (
            <tr className="mk-total mk-total--elegidas">
                <td className="mk-col-sel" />
                <td className="mk-col-nombre"><span className="mk-total-rot">Elegidas · {palabras(elegidas.cantidad)}</span></td>
                {piezas.map((p) => <Celda key={p.key} fila={elegidas.totales} pieza={p} moneda={moneda} />)}
                <td className="mk-col-acc" />
            </tr>
        )}
        <tr className="mk-total">
            <td className="mk-col-sel" />
            <td className="mk-col-nombre">
                <span className="mk-total-rot">Resultados de {cantidad} {unidad}</span>
            </td>
            {piezas.map((p) => <Celda key={p.key} fila={totales} pieza={p} moneda={moneda} />)}
            <td className="mk-col-acc" />
        </tr>
    </tfoot>
);
