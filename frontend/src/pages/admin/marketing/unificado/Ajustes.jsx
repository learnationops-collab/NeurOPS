import ConexionMeta from '../anuncios/ConexionMeta';

/**
 * Marketing › Ajustes (ADR-W449; sin referencias desde W456): la conexión con Meta (lo que era Setting › Meta Ads:
 * sincronizar, traer días anteriores y el embudo de cada anuncio). El generador de UTMs va debajo, fuera del `.dc-shell`
 * (ver MarketingPage). Usa el período de la cabecera aunque no se muestre: el de la última vez.
 */
const Ajustes = ({ rango, tablero, estadoMeta, version, recargar }) => {
    const { datos } = tablero;
    return (
        <div className="vista mk-vista">
            <ConexionMeta desde={rango.desde} hasta={rango.hasta} filasTablero={datos?.filas} moneda={datos?.moneda}
                cuentas={datos?.meta?.cuentas || []} estadoMeta={estadoMeta} version={version} onCambio={recargar} />
        </div>
    );
};

export default Ajustes;
