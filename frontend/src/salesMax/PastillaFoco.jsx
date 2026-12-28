// El Flowmodoro en chico: en la cabecera de Sales Maximization y, si está contando, flotando en el resto de Work para no
// perderlo al ir a una llamada o a un chat. Tocar el tiempo vuelve a Sales Maximization.
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Coffee, Pause, Play, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { RUTA, RUTA_HOY, colaDe, reloj } from './colas';
import { empezar, iniciar, parar, terminarDescanso, useAhora, useFoco } from './foco';
import './salesMax.css';

/** `foco`: la cola que arranca si no está contando. Sin `foco`, solo se ve mientras cuenta. `onAbrir`: tocar el tiempo. */
export function Pastilla({ foco, onAbrir, className = '' }) {
    const { abierto, descanso } = useFoco();
    const ahora = useAhora(!!(abierto || descanso));
    const falta = descanso ? Math.max(0, descanso.hasta - ahora) : 0;
    if (!abierto && !descanso && !foco) return null;
    const cola = colaDe(abierto?.foco || foco);
    if (descanso && !abierto) {
        return (
            <span className={`sm-pas sm-pas--descanso ${className}`} role="timer">
                <Coffee size={15} aria-hidden="true" />
                <button type="button" className="sm-pas-t num" onClick={onAbrir} data-tip={falta ? 'Descanso' : 'Terminó el descanso'}>{falta ? reloj(falta / 1000) : 'Listo'}</button>
                <button type="button" className="sm-pas-b" aria-label="Terminar el descanso" onClick={terminarDescanso}><X size={14} aria-hidden="true" /></button>
            </span>
        );
    }
    return (
        <span className={`sm-pas${abierto ? ' sm-pas--va' : ''} ${className}`} style={{ '--c': cola.c }} role="timer">
            {abierto && <cola.Icono size={15} aria-hidden="true" />}
            {abierto && <button type="button" className="sm-pas-t num" onClick={onAbrir} data-tip={`Flowmodoro|${cola.label}`}>{reloj((ahora - abierto.desde) / 1000)}</button>}
            <button type="button" className="sm-pas-b" aria-label={abierto ? 'Parar el Flowmodoro' : 'Empezar el Flowmodoro'} data-tip={abierto ? 'Parar|Y tomarte un descanso' : `Flowmodoro|Mide el tiempo que le dedicás a ${cola.label}`}
                onClick={() => (abierto ? parar({ descansar: true }) : empezar(foco))}>
                {abierto ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            </button>
        </span>
    );
}

/** Va una vez en App.jsx. */
export default function PastillaFoco() {
    const { user } = useAuth();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    // Simulando a alguien no corre: el tiempo es de cada uno.
    const id = user && !user.is_impersonating ? user.id : null;
    useEffect(() => (id ? iniciar(id) : undefined), [id]);
    if (!id || pathname.startsWith(RUTA)) return null;
    return <div className="sm-flota"><Pastilla onAbrir={() => navigate(RUTA_HOY)} /></div>;
}
