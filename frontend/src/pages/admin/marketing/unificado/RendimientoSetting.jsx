import { ErrorDeCarga } from '../esqueletos';
import AnalizarSetting from '../setting-analizar/AnalizarSetting';
import { TarjetasFuente } from '../anuncios/FuentesResumen';
import TablaAnuncios, { EsqueletoTablaAnuncios } from '../anuncios/TablaAnuncios';
import { useAccionesDeClaves } from '../anuncios/useAccionesDeClaves';
import { useRegistrosMarketing } from '../anuncios/useRegistrosMarketing';
import { abrirConexionMeta } from '../../../../ventanas/herramientas/marketing/abrir';

/**
 * Marketing › Setting › Dashboard (ADR-W449, W455, W456, W498): arriba las cifras de Setting del período, después los paneles
 * que eran de Analizar (verificación contra Meta, embudo, por qué no califican, países, público, segmentos) y abajo la
 * tabla de Campañas, conjuntos y anuncios, con archivar y agrupar. Sus controles van al Filtro de la cabecera (`cabecera`). La
 * tabla por veredicto (W444) se quitó en W456.
 */
const RendimientoSetting = ({ rango, tablero, estadoMeta, recargar, base, cabecera, version }) => {
    const { archivar, agrupar } = useAccionesDeClaves(tablero.setDatos, recargar);
    const registros = useRegistrosMarketing(rango.desde, rango.hasta, tablero.datos?.moneda, base);
    const t = tablero.datos;
    return (
        <div className="vista mk-vista">
            {!(tablero.error && !t) && (
                <TarjetasFuente fuente={t?.fuentes?.fuentes?.find((f) => f.key === 'setting') || null} moneda={t?.moneda}
                    sinRepetidos onVer={(metrica, titulo) => registros.abrir('setting', metrica, titulo)} />
            )}
            <AnalizarSetting rango={rango} version={version} recargar={recargar} parte="paneles" />
            {tablero.error && !t ? <ErrorDeCarga titulo={tablero.error} onReintentar={recargar} /> : !t ? <EsqueletoTablaAnuncios /> : (
                <TablaAnuncios datos={t} onArchivar={archivar} onAgrupar={agrupar} estadoMeta={estadoMeta} irAMeta={() => abrirConexionMeta(rango)}
                    cabecera={cabecera}
                    onVerAgendas={(metrica, titulo) => registros.abrir('setting', metrica, titulo)}
                    onVerCobrado={(fuente, metrica, titulo) => registros.abrir(fuente, metrica, titulo)} />
            )}
            {registros.panel}
        </div>
    );
};

export default RendimientoSetting;
