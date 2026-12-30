// Confirmación dibujada por la página, para reemplazar window.confirm: `if (!await confirmDialog({ title })) return;`.
// <ConfirmHost /> va montado una sola vez en la app. El foco arranca en Cancelar: un Enter apurado no borra nada.

import { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from './Controls';
import { Button } from './Button';

let current = null;
const subs = new Set();
const store = { subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }, get: () => current };
const set = (next) => { current = next; subs.forEach(fn => fn()); };

// danger: la acción borra o corta algo (botón rojo). Resuelve true si se confirma. altLabel: una segunda respuesta
// posible, que resuelve 'alt' (con ella, comparar el resultado: `=== true` / `=== 'alt'`).
export function confirmDialog({ title, detail = null, confirmLabel = 'Confirmar', altLabel = null, danger = false }) {
    current?.resolve(false);
    return new Promise(resolve => set({ title, detail, confirmLabel, altLabel, danger, resolve, id: Date.now() }));
}

const answer = (ok) => { const c = current; set(null); c?.resolve(ok); };

function ConfirmBox({ title, detail, confirmLabel, altLabel, danger }) {
    // En captura: cancelar la confirmación no puede cerrar también la ventana de atrás.
    useEffect(() => {
        const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); answer(false); } };
        document.addEventListener('keydown', esc, true);
        return () => document.removeEventListener('keydown', esc, true);
    }, []);
    return (
        <Modal onClose={() => answer(false)} labelledBy="ui-confirm-title" className="ui-modal--confirm">
            <h2 id="ui-confirm-title" className="ui-modal-head__title">{title}</h2>
            {detail && <p className="ui-modal-head__sub">{detail}</p>}
            <div className="ui-modal__foot">
                <Button size="md" onClick={() => answer(false)}>Cancelar</Button>
                {altLabel && <Button size="md" onClick={() => answer('alt')}>{altLabel}</Button>}
                <Button size="md" variant={danger ? 'dangerSolid' : 'primary'} onClick={() => answer(true)}>{confirmLabel}</Button>
            </div>
        </Modal>
    );
}

export function ConfirmHost() {
    const c = useSyncExternalStore(store.subscribe, store.get);
    return c ? createPortal(<div className="ui-confirm-host"><ConfirmBox key={c.id} {...c} /></div>, document.body) : null;
}
