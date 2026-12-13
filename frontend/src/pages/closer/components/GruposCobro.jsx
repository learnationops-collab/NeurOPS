import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Copy, Layers, ListFilter, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, Input, Select } from '../../../components/standard';
import useEnPantalla from '../../../components/ui/useEnPantalla';
import CamposRegla, { activa, grupo, hojas, nuevaRegla, usePersonal } from './Reglas';

const dias = [0, 7, 14, 30, 45];
const atras = dias.map(value => ({ value, label: value ? value + ' días atrás' : 'Desde hoy' }));
const adelante = dias.map(value => ({ value, label: value ? value + ' días adelante' : 'Hasta hoy' }));


const conectores = [{ value: 'y', label: 'Y' }, { value: 'o', label: 'O' }];
const copiar = n => n.hijos ? grupo(n.hijos.map(copiar), n.op) : { ...n, id: nuevaRegla().id };

function Acciones({ hijo, quitar, duplicar, agrupar }) {
    const ref = useEnPantalla();
    const ancla = useRef(null);
    const [abierto, abrir] = useState(false);
    useCerrar(ancla, abierto, abrir);
    return <div className="rf-ancla" ref={ancla}>
        <IconButton size="sm" label={hijo.hijos ? 'Opciones del grupo' : 'Opciones de regla'}
            icon={<MoreHorizontal size={16} />} aria-expanded={abierto} onClick={() => abrir(!abierto)} />
        {abierto && <div ref={ref} className="rf-menu" onClick={() => abrir(false)}>
            <button type="button" onClick={quitar}><Trash2 size={14} />Eliminar</button>
            <button type="button" onClick={duplicar}><Copy size={14} />Duplicar</button>
            {!hijo.hijos && <button type="button" onClick={agrupar}><Layers size={14} />Convertir en grupo</button>}
        </div>}
    </div>;
}

export function useCerrar(ancla, abierto, abrir) {
    useEffect(() => {
        if (!abierto) return;
        const fuera = e => { if (!ancla.current?.contains(e.target)) abrir(false); };
        const tecla = e => { if (e.key === 'Escape' && !e.defaultPrevented) abrir(false); };
        document.addEventListener('pointerdown', fuera);
        document.addEventListener('keydown', tecla);
        return () => {
            document.removeEventListener('pointerdown', fuera);
            document.removeEventListener('keydown', tecla);
        };
    }, [ancla, abierto, abrir]);
}

function Grupo({ nodo, cambiar, propiedades, extra, cabecera }) {
    const [plegado, plegar] = useState(false);
    const { hijos, op } = nodo;
    const actualizar = lista => cambiar({ ...nodo, hijos: lista });
    const nueva = () => {
        const def = propiedades.find(p => !hijos.some(h => h.prop === p.clave)) || propiedades[0];
        return nuevaRegla(def.clave, { unidad: def.unidad || 'meses' });
    };
    const sumar = <div className="rf-sumar">
        <button type="button" onClick={() => { plegar(false); actualizar([...hijos, nueva()]); }}>
            <Plus size={15} />{cabecera ? 'Regla' : 'Agregar regla'}
        </button>
        <button type="button" onClick={() => { plegar(false); actualizar([...hijos, grupo([nueva()])]); }}>
            <Layers size={14} />Grupo
        </button>
    </div>;
    return <div className={cabecera ? 'rf-grupo rf-subgrupo' : 'rf-grupo'}>
        {cabecera && <div className="rf-cab">
            {cabecera.union}
            <button type="button" className="rf-plegar" aria-expanded={!plegado} onClick={() => plegar(!plegado)}>
                <ChevronDown size={14} />Grupo {cabecera.indice}
            </button>
            {sumar}
            {cabecera.acciones}
        </div>}
        {!plegado && hijos.map((h, i) => {
            const reemplazar = (...otros) => actualizar([...hijos.slice(0, i), ...otros, ...hijos.slice(i + 1)]);
            const union = !i ? <span className="rf-donde">Donde</span> :
                <Select className="rf-union" size="sm" label="Cómo combinar el grupo" value={op}
                    options={conectores} onChange={valor => cambiar({ ...nodo, op: valor })} />;
            const acciones = <Acciones hijo={h} quitar={() => reemplazar()} duplicar={() => reemplazar(h, copiar(h))}
                agrupar={() => reemplazar(grupo([h]))} />;
            if (h.hijos) return <Grupo key={h.id} nodo={h} cambiar={reemplazar} propiedades={propiedades} extra={extra}
                cabecera={{ union, acciones, indice: hijos.slice(0, i + 1).filter(x => x.hijos).length }} />;
            return <div key={h.id} className="rf-fila">
                {union}
                <CamposRegla props={propiedades} r={h} modificar={parche => reemplazar({ ...h, ...parche })} extra={extra} />
                {acciones}
            </div>;
        })}
        {!cabecera && sumar}
    </div>;
}

