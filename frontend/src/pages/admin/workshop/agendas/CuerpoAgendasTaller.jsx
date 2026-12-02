import React from 'react';
import ListaAgendas from './ListaAgendas';
import { useAgendasTaller } from './useAgendasTaller';

/**
 * Lo que va dentro de la ventana de las agendas de un taller (o de varios): el resumen de lo que dice el número y la
 * MISMA lista de Revisar que usan Closing y la Dirección Comercial. Lo usan la ventana (`ModalAgendasTaller`) y el
 * panel «ver registros» del Resumen. `onFicha(abierta)` avisa si hay una ficha abierta (la ventana no se cierra
 * con Escape mientras tanto).
 */

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const Resumen = ({ datos, esperado }) => {
    const vivo = datos.talleres.reduce((a, t) => a + t.vivo, 0);
    const landing = datos.talleres.reduce((a, t) => a + t.landing, 0);
    const abierta = datos.talleres.some((t) => t.ventana?.abierta);
    const sinCita = datos.filas.filter((f) => f.sin_cita).length;
    const distinto = esperado != null && esperado !== datos.total;
    return (
        <div className="agm-resumen">
            <span className="chip" style={{ '--c': 'var(--brand-secondary)' }}>
                {plural(datos.total, 'persona agendada', 'personas agendadas')}
            </span>
            <span className="t-sm mut">
                {plural(vivo, 'del taller en vivo', 'del taller en vivo')} · {plural(landing, 'de la grabación', 'de la grabación')}
            </span>
            {sinCita > 0 && (
                <span className="t-cap mut40" title="Están en el libro de agendas pero ningún closer tiene su cita">
                    {plural(sinCita, 'persona sin cita con un closer', 'personas sin cita con un closer')}
                </span>
            )}
            {abierta && (
                <span className="t-cap mut40">La ventana del taller sigue abierta: puede sumar más agendas.</span>
            )}
            {distinto && (
                <span className="chip" style={{ '--c': 'var(--warning)' }}
                    title="El número guardado del taller es de la última vez que se actualizó">
                    El taller guarda {esperado}: actualizá los datos
                </span>
            )}
        </div>
    );
};

const CuerpoAgendasTaller = ({ tallerIds, titulo, esperado = null, onFicha = null }) => {
    const { datos, fallo, recargar } = useAgendasTaller(tallerIds);
    return (
        <ListaAgendas filas={datos?.filas ?? null} titulo={titulo} fallo={fallo} onRecargar={recargar} onFicha={onFicha}
            encabezado={datos && <Resumen datos={datos} esperado={esperado} />} />
    );
};

export default CuerpoAgendasTaller;
