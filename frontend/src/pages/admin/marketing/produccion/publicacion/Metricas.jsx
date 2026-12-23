import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, Eye, RefreshCw } from 'lucide-react';
import { Button, EmptyState, HeaderActions, IconButton, SkeletonPanel } from '../../../../../components/standard';
import AsaDeAncho from '../../../../../components/listas/AsaDeAncho';
import '../../../../../components/listas/listas.css';
import { Celda } from '../comun/Celda';
import { estadoDe, lista, valoresDe } from '../datos/modelo';
import { actualizar } from '../datos/store';
import { metaDe } from './publicar';
import { EMBUDOS, arbolDeMetricas, escalar, formato, useMetricas } from './lecturaMetricas';
import { COMPARAR, periodoAnterior, periodoDe } from './periodos';
import { SIN_FILTROS, cuantosFiltros, pasaFiltros } from './filtrosMetricas';
import Periodo from './Periodo';
import FiltroMetricas from './FiltroMetricas';
import CreativoMedido from './CreativoMedido';

const EN_META = ['testeo', 'escalado', 'apagado'];
const CORRE = ['ACTIVE', 'IN_PROCESS', 'PENDING_REVIEW', 'PREAPPROVED', 'WITH_ISSUES', 'PENDING_BILLING_INFO'];
const VACIO = { testeo: 'No hay anuncios en testeo', escalado: 'No hay anuncios en escalado', apagado: 'No hay anuncios apagados' };
const TABLEROS = EN_META.map((id) => ({ value: id, label: estadoDe(id).label, icon: <i className="prd-punto" />, iconColor: estadoDe(id).color }));
const ANCHO = { usd: 100, int: 92, pct: 96, x: 80 };
// Los que mejoran al bajar, y el que no es ni bueno ni malo.
const BAJA = ['cpm', 'cpl'];
const PREFS = { rango: 'max', comp: 'no', embudo: 'workshop', f: SIN_FILTROS, anchos: {} };
const leerPrefs = () => { try { const p = JSON.parse(localStorage.getItem('prd-mx')); return { ...PREFS, ...p, f: { ...SIN_FILTROS, ...p?.f } }; } catch { return PREFS; } };

function Punto({ estado }) {
    const e = String(estado || '').toUpperCase();
    const color = e === 'ACTIVE' ? '#2FBF8F' : /PAUSED|ARCHIVED|DELETED/.test(e) ? '#8A94A6' : e ? '#E0A93F' : 'var(--prd-m3)';
    return <i className={`prd-mx__punto${e === 'ACTIVE' ? ' is-vivo' : ''}`} style={{ '--c': color }} data-tip={e === 'ACTIVE' ? 'Activo en Meta' : e ? `Meta: ${e.toLowerCase().replace(/_/g, ' ')}` : 'Sin datos de Meta'} />;
}
const Numero = ({ v, fmt, k }) => <td className={v == null ? 'es-nada' : k === 'roas' ? (v >= 1 ? 'es-bien' : 'es-mal') : undefined}>{formato(v, fmt)}</td>;

function Fila({ f, nivel, cols, abierta, onAlternar, onVer }) {
    const tocar = (e) => { if (onAlternar && !e.target.closest('button, .ui-select__pop')) onAlternar(); };
    return (
        <tr className={`prd-mx__n${Math.min(nivel, 3)}${f.hijos ? ' se-abre' : ''}`} onClick={tocar}>
            <th scope="row"><span className="prd-mx__nom" style={{ '--lv': nivel }}>
                {f.hijos ? <button type="button" className="prd-rama__tog" aria-expanded={abierta} aria-label={`${abierta ? 'Cerrar' : 'Abrir'} ${f.nombre}`} onClick={onAlternar}><ChevronRight size={14} aria-hidden="true" /></button> : <i className="prd-mx__hueco" />}
                {(f.estado || f.ad) && <Punto estado={f.estado} />}
                <span data-tip={f.nombre}>{f.nombre}</span>
                {f.cid && <button type="button" className="prd-mx__ver" data-tip="Ver el creativo completo" aria-label={`Ver el creativo de ${f.nombre}`} onClick={() => onVer(f)}><Eye size={15} aria-hidden="true" /></button>}
                {f.ad && <Celda label={`Tablero de ${f.nombre}`} color={estadoDe(f.ad.estado).color} value={f.ad.estado} options={TABLEROS}
                    data-tip="Tablero|Lo mueve acá; en Meta no cambia nada" onChange={(v) => actualizar('ads', f.ad.id, { estado: v })} />}
            </span></th>
            {cols.map(([k, , fmt]) => <Numero key={k} k={k} v={f.r[k]} fmt={fmt} />)}
        </tr>
    );
}