export default function GruposCobro({ clave, arbol, cambiar, propiedades, orden, setOrden, hoy, limite, limpiar }) {
    const [vistas, guardar] = usePersonal(clave + '-vistas', () => []);
    const [nombre, setNombre] = useState('');
    const [editando, editar] = useState(false);
    const [abierto, abrir] = useState(false);
    const ref = useEnPantalla();
    const ancla = useRef(null);
    useCerrar(ancla, abierto, abrir);
    const actual = vistas.find(v => v.nombre === nombre.trim());
    const pendiente = actual && (JSON.stringify(actual.arbol) !== JSON.stringify(arbol)
        || actual.orden.col !== orden.col || actual.orden.dir !== orden.dir);
    const cantidad = hojas(arbol).filter(activa).length;
    const guardarVista = e => {
        e.preventDefault();
        if (!nombre.trim()) return;
        guardar([...vistas.filter(v => v !== actual), { nombre: nombre.trim(), arbol, orden }]);
        setNombre(nombre.trim());
        editar(false);
        abrir(false);
    };
    const extra = (r, modificar) => r.prop === 'vence' && <>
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
    </>;
    return <div className="rf-ancla" ref={ancla}>
        <button type="button" className="rf-boton" aria-expanded={abierto} onClick={() => abrir(!abierto)}>
            <ListFilter size={16} />{cantidad ? cantidad + (cantidad === 1 ? ' regla' : ' reglas') : 'Filtro'}<ChevronDown size={13} />
            {pendiente && <i title="Cambios sin guardar" />}
        </button>
        {abierto && <div ref={ref} className="rf-panel" role="dialog" aria-label="Filtros">
            <div className="rf-contenido"><Grupo nodo={arbol} cambiar={cambiar} propiedades={propiedades} extra={extra} /></div>
            <div className="cz-guardar">
                {vistas.length > 0 && <Select size="sm" label="Filtros guardados" value={actual?.nombre || ''}
                    options={[{ value: '', label: 'Guardados' }, ...vistas.map(v => ({ value: v.nombre, label: v.nombre }))]}
                    onChange={valor => {
                        setNombre(valor);
                        editar(false);
                        const vista = vistas.find(v => v.nombre === valor);
                        if (vista) { cambiar(vista.arbol); setOrden(vista.orden); }
                    }} />}
                <button type="button" className="rf-reset" onClick={() => {
                    if (actual) { cambiar(actual.arbol); setOrden(actual.orden); }
                    else limpiar();
                    editar(false);
                }}>Restablecer</button>
                <IconButton size="sm" icon={<Trash2 size={14} />} label="Limpiar reglas" title="Limpiar reglas"
                    onClick={() => { limpiar(); setNombre(''); editar(false); }} />
                {!editando && <Button variant="primary" onClick={() => editar(true)}>Guardar</Button>}
                {editando && <form onSubmit={guardarVista}>
                    <Input placeholder="Nombre del filtro" aria-label="Nombre del filtro" value={nombre}
                        maxLength={48} onChange={e => setNombre(e.target.value)} />
                    <Button variant="primary" type="submit" disabled={!nombre.trim()}>{actual ? 'Actualizar' : 'Guardar'}</Button>
                    {actual && <Button type="button" variant="danger" onClick={() => {
                        guardar(vistas.filter(v => v !== actual));
                        setNombre('');
                        editar(false);
                    }}>Eliminar filtro</Button>}
                </form>}
            </div>
        </div>}
    </div>;
}
