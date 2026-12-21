// Herramientas › Funnel del taller (ADR-W620): la semana de mensajes del taller (ADR-W615) en un modal grande, como
// Configuración, que se abre desde la barra de Workshop. Trae también el historial: los talleres que ya fueron, con
// cómo le fue a cada envío (antes, la pestaña Broadcasts).
import CajaMarketing from '../marketing/CajaMarketing';
import EmbudoWorkshop from '../../../pages/admin/workshop/embudo/EmbudoWorkshop';
import { useSlotFunnel } from './slotFunnel';

export default function FunnelVentana() {
    const slot = useSlotFunnel();
    return <CajaMarketing><EmbudoWorkshop slot={slot} /></CajaMarketing>;
}
