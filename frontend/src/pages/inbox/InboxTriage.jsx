// El Inbox como una sección del dock del triage (ADR-W665): Confirmaciones y Conversaciones sin salir de su espacio.
// El cambio de vista y la barra de Conversaciones (filtros, tareas, stats) suben a la barra de arriba (`#ws-barra`).
import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { dataThemeDe, useApariencia } from '../../context/AparienciaContext';
import { Segmented, Toaster, Tooltip } from '../../components/standard';
import '../agendas_v2/thalamus.css';
import './inbox.css';
import './inboxTriage.css';
import Conversaciones from './Conversaciones';
import Confirmaciones from './confirmaciones/Confirmaciones';

const VISTAS = [{ value: 'confirmaciones', label: 'Confirmaciones' }, { value: 'conversaciones', label: 'Conversaciones' }];
const CLAVE = 'inbox-triage-vista';

function vistaGuardada() {
    try {
        const v = window.localStorage.getItem(CLAVE);
        return VISTAS.some((x) => x.value === v) ? v : 'confirmaciones';
    } catch {
        return 'confirmaciones';
    }
}

// `vistaInicial`: con cuál se abre (el aviso de «Ya pasaron» abre Confirmaciones); sin ella, la última usada.
export default function InboxTriage({ vistaInicial = null }) {
    const tema = dataThemeDe(useApariencia(), undefined);
    const [vista, setVista] = useState(() => vistaInicial || vistaGuardada());
    // La bandeja espera a la barra: Conversaciones busca `#ui-header-actions` apenas se dibuja.
    const [arriba, setArriba] = useState(null);
    useLayoutEffect(() => { setArriba(document.getElementById('ws-barra')); }, []);
    const elegir = (v) => {
        setVista(v);
        try { window.localStorage.setItem(CLAVE, v); } catch { /* sin almacenamiento: no pasa nada */ }
    };
    if (!arriba) return null;
    return (
        <div className="thalamus inbox inbox-embebido inbox-triage" data-theme={tema}>
            {createPortal(
                <div className="thalamus inbox inbox-triage-barra" data-theme={tema}>
                    <Segmented size="sm" label="Vista del Inbox" value={vista} onChange={elegir} options={VISTAS} />
                    <div id="ui-header-actions" className="inbox-triage-slot" />
                </div>, arriba)}
            {vista === 'conversaciones' ? <Conversaciones /> : <Confirmaciones />}
            <Toaster />
            <Tooltip />
        </div>
    );
}
