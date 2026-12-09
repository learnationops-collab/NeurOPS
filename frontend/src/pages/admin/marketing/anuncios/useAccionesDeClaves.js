import { useCallback } from 'react';
import toast from 'react-hot-toast';
import { agruparPalabraClave, archivarPalabraClave, mensajeDeError } from './marketingApi';

/**
 * Archivar una palabra clave y elegirle campaña › conjunto, desde la tabla de Palabras clave (Setting y Marketing ›
 * Rendimiento, ADR-W449). `setDatos` cambia el tablero en pantalla; `recargar` lo vuelve a pedir (cambian los grupos).
 */
export const useAccionesDeClaves = (setDatos, recargar) => {
    const archivar = useCallback(async (fila, archivado) => {
        try {
            await archivarPalabraClave(fila.clave, archivado);
            setDatos((d) => ({ ...d, filas: d.filas.map((f) => (f.clave === fila.clave ? { ...f, archivado } : f)) }));
            toast.success(archivado ? `«${fila.nombre}» archivada: ya no suma en la tabla.` : `«${fila.nombre}» vuelve a la tabla.`);
        } catch (e) {
            toast.error(mensajeDeError(e, 'No se pudo archivar.'));
        }
    }, [setDatos]);

    // Devuelve si se guardó (el editor se cierra solo entonces). Al volver a la automática, la campaña sale de Meta.
    const agrupar = useCallback(async (fila, campana, conjunto) => {
        try {
            const r = await agruparPalabraClave(fila.clave, campana, conjunto);
            toast.success(r.campana ? `«${fila.nombre}» quedó en ${r.campana} › ${r.conjunto}.` : `«${fila.nombre}» vuelve a la campaña de Meta.`);
            recargar();
            return true;
        } catch (e) {
            toast.error(mensajeDeError(e, 'No se pudo guardar la campaña.'));
            return false;
        }
    }, [recargar]);

    return { archivar, agrupar };
};
