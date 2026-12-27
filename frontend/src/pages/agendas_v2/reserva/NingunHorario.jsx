// «Ningún horario me sirve». Antes de agendar (ADR-W370, ADR-W671): si la estrategia tiene respaldo, suma sus
// horarios (alTocar); si no, el lead escribe cuándo puede y el equipo le escribe. Ya agendado (Marlon 19/11/2026,
// ADR-W199): avisa lo mismo, la agenda sigue en pie y el triage la reagenda.
import { useState } from 'react';
import { Icono } from '../ui/base';

const TXT = 'Ningún horario me sirve';

/**
 * enviar(texto) → promesa. alTocar: en vez de la caja, hace esto. buscando: está trayendo más horarios.
 * directo: la caja ya abierta (no hay ningún horario). ok / ayuda: qué se le dice al mandar y antes.
 */
export default function NingunHorario({ enviar, alTocar = null, buscando = false, directo = false, ayuda = '', ok }) {
    const [abierto, setAbierto] = useState(false);
    const [texto, setTexto] = useState('');
    const [estado, setEstado] = useState('');  // '' | 'enviando' | 'ok' | 'error'
    if (!enviar && !alTocar && !buscando) return null;
    if (estado === 'ok') {
        return <p className="rv-sinh rv-sinh--ok" role="status"><Icono n="check" s={16} /><span>{ok}</span></p>;
    }
    if (!abierto && !directo) {
        return (
            <button type="button" className="rv-sinb" disabled={buscando} aria-busy={buscando || undefined} onClick={() => (alTocar ? alTocar() : setAbierto(true))}>
                <Icono n="calendar" s={18} /><span>{buscando ? 'Buscando más…' : TXT}</span><Icono n="chevron-right" s={16} />
            </button>
        );
    }
    const mandar = () => {
        if (!texto.trim() || estado === 'enviando') return;
        setEstado('enviando');
        enviar(texto.trim()).then(() => setEstado('ok'), () => setEstado('error'));
    };
    return (
        <div className="rv-sinh">
            <label className="rv-sinh-lbl" htmlFor="rv-sinh-txt">¿Qué días y horarios te quedan bien?</label>
            <textarea id="rv-sinh-txt" className="rv-sinh-txt" rows={3} maxLength={500} autoFocus={!directo} value={texto}
                placeholder="Por ejemplo: martes o jueves después de las 18 h" onChange={e => setTexto(e.target.value)} />
            {ayuda && <p className="rv-sinh-ayuda">{ayuda}</p>}
            {estado === 'error' && <p className="rv-sinh-error" role="alert">No se pudo enviar. Probá de nuevo.</p>}
            <div className="rv-sinh-acc">
                <button type="button" className="rv-seguir" disabled={!texto.trim() || estado === 'enviando'} onClick={mandar}>
                    {estado === 'enviando' ? 'Enviando…' : 'Enviar'}
                </button>
                {!directo && <button type="button" className="rv-link" onClick={() => setAbierto(false)}>Cancelar</button>}
            </div>
        </div>
    );
}
