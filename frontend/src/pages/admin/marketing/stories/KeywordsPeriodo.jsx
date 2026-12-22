import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Bars, Button, EmptyState } from '../../../../components/standard';
import { PanelCab } from '../../../comercial/components/Shared';
import AvisoSinCampana from './AvisoSinCampana';
import ModalNuevaKeyword from './ModalNuevaKeyword';

/** Las keywords de stories del período, por respuestas. Las que no tienen campaña en el Inbox van en warning. «Nueva» declara una antes de publicar. */
export default function KeywordsPeriodo({ keywords }) {
    const [nueva, setNueva] = useState(false);
    const sin = keywords.filter((k) => !k.campana);
    const items = keywords.slice(0, 10).map((k) => ({
        key: k.clave, value: k.respuestas, label: k.clave, display: String(k.respuestas),
        detail: `${k.dias} ${k.dias === 1 ? 'día' : 'días'}${k.campana ? '' : ' · sin campaña'}`,
        color: k.campana ? 'var(--ln-brand, #FF3FA4)' : 'var(--warning)',
    }));
    return (
        <section className="panel">
            <PanelCab titulo="Keywords" tip="Respuestas por palabra en el período. Una keyword necesita una campaña del Inbox (Solo historias) para que la respuesta reciba su flujo. «Nueva» la declara antes de publicar.">
                <Button icon={<Plus />} onClick={() => setNueva(true)}>Nueva</Button>
            </PanelCab>
            {items.length ? <Bars variant="rows" items={items} label="Respuestas por keyword" /> : <EmptyState title="Sin keywords" />}
            <AvisoSinCampana sin={sin} texto="sin campaña: quien responde no recibe el flujo." />
            {nueva && <ModalNuevaKeyword onCerrar={() => setNueva(false)} />}
        </section>
    );
}
