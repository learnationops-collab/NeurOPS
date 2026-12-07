import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search, X } from 'lucide-react';
import './barraPais.css';
import { useEnPantalla } from '../../../components/ui/useEnPantalla';

/**
 * El filtro de país del dashboard comercial (Kerwin, 04/11/2026): decide de qué países se cuentan las agendas y los
 * cobros. Vive en la URL (`pa`) y se recuerda por usuario (ver `DashboardComercial`). El país sale del WhatsApp del lead
 * (`app/services/paises_lectura.py`). Acota los KPIs del closer, las listas de Revisar y el panel «Por país» (que siempre
 * muestra todos para poder compararlos); el reporte diario del setter (ManyChat), las comparativas y la variabilidad no
 * lo traen.
 */
const TABLAS_CON_PAIS = ['agendas', 'generadas', 'ventas'];

/** { chips, texto } de lo que se ve, o null si el filtro no tiene nada que decir acá. */
export const paisDeLaVista = ({ seccion, tab, rol, tabla, triage = false }) => {
    if (triage) return null;
    if (seccion === 'analizar' && tab === 'dashboard') {
        return rol === 'closers'
            ? { chips: true, texto: 'Acota los KPIs, las listas y Segmentos; «Por país» siempre muestra todos.' }
            : { chips: false, texto: 'El reporte diario del setter no trae país: mirá «Por país».' };
    }
    if (seccion === 'analizar') return null;
    if (seccion === 'revisar') {
        return TABLAS_CON_PAIS.includes(tabla)
            ? { chips: true, texto: 'Acota esta lista y sus totales.' }
            : null;
    }
    return null;
};

const resumen = (paises, elegidos) => {
    if (!elegidos.length) return 'Todos los países';
    const nombres = elegidos.map((k) => paises.find((p) => p.key === k)?.label || k);
    return nombres.length <= 2 ? nombres.join(', ') : `${nombres.length} países`;
};

const normal = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * La píldora del país, en la barra junto al período y la comparación (Mario, 07/12/2026). El menú trae un buscador,
 * los elegidos primero y «Quitar filtro»; filtrando, la píldora queda marcada y con una X que lo quita de un toque.
 */
export const PildoraPais = ({ vista, paises = [], elegidos, onElegir }) => {
    const [abierto, setAbierto] = useState(false);
    const [busca, setBusca] = useState('');
    const ref = useRef(null);
    const menuRef = useRef(null);
    const enPantalla = useEnPantalla(menuRef);

    useEffect(() => {
        if (!abierto) { setBusca(''); return undefined; }
        const fuera = (e) => { if (ref.current && !ref.current.contains(e.target)) setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        return () => document.removeEventListener('mousedown', fuera);
    }, [abierto]);

    if (!vista?.chips || !paises.length) return null;
    const alternar = (key) => onElegir(elegidos.includes(key) ? elegidos.filter((k) => k !== key) : [...elegidos, key]);
    const filtrando = elegidos.length > 0;
    const q = normal(busca.trim());
    const visibles = paises.filter((p) => !q || normal(p.label).includes(q));
    const orden = [...visibles.filter((p) => elegidos.includes(p.key)), ...visibles.filter((p) => !elegidos.includes(p.key))];

    return (
        <div className={`pais-pildora${filtrando ? ' pais-pildora--on' : ''}`} ref={ref} data-testid="barra-pais">
            <button type="button" className={`pastilla${abierto || filtrando ? ' pastilla--on' : ''}`}
                aria-expanded={abierto} aria-haspopup="true" onClick={() => setAbierto((a) => !a)}
                title={filtrando ? vista.texto : undefined}>
                <Globe size={14} />
                <span className="trunc">{filtrando ? resumen(paises, elegidos) : 'País'}</span>
                {filtrando ? <span className="pais-hueco" aria-hidden="true" /> : <ChevronDown size={14} />}
            </button>
            {filtrando && (
                <button type="button" className="pais-quitar" aria-label="Quitar el filtro de país"
                    title="Quitar el filtro" onClick={() => onElegir([])}>
                    <X size={13} />
                </button>
            )}
            {abierto && (
                <div ref={enPantalla} className="menu menu--der pais-menu" role="menu" aria-label="Filtrar por país">
                    <label className="busca busca--sm pais-busca">
                        <span className="mut40" style={{ display: 'flex' }}><Search size={14} /></span>
                        <input type="search" autoFocus value={busca} onChange={(e) => setBusca(e.target.value)}
                            placeholder="Buscar país" aria-label="Buscar país" />
                    </label>
                    {filtrando && (
                        <div className="pais-estado">
                            <span>{elegidos.length === 1 ? '1 elegido' : `${elegidos.length} elegidos`}</span>
                            <button type="button" className="link-btn" onClick={() => onElegir([])}>Quitar filtro</button>
                        </div>
                    )}
                    <div className="pais-lista">
                        {orden.map((p, i) => {
                            const on = elegidos.includes(p.key);
                            const corte = filtrando && !q && i === elegidos.length && i > 0;
                            return (
                                <button key={p.key} type="button"
                                    className={`menu-item${corte ? ' pais-corte' : ''}`} role="menuitemcheckbox"
                                    aria-checked={on} onClick={() => alternar(p.key)}>
                                    <span className="menu-caja" aria-hidden="true">{on && <Check size={11} />}</span>
                                    <span className="trunc">{p.label}</span>
                                </button>
                            );
                        })}
                        {!orden.length && <p className="pais-nada t-cap mut">Ningún país con «{busca.trim()}».</p>}
                    </div>
                </div>
            )}
        </div>
    );
};

/** Lo que se dice abajo de la barra cuando la vista no filtra por país (el reporte del setter). */
const BarraPais = ({ vista }) => {
    if (!vista || vista.chips) return null;
    return <div className="sg-barra"><span className="t-cap mut">{vista.texto}</span></div>;
};

export default BarraPais;
