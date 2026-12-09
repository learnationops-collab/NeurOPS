import OtrasVista from '../OtrasVista';
import RendimientoWorkshop from '../anuncios/RendimientoWorkshop';
import RendimientoSetting from './RendimientoSetting';

/**
 * Marketing › un embudo › Rendimiento (ADR-W449, W454, W455): cuánto se gastó, cuánto volvió y qué rinde. Junta lo que
 * eran Resultados y Rendimiento. En Setting, sus cifras y cada palabra clave juzgada contra las referencias (ADR-W444);
 * en Workshop, sus cifras, campañas y anuncios (lo que era Workshop › Rendimiento); en Otras, que no viene de anuncios,
 * sus cifras (`OtrasVista`).
 */
const Rendimiento = (props) => {
    const { fuente, rango, base, version, tablero, ir, recargar, segmento, segmentos } = props;
    const { datos } = tablero;
    if (fuente === 'setting') return <RendimientoSetting {...props} />;
    if (fuente === 'otras') {
        return <OtrasVista datos={datos} error={tablero.error} rango={rango} base={base} segmento={segmento} segmentos={segmentos} recargar={recargar} />;
    }
    return (
        <RendimientoWorkshop desde={rango.desde} hasta={rango.hasta} moneda={datos?.moneda}
            embudos={datos ? datos.embudos || [] : (tablero.error ? [] : null)}
            fuente={datos?.fuentes?.fuentes?.find((f) => f.key === 'workshop') || null}
            cuentas={datos?.meta?.cuentas || []} version={version} base={base} irAMeta={() => ir('ajustes')} />
    );
};

export default Rendimiento;
