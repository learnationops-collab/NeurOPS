import { useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { Select } from '../../../components/standard';

const DIAS = { dias: 1, semanas: 7, meses: 30 };
const UNIDADES = [{ value: 'dias', label: 'días' }, { value: 'semanas', label: 'semanas' }, { value: 'meses', label: 'meses' }];
const OPS_TIEMPO = [{ value: 'mas', label: 'hace más de' }, { value: 'menos', label: 'hace menos de' }];
const OPS_NUMERO = [{ value: 'mas', label: 'más de' }, { value: 'menos', label: 'menos de' }];

let serie = 0;
export const nuevaRegla = (prop, extra = {}) => ({ id: `r${Date.now().toString(36)}${serie++}`, prop, vals: [], op: 'mas', n: '', unidad: 'meses', ...extra });

/** ¿La regla ya filtra algo? Una recién agregada, sin valor, deja pasar todo. */
export const reglaActiva = (r, def) => (def?.tipo === 'lista' ? r.vals.length > 0 : r.n !== '' && !Number.isNaN(Number(r.n)));

/** ¿El item cumple todas las reglas? `props`: las definiciones ({ clave, tipo, valor(item) }). */
export const pasaReglas = (item, reglas, props) => reglas.every(r => {
    const def = props.find(p => p.clave === r.prop);
    if (!def || !def.valor || !reglaActiva(r, def)) return true;
    const v = def.valor(item);
    if (def.tipo === 'lista') {
        const coincide = [].concat(v ?? []).some(x => r.vals.includes(x));
        return r.op === 'no' ? !coincide : coincide;
    }
    if (v == null) return false;
    const tope = Number(r.n) * (def.tipo === 'tiempo' ? DIAS[r.unidad] || 1 : 1);
    return r.op === 'mas' ? v > tope : v < tope;
});


export const grupo = (hijos, op = 'y') => ({ id: nuevaRegla().id, hijos, op });
export const hojas = nodo => nodo.hijos ? nodo.hijos.flatMap(hojas) : [nodo];
export const activa = r => !!(r.vals.length || r.n !== '');

// Las reglas incompletas tampoco participan en una disyunción.
export function compilar(nodo, evaluar, combinar) {
    if (!nodo.hijos) return activa(nodo) ? evaluar(nodo) : null;
    const pruebas = nodo.hijos.map(h => compilar(h, evaluar, combinar)).filter(Boolean);
    if (!pruebas.length) return null;
    if (combinar) return combinar(nodo.op, pruebas);
    return nodo.op === 'o' ? item => pruebas.some(p => p(item)) : item => pruebas.every(p => p(item));
}

// Las vistas guardadas combinaban tipo, pagos y actividad en el mismo campo.
// Al negar (A y B) se necesita (no A o no B), también dentro de grupos.
function separarTipo(nodo) {
    if (nodo.hijos) return { ...nodo, hijos: nodo.hijos.map(separarTipo) };
    const combinadas = {
        sena_activa: ['sena', 'actividad', 'con'], sena_inactiva: ['sena', 'actividad', 'sin'],
        nuevas: ['cuota', 'pagos', 'sin'], pagando: ['cuota', 'pagos', 'con'],
    };
    if (nodo.prop !== 'tipo' || !nodo.vals.some(v => combinadas[v])) return nodo;
    const negada = nodo.op === 'no';
    const regla = (prop, v) => nuevaRegla(prop, { vals: [v], op: nodo.op });
    const opciones = nodo.vals.map(v => {
        if (!combinadas[v]) return regla('tipo', v);
        const [tipo, campo, valor] = combinadas[v];
        return grupo([regla('tipo', tipo), regla(campo, valor)], negada ? 'o' : 'y');
    });
    return opciones.length === 1 ? opciones[0] : grupo(opciones, negada ? 'y' : 'o');
}

export function usePersonal(clave, inicial) {
    const { user } = useAuth();
    const key = 'seguir:' + user?.id + ':' + clave;
    const [valor, setValor] = useState(() => {
        try {
            const dato = JSON.parse(localStorage.getItem(key));
            if (dato && clave === 'cuotas') return separarTipo(dato);
            if (dato && clave === 'cuotas-vistas') return dato.map(v => ({ ...v, arbol: separarTipo(v.arbol) }));
            if (dato) return dato;
        } catch { /* sin recuerdo */ }
        return inicial();
    });
    return [valor, nuevo => {
        setValor(nuevo);
        if (user?.id) localStorage.setItem(key, JSON.stringify(nuevo));
    }];
}

export default function CamposRegla({ props, r, modificar, extra }) {
    const def = props.find(p => p.clave === r.prop) || props[0];
    const opcionesProp = props.map(p => ({ value: p.clave, label: p.label, icon: p.icon, iconColor: p.color }));
    return (
        <div className={def.tipo === 'lista' && def.valor ? 'rg rg-lista' : 'rg'} style={{ '--c': def.color || '#8B5CF6' }}>
            <Select size="sm" className="rg-prop" value={def.clave} options={opcionesProp} label="Campo de la regla"
                onChange={(v) => modificar({ prop: v, vals: [], n: '', op: 'mas', unidad: props.find(p => p.clave === v)?.unidad || 'meses' })} />
            {def.tipo === 'lista' ? <>
                {def.valor && <Select size="sm" label="Condición" value={r.op === 'no' ? 'no' : 'es'}
                    options={[{ value: 'es', label: 'Es' }, { value: 'no', label: 'No es' }]}
                    onChange={op => modificar({ op })} />}
                <Select size="sm" multiple className="rg-valor" value={r.vals.filter(v => def.opciones.some(o => o.value === v))} options={def.opciones}
                    onChange={vals => modificar(def.seleccionar?.(r, vals) || { vals })}
                    label={def.label} placeholder={def.placeholder || 'Cualquiera'} />
            </> : (
                <>
                    <Select size="sm" className="rg-op" value={r.op} options={def.tipo === 'tiempo' ? OPS_TIEMPO : OPS_NUMERO}
                        onChange={(op) => modificar({ op })} label={`${def.label}: comparación`} />
                    <label className="rg-num">
                        {def.prefijo && <span aria-hidden="true">{def.prefijo}</span>}
                        <input type="number" inputMode="numeric" min="0" value={r.n} placeholder="0" aria-label={`${def.label}: cantidad`}
                            onChange={(e) => modificar({ n: e.target.value })} />
                    </label>
                    {def.tipo === 'tiempo' && (
                        <Select size="sm" className="rg-op" value={r.unidad} options={UNIDADES} onChange={(unidad) => modificar({ unidad })} label={`${def.label}: unidad`} />
                    )}
                </>
            )}
            {def.ayuda && <small className="rf-ayuda">{def.ayuda}</small>}
            {extra?.(r, modificar)}
        </div>
    );
}
