import { Panel } from '../../components/standard';
import { formatear } from '../admin/marketing/anuncios/metricas';

const COLUMNAS = [
    { key: 'taller', header: 'Taller', tipo: 'texto', ancho: 'minmax(200px,1.6fr)' },
    { key: 'fecha', header: 'Fecha', tipo: 'fecha', ancho: '110px' },
    { key: 'inversion', header: 'Inversión', tipo: 'dinero', ancho: '110px' },
    { key: 'agendas', header: 'Agendas', tipo: 'numero', ancho: '90px' },
    { key: 'show_up', header: 'Se presentaron', tipo: 'numero', ancho: '120px' },
    { key: 'ventas', header: 'Ventas', tipo: 'numero', ancho: '90px' },
    { key: 'cash', header: 'Cash', tipo: 'dinero', ancho: '110px' },
];

/**
 * Talleres frío contra caliente (Mario, Estrategia 16/11): los talleres del período sumados por su tipo (Workshop › Planificar),
 * con ROAS, inversión, agendas, show up y ventas. El que rinde más se marca. Cada tarjeta abre sus talleres.
 * Por conjunto de anuncios todavía no: falta el cruce de los grupos (ADR-W152, fases 2 a 4).
 */
const TalleresTipo = ({ talleres, moneda, verLocal }) => {
    const d = (v) => formatear(v, 'money', moneda);
    const conTipo = talleres.filter((t) => t.tipo !== 'sin' && t.talleres);
    const mejor = conTipo.length > 1 ? Math.max(...conTipo.map((t) => t.roas ?? -1)) : null;
    const abrir = (t) => verLocal(`Talleres ${t.label.toLowerCase()}`, {
        columnas: COLUMNAS, filas: t.filas.map((f) => ({ ...f, taller: f.taller })),
        resumen: `${t.talleres} talleres · ${d(t.inversion)} invertidos · ${d(t.cash)} cobrados`,
    });
    return (
        <Panel className="dm-talleres dm-entra">
            <div className="dm-cab"><h3 className="t-h3">Talleres: frío contra caliente</h3></div>
            {!talleres.length && <p className="mut t-body">No hubo talleres en el período.</p>}
            <div className="dm-tipos">
                {talleres.map((t) => (
                    <button type="button" key={t.tipo} className={`dm-tipo${mejor != null && t.roas === mejor && t.tipo !== 'sin' ? ' dm-tipo--gana' : ''}`}
                        onClick={() => abrir(t)} disabled={!t.talleres} aria-label={`Talleres ${t.label}: ver la lista`}>
                        <span className="dm-tipo__cab"><b>{t.label}</b><small className="mut">{t.talleres} {t.talleres === 1 ? 'taller' : 'talleres'}</small></span>
                        <span className="dm-tipo__roas num">{formatear(t.roas, 'veces')} <small className="mut">ROAS</small></span>
                        <span className="dm-tipo__datos">
                            <span>Inversión <b>{d(t.inversion)}</b></span>
                            <span>Agendas <b>{formatear(t.agendas, 'num')}</b></span>
                            <span>Show up <b>{formatear(t.pct_show_up, 'pct')}</b></span>
                            <span>Ventas <b>{formatear(t.ventas, 'num')}</b></span>
                        </span>
                    </button>
                ))}
            </div>
            <p className="t-cap mut dm-nota">
                El tipo de cada taller se elige en Workshop › Planificar. Por conjunto de anuncios falta el cruce de los grupos de WhatsApp con las agendas (ADR-W152).
            </p>
        </Panel>
    );
};

export default TalleresTipo;
