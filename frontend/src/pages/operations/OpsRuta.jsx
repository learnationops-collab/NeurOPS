import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import OperadorEspacioPage from './OperadorEspacioPage';

/**
 * Las rutas `/ops/*` son el espacio de Operaciones (`OperadorEspacioPage`: pestañas arriba y su dock), sin
 * `MainLayout`, que le pondría el dock de la app encima del propio. Las rutas viejas (`/ops/agendas`,
 * `/ops/ventas`, `/ops/course-editor`) mandan a la sección que corresponde de `/ops/dashboard`, que sigue
 * siendo la ruta de aterrizaje.
 *
 * El admin entra al MISMO espacio que el operador desde el 10/10/2026: «Administración» se retiró y lo que
 * era solo suyo pasó acá. Antes conservaba cada pantalla suelta con el layout y el dock de la app.
 *
 * `paso` es la sección del espacio a la que equivale la ruta; sin él, la ruta ES el espacio.
 *
 * Learnation Marketing vive en Marketing desde ADR-W612: `?step=marketing`, y quien entraba a Operaciones solo por
 * él (no es operador ni admin), van a Marketing › Learnation Marketing.
 */
const LM = '/marketing?s=lm';
const OpsRuta = ({ paso = null }) => {
    const [params] = useSearchParams();
    const { user } = useAuth();
    if (paso) return <Navigate replace to={`/ops/dashboard?step=${paso}`} />;
    // El link de un creativo (`&c=`, «copiar link» de antes) sigue abriendo ese creativo.
    const c = params.get('c');
    if (params.get('step') === 'marketing' || !['operator', 'admin'].includes(user?.role)) {
        return <Navigate replace to={c ? `${LM}&c=${encodeURIComponent(c)}` : LM} />;
    }
    return <OperadorEspacioPage />;
};

export default OpsRuta;
