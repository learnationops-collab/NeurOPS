// La tabla de las Comparativas (ADR-W446): una fila por persona, una columna por métrica prendida. Cada celda
// lleva su cifra y una barra contra la mejor de la columna; la mejor en verde, la más baja en rojo (o contra
// la meta, si tiene). El encabezado ordena (otra vez, invierte); la celda abre la lista de esa persona.
import { useMemo } from 'react';
import { ArrowDownWideNarrow, ArrowUpNarrowWide } from 'lucide-react';
import { Delta, fmt, useMontado } from '../Shared';
import { DESTINOS_METRICA } from '../destinos';
import { cumpleMeta } from '../rankingConfig';
import { ICONO_METRICA } from './iconos';

const hay = (v) => v !== null && v !== undefined && !Number.isNaN(v);

function Avatar({ nombre, rol, fuera }) {
    return (
        <span className={`avatar ctab-avatar${fuera ? ' ctab-avatar--fuera' : ''}${rol === 'setters' ? ' ctab-avatar--setter' : ''}`}>
            {fmt.iniciales(nombre)}
        </span>
    );
}

export default function TablaComparativa({ columnas, filas, equipo, rol, yo, orden, activa, metas, onOrdenar, irAPersona }) {
    const montado = useMontado();
    const extremos = useMemo(() => {
        const salida = {};
        columnas.forEach(c => {
            const v = filas.map(f => f[c.key]).filter(hay);
            salida[c.key] = v.length ? { max: Math.max(...v), min: Math.min(...v) } : null;
        });
        return salida;
    }, [columnas, filas]);

    const tono = (c, valor) => {
        const cumple = cumpleMeta(valor, metas[c.key]);
        if (cumple !== null) return hay(valor) ? (cumple ? 'alta' : 'baja') : '';
        const ext = extremos[c.key];
        if (!ext || !hay(valor) || ext.max === ext.min || filas.length < 2) return '';
        return valor === ext.max ? 'alta' : valor === ext.min ? 'baja' : '';
    };

    const Flecha = orden === 'asc' ? ArrowUpNarrowWide : ArrowDownWideNarrow;
    const sinEquipo = filas.filter(f => f.fuera).map(f => f.nombre);

    return (
        <div className="mapa-scroll ctab-scroll">
            <table className="ctab" style={{ '--n': columnas.length }}>
                <thead>
                    <tr>
                        <th scope="col" className="ctab-pos"><span className="sr-only">Puesto</span></th>
                        <th scope="col" className="ctab-quien"><span className="sr-only">Persona</span></th>
                        {columnas.map(c => {
                            const on = c.key === activa;
                            const Icono = ICONO_METRICA[c.key];
                            return (
                                <th key={c.key} scope="col" className={on ? 'ctab-on' : undefined}
                                    aria-sort={on ? (orden === 'asc' ? 'ascending' : 'descending') : 'none'}>
                                    <button type="button" title={c.desc} onClick={() => onOrdenar(c.key)}>
                                        {Icono && <Icono className="ctab-th-ico" aria-hidden="true" />}
                                        <span>{c.etiqueta || c.label}</span>
                                        {on && <Flecha className="ctab-th-dir" aria-hidden="true" />}
                                    </button>
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {filas.map((f, i) => (
                        <tr key={f.id} style={{ '--i': i }} className={f.id === yo ? 'ctab-yo' : undefined}>
                            <td className="ctab-pos"><span className={i === 0 ? 'ctab-1' : undefined}>{i + 1}</span></td>
                            <th scope="row" className="ctab-quien">
                                <div className="ctab-quien__in">
                                    <Avatar nombre={f.nombre} rol={rol} fuera={f.fuera} />
                                    <span className="ctab-nombre" title={f.fuera ? 'No suma a la fila Equipo' : undefined}>
                                        {f.nombre}{f.id === yo && <em>vos</em>}
                                    </span>
                                </div>
                            </th>
                            {columnas.map(c => {
                                const valor = f[c.key];
                                const ext = extremos[c.key];
                                const largo = hay(valor) && ext?.max > 0 ? Math.max(3, (valor / ext.max) * 100) : 0;
                                const destino = DESTINOS_METRICA[rol]?.[c.variante || c.key];
                                const Celda = destino && irAPersona ? 'button' : 'span';
                                const accion = destino && irAPersona ? {
                                    type: 'button', onClick: () => irAPersona(f.id, destino),
                                    'aria-label': `${f.nombre}: ${c.label} ${fmt.porFormato(valor, c.formato)}. Abrir su lista`,
                                } : {};
                                return (
                                    <td key={c.key} className={`${tono(c, valor)}${c.key === activa ? ' ctab-on' : ''}`}>
                                        <Celda className="ctab-celda" title={c.desc} {...accion}>
                                            <span className="ctab-cifra">
                                                {hay(valor) ? fmt.porFormato(valor, c.formato) : <span className="ctab-nada">—</span>}
                                                {c.key === activa && <Delta delta={f.deltas?.[c.key]} />}
                                            </span>
                                            <span className="ctab-barra" aria-hidden="true"><i style={{ width: montado ? `${largo}%` : 0 }} /></span>
                                        </Celda>
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                    <tr>
                        <td className="ctab-pos" />
                        <th scope="row" className="ctab-quien">
                            <div className="ctab-quien__in">
                                <span className="ctab-nombre" title={sinEquipo.length ? `Sin ${sinEquipo.join(', ')}` : 'Todo el equipo, aunque no entre en la tabla'}>
                                    Equipo
                                </span>
                            </div>
                        </th>
                        {columnas.map(c => (
                            <td key={c.key} className={c.key === activa ? 'ctab-on' : undefined}>
                                <span className="ctab-celda">
                                    <span className="ctab-cifra">{hay(equipo[c.key]) ? fmt.porFormato(equipo[c.key], c.formato) : '—'}</span>
                                    {c.suma && <small>total</small>}
                                </span>
                            </td>
                        ))}
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}
