import { Panel } from '../../../../components/standard';
import { formatear } from '../anuncios/metricas';

// Cómo terminaron los entrantes del período. `m`: la lista que abre cada parte (`fuentes_registros_service`); null = sin lista.
const PARTES = [
    { k: 'calificados', l: 'Calificados', c: 'var(--success)', m: 'calificados' },
    { k: 'apertura', l: 'Descartó la apertura', c: 'var(--error)', m: 'desc_apertura', desc: true,
      tip: 'El flujo los descalificó por lo que respondieron (por ejemplo, no son médicos). Hasta el 08/12/2026 incluye también lo que el setter corrigió a mano.' },
    { k: 'formulario', l: 'Descartó el formulario', c: 'var(--warning)', m: 'desc_formulario', desc: true,
      tip: 'El formulario de agenda los cortó por una respuesta que descalifica.' },
    { k: 'setter', l: 'Descartó el setter', c: 'var(--brand-secondary)', m: 'desc_setter', desc: true,
      tip: 'El setter (o la dirección) los marcó descalificados a mano en Entrantes. Se registra desde el 08/12/2026.' },
    { k: 'closer', l: 'Descartó el closer', c: 'var(--info)', m: 'desc_closer', desc: true,
      tip: 'El closer los marcó «Descalificado» o «No Lead» en la llamada.' },
    { k: 'en_conversacion', l: 'En conversación', c: 'var(--ln-text-faint)', m: null },
    { k: 'sin_respuesta', l: 'Sin respuesta', c: 'var(--ln-track)', m: null },
];

/**
 * Por qué no califican (Mario, reunión de estrategia del 07/12/2026: «cuántos se descalifican automáticamente por las
 * preguntas, pero también cuántos descalifican los settings»): una barra con cómo terminaron los entrantes y, debajo, cada
 * parte con su número. Las que tienen lista la abren.
 */
const PorQueNoCalifican = ({ datos, ver }) => {
    const valor = (p) => (p.desc ? datos.descalificados[p.k] : datos[p.k]) || 0;
    const total = datos.entrantes || 0;
    const partes = PARTES.map((p) => ({ ...p, n: valor(p) }));
    return (
        <Panel className="sa-porque">
            <div className="sa-cab">
                <h3 className="t-h3">Por qué no califican</h3>
                <span className="t-cap mut">{formatear(total, 'num')} entrantes</span>
            </div>
            <div className="sa-partes" aria-hidden="true">
                {partes.filter((p) => p.n).map((p) => <i key={p.k} style={{ flexGrow: p.n, background: p.c }} />)}
            </div>
            <ul className="sa-ley">
                {partes.map((p) => {
                    const contenido = (
                        <>
                            <i style={{ background: p.c }} aria-hidden="true" />
                            <span>{p.l}</span>
                            <b className="num">{formatear(p.n, 'num')}</b>
                            <small className="mut num">{total ? formatear((p.n * 100) / total, 'pct') : '—'}</small>
                        </>
                    );
                    return (
                        <li key={p.k} data-tip={p.tip ? `${p.l}|${p.tip}` : undefined}>
                            {p.m && p.n ? (
                                <button type="button" className="sa-parte" onClick={() => ver(p.m, p.l)}>{contenido}</button>
                            ) : <span className="sa-parte">{contenido}</span>}
                        </li>
                    );
                })}
            </ul>
        </Panel>
    );
};

export default PorQueNoCalifican;
