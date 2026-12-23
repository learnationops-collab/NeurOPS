import { useState } from 'react';
import { History } from 'lucide-react';
import { Button, EmptyState, IconButton, Modal, ModalHeader } from '../../../../../components/standard';
import { leerDoc } from '../datos/api';
import { volverAFoto } from '../datos/acciones';

const cuando = (t) => new Date(t).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Las versiones guardadas del guion (`historia/<cid>`, hasta 30) y volver a una. */
export default function Historial({ cid }) {
    const [fotos, setFotos] = useState(null);
    const [abierto, setAbierto] = useState(false);
    const abrir = async () => {
        setAbierto(true);
        setFotos(null);
        try {
            const r = await leerDoc('historia', cid);
            setFotos((r.exists && r.data?.versiones) || []);
        } catch {
            setFotos([]);
        }
    };
    return (
        <>
            <IconButton size="sm" label="Historial" icon={<History size={16} aria-hidden="true" />} onClick={abrir} />
            {abierto && (
                <Modal onClose={() => setAbierto(false)} labelledBy="prd-historial" className="prd-modal">
                    <ModalHeader titleId="prd-historial" title="Historial" subtitle="Cómo estaba el guion" icon={<History size={18} aria-hidden="true" />}
                        onClose={() => setAbierto(false)} />
                    <div className="prd-papelera">
                        {fotos && !fotos.length && <EmptyState title="Todavía no hay versiones guardadas" />}
                        {(fotos || []).map((f) => (
                            <div key={f.t} className="prd-papelera__fila">
                                <b>{cuando(f.t)}</b>
                                <small>{f.n || 'Sin nombre'} · {(f.b || []).length} bloques · {(f.h || []).length} hooks · {(f.k || []).length} CTA</small>
                                <Button onClick={() => { volverAFoto(cid, f); setAbierto(false); }}>Volver a esta</Button>
                            </div>
                        ))}
                    </div>
                </Modal>
            )}
        </>
    );
}
