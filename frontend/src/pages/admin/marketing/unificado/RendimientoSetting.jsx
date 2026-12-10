import AnalizarSetting from '../setting-analizar/AnalizarSetting';

/**
 * Marketing › Setting › Dashboard (ADR-W498, W499): solo los paneles que eran de Analizar (tiles verificados contra Meta,
 * embudo, ¿Coincide con Meta?, por qué no califican, países, público y segmentos). Las tarjetas de antes (Show up, New
 * cash, Cash total, ROAS) y la tabla de Campañas, conjuntos y anuncios se fueron (Mario, 10/12/2026).
 */
const RendimientoSetting = ({ rango, recargar, version }) => (
    <AnalizarSetting rango={rango} version={version} recargar={recargar} parte="paneles" />
);

export default RendimientoSetting;
