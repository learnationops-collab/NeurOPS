// Quién entra en Comparativas (ADR-W447): la misma píldora de personas de Analizar, que en esta pestaña tilda a varias
// en vez de elegir una. Reemplaza al «Quién entra» del viejo Configurar. Siempre queda al menos una persona.
import { Users } from 'lucide-react';
import { PillMenu } from '../Shared';

const TODOS = 'all';

export default function PildoraQuienEntra({ filas, config, onCambiar }) {
    const ids = filas.map(f => f.id);
    const fuera = config.excluidos.filter(id => ids.includes(id));
    const entran = filas.filter(f => !fuera.includes(f.id));
    const texto = !fuera.length ? 'Todo el equipo'
        : entran.length === 1 ? entran[0].nombre : `${entran.length} de ${filas.length}`;

    const elegir = (key) => {
        if (key === TODOS) return onCambiar({ ...config, excluidos: [] });
        const id = ids.find(x => String(x) === key);
        if (fuera.includes(id)) return onCambiar({ ...config, excluidos: fuera.filter(x => x !== id) });
        if (entran.length > 1) onCambiar({ ...config, excluidos: [...fuera, id] });
    };

    return (
        <PillMenu icono={<Users size={14} />} texto={texto} rotulo="quién entra" onChange={elegir}
            marcados={[...(fuera.length ? [] : [TODOS]), ...entran.map(f => String(f.id))]}
            opciones={[{ key: TODOS, label: 'Todo el equipo' }, ...filas.map(f => ({ key: String(f.id), label: f.nombre }))]} />
    );
}
