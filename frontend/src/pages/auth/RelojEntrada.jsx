// La hora y la fecha de la entrada. En el Portal, además, la hora del equipo en cada país, con su bandera
// (Mario, 28/12/2026, ADR-W680): Brasil y Venezuela, como en el tablero de Workshop. El login no la muestra.

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import Bandera from '../../components/ficha/tabs/confirmacion/Bandera';

const PAISES = [
    { pais: 'BR', nombre: 'Brasil', zona: 'America/Sao_Paulo' },
    { pais: 'VE', nombre: 'Venezuela', zona: 'America/Caracas' },
];

const horaDe = (fecha, zona) => fecha.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(zona ? { timeZone: zona } : {}) });

export default function Reloj({ equipo = false }) {
    const [ahora, setAhora] = useState(() => new Date());
    useEffect(() => {
        // Cada segundo se mira la hora, pero solo se vuelve a dibujar cuando cambia el minuto.
        const t = setInterval(() => setAhora((a) => {
            const n = new Date();
            return n.getMinutes() === a.getMinutes() && n - a < 60000 ? a : n;
        }), 1000);
        return () => clearInterval(t);
    }, []);
    const [h, m] = horaDe(ahora).split(':');
    const fecha = ahora.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
    const deDia = ahora.getHours() >= 6 && ahora.getHours() < 19;
    const Astro = deDia ? Sun : Moon;
    return (
        <div className="el-reloj">
            <div className="el-reloj-aca">
                <span className={'el-astro' + (deDia ? '' : ' el-astro--noche')} aria-hidden="true"><Astro size={20} /></span>
                <time className="el-hora" aria-label={`${h}:${m}`}>{h}<i aria-hidden="true">:</i>{m}</time>
                <span className="el-fecha">{fecha}</span>
            </div>
            {equipo && (
                <ul className="el-paises" aria-label="La hora del equipo">
                    {PAISES.map((p) => (
                        <li key={p.pais}><Bandera c={p.pais} /><time>{horaDe(ahora, p.zona)}</time><span>{p.nombre}</span></li>
                    ))}
                </ul>
            )}
        </div>
    );
}
