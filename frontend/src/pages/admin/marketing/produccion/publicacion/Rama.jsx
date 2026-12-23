import { Check, ChevronRight, Eye, Film, Globe, Layers, PenLine, Radio, Send, Settings2, Sparkles, Type, Wallet } from 'lucide-react';
import { IconButton, toast } from '../../../../../components/standard';
import { Bandera } from '../comun/iconos';
import { DESTINOS, PAISES, UBICACIONES } from './metaPedidos';

const BANDERA_DE = { MX: 'mexico', PE: 'peru', CO: 'colombia', EC: 'ecuador', PA: 'panama', CL: 'chile', US: 'usa', ES: 'espana', AR: 'argentina' };
export const usd = (n) => `US$${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-AR')}`;
export const plural = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

export function Casilla({ ids, elegidos, onElegir, label }) {
    const n = ids.filter((id) => elegidos.has(id)).length;
    const todos = ids.length > 0 && n === ids.length;
    return (
        <button type="button" className="prd-casilla" role="checkbox" aria-checked={todos ? true : n ? 'mixed' : false} aria-label={`Elegir ${label}`} disabled={!ids.length}
            onClick={() => onElegir(ids, !todos)}><Check size={12} aria-hidden="true" /></button>
    );
}

/** Un renglón del árbol: el margen con su casilla, el chevron, el ícono, el nombre con su nivel, sus chips y sus acciones. */
export function Rama({ nivel, abierta, onAlternar, Icono, color, nombre, rotulo, detalle, casilla, chips, acciones, avisa }) {
    const tocar = (e) => { if (onAlternar && !e.target.closest('button, a, input, .ui-select__pop, [role="button"]')) onAlternar(); };
    return (
        <div className={`prd-rama prd-rama--${nivel}${abierta ? ' is-open' : ''}${avisa ? ' is-frena' : ''}`} style={{ '--c': color }} onClick={tocar}>
            <div className="prd-fila__margen">{casilla}</div>
            <div className="prd-rama__nombre">
                {onAlternar && <button type="button" className="prd-rama__tog" aria-expanded={abierta} aria-label={`${abierta ? 'Cerrar' : 'Abrir'} ${rotulo || ''}`} onClick={onAlternar}><ChevronRight size={14} aria-hidden="true" /></button>}
                <span className="prd-icono"><Icono size={14} aria-hidden="true" /></span>
                <span className="prd-rama__txt">{nombre}{detalle && <small>{detalle}</small>}</span>
            </div>
            <div className="prd-rama__chips">{chips}</div>
            <div className="prd-rama__acc">{acciones}</div>
        </div>
    );
}
export const Nivel = ({ children }) => <em className="prd-nivel">{children}</em>;

/** Cuántos conjuntos, anuncios y creativos tiene una campaña. */
export function Cuentas({ conjuntos, ads }) {
    const cre = new Set(ads.map((a) => a.creativoId)).size;
    return (
        <span className="prd-cuentas">
            {[[Layers, '#2FBF8F', conjuntos, 'conjunto', 'conjuntos'], [Film, '#5B7CFF', ads.length, 'anuncio', 'anuncios'], [PenLine, '#9B7BFF', cre, 'creativo', 'creativos']].map(([I, color, n, una, varias]) => (
                <span key={una} style={{ '--c': color }} data-tip={plural(n, una, varias)}><I size={14} aria-hidden="true" /><b>{n}</b></span>
            ))}
        </span>
    );
}

const Dato = ({ color, tip, onClick, children }) => <button type="button" className="prd-celda" style={{ '--c': color }} data-tip={tip} onClick={onClick}>{children}</button>;
export const ChipPresupuesto = ({ n, cbo, onClick }) => (
    <Dato color="#2FBF8F" tip={`Presupuesto|${usd(n)} por día${cbo ? ', lo reparte la campaña' : ''}`} onClick={onClick}><Wallet aria-hidden="true" />{usd(n)}{cbo && <small>CBO</small>}</Dato>
);

