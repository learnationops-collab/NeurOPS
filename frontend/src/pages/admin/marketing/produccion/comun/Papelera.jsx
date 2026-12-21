import { RotateCcw, Trash2 } from 'lucide-react';
import { Button, EmptyState, Modal, ModalHeader } from '../../../../../components/standard';
import { restaurarCreativo } from '../datos/acciones';
import { estadoDe, lista } from '../datos/modelo';

/** Los guiones borrados (borrado blando): se restauran a la etapa en la que estaban. */
export default function Papelera({ datos, onClose }) {
    const borrados = lista(datos.creativos, true).filter((c) => c.borrado)
        .sort((a, b) => String(b.borrado).localeCompare(String(a.borrado)));
    return (
        <Modal onClose={onClose} labelledBy="prd-papelera" className="prd-modal">
            <ModalHeader titleId="prd-papelera" title="Papelera" subtitle="Lo borrado se puede restaurar" icon={<Trash2 size={18} aria-hidden="true" />} onClose={onClose} />
            <div className="prd-papelera">
                {!borrados.length && <EmptyState title="La papelera está vacía" />}
                {borrados.map((c) => (
                    <div key={c.id} className="prd-papelera__fila">
                        <b>{c.nombre || 'Sin nombre'}</b>
                        <small>{estadoDe(c.estado).label} · borrado el {new Date(c.borrado).toLocaleDateString('es-AR')}</small>
                        <Button icon={<RotateCcw size={14} aria-hidden="true" />} onClick={() => restaurarCreativo(c.id)}>Restaurar</Button>
                    </div>
                ))}
            </div>
        </Modal>
    );
}
