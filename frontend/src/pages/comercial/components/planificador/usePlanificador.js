import { useCallback, useEffect, useMemo, useState } from 'react';
import { getPlanificador, getPlanificadorGuardado, guardarPlanificador } from '../../comercialApi';
import { perfilDeBase, proyectarMes, simular } from './modelo';
import { EXCLUYE } from './palancas';
import { conDiasMenos, diasDelMes, fiestasDe, mesesAdelante } from './series';

export const MESES_SIM = 4;

/** Un valor como texto estable (claves ordenadas, números como texto) para comparar lo guardado. */
const texto = (v) => (v && typeof v === 'object'
    ? JSON.stringify(Object.keys(v).sort().map(k => [k, String(v[k])]))
    : String(v ?? ''));

/**
 * Pone o saca un valor. `soltar(clave, claves)`: las que se sueltan al poner esa, porque dicen lo mismo
 * de otra forma (agendas ↔ % que agenda, objetivo de ventas ↔ cierre). Sacar un valor no suelta nada.
 */
const poner = (set, soltar = () => []) => (clave, valor) => set(p => {
    const vacio = valor === null || valor === undefined || valor === '';
    const fuera = new Set([clave, ...(vacio ? [] : soltar(clave, Object.keys(p)))]);
    const siguiente = Object.fromEntries(Object.entries(p).filter(([k]) => !fuera.has(k)));
    return vacio ? siguiente : { ...siguiente, [clave]: valor };
});

const deSetters = (claves) => claves.filter(k => k.startsWith('set_'));
const PARES = { ventas_sem: 'cierre', cierre: 'ventas_sem', cuotas_sem: 'cuotas', cuotas: 'cuotas_sem' };

/** Simulación: los objetivos por setter reemplazan a las agendas de Setting y su %, y al revés. */
const soltarSim = (clave, claves) => {
    if (clave.startsWith('set_')) return ['ag_set', 'conv_set'];
    if (clave === 'ag_set' || clave === 'conv_set') return [EXCLUYE[clave], ...deSetters(claves)];
    return [EXCLUYE[clave], PARES[clave]].filter(Boolean);
};

/** Proyección: el objetivo de agendas reemplaza a los mensajes (o leads) que entran, y al revés. */
const soltarProy = (clave, claves) => {
    if (clave.startsWith('set_')) return ['ag_set', 'mensajes_set'];
    if (clave === 'ag_set') return ['mensajes_set', ...deSetters(claves)];
    if (clave === 'mensajes_set') return ['ag_set', ...deSetters(claves)];
    const par = { ag_ws: 'leads_ws', leads_ws: 'ag_ws', ventas_sem: 'close_rate', close_rate: 'ventas_sem' }[clave];
    return [par, PARES[clave]].filter(Boolean);
};

/**
 * Estado y cuentas del Planificador. Los ajustes y las palancas viven SOLO acá, en memoria: no se
 * guardan ni viajan al servidor, así que recargar la página los deshace.
 */
/** Lo guardado de las fiestas: una lista de días, un número (de antes) o vacío («las del mes»). */
const tocadoDias = (v) => {
    if (Array.isArray(v)) return v;
    return v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v);
};

export default function usePlanificador(permitido) {
    const [datos, setDatos] = useState(null);
    const [falla, setFalla] = useState(false);
    // Proyección: con qué se proyecta lo que falta del mes, y los ajustes de «¿Y si…?».
    const [modo, setModo] = useState('30');
    const [ajustes, setAjustes] = useState({});
    // Días de fiesta de este mes (ADR-W560, ADR-W562): lista de días; null = los marcados del mes.
    const [fiestas, setFiestas] = useState(null);
    // Simulación: la base, las palancas y el mes que se mira.
    const [linea, setLinea] = useState('30');
    const [palancas, setPalancas] = useState({});
    const [foco, setFoco] = useState(1);
    const [meta, setMeta] = useState('');
    const [metaProy, setMetaProy] = useState('');
    // Lo guardado de cada pestaña (compartido por la dirección, ADR-W550): se aplica al entrar.
    const [guardado, setGuardado] = useState({});
    const [guardando, setGuardando] = useState(null);

    const pedir = useCallback(() => getPlanificador().then(setDatos).catch(() => setFalla(true)), []);
    useEffect(() => { if (permitido) pedir(); }, [permitido, pedir]);
    useEffect(() => {
        if (!permitido) return;
        getPlanificadorGuardado().then((g) => {
            const pr = g?.proyeccion?.valor;
            const si = g?.simulacion?.valor;
            if (pr) { setModo(pr.modo || '30'); setAjustes(pr.ajustes || {}); setMetaProy(pr.meta || ''); setFiestas(tocadoDias(pr.fiestas)); }
            if (si) { setLinea(si.linea || '30'); setPalancas(si.palancas || {}); setMeta(si.meta || ''); }
            setGuardado(g || {});
        }).catch(() => setGuardado({}));
    }, [permitido]);

    const actual = useMemo(() => ({
        proyeccion: { modo, ajustes, meta: metaProy, fiestas: fiestas ?? '' },
        simulacion: { linea, palancas, meta },
    }), [modo, ajustes, metaProy, fiestas, linea, palancas, meta]);
    const guardar = useCallback((clave) => {
        setGuardando(clave);
        guardarPlanificador(clave, actual[clave])
            .then((r) => setGuardado(g => ({ ...g, [clave]: r })))
            .catch(() => setGuardando('error'))
            .finally(() => setGuardando(x => (x === clave ? null : x)));
    }, [actual]);
    // Sin guardar: lo marcado no es lo guardado (sin nada guardado, lo vacío cuenta como guardado).
    const sinGuardar = (clave) => {
        const g = guardado[clave]?.valor || (clave === 'proyeccion' ? { modo: '30', ajustes: {}, meta: '' } : { linea: '30', palancas: {}, meta: '' });
        return Object.keys(actual[clave]).some(k => texto(actual[clave][k]) !== texto(g[k] ?? (typeof actual[clave][k] === 'object' ? {} : '')));
    };
    const cargar = useCallback(() => { setFalla(false); pedir(); }, [pedir]);

    const dias = useMemo(() => {
        if (!datos) return null;
        const d = diasDelMes(datos.hoy);
        return conDiasMenos(d, fiestasDe(d, fiestas));
    }, [datos, fiestas]);
    const proy = useMemo(() => (datos ? proyectarMes(datos, dias, modo, ajustes) : null), [datos, dias, modo, ajustes]);
    const meses = useMemo(() => (datos ? mesesAdelante(datos.hoy, MESES_SIM) : []), [datos]);
    const sim = useMemo(() => {
        if (!datos) return null;
        const { perfil, respaldo } = perfilDeBase(datos, linea);
        return perfil ? { perfil, respaldo, ...simular(datos, perfil, meses, palancas) } : null;
    }, [datos, linea, meses, palancas]);

    return {
        datos, falla, cargar, dias, proy, modo, setModo, ajustes, setFiestas,
        ajustar: useMemo(() => poner(setAjustes, soltarProy), []), limpiarAjustes: useCallback(() => setAjustes({}), []),
        sim, meses, linea, setLinea, palancas, mover: useMemo(() => poner(setPalancas, soltarSim), []),
        restablecer: useCallback(() => setPalancas({}), []), foco, setFoco, meta, setMeta, metaProy, setMetaProy,
        guardado, guardar, guardando, sinGuardar,
    };
}
