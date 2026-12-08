import { useCallback, useEffect } from 'react';
import useEstadoGuardado from '../../../hooks/useEstadoGuardado';
import { useDatosCacheados } from '../../../services/cacheDeVistas';
import { useVerRegistros } from '../../../components/standard';
import ContenidoRegistros from '../../admin/marketing/anuncios/ContenidoRegistros';
import FiltroSegmentos from '../../admin/marketing/todos/FiltroSegmentos';
import { COLOR_SEGMENTO } from '../../admin/marketing/todos/segmentos';
import { getSegmentos, getSegmentosRegistros } from '../comercialApi';
import CorteRespuesta from './CorteRespuesta';
import { Panel, PanelCab, Vacio } from './PiezasAnalizar';
import { Segmented, fmt, useMontado } from './Shared';
import { destinoDeSegmento } from './destinos';
import { Medidores } from './MiniGraficos';
import { abrir as abrirLista } from '../../../components/dashboard/MetricaClicable';
import '../../admin/marketing/todos/segmentos.css';
import './segmentosPanel.css';

/**
 * Analizar › Segmentos, rehecho el 09/11/2026 (pedido de Mario): lo central es QUÉ PORCENTAJE de A, B, C y D se
 * agenda (o asiste, o compra), en general y por closer, triage, setter, fuente u origen, y poder compararlo de un
 * vistazo. Cada grupo es una barra al 100% partida por segmento; debajo, finita, la del período comparado. Arriba,
 * el General con el rendimiento de cada segmento (show up y cierre). Cada tramo abre la lista que lo suma.
 *
 * Los cortes y las cuentas salen de `app/services/segmentos_comercial.py`: triage va aparte de los closers (otro
 * perfil de llamada) y «Sin agrupar» ya no existe: el General está siempre arriba.
 */
const CIFRAS = [
    { key: 'agendas', label: 'Agendas', lista: 'agendas' },
    { key: 'asistieron', label: 'Asistieron', lista: 'asistieron' },
    { key: 'ventas', label: 'Ventas', lista: 'ventas' },
];
const CORTES = ['closer', 'triage', 'setter', 'fuente', 'origen', 'respuesta'];
// «Respuesta» (ADR-W187) no es un corte del backend de Segmentos: lo dibuja `CorteRespuesta` con sus propios datos.
const RESPUESTA = { key: 'respuesta', label: 'Respuesta' };
/** El evento con el que otro panel (Por qué compran) pide ver un corte: `{ detail: 'respuesta' }`. */
export const EVENTO_CORTE = 'segmentos:corte';
const INICIAL = { corte: 'closer', campo: 'agendas' };
const normalizar = (m) => ({
    corte: CORTES.includes(m?.corte) ? m.corte : INICIAL.corte,
    campo: CIFRAS.some(c => c.key === m?.campo) ? m.campo : INICIAL.campo,
});

const reparto = (grupo, campo) => {
    const total = grupo.total?.[campo] || 0;
    return grupo.filas.map(f => ({ ...f, n: f[campo] || 0, pct: total ? ((f[campo] || 0) / total) * 100 : 0 }));
};
const repartoPrevio = (grupo, campo) => {
    const total = grupo.total?.previo?.[campo] || 0;
    return grupo.filas.map(f => ({ segmento: f.segmento, n: f.previo?.[campo] || 0,
        pct: total ? ((f.previo?.[campo] || 0) / total) * 100 : 0 }));
};
const redondo = (x) => Math.round(x);

/** Barra al 100%: un tramo por segmento, con su % adentro si entra. */
const Barra = ({ partes, alto = 'md', onVer, nombre, montado }) => (
    <div className={`sgp-barra sgp-barra--${alto}`}>
        {partes.filter(p => p.n > 0).map(p => {
            const titulo = `${p.label || p.segmento}: ${p.n} (${redondo(p.pct)}%)${nombre ? ` · ${nombre}` : ''}`;
            const estilo = { flex: montado ? p.pct : 0.0001, background: COLOR_SEGMENTO[p.segmento] };
            return onVer ? (
                <button key={p.segmento} type="button" style={estilo} title={`${titulo} · ver la lista`}
                    onClick={() => onVer(p)}>
                    {alto !== 'sm' && p.pct >= 9 && <span className="num">{redondo(p.pct)}%</span>}
                </button>
            ) : <i key={p.segmento} style={estilo} title={titulo} />;
        })}
        {!partes.some(p => p.n > 0) && <span className="sgp-vacia">sin datos</span>}
    </div>
);

/** El cambio del total contra el período comparado: «▲ 30%» en verde o «▼ 22%» en rojo. */
const Cambio = ({ actual, previo }) => {
    if (previo === undefined || previo === null || actual === previo) return null;
    if (!previo) return <small className="sgp-cambio" style={{ '--c': 'var(--success)' }}>nuevo</small>;
    const rel = Math.round(((actual - previo) / previo) * 100);
    return (
        <small className="sgp-cambio num" style={{ '--c': rel > 0 ? 'var(--success)' : 'var(--error)' }}
            title={`Antes: ${previo}`}>
            {rel > 0 ? '▲' : '▼'} {Math.abs(rel)}%
        </small>
    );
};

