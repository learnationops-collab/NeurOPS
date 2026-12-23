import { useEffect, useState } from 'react';
import { Drama, Layers, PenLine, Scissors } from 'lucide-react';

const CAPAS = [['guion', 'Guion', PenLine, '#5B7CFF'], ['acting', 'Acting', Drama, '#E0A93F'], ['post', 'Edición', Scissors, '#9B7BFF']];
const TODAS = CAPAS.map(([id]) => id);
const CLAVE = 'prd-capas';

/** Qué capas del guion se ven. Se combinan, siempre queda al menos una, y se recuerda. */
export function useCapas() {
    const [capas, setCapas] = useState(() => {
        try {
            const l = JSON.parse(localStorage.getItem(CLAVE)).filter((x) => TODAS.includes(x));
            return new Set(l.length ? l : ['guion']);
        } catch { return new Set(['guion']); }
    });
    useEffect(() => { localStorage.setItem(CLAVE, JSON.stringify([...capas])); }, [capas]);
    const alternar = (id) => setCapas((s) => {
        if (id === 'todo') return new Set(s.size === TODAS.length ? ['guion'] : TODAS);
        const n = new Set(s);
        if (!n.has(id)) n.add(id); else if (n.size > 1) n.delete(id);
        return n;
    });
    return { capas, alternar };
}

export default function Capas({ capas, onAlternar }) {
    return (
        <div className="prd-capas" role="group" aria-label="Capas del guion">
            {[...CAPAS, ['todo', 'Todo', Layers, '#FF3FA4']].map(([id, label, Icono, color]) => {
                const on = id === 'todo' ? capas.size === TODAS.length : capas.has(id);
                return (
                    <button key={id} type="button" aria-pressed={on} style={{ '--c': color }} onClick={() => onAlternar(id)}>
                        <Icono size={16} aria-hidden="true" />{label}
                    </button>
                );
            })}
        </div>
    );
}
