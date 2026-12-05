// «Si ningún horario le sirve» (ADR-W370): closers cuyos horarios el lead ve recién cuando toca «Ningún horario me
// sirve» en el calendario (o si la estrategia no tiene ninguno). Las agendas que toma desde ahí son de ellos.
import { closers, esTriage } from '../../core/datos';
import { almacen, useDatos, usePermisos } from '../../data/hooks';
import { Icono } from '../../ui/base';
import { Chip, IconButton, Select } from '../../../../components/standard';

export default function Respaldo({ g }) {
    const { d } = useDatos();
    const { lectura } = usePermisos();
    const ps = (g.respaldo && g.respaldo.ps) || [];
    const elegidos = ps.map(id => d.personas.find(p => p.id === id)).filter(Boolean);
    const ops = closers(d).filter(p => !esTriage(d, p) && !ps.includes(p.id) && !g.miembros.includes(p.id))
        .map(p => ({ value: p.id, label: p.nombre }));
    const guardar = (nuevos) => almacen.editar('grupos', g.id, { respaldo: nuevos.length ? { ps: nuevos } : {} }, true);
    if (lectura && !ps.length) return null;
    return (
        <div className="pr-regla" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
            data-tip="Si ningún horario le sirve|Sus horarios aparecen solo cuando el lead toca «Ningún horario me sirve». Las agendas que toma desde ahí son suyas.">
            <span>Si ningún horario le sirve:</span>
            {elegidos.map(p => (
                <span key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                    <Chip subtle>{p.nombre}</Chip>
                    {!lectura && <IconButton size="sm" label={'Quitar a ' + p.nombre + ' de «Si ningún horario le sirve»'} icon={<Icono n="x" s={12} />}
                        onClick={() => guardar(ps.filter(x => x !== p.id))} />}
                </span>
            ))}
            {!lectura && ops.length > 0 && (
                <Select size="sm" label={'Sumar closer a «Si ningún horario le sirve» de ' + g.nombre} value=""
                    options={[{ value: '', label: elegidos.length ? 'Sumar otro' : 'Nadie' }, ...ops]}
                    onChange={v => v && guardar(ps.concat([v]))} />
            )}
        </div>
    );
}
