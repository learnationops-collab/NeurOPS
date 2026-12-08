// La vista de un día: pendientes, victoria, mañana y números. Un día no laborable muestra solo su aviso.
import { Check } from 'lucide-react';
import { Button } from '../../components/standard';
import Pendientes from './Pendientes';
import Victoria from './Victoria';
import Manana from './Manana';
import Numeros from './Numeros';
import Enviar from './Enviar';
import { sinMovimiento } from './animar';

const irAPendientes = () => {
    const c = document.getElementById('rp-c-pen');
    c?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' });
    c?.querySelector('input:placeholder-shown')?.focus({ preventScroll: true });
};

export default function Hoy({ dia, resueltas, editar, cargarResultado, corrigiendo, onCorregir, faltan, onEnviar, mandando }) {
    const pasado = dia.fecha !== dia.hoy;
    if (dia.no_laborable) {
        return (
            <section className="rp-card ui-panel">
                <div className="rp-listo">
                    <span className="ico"><Check size={24} strokeWidth={3} /></span>
                    <b>Marcaste {pasado ? 'este día' : 'hoy'} como no laborable</b>
                    <p>No vas a figurar como pendiente. Los números que haya se guardan igual.</p>
                    <Button onClick={() => editar({ no_laborable: false }, true)}>Sí trabajé</Button>
                </div>
            </section>
        );
    }
    const p = dia.pendientes || {};
    const hayPend = (p.agendas?.length || 0) + (p.avisos?.length || 0) + (p.mano?.length || 0) + Object.keys(resueltas).length > 0;
    // Una sola vista (ADR-W423): a la izquierda los números del día para revisarlos; a la derecha, lo que se
    // escribe y el envío. En pantallas angostas va primero lo de escribir.
    return (
        <div className="rp-hoy">
            <aside className="rp-hoy__lado">
                <Enviar dia={dia} faltan={faltan} onEnviar={onEnviar} mandando={mandando} />
                {hayPend && <Pendientes pendientes={p} resueltas={resueltas} pasado={pasado} editar={editar} cargarResultado={cargarResultado} />}
                <Victoria victoria={dia.victoria} candidatos={dia.candidatos || []} pasado={pasado} editar={editar} />
                <Manana manana={dia.manana} rol={dia.rol} pasado={pasado} editar={editar} />
            </aside>
            <div className="rp-hoy__main">
                <Numeros numeros={dia.numeros} fecha={dia.fecha} corrigiendo={corrigiendo} onCorregir={onCorregir}
                    editar={editar} onIrPendientes={irAPendientes} />
            </div>
        </div>
    );
}
