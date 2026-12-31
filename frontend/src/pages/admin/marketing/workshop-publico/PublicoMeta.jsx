import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { Skeleton, SkeletonRow } from '../../../../components/standard';
import { Panel, PanelCab, Vacio } from '../../../comercial/components/PiezasAnalizar';
import { mensajeDeError } from '../anuncios/marketingApi';
import { Lectura } from '../setting-analizar/AudienciaMeta';
import { num, usd } from '../setting-analizar/cuentas';
import { pctDe, pedirAudienciaWorkshop, suma } from './datos';
import { useEntrada } from './useEntrada';
import '../setting-analizar/audienciaMeta.css';

const useCorte = (corte, { desde, hasta }, version) => useDatosCacheados(`mk:ws-audiencia:${desde}:${hasta}:${corte}`,
    (signal) => pedirAudienciaWorkshop(desde, hasta, corte, { signal }), { version });

// Con menos del 5% del gasto, el costo por lead de un grupo no se colorea: lo mueven dos o tres leads.
const PESO = 0.05;
const colorCosto = (f, total, medio) => (f.costo == null || f.gasto < total * PESO || !medio ? 'var(--text-muted)'
    : f.costo <= medio * 0.9 ? 'var(--success)' : f.costo >= medio * 1.2 ? 'var(--error)' : 'var(--warning)');

/** Un corte de Meta, en espejo: a la izquierda la parte del gasto que se lleva cada grupo y a la derecha la de los leads que deja. Las
 *  dos con la misma escala: si la derecha es más larga, rinde. La luz que corre va del gasto a los leads. */
const Corte = ({ pedido: { datos, error }, titulo, renglones, conLectura }) => {
    const filas = (datos?.filas || []).filter((f) => f.gasto >= 1 || f.resultados);
    const total = suma(filas, 'gasto');
    const leads = suma(filas, 'resultados');
    const parte = (n, t) => (t ? n / t : 0);
    const max = Math.max(...filas.flatMap((f) => [parte(f.gasto, total), parte(f.resultados, leads)]), 0.01);
    const medio = leads ? total / leads : null;
    const caja = useEntrada(filas.length ? titulo : '');

    if (error && !datos) return <Vacio texto={mensajeDeError(error, 'Meta no respondió el desglose.')} />;
    if (!datos) {
        return (
            <Skeleton label={`Pidiéndole a Meta el desglose por ${titulo.toLowerCase()}…`}>
                {Array.from({ length: renglones }, (_, i) => <SkeletonRow key={i} step={i} height={38} cells={['50%', '80%', '40%', '40%']} columns="76px minmax(120px, 2fr) 64px 76px" />)}
            </Skeleton>
        );
    }
    if (!filas.length) return <Vacio texto={`Sin gasto de Workshop por ${titulo.toLowerCase()} en el período.`} />;
    return (
        <div ref={caja}>
            <div className="wm-fila wm-cab"><span>Gasto</span><span>{titulo}</span><span>Leads</span><span>$ / lead</span></div>
            {filas.map((f, i) => (
                <div key={f.key} className="wm-fila" style={{ '--i': i }} title={`${f.label}: ${pctDe(f.gasto, total)} del gasto y ${pctDe(f.resultados, leads)} de los leads`}>
                    <span className="wm-lado wm-lado--izq"><small>{pctDe(f.gasto, total)}</small><b>{usd(f.gasto)}</b>
                        <span className="wm-pista"><i data-m="izq" data-n={i} style={{ width: `${(100 * parte(f.gasto, total)) / max}%` }} /></span></span>
                    <span className="wm-nom">{f.label}</span>
                    <span className="wm-lado"><span className="wm-pista"><i data-m="barra" data-n={i + 3} style={{ width: `${(100 * parte(f.resultados, leads)) / max}%` }} /></span>
                        <b>{num(f.resultados)}</b><small>{pctDe(f.resultados, leads)}</small></span>
                    <span className="wm-costo" style={{ '--c': colorCosto(f, total, medio) }}>{usd(f.costo)}</span>
                </div>
            ))}
            {conLectura && <Lectura filas={filas} total={total} />}
        </div>
    );
};

/** Público de Meta de los anuncios de Workshop, por edad y por género. Por país está en «Del anuncio a la venta». */
const PublicoMeta = ({ rango, version }) => {
    const edad = useCorte('edad', rango, version);
    const genero = useCorte('genero', rango, version);
    // Si Meta no respondió ninguno de los dos, se avisa una sola vez.
    const caido = edad.error && !edad.datos && genero.error && !genero.datos;
    return (
        <Panel id="p-ws-meta" className="tc-c7" cab={
            <PanelCab titulo="Público de Meta" ayuda="Gasto y leads del píxel de los anuncios de Workshop, como los cuenta Meta (clic 7 días + vista 1 día). A la izquierda, la parte del gasto; a la derecha, la de los leads: si la derecha es más larga, ese grupo rinde. El costo por lead va en verde si está por debajo del promedio y en rojo si está bien por encima. La edad y el género solo se conocen acá: el formulario de la agenda no los pregunta." />
        }>
            <div className="wp-meta">
                <Corte pedido={edad} titulo="Edad" renglones={6} conLectura />
                {!caido && <Corte pedido={genero} titulo="Género" renglones={2} />}
            </div>
        </Panel>
    );
};

export default PublicoMeta;
