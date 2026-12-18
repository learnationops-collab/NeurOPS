import { useNavigate } from 'react-router-dom';
import { Bars, Button, EmptyState } from '../../../../components/standard';
import { PanelCab } from '../../../comercial/components/Shared';
import { abrirCampanas } from './storiesApi';

/** Las keywords de stories del período, por respuestas. Las que no tienen campaña en el Inbox van en warning. */
export default function KeywordsPeriodo({ keywords }) {
    const navigate = useNavigate();
    const sin = keywords.filter((k) => !k.campana);
    const items = keywords.slice(0, 10).map((k) => ({
        key: k.clave, value: k.respuestas, label: k.clave, display: String(k.respuestas),
        detail: `${k.dias} ${k.dias === 1 ? 'día' : 'días'}${k.campana ? '' : ' · sin campaña'}`,
        color: k.campana ? 'var(--ln-brand, #FF3FA4)' : 'var(--warning)',
    }));
    return (
        <section className="panel">
            <PanelCab titulo="Keywords" tip="Respuestas por palabra en el período. Una keyword necesita una campaña del Inbox (Solo historias) para que la respuesta reciba su flujo." />
            {items.length ? <Bars variant="rows" items={items} label="Respuestas por keyword" /> : <EmptyState title="Sin keywords" />}
            {sin.length > 0 && (
                <div className="sto-aviso">
                    <p><b>{sin.map((k) => k.clave).join(', ')}</b> sin campaña: quien responde no recibe el flujo.</p>
                    <Button onClick={() => abrirCampanas(navigate)}>Ir a Campañas</Button>
                </div>
            )}
        </section>
    );
}
