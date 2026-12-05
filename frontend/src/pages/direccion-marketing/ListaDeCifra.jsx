import { useCallback, useState } from 'react';
import { Segmented } from '../../components/standard';
import ContenidoRegistros from '../admin/marketing/anuncios/ContenidoRegistros';
import { pedirRegistrosDireccion } from './direccionMarketingApi';

const NOMBRE = { setting: 'Setting', workshop: 'Workshop' };

/**
 * Lo que se abre al tocar una cifra: la lista que la suma (la misma de Marketing, `fuentes_registros_service`). Una cifra
 * que junta Setting y Workshop (los KPIs de arriba) abre las dos en pestañas. `local`: una lista ya armada en la
 * pantalla (`{ columnas, filas, resumen }`, los talleres de un tipo), sin pedido.
 */
const ListaDeCifra = ({ fuentes = [], metrica, clave = null, desde, hasta, moneda, local = null }) => {
    const [fuente, setFuente] = useState(fuentes[0]);
    const cargar = useCallback(({ signal }) => (local
        ? Promise.resolve(local)
        : pedirRegistrosDireccion({ desde, hasta }, { fuente, metrica, ...(clave ? { clave } : {}) }, { signal })),
    [local, desde, hasta, fuente, metrica, clave]);
    return (
        <>
            {fuentes.length > 1 && (
                <Segmented size="sm" label="Fuente" value={fuente} onChange={setFuente} style={{ marginBottom: 'var(--s3, 12px)' }}
                    options={fuentes.map((f) => ({ value: f, label: NOMBRE[f] }))} />
            )}
            <ContenidoRegistros key={`${fuente}-${metrica}-${clave}`} fuente={fuente || 'setting'} metrica={metrica}
                desde={desde} hasta={hasta} moneda={moneda} cargar={cargar} />
        </>
    );
};

export default ListaDeCifra;
