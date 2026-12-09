import { useMemo, useState } from 'react';
import { FalloCarga, fmt, Tip } from './Shared';
import { Select, Skeleton, SkeletonPanel } from '../../../components/standard';
import { DESTINOS_SETTER } from './destinos';
import FlujoEmbudo from './FlujoEmbudo';
import { COLOR_CANAL, COLOR_FUENTE, etapasParaDibujar, puntaAPunta } from './embudoSetter';
import { BarraRanking } from './PanelRanking';
import { armarVista, metricaActual, ordenar, unirCierre } from './rankingConfig';
import { useCloseReal } from './useCloseReal';
import { useRankingConfig } from './useRankingConfig';
import ChipsMetricas from './comparativas/ChipsMetricas';
import TablaComparativa from './comparativas/TablaComparativa';
import './comparativas/comparativas.css';

/**
 * Analizar → Comparativas: UNA tabla (ADR-W446, pedido de Mario del 08/12/2026, que sacó el ranking de
 * barras). Arriba, un chip por métrica para elegir qué se compara; el ENCABEZADO de una columna ordena
 * por ella y la CELDA abre la lista de esa persona con esa métrica ("¿de qué filas está hecho?").
 *
 * La persona puede configurar el ranking (`PanelRanking`, guardado en su navegador): qué métricas
 * ve, el orden, un puntaje compuesto, metas por métrica y quién entra. Sin configuración guardada
 * se ve como siempre (`rankingConfig.js`).
 *
 * El marcado usa las clases de la referencia visual (`.rk-*`, `.mapa-*`, `.panel`, `.t-*`), no las
 * `.dc-*` de la primera versión: esas dejaron de existir cuando el CSS del tablero se rehízo
 * sobre la referencia.
 */

/** Avatar con las iniciales. Los setters van en el tono info para distinguirlos de un vistazo. */
const Avatar = ({ nombre, rol, chico }) => (
    <span className="avatar" style={{
        ...(rol === 'setters' ? {
            background: 'var(--info-surface)',
            borderColor: 'var(--info-border)',
            color: 'var(--info)',
        } : null),
        ...(chico ? { width: 26, height: 26, borderRadius: 9, fontSize: 10 } : null),
    }}>
        {fmt.iniciales(nombre)}
    </span>
);

/**
 * Los embudos de los setters (pedido del usuario, 10/10/2026): uno por setter y el del equipo, del
 * reporte diario a las ventas. Es el mismo embudo de punta a punta del tablero (`embudoSetter.js`).
 *
 * **Cada uno en su propia escala**, la de su primera etapa, y **en raíz** (`raiz`). Con una escala
 * compartida (la etapa más grande de todos, el equipo incluido) los embudos de cada setter quedaban
 * aplastados contra el del equipo, y de 494 entrantes a 2 ventas las etapas del sistema eran rayas de
 * 2 px: el dueño los vio «chatos, casi ilegibles». Lo que se compara entre setters es la forma —las
 * píldoras con la conversión de cada etapa—; los números exactos van siempre escritos arriba de cada
 * barra (ver `FlujoEmbudo`).
 *
 * Solo lo trae la comparativa de setters (`embudos`); la de closers no cambia. Las etapas del sistema
 * abren la lista de esa persona cuando hay `irAPersona` (la dirección); un setter mira sin abrir.
 */
