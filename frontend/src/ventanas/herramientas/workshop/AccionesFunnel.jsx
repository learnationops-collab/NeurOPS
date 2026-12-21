import { ponerSlot } from './slotFunnel';

/** En la cabecera de la ventana, al lado del título: ahí la vista pone sus controles. */
export default function AccionesFunnel() {
    return <span ref={ponerSlot} className="emb-slot" />;
}