/** Una cifra del embudo y, si se compara, cuánto cambió. */
function Cifra({ label, v, fmt, k, base, contra }) {
    const hay = base != null && v != null && base > 0;
    const cambio = hay ? (v - base) / base : 0;
    const tono = k === 'gasto' || Math.abs(cambio) < 0.005 ? 'neutro' : (cambio >= 0) !== BAJA.includes(k) ? 'bien' : 'mal';
    const pct = Math.abs(cambio) * 100;
    return (
        <div className="prd-cifra">
            <span>{label}</span>
            <b>{formato(v, fmt)}{hay && <em className={`es-${tono}`} data-tip={`${contra}|${formato(base, fmt)}`}>{cambio >= 0 ? <ArrowUp size={11} aria-hidden="true" /> : <ArrowDown size={11} aria-hidden="true" />}{pct >= 10 ? Math.round(pct) : pct.toFixed(1).replace('.', ',')}%</em>}</b>
        </div>
    );
}

/** La tabla que se corre de lado: el nombre queda fijo y un borde esfumado avisa que hay más. */
function Tabla({ campanas, total, cols, abiertas, todo, onAlternar, onVer, anchos, onAnchos }) {
    const caja = useRef(null);
    const [bordes, setBordes] = useState('');
    const medir = () => { const n = caja.current; if (n) setBordes(`${n.scrollLeft > 2 ? 'menos ' : ''}${n.scrollLeft + n.clientWidth < n.scrollWidth - 2 ? 'mas' : ''}`); };
    useEffect(() => { medir(); const o = new ResizeObserver(medir); o.observe(caja.current); o.observe(caja.current.firstElementChild); return () => o.disconnect(); }, []);
    const ancho = (k, fmt) => anchos[k] || (k === '@nom' ? 300 : ANCHO[fmt]);
    const minimo = cols.reduce((n, [k, , fmt]) => n + ancho(k, fmt), ancho('@nom'));
    const asa = (k, nombre) => <AsaDeAncho nombre={nombre} onAncho={(px) => onAnchos({ ...anchos, [k]: Math.round(Math.min(640, Math.max(k === '@nom' ? 160 : 60, px))) })}
        onRestablecer={() => { const n = { ...anchos }; delete n[k]; onAnchos(n); }} />;
    const filas = (l, nivel) => l.flatMap((f) => {
        const abierta = todo || abiertas.has(f.id);
        return [<Fila key={f.id} f={f} nivel={nivel} cols={cols} abierta={abierta} onAlternar={f.hijos ? () => onAlternar(f.id) : null} onVer={onVer} />, ...(f.hijos && abierta ? filas(f.hijos, nivel + 1) : [])];
    });
    return (
        <div className="prd-mx" data-bordes={bordes}>
            <div className="prd-mx__caja" ref={caja} onScroll={medir}>
                <table style={{ minWidth: minimo }}>
                    <colgroup><col />{cols.map(([k, , fmt]) => <col key={k} style={{ width: ancho(k, fmt) }} />)}</colgroup>
                    <thead><tr><th scope="col">Campaña{asa('@nom', 'Campaña')}</th>{cols.map(([k, label, , work]) => <th key={k} scope="col" className={work ? 'es-work' : undefined}>{label}{asa(k, label)}</th>)}</tr></thead>
                    <tbody>{filas(campanas, 0)}</tbody>
                    <tfoot><tr><th scope="row"><span className="prd-mx__nom" style={{ '--lv': 0 }}><i className="prd-mx__hueco" />Total</span></th>{cols.map(([k, , fmt]) => <Numero key={k} k={k} v={total[k]} fmt={fmt} />)}</tr></tfoot>
                </table>
            </div>
        </div>
    );
}

/**
 * Testeo, Escalado y Apagado: cuánto gasta y qué trae cada campaña, conjunto y anuncio, separado por embudo. Apagado suma
 * todo lo que no corre en Meta, aunque esté en otro tablero (Mario, 05/12/2026).
 */
