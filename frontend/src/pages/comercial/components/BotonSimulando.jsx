import { useState } from 'react';
import { Ghost } from 'lucide-react';
import { volverAMiSesion } from '../../../sesion/menuSesion';
import './botonSimulando.css';

/**
 * Simulando a alguien (ADR-W439): un fantasma en la isla derecha del dock, al lado de Herramientas, en vez de la
 * pastilla ámbar de la cabecera. Flota y respira mientras dura la simulación; el nombre y la salida van en el tip
 * del dock. Al tocarlo se desvanece hacia arriba y vuelve a la sesión propia.
 */
const BotonSimulando = ({ usuario }) => {
    const [saliendo, setSaliendo] = useState(false);
    if (!usuario?.is_impersonating) return null;
    const nombre = (usuario.name || usuario.username || '').trim().split(/\s+/)[0];
    const salir = async () => {
        if (saliendo) return;
        setSaliendo(true);
        // El fantasma se va antes de que la página cambie; si el backend falla, vuelve.
        await new Promise(r => setTimeout(r, 280));
        await volverAMiSesion();
        setSaliendo(false);
    };
    return (
        <button type="button" className={`dock-fijada sim-fantasma${saliendo ? ' sim-fantasma--sale' : ''}`} onClick={salir}
            disabled={saliendo} aria-label={`Simulando a ${nombre}. Volver a tu sesión`}
            data-dock-tip={`Simulando a ${nombre}|${saliendo ? 'Volviendo…' : 'Tocá para volver a tu sesión'}`}>
            <span className="sim-fantasma-aura" aria-hidden="true" />
            <span className="sim-fantasma-cuerpo" aria-hidden="true"><Ghost size={20} strokeWidth={2.1} /></span>
            <span className="sim-fantasma-sombra" aria-hidden="true" />
        </button>
    );
};

export default BotonSimulando;
