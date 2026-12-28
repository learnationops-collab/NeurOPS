// Los controles de una vista de Confirmar (ADR-W201): cada botón abre su menú, y lo que se toca se aplica al momento sobre
// la vista activa. Los usan la barra de arriba (Filtro, Ordenar) y la fila del Embudo (Agrupar, Propiedades, tipo).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { subirACapa } from '../../../components/standard';
import PopoverVista from './PopoverVista';

export default function useMenuDeVista({ vista, onCambio, onCrear, onRestablecer, ...datos }) {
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

    const control = (tipo, icono, texto, extra = null, clase = '') => (
        <button type="button" className={`cv-ctl ${clase}`} data-cv-pop={tipo} aria-expanded={abierto?.tipo === tipo} onClick={abrir(tipo)}>
            {icono}{texto}{extra}
        </button>
    );
    const menu = abierto && (
        <div ref={popRef} className="cv-pop" style={{ left: abierto.x, top: abierto.y }} role="dialog" aria-label="Opciones de la vista">
            <PopoverVista {...datos} tipo={abierto.tipo} vista={vista}
                onCambio={(cambios) => onCambio(vista.id, cambios)}
                onElegirTipo={(tipo) => {
                    setAbierto(null);
                    if (abierto.tipo === 'nueva') onCrear(tipo);
                    else onCambio(vista.id, { tipo });
                }}
                onRestablecer={() => { setAbierto(null); onRestablecer(); }} />
        </div>
    );
    return { control, abrir, menu };
}
