import { SkeletonKpi, useVerRegistros } from '../../../../components/standard';
import { Tile, v } from '../../../comercial/components/PiezasAnalizar';
import api from '../../../../services/api';
import ContenidoRegistros from '../anuncios/ContenidoRegistros';
import { BarrasCloseRate, RamasShowUp } from './DibujosCierre';
import RecorridoAgendas from './RecorridoAgendas';
import './tiles.css';

const NOMBRE = { setting: 'Setting', workshop: 'Workshop', todos: 'Setting y Workshop' };

/** Las cifras de las llamadas del período de una fuente (`setting_cierre_service.totales`): 'workshop' o 'todos'. */
export const pedirCierreDe = (fuente, desde, hasta, config = {}) =>
    api.get(`/marketing/anuncios/cierre/${fuente}`, { params: { desde, hasta }, ...config }).then((r) => r.data);

const pedirLista = (fuente, desde, hasta, que, config) =>
    api.get(`/marketing/anuncios/cierre/${fuente}/lista`, { params: { desde, hasta, que }, ...config }).then((r) => r.data);

/**
 * Las llamadas del período, por fecha de reunión (Mario, 31/12/2026, ADR-W719). Show up junta las dos llamadas y las separa: la del
 * closer y la del triage. Decisores, presentación y close rate son solo de las llamadas con closers. Debajo, el recorrido de las
 * agendas entre las dos. `ver(que, { titulo })` abre las listas de la pantalla; `baja`: el panel al que baja el botón de profundizar.
 * Van sueltas: la grilla (`.sa-tiles`) la pone quien las usa.
 */
const TilesCierre = ({ t, fuente, rango: { desde, hasta }, ver, baja }) => {
    const { abrir, panel } = useVerRegistros();
    const de = NOMBRE[fuente];
    const lista = (que, titulo) => () => abrir({
        titulo, subtitulo: `${de} · ${desde} a ${hasta}`,
        contenido: <ContenidoRegistros fuente={fuente} metrica={`recorrido_${que}`} desde={desde} hasta={hasta}
            cargar={({ signal }) => pedirLista(fuente, desde, hasta, que, { signal })} />,
    });
    return (
        <>
            <Tile label="Show up" dibujo={<RamasShowUp t={t} lista={lista} />}
                help={`De las llamadas de ${de} del período que ya pasaron (con o sin reporte), a cuántas se presentaron. El total junta las de closers y las de triage: quien tuvo las dos cuenta en cada una. Decisores: presentes con el closer que estaban con el que decide, sobre los que el closer respondió. Presentación: presentes con el closer a los que se les mostró la oferta.`}
                humo={[v('success')]} baja={baja}
                ver={ver && (() => ver('agendas', { titulo: `Agendas de ${de}` }))} />
            <Tile label="Close rate" dibujo={<BarrasCloseRate t={t} />}
                help="Solo llamadas con closers: las del triage no entran. By call: de los que se presentaron, cuántos compraron (pago completo o split pay, aunque paguen después del período). Por presentación: sobre los que vieron la oferta; son menos, por eso su barra es más corta. Con seña: contando también a los que dejaron seña."
                humo={[v('error')]} baja={baja}
                ver={ver && (() => ver('ventas', { titulo: `Ventas de ${de}` }))} />
            <RecorridoAgendas t={t} lista={lista} />
            {panel}
        </>
    );
};

export const EsqueletoCierre = () => [0, 1, 2].map((i) => <SkeletonKpi key={i} className={`kpi${i === 2 ? ' sa-rec' : ''}`} step={i} detail />);

export default TilesCierre;
