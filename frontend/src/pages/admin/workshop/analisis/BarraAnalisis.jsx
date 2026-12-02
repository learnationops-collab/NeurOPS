import WorkshopFiltroResumen from '../components/WorkshopFiltroResumen';
import { EsqueletoFiltros } from '../resumen/EsqueletosResumen';
import VistasGuardadas from './VistasGuardadas';
import '../resumen/resumen.css';
import './analisis.css';

/**
 * La barra del filtro único de Workshop (02/12/2026), en la línea de la cabecera de cada pestaña de
 * análisis: vistas guardadas, qué talleres y, donde se compara (Resumen), contra qué. Lo que se elige
 * vale para todas las pestañas (`useFiltroWorkshop`).
 */
const BarraAnalisis = ({ params, realizados, f, conVs }) => (
    <div className="wa-barra" role="group" aria-label="Qué se analiza">
        <VistasGuardadas params={params} onAplicar={f.escribir} />
        {realizados == null ? <EsqueletoFiltros /> : (
            <WorkshopFiltroResumen talleres={realizados} filtro={f.filtro} comparacion={f.comparacion}
                comparado={f.comparado} onFiltro={f.cambiarFiltro} onComparacion={f.cambiarComparacion} conVs={conVs} />
        )}
    </div>
);

export default BarraAnalisis;
