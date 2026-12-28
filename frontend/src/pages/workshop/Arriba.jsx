// La barra de arriba: la marca, cuánto falta (fuera de General), las dos clases que vienen, los avisos y la ayuda.
import { AlertTriangle, Bell, Check, Clock, HelpCircle, Pencil } from 'lucide-react';
import { useReloj, useWk } from './contexto';
import { Boton, Ico } from './piezas';
import { duracion } from './datos/tiempo';
import { diaCorto } from './datos/useWorkshopDari';

function Logo() {
    return (
        <svg width="30" height="30" viewBox="0 0 100 100" role="img" aria-label="Learnation">
            <defs><linearGradient id="lnWk" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="100"><stop offset="0%" stopColor="#FF3FA4" /><stop offset="100%" stopColor="#FF6AD5" /></linearGradient></defs>
            <rect width="100" height="100" rx="26" fill="url(#lnWk)" />
            <path fill="#FFF" stroke="#FFF" strokeWidth="4" strokeLinejoin="round" d="M22 18 H40 C40 46 56 60 82 60 V82 H22 Z" />
        </svg>
    );
}

/** «sáb 02/01»; en el teléfono, sin el día de la semana. */
function Fecha({ de }) {
    const [dia, ...resto] = diaCorto(de).replace(/[,.]/g, '').split(' ');
    return <span><span className="dsem">{dia}</span>{resto.join(' ')}</span>;
}

function Falta({ inicio, enVivo, dentro }) {
    const ahora = useReloj();
    if (!inicio) return null;
    if (enVivo) return <span className="f enviv"><i className="vv" />En vivo{dentro ? `, ${dentro} en la sala` : ''}</span>;
    const falta = Date.parse(inicio) - ahora;
    return falta > 0 ? <span className="f t2 falta"><Ico de={Clock} s />{duracion(falta)}</span> : null;
}

export default function Arriba() {
    const { taller, datos, sec, enVivo, dentro, avisos, abrirCajon } = useWk();
    const sig = datos.siguiente;
    return (
        <header className="top">
            <Logo />
            <h1>Workshop</h1>
            {sec !== 'general' && <Falta inicio={taller.inicio_at} enVivo={enVivo} dentro={dentro} />}
            <span className="k-sp" />
            <Boton Icono={Pencil} aria-label="Editar esta clase" data-tip="Esta clase|Fecha, hora, Meet y grupos" onClick={() => abrirCajon('clase')}><Fecha de={taller.date} /></Boton>
            {sig && (
                <Boton Icono={sig.listo ? Check : AlertTriangle} icoClass={sig.listo ? 'ok' : 'wa'} aria-label="Preparar la clase siguiente"
                    data-tip={`Clase siguiente|${sig.listo ? 'Está lista' : 'Le faltan los grupos'}`} onClick={() => abrirCajon('siguiente')}><Fecha de={sig.fecha} /></Boton>
            )}
            <span className="cam">
                <Boton tono="" Icono={Bell} chico={false} etiqueta={avisos.length ? `Avisos: ${avisos.length}` : 'Avisos'} onClick={() => abrirCajon('avisos')} />
                {avisos.length > 0 && <span className="bd" aria-hidden="true">{avisos.length}</span>}
            </span>
            <Boton tono="g" Icono={HelpCircle} chico={false} etiqueta="Cómo funciona" onClick={() => abrirCajon('ayuda')} />
        </header>
    );
}
