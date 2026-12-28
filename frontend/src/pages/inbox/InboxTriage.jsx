// El Inbox en el espacio del triage (ADR-W665, ADR-W689): sus dos secciones del dock que llevan chat. «Confirmar» son las
// llamadas por confirmar; «Conversaciones», el resto de los chats. La barra de cada una sube a la de arriba (`#ws-barra`).
import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { dataThemeDe, useApariencia } from '../../context/AparienciaContext';
import { Toaster, Tooltip } from '../../components/standard';
import '../agendas_v2/thalamus.css';
import './inbox.css';
import './inboxTriage.css';
import Conversaciones from './Conversaciones';
import Confirmaciones from './confirmaciones/Confirmaciones';

/** seccion: 'confirmar' | 'conversaciones'. El resto de las props son de Confirmar (ver Confirmaciones.jsx). */
export default function InboxTriage({ seccion, ...confirmar }) {
    const tema = dataThemeDe(useApariencia(), undefined);
    // La sección espera a la barra: busca `#ui-header-actions` apenas se dibuja.
    const [arriba, setArriba] = useState(null);
    useLayoutEffect(() => { setArriba(document.getElementById('ws-barra')); }, []);
    if (!arriba) return null;
    return (
        <div className="thalamus inbox inbox-embebido inbox-triage" data-theme={tema}>
            {createPortal(
                <div className="thalamus inbox inbox-triage-barra" data-theme={tema}>
                    <div id="ui-header-actions" className="inbox-triage-slot" />
                </div>, arriba)}
            {seccion === 'conversaciones' ? <Conversaciones /> : <Confirmaciones {...confirmar} />}
            <Toaster />
            <Tooltip />
        </div>
    );
}
