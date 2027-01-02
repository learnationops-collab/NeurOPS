import React from 'react';
import { BarChart3, Banknote, BookOpen, CreditCard, PiggyBank, TrendingUp } from 'lucide-react';
import { textoPeriodo } from '../comun';
import VistaDashboard from './VistaDashboard';
import VistaPayroll, { PESTANA_PAYROLL } from './VistaPayroll';
import VistaConciliacion, { PESTANA_GUARDADA } from './VistaConciliacion';
import VistaPersonal from './VistaPersonal';
import VistaProfit from './VistaProfit';
import { montoParaBanco } from './modelo';
import { useMontosOcultos } from './montos';
import { MenuDelTitulo, copiar } from './piezas';
import './finanzasApp.css';

/**
 * La app de /finanzas (07/11/2026): el artifact «Payroll Octubre» llevado a la plataforma y a
 * cualquier período. Cuatro vistas en el dock (Dashboard, Conciliación, Payroll, Profit) y Registros, con las pestañas de siempre (nómina e integrantes, software, anuncios, medios de pago,
 * CSV y cobros). El shell (dock, Learnito, menú de sesión, período) es el del dashboard comercial.
 */
export const SECCIONES_FINANZAS = [
    { id: 'dashboard', label: 'Dashboard', Icono: BarChart3 },
    // «Conciliación» (04/12/2026, Mario): los cobros de Stripe, Hotmart y transferencias. El id sigue
    // siendo 'procesadores' para no romper los links ni el dock guardado.
    { id: 'procesadores', label: 'Conciliación', Icono: CreditCard },
    // Comisiones es una pestaña de Payroll desde el 04/12/2026 (Fijos, Comisiones, A pagar).
    { id: 'payroll', label: 'Payroll', Icono: Banknote },
    { id: 'profit', label: 'Profit', Icono: TrendingUp },
    // «Personal» (31/12/2026, Mario): no es de la empresa; la ve solo quien la tiene habilitada.
    { id: 'personal', label: 'Personal', Icono: PiggyBank, permiso: 'puede_ver_personal' },
];
export const SECCION_REGISTROS = { id: 'registros', label: 'Registros', Icono: BookOpen };
export const IDS_FINANZAS = SECCIONES_FINANZAS.map((s) => s.id);

const titular = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** `menuPeriodo`: la píldora del mes, que cada vista muestra junto a su título (ver `Titulo`). */
const FinanzasApp = ({ seccion, periodo, app, onIr: irA, menuPeriodo = null }) => {
    useMontosOcultos(); // el ojito redibuja la vista entera
    // Diferencias es una pestaña de Conciliación y Comisiones una de Payroll (04/12/2026): los links
    // a ellas abren esa pestaña.
    const PESTANA_DE = { diferencias: ['procesadores', PESTANA_GUARDADA], comisiones: ['payroll', PESTANA_PAYROLL] };
    const onIr = (s) => {
        const destino = PESTANA_DE[s];
        if (!destino) { irA(s); return; }
        try { localStorage.setItem(destino[1], s); } catch { /* sin almacenamiento */ }
        irA(destino[0]);
    };
    const titulo = titular(textoPeriodo(periodo));
    return (
        <MenuDelTitulo.Provider value={menuPeriodo}>
        <div className="fz">
            <div className="vista-in" key={seccion} style={{ display: 'grid', gap: 20, minWidth: 0 }}>
                {seccion === 'dashboard' && <VistaDashboard app={app} periodo={periodo} onIr={onIr} />}
                {seccion === 'payroll' && <VistaPayroll app={app} titulo={titulo} mes={periodo.mes} />}
                {seccion === 'profit' && <VistaProfit app={app} mes={periodo.mes} />}
                {seccion === 'personal' && <MenuDelTitulo.Provider value={null}><VistaPersonal /></MenuDelTitulo.Provider>}
                {seccion === 'procesadores' && <VistaConciliacion periodo={periodo} />}
            </div>
        </div>
        </MenuDelTitulo.Provider>
    );
};

/** La lista de lo que falta pagar, para pegar en un mensaje (la chispa ⚡ del artifact). */
export const copiarFaltantes = async (personas) => {
    const faltan = (personas || []).filter((p) => !p.fijo && p.falta > 0);
    if (!faltan.length) return 'nada';
    const ok = await copiar(faltan.map((p) => `${p.n} · ${p.metodo === 'airtm' ? 'AirTM' : 'Mercury'} · ${montoParaBanco(p)}`).join('\n'));
    return ok ? 'ok' : 'error';
};

export default FinanzasApp;
