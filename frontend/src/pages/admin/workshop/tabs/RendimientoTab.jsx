import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import RendimientoWorkshop from '../../marketing/anuncios/RendimientoWorkshop';
import { mensajeDeError, pedirTablero } from '../../marketing/anuncios/marketingApi';
import { SelectorBase, useBaseDeConteo } from '../../marketing/anuncios/baseDeConteo';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { EnCabecera } from '../components/CabeceraWorkshop';
import '../../../../components/dashboard/pareja.css';
import '../../marketing/anuncios/anuncios.css';

/**
 * Workshop › Rendimiento (24/10/2026): el gasto y los anuncios de Meta que llevan a la clase en vivo.
 * Antes era el embudo «Workshop» de Rendimiento en Marketing (hoy «Setting»); se separó para que cada
 * espacio muestre solo lo suyo. Es la misma vista (`RendimientoWorkshop`) con el mismo tablero (misma
 * clave de caché). Los días son la ventana de los talleres que elige el filtro único de la página
 * (`rango`, ver `ventanaDeSeleccion`, 02/12/2026): antes tenía su propio período.
 */
const RendimientoTab = ({ rango }) => {
    const navigate = useNavigate();
    const [version, setVersion] = useState(0);
    const { base, elegirBase } = useBaseDeConteo();
    const recargar = useCallback(() => setVersion((v) => v + 1), []);

    // Mismo tablero que Setting: de acá salen el gasto por día y las cuentas de Meta.
    const { datos, error: fallo, cargando } = useDatosCacheados(`mk:tablero:${base}:${rango.desde}:${rango.hasta}`,
        (signal) => pedirTablero(rango.desde, rango.hasta, { signal, base }),
        { version, onError: (e) => toast.error(mensajeDeError(e, 'No se pudo cargar el rendimiento.')) });

    const fuente = datos?.fuentes?.fuentes?.find((f) => f.key === 'workshop') || null;

    return (
        <div className="dc-shell dc-shell--embebido">
            <EnCabecera>
                <div className="fila">
                    <SelectorBase base={base} onChange={elegirBase} />
                    <button type="button" className="ibtn" onClick={recargar} disabled={cargando}
                        title="Volver a cargar" aria-label="Volver a cargar">
                        <RefreshCw className={cargando ? 'mk-gira' : ''} aria-hidden="true" />
                    </button>
                </div>
            </EnCabecera>
            <div className={cargando && datos ? 'mk-recargando' : undefined} aria-busy={cargando}>
                <RendimientoWorkshop desde={rango.desde} hasta={rango.hasta} moneda={datos?.moneda}
                    embudos={datos ? datos.embudos || [] : (fallo ? [] : null)} fuente={fuente}
                    cuentas={datos?.meta?.cuentas || []} version={version} base={base}
                    irAMeta={() => navigate('/admin/marketing?tab=meta')} />
            </div>
        </div>
    );
};

export default RendimientoTab;
