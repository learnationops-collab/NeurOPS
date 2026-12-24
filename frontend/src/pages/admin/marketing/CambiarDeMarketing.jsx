import { useNavigate } from 'react-router-dom';
import { BarChart3, Clapperboard } from 'lucide-react';
import { Button } from '../../../components/standard';
import { useAuth } from '../../../contexts/AuthContext';
import { ROLES_ANALISIS } from './unificado/secciones';

/**
 * El botón al lado del título que pasa de Análisis a Producción y al revés, sin volver al Portal (Mario, Marketing 23/12).
 * `en`: dónde se está. Solo lo ve quien puede entrar a la otra parte.
 */
export default function CambiarDeMarketing({ en }) {
    const navigate = useNavigate();
    const { user } = useAuth();
    const aProduccion = en === 'analisis';
    const puede = aProduccion ? !!user?.marketing_app : ROLES_ANALISIS.includes(user?.role);
    if (!puede) return null;
    const Icono = aProduccion ? Clapperboard : BarChart3;

    return (
        <Button icon={<Icono aria-hidden="true" />} onClick={() => navigate(aProduccion ? '/marketing/produccion' : '/marketing')}>
            {aProduccion ? 'Producción' : 'Análisis'}
        </Button>
    );
}
