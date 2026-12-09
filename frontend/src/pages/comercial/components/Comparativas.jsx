import { useMemo, useState } from 'react';
import { FalloCarga, fmt, Tip } from './Shared';
import { Skeleton, SkeletonPanel } from '../../../components/standard';
import { DESTINOS_SETTER } from './destinos';
import FlujoEmbudo from './FlujoEmbudo';
import { COLOR_CANAL, COLOR_FUENTE, etapasParaDibujar, puntaAPunta } from './embudoSetter';
import { acotarAncho, columnasVisibles, filtrarFilas, ordenar } from './rankingConfig';
import { useCloseReal } from './useCloseReal';
import { useRankingConfig } from './useRankingConfig';
import QueComparar from './comparativas/QueComparar';
import TablaComparativa from './comparativas/TablaComparativa';
import './comparativas/comparativas.css';

/**
 * Analizar → Comparativas: UNA tabla (ADR-W446) y, desde ADR-W447 (Mario, 08/12/2026), con menos piezas alrededor.
 * «Qué comparar» abre todo el catálogo de métricas (las cuatro lecturas del close rate son columnas separadas y se
 * pueden ver juntas) con una meta opcional por columna; quién entra se elige en la píldora de personas de arriba y
 * el período en la del período. El orden es siempre de mayor a menor por la columna que se toca. Cada columna se
 * achica o agranda desde el borde de su encabezado.
 *
 * Lo que elige cada persona se guarda en su navegador (`useRankingConfig`, lo lleva `DashboardComercial` para que la
 * píldora de personas y la tabla lean lo mismo; `ajustes`).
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

const Comparativas = ({ datos: datosBase, filtros, irAPersona, fallo = false, onReintentar = null, ajustes = null }) => {
    const propios = useRankingConfig(ajustes ? null : datosBase?.rol);
    const [config, cambiarConfig, restablecer] = ajustes || propios;
    const [orden, setOrden] = useState(null);
    const catalogo = useMemo(() => datosBase?.metricas || [], [datosBase]);
    const columnas = useMemo(() => columnasVisibles(catalogo, config), [catalogo, config]);
    // El close rate real se pide recién cuando su columna está prendida (ver `useCloseReal`).
    const pideReal = columnas.some(c => c.key === 'close_rate_real');
    const { datos, cargando: cargandoReal, fallo: falloReal } = useCloseReal(datosBase, filtros, pideReal);

    if (!datos && fallo) return <FalloCarga texto="No se pudieron cargar las comparativas" onReintentar={onReintentar} />;
    if (!datos) {
        return (
            <Skeleton label="Cargando las comparativas…">
                <SkeletonPanel className="panel" rows={8} rowHeight={40} style={{ minHeight: 420 }} />
            </Skeleton>
        );
    }

    const activa = columnas.find(c => c.key === orden) || columnas[0];
    const filas = ordenar(filtrarFilas(datos.filas, config), activa.key);
    const cambiarAncho = (key, px) => {
        const { [key]: _viejo, ...resto } = config.anchos;
        cambiarConfig({ ...config, anchos: px === null ? resto : { ...resto, [key]: acotarAncho(px) } });
    };

    return (
        <section className="panel ctab-panel">
            <div className="ctab-cab">
                <QueComparar catalogo={catalogo} config={config} onCambiar={cambiarConfig} onRestablecer={restablecer} />
                {pideReal && (cargandoReal || falloReal) && (
                    <p className="t-cap mut ctab-aviso" role="status">
                        {falloReal ? 'No se pudo calcular el close rate real.' : 'Calculando el close rate real…'}
                    </p>
                )}
            </div>
            {filas.length === 0 ? (
                <p className="t-cap mut ctab-aviso">Nadie entra. Elegí personas en la píldora de arriba.</p>
            ) : (
                <TablaComparativa columnas={columnas} filas={filas} equipo={datos.equipo} rol={datos.rol} yo={datos.yo}
                    activa={activa.key} metas={config.metas} anchos={config.anchos} onOrdenar={setOrden}
                    onAncho={cambiarAncho} irAPersona={irAPersona}
                    onReordenar={(metricas) => {
                        // Mover columnas no cambia por cuál se ordena.
                        if (!orden) setOrden(activa.key);
                        cambiarConfig({ ...config, metricas });
                    }} />
            )}
            {datos.embudos && (
                <EmbudosSetters embudos={datos.embudos} yo={datos.yo} rol={datos.rol} irAPersona={irAPersona} />
            )}
        </section>
    );
};

export default Comparativas;
