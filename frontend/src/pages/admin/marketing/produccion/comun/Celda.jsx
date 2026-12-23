import { Select } from '../../../../../components/standard';
import { ESTADOS, estadoDe, valoresDe } from '../datos/modelo';
import { cambiarEstado, fijarCriterio } from '../datos/acciones';
import { Icono, iconoDeValor } from './iconos';

/** Un valor que se cambia tocándolo: el desplegable estándar con forma de chip del color del valor. */
export function Celda({ color, vacia, className = '', ...rest }) {
    return <Select size="sm" className={`prd-celda${vacia ? ' is-vacia' : ''} ${className}`} style={{ '--c': color }} placeholder="—" {...rest} />;
}

const ESTADOS_MANO = ESTADOS.map((e) => ({ value: e.id, label: e.label, icon: <Icono n={e.icono} />, iconColor: e.color }));

export function CeldaEstado({ c }) {
    const e = estadoDe(c.estado);
    return <Celda label={`Estado de ${c.nombre || 'sin nombre'}`} color={e.color} value={e.id} options={ESTADOS_MANO} onChange={(v) => cambiarEstado(c.id, v)} />;
}

export function CeldaCriterio({ c, k }) {
    const v = valoresDe(c, k.id);
    return (
        <Celda label={k.nombre} color={k.color} vacia={!v.length} multiple={k.varios} value={k.varios ? v : (v[0] || '')}
            options={[...(k.varios ? [] : [{ value: '', label: '—' }]), ...k.valores.map((x) => ({ value: x.id, label: x.label, icon: iconoDeValor(k, x), iconColor: k.color }))]}
            onChange={(x) => fijarCriterio('creativos', c.id, k.id, x)} />
    );
}
