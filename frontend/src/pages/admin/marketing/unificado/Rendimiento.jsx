import RendimientoWorkshop from '../anuncios/RendimientoWorkshop';
import RendimientoSetting from './RendimientoSetting';

/**
 * Marketing › Setting o Workshop › Rendimiento (ADR-W449, W454): qué rinde y qué cortar. En Setting, cada palabra clave
 * juzgada contra las referencias (ADR-W444); en Workshop, sus campañas y anuncios (lo que era Workshop › Rendimiento).
 * Otras no viene de anuncios: no tiene esta vista.
 */
const Rendimiento = (props) => {
    const { fuente, rango, base, version, tablero, ir } = props;
    const { datos } = tablero;
    if (fuente === 'setting') return <RendimientoSetting {...props} />;
    return (
        <RendimientoWorkshop desde={rango.desde} hasta={rango.hasta} moneda={datos?.moneda}
            embudos={datos ? datos.embudos || [] : (tablero.error ? [] : null)}
            fuente={datos?.fuentes?.fuentes?.find((f) => f.key === 'workshop') || null}
            cuentas={datos?.meta?.cuentas || []} version={version} base={base} irAMeta={() => ir('ajustes')} />
    );
};

export default Rendimiento;
