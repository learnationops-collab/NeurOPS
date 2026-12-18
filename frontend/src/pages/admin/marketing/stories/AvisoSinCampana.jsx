import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Button } from '../../../../components/standard';
import { crearCampanaDe } from './storiesApi';

/** Las keywords sin campaña: cada una abre en el Inbox una campaña nueva, solo de historias, con esa palabra. Falta elegir el flujo. */
export default function AvisoSinCampana({ sin, texto }) {
    const navigate = useNavigate();
    if (!sin.length) return null;
    return (
        <div className="sto-aviso">
            <p><b>{sin.map((k) => k.clave).join(', ')}</b> {texto}</p>
            <div className="sto-aviso-botones">
                {sin.slice(0, 6).map((k) => (
                    <Button key={k.clave} icon={<Plus />} onClick={() => crearCampanaDe(navigate, k.clave)}>Campaña para {k.clave}</Button>
                ))}
            </div>
        </div>
    );
}
