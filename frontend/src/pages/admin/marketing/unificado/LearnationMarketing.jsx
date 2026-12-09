import { useNavigate } from 'react-router-dom';
import { Button, Panel } from '../../../../components/standard';
import { useAuth } from '../../../../contexts/AuthContext';

// Learnation Marketing es un iframe a pantalla completa pensado para el dock de Operaciones (ADR-W280): acá va el acceso.
const LearnationMarketing = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    return (
        <Panel className="mku-lm">
            <h2 className="t-h3">Learnation Marketing</h2>
            <p className="t-sm mut">Creativos, guiones, producción y publicación: el sistema de Mario, igual que hoy.</p>
            {user?.marketing_app
                ? <Button variant="primary" onClick={() => navigate('/ops/dashboard?step=marketing')}>Abrir Learnation Marketing</Button>
                : <p className="t-cap mut">Tu cuenta no tiene acceso a Learnation Marketing.</p>}
        </Panel>
    );
};

export default LearnationMarketing;
