import { useState } from 'react';
import ConexionMeta from '../../../pages/admin/marketing/anuncios/ConexionMeta';
import { useEstadoDeMeta } from '../../../pages/admin/marketing/anuncios/useEstadoDeMeta';
import CajaMarketing, { periodoDe, useTableroDe } from './CajaMarketing';
import { avisarCambio } from './abrir';

/** Herramientas › Conexión con Meta (ADR-W462, antes Marketing › Ajustes): si está al día, actualizar y traer días. */
export default function ConexionMetaVentana({ item }) {
    const [version, setVersion] = useState(0);
    const periodo = periodoDe(item);
    const tablero = useTableroDe(periodo, version);
    const cambio = () => { setVersion((v) => v + 1); avisarCambio(); };
    const estadoMeta = useEstadoDeMeta({ meta: tablero?.meta, onActualizado: cambio, auto: false });
    return (
        <CajaMarketing>
            <ConexionMeta desde={periodo.desde} hasta={periodo.hasta} filasTablero={tablero?.filas} moneda={tablero?.moneda}
                cuentas={tablero?.meta?.cuentas || []} estadoMeta={estadoMeta} version={version} onCambio={cambio} partes={['estado']} />
        </CajaMarketing>
    );
}
