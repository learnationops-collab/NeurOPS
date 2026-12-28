// La fila del Embudo de Confirmar (ADR-W201, ADR-W689): a la izquierda lo que le pase la pantalla (los días) y, a la derecha,
// las vistas guardadas como pestañas y los controles de la activa (agrupación, propiedades y tipo). Filtro y Ordenar
// van en la barra de arriba, porque valen también para los chats.
import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Layers, Minus, Pencil, Plus, SlidersHorizontal, X } from 'lucide-react';
import { Segmented } from '../../../components/standard';
import useMenuDeVista from './useMenuDeVista';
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

export default function BarraVistas({ inicio, vistas, vista, onElegir, onCambio, onCrear, onBorrar, puedeCrear, menu: opciones, calendario }) {
    const { control, abrir, menu } = useMenuDeVista({ ...opciones, vista, onCambio, onCrear });
    const nProps = vista.props.filter(k => opciones.catalogo.some(p => p.clave === k)).length;
    return (
        <div className="vc-barra">
            {inicio}
            <span className="cv-sep" />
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
            {/* En la compu son parte de la barra (display: contents); en el teléfono, una fila que se desliza. */}
            <div className="cv-ctls">
                <span className="cv-vsep" />
                {vista.tipo !== 'semana' && control('agrupar', <Layers aria-hidden="true" />, 'Agrupar')}
                {control('props', <SlidersHorizontal aria-hidden="true" />, 'Propiedades', <span className="cv-n cv-n--suave">{nProps}</span>)}
                {control('tipo', <IconoDeVista tipo={vista.tipo} />, TIPOS_DE_VISTA[vista.tipo], <ChevronDown className="cv-chev" aria-hidden="true" />)}
            </div>
            {vista.tipo === 'semana' && calendario && <BarraCalendario c={calendario} />}
            {menu}
        </div>
    );
}
