import React, { useState } from 'react';
import { CreditCard, GitCompareArrows } from 'lucide-react';
import { Segmented } from '../../../../../components/standard';
import Diferencias from '../Diferencias';
import VistaProcesadores from './VistaProcesadores';
import { Titulo } from './piezas';

/**
 * Conciliación (04/12/2026, Mario): el mes junto al título y dos pestañas contra la derecha. «Procesadores», los
 * cobros de Stripe, Hotmart y transferencias; «Diferencias», lo que llegó contra lo reportado y la lista
 * para ir bajando los pendientes. La pestaña elegida queda guardada en el navegador.
 */
export const PESTANA_GUARDADA = 'finanzas.conciliacion.pestana';
const PESTANAS = [
    { value: 'procesadores', label: 'Procesadores', icon: <CreditCard /> },
    { value: 'diferencias', label: 'Diferencias', icon: <GitCompareArrows /> },
];

const leer = () => {
    try { return localStorage.getItem(PESTANA_GUARDADA) === 'diferencias' ? 'diferencias' : 'procesadores'; } catch { return 'procesadores'; }
};

const VistaConciliacion = ({ periodo }) => {
    const [pestana, setPestana] = useState(leer);
    const elegir = (p) => {
        setPestana(p);
        try { localStorage.setItem(PESTANA_GUARDADA, p); } catch { /* sin almacenamiento: dura mientras la página está abierta */ }
    };
    return (
        <>
            <Titulo num="01" texto="Conciliación"
                chip={<Segmented className="fz-tabs" label="Vistas de Conciliación" value={pestana} options={PESTANAS} onChange={elegir} />} />
            {pestana === 'procesadores'
                ? <VistaProcesadores periodo={periodo} />
                : <div className="fz-legado" key="diferencias"><Diferencias periodo={periodo} /></div>}
        </>
    );
};

export default VistaConciliacion;