const EmbudosSetters = ({ embudos, yo, rol, irAPersona }) => {
    const filas = [...embudos.filas, embudos.equipo];
    const irDe = (fila) => (irAPersona
        ? (etapa) => (DESTINOS_SETTER[etapa.key]
            ? () => irAPersona(fila.id, DESTINOS_SETTER[etapa.key])
            : undefined)
        : null);
    return (
        <div className="mapa embudos-set">
            <div className="panel-cab">
                <div className="fila" style={{ gap: 6, minWidth: 0 }}>
                    <p className="t-eyebrow">Embudos</p>
                    <Tip titulo="Embudos"
                        texto="Cada píldora es la etapa sobre la anterior; la punteada, lo reportado contra el sistema." />
                </div>
                <div className="panel-cab-der mapa-leyenda">
                    <span><i style={{ background: COLOR_FUENTE.reporte }} />Reporte</span>
                    <span><i style={{ background: COLOR_FUENTE.sistema }} />Sistema</span>
                    <span><i style={{ background: COLOR_CANAL.anuncios }} />Anuncios</span>
                    <span><i style={{ background: COLOR_CANAL.inbound }} />Inbound</span>
                </div>
            </div>
            <div className="embudos-filas">
                {filas.map(fila => {
                    const esEquipo = fila.id === 'equipo';
                    const final = puntaAPunta(fila.etapas);
                    return (
                        <div key={fila.id} className={`embudo-fila${esEquipo ? ' embudo-fila--equipo' : ''}`}>
                            <div className="embudo-quien">
                                {!esEquipo && <Avatar nombre={fila.nombre} rol={rol} chico />}
                                <span className="celda">{fila.nombre}{fila.id === yo ? ' · vos' : ''}</span>
                                <span className="t-cap mut40 num embudo-final">
                                    {final === null ? 'sin entrantes reportados' : `${fmt.num(fila.etapas[0].n)} entrantes → `
                                        + `${fmt.plural(fila.etapas[fila.etapas.length - 1].n, 'venta', 'ventas')} · ${final}%`}
                                </span>
                            </div>
                            <FlujoEmbudo etapas={etapasParaDibujar(fila.etapas, irDe(fila))} raiz />
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

const Comparativas = ({ datos: datosBase, filtros, irAPersona, fallo = false, onReintentar = null }) => {
    const [metricaKey, setMetricaKey] = useState(null);
    const [config, cambiarConfig, restablecer] = useRankingConfig(datosBase?.rol);
    // El close rate real se pide recién cuando se mira (ver `useCloseReal`).
    const { datos: conReales, cargando: cargandoReal, fallo: falloReal } = useCloseReal(datosBase, filtros, config);
    // Las lecturas del close rate se ven como una sola métrica (ver `unirCierre`).
    const datos = useMemo(() => (conReales ? unirCierre(conReales, config.cierre) : null), [conReales, config.cierre]);
    const vista = useMemo(() => (datos ? armarVista(datos, config) : null), [datos, config]);

    if (!datos && fallo) return <FalloCarga texto="No se pudieron cargar las comparativas" onReintentar={onReintentar} />;
    if (!datos) {
        return (
            <Skeleton label="Cargando las comparativas…">
                <SkeletonPanel className="panel" rows={8} rowHeight={40} style={{ minHeight: 420 }} />
            </Skeleton>
        );
    }

    const columnas = [...vista.metricas, ...vista.columnas_info];
    const activa = metricaActual(columnas, metricaKey, config);
    const filas = ordenar(vista.filas, activa.key, config.orden);
    const cierre = datos.metricas.find(m => m.variantes) || null;
    const cierreVisible = cierre && columnas.some(c => c.key === cierre.key);

    // Cambiar la métrica inicial también cambia lo que se está viendo.
    const cambiar = (siguiente) => {
        if (siguiente.inicial !== config.inicial) setMetricaKey(null);
        cambiarConfig(siguiente);
    };
    // Tocar la columna que ordena invierte el sentido; otra columna pasa a ordenar.
    const ordenarPor = (key) => {
        if (key === activa.key) cambiarConfig({ ...config, orden: config.orden === 'asc' ? 'desc' : 'asc' });
        else setMetricaKey(key);
    };

    return (
        <section className="panel ctab-panel">
            <div className="panel-cab ctab-cab">
                <div className="fila" style={{ gap: 6, minWidth: 0 }}>
                    <p className="t-eyebrow">Comparativas</p>
                    <Tip titulo="Comparativas" texto={irAPersona
                        ? 'Prendé lo que querés comparar. El encabezado ordena; la celda abre su lista.'
                        : 'Prendé lo que querés comparar. El encabezado ordena.'} />
                </div>
                <BarraRanking datos={datos} config={config} onCambiar={cambiar} onRestablecer={restablecer}
                    selector={cierreVisible ? (
                        <span className="fila" style={{ gap: 6 }}>
                            <span className="t-cap mut40">Close rate</span>
                            <Select size="sm" label="Lectura del close rate" value={cierre.variante}
                                options={cierre.variantes.map(v => ({ value: v.key, label: v.label }))}
                                onChange={(v) => cambiar({ ...config, cierre: v })} />
                        </span>
                    ) : null} />
            </div>

            <ChipsMetricas todas={[...datos.metricas, ...(datos.columnas_info || [])]} ocultas={config.ocultas}
                onCambiar={(ocultas) => cambiar({ ...config, ocultas })} />

            {activa.variante === 'close_rate_real' && (cargandoReal || falloReal) && (
                <p className="t-cap mut ctab-aviso">
                    {falloReal ? 'No se pudo calcular el close rate real.' : 'Calculando el close rate real…'}
                </p>
            )}
            {filas.length === 0 ? (
                <p className="t-cap mut ctab-aviso">Nadie entra con esta configuración. Probá con «Restablecer».</p>
            ) : (
                <TablaComparativa columnas={columnas} filas={filas} equipo={vista.equipo} rol={datos.rol} yo={datos.yo}
                    orden={config.orden} activa={activa.key} metas={config.metas} onOrdenar={ordenarPor} irAPersona={irAPersona} />
            )}
            {datos.embudos && (
                <EmbudosSetters embudos={datos.embudos} yo={datos.yo} rol={datos.rol} irAPersona={irAPersona} />
            )}
        </section>
    );
};

export default Comparativas;
