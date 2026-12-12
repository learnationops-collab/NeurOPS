// Configuración › Inbox (ADR-W535, mockup docs/mockups/inbox-lista-elias): la letra de la lista y qué se ve en cada
// conversación de la columna izquierda. Mismas filas que Apariencia (`ap-*`).
import { Button, Segmented, Switch } from '../../components/standard';
import { ELEMENTOS_FILA, useAjustesInbox } from './ajustesInbox';

export const ROLES_INBOX = ['admin', 'operator', 'director_comercial', 'setter', 'triage'];

const Fila = ({ titulo, ayuda, children }) => (
    <div className="ap-fila">
        <span className="ap-fila-tx"><b>{titulo}</b>{ayuda && <small>{ayuda}</small>}</span>
        {children}
    </div>
);

export default function TabInbox({ user }) {
    const a = useAjustesInbox(user?.id);
    return (
        <div className="ap">
            <section className="ap-bloque" aria-label="Apariencia del Inbox">
                <p className="t-eyebrow">Apariencia</p>
                <Fila titulo="Letra de la lista" ayuda="Grande: más aire y dos líneas del último mensaje.">
                    <Segmented label="Letra de la lista" radio value={a.letra} onChange={a.setLetra}
                        options={[{ value: 'normal', label: 'Normal' }, { value: 'grande', label: 'Grande' }]} />
                </Fila>
            </section>
            <section className="ap-bloque" aria-label="Columna izquierda">
                <p className="t-eyebrow">Columna izquierda · qué se ve en cada conversación</p>
                {ELEMENTOS_FILA.map(([k, label]) => (
                    <Fila key={k} titulo={label}>
                        <Switch label={label} checked={a.ver(k)} onChange={() => a.alternar(k)} />
                    </Fila>
                ))}
                <p className="t-sm mut">El nombre, el mensaje y los no leídos se ven siempre.</p>
                {a.ocultos.length > 0 && <Button size="sm" variant="ghost" onClick={a.mostrarTodo}>Mostrar todo</Button>}
            </section>
        </div>
    );
}
