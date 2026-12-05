import { useCallback, useMemo } from 'react';
import { Chip, EmptyState, Skeleton, SkeletonKpi, SkeletonPanel, useVerRegistros } from '../../components/standard';
import { mensajeDeError } from '../admin/marketing/anuncios/marketingApi';
import { useDatosCacheados } from '../../services/cacheDeVistas';
import { pedirMarketingDireccion } from './direccionMarketingApi';
import EmbudoFuente from './EmbudoFuente';
import KpisMarketing from './KpisMarketing';
import ListaDeCifra from './ListaDeCifra';
import RankingClaves from './RankingClaves';
import SerieCosto from './SerieCosto';
import TalleresTipo from './TalleresTipo';
import './direccionMarketing.css';

const limpio = (periodo) => Object.fromEntries(Object.entries(periodo || {}).filter(([, v]) => v != null && v !== ''));
const fecha = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/**
 * Dirección comercial › Analizar › Marketing (ADR-W360, mockup docs/mockups/direccion-marketing). El marketing del período
 * para la dirección: la base de las cifras, cinco cifras del mes, el embudo de Setting y de Workshop con su costo por paso,
 * las palabras clave, los talleres frío contra caliente y el costo por lead por día. Toda cifra abre la lista que la suma
 * (`useVerRegistros` + las listas de Marketing).
 */
const MarketingDireccion = ({ periodo }) => {
    const params = useMemo(() => limpio(periodo), [periodo]);
    const clave = `mk:direccion:${new URLSearchParams(params).toString()}`;
    const { datos, error, cargando } = useDatosCacheados(clave, (signal) => pedirMarketingDireccion(params, { signal }));
    const registros = useVerRegistros();
    const desde = datos?.desde;
    const hasta = datos?.hasta;
    const moneda = datos?.moneda;

    // `cual`: { fuentes, metrica, clave? }. Las listas piden con las fechas que usó la cifra.
    const ver = useCallback((cual, titulo) => {
        if (!desde) return;
        registros.abrir({
            titulo, subtitulo: `${fecha(desde)} a ${fecha(hasta)}${cual.clave ? ` · palabra ${cual.clave}` : ''}`,
            contenido: <ListaDeCifra key={`${titulo}-${cual.metrica}-${cual.clave}`} fuentes={cual.fuentes} metrica={cual.metrica}
                clave={cual.clave} desde={desde} hasta={hasta} moneda={moneda} />,
        });
    }, [registros.abrir, desde, hasta, moneda]);
    const verLocal = useCallback((titulo, lista) => registros.abrir({
        titulo, subtitulo: `${fecha(desde)} a ${fecha(hasta)}`,
        contenido: <ListaDeCifra key={titulo} fuentes={['workshop']} metrica="talleres" desde={desde} hasta={hasta} moneda={moneda} local={lista} />,
    }), [registros.abrir, desde, hasta, moneda]);

    if (error && !datos) return <EmptyState title={mensajeDeError(error, 'No se pudo cargar el marketing del período.')} />;
    if (!datos) {
        return (
            <Skeleton label="Cargando el marketing del período…" className="dm-vista">
                <div className="ui-grid ui-grid--kpis">{[0, 1, 2, 3].map((i) => <SkeletonKpi key={i} className="ui-kpi" step={i} />)}</div>
                <div className="dm-dos"><SkeletonPanel className="ui-panel" rows={5} rowHeight={34} /><SkeletonPanel className="ui-panel" rows={4} rowHeight={34} step={1} /></div>
                <SkeletonPanel className="ui-panel" rows={8} rowHeight={38} step={2} />
            </Skeleton>
        );
    }
    const { fuentes } = datos;
    return (
        <div className={`dm-vista${cargando ? ' mk-recargando' : ''}`} aria-busy={cargando}>
            <div className="dm-base dm-entra" aria-label="Qué estás viendo">
                <b className="t-cap">Estás viendo</b>
                <Chip subtle>{fecha(desde)} a {fecha(hasta)}</Chip>
                <Chip subtle>Agendas por fecha de alta</Chip>
                <Chip subtle>Cash en neto</Chip>
                <Chip subtle>Compraron: quienes se presentaron y pagaron</Chip>
                <span className="mut t-cap">Las mismas cuentas de Marketing. Cada cifra abre la lista que la suma.</span>
            </div>
            <KpisMarketing fuentes={fuentes} moneda={moneda} ver={ver} />
            <div className="dm-dos">
                {fuentes.setting && <EmbudoFuente fuente={fuentes.setting} moneda={moneda} ver={ver} />}
                {fuentes.workshop && <EmbudoFuente fuente={fuentes.workshop} moneda={moneda} ver={ver} />}
            </div>
            <RankingClaves claves={datos.claves} moneda={moneda} ver={ver} />
            <div className="dm-dos">
                <TalleresTipo talleres={datos.talleres} moneda={moneda} verLocal={verLocal} />
                <SerieCosto serie={datos.serie} moneda={moneda} ver={ver} />
            </div>
            {registros.panel}
        </div>
    );
};

export default MarketingDireccion;