/** Adónde va, cuánto gasta, a quién y dónde: lo que se arma en el conjunto. */
export function ChipsConjunto({ cfg, onClick }) {
    const destino = DESTINOS.find(([id]) => id === cfg.destino)?.[1] || '—';
    const paises = (cfg.paises || []).filter((p) => PAISES.includes(p));
    const de = (red) => (cfg.ubic || []).filter((u) => u.startsWith(red)).length;
    const donde = [['ig-', 'IG'], ['fb-', 'FB']].filter(([r]) => de(r)).map(([r, t]) => `${t} ${de(r)}`).join(' · ') || '—';
    const cbo = cfg.nivel === 'campana';
    return (
        <>
            <Dato color="#5B7CFF" tip={`Adónde va|${destino}`} onClick={onClick}>{cfg.destino === 'web' ? <Globe aria-hidden="true" /> : <Send aria-hidden="true" />}{cfg.destino === 'dm' ? 'DM IG' : destino}</Dato>
            <ChipPresupuesto n={cfg.presupuesto} cbo={cbo} onClick={onClick} />
            {cfg.publico === 'manual' ? (
                <Dato color="#2BB3C4" tip={`Público|${paises.join(', ') || 'Sin países'} · ${cfg.edadMin} a ${cfg.edadMax}`} onClick={onClick}>
                    {paises.slice(0, 2).map((p) => (BANDERA_DE[p] ? <Bandera key={p} n={BANDERA_DE[p]} /> : <small key={p}>{p}</small>))}{paises.length > 2 && <small>+{paises.length - 2}</small>}{cfg.edadMin}–{cfg.edadMax}
                </Dato>
            ) : <Dato color="#2BB3C4" tip="Público|Lo decide Meta" onClick={onClick}><Sparkles aria-hidden="true" />Advantage+</Dato>}
            {cfg.ubicacion === 'manual'
                ? <Dato color="#E0A93F" tip={`Ubicaciones|${(cfg.ubic || []).map((u) => UBICACIONES.find(([id]) => id === u)?.[1]).join(', ')}`} onClick={onClick}><Eye aria-hidden="true" />{donde}</Dato>
                : <Dato color="#E0A93F" tip="Ubicaciones|Las decide Meta" onClick={onClick}><Sparkles aria-hidden="true" />Advantage+</Dato>}
        </>
    );
}

// --- Las acciones redondas ---------------------------------------------------------------------------
export const Accion = ({ color, label, icono, onClick, n }) => (
    <span className="prd-acc-n"><IconButton size="sm" className="prd-acc" style={{ '--a': color }} label={label} data-tip={label} icon={icono} onClick={onClick} />{n != null && <i style={{ background: color }}>{n}</i>}</span>
);
export function Videos({ falta, total, onVer }) {
    if (!total) return null;
    return falta ? <Accion color="#FF5C7A" label={plural(falta, 'anuncio sin video', 'anuncios sin video')} icono={<Film aria-hidden="true" />} n={falta} onClick={onVer} />
        : <Accion color="#2FBF8F" label={total === 1 ? 'El video está cargado' : `Los ${total} videos están cargados`} icono={<Film aria-hidden="true" />} n={<Check size={9} aria-hidden="true" />} onClick={onVer} />;
}
export function CopiarNombre({ nombre }) {
    const copiar = async () => { try { await navigator.clipboard.writeText(nombre); toast(`Copiado: ${nombre}`); } catch { toast('No se pudo copiar', 'error'); } };
    return <Accion color="#22B8CF" label={`Copiar el nombre para Meta: ${nombre}`} icono={<Type aria-hidden="true" />} onClick={copiar} />;
}
export const Publicar = ({ label, onClick }) => <Accion color="#FF3FA4" label={label} icono={<Radio aria-hidden="true" />} onClick={onClick} />;
export const Configurar = ({ label, onClick }) => <Accion color="#5B7CFF" label={label} icono={<Settings2 aria-hidden="true" />} onClick={onClick} />;
