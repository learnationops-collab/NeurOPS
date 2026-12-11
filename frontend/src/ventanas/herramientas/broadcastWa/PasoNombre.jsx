// Paso 1 (ADR-W522): de qué es el broadcast. El nombre es la etiqueta de cada número que se suma: con ella se filtra
// en el Inbox y se vuelve a usar como lista vieja. Después de sumar gente ya no cambia.
import { Inbox, Tag } from 'lucide-react';
import { Chip, InputGroup } from '../../../components/standard';

const MES = new Intl.DateTimeFormat('es-AR', { month: 'long' }).format(new Date());
const IDEAS = [`Inactivos · ${MES}`, `Activos · aviso ${MES}`, `Referidos · ${MES}`];

export default function PasoNombre({ valor, onCambio, onListo, bloqueado }) {
    return (
        <div className="bwz-col">
            <h2 className="bwz-q">¿De qué es este broadcast?</h2>
            <p className="bwz-hint">Ponele un nombre que se entienda en un mes. Es la etiqueta de cada número: con ella lo encontrás en el Inbox y lo usás como lista vieja después.</p>
            <form className="bwz-nombre" onSubmit={(e) => { e.preventDefault(); onListo(); }}>
                <InputGroup prefix={<Tag aria-hidden="true" />}>
                    <input value={valor} maxLength={60} autoFocus={!bloqueado} disabled={bloqueado} name="nombre-broadcast" autoComplete="off"
                        aria-label="Nombre del broadcast" placeholder={IDEAS[0]} onChange={(e) => onCambio(e.target.value)} />
                </InputGroup>
            </form>
            {bloqueado ? <p className="bwz-hint">Ya tiene gente cargada: el nombre queda así.</p> : (
                <div className="bwz-chips">
                    <span className="bwz-lbl">Ideas</span>
                    {IDEAS.map((s) => (
                        <Chip key={s} as="button" type="button" subtle={valor !== s} color="var(--ln-brand, #FF3FA4)" aria-pressed={valor === s} onClick={() => onCambio(s)}>{s}</Chip>
                    ))}
                </div>
            )}
            <div className="bwz-inbox">
                <span className="bwz-lbl">Así lo vas a ver en el Inbox</span>
                <span className="bwz-inbox-ruta"><Inbox aria-hidden="true" /> WhatsApp › Broadcast › <b>{valor.trim() || '…'}</b></span>
                <span className="bwz-inbox-tabs"><span data-on>Todos</span><span>Contestaron</span><span>Sin contestar</span></span>
            </div>
        </div>
    );
}
