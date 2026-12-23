import { useState } from 'react';
import { Copy, Trash2, X } from 'lucide-react';
import { Button, IconButton, Select, toast } from '../../../../../components/standard';
import { cambiarVarios, duplicarCreativo, fijarCriterio } from '../datos/acciones';
import { docDe } from '../datos/store';
import { ESTADOS, estadoDe } from '../datos/modelo';

const cuantos = (n) => `${n} ${n === 1 ? 'creativo' : 'creativos'}`;

/** Lo que se hace con varios a la vez: estado, característica, duplicar y borrar. */
export default function BarraSeleccion({ ids, crits, onSoltar }) {
    const [crit, setCrit] = useState('');
    const k = crits.find((x) => x.id === crit);
    const poner = (valor) => {
        ids.forEach((id) => {
            const hoy = [].concat(docDe('creativos', id)?.criterios?.[crit] ?? []);
            fijarCriterio('creativos', id, crit, k.varios ? [...new Set([...hoy, valor])] : valor);
        });
        toast(`${k.nombre}: ${k.valores.find((v) => v.id === valor)?.label} en ${cuantos(ids.length)}`);
        setCrit('');
    };
    return (
        <div className="prd-elegidos" role="toolbar" aria-label="Con los elegidos">
            <b>{ids.length} {ids.length === 1 ? 'elegido' : 'elegidos'}</b>
            <Select size="sm" label="Cambiar estado" value="" options={[{ value: '', label: 'Cambiar estado' }, ...ESTADOS.map((e) => ({ value: e.id, label: e.label }))]}
                onChange={(v) => { if (v) { cambiarVarios(ids, 'estado', v, `${cuantos(ids.length)} a ${estadoDe(v).label}`); onSoltar(); } }} />
            <Select size="sm" label="Característica" value={crit} onChange={setCrit}
                options={[{ value: '', label: 'Característica' }, ...crits.filter((x) => x.valores.length).map((x) => ({ value: x.id, label: x.nombre }))]} />
            {k && <Select size="sm" label={k.nombre} value="" options={[{ value: '', label: 'Elegí el valor' }, ...k.valores.map((v) => ({ value: v.id, label: v.label }))]} onChange={(v) => v && poner(v)} />}
            <Button variant="ghost" icon={<Copy size={15} aria-hidden="true" />}
                onClick={() => { ids.forEach(duplicarCreativo); toast(`${cuantos(ids.length)} con copia, en Redacción`); onSoltar(); }}>Duplicar</Button>
            <Button variant="ghost" icon={<Trash2 size={15} aria-hidden="true" />}
                onClick={() => { cambiarVarios(ids, 'borrado', new Date().toISOString(), `${cuantos(ids.length)} en la papelera`); onSoltar(); }}>Borrar</Button>
            <IconButton size="sm" label="Soltar la selección" icon={<X size={15} aria-hidden="true" />} onClick={onSoltar} />
        </div>
    );
}
