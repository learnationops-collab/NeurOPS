// Una tarjeta de la entrada: el ícono en su color, el título grande y, de fondo, el mismo ícono enorme. La luz sigue
// al mouse y el ícono hace su gesto al pasar (portal.css). Se entra también con el número de su lugar (1 a 9).

import { ArrowRight, Loader2 } from 'lucide-react';

// Para las que no traen color propio (los roles, al simular), en orden.
const ACENTOS = ['#ff3fa4', '#22c3ee', '#a078ff', '#ffae34', '#2fd4c0', '#4d9dff'];

// La luz sigue al mouse sin volver a dibujar: dos variables en la tarjeta.
export const seguirLuz = (e) => {
    const c = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--luz-x', `${e.clientX - c.left}px`);
    e.currentTarget.style.setProperty('--luz-y', `${e.clientY - c.top}px`);
};

export default function Tarjeta({ o, i, eligiendo, marcada }) {
    const pronto = o.pronto || !o.onElegir;
    const defecto = !pronto && marcada === o.clave;
    const { Icono } = o;
    return (
        <button type="button" className={'el-tarjeta' + (pronto ? ' el-tarjeta--pronto' : '') + (eligiendo === o.clave ? ' el-tarjeta--entrando' : '')}
            style={{ '--acento': pronto ? '#8e9bd8' : o.acento || ACENTOS[i % ACENTOS.length], '--n': i }} data-gesto={o.gesto || 'salta'}
            disabled={pronto || !!eligiendo} aria-keyshortcuts={!pronto && i < 9 ? String(i + 1) : undefined}
            onPointerMove={seguirLuz} onClick={() => o.onElegir(o)}>
            <span className="el-luz" aria-hidden="true" />
            {/* El isotipo de un sistema no se deforma ni se recorta: de fondo va solo su color. */}
            {Icono && !o.logo && <span className="el-eco" aria-hidden="true"><Icono size={132} strokeWidth={1} /></span>}
            {/* Un sistema con isotipo propio (Thalamus, Talent) va con su logo entero en lugar del cuadrado de color. */}
            <span className={'el-ico' + (o.logo ? ' el-ico--logo' : '')} aria-hidden="true">{Icono && <Icono size={o.logo ? 60 : 30} />}</span>
            {(pronto || defecto) && <span className="el-chip">{pronto ? 'Pronto' : 'Por defecto'}</span>}
            <span className="el-txt">
                <b>{o.titulo}</b>
                {o.detalle && <em>{o.detalle}</em>}
            </span>
            {eligiendo === o.clave
                ? <Loader2 size={18} className="lg-gira el-cargando" />
                : !pronto && <span className="el-ir" aria-hidden="true"><ArrowRight size={16} /></span>}
        </button>
    );
}