export default function Metricas({ datos, pestana, onAbrir, onCuenta }) {
    const [prefs, setPrefs] = useState(leerPrefs);
    const [abiertas, setAbiertas] = useState(() => new Set());
    const [viendo, setViendo] = useState(null);
    const poner = (x) => setPrefs((p) => ({ ...p, ...x }));
    useEffect(() => { localStorage.setItem('prd-mx', JSON.stringify({ ...prefs, f: { ...prefs.f, q: '' } })); }, [prefs]);
    const { f, comp } = prefs;
    const apagado = pestana.id === 'apagado';
    const ads = useMemo(() => lista(datos.ads).filter((a) => a.metaId && (apagado ? EN_META : [pestana.id]).includes(a.estado)), [datos.ads, apagado, pestana.id]);
    const cuenta = metaDe(datos.criterios).cuenta?.id;
    const per = periodoDe(prefs, ads);
    const antes = periodoAnterior(per, comp);
    const m = useMetricas(cuenta, ads, per);
    const ma = useMetricas(cuenta, ads, antes);
    const visibles = useMemo(() => (!apagado ? ads : ads.filter((a) => {
        const e = String(m.meta?.[String(a.metaId)]?.effective_status || '').toUpperCase();
        return a.estado === 'apagado' || (e && !CORRE.includes(e));
    })), [ads, apagado, m.meta]);
    useEffect(() => { if (apagado && !m.cargando) onCuenta('apagado', visibles.length); }, [apagado, m.cargando, visibles.length, onCuenta]);
    const filtrados = useMemo(() => {
        const nombre = (a, crit) => datos.criterios[crit]?.valores?.find((v) => v.id === valoresDe(a, crit)[0])?.label;
        return visibles.filter((a) => pasaFiltros(a, f, m, { apagado, nombres: `${nombre(a, 'campana') || ''} ${nombre(a, 'conjunto') || ''}` }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visibles, f, m.meta, m.estados, apagado, datos.criterios]);
    const arbol = useMemo(() => arbolDeMetricas(filtrados, m, datos.criterios, datos.creativos),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [filtrados, m.meta, m.work, m.estados, datos.criterios, datos.creativos]);

    if (!ads.length) return <EmptyState title={VACIO[pestana.id]}>Los anuncios llegan acá cuando se publican desde Montaje.</EmptyState>;
    const otro = prefs.embudo === 'setting' ? 'workshop' : 'setting';
    const ve = arbol[prefs.embudo].campanas.length || !arbol[otro].campanas.length ? prefs.embudo : otro;
    const { campanas, total } = arbol[ve];
    const { cols, cifras, color, label } = EMBUDOS[ve];
    const base = antes && ma.meta ? escalar(arbolDeMetricas(filtrados, ma, datos.criterios)[ve].total, per.dias / antes.dias) : null;
    const contra = antes ? COMPARAR.find(([id]) => id === comp)[2] : '';
    const n = cuantosFiltros(f);
    const sinMeta = lista(datos.ads).filter((a) => !a.metaId && a.estado === pestana.id).length;
    const alternar = (id) => setAbiertas((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
    const avisos = m.cargando ? [] : [
        ve === 'workshop' && m.work && campanas.length > 1 && 'Las agendas y ventas del workshop van en el total: el lead no dice de qué campaña vino.',
        ve === 'setting' && n > 0 && campanas.length > 0 && (f.ad !== 'todos' || f.conj !== 'todos' || f.gasto || f.q) && 'Con filtros, entrantes, calificados, agendas y ventas siguen siendo de toda la campaña.',
        apagado && [f.camp, f.conj, f.ad].some((x) => x !== 'todos') && 'Acá se ve todo lo apagado: los filtros de estado no cuentan en esta pestaña.',
        sinMeta > 0 && `${sinMeta} ${sinMeta === 1 ? 'anuncio todavía no está' : 'anuncios todavía no están'} en Meta.`,
    ].filter(Boolean);

    return (
        <>
            <HeaderActions>
                <IconButton size="md" label="Volver a leer" data-tip={m.t ? `Volver a leer|Leído a las ${new Date(m.t).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}` : 'Volver a leer'}
                    disabled={m.cargando} icon={<RefreshCw size={16} aria-hidden="true" />} onClick={m.releer} />
                <FiltroMetricas valor={f} onCambio={(x) => poner({ f: x })} />
                <Periodo valor={prefs} onCambio={poner} />
            </HeaderActions>
            {(m.errores || []).map((e) => <p key={e} className="prd-aviso" role="alert">{e}</p>)}
            {m.cargando ? <SkeletonPanel title={false} rows={7} rowHeight={34} /> : (
                <>
                    <div className="prd-mxtop" style={{ '--c': color }}>
                        <div className="prd-embudos" role="group" aria-label="Embudo">
                            {['workshop', 'setting'].map((k) => (
                                <button key={k} type="button" aria-pressed={ve === k} disabled={!arbol[k].campanas.length} style={{ '--c': EMBUDOS[k].color }} onClick={() => poner({ embudo: k })}>
                                    <i />{EMBUDOS[k].label}<span>{arbol[k].campanas.length}</span>
                                </button>
                            ))}
                        </div>
                        <div className="prd-cifras">
                            {cifras.map((k) => { const [, t, fmt] = cols.find((c) => c[0] === k); return <Cifra key={k} k={k} label={t} v={total[k]} fmt={fmt} base={base?.[k]} contra={contra} />; })}
                        </div>
                        {contra && <small className="prd-mxtop__vs">{ma.cargando ? 'Comparando…' : contra}</small>}
                    </div>
                    {avisos.map((t) => <p key={t} className="prd-aviso es-info">{t}</p>)}
                    {campanas.length ? <Tabla key={ve} campanas={campanas} total={total} cols={cols} abiertas={abiertas} todo={!!f.q} onAlternar={alternar} onVer={(x) => setViendo(x.id)}
                        anchos={prefs.anchos[ve] || {}} onAnchos={(x) => poner({ anchos: { ...prefs.anchos, [ve]: x } })} />
                        : n > 0 ? <EmptyState title={`Nada de ${label} coincide con los filtros`}><Button onClick={() => poner({ f: SIN_FILTROS })}>Limpiar filtros</Button></EmptyState>
                            : <EmptyState title={VACIO[pestana.id]} />}
                </>
            )}
            {viendo && !m.cargando && <CreativoMedido id={viendo} campanas={campanas} embudo={ve} cuenta={cuenta} per={per} elegido={prefs} datos={datos} onAbrir={onAbrir} onClose={() => setViendo(null)} />}
        </>
    );
}
