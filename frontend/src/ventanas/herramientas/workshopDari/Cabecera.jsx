// La cabecera del tablero (ADR-W650): cuánto falta, en grande, con la hora de Mario y la de Dari; y, con la sala abierta,
// cuántas personas hay (lo dice Meet, no la extensión) contra las que había en la clase anterior a la misma altura.
import { useEffect, useState } from 'react';
import { HelpCircle, History, Pencil } from 'lucide-react';
import { Button, IconButton } from '../../../components/standard';
import api from '../../../services/api';
import HoraTaller from './HoraTaller';
import { duracion, faseDe, useAhora } from './tiempo';
import { diaCorto, fechaLarga } from './useWorkshopDari';

const CADA_VIVO = 30000;
const ANTES = 3600000;
const DESPUES = 3 * 3600000;

/** Cuántos hay en el Meet, solo desde una hora antes hasta tres después. */
function useVivo(taller) {
    const [vivo, setVivo] = useState(null);
    const inicio = Date.parse(taller.inicio_at);
    useEffect(() => {
        const pedir = () => {
            const t = Date.now();
            if (!(t >= inicio - ANTES && t <= inicio + DESPUES)) { setVivo(null); return; }
            api.get(`/workshop/dari/${taller.id}/en-vivo`).then((r) => setVivo(r.data.vivo)).catch(() => setVivo(null));
        };
        pedir();
        const cada = setInterval(pedir, CADA_VIVO);
        return () => clearInterval(cada);
    }, [taller.id, inicio]);
    return vivo;
}

export function Cuenta({ inicio }) {
    const ahora = useAhora();
    if (!inicio) return <p className="tb-cuenta"><b>Sin hora</b><span>cargala con el lápiz</span></p>;
    const fase = faseDe(inicio, ahora);
    if (fase === 'termino') return <p className="tb-cuenta"><b>Terminó</b><span>la clase</span></p>;
    return (
        <p className="tb-cuenta" role="timer" aria-live="off">
            <b>{duracion(Math.abs(Date.parse(inicio) - ahora))}</b>
            <span>{fase === 'vivo' ? 'de clase en vivo' : 'para la clase'}</span>
        </p>
    );
}

export default function Cabecera({ taller, siguiente, onModal }) {
    const vivo = useVivo(taller);
    return (
        <header className="tb-cab">
            <div className="tb-cab-izq">
                <p className="tb-fecha">{taller.inicio_at ? fechaLarga(taller.inicio_at) : diaCorto(taller.date)}</p>
                <Cuenta inicio={taller.inicio_at} />
                <HoraTaller inicio={taller.inicio_at} />
            </div>
            {vivo?.abierta && (
                <p className="tb-sala">
                    <b>{vivo.dentro}</b>
                    <span>en la sala ahora</span>
                    {vivo.anterior && <small>{vivo.anterior.n} la clase pasada, a esta altura</small>}
                </p>
            )}
            <div className="tb-cab-acc">
                <Button variant={siguiente && !siguiente.listo ? 'dangerSolid' : 'secondary'} className={siguiente && !siguiente.listo ? 'tb-urge' : undefined} onClick={() => onModal('siguiente')}>
                    {siguiente ? `Clase del ${diaCorto(siguiente.fecha)}${siguiente.listo ? '' : ': falta el grupo'}` : 'Clase siguiente'}
                </Button>
                <IconButton label="Cambiar la hora o los links" icon={<Pencil />} onClick={() => onModal('editar')} />
                <IconButton label="Clases anteriores" icon={<History />} onClick={() => onModal('historial')} />
                <IconButton label="Cómo funciona" icon={<HelpCircle />} onClick={() => onModal('ayuda')} />
            </div>
        </header>
    );
}