const General = ({ grupo, campo, onVer, montado, hayPrevio, filtrado }) => {
    const partes = reparto(grupo, campo.key);
    const antes = hayPrevio ? repartoPrevio(grupo, campo.key) : null;
    return (
        <div className="sgp-general">
            <div className="sgp-general-cab">
                <b className="sgp-general-n num">{fmt.num(grupo.total[campo.key] || 0)}</b>
                <small className="sgp-mut">{campo.label.toLowerCase()}</small>
                {hayPrevio && <Cambio actual={grupo.total[campo.key] || 0} previo={grupo.total.previo?.[campo.key]} />}
            </div>
            <Barra partes={partes} alto="lg" montado={montado} nombre="General"
                onVer={(p) => onVer(grupo, p, true)} />
            {antes && <Barra partes={antes} alto="sm" montado={montado} nombre="período comparado" />}
            <div className="sgp-segs">
                {partes.map((p, i) => {
                    // Con el Filtro completo puesto solo quedan los segmentos que tienen algo (20/11/2026).
                    if (filtrado && !p.n) return null;
                    const pp = antes ? Math.round(p.pct - antes[i].pct) : null;
                    return (
                        <button key={p.segmento} type="button" className="sgp-seg" disabled={!p.n}
                            style={{ '--c': COLOR_SEGMENTO[p.segmento], '--i': i }} onClick={() => onVer(grupo, p, true)}
                            title={`Ver ${p.n} ${campo.label.toLowerCase()} del segmento ${p.label}`}>
                            <span className="sgp-seg-cab"><i />{p.label}</span>
                            <b className="sgp-seg-pct num">{redondo(p.pct)}%</b>
                            <span className="sgp-seg-n" title={pp ? `${pp > 0 ? '+' : ''}${pp} puntos contra el período comparado` : undefined}>
                                {p.n}
                                {pp ? <span className={`tc-chip tc-chip--${pp > 0 ? 'up' : 'dn'}`}>{pp > 0 ? '↑' : '↓'} {Math.abs(pp)}</span> : null}
                            </span>
                            {p.n > 0 && (
                                <Medidores items={[
                                    { rot: 'Show', pct: p.show_up, base: 1, color: 'var(--success)', titulo: 'Show up: asistieron ÷ agendas con resultado' },
                                    { rot: 'Cierre', pct: p.cierre, base: 1, color: 'var(--info)', titulo: 'Cierre: ventas ÷ asistieron' },
                                ]} />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

/** El reparto de las agendas por segmento: la barra y, debajo, cada segmento con su % (ADR-W432). */
const Reparto = ({ grupo, onVer, montado }) => {
    const partes = reparto(grupo, 'agendas');
    const total = grupo.total.agendas || 0;
    if (!total) return <Vacio texto="Sin agendas en el período." />;
    return (
        <div className="sgs">
            <Barra partes={partes} alto="lg" montado={montado} nombre="Agendas" onVer={(p) => onVer(grupo, p, true)} />
            <div className="sgs-items">
                {partes.map((p, i) => {
                    const Tag = p.n ? 'button' : 'span';
                    return (
                        <Tag key={p.segmento} className="sgs-item" data-cero={p.n ? undefined : '1'} style={{ '--c': COLOR_SEGMENTO[p.segmento], '--i': i }}
                            title={`${p.n} de ${total} agendas`}
                            {...(p.n ? { type: 'button', onClick: () => onVer(grupo, p, true), 'aria-label': `${p.label}: ${redondo(p.pct)}%, ${p.n} agendas. Ver la lista` } : {})}>
                            <span className="sgs-letra">{p.segmento === 'sin' ? '–' : p.segmento}</span>
                            <b>{redondo(p.pct)}%</b>
                        </Tag>
                    );
                })}
            </div>
        </div>
    );
};

const FilaGrupo = ({ grupo, campo, onVer, montado, hayPrevio, i }) => {
    const total = grupo.total[campo.key] || 0;
    return (
        <div className="sgp-fila" style={{ '--i': i }}>
            <div className="sgp-fila-nombre">
                <b className="trunc">{grupo.label}</b>
                <span className="sgp-fila-n">
                    <small className="num">{fmt.num(total)}</small>
                    {hayPrevio && <Cambio actual={total} previo={grupo.total.previo?.[campo.key]} />}
                </span>
            </div>
            <div className="sgp-fila-barras">
                <Barra partes={reparto(grupo, campo.key)} montado={montado} nombre={grupo.label}
                    onVer={(p) => onVer(grupo, p, false)} />
                {hayPrevio && <Barra partes={repartoPrevio(grupo, campo.key)} alto="sm" montado={montado}
                    nombre={`${grupo.label} · período comparado`} />}
            </div>
        </div>
    );
};

const SegmentosPanel = ({ filtros, rol, elegidos, onElegir, version = 0, filtrado = false, irA = null, simple = false, className }) => {
    const [guardado, poner] = useEstadoGuardado('cm_segmentos_vista_v2', INICIAL, { normalizar });
    const { corte, campo: campoKey } = guardado;
    const montado = useMontado();
    const registros = useVerRegistros();
    const porRespuesta = !simple && corte === RESPUESTA.key;
    // Simple (Mis datos del closer, ADR-W432): solo el reparto general; el segmento se filtra arriba.
    const corteDatos = porRespuesta || simple ? 'ninguno' : corte;
    const clave = JSON.stringify({ filtros, corte: corteDatos });
    const { datos, error: falla } = useDatosCacheados(`comercial:segmentos:${clave}`,
        (signal) => getSegmentos(filtros, { signal }, corteDatos), { version });
    useEffect(() => {
        const ver = (e) => { if (CORTES.includes(e.detail)) poner({ corte: e.detail }); };
        window.addEventListener(EVENTO_CORTE, ver);
        return () => window.removeEventListener(EVENTO_CORTE, ver);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const campo = simple ? CIFRAS[0] : (CIFRAS.find(c => c.key === campoKey) || CIFRAS[0]);

    const abrir = useCallback((grupo, parte, esGeneral) => {
        // El closer lo ve en su lista (Revisar), con el mismo corte, para poder corroborarlo (ADR-W430).
        if (irA && rol === 'closers') {
            abrirLista(irA, destinoDeSegmento(campo.key, parte.segmento, esGeneral ? null : corte, esGeneral ? null : grupo.label))();
            return;
        }
        const delGrupo = esGeneral ? {} : { corte, grupo: grupo.key };
        registros.abrir({
            titulo: `${campo.label} · ${parte.label}${esGeneral ? '' : ` · ${grupo.label}`}`,
            subtitulo: `${datos?.dates?.start ?? ''} a ${datos?.dates?.end ?? ''}`,
            contenido: <ContenidoRegistros fuente="comercial-segmentos" metrica={campo.lista} segmento={parte.segmento}
                cargar={({ signal }) => getSegmentosRegistros(filtros, campo.lista, parte.segmento, { signal }, delGrupo)} />,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [registros.abrir, clave, campo, datos, irA, rol]);

    if (falla && !datos) return null;
    if (simple) {
        return (
            <Panel id="p-segmentos" className={className} cab={
                <PanelCab titulo="Segmentos" ayuda="Qué parte de tus agendas del período es de cada segmento. Tocá uno para ver la lista." />
            }>
                {!datos?.general ? <Vacio texto="Cargando…" /> : <Reparto grupo={datos.general} onVer={abrir} montado={montado} />}
            </Panel>
        );
    }
    const hayPrevio = Boolean(datos?.comparacion);
    // Sin filtro, también los que solo tienen datos en el período comparado; con el Filtro completo, solo los de este.
    const grupos = (datos?.grupos || []).filter(g => (g.total[campo.key] || 0) > 0
        || (!filtrado && (g.total.previo?.[campo.key] || 0) > 0));
    const cortes = [...(datos?.cortes || []).filter(c => CORTES.includes(c.key)), RESPUESTA];

    return (
        <Panel id="p-segmentos" className={className} cab={
            <PanelCab titulo={rol === 'setters' ? 'Agendas por segmento' : 'Segmentos'}
                ayuda="Qué parte es de cada segmento: cada barra suma 100% y la finita de abajo es el período comparado. Tocá un tramo para ver la lista." />
        }>
            {datos && (
                <div className="sgp-controles">
                    <Segmented opciones={cortes} valor={corte} onChange={(key) => poner({ corte: key })} ariaLabel="Agrupar por" />
                    {!porRespuesta && <Segmented opciones={CIFRAS} valor={campo.key} onChange={(key) => poner({ campo: key })} ariaLabel="Cifra" chico />}
                    {!porRespuesta && <FiltroSegmentos segmentos={datos.segmentos} elegidos={elegidos} cuentas={datos.cuentas} onCambiar={onElegir} />}
                </div>
            )}
            {datos && porRespuesta ? <CorteRespuesta version={version} /> : !datos ? <Vacio texto="Cargando…" /> : (
                <>
                    {datos.general && <General grupo={datos.general} campo={campo} onVer={abrir} montado={montado} hayPrevio={hayPrevio} filtrado={filtrado} />}
                    {hayPrevio && (
                        <p className="sgp-leyenda">
                            <span className="sgp-ley-actual" /> ahora
                            <span className="sgp-ley-antes" /> {fmt.fecha(datos.comparacion.desde)} a {fmt.fecha(datos.comparacion.hasta)}
                        </p>
                    )}
                    <div className="sgp-filas">
                        {grupos.length ? grupos.map((g, i) => (
                            <FilaGrupo key={g.key} grupo={g} campo={campo} onVer={abrir} montado={montado}
                                hayPrevio={hayPrevio} i={i} />
                        )) : <Vacio texto="Sin datos en este corte." />}
                    </div>
                </>
            )}
            {registros.panel}
        </Panel>
    );
};

export default SegmentosPanel;
