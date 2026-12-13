// El filtro por reglas de Seguir (Mario, 13/12/2026: «un superfiltro… voy agregando reglas y determino qué quiero
// visualizar», ADR-W574). Cada regla es una píldora en la misma fila: qué mirar, su valor y la cruz. Todas se
// cumplen a la vez. No hay «es / no es»: cada propiedad trae el control que le corresponde (tildes, un monto, un tiempo).
import { useState } from 'react';
import { Plus, RotateCcw, X } from 'lucide-react';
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
    if (def.tipo === 'lista') return [].concat(v ?? []).some(x => r.vals.includes(x));
    if (v == null) return false;
    const tope = Number(r.n) * (def.tipo === 'tiempo' ? DIAS[r.unidad] || 1 : 1);
    return r.op === 'mas' ? v > tope : v < tope;
});

/** Las reglas, recordadas en este navegador. `inicial()` arma las de la primera vez. */
export const useReglas = (clave, inicial) => {
    const [v, setV] = useState(() => {
        try { const x = JSON.parse(localStorage.getItem(clave)); if (Array.isArray(x)) return x; } catch { /* sin recuerdo */ }
        return inicial();
    });
    return [v, (n) => { setV(n); localStorage.setItem(clave, JSON.stringify(n)); }];
};

/**
 * props: [{ clave, label, icon, tipo: 'lista' | 'numero' | 'tiempo', opciones?, placeholder?, prefijo? }].
 * extra(regla): algo más al lado de su valor (las fechas de «Elegir fechas…»). porDefecto(): a qué vuelve «Restablecer».
 */
export default function Reglas({ props, reglas, onChange, extra, porDefecto, etiqueta = 'Filtros', elegirPropiedad = false }) {
    const cambiar = (id, cambio) => onChange(reglas.map(r => (r.id === id ? { ...r, ...cambio } : r)));
    const agregar = () => {
        const libre = props.find(p => !reglas.some(r => r.prop === p.clave)) || props[0];
        onChange([...reglas, nuevaRegla(libre.clave, { unidad: libre.unidad || 'meses' })]);
    };
    const opcionesProp = props.map(p => ({ value: p.clave, label: p.label, icon: p.icon, iconColor: p.color }));
    const base = porDefecto ? JSON.stringify(porDefecto().map(({ id, ...r }) => r)) : null; // eslint-disable-line no-unused-vars
    const distinto = base !== null && JSON.stringify(reglas.map(({ id, ...r }) => r)) !== base; // eslint-disable-line no-unused-vars
    return (
        <div className="rg" role="group" aria-label={etiqueta}>
            {reglas.map((r, i) => {
                const def = props.find(p => p.clave === r.prop) || props[0];
                return (
                    <span key={r.id} className={`rg-regla${reglaActiva(r, def) ? ' is-activa' : ''}`} style={{ '--c': def.color || '#8B5CF6' }}>
                        {i > 0 && <span className="rg-y" aria-hidden="true">y</span>}
                        <Select size="sm" className="rg-prop" value={def.clave} options={opcionesProp} label={`Regla ${i + 1}: qué mirar`}
                            onChange={(v) => cambiar(r.id, { prop: v, vals: [], n: '', op: 'mas', unidad: props.find(p => p.clave === v)?.unidad || 'meses' })} />
                        {def.tipo === 'lista' ? (
                            <Select size="sm" multiple className="rg-valor" value={r.vals.filter(v => def.opciones.some(o => o.value === v))} options={def.opciones}
                                onChange={vals => cambiar(r.id, def.seleccionar?.(r, vals) || { vals })}
                                label={def.label} placeholder={def.placeholder || 'Cualquiera'} />
                        ) : (
                            <>
                                <Select size="sm" className="rg-op" value={r.op} options={def.tipo === 'tiempo' ? OPS_TIEMPO : OPS_NUMERO}
                                    onChange={(op) => cambiar(r.id, { op })} label={`${def.label}: comparación`} />
                                <label className="rg-num">
                                    {def.prefijo && <span aria-hidden="true">{def.prefijo}</span>}
                                    <input type="number" inputMode="numeric" min="0" value={r.n} placeholder="0" aria-label={`${def.label}: cantidad`}
                                        onChange={(e) => cambiar(r.id, { n: e.target.value })} />
                                </label>
                                {def.tipo === 'tiempo' && (
                                    <Select size="sm" className="rg-op" value={r.unidad} options={UNIDADES} onChange={(unidad) => cambiar(r.id, { unidad })} label={`${def.label}: unidad`} />
                                )}
                            </>
                        )}
                        {extra?.(r, cambio => cambiar(r.id, cambio))}
                        <button type="button" className="rg-quitar" onClick={() => onChange(reglas.filter(x => x.id !== r.id))}
                            aria-label={`Quitar la regla ${def.label}`} title="Quitar"><X size={13} aria-hidden="true" /></button>
                    </span>
                );
            })}
            {elegirPropiedad ? (
                <Select size="sm" className="rg-agregar" value="" label="Agregar filtro"
                    options={[{ value: '', label: 'Agregar filtro', icon: <Plus size={14} /> }, ...opcionesProp]}
                    onChange={clave => {
                        const def = props.find(p => p.clave === clave);
                        if (def) onChange([...reglas, nuevaRegla(clave, { unidad: def.unidad || 'meses' })]);
                    }} />
            ) : (
                <button type="button" className="rg-mas" onClick={agregar}><Plus size={14} aria-hidden="true" />Regla</button>
            )}
            {distinto && (
                <button type="button" className="rg-reset" onClick={() => onChange(porDefecto())} title="Restablecer" aria-label="Restablecer los filtros">
                    <RotateCcw size={13} aria-hidden="true" />
                </button>
            )}
        </div>
    );
}
