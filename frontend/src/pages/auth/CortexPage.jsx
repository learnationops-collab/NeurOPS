// /cortex: el área Cortex (10/10/2026), de todos los roles: lo que sabe el equipo en un solo lugar. Por
// ahora las Guías (la formación interna narrada, ADR-W459) y Learnito (el buscador con IA, para quien lo puede usar). Antes los dos estaban en el menú de sesión.
// Es el área común a todos los roles: se entra desde el Portal y tiene su misma presentación.

import { useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { IsoLearnito } from '../../components/logos/LogosSistemas';
import { useAuth } from '../../contexts/AuthContext';
import { useGuias } from '../../guias/GuiasContext';
import { roleLandingPath } from '../../utils/roleLanding';
import { abrirPortal } from '../../sesion/portalBus';
import { abrirLearnito, puedeUsarLearnito } from '../../sesion/learnito';
import Eleccion from './Eleccion';

export default function CortexPage() {
    const { user } = useAuth();
    const { abrirGuias, pendingCount } = useGuias();
    const navigate = useNavigate();
    const location = useLocation();
    // Sin historia en la app (un link directo), a la pantalla de su rol con el Portal abierto.
    const volver = () => {
        if (location.key !== 'default') { navigate(-1); return; }
        navigate(roleLandingPath(user?.role));
        abrirPortal();
    };

    return (
        <Eleccion
            nombre={user?.username}
            titulo="Cortex"
            pregunta="Lo que sabe el equipo, en un solo lugar."
            opciones={[
                {
                    clave: 'guias', titulo: 'Guías', Icono: GraduationCap, acento: '#7d8cff',
                    detalle: pendingCount > 0 ? `${pendingCount} ${pendingCount === 1 ? 'guía nueva' : 'guías nuevas'}` : 'Cómo se usa cada pantalla, narrado',
                    onElegir: abrirGuias,
                },
                ...(puedeUsarLearnito(user) ? [{
                    clave: 'learnito', titulo: 'Learnito', Icono: IsoLearnito, logo: true,
                    detalle: 'El buscador con IA', onElegir: abrirLearnito,
                }] : []),
            ]}
            pie={<button type="button" className="lg-link" onClick={volver}>Volver</button>}
        />
    );
}
