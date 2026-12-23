import { Check, Copy, GripVertical, Maximize2, Trash2 } from 'lucide-react';
import { IconButton, toast } from '../../../../../components/standard';
import { useCampo } from '../comun/useCampo';
import { borrarCreativo, duplicarCreativo, ponerCampos } from '../datos/acciones';

// Tocar estos controles no abre la fila.
const PROPIOS = 'input, button, a, [role="button"], .ui-select__pop';

/** Un creativo en la tabla: se edita en el lugar (nombre y chips) y se abre tocando la fila. */
export default function Fila({ c, columnas, elegido, onElegir, onAbrir, arrastre, avance }) {
    const nombre = useCampo(c.nombre, (v) => ponerCampos(c.id, { nombre: v }));
    const comoSeLlama = c.nombre || 'Sin nombre';
    return (
        <div className={`prd-fila${elegido ? ' is-elegida' : ''}`} role="row" {...(arrastre ? arrastre.zona(c.id) : {})}
            onClick={(e) => { if (!e.target.closest(PROPIOS)) onAbrir(c.id); }}>
            <div className="prd-fila__margen">
                {arrastre && <span className="prd-manija" {...arrastre.manija(c.id, comoSeLlama)}><GripVertical size={15} aria-hidden="true" /></span>}
                <button type="button" className="prd-casilla" role="checkbox" aria-checked={elegido} aria-label={`Elegir ${comoSeLlama}`}
                    onClick={(e) => onElegir(c.id, e.shiftKey)}><Check size={12} aria-hidden="true" /></button>
            </div>
            <div className="prd-fila__nombre" role="cell">
                <input placeholder="Sin nombre" aria-label="Nombre del creativo" {...nombre} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                {avance && <span className="prd-barra" data-tip={avance.tip}><i style={{ width: `${avance.pct}%` }} /></span>}
            </div>
            {columnas.map((k) => <div key={k.key} role="cell" className="prd-fila__celda">{k.render(c)}</div>)}
            <div className="prd-fila__acc" role="cell">
                <IconButton size="sm" label="Abrir" className="prd-acc prd-acc--abrir" icon={<Maximize2 size={14} aria-hidden="true" />} onClick={() => onAbrir(c.id)} />
                <IconButton size="sm" label="Duplicar" className="prd-acc prd-acc--copiar" icon={<Copy size={14} aria-hidden="true" />}
                    onClick={() => { if (duplicarCreativo(c.id)) toast('Se creó la copia, en Redacción'); }} />
                <IconButton size="sm" label="Borrar" className="prd-acc prd-acc--borrar" icon={<Trash2 size={14} aria-hidden="true" />} onClick={() => borrarCreativo(c.id)} />
            </div>
        </div>
    );
}
