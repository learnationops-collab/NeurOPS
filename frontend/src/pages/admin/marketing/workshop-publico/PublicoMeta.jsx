import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { Skeleton, SkeletonRow } from '../../../../components/standard';
import { Panel, PanelCab, Vacio } from '../../../comercial/components/PiezasAnalizar';
import { mensajeDeError } from '../anuncios/marketingApi';
import { Lectura } from '../setting-analizar/AudienciaMeta';
import { num, usd } from '../setting-analizar/cuentas';
import { pctDe, pedirAudienciaWorkshop, suma } from './datos';
import '../setting-analizar/audienciaMeta.css';

const useCorte = (corte, { desde, hasta }, version) => useDatosCacheados(`mk:ws-audiencia:${desde}:${hasta}:${corte}`,
    (signal) => pedirAudienciaWorkshop(desde, hasta, corte, { signal }), { version });

/** Un corte de Meta: cada fila con su gasto, sus leads y lo que costó cada uno. */
const Corte = ({ pedido: { datos, error }, titulo, renglones, conLectura }) => {
    const filas = (datos?.filas || []).filter((f) => f.gasto >= 1 || f.resultados);
    const total = suma(filas, 'gasto');
    const max = Math.max(...filas.map((f) => f.gasto), 1);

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
        <div>
            <div className="sa-aud sa-aud-cab wp-aud"><span>{titulo}</span><span>Gasto</span><span>Leads</span><span>$ / lead</span></div>
            {filas.map((f) => (
                <div key={f.key} className="sa-aud wp-aud">
                    <span className="wp-aud-nom">{f.label}</span>
                    <span className="wp-barra" style={{ '--w': f.gasto / max, '--c': 'var(--info)' }}><i /><b>{usd(f.gasto)}</b><small>{pctDe(f.gasto, total)}</small></span>
                    <span className="sa-ppx-n">{num(f.resultados)}</span>
                    <span className="sa-ppx-n">{usd(f.costo)}</span>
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
            <PanelCab titulo="Público de Meta" ayuda="Gasto y leads del píxel de los anuncios de Workshop, como los cuenta Meta (clic 7 días + vista 1 día). La edad y el género solo se conocen acá: el formulario de la agenda no los pregunta." />
        }>
            <div className="wp-meta">
                <Corte pedido={edad} titulo="Edad" renglones={6} conLectura />
                {!caido && <Corte pedido={genero} titulo="Género" renglones={2} />}
            </div>
        </Panel>
    );
};

export default PublicoMeta;
