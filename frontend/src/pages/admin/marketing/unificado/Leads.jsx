import EntrantesVista from '../entrantes/EntrantesVista';
import SegmentosVista from '../todos/SegmentosVista';
import LeyendaFuentes from '../todos/LeyendaFuentes';

/**
 * Marketing › un embudo › Leads (ADR-W449, W454): quiénes entraron y de qué calidad. En Setting, la lista de entrantes por palabra clave
 * (lo que era Setting › Entrantes); en los demás, los segmentos A/B/C/D por fuente, origen o closer (Todos › Segmentos).
 */
const Leads = ({ fuente, rango, version, params, cambiar, recargar }) => {
    if (fuente === 'setting') return <EntrantesVista desde={rango.desde} hasta={rango.hasta} version={version} />;
    return (
        <>
            <div className="td-contexto"><LeyendaFuentes /></div>
            <SegmentosVista rango={rango} version={version} params={params} cambiar={cambiar} onReintentar={recargar} />
        </>
    );
};

export default Leads;
