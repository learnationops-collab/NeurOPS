// La hora de la entrada: un pedazo de cielo con el sol (o la luna) a la altura que tiene a esa hora, la hora grande y,
// debajo, el país y la fecha. En el Portal es la hora de la persona de la sesión, una sola (Mario, 28/12/2026,
// ADR-W681); simulando, la de la persona simulada. El login todavía no sabe quién es: va la de este equipo, sin país.

import { useEffect, useState } from 'react';
import { Moon } from 'lucide-react';
import Bandera from '../../components/ficha/tabs/confirmacion/Bandera';
import { browserTimezone } from '../../utils/datetime';
import { loadSession } from '../../utils/sessionStore';
import { lugarDe } from '../agendas_v2/core/catalogos';

const AMANECE = 6;
const ANOCHECE = 19;

const conZona = (zona) => (zona ? { timeZone: zona } : {});
const valida = (zona) => {
    if (!zona) return null;
    try { new Intl.DateTimeFormat('es', { timeZone: zona }); return zona; } catch { return null; }
};

/**
 * La zona de la persona de la sesión. Simulando, la guardada en la cuenta simulada (este equipo es de otro); en la
 * propia, la que eligió en Configuración y, si no eligió ninguna, la de este equipo.
 */
export function zonaDeLaPersona(user = loadSession()) {
    const guardada = valida(user?.timezone);
    return ((user?.is_impersonating || user?.timezone_fija) && guardada) || browserTimezone() || guardada;
}

const horaDe = (fecha, zona) => fecha.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...conZona(zona) });

/** La hora (0 a 23) que es en esa zona. */
export const horaEn = (fecha, zona) => (zona ? Number(horaDe(fecha, zona).split(':')[0]) : fecha.getHours());

/** El país de una zona, con su bandera; si no está en la lista, la ciudad sola. */
export function paisDeLaZona(zona) {
    if (/^America\/(Argentina\/|Buenos_Aires)/.test(zona)) return { c: 'AR', pais: 'Argentina' };
    return lugarDe(zona);
}

/** El cielo a esa hora (en decimales): qué momento es y cuánto recorrió el astro, de 0 (sale) a 1 (se pone). */
export function cieloDe(h) {
    const deDia = h >= AMANECE && h < ANOCHECE;
    const recorrido = deDia ? (h - AMANECE) / (ANOCHECE - AMANECE) : ((h - ANOCHECE + 24) % 24) / (24 - ANOCHECE + AMANECE);
    const momento = !deDia ? 'noche' : h < 8 ? 'alba' : h >= 17 ? 'ocaso' : 'dia';
    return { deDia, momento, recorrido };
}

// Cada cifra se renueva sola: al cambiar el minuto entra desde abajo solo la que cambió.
const Cifras = ({ t }) => [...t].map((c, i) => <span key={`${i}${c}`} className="el-cifra">{c}</span>);

export default function Reloj({ persona = false }) {
    const [ahora, setAhora] = useState(() => new Date());
    useEffect(() => {
        // Cada segundo se mira la hora, pero solo se vuelve a dibujar cuando cambia el minuto.
        const t = setInterval(() => setAhora((a) => {
            const n = new Date();
            return n.getMinutes() === a.getMinutes() && n - a < 60000 ? a : n;
        }), 1000);
        return () => clearInterval(t);
    }, []);
    const zona = persona ? zonaDeLaPersona() : null;
    const [h, m] = horaDe(ahora, zona).split(':');
    const fecha = ahora.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', ...conZona(zona) });
    const { deDia, momento, recorrido } = cieloDe(Number(h) + Number(m) / 60);
    const lugar = zona ? paisDeLaZona(zona) : null;
    return (
        <div className="el-reloj">
            <span className="el-cielo" data-momento={momento} style={{ '--giro': `${Math.round(-108 + recorrido * 216)}deg` }} aria-hidden="true">
                {!deDia && <span className="el-estrellas"><i /><i /><i /></span>}
                <span className="el-orbita"><span className="el-astro">{!deDia && <Moon size={18} fill="currentColor" strokeWidth={0} />}</span></span>
            </span>
            <div className="el-reloj-txt">
                <time className="el-hora" aria-label={`${h}:${m}`}><Cifras t={h} /><i aria-hidden="true">:</i><Cifras t={m} /></time>
                <p className="el-donde">
                    {lugar?.pais && <span className="el-pais"><Bandera c={lugar.c} />{lugar.pais}</span>}
                    <span className="el-fecha">{fecha}</span>
                </p>
            </div>
        </div>
    );
}
