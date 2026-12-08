import { useState } from 'react';
import { ChevronsDown } from 'lucide-react';
import { Modal, ModalHeader } from '../../../components/standard';
import { useDatosCacheados } from '../../../services/cacheDeVistas';
import { getPorQueCompran } from '../comercialApi';
import { Panel, PanelCab, Vacio } from './PiezasAnalizar';
import './porQueCompran.css';

/**
 * Analizar › Por qué compran y por qué no (ADR-W187, pedido de Mario del 19/11): lo que no está en ningún otro panel.
 *  - Arriba, lo que más separa a los que compran: quién decide × si puede invertir (del formulario de agenda y las
 *    ventas reales; el detalle por respuesta está en Segmentos › Respuesta).
 *  - Las objeciones de las llamadas que no cerraron en el período, agrupadas por palabras clave
 *    (`objeciones_categorias`); cada categoría abre sus textos para ver si el criterio está bien.
 * Lo que casi frenó a los que SÍ compraron llega con el formulario de ingreso de la Academia (siguiente paso).
 */
const pctTexto = (x) => (x == null ? '—' : `${String(x).replace('.', ',')}%`);
const celda = (cruce, d, i) => cruce?.find(c => c.decide === d && c.invierte === i);

const Textos = ({ cat, onCerrar }) => (
    <Modal onClose={onCerrar} labelledBy="pq-t" className="pq-modal">
        <ModalHeader title={`${cat.label} · ${cat.n}`} titleId="pq-t" subtitle={cat.subtitulo || 'Lo que escribió el closer al reportar «No cerró»'} onClose={onCerrar} />
        <ul className="pq-textos">
            {cat.textos.map((t, i) => (
                <li key={i}><p>«{t.texto}»</p><small>{[t.cliente, t.closer, t.fecha].filter(Boolean).join(' · ')}</small></li>
            ))}
        </ul>
    </Modal>
);

// Decía que decide solo y en la llamada no estuvo el decisor: qué fue, según el closer (04/12/2026).
const SUB_DECISOR = 'El formulario decía que decide solo; en la llamada no estuvo el decisor';

/** Una objeción: el nombre entero arriba, la barra y el % abajo. La cantidad, en el tooltip. */
const Barra = ({ c, ancho, color, onAbrir }) => (
    <button type="button" className="tc-obj tc-ir" style={{ '--c': color }} onClick={() => onAbrir(c)}
        title={`${c.n} · ver lo que escribió el closer`} aria-label={`${c.label}: ${pctTexto(c.pct)}, ${c.n}. Ver lo que escribió el closer`}>
        <span>{c.label}</span>
        <span className="tc-pista" aria-hidden="true"><i style={{ width: `${ancho}%` }} /></span>
        <b>{pctTexto(c.pct)}</b>
    </button>
);

/** Quién decide × si puede invertir: cuánto compra cada combinación, más verde cuanto más compra. */
const Matriz = ({ cruce }) => {
    const max = Math.max(1, ...cruce.map(c => c.pct || 0));
    const celdaDe = (d, i) => {
        const c = celda(cruce, d, i);
        return (
            <span className="tc-pq-celda" style={{ '--t': c ? (c.pct || 0) / max : 0 }} title={c ? `Compraron ${c.compraron} de ${c.n}` : 'Sin respuestas'}>
                <b>{c ? pctTexto(c.pct) : '—'}</b><small>{c ? `${c.compraron}/${c.n}` : ''}</small>
            </span>
        );
    };
    return (
        <div className="tc-pq-mat" role="group" aria-label="Cuánto compran según quién decide y si puede invertir">
            <small /><small className="tc-pq-col">Puede invertir</small><small className="tc-pq-col">No puede</small>
            <small>Decide solo</small>{celdaDe('solo', 'puede')}{celdaDe('solo', 'no_puede')}
            <small>Con apoyo</small>{celdaDe('apoyo', 'puede')}{celdaDe('apoyo', 'no_puede')}
        </div>
    );
};

const PorQueCompran = ({ filtros, onVerSegmentos, className }) => {
    const [abierta, setAbierta] = useState(null);
    const { datos, error } = useDatosCacheados(`comercial:por-que:${JSON.stringify(filtros)}`,
        (signal) => getPorQueCompran(filtros, { signal }));
    const obj = datos?.objeciones;
    const dec = datos?.decisor;
    const max = Math.max(1, ...(obj?.categorias || []).map(c => c.pct));
    return (
        <Panel id="p-por-que" className={className} cab={
            <PanelCab titulo="Por qué compran y por qué no"
                ayuda={'Izquierda: cuánto compra cada combinación de quién decide y si puede invertir (formulario de agenda y '
                    + 'ventas reales desde junio). Derecha: las objeciones de las llamadas que no cerraron, por palabras clave. '
                    + 'Tocá una barra para leerlas.'} />
        }>
            {error && !datos ? <Vacio texto="No se pudo cargar. Recargá la página." /> : !datos ? <Vacio texto="Cargando…" /> : (
                <div className="tc-pq">
                    {datos.cruce?.length > 0 && (
                        <div className="tc-pq-vs">
                            <span className="tc-rot">Compran</span>
                            <Matriz cruce={datos.cruce} />
                            <div className="tc-pq-pie">
                                <span className="tc-chip" title="Close rate promedio de todas las respuestas">Promedio {pctTexto(datos.promedio)}</span>
                                {onVerSegmentos && (
                                    <button type="button" className="tc-chip tc-ir" onClick={onVerSegmentos} title="Ver el detalle por respuesta en Segmentos">
                                        Por respuesta <ChevronsDown size={12} aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                    <div className="tc-pq-obj">
                        <div className="tc-pq-cab">
                            <span className="tc-rot">No cerraron</span>
                            <small className="tc-mut" style={{ fontSize: 11 }} title="Llamadas que no cerraron con la objeción escrita">
                                {obj.con_texto} de {obj.total} con objeción
                            </small>
                        </div>
                        {obj.categorias.length
                            ? obj.categorias.map(c => <Barra key={c.clave} c={c} ancho={(c.pct / max) * 100} color="var(--error)" onAbrir={setAbierta} />)
                            : <Vacio texto="Sin objeciones escritas en el período." />}
                        {dec && (
                            <>
                                <div className="tc-pq-cab" style={{ marginTop: 10 }}>
                                    <span className="tc-rot" title={SUB_DECISOR}>Faltó el decisor</span>
                                    <small className="tc-mut" style={{ fontSize: 11 }} title={SUB_DECISOR}>{dec.total} de {dec.asistieron} con show up</small>
                                </div>
                                {dec.tipos.map(t => (
                                    <Barra key={t.clave} c={t} ancho={t.pct} color="var(--warning)" onAbrir={(x) => setAbierta({ ...x, subtitulo: SUB_DECISOR })} />
                                ))}
                            </>
                        )}
                    </div>
                </div>
            )}
            {abierta && <Textos cat={abierta} onCerrar={() => setAbierta(null)} />}
        </Panel>
    );
};

export default PorQueCompran;
