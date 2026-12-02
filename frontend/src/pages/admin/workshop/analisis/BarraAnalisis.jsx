import WorkshopFiltroResumen from '../components/WorkshopFiltroResumen';
import { EsqueletoFiltros } from '../resumen/EsqueletosResumen';
import VistasGuardadas from './VistasGuardadas';
import { BotonFiltroAgendas } from '../agendasTab/BarraFiltroAgendas';
import FiltroFechas from '../agendasTab/FiltroFechas';
import '../resumen/resumen.css';
import './analisis.css';

/**
 * La barra del filtro único de Workshop (02/12/2026), en la línea de la cabecera de cada pestaña de
 * análisis: vistas guardadas, qué talleres, qué fechas, el filtro de agendas (país, segmento, closer…; ADR-W327) y,
 * donde se compara (Resumen), contra qué. Lo que se elige vale para todas las pestañas (`useFiltroWorkshop`,
 * `useAgendasTab`); las que suman cifras guardadas por taller avisan que país y segmento no las cambian.
 */
const BarraAnalisis = ({ params, realizados, f, ag, conVs }) => (
    <div className="wa-barra" role="group" aria-label="Qué se analiza">
        <VistasGuardadas params={params} onAplicar={f.escribir} />
        {realizados == null ? <EsqueletoFiltros /> : (
            <WorkshopFiltroResumen talleres={realizados} filtro={f.filtro} comparacion={f.comparacion}
                comparado={f.comparado} onFiltro={f.cambiarFiltro} onComparacion={f.cambiarComparacion} conVs={conVs} />
        )}
        <FiltroFechas ag={ag} />
        <BotonFiltroAgendas ag={ag} />
    </div>
);

export default BarraAnalisis;
