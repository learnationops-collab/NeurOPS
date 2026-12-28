import { SkeletonPanel } from '../../../../components/standard';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { Panel, PanelCab, Vacio } from '../../../comercial/components/PiezasAnalizar';
import api from '../../../../services/api';
import { num, pct } from './cuentas';
import { Barras } from './PanelesLectura';

const pedirDemora = (desde, hasta, config = {}) =>
    api.get('/marketing/anuncios/setting/demora', { params: { desde, hasta }, ...config }).then((r) => r.data);

/**
 * Setting › Dashboard › Del lead a la agenda (ADR-W692): los días desde que la persona entra por una palabra clave hasta
 * que agenda, y cuántas lo hacen dentro de la ventana de 7 días de Instagram. Los tramos fuera de la ventana van en gris.
 * Se pide aparte, para no demorar los paneles de arriba.
 */
const DemoraAgenda = ({ rango, version, ver }) => {
    const { datos: d, error } = useDatosCacheados(`mk:setting-demora:${rango.desde}:${rango.hasta}`,
        (signal) => pedirDemora(rango.desde, rango.hasta, { signal }), { version });
    if (error && !d) return null;
    if (!d) return <SkeletonPanel className="panel" rows={4} rowHeight={36} step={2} />;
    const abrir = (valor, titulo) => ver('demora', { valor, titulo });
    return (
        <Panel id="p-demora" cab={(
            <PanelCab titulo="Del lead a la agenda"
                ayuda="Los días entre que la persona escribió la palabra clave y agendó. Solo cuenta a quien agendó por Setting en el período y tiene la entrada registrada. Tocá una cifra para ver las personas.">
                <span className="t-cap mut">{num(d.con_dato)} de {num(d.agendas)} agendas con entrada registrada</span>
            </PanelCab>
        )}>
            {!d.con_dato ? <Vacio texto="Sin agendas con entrada registrada en el período." /> : (
                <div className="sa-dem">
                    <button type="button" className="sa-dem-cifra" onClick={() => abrir(undefined, 'Del lead a la agenda')}>
                        <b>{num(d.mediana)} {d.mediana === 1 ? 'día' : 'días'}</b>
                        <small>la mitad agenda antes</small>
                    </button>
                    <button type="button" className="sa-dem-cifra" onClick={() => abrir('ventana', `Agendaron dentro de ${d.ventana} días`)}>
                        <b>{pct(d.en_ventana, d.con_dato)}%</b>
                        <small>agenda dentro de {d.ventana} días · {num(d.en_ventana)} de {num(d.con_dato)}</small>
                    </button>
                    <div>
                        <Barras items={d.tramos.map((t, i) => [t.label, t.n, i < 3 ? undefined : 'var(--text-muted)'])} total={d.con_dato}
                            onAbrir={(label) => abrir(label, `Del lead a la agenda · ${label}`)} />
                    </div>
                </div>
            )}
        </Panel>
    );
};

export default DemoraAgenda;
