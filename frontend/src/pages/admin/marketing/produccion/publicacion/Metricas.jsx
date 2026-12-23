import { useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { EmptyState, HeaderActions, Kpi, Segmented, Select, SkeletonPanel } from '../../../../../components/standard';
import CajaDesplazable from '../../../../../components/listas/CajaDesplazable';
import { Celda } from '../comun/Celda';
import { estadoDe, lista } from '../datos/modelo';
import { actualizar } from '../datos/store';
import { metaDe } from './publicar';
import { EMBUDOS, RANGOS, arbolDeMetricas, formato, useMetricas } from './lecturaMetricas';

const EN_META = ['testeo', 'escalado', 'apagado'];
const CORRE = ['ACTIVE', 'IN_PROCESS', 'PENDING_REVIEW', 'PREAPPROVED', 'WITH_ISSUES', 'PENDING_BILLING_INFO'];
const VACIO = { testeo: 'No hay anuncios en testeo', escalado: 'No hay anuncios en escalado', apagado: 'No hay anuncios apagados' };
const TABLEROS = EN_META.map((id) => ({ value: id, label: estadoDe(id).label, icon: <i className="prd-punto" />, iconColor: estadoDe(id).color }));

function Fila({ f, nivel, cols, abierta, onAlternar }) {
    const corre = CORRE.includes(f.estado);
    return (
        <tr className={`prd-mx__n${nivel}`}>
            <th scope="row">
                {f.hijos ? (
                    <button type="button" className="prd-mx__abre" aria-expanded={abierta} onClick={onAlternar}><ChevronRight size={14} aria-hidden="true" />{f.nombre}</button>
                ) : (
                    <span className="prd-mx__ad">
                        <i className="prd-punto" style={{ color: !f.estado ? '#8A94A6' : corre ? '#2FBF8F' : '#E85C4A' }} data-tip={!f.estado ? 'Sin estado de Meta' : corre ? 'Corre en Meta' : 'Apagado en Meta'} />
                        <span>{f.nombre}</span>
                        <Celda label={`Tablero de ${f.nombre}`} color={estadoDe(f.ad.estado).color} value={f.ad.estado} options={TABLEROS}
                            data-tip="Tablero|Lo mueve acá; en Meta no cambia nada" onChange={(v) => actualizar('ads', f.ad.id, { estado: v })} />
                    </span>
                )}
            </th>
            {cols.map(([k, , fmt, work]) => <td key={k} className={work ? 'es-work' : undefined}>{formato(f.r[k], fmt)}</td>)}
        </tr>
    );
}

/**
 * Testeo, Escalado y Apagado: cuánto gasta y qué trae cada campaña, conjunto y anuncio. Apagado suma todo lo que no corre
 * en Meta, aunque esté en otro tablero (Mario, 05/12/2026).
 */
export default function Metricas({ datos, pestana, onCuenta }) {
    const [rango, setRango] = useState(() => localStorage.getItem('prd-rango') || 'max');
    const [embudo, setEmbudo] = useState('setting');
    const [cerradas, setCerradas] = useState(() => new Set());
    useEffect(() => { localStorage.setItem('prd-rango', rango); }, [rango]);
    const apagado = pestana.id === 'apagado';
    const ads = useMemo(() => lista(datos.ads).filter((a) => a.metaId && (apagado ? EN_META : [pestana.id]).includes(a.estado)), [datos.ads, apagado, pestana.id]);
    const m = useMetricas(metaDe(datos.criterios).cuenta?.id, ads, RANGOS.some((r) => r.value === rango) ? rango : 'max');
    const visibles = useMemo(() => (!apagado ? ads : ads.filter((a) => {
        const e = String(m.meta?.[String(a.metaId)]?.effective_status || '').toUpperCase();
        return a.estado === 'apagado' || (e && !CORRE.includes(e));
    })), [ads, apagado, m.meta]);
    useEffect(() => { if (apagado && !m.cargando) onCuenta('apagado', visibles.length); }, [apagado, m.cargando, visibles.length, onCuenta]);
    const arbol = useMemo(() => arbolDeMetricas(visibles, m, datos.criterios), [visibles, m, datos.criterios]);

    if (!ads.length) return <EmptyState title={VACIO[pestana.id]}>Los anuncios llegan acá cuando se publican desde Montaje.</EmptyState>;
    const otro = embudo === 'setting' ? 'workshop' : 'setting';
    const ve = arbol[embudo].campanas.length || !arbol[otro].campanas.length ? embudo : otro;
    const { campanas, total } = arbol[ve];
    const { cols, cifras } = EMBUDOS[ve];
    const alternar = (id) => setCerradas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const deConjunto = (j) => [<Fila key={j.id} f={j} nivel={2} cols={cols} abierta={!cerradas.has(j.id)} onAlternar={() => alternar(j.id)} />,
        ...(cerradas.has(j.id) ? [] : j.hijos.map((x) => <Fila key={x.id} f={x} nivel={3} cols={cols} />))];

    return (
        <>
            <HeaderActions>
                {arbol.setting.campanas.length > 0 && arbol.workshop.campanas.length > 0 && (
                    <Segmented size="sm" label="Embudo" value={ve} onChange={setEmbudo} options={Object.entries(EMBUDOS).map(([value, e]) => ({ value, label: e.label }))} />
                )}
                <Select size="sm" label="Período" value={rango} options={RANGOS} onChange={setRango} />
            </HeaderActions>
            {(m.errores || []).map((e) => <p key={e} className="prd-aviso" role="alert">{e}</p>)}
            {m.cargando ? <SkeletonPanel title={false} rows={7} rowHeight={34} /> : !visibles.length ? <EmptyState title={VACIO[pestana.id]} /> : (
                <>
                    <div className="prd-cifras">
                        {cifras.map((k) => { const [, label, fmt] = cols.find((c) => c[0] === k); return <Kpi key={k} label={label} value={formato(total[k], fmt)} />; })}
                    </div>
                    <CajaDesplazable className="prd-mx">
                        <table>
                            <thead><tr><th scope="col">Campaña</th>{cols.map(([k, label, , work]) => <th key={k} scope="col" className={work ? 'es-work' : undefined}>{label}</th>)}</tr></thead>
                            <tbody>
                                {campanas.flatMap((c) => [<Fila key={c.id} f={c} nivel={1} cols={cols} abierta={!cerradas.has(c.id)} onAlternar={() => alternar(c.id)} />,
                                    ...(cerradas.has(c.id) ? [] : c.hijos.flatMap(deConjunto))])}
                            </tbody>
                            <tfoot><tr><th scope="row">Total</th>{cols.map(([k, , fmt, work]) => <td key={k} className={work ? 'es-work' : undefined}>{formato(total[k], fmt)}</td>)}</tr></tfoot>
                        </table>
                    </CajaDesplazable>
                    <p className="prd-chico">Gasto y clics son de Meta. Entrantes, calificados, agendas y ventas son de Work y se saben por campaña, no por anuncio.</p>
                </>
            )}
        </>
    );
}
