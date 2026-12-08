import { useDatosCacheados } from '../../../services/cacheDeVistas';
import { getPaises } from '../comercialApi';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import Bandera from '../../../components/ficha/tabs/confirmacion/Bandera';
import { Panel, PanelCab, Vacio } from './PiezasAnalizar';

/**
 * Analizar › Por país (Kerwin, 04/11/2026; gráfico desde ADR-W432): una fila por país del lead (el código de su
 * WhatsApp) con su bandera, una barra de agendas que se llena con las que se presentaron, el show up y el cash.
 * Las ventas, como puntos. Tocar un país abre sus agendas en Revisar; sin lista a la que ir, activa el filtro
 * (`onElegir`). Cuentas en `app/services/paises_comercial.py`.
 */
const pct = (n) => (n === null || n === undefined ? '—' : `${Math.round(n)}%`);
const plata = (n) => `$${Math.round(n || 0).toLocaleString('en-US')}`;

const Fila = ({ f, max, cash, onClick, total }) => {
    const Tag = onClick ? 'button' : 'div';
    return (
        <Tag className={`ppx-fila${total ? ' ppx-fila--total' : ''}${onClick ? ' tc-ir' : ''}`}
            title={`${f.label}: ${f.agendas} agendas, ${f.asistieron} se presentaron, ${f.ventas} ventas`}
            {...(onClick ? { type: 'button', onClick } : {})}>
            <span className="ppx-pais">{!total && <Bandera c={f.pais} />}<span className="trunc">{f.label}</span></span>
            <span className="ppx-barra" aria-hidden="true">
                <span style={{ width: `${(f.agendas / max) * 100}%` }}>
                    <i style={{ width: `${f.agendas ? (f.asistieron / f.agendas) * 100 : 0}%` }} />
                </span>
                <small>{f.agendas}</small>
            </span>
            <b className="ppx-su">{pct(f.show_up)}</b>
            <span className="ppx-ventas" aria-label={`${f.ventas} ventas`}>
                {f.ventas > 0 && (f.ventas <= 6 ? Array.from({ length: f.ventas }, (_, i) => <i key={i} />) : <><i /><small>{f.ventas}</small></>)}
            </span>
            {cash && <b className="ppx-cash">{plata(f.cash)}</b>}
        </Tag>
    );
};

const PanelPaises = ({ filtros, rol, elegidos, onElegir, irA = null, version = 0, className }) => {
    const cash = rol !== 'setters';
    const base = { ...filtros, pais: null };
    const { datos, error } = useDatosCacheados(`comercial:paises:${JSON.stringify(base)}`, (signal) => getPaises(base, { signal }), { version });
    if (error && !datos) return null;

    const alternar = (key) => onElegir(elegidos.includes(key) ? elegidos.filter((k) => k !== key) : [...elegidos, key]);
    // «Todas»: el país cuenta también las agendas descartadas, y la lista por defecto las deja afuera (ADR-W430).
    const tocar = (f) => (irA
        ? (rol === 'closers' ? abrir(irA, { tabla: 'agendas', filtro: { pais: f.label }, chip: 'todas_las', de: `País · ${f.label}` })() : irA('agendas', { pais: f.label }))
        : alternar(f.pais));
    const filas = datos?.paises || [];
    const max = Math.max(1, ...filas.map(f => f.agendas));

    return (
        <Panel id="p-paises" className={className} cab={(
            <PanelCab titulo="Por país"
                ayuda="Agendas por país del lead, según el código de su WhatsApp. La barra son las agendas y lo pintado, las que se presentaron; los puntos, las ventas. Tocá un país para ver sus agendas." />
        )}>
            {!datos ? <Vacio texto="Cargando…" /> : !filas.length ? <Vacio texto="Sin agendas en el período." /> : (
                <div className={`ppx${cash ? '' : ' ppx--sin-cash'}`}>
                    <div className="ppx-fila ppx-cab" aria-hidden="true">
                        <span /><span>Agendas</span><span>Show up</span><span>Ventas</span>{cash && <span>Cash</span>}
                    </div>
                    {filas.map((f, i) => (
                        <div key={f.pais} style={{ '--i': i }} className="ppx-entra">
                            <Fila f={f} max={max} cash={cash} onClick={() => tocar(f)} />
                        </div>
                    ))}
                    <Fila f={{ ...datos.total, label: 'Total' }} max={Math.max(max, datos.total.agendas)} cash={cash} total />
                </div>
            )}
        </Panel>
    );
};

export default PanelPaises;
