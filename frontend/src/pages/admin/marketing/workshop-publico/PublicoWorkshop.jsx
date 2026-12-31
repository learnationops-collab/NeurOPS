import { useCallback, useState } from 'react';
import { Skeleton, SkeletonPanel, useVerRegistros } from '../../../../components/standard';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import ContenidoRegistros from '../anuncios/ContenidoRegistros';
import { mensajeDeError } from '../anuncios/marketingApi';
import { ErrorDeCarga } from '../esqueletos';
import EnLaClase from './EnLaClase';
import PaisesWorkshop from './PaisesWorkshop';
import PublicoMeta from './PublicoMeta';
import QuienCompra from './QuienCompra';
import { pedirAudienciaWorkshop, pedirListaPublico, pedirPublico } from './datos';
import '../../../comercial/components/tableroCloser.css';
import '../setting-analizar/analizarSetting.css';
import './publicoWorkshop.css';

/**
 * Workshop › Dashboard › el público (ADR-W716): de dónde son y qué perfil tienen los que ven el anuncio, entran a la clase, agendan,
 * se presentan y compran. Lo de Work y lo de Meta se piden aparte: si Meta tarda, lo demás ya se ve.
 */
const PublicoWorkshop = ({ desde, hasta, moneda, base, version = 0 }) => {
    const [intento, setIntento] = useState(0);
    const rango = { desde, hasta };
    const { datos: d, error } = useDatosCacheados(`mk:ws-publico:${base}:${desde}:${hasta}`,
        (signal) => pedirPublico(desde, hasta, base, { signal }), { version: version + intento });
    const { datos: meta, error: errorMeta } = useDatosCacheados(`mk:ws-audiencia:${desde}:${hasta}:pais`,
        (signal) => pedirAudienciaWorkshop(desde, hasta, 'pais', { signal }), { version });
    const { abrir, panel } = useVerRegistros();
    const ver = useCallback((que, { corte, valor, titulo }) => abrir({
        titulo, subtitulo: `Workshop · ${desde} a ${hasta}`,
        contenido: <ContenidoRegistros fuente="workshop" metrica={`publico_${que}`} desde={desde} hasta={hasta} moneda={moneda}
            cargar={({ signal }) => pedirListaPublico(desde, hasta, { que, corte, valor, base }, { signal })} />,
    }), [abrir, desde, hasta, moneda, base]);

    if (error && !d) return <ErrorDeCarga titulo={mensajeDeError(error, 'No se pudo cargar el público de Workshop.')} onReintentar={() => setIntento((n) => n + 1)} />;
    if (!d) {
        return (
            <Skeleton label="Cargando el público de Workshop…">
                <div className="tc">
                    <SkeletonPanel className="panel" rows={7} rowHeight={44} />
                    <SkeletonPanel className="panel" rows={5} rowHeight={44} step={1} />
                </div>
            </Skeleton>
        );
    }
    return (
        <div className="tc wp">
            <PaisesWorkshop filas={d.cortes.find((c) => c.key === 'pais').filas} meta={meta?.filas || null} ver={ver}
                errorMeta={errorMeta && !meta ? mensajeDeError(errorMeta, 'Meta no respondió el gasto por país.') : null}
                conPais={d.clase.con_pais} enClase={d.clase.total.personas} />
            <QuienCompra d={d} ver={ver} />
            <PublicoMeta rango={rango} version={version} />
            <EnLaClase clase={d.clase} ver={ver} />
            {panel}
        </div>
    );
};

export default PublicoWorkshop;
