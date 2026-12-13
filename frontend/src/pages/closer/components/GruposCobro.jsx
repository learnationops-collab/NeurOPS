import { useState } from 'react';
import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { Button, IconButton, Input, Select } from '../../../components/standard';
import Reglas, { nuevaRegla, useReglas } from './Reglas';

export const grupoInicial = () => [nuevaRegla('vence')];
const dias = [0, 7, 14, 30, 45];
const atras = dias.map(value => ({ value, label: value ? value + ' días atrás' : 'Desde hoy' }));
const adelante = dias.map(value => ({ value, label: value ? value + ' días adelante' : 'Hasta hoy' }));

export default function GruposCobro({ grupos, cambiar, propiedades, orden, setOrden, hoy, limite, limpiar }) {
    const [vistas, guardar] = useReglas('seguir:cuotas-vistas', () => []);
    const [nombre, setNombre] = useState('');
    const [editando, editar] = useState(false);
    const actual = vistas.find(v => v.nombre === nombre.trim());
    const aplicada = actual && JSON.stringify([actual.grupos, actual.orden]) === JSON.stringify([grupos, orden]);
    const actualizar = (indice, reglas) => cambiar(grupos.map((g, i) => i === indice ? reglas : g));
    const guardarVista = e => {
        e.preventDefault();
        if (!nombre.trim()) return;
        guardar([...vistas.filter(v => v !== actual), { nombre: nombre.trim(), grupos, orden }]);
        editar(false);
    };
    return (
        <div className="cz-grupos">
            {grupos.map((grupo, i) => (
                <div key={i} className="cz-grupo">
                    {grupos.length > 1 && <strong>{i ? 'O' : 'Si'}</strong>}
                    <Reglas elegirPropiedad props={propiedades} reglas={grupo} etiqueta={`Grupo ${i + 1}`}
                        onChange={reglas => actualizar(i, reglas)}
                        extra={(r, modificar) => r.prop === 'vence' && <>
                            {r.vals.includes('ventana') && (
                                <span className="sg-cuotas__fechas">
                                    <Select size="sm" value={r.atras ?? 7} label="Días hacia atrás" options={atras}
                                        onChange={valor => modificar({ atras: valor })} />
                                    <span>Hoy</span>
                                    <Select size="sm" value={r.adelante ?? 7} label="Días hacia adelante" options={adelante}
                                        onChange={valor => modificar({ adelante: valor })} />
                                </span>
                            )}
                            {r.vals.includes('rango') && (
                                <span className="sg-cuotas__fechas">
                                    <Input variant="date" type="date" value={r.desde || hoy} max={r.hasta || hoy}
                                        onChange={e => e.target.value && modificar({ desde: e.target.value })} aria-label="Desde" />
                                    <span aria-hidden="true">→</span>
                                    <Input variant="date" type="date" value={r.hasta || hoy} min={r.desde || hoy} max={limite}
                                        onChange={e => e.target.value && modificar({ hasta: e.target.value })} aria-label="Hasta" />
                                </span>
                            )}
                        </>} />
                    {grupos.length > 1 && <IconButton icon={<Trash2 size={14} />} label={`Eliminar grupo ${i + 1}`}
                        size="sm" onClick={() => cambiar(grupos.filter((_, j) => j !== i))} />}
                </div>
            ))}
            <div className="cz-guardar">
                <Button variant="ghost" icon={<Plus size={14} />} onClick={() => cambiar([...grupos, grupoInicial()])}>Otro grupo (o)</Button>
                <IconButton icon={<RotateCcw size={14} />} label="Restablecer filtros" title="Restablecer filtros" size="sm"
                    onClick={() => { limpiar(); setNombre(''); editar(false); }} />
                {vistas.length > 0 && <Select size="sm" label="Filtros guardados" value={aplicada ? actual.nombre : ''}
                    options={[{ value: '', label: 'Filtros guardados' }, ...vistas.map(v => ({ value: v.nombre, label: v.nombre }))]}
                    onChange={valor => {
                        setNombre(valor);
                        const vista = vistas.find(v => v.nombre === valor);
                        if (vista) { cambiar(vista.grupos); setOrden(vista.orden); }
                    }} />}
                <Button variant="secondary" icon={<Save size={14} />} onClick={() => editar(!editando)}>Guardar filtro</Button>
                {editando && <form onSubmit={guardarVista}>
                    <Input placeholder="Nombre del filtro" aria-label="Nombre del filtro" value={nombre}
                        maxLength={48} onChange={e => setNombre(e.target.value)} />
                    <Button type="submit" disabled={!nombre.trim()}>{actual ? 'Actualizar' : 'Guardar'}</Button>
                    {actual && <Button variant="danger" onClick={() => {
                        guardar(vistas.filter(v => v !== actual));
                        setNombre('');
                    }}>Eliminar</Button>}
                </form>}
            </div>
        </div>
    );
}
