// La hora del taller con bandera: primero la de Mario (Brasil, la que manda) y al lado la de Dari (Venezuela).
import Bandera from '../../../components/ficha/tabs/confirmacion/Bandera';
import { diaEn, diaSemanaEn, horaEn } from '../../../pages/admin/workshop/nuevo/zonas';
import { NOMBRE_ZONA, ZONA_TALLER } from './useWorkshopDari';

const HORAS = [
    { pais: 'BR', zona: ZONA_TALLER, quien: 'Mario', lugar: NOMBRE_ZONA },
    { pais: 'VE', zona: 'America/Caracas', quien: 'Dari', lugar: 'Venezuela' },
];

export default function HoraTaller({ inicio }) {
    if (!inicio) return null;
    const dia = diaEn(inicio, ZONA_TALLER);
    return (
        <div className="ws-horas">
            {HORAS.map((h, i) => (
                <span key={h.pais} className={`ws-hp${i === 0 ? ' ws-hp--principal' : ''}`}>
                    <Bandera c={h.pais} />
                    <b>{horaEn(inicio, h.zona)}</b>
                    <small>{h.quien} · {h.lugar}{diaEn(inicio, h.zona) !== dia ? ` (${diaSemanaEn(inicio, h.zona)})` : ''}</small>
                </span>
            ))}
        </div>
    );
}
