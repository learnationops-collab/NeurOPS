// La herramienta «Broadcast de WhatsApp» (ADR-W522, antes ADR-W229): a pantalla completa, con el patrón de Estudiar.
// Arranca en tus broadcasts (Hub); «Broadcast nuevo» y cada uno abren el asistente de seis pasos. Las plantillas (con
// qué contesta cada botón) y los envíos a mano de antes quedan en sus vistas, con «Tus broadcasts» para volver.
import { useState } from 'react';
import { ChevronLeft, Plus } from 'lucide-react';
import { Button, Toaster, Tooltip } from '../../../components/standard';
import Asistente from './Asistente';
import Historial from './Historial';
import Hub from './Hub';
import PlantillaNueva from './PlantillaNueva';
import Plantillas from './Plantillas';
import { useBroadcast } from './useBroadcast';
import { useListaBroadcasts } from './useBroadcasts';
import './broadcast.css';
import '../broadcastTaller/asistente.css';
import './broadcasts.css';

function Vieja({ titulo, accion, onVolver, children }) {
    return (
        <div className="bwz-vieja">
            <div className="bw-barra">
                <Button variant="ghost" icon={<ChevronLeft />} onClick={onVolver}>Tus broadcasts</Button>
                <span className="bw-rotulo">{titulo}</span>
                {accion || <span />}
            </div>
            <div className="bw">{children}</div>
        </div>
    );
}

function Plantillas2({ onVolver }) {
    const datos = useBroadcast();
    const [base, setBase] = useState(undefined);
    if (base !== undefined) {
        return (
            <Vieja titulo="Nueva plantilla" onVolver={() => setBase(undefined)}>
                <PlantillaNueva key={base?.name || 'nueva'} base={base} datos={datos} onLista={() => setBase(undefined)} />
            </Vieja>
        );
    }
    return (
        <Vieja titulo="Plantillas" onVolver={onVolver} accion={<Button variant="primary" icon={<Plus />} onClick={() => setBase(null)}>Nueva plantilla</Button>}>
            <Plantillas datos={datos} onDuplicar={(p) => setBase(p)} />
        </Vieja>
    );
}

function Historial2({ onVolver }) {
    const datos = useBroadcast();
    return <Vieja titulo="Envíos a mano de antes" onVolver={onVolver}><Historial datos={datos} /></Vieja>;
}

export default function BroadcastVentana() {
    const lista = useListaBroadcasts();
    // vista: 'hub' · 'plantillas' · 'historial' · { id } (un broadcast; id null = uno nuevo)
    const [vista, setVista] = useState('hub');
    const alHub = () => { lista.recargar(); setVista('hub'); };
    const crear = (nombre) => lista.crear(nombre).then((b) => setVista({ id: b.id }));
    return (
        <div className="bwz">
            {vista === 'hub' && <Hub lista={lista} onNuevo={() => setVista({ id: null })} onAbrir={(id) => setVista({ id })}
                onPlantillas={() => setVista('plantillas')} onHistorial={() => setVista('historial')} />}
            {vista === 'plantillas' && <Plantillas2 onVolver={alHub} />}
            {vista === 'historial' && <Historial2 onVolver={alHub} />}
            {typeof vista === 'object' && <Asistente key={vista.id ?? 'nuevo'} id={vista.id} onCreado={crear} onSalir={alHub} />}
            {/* La ventana tapa toda la pantalla: los avisos y las ayudas van adentro. */}
            <Toaster />
            <Tooltip />
        </div>
    );
}
