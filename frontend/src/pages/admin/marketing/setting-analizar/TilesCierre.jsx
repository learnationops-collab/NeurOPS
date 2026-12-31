import { Coins, Crown, Presentation } from 'lucide-react';
import { SkeletonKpi, useVerRegistros } from '../../../../components/standard';
import { Fichas } from '../../../comercial/components/MiniGraficos';
import { Tile, v } from '../../../comercial/components/PiezasAnalizar';
import api from '../../../../services/api';
import ContenidoRegistros from '../anuncios/ContenidoRegistros';
import RecorridoAgendas from './RecorridoAgendas';
import { div, num } from './cuentas';
import './tiles.css';

const NOMBRE = { setting: 'Setting', workshop: 'Workshop', todos: 'Setting y Workshop' };
const presentes = (n) => (n === 1 ? '1 presente' : `${num(n)} presentes`);
const p0 = (x) => (x == null ? '—' : `${Math.round(x * 100)}%`);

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
    const fueron = t.asistieron + t.triage_asistieron;
    const llamadas = t.base + t.triage_base;
    const senas = t.cierres + t.senas;
    const ventas = t.cierres === 1 ? '1 venta' : `${num(t.cierres)} ventas`;
    return (
        <>
            <Tile label="Show up" color={v('success')}
                cifras={[
                    { rot: 'Total', valor: p0(div(fueron, llamadas)), parte: presentes(fueron), base: `de ${num(llamadas)} llamadas`,
                        titulo: 'Las llamadas de closers y las de triage, juntas' },
                    { rot: 'Con closers', valor: p0(div(t.asistieron, t.base)), parte: presentes(t.asistieron), base: `de ${num(t.base)} llamadas`,
                        titulo: 'Ver las llamadas con closers', onClick: lista('closing', 'Llamadas con closers') },
                    { rot: 'En triage', valor: p0(div(t.triage_asistieron, t.triage_base)), parte: presentes(t.triage_asistieron), base: `de ${num(t.triage_base)} llamadas`,
                        color: v('cat-3'), titulo: 'Ver las llamadas de triage', onClick: lista('triage', 'Llamadas de triage') },
                ]}
                help={`De las llamadas de ${de} del período que ya pasaron (con o sin reporte), a cuántas se presentaron. El total suma las de closers y las de triage: quien tuvo las dos cuenta en cada una. Decisores: presentes con el closer que estaban con el que decide, sobre los que el closer respondió. Presentación: presentes con el closer a los que se les mostró la oferta.`}
                humo={[v('success')]} baja={baja}
                ver={ver && (() => ver('agendas', { titulo: `Agendas de ${de}` }))}
                sub={<Fichas cols={2} items={[
                    { clave: 'dec', Icono: Crown, rot: 'Decisores', pct: 100 * (div(t.decisores, t.con_dato_decisor) || 0), base: t.con_dato_decisor, color: v('brand-secondary'),
                        extra: <small>{num(t.decisores)} de {num(t.con_dato_decisor)} con closers</small>,
                        titulo: `${t.decisores} de ${t.con_dato_decisor} con el dato · ${t.asistieron - t.con_dato_decisor} sin responder` },
                    { clave: 'pre', Icono: Presentation, rot: 'Presentación', pct: 100 * (div(t.presentaron, t.asistieron) || 0), base: t.asistieron, color: v('info'),
                        extra: <small>{num(t.presentaron)} de {num(t.asistieron)} con closers</small>,
                        titulo: `${t.presentaron} de ${t.asistieron} presentes con el closer vieron la oferta` },
                ]} />} />
            <Tile label="Close rate" color={v('error')}
                cifras={[
                    { rot: 'By call', valor: p0(div(t.cierres, t.asistieron)), parte: ventas, base: `de ${num(t.asistieron)} presentes`, titulo: `${t.cierres} ventas de ${t.asistieron} llamadas tomadas por closers` },
                    { rot: 'Por presentación', valor: p0(div(t.cierres, t.presentaron)), parte: ventas, base: `de ${num(t.presentaron)} presentaciones`, titulo: `${t.cierres} ventas de ${t.presentaron} presentaciones` },
                ]}
                help="Solo llamadas con closers: las del triage no entran. By call: de los que se presentaron, cuántos compraron (pago completo o split pay, aunque paguen después del período). Por presentación: sobre los que vieron la oferta. Con seña: contando también a los que dejaron seña."
                humo={[v('error')]} baja={baja}
                ver={ver && (() => ver('ventas', { titulo: `Ventas de ${de}` }))}
                sub={<Fichas cols={2} items={[
                    { clave: 'sc', Icono: Coins, rot: 'Con seña', pct: 100 * (div(senas, t.asistieron) || 0), base: t.asistieron, color: v('error'), extra: <small>{num(senas)} de {num(t.asistieron)}</small>,
                        titulo: `By call: ${t.cierres} ventas y ${t.senas} señas de ${t.asistieron} llamadas tomadas` },
                    { clave: 'sp', Icono: Coins, rot: 'Con seña', pct: 100 * (div(senas, t.presentaron) || 0), base: t.presentaron, color: v('error'), extra: <small>{num(senas)} de {num(t.presentaron)}</small>,
                        titulo: `Por presentación: ${t.cierres} ventas y ${t.senas} señas de ${t.presentaron} presentaciones` },
                ]} />} />
            <RecorridoAgendas t={t} lista={lista} />
            {panel}
        </>
    );
};

export const EsqueletoCierre = () => [0, 1, 2].map((i) => <SkeletonKpi key={i} className={`kpi${i === 2 ? ' sa-rec' : ''}`} step={i} detail />);

export default TilesCierre;
