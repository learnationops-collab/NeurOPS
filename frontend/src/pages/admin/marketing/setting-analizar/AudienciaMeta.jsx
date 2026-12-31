import { useState } from 'react';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { Panel, PanelCab, Tabs, Vacio } from '../../../comercial/components/PiezasAnalizar';
import { mensajeDeError } from '../anuncios/marketingApi';
import { BANDERA, div, num, pedirAudiencia, usd } from './cuentas';
import './audienciaMeta.css';

const CORTES = [['edad', 'Edad'], ['pais', 'País']];
// Un segmento con menos de esto del gasto no entra en «el más barato / el más caro»: con poco gasto el costo es ruido.
const PESO_MINIMO = 0.05;

export const Lectura = ({ filas, total }) => {
    const pesadas = filas.filter((f) => f.costo != null && f.key.toLowerCase() !== 'unknown' && f.gasto >= total * PESO_MINIMO);
    if (pesadas.length < 2) return null;
    const [barata, cara] = pesadas.reduce(([b, c], f) => [f.costo < b.costo ? f : b, f.costo > c.costo ? f : c], [pesadas[0], pesadas[0]]);
    return (
        <div className="sa-lectura">
            <b>{barata.label} trae el resultado más barato ({usd(barata.costo)}); {cara.label}, el más caro ({usd(cara.costo)}).</b>{' '}
            Solo cuentan los que llevan al menos el {PESO_MINIMO * 100}% del gasto.
        </div>
    );
};

/**
 * Público de Meta (ADR-W494): gasto, resultados y costo por resultado de los anuncios de Setting por edad o por país, como
 * los cuenta Meta. Por país suma las agendas del período (el país del WhatsApp, el mismo de «Por país») y su costo.
 */
const AudienciaMeta = ({ d, rango }) => {
    const [corte, setCorte] = useState('edad');
    const [clave, setClave] = useState('todas');
    const { datos, error } = useDatosCacheados(`mk:analizar-audiencia:${rango.desde}:${rango.hasta}:${corte}`,
        (signal) => pedirAudiencia(rango.desde, rango.hasta, corte, { signal }));
    const principales = [...d.claves].sort((a, b) => (b.gasto || 0) - (a.gasto || 0)).slice(0, 4);
    const c = clave === 'todas' ? null : d.claves.find((x) => x.clave === clave);
    const filas = (c ? datos?.por_clave?.[clave] : datos?.filas) || [];
    const agendasDe = Object.fromEntries(c ? c.paises : d.paises.map((p) => [p.key, p.agendas]));
    const total = filas.reduce((a, f) => a + f.gasto, 0);
    const max = Math.max(...filas.map((f) => f.gasto), 1);
    const porPais = corte === 'pais';

    let cuerpo;
    if (error) cuerpo = <Vacio texto={mensajeDeError(error, 'Meta no respondió el desglose.')} />;
    else if (!datos) cuerpo = <Vacio texto="Pidiéndole el desglose a Meta…" />;
    else if (!filas.length) cuerpo = <Vacio texto="Sin gasto de Setting en el período." />;
    else {
        cuerpo = (
            <>
                <div className={`sa-aud sa-aud-cab${porPais ? ' sa-aud--pais' : ''}`}>
                    <span>{porPais ? 'País' : 'Edad'}</span><span>Gasto</span><span>Resultados</span><span>$ / resultado</span>
                    {porPais && <><span>Agendas</span><span>$ / agenda</span></>}
                </div>
                {filas.map((f) => {
                    const agendas = agendasDe[f.key] || 0;
                    return (
                        <div key={f.key} className={`sa-aud${porPais ? ' sa-aud--pais' : ''}`}>
                            <span className="sa-ppx-pais">{porPais && <em>{BANDERA[f.key] || '🏳️'}</em>}{f.label}</span>
                            <span className="sa-ppx-barra"><span style={{ width: `${(100 * f.gasto) / max}%` }} /><small>{usd(f.gasto)}</small></span>
                            <span className="sa-ppx-n">{num(f.resultados)}</span>
                            <span className="sa-ppx-n">{usd(f.costo)}</span>
                            {porPais && <><span className="sa-ppx-n">{agendas || '—'}</span><span className="sa-ppx-n">{usd(div(f.gasto, agendas))}</span></>}
                        </div>
                    );
                })}
                <Lectura filas={filas} total={total} />
            </>
        );
    }

    return (
        <Panel id="p-audiencia" cab={
            <PanelCab titulo="Público de Meta" ayuda="Gasto y resultados de los anuncios de Setting partidos por edad o por país, como los cuenta Meta (clic 7 días + vista 1 día). Las agendas por país salen del código del WhatsApp. Se pide a Meta al abrir y queda media hora.">
                <Tabs valor={corte} onChange={setCorte} aria="Corte" ops={CORTES} />
                <Tabs valor={clave} onChange={setClave} aria="Palabra clave"
                    ops={[['todas', 'Todas'], ...principales.map((x) => [x.clave, x.nombre])]} />
            </PanelCab>
        }>
            {cuerpo}
        </Panel>
    );
};

export default AudienciaMeta;
