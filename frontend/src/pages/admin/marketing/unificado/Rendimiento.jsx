import { EmptyState } from '../../../../components/standard';
import EmbudosResumen from '../anuncios/EmbudosResumen';
import RendimientoWorkshop from '../anuncios/RendimientoWorkshop';
import RendimientoSetting from './RendimientoSetting';

/**
 * Marketing › Rendimiento (ADR-W449): qué rinde y qué cortar. Con Setting, cada palabra clave juzgada contra las
 * referencias (ADR-W444); con Workshop, sus campañas y anuncios (lo que era Workshop › Rendimiento); con todas, el gasto
 * por embudo para elegir uno. Otras no viene de anuncios.
 */
const Rendimiento = (props) => {
    const { fuente, rango, base, version, tablero, ir } = props;
    const { datos } = tablero;
    if (fuente === 'setting') return <RendimientoSetting {...props} />;
    if (fuente === 'otras') {
        return <EmptyState title="Otras no viene de anuncios">No tiene gasto que juzgar: sus agendas y su calidad están en Leads.</EmptyState>;
    }
    if (fuente === 'workshop') {
        return (
            <RendimientoWorkshop desde={rango.desde} hasta={rango.hasta} moneda={datos?.moneda}
                embudos={datos ? datos.embudos || [] : (tablero.error ? [] : null)}
                fuente={datos?.fuentes?.fuentes?.find((f) => f.key === 'workshop') || null}
                cuentas={datos?.meta?.cuentas || []} version={version} base={base} irAMeta={() => ir('ajustes')} />
        );
    }
    return (
        <div className="vista mk-vista">
            <p className="t-sm mut">Elegí Setting o Workshop arriba (o un embudo acá) para ver palabra por palabra o taller por taller.</p>
            <EmbudosResumen embudos={datos ? datos.embudos || [] : null} desde={rango.desde} hasta={rango.hasta} moneda={datos?.moneda}
                onElegir={(key) => ir('rendimiento', key)} cuentas={datos?.meta?.cuentas || []} irAMeta={() => ir('ajustes')} />
        </div>
    );
};

export default Rendimiento;
