import { useState } from 'react';
import { Check, Import } from 'lucide-react';
import { Button, EmptyState, Modal, ModalHeader, Select } from '../../../../../components/standard';
import { traerPieza } from '../datos/acciones';
import { lista, porOrden, sinEtiquetas } from '../datos/modelo';
import { agregarBloque, paraTraer } from './cuerpo';

const QUE = { hook: 'un hook', body: 'un bloque', cta: 'una CTA' };

/** Copia en este guion una pieza de otro creativo (el original queda igual). */
export default function Traer({ c, datos, piezas, tipo, tramo, onClose }) {
    const otros = lista(datos.creativos).filter((x) => x.id !== c.id && paraTraer(x, piezas, tipo).length).sort(porOrden);
    const [de, setDe] = useState(otros[0]?.id || '');
    const [traidas, setTraidas] = useState(() => new Set());
    const origen = otros.find((x) => x.id === de);
    const traer = (p) => {
        if (tipo === 'body') agregarBloque(c.id, tramo, p); else traerPieza(c.id, tipo, p, tramo);
        setTraidas((s) => new Set(s).add(`${de}/${p.id}`));
    };
    return (
        <Modal onClose={onClose} labelledBy="prd-traer" className="prd-modal">
            <ModalHeader titleId="prd-traer" title={`Traer ${QUE[tipo]}`} subtitle="De otro creativo; el original no cambia" icon={<Import size={18} aria-hidden="true" />} onClose={onClose} />
            <div className="prd-papelera">
                {!otros.length ? <EmptyState title="Los otros creativos todavía no tienen texto" /> : (
                    <Select label="De qué creativo" value={de} onChange={setDe} options={otros.map((x) => ({ value: x.id, label: x.nombre || 'Sin nombre' }))} />
                )}
                {origen && paraTraer(origen, piezas, tipo).map((p) => {
                    const ya = traidas.has(`${de}/${p.id}`);
                    return (
                        <div key={p.id} className="prd-papelera__fila prd-papelera__fila--texto">
                            <p>{sinEtiquetas(p.texto)}</p>
                            <Button disabled={ya} icon={ya ? <Check size={14} aria-hidden="true" /> : null} onClick={() => traer(p)}>{ya ? 'Traído' : 'Traer'}</Button>
                        </div>
                    );
                })}
            </div>
        </Modal>
    );
}
