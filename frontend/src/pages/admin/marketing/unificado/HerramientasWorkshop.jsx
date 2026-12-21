// Los íconos de la barra de Workshop (ADR-W620): Nuevo taller, Funnel del taller y Broadcast se abren como
// herramientas (modal grande o pantalla completa), no como pestañas. Cada uno se ve si el rol puede abrirlo.
import { CalendarClock, CalendarPlus, Megaphone } from 'lucide-react';
import { IconButton } from '../../../../components/standard';
import { useAuth } from '../../../../contexts/AuthContext';
import { herramienta, permitida } from '../../../../ventanas/herramientas';
import { abrirVentana } from '../../../../ventanas/ventanasStore';

const ICONOS = [
    { key: 'nuevo-taller', label: 'Nuevo taller', Icono: CalendarPlus },
    { key: 'funnel-taller', label: 'Funnel del taller', Icono: CalendarClock },
    { key: 'broadcast-wa', label: 'Broadcast de WhatsApp', Icono: Megaphone },
];

export default function HerramientasWorkshop({ sin = [] }) {
    const { user } = useAuth();
    return ICONOS.filter((x) => !sin.includes(x.key) && permitida(herramienta(x.key), user)).map(({ key, label, Icono }) => (
        <IconButton key={key} label={label} data-tip={label} onClick={() => abrirVentana(key)} icon={<Icono aria-hidden="true" />} />
    ));
}
