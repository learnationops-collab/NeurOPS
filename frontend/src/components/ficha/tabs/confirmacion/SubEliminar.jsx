import React from 'react';
import InlineConfirm from '../../../ui/InlineConfirm';
import { Aviso, SubVista } from '../../piezas';
import { instanteLegible } from '../../piezas/fecha';

/**
 * Eliminar SOLO esta agenda (`DELETE /ficha/<agenda>`): el lead, sus pagos, su venta y sus otras agendas quedan.
 * Decía «Eliminar lead» aunque borraba solo la agenda, y Jean Carlo (01/12/2026) no se animaba a sacar la agenda
 * de una alumna activa por miedo a perder su historial. El lead entero se borra desde la papelera de la cabecera.
 *
 * No hay endpoint para restaurar: `InlineConfirm` difiere el borrado durante la ventana de deshacer.
 */
const SubEliminar = ({ ficha, onVolver, onConfirmar }) => {
    const id = ficha?.identidad?.appointment_id;
    const agendas = ficha?.historial?.agendas || [];
    const esta = agendas.find((a) => a.id === id);
    const otras = agendas.filter((a) => a.id !== id).length;
    const cuando = instanteLegible(esta?.fecha) || 'esta llamada';
    const detalle = [esta?.fuente_label, esta?.closer].filter(Boolean).join(' · ');
    const quedan = otras === 0 ? 'Es su única agenda: el lead queda sin llamadas, pero no se borra.'
        : `El lead, sus pagos, su venta y ${otras === 1 ? 'su otra agenda quedan' : `sus otras ${otras} agendas quedan`} como están.`;
    return (
        <SubVista titulo="Eliminar esta agenda" onVolver={onVolver}
            acciones={(
                <InlineConfirm
                    tema="oscuro"
                    label="Eliminar agenda"
                    question="¿Seguro?"
                    confirmLabel="Sí, eliminar"
                    doneLabel="Eliminada"
                    title={`Eliminar la agenda del ${cuando}`}
                    onConfirm={onConfirmar}
                />
            )}>
            <Aviso tono="warning" titulo={`${cuando}${detalle ? ` · ${detalle}` : ''}`}>
                {quedan} Se borra esta llamada con su registro de eventos. No se puede deshacer.
            </Aviso>
        </SubVista>
    );
};

export default SubEliminar;
