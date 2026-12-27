// Editar los broadcasts sin salir de Workshop (ADR-W666): los mismos editores de «Broadcast del taller» y «Broadcast de
// WhatsApp», adentro de la pestaña. Recordatorios es de esta clase; la invitación y las plantillas valen para todas.
import { useState } from 'react';
import { ChevronLeft, Plus } from 'lucide-react';
import { Button } from '../../../components/standard';
import Asistente from '../broadcastTaller/Asistente';
import Ayuda from '../broadcastWa/Ayuda';
import Campana from '../broadcastWa/Campana';
import PlantillaNueva from '../broadcastWa/PlantillaNueva';
import Plantillas from '../broadcastWa/Plantillas';
import { useBroadcast } from '../broadcastWa/useBroadcast';
import { useCampana } from '../broadcastWa/useCampana';
import '../broadcastWa/broadcast.css';
import '../broadcastTaller/broadcastTaller.css';
import '../broadcastTaller/asistente.css';
import '../broadcastWa/broadcasts.css';
import '../broadcastWa/campana.css';

function Invitacion() {
    const campana = useCampana();
    const [ayuda, setAyuda] = useState(null);
    return (
        <div className="bwz tb-incrustado">
            <Campana campana={campana} onAyuda={setAyuda} />
            {ayuda && <Ayuda tema={ayuda} onClose={() => setAyuda(null)} />}
        </div>
    );
}

function LasPlantillas() {
    const datos = useBroadcast();
    const [base, setBase] = useState(undefined);   // undefined: la lista; null: una de cero; una plantilla: copiarla
    const creando = base !== undefined;
    return (
        <div className="tb-incrustado tb-plantillas">
            <div className="tb-linea">
                {creando ? <Button variant="ghost" icon={<ChevronLeft />} onClick={() => setBase(undefined)}>Todas las plantillas</Button>
                    : <Button variant="primary" icon={<Plus />} onClick={() => setBase(null)}>Nueva plantilla</Button>}
            </div>
            <div className="bw">
                {creando ? <PlantillaNueva key={base?.name || 'nueva'} base={base} datos={datos} onLista={() => setBase(undefined)} />
                    : <Plantillas datos={datos} onDuplicar={setBase} />}
            </div>
        </div>
    );
}

export default function EditarBroadcasts({ parte, tallerId }) {
    if (parte === 'invitacion') return <Invitacion />;
    if (parte === 'plantillas') return <LasPlantillas />;
    return <div className="bta tb-incrustado tb-incrustado--alto"><Asistente key={tallerId} tallerId={tallerId} onOtro={null} alFlujo /></div>;
}
