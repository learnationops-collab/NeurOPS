import { Check, GripVertical } from 'lucide-react';
import { useCampo } from '../comun/useCampo';
import { ponerCampos } from '../datos/acciones';

// Tocar estos controles no abre la fila.
const PROPIOS = 'input, button, a, [role="button"], .ui-select__pop';

/** Un creativo en la tabla: se edita en el lugar (nombre y chips) y se abre tocando la fila. */
export default function Fila({ c, columnas, elegido, onElegir, onAbrir, arrastre, seguimiento }) {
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
                {seguimiento}
            </div>
            {columnas.map((k) => <div key={k.key} role="cell" className="prd-fila__celda">{k.render(c)}</div>)}
        </div>
    );
}
