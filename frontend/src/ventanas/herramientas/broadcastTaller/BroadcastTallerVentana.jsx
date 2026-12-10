// El broadcast de un taller (ADR-W259, rediseño ADR-W475): se abre desde Workshop › Próximos talleres con
// `abrirVentana('broadcast-taller', { tallerId })` o desde el menú, eligiendo el taller primero (ADR-W369). Es una
// herramienta `completa`: ocupa toda la pantalla y guía paso a paso (Asistente): el nombre de la audiencia, a quién
// sumar, a quién dejar afuera y, recién ahí, el flujo de mensajes. Las plantillas se eligen y se crean desde cada paso.
import { useState } from 'react';
import { Toaster, Tooltip } from '../../../components/standard';
import Asistente from './Asistente';
import ElegirTaller from './ElegirTaller';
import '../broadcastWa/broadcast.css';
import './broadcastTaller.css';
import './asistente.css';

export default function BroadcastTallerVentana({ item }) {
    const [elegido, setElegido] = useState(null);
    const tallerId = item?.tallerId || elegido;
    return (
        <div className="bta">
            {tallerId
                ? <Asistente key={tallerId} tallerId={tallerId} onOtro={item?.tallerId ? null : () => setElegido(null)} />
                : <ElegirTaller onElegir={setElegido} />}
            {/* La ventana tapa toda la pantalla (y la capa de la página): los avisos y las ayudas van adentro. */}
            <Toaster />
            <Tooltip />
        </div>
    );
}
