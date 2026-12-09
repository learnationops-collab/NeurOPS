// Qué se compara (ADR-W446): un chip por métrica, prendido o apagado. Es la misma lista de «ocultas» de
// Configurar, así que los dos lugares dicen siempre lo mismo. Siempre queda al menos una prendida.
import { Check } from 'lucide-react';
import { ICONO_METRICA } from './iconos';

export default function ChipsMetricas({ todas, ocultas, onCambiar }) {
    const prendidas = todas.filter(m => !ocultas.includes(m.key)).length;
    const alternar = (key) => {
        const apagada = ocultas.includes(key);
        if (!apagada && prendidas <= 1) return;
        onCambiar(apagada ? ocultas.filter(k => k !== key) : [...ocultas, key]);
    };
    return (
        <div className="ctab-chips" role="group" aria-label="Qué comparar">
            {todas.map((m, i) => {
                const on = !ocultas.includes(m.key);
                const Icono = ICONO_METRICA[m.key];
                return (
                    <button key={m.key} type="button" aria-pressed={on} title={m.desc} style={{ '--i': i }}
                        className={`ctab-chip${on ? ' ctab-chip--on' : ''}`} onClick={() => alternar(m.key)}>
                        <span className="ctab-chip__ico">{on ? <Check aria-hidden="true" /> : Icono && <Icono aria-hidden="true" />}</span>
                        {m.corto || m.label}
                    </button>
                );
            })}
        </div>
    );
}
