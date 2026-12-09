import { useCallback, useMemo, useState } from 'react';
import useEstadoGuardado from '../../../../hooks/useEstadoGuardado';
import { EmptyState, Panel, Segmented, Skeleton, SkeletonPanel } from '../../../../components/standard';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import TablaAnuncios, { EsqueletoTablaAnuncios } from '../anuncios/TablaAnuncios';
import { TarjetasFuente } from '../anuncios/FuentesResumen';
import { mensajeDeError, pedirRendimientoSetting } from '../anuncios/marketingApi';
import { useAccionesDeClaves } from '../anuncios/useAccionesDeClaves';
import { useRegistrosMarketing } from '../anuncios/useRegistrosMarketing';
import { ETAPAS } from './juicio';
import TablaKeywords from './TablaKeywords';
import DetalleKeyword from './DetalleKeyword';

const VISTAS = [
    { value: 'veredicto', label: 'Veredicto' },
    // La tabla de Palabras clave de siempre: todas las columnas, agrupar por campaña › conjunto, archivar.
    { value: 'columnas', label: 'Todas las columnas' },
];
const VENTAS = [
    { value: 'cohorte', label: 'Entraron en el período', props: { title: 'Ventas de quienes entraron en el período, aunque compren después' } },
    { value: 'cobradas', label: 'Cobradas en el período' },
];
const INICIAL = { vista: 'veredicto', juzgar: 'auto', ventas: 'cohorte' };

/**
 * Marketing › Rendimiento con Setting (ADR-W444, W449): cada palabra clave del período con su volumen, su costo por paso,
 * las dos calidades (cualificación en la conversación y % A+B), quién descalifica, un veredicto y un diagnóstico. Las
 * referencias se ponen en Ajustes. «Todas las columnas» es la tabla de Palabras clave de antes, con sus herramientas.
 * Arriba, las cifras de Setting del período (lo que era su Resultados, ADR-W455).
 */
const RendimientoSetting = ({ rango, version, tablero, estadoMeta, recargar, base, ir }) => {
    const [estado, poner] = useEstadoGuardado('mk_rendimiento_setting', INICIAL);
    const { vista, juzgar, ventas } = estado;
    const elegir = useCallback((cambio) => poner(cambio), [poner]);
    const [elegida, setElegida] = useState(null);
    const { datos, error } = useDatosCacheados(`mk:rend:setting:${rango.desde}:${rango.hasta}`,
        (signal) => pedirRendimientoSetting(rango.desde, rango.hasta, { signal }), { version });
    const { archivar, agrupar } = useAccionesDeClaves(tablero.setDatos, recargar);
    const registros = useRegistrosMarketing(rango.desde, rango.hasta, tablero.datos?.moneda, base);
    const fila = useMemo(() => datos?.filas.find((f) => f.clave === elegida) || null, [datos, elegida]);
    const cohorte = ventas === 'cohorte';

    // Las cifras de Setting del tablero de la cabecera: gasto, entrantes, agendas, ventas y cash.
    const cifras = tablero.error && !tablero.datos ? null : (
        <TarjetasFuente fuente={tablero.datos?.fuentes?.fuentes?.find((f) => f.key === 'setting') || null} moneda={tablero.datos?.moneda}
            sinRepetidos onVer={(metrica, titulo) => registros.abrir('setting', metrica, titulo)} />
    );
    const controles = (
        <div className="mku-controles">
            <Segmented size="sm" value={vista} options={VISTAS} label="Vista" onChange={(v) => elegir({ vista: v })} />
            {vista === 'veredicto' && (
                <>
                    <span className="mku-ctl"><span className="t-cap mut">Juzgar por</span>
                        <Segmented size="sm" value={juzgar} options={ETAPAS} label="Juzgar por" onChange={(v) => elegir({ juzgar: v })} /></span>
                    <span className="mku-ctl"><span className="t-cap mut">Ventas de</span>
                        <Segmented size="sm" value={ventas} options={VENTAS} label="Ventas de" onChange={(v) => elegir({ ventas: v })} /></span>
                </>
            )}
        </div>
    );

    if (vista === 'columnas') {
        const t = tablero.datos;
        return (
            <div className="vista mk-vista">
                {cifras}
                {controles}
                {!t ? <EsqueletoTablaAnuncios /> : (
                    <TablaAnuncios datos={t} onArchivar={archivar} onAgrupar={agrupar} estadoMeta={estadoMeta} irAMeta={() => ir('ajustes')}
                        onVerAgendas={(metrica, titulo) => registros.abrir('setting', metrica, titulo)}
                        onVerCobrado={(fuente, metrica, titulo) => registros.abrir(fuente, metrica, titulo)} />
                )}
                {registros.panel}
            </div>
        );
    }

    return (
        <div className="vista mk-vista">
            {cifras}
            {controles}
            {error && !datos ? <EmptyState title={mensajeDeError(error, 'No se pudo cargar el rendimiento de Setting.')} /> : !datos ? (
                <Skeleton label="Cargando las palabras clave…"><SkeletonPanel className="ui-panel" rows={8} rowHeight={56} /></Skeleton>
            ) : !datos.filas.length ? (
                <EmptyState title="Ninguna palabra clave con gasto o entrantes en el período">Probá con otro período.</EmptyState>
            ) : (
                <>
                    <Panel className="mku-panel-tabla">
                        <TablaKeywords datos={datos} juzgar={juzgar} cohorte={cohorte} elegida={elegida}
                            onElegir={(k) => setElegida((e) => (e === k ? null : k))} />
                    </Panel>
                    {fila && (
                        <DetalleKeyword fila={fila} datos={datos} juzgar={juzgar} cohorte={cohorte}
                            onCerrar={() => setElegida(null)} onCreativo={() => ir('lm')} />
                    )}
                </>
            )}
            {registros.panel}
        </div>
    );
};

export default RendimientoSetting;
