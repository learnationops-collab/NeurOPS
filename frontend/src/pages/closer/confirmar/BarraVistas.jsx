// La fila de Confirmar (ADR-W201): el título, las vistas guardadas como pestañas y, a la derecha, los
// controles de la vista activa (filtro, orden, agrupación, propiedades y tipo), como en Notion.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, Filter, Layers, Minus, Pencil, Plus, SlidersHorizontal, X } from 'lucide-react';
import { Segmented, subirACapa } from '../../../components/standard';
import PopoverVista from './PopoverVista';
import { IconoDeVista } from './iconos';
import { ALTOS_CALENDARIO, TIPOS_DE_VISTA } from './vistasConfirmar';

const RANGOS = [[1, 'Día'], [2, '2 días'], [3, '3 días'], [7, 'Semana']]
    .map(([value, label]) => ({ value, label, props: { title: `${label} · tecla ${value}` } }));

function Pestana({ vista, activa, puedeBorrar, onElegir, onRenombrar, onBorrar }) {
    const [editando, setEditando] = useState(false);
    const [nombre, setNombre] = useState(vista.nombre);
    const editar = () => { setNombre(vista.nombre); setEditando(true); };
    const terminar = () => { setEditando(false); const n = nombre.trim(); if (n && n !== vista.nombre) onRenombrar(n); else setNombre(vista.nombre); };
    if (editando) {
        return (
            <span className="cv-tab cv-tab--on">
                <IconoDeVista tipo={vista.tipo} />
                <input className="cv-tab__input" value={nombre} maxLength={40} autoFocus onChange={(e) => setNombre(e.target.value)} onBlur={terminar}
                    onKeyDown={(e) => { if (e.key === 'Enter') terminar(); if (e.key === 'Escape') { setNombre(vista.nombre); setEditando(false); } }} />
            </span>
        );
    }
    return (
        <button type="button" className={`cv-tab${activa ? ' cv-tab--on' : ''}`} aria-pressed={activa} onClick={onElegir} data-tipo={vista.tipo}
            onDoubleClick={editar} title="Doble clic o el lápiz para renombrar">
            <IconoDeVista tipo={vista.tipo} />{vista.nombre}
            {/* Al pasar el mouse aparece el lápiz para renombrar (25/11/2026). */}
            <span className="cv-tab__lapiz" role="button" tabIndex={-1} aria-label={`Renombrar la vista ${vista.nombre}`}
                onClick={(e) => { e.stopPropagation(); editar(); }}><Pencil aria-hidden="true" /></span>
            {activa && puedeBorrar && (
                <span className="cv-tab__x" role="button" tabIndex={-1} aria-label={`Borrar la vista ${vista.nombre}`}
                    onClick={(e) => { e.stopPropagation(); onBorrar(); }}><X aria-hidden="true" /></span>
            )}
        </button>
    );
}

// Segunda fila del calendario: moverse por el período, cuántos días ver y el zoom (como Planning de Leadership).
export function BarraCalendario({ c }) {
    const nivel = ALTOS_CALENDARIO.indexOf(c.alto);
    const unidad = c.dias === 1 ? 'Día' : c.dias === 7 ? 'Semana' : `${c.dias} días`;
    return (
        <div className="cv-calbar">
            <button type="button" className={`cv-hoy${c.desplazado ? '' : ' cv-hoy--on'}`} onClick={() => c.mover(0)}>Hoy</button>
            <button type="button" className="cv-redondo" aria-label={`${unidad} anterior`} onClick={() => c.mover(-1)}><ChevronLeft aria-hidden="true" /></button>
            <button type="button" className="cv-redondo" aria-label={`${unidad} siguiente`} onClick={() => c.mover(1)}><ChevronRight aria-hidden="true" /></button>
            <b key={c.rotulo} className="cv-rotulo">{c.rotulo}</b>
            <span className="cv-sep" />
            <Segmented size="sm" label="Días a la vista" value={c.dias} onChange={(dias) => c.cambiar({ dias })}
                options={RANGOS.some(r => r.value === c.dias) ? RANGOS : [...RANGOS, { value: c.dias, label: `${c.dias} días`, props: { title: `${c.dias} días · tecla ${c.dias}` } }]} />
            <span className="cv-zoom" role="group" aria-label="Zoom">
                <button type="button" aria-label="Alejar" disabled={nivel <= 0} onClick={() => c.cambiar({ alto: ALTOS_CALENDARIO[nivel - 1] })}><Minus aria-hidden="true" /></button>
                <button type="button" aria-label="Acercar" disabled={nivel >= ALTOS_CALENDARIO.length - 1} onClick={() => c.cambiar({ alto: ALTOS_CALENDARIO[nivel + 1] })}><Plus aria-hidden="true" /></button>
            </span>
        </div>
    );
}

