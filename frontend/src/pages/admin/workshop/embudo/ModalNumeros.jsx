// A quién le llegó un automático que ya salió, número por número y con su estado (ADR-W620): lo que mostraba la
// pestaña Broadcasts de cada paso, ahora desde el Funnel.
import { useMemo } from 'react';
import { Modal, ModalHeader } from '../../../../components/standard';
import api from '../../../../services/api';
import { Numeros } from '../../../../ventanas/herramientas/broadcastWa/Historial';
import '../../../../ventanas/herramientas/broadcastWa/broadcast.css';

export default function ModalNumeros({ item, semana, onCerrar }) {
    const paso = item.id.slice(1);
    const datos = useMemo(() => ({
        numeros: () => api.get(`/whatsapp/talleres/${semana.taller.id}/pasos/${paso}`).then((r) => r.data.numeros),
    }), [semana.taller.id, paso]);
    const total = Object.values(item.resultado || {}).reduce((a, b) => a + b, 0);
    return (
        <Modal onClose={onCerrar} className="emb-numeros" labelledBy="emb-numeros-titulo">
            <ModalHeader titleId="emb-numeros-titulo" title={item.titulo} subtitle={`A quién le llegó · ${total} números`} onClose={onCerrar} />
            <div className="emb-numeros__cuerpo">
                <Numeros lote={{ lote: item.lote, total }} datos={datos} />
            </div>
        </Modal>
    );
}
