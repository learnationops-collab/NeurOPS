// Los tabs de una sección (ADR-W693): uno por lista, con su ícono, cuánta gente hay y, en las de cobro, cuánta plata suma.
// El fondo se desliza hasta la elegida. Con las flechas se pasa de una a otra.
import { dinero } from './modelo';

export default function Tabs({ listas, activa, onElegir, cuentas, label }) {
    const cual = Math.max(0, listas.findIndex((l) => l.id === activa));
    const mover = (e) => {
        const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!paso) return;
        e.preventDefault();
        const l = listas[(cual + paso + listas.length) % listas.length];
        onElegir(l.id);
        e.currentTarget.querySelector(`[data-tab="${l.id}"]`)?.focus();
    };
    return (
        <div className="pt-tabs" role="tablist" aria-label={label} style={{ '--n': listas.length, '--i': cual, '--c': listas[cual].c }} onKeyDown={mover}>
            <span className="pt-tabs-ind" aria-hidden="true" />
            {listas.map((l) => {
                const { n, monto } = cuentas[l.id] || {};
                return (
                    <button key={l.id} type="button" role="tab" data-tab={l.id} className="pt-tab" style={{ '--c': l.c }} aria-selected={l.id === activa} aria-controls="pt-lista" tabIndex={l.id === activa ? 0 : -1} onClick={() => onElegir(l.id)}>
                        <span className="pt-tab-ico" aria-hidden="true"><l.Icono size={18} /></span>
                        <span className="pt-tab-t">
                            <span className="pt-tab-l">{l.label}</span><span className="pt-tab-c">{l.corto}</span>
                            {monto > 0 && <small className="num">{dinero(monto)} {l.montoDe}</small>}
                        </span>
                        {n != null && <b className="pt-tab-n num">{n}</b>}
                    </button>
                );
            })}
        </div>
    );
}
