// Herramientas › Nuevo taller (ADR-W620): lo que era la pestaña New Workshop de Marketing, en un modal que se abre
// desde la barra de Workshop. Día, hora, el Meet que crea Google con el título elegido, los grupos y los programados.
import CajaMarketing from '../marketing/CajaMarketing';
import NuevoWorkshop from '../../../pages/admin/workshop/nuevo/NuevoWorkshop';

export default function NuevoTallerVentana() {
    return <CajaMarketing><NuevoWorkshop /></CajaMarketing>;
}
