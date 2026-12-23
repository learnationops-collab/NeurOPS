import { useState } from 'react';
import { Megaphone } from 'lucide-react';
import { Button, Input, Modal, ModalHeader } from '../../../../../components/standard';
import { crearCampana } from './arbol';
import ConfigCampana from './ConfigCampana';

/** Crear una campaña (`id` vacío) o cambiar su configuración o la de uno de sus conjuntos: lo que va a Meta al publicar. */
export default function ModalCampana({ id, conjunto, campanas, onCreada, onClose }) {
    const [nombre, setNombre] = useState('');
    const campana = campanas.find((v) => v.id === id);
    const crear = () => { if (nombre.trim()) onCreada(crearCampana(nombre.trim())); };
    return (
        <Modal onClose={onClose} labelledBy="prd-campana" className="prd-modal prd-modal--ancho">
            <ModalHeader titleId="prd-campana" title={conjunto ? conjunto.label : campana?.label || 'Campaña nueva'} icon={<Megaphone size={18} aria-hidden="true" />} onClose={onClose}
                subtitle={conjunto ? (conjunto.metaId ? 'Ya está en Meta: se cambia en el Administrador de anuncios' : 'Lo que no toques acá lo hereda de su campaña') : campana ? (campana.metaId ? 'Ya está en Meta: esto vale para los conjuntos nuevos' : 'Se crea en Meta al publicar') : 'Después elegís objetivo, presupuesto y texto'} />
            <div className="prd-papelera">
                {campana ? <ConfigCampana campana={campana} conjunto={conjunto} /> : (
                    <form className="prd-corregir" onSubmit={(e) => { e.preventDefault(); crear(); }}>
                        <Input autoFocus placeholder="Nombre (ej. Lead Magnet | Gral)" aria-label="Nombre de la campaña" value={nombre} onChange={(e) => setNombre(e.target.value)} />
                        <Button type="submit" variant="primary" disabled={!nombre.trim()}>Crear</Button>
                    </form>
                )}
            </div>
        </Modal>
    );
}
