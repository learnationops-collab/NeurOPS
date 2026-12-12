// La herramienta «Broadcast de WhatsApp» (ADR-W539, antes ADR-W522): a pantalla completa. Arranca en Inicio, con dos
// caminos: la campaña del taller (sale sola hasta el taller) y un mensaje a estudiantes (el asistente, que contesta
// Dari). Las plantillas y los envíos a mano de antes quedan en sus vistas; lo que explica, en la ayuda («?»).
import { useState } from 'react';
import { ChevronLeft, Plus, Radio } from 'lucide-react';
import { Button, Toaster, Tooltip } from '../../../components/standard';
import Asistente from './Asistente';
import Ayuda, { BotonAyuda } from './Ayuda';
import Campana from './Campana';
import Historial from './Historial';
import Inicio from './Inicio';
import PlantillaNueva from './PlantillaNueva';
import Plantillas from './Plantillas';
import { useBroadcast } from './useBroadcast';
import { useListaBroadcasts } from './useBroadcasts';
import { useCampana } from './useCampana';
import './broadcast.css';
import '../broadcastTaller/asistente.css';
import './broadcasts.css';
import './campana.css';

function Vieja({ titulo, accion, onVolver, children }) {
    return (
        <div className="bwz-vieja">
            <div className="bw-barra">
                <Button variant="ghost" icon={<ChevronLeft />} onClick={onVolver}>Inicio</Button>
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

function Cabecera({ hoy, onAyuda }) {
    const tope = hoy?.tope || 250;
    const usados = hoy?.usados || 0;
    return (
        <header className="bwc-cabecera">
            <span className="bwz-ic" style={{ '--c': '#25D366' }}><Radio aria-hidden="true" /></span>
            <h1>Broadcast de WhatsApp</h1>
            <BotonAyuda tema="campana" onAyuda={onAyuda} grande />
            <span className="bwz-pie-sp" />
            {hoy && (
                <span className="bwc-cupo" data-tip="El tope es del número: 250 personas distintas en 24 h, sumando todo lo que sale">
                    <span><small>Cupo de las próximas 24 h</small><b>{Math.max(0, tope - usados)} libres</b> <small>de {tope}</small></span>
                    <span className="bwc-barra bwc-barra--cupo"><i style={{ width: `${Math.min(100, (usados / tope) * 100)}%`, background: 'var(--ln-info, #5b7cff)' }} /></span>
                </span>
            )}
        </header>
    );
}

export default function BroadcastVentana() {
    const lista = useListaBroadcasts();
    const campana = useCampana();
    // vista: 'inicio' · 'campana' · 'plantillas' · 'historial' · { id, categoria } (un broadcast; id null = uno nuevo)
    const [vista, setVista] = useState('inicio');
    const [ayuda, setAyuda] = useState(null);
    const alInicio = () => { lista.recargar(); campana.recargar(); setVista('inicio'); };
    const categoria = typeof vista === 'object' ? vista.categoria : null;
    const crear = (nombre) => lista.crear(nombre, categoria).then((b) => setVista({ id: b.id }));
    const conCabecera = vista === 'inicio' || vista === 'campana';
    return (
        <div className="bwz">
            {conCabecera && <Cabecera hoy={campana.datos?.hoy || lista.datos?.hoy} onAyuda={setAyuda} />}
            {vista === 'inicio' && <Inicio lista={lista} campana={campana} onCampana={() => setVista('campana')}
                onNuevo={(cat) => setVista({ id: null, categoria: cat })} onAbrir={(id) => setVista({ id })}
                onPlantillas={() => setVista('plantillas')} onHistorial={() => setVista('historial')} onAyuda={setAyuda} />}
            {vista === 'campana' && <Campana campana={campana} onVolver={alInicio} onAyuda={setAyuda} />}
            {vista === 'plantillas' && <Plantillas2 onVolver={alInicio} />}
            {vista === 'historial' && <Historial2 onVolver={alInicio} />}
            {typeof vista === 'object' && <Asistente key={vista.id ?? 'nuevo'} id={vista.id} onCreado={crear} onSalir={alInicio} />}
            {ayuda && <Ayuda tema={ayuda} onClose={() => setAyuda(null)} />}
            {/* La ventana tapa toda la pantalla: los avisos y las ayudas van adentro. */}
            <Toaster />
            <Tooltip />
        </div>
    );
}
