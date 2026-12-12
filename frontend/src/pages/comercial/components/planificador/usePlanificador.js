import { useCallback, useEffect, useMemo, useState } from 'react';
import { getPlanificador } from '../../comercialApi';
import { perfilDeBase, proyectarMes, simular } from './modelo';
import { diasDelMes, mesesAdelante } from './series';

export const MESES_SIM = 4;
// Capacidad libre de los closers hoy, de arranque. Es un supuesto y se cambia en pantalla.
export const HOLGURA_INICIAL = 20;

const poner = (set) => (clave, valor) => set(p => {
    const siguiente = { ...p };
    if (valor === null || valor === undefined || valor === '') delete siguiente[clave];
    else siguiente[clave] = valor;
    return siguiente;
});

/**
 * Estado y cuentas del Planificador. Los ajustes y las palancas viven SOLO acá, en memoria: no se
 * guardan ni viajan al servidor, así que recargar la página los deshace.
 */
export default function usePlanificador(permitido) {
    const [datos, setDatos] = useState(null);
    const [falla, setFalla] = useState(false);
    // Proyección: con qué se proyecta lo que falta del mes, y los ajustes de «¿Y si…?».
    const [modo, setModo] = useState('30');
    const [ajustes, setAjustes] = useState({});
    // Simulación: la base, las palancas, la capacidad libre y el mes que se mira.
    const [linea, setLinea] = useState('30');
    const [palancas, setPalancas] = useState({});
    const [holgura, setHolgura] = useState(HOLGURA_INICIAL);
    const [foco, setFoco] = useState(1);
    const [meta, setMeta] = useState('');

    const pedir = useCallback(() => getPlanificador().then(setDatos).catch(() => setFalla(true)), []);
    useEffect(() => { if (permitido) pedir(); }, [permitido, pedir]);
    const cargar = useCallback(() => { setFalla(false); pedir(); }, [pedir]);

    const dias = useMemo(() => (datos ? diasDelMes(datos.hoy) : null), [datos]);
    const proy = useMemo(() => (datos ? proyectarMes(datos, dias, modo, ajustes) : null), [datos, dias, modo, ajustes]);
    const meses = useMemo(() => (datos ? mesesAdelante(datos.hoy, MESES_SIM) : []), [datos]);
    const sim = useMemo(() => {
        if (!datos) return null;
        const { perfil, respaldo } = perfilDeBase(datos, linea);
        return perfil ? { perfil, respaldo, ...simular(datos, perfil, meses, palancas, holgura / 100) } : null;
    }, [datos, linea, meses, palancas, holgura]);

    return {
        datos, falla, cargar, dias, proy, modo, setModo, ajustes,
        ajustar: useMemo(() => poner(setAjustes), []), limpiarAjustes: useCallback(() => setAjustes({}), []),
        sim, meses, linea, setLinea, palancas, mover: useMemo(() => poner(setPalancas), []),
        restablecer: useCallback(() => setPalancas({}), []), holgura, setHolgura, foco, setFoco, meta, setMeta,
    };
}
