// Paso 1 del asistente (ADR-W475): el nombre de la audiencia. Es la etiqueta que lleva cada número cargado: con
// ella se filtra en el Inbox y otro broadcast la puede sumar. Enter avanza.
import { Tag } from 'lucide-react';
import { InputGroup } from '../../../components/standard';

const DIA = new Intl.DateTimeFormat('es', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });

export default function PasoNombre({ plan, valor, onCambio, onListo }) {
    const sugerida = `WS ${DIA.format(new Date(plan.taller.fecha))}`;
    return (
        <div className="bta-centro">
            <h2 className="bta-titulo">¿Cómo se llama esta audiencia?</h2>
            <form className="bta-nombre" onSubmit={(e) => { e.preventDefault(); onListo(); }}>
                <InputGroup prefix={<Tag aria-hidden="true" />}>
                    <input value={valor} maxLength={60} autoFocus name="etiqueta" autoComplete="off" spellCheck={false}
                        aria-label="Nombre de la audiencia" placeholder={sugerida} onChange={(e) => onCambio(e.target.value)} />
                </InputGroup>
            </form>
            {!valor.trim() && (
                <button type="button" className="bta-sugerencia" onClick={() => onCambio(sugerida)}>Usar «{sugerida}»</button>
            )}
            <p className="bta-bajada">Es la etiqueta de cada número que sumes: así la encontrás en el Inbox.</p>
        </div>
    );
}
