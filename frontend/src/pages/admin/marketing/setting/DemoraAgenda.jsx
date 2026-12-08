import { Bars, Panel } from '../../../../components/standard';
import { formatear } from '../anuncios/metricas';
import { SETTING } from '../todos/comparacion';

/**
 * Del lead a la agenda (Mario, reunión de estrategia del 07/12/2026, la ventana de 7 días de Instagram): cuántos días pasan
 * desde que la persona entra por una palabra clave hasta que agenda, la mediana, cuántos agendan dentro de la ventana y el
 * reparto por tramos. Solo cuenta a quien agendó por Setting en el período y tiene la entrada registrada.
 */
const DemoraAgenda = ({ demora }) => {
    const { con_dato: conDato, agendas, mediana, en_ventana: enVentana, ventana, tramos } = demora;
    const items = tramos.map((t, i) => ({
        key: String(i), value: t.n, label: t.label, display: formatear(t.n, 'num'),
        color: i < 3 ? SETTING.color : 'var(--ln-text-faint)',
        detail: conDato ? `${formatear((t.n * 100) / conDato, 'pct')}` : null,
    }));
    return (
        <Panel className="sa-demora">
            <div className="sa-cab">
                <h3 className="t-h3">Del lead a la agenda</h3>
                <span className="t-cap mut">{formatear(conDato, 'num')} de {formatear(agendas, 'num')} agendas con entrada registrada</span>
            </div>
            <div className="sa-cifras">
                <div>
                    <span className="t-cap mut">Mediana</span>
                    <b className="sa-grande num">{mediana == null ? '—' : `${formatear(mediana, 'num')} ${mediana === 1 ? 'día' : 'días'}`}</b>
                </div>
                <div>
                    <span className="t-cap mut">Agendan dentro de {ventana} días</span>
                    <b className="sa-grande num">{conDato ? formatear((enVentana * 100) / conDato, 'pct') : '—'}</b>
                    <small className="mut">{formatear(enVentana, 'num')} de {formatear(conDato, 'num')}</small>
                </div>
            </div>
            {conDato > 0 && <Bars variant="rows" label="Días del lead a la agenda" items={items} />}
        </Panel>
    );
};

export default DemoraAgenda;