export default function BarraVistas({
    titulo, vistas, vista, onElegir, onCambio, onCrear, onBorrar, onRestablecer, puedeCrear,
    catalogo, closers, segmentos, esTriage, calendario,
}) {
    const [abierto, setAbierto] = useState(null); // { tipo, x, y }
    const popRef = useRef(null);

    const abrir = (tipo) => (e) => {
        if (abierto?.tipo === tipo) { setAbierto(null); return; }
        const r = e.currentTarget.getBoundingClientRect();
        setAbierto({ tipo, x: Math.max(8, Math.min(r.left, window.innerWidth - 316)), y: r.bottom + 6 });
    };
    useLayoutEffect(() => { if (abierto) subirACapa(popRef.current); }, [abierto]);
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (!e.composedPath().some(n => n === popRef.current || n?.dataset?.cvPop)) setAbierto(null); };
        const tecla = (e) => { if (e.key === 'Escape') setAbierto(null); };
        document.addEventListener('pointerdown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', tecla); };
    }, [abierto]);

    const f = vista.filtro;
    const nFiltros = f.closers.length + f.etapas.length + f.segmentos.length;
    const nProps = vista.props.filter(k => catalogo.some(p => p.clave === k)).length;
    const ctl = (tipo, Icono, texto, extra = null, clase = '') => (
        <button type="button" className={`cv-ctl ${clase}`} data-cv-pop={tipo} aria-expanded={abierto?.tipo === tipo} onClick={abrir(tipo)}>
            <Icono aria-hidden="true" />{texto}{extra}
        </button>
    );

    return (
        <div className="cv-barra">
            {titulo && <h2 className="cv-titulo">{titulo}</h2>}
            <div className="cv-tabs">
                {vistas.map(v => (
                    <Pestana key={v.id} vista={v} activa={v.id === vista.id} puedeBorrar={vistas.length > 1}
                        onElegir={() => onElegir(v.id)} onRenombrar={(nombre) => onCambio(v.id, { nombre })} onBorrar={() => onBorrar(v.id)} />
                ))}
                {puedeCrear && (
                    <button type="button" className="cv-ctl" data-cv-pop="nueva" aria-label="Nueva vista" title="Nueva vista" onClick={abrir('nueva')}>
                        <Plus aria-hidden="true" />
                    </button>
                )}
            </div>
            <span className="cv-sep" />
            {/* En la compu son parte de la barra (display: contents); en el teléfono, una fila que se desliza. */}
            <div className="cv-ctls">
                {ctl('filtro', Filter, 'Filtro', nFiltros > 0 && <span className="cv-n">{nFiltros}</span>, nFiltros ? 'cv-ctl--act' : '')}
                {vista.tipo !== 'semana' && ctl('orden', ArrowUpDown, 'Ordenar')}
                {vista.tipo !== 'semana' && ctl('agrupar', Layers, 'Agrupar')}
                {ctl('props', SlidersHorizontal, 'Propiedades', <span className="cv-n cv-n--suave">{nProps}</span>)}
                <span className="cv-vsep" />
                {ctl('tipo', () => <IconoDeVista tipo={vista.tipo} />, TIPOS_DE_VISTA[vista.tipo], <ChevronDown className="cv-chev" aria-hidden="true" />)}
            </div>
            {vista.tipo === 'semana' && calendario && <BarraCalendario c={calendario} />}

            {abierto && (
                <div ref={popRef} className="cv-pop" style={{ left: abierto.x, top: abierto.y }} role="dialog" aria-label="Opciones de la vista">
                    <PopoverVista tipo={abierto.tipo} vista={vista} catalogo={catalogo} closers={closers} segmentos={segmentos} esTriage={esTriage}
                        onCambio={(cambios) => onCambio(vista.id, cambios)}
                        onElegirTipo={(tipo) => {
                            setAbierto(null);
                            if (abierto.tipo === 'nueva') onCrear(tipo);
                            else onCambio(vista.id, { tipo });
                        }}
                        onRestablecer={() => { setAbierto(null); onRestablecer(); }} />
                </div>
            )}
        </div>
    );
}
