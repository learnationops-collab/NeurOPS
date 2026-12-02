import React, { useMemo } from 'react';
import WorkshopKpiCards from '../components/WorkshopKpiCards';
import WorkshopDiagnostico from '../components/WorkshopDiagnostico';
import { totalesResumen, variaciones } from '../filtroTalleres';
import useRegistrosWorkshop from '../registros/useRegistrosWorkshop';
import RecorridoResumen, { EsqueletoRecorrido } from '../resumen/RecorridoResumen';
import '../resumen/resumen.css';

const SIN_TALLERES = [];

/**
 * Resumen: los KPIs y la salud del embudo de los talleres elegidos, contra la comparación.
 *
 * Estilo del dashboard comercial (`.dc-shell`). Qué talleres y contra qué los elige el filtro único de
 * la página (`analisis/useFiltroWorkshop`, desde el 02/12/2026; antes era de esta pestaña): llegan
 * `analizados` (null mientras cargan) y `comparado`.
 */
const ResumenTab = ({ analizados: llegados, comparado, goals, actions, onEditGoals, onGoToSimulador }) => {
    const cargando = llegados == null;
    const analizados = llegados || SIN_TALLERES;
    const totales = useMemo(() => totalesResumen(analizados), [analizados]);
    const anterior = useMemo(
        () => (comparado ? { totales: totalesResumen(comparado.talleres), cantidad: comparado.talleres.length } : null),
        [comparado]
    );
    const cambios = useMemo(
        () => (anterior ? variaciones(totales, analizados.length, anterior.totales, anterior.cantidad) : null),
        [totales, analizados.length, anterior]
    );

    const registros = useRegistrosWorkshop(analizados);

    return (
        <div className="dc-shell dc-shell--embebido">
            <div className="vista wr-resumen">
                {!cargando && analizados.length === 0 ? (
                    <section className="panel wr-vacio" role="status">
                        <p className="t-h3">Ningún taller en esta selección</p>
                        <p className="t-sm mut">Elegí al menos uno o ampliá el período.</p>
                    </section>
                ) : (
                    <>
                        <WorkshopKpiCards totalStats={cargando ? null : totales} eventsCount={analizados.length}
                            cambios={cambios} anterior={anterior} onVer={registros.abrir} talleres={analizados} />
                        {cargando ? <EsqueletoRecorrido /> : (
                            <RecorridoResumen talleres={analizados} plata={totales} onVer={registros.abrir} />
                        )}
                        <WorkshopDiagnostico
                            events={cargando ? null : analizados}
                            comparados={comparado?.talleres || null}
                            goals={goals}
                            actions={actions}
                            onEditGoals={onEditGoals}
                            onGoToSimulador={onGoToSimulador}
                            onVer={registros.abrir}
                        />
                    </>
                )}
                {registros.panel}
            </div>
        </div>
    );
};

export default ResumenTab;
