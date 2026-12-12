import { Check, Save } from 'lucide-react';

const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) : '');

/**
 * Guardar lo marcado en una pestaña (ADR-W550). Es uno por pestaña y compartido por la dirección: al
 * entrar se abre lo último guardado. Dice quién lo guardó y cuándo.
 */
const Guardar = ({ p, clave }) => {
    const pendiente = p.sinGuardar(clave);
    const g = p.guardado[clave];
    const enCurso = p.guardando === clave;
    return (
        <span className="pl-guardar">
            {p.guardando === 'error'
                ? <span className="t-cap" role="alert" style={{ color: 'var(--error)' }}>No se pudo guardar</span>
                : g?.por && <span className="t-cap mut num">{pendiente ? 'Sin guardar' : `${g.por} · ${fecha(g.cuando)}`}</span>}
            <button type="button" className={`btn btn--sm ${pendiente ? 'btn--cta' : 'btn--linea'}`} onClick={() => p.guardar(clave)}
                disabled={!pendiente || enCurso} aria-live="polite">
                {pendiente || !g ? <Save size={13} aria-hidden="true" /> : <Check size={13} aria-hidden="true" />}
                {enCurso ? 'Guardando…' : pendiente || !g ? 'Guardar' : 'Guardado'}
            </button>
        </span>
    );
};

export default Guardar;
