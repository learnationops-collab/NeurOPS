import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import * as apiFz from '../finanzasApi';
import { persona, profitDe } from './modelo';
import { tieneSaldos } from './profitPiezas';

const dos = (n) => String(n).padStart(2, '0');
export const mesDe = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}`;

/**
 * El Profit que se transfiere solo: el del mes en curso y, mientras ese mes no tenga saldos cargados (los
 * primeros días), el del anterior. No depende del mes elegido en las otras vistas.
 */
const traerProfit = async () => {
    const hoy = new Date();
    for (const d of [hoy, new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)]) {
        const mes = mesDe(d);
        const foto = await apiFz.getLiquidez(mes);
        if (tieneSaldos(foto)) {
            const [{ nomina }, anuncios] = await Promise.all([apiFz.getNomina(mes), apiFz.getAnuncios({ mes })]);
            const { pro, desde } = profitDe({ personas: nomina.map(persona), foto, presupuesto: anuncios?.budget || 0, gastadoAnuncios: anuncios?.spent });
            return { mes, pro, desde };
        }
    }
    return { mes: mesDe(hoy), pro: 0, desde: 0 };
};

/** Los datos de Finanzas › Personal y las acciones que los cambian. `null` = cargando. */
const usePersonal = () => {
    const [mia, setMia] = useState(null);
    const [profit, setProfit] = useState(null);
    const [fallo, setFallo] = useState(false);

    const cargar = useCallback(() => {
        setFallo(false);
        apiFz.getPersonal().then(setMia).catch(() => setFallo(true));
        traerProfit().then(setProfit).catch(() => setFallo(true));
    }, []);
    useEffect(() => { cargar(); }, [cargar]);

    /** Hace `fn`, avisa y devuelve si salió bien (el formulario no se vacía si falló). */
    const hacer = async (fn, aviso, error) => {
        try {
            await fn();
            if (aviso) toast.success(aviso);
            return true;
        } catch (e) {
            toast.error(e?.response?.data?.error || error);
            return false;
        }
    };
    const enGastos = (fn) => setMia((m) => ({ ...m, gastos: fn(m.gastos) }));

    return {
        mia, profit, fallo, cargar,
        guardarSaldo: (saldo) => hacer(async () => setMia(await apiFz.guardarSaldoPersonal(saldo)), 'Saldo guardado', 'No se pudo guardar el saldo'),
        agregar: (gasto) => hacer(async () => { const g = await apiFz.crearGastoPersonal(gasto); enGastos((l) => [g, ...l]); }, 'Gasto agregado', 'No se pudo agregar el gasto'),
        cambiar: (id, cambio, aviso) => hacer(async () => {
            const g = await apiFz.cambiarGastoPersonal(id, cambio);
            enGastos((l) => l.map((x) => (x.id === id ? g : x)));
        }, aviso, 'No se pudo guardar el gasto'),
        borrar: (id) => hacer(async () => { await apiFz.borrarGastoPersonal(id); enGastos((l) => l.filter((x) => x.id !== id)); }, 'Gasto borrado', 'No se pudo borrar el gasto'),
    };
};

export default usePersonal;
