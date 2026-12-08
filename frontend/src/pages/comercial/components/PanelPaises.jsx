import { ChevronRight } from 'lucide-react';
import { useDatosCacheados } from '../../../services/cacheDeVistas';
import { getPaises } from '../comercialApi';
import { Panel, PanelCab, Vacio } from './PiezasAnalizar';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import './panelPaises.css';

/**
 * Analizar › Por país (Kerwin, 04/11/2026): las agendas del período por el país del lead (el código de su WhatsApp),
 * con show up, ventas, cierre y cash de cada uno. Los países suman el total de arriba. Siempre muestra todos los
 * países, también con el filtro «País» puesto, para poder compararlos. Tocar uno abre sus agendas en Revisar (`irA`, pedido de
 * Mario 06/12/2026: «me tiene que ir a la persona de Venezuela que agendó»); sin lista a la que ir, activa el filtro (`onElegir`). Cuentas en `app/services/paises_comercial.py`.
 */
const POR_ROL = {
    closers: { agendas: 'Agendas', cash: true },
    setters: { agendas: 'Generadas', cash: false },
};

const entero = (n) => Number(n || 0).toLocaleString('es-AR');
const pct = (n) => (n === null || n === undefined ? '—' : `${n.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`);
const plata = (n) => `$${Math.round(n || 0).toLocaleString('es-AR')}`;

const Celdas = ({ f, cash }) => (
    <>
        <span role="cell" className="num">{entero(f.agendas)}</span>
        <span role="cell" className="num">{entero(f.asistieron)}</span>
        <span role="cell" className="num">{pct(f.show_up)}</span>
        <span role="cell" className="num">{entero(f.ventas)}{f.cierre !== null ? <small> · {pct(f.cierre)}</small> : null}</span>
        {cash && <span role="cell" className="num">{plata(f.cash)}</span>}
    </>
);

const PanelPaises = ({ filtros, rol, elegidos, onElegir, irA = null, version = 0 }) => {
    const texto = POR_ROL[rol] || POR_ROL.closers;
    const base = { ...filtros, pais: null };
    const clave = JSON.stringify(base);
    const { datos, error } = useDatosCacheados(`comercial:paises:${clave}`, (signal) => getPaises(base, { signal }), { version });
    if (error && !datos) return null;

    const alternar = (key) => onElegir(elegidos.includes(key) ? elegidos.filter((k) => k !== key) : [...elegidos, key]);
    // «Todas»: el país cuenta también las agendas descartadas, y la lista por defecto las deja afuera (ADR-W430).
    const tocar = (f) => (irA
        ? (rol === 'closers' ? abrir(irA, { tabla: 'agendas', filtro: { pais: f.label }, chip: 'todas_las', de: `País · ${f.label}` })() : irA('agendas', { pais: f.label }))
        : alternar(f.pais));
    const filas = datos?.paises || [];
    const estilo = { '--pp-cols': `minmax(120px,1.6fr) repeat(${texto.cash ? 5 : 4}, minmax(58px,1fr))` };

    return (
        <Panel id="p-paises" cab={(
            <PanelCab titulo="Por país"
                ayuda="Agendas por país del lead, según el código de su WhatsApp. Tocá un país para ver sus agendas. «Sin país»: sin teléfono o con un código desconocido." />
        )}>
            {!datos ? <Vacio texto="Cargando…" /> : !filas.length ? <Vacio texto="Sin agendas en el período." /> : (
                <div className="pp-tabla" role="table" aria-label="Agendas por país" style={estilo}>
                    <div className="pp-fila pp-cab" role="row">
                        <span role="columnheader">País</span>
                        <span role="columnheader" className="num">{texto.agendas}</span>
                        <span role="columnheader" className="num">Asistieron</span>
                        <span role="columnheader" className="num">Show up</span>
                        <span role="columnheader" className="num">Ventas</span>
                        {texto.cash && <span role="columnheader" className="num">Cash neto</span>}
                    </div>
                    {filas.map((f) => (
                        <button key={f.pais} type="button" role="row" className="pp-fila" aria-pressed={elegidos.includes(f.pais)}
                            onClick={() => tocar(f)} title={irA ? `Ver las agendas de ${f.label}` : undefined}>
                            <span role="cell" className="trunc pp-pais">{f.label}{irA && <ChevronRight size={14} aria-hidden="true" className="pp-ir" />}</span>
                            <Celdas f={f} cash={texto.cash} />
                        </button>
                    ))}
                    <div className="pp-fila pp-total" role="row">
                        <span role="cell">Total</span>
                        <Celdas f={datos.total} cash={texto.cash} />
                    </div>
                </div>
            )}
        </Panel>
    );
};

export default PanelPaises;
