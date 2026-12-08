import { useState } from 'react';
import { AlertTriangle, ChevronRight, RotateCcw } from 'lucide-react';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import { Tip } from './Shared';
import { cambioRelativo } from './VsPrevio';
import { CANALES } from './embudoCanales';
import { destinoAsistieronLlamada, destinoPresentaronCanal } from './destinos';

/**
 * Panel Cierre del dashboard comercial, compacto (ADR-W430, sobre el «Cierre híbrido» ADR-W414): ventas,
 * señas y no cerradas; la oferta en una línea; la tasa de cierre en tres anillos chicos (azul las ventas,
 * rosa ventas + señas) y, al lado, el mismo cierre por origen y por llamada. Mismos datos, la mitad de alto.
 *
 * Lee `bloque.cierres` (`matriz_de_cierres`), `cierres_canal` y `cierres_llamada`, y lo mismo del comparado.
 * Cada cifra abre su lista en Revisar (`irA`).
 */
const tasa = (num, den) => (den ? (num / den) * 100 : null);
const fmt = (x) => (x == null ? '—' : `${x.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`);
const plural = (n, uno, varios) => `${n ?? 0} ${n === 1 ? uno : varios}`;

/** El cambio contra el período comparado: «↑ 20%» para una tasa, «↑ 2» (el valor de antes) para un conteo. */
const Chip = ({ actual, antes, conteo = false, mejorBaja = false }) => {
    if (antes == null || actual == null) return null;
    const c = cambioRelativo(Math.round(actual * 10) / 10, Math.round(antes * 10) / 10);
    if (!c) return null;
    return (
        <span className={`tc-chip tc-chip--${c.sube !== mejorBaja ? 'up' : 'dn'}`} title={`Antes: ${conteo ? antes : fmt(antes)}`}>
            {c.sube ? '↑' : '↓'} {conteo ? antes : c.nuevo ? 'nuevo' : `${c.rel}%`}
        </span>
    );
};

const Kpi = ({ nombre, n, antes, color, mejorBaja, onClick, titulo }) => {
    const Tag = onClick ? 'button' : 'div';
    return (
        <Tag className="tc-ci-kpi" style={{ '--c': color }} title={titulo}
            {...(onClick ? { type: 'button', onClick, 'aria-label': `${nombre}: ${n ?? 0}. Ver la lista` } : {})}>
            <span><span className="tc-rot">{nombre}</span><Chip actual={n ?? 0} antes={antes} conteo mejorBaja={mejorBaja} /></span>
            <b>{n ?? 0}</b>
            {onClick && <ChevronRight size={14} className="tc-mut" aria-hidden="true" style={{ justifySelf: 'end' }} />}
        </Tag>
    );
};

/** Anillo doble: afuera ventas + señas (rosa), adentro ventas (azul), sobre la base de su lectura. */
const Anillo = ({ nombre, ayuda, ventas, senas, base, antes, onClick }) => {
    const pv = tasa(ventas, base);
    const ps = tasa(ventas + senas, base);
    const arco = (p, r, color) => {
        if (!p) return null;
        const largo = 2 * Math.PI * r;
        return (
            <circle className="tc-ci-arco" cx="42" cy="42" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"
                strokeDasharray={largo} transform="rotate(-90 42 42)"
                style={{ '--largo': largo, strokeDashoffset: largo * (1 - Math.min(p, 100) / 100) }} />
        );
    };
    const Caja = onClick && ventas ? 'button' : 'div';
    return (
        <div className="tc-ci-anillo">
            <Caja className={`tc-ci-anillo-caja${Caja === 'button' ? ' tc-ir' : ''}`}
                {...(Caja === 'button' ? { type: 'button', onClick, 'aria-label': `${nombre}: ${fmt(pv)}. Ver las ventas`, style: { border: 0, background: 'none', padding: 0, borderRadius: '50%' } } : {})}>
                <svg viewBox="0 0 84 84" role="img" aria-label={`${nombre}: ventas ${fmt(pv)}, con señas ${fmt(ps)}`}>
                    <circle cx="42" cy="42" r="37" fill="none" stroke="var(--hueco)" strokeWidth="7" />
                    <circle cx="42" cy="42" r="27" fill="none" stroke="var(--hueco)" strokeWidth="7" />
                    {arco(ps, 37, 'var(--ci-s)')}
                    {arco(pv, 27, 'var(--ci-v)')}
                </svg>
                <span className="tc-ci-anillo-c"><b>{fmt(pv)}</b><small>{fmt(ps)}</small></span>
            </Caja>
            <span className="tc-ci-anillo-l">{nombre}<Tip titulo={nombre} texto={ayuda} /></span>
            <span className="tc-ci-anillo-f" title={`${ventas} ventas y ${ventas + senas} con señas, de ${base ?? '—'}`}>
                {base == null ? 'sin base' : `${ventas} de ${base}`}
            </span>
            {antes?.base != null && <Chip actual={pv} antes={tasa(antes.ventas, antes.base)} />}
        </div>
    );
};

/** Una línea de Origen o Llamada: su base, la barra (rosa con señas, azul ventas) y la tasa de ventas. */
const Linea = ({ nombre, d, p, onClick, titulo, unidad }) => {
    const pv = tasa(d.ventas, d.asistieron);
    const ps = tasa(d.ventas + d.senas, d.asistieron);
    const Tag = onClick && d.asistieron ? 'button' : 'div';
    return (
        <Tag className={`tc-ci-linea${Tag === 'button' ? ' tc-ir' : ''}`} title={titulo}
            {...(Tag === 'button' ? { type: 'button', onClick } : {})}>
            <span className="tc-ci-linea-nom">{nombre}<small>{plural(d.asistieron, unidad[0], unidad[1])}</small></span>
            <span className="tc-ci-doble" aria-hidden="true">
                {d.asistieron > 0 && <><i style={{ width: `${ps}%`, background: 'var(--ci-s)' }} /><i style={{ width: `${pv}%`, background: 'var(--ci-v)' }} /></>}
            </span>
            <span className="tc-ci-linea-p">
                {d.asistieron ? <>{fmt(pv)}<span className="tc-mut">{fmt(ps)}</span></> : <span className="tc-mut">—</span>}
                {p?.asistieron > 0 && d.asistieron > 0 && <Chip actual={pv} antes={tasa(p.ventas, p.asistieron)} />}
            </span>
        </Tag>
    );
};

const MOTIVOS_SEGUNDA = [
    { clave: 'presentacion', nombre: '2ª presentación', largo: 'Segunda llamada de presentación' },
    { clave: 'seguimiento', nombre: '2ª seguimiento', largo: 'Segunda llamada de seguimiento' },
];
const LLAMADAS = [
    { clave: 'primera', nombre: '1ª llamada', largo: 'Primera llamada' },
    { clave: 'segunda', nombre: '2ª o más', largo: 'Segunda llamada o más' },
    { clave: 'momentum', nombre: 'Momentum', largo: 'Momentum', aparte: true },
];

/** Las agendas que ya pasaron sin resultado: mientras falten, las tasas son más bajas de lo real. */
const AvisoSinResultado = ({ datos, onVer }) => (datos?.n ? (
    <div className="tc-aviso" role="status"
        title={`${datos.por_closer.map(x => `${x.nombre} ${x.n}`).join(', ')}. No cuentan como tomadas: las tasas pueden estar más bajas de lo real.`}>
        <AlertTriangle size={14} aria-hidden="true" />
        <span>{datos.n === 1 ? '1 agenda sin resultado' : `${datos.n} agendas sin resultado`}</span>
        {onVer && <button type="button" onClick={onVer}>Ver</button>}
    </div>
) : null);

const CierreComercial = ({ cierres, previo, previoCanal, vsLabel, porCanal, destinos, irA,
    agendas = null, previoAgendas = null, sinResultado = null, porLlamada = null, previoLlamada = null,
    titulo = 'Cierre', ayuda = null }) => {
    const c = cierres;
    const p = previo;
    // «Repetir»: una vuelta nueva vuelve a montar el cuerpo, con sus animaciones.
    const [vuelta, setVuelta] = useState(0);
    const ir = (d) => abrir(irA, d);
    const base = agendas;
    const oferta = tasa(c.presentaciones, c.asistieron);
    // La 2ª va partida en presentación y seguimiento cuando el backend la manda así (ADR-W420).
    const filasLlamada = porLlamada ? LLAMADAS.flatMap((f) => {
        const d = porLlamada[f.clave];
        if (!d || (f.aparte && !d.asistieron)) return [];
        if (f.clave === 'segunda' && d.por_motivo) {
            return MOTIVOS_SEGUNDA.map(m => ({ ...m, llamada: 'segunda', clave: `segunda:${m.clave}`, d: d.por_motivo[m.clave],
                p: previoLlamada?.segunda?.por_motivo?.[m.clave] }));
        }
        return [{ ...f, llamada: f.clave, d, p: f.aparte ? null : previoLlamada?.[f.clave] }];
    }) : [];
    return (
        <>
            <div className="panel-cab">
                <h2 className="t-h3">{titulo}</h2>
                {ayuda && <Tip titulo={titulo} texto={ayuda} />}
                <div className="panel-cab-der">
                    <span className="tc-mut" style={{ fontSize: 12 }}
                        title={p ? `Comparado con ${vsLabel || 'el período comparado'}` : undefined}>
                        {base == null ? '' : plural(base, 'persona', 'personas')}
                    </span>
                    <button type="button" className="tc-icono" onClick={() => setVuelta(x => x + 1)}
                        title="Repetir la animación" aria-label="Repetir la animación">
                        <RotateCcw size={13} aria-hidden="true" />
                    </button>
                </div>
            </div>
            <div className="tc-ci" key={vuelta}>
                <AvisoSinResultado datos={sinResultado}
                    onVer={sinResultado?.n && irA ? ir({ tabla: 'agendas', filtro: { estado: sinResultado.filtros }, de: 'Sin resultado' }) : null} />
                <div className="tc-ci-kpis">
                    <Kpi nombre="Ventas" n={c.ventas} antes={p?.ventas} color="var(--ci-v)"
                        titulo={`${c.ventas_completo} pago completo + ${c.ventas_split} split pay`}
                        onClick={c.ventas ? ir(destinos.sin_senas.por_llamada) : undefined} />
                    <Kpi nombre="Señas" n={c.senas} antes={p?.senas} color="var(--ci-s)" titulo="Señas sin completar"
                        onClick={c.senas ? ir(destinos.solo_senas.por_llamada) : undefined} />
                    <Kpi nombre="No cerradas" n={c.no_cerradas?.num} antes={p?.no_cerradas?.num} color="var(--ci-nc)" mejorBaja
                        titulo="Se presentaron y no compraron ni dejaron seña"
                        onClick={c.no_cerradas?.num ? ir(destinos.no_cerradas) : undefined} />
                </div>

                <div className="tc-ci-oferta" title={`Recibieron la oferta ${c.presentaciones} de ${plural(c.asistieron, 'persona que se presentó', 'personas que se presentaron')}`}>
                    <span className="tc-rot">Oferta</span>
                    <span className="tc-pista" style={{ '--c': 'var(--cat-6)' }} aria-hidden="true"><i style={{ width: `${oferta || 0}%` }} /></span>
                    <span className="tc-mut" style={{ fontSize: 12 }}>{c.presentaciones} de {c.asistieron}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <b>{fmt(oferta)}</b><Chip actual={oferta} antes={p ? tasa(p.presentaciones, p.asistieron) : null} />
                    </span>
                </div>

                <div className="tc-ci-cuerpo">
                    <div style={{ display: 'grid', gap: 10 }}>
                        <span className="tc-ci-ley"><span className="tc-rot">Tasa de cierre</span>
                            <span><i style={{ background: 'var(--ci-v)' }} />Ventas</span><span><i style={{ background: 'var(--ci-s)' }} />+ Señas</span>
                        </span>
                        <div className="tc-ci-anillos">
                            <Anillo nombre="Por persona" ventas={c.ventas} senas={c.senas} base={base} onClick={ir(destinos.sin_senas.por_llamada)}
                                ayuda="Sobre todas las personas con una llamada en el período, también las que no se presentaron."
                                antes={p ? { ventas: p.ventas, base: previoAgendas } : null} />
                            <Anillo nombre="Se presentaron" ventas={c.ventas} senas={c.senas} base={c.asistieron} onClick={ir(destinos.sin_senas.por_llamada)}
                                ayuda="Sobre las personas que se presentaron a alguna de sus llamadas."
                                antes={p ? { ventas: p.ventas, base: p.asistieron } : null} />
                            <Anillo nombre="Con oferta" ventas={c.ventas} senas={c.senas} base={c.presentaciones} onClick={ir(destinos.sin_senas.por_presentacion)}
                                ayuda="Sobre las personas a las que se les presentó la oferta."
                                antes={p ? { ventas: p.ventas, base: p.presentaciones } : null} />
                        </div>
                    </div>
                    <div className="tc-ci-grupos">
                        {porCanal && (
                            <div className="tc-ci-grupo"><span className="tc-rot" style={{ paddingLeft: 8 }}>Origen</span>
                                {CANALES.map(k => porCanal[k.clave] && (
                                    <Linea key={k.clave} nombre={k.nombre} d={porCanal[k.clave]} p={previoCanal?.[k.clave]} unidad={['persona', 'personas']}
                                        onClick={ir(destinoPresentaronCanal(k.clave))}
                                        titulo={`${k.nombre}: ${porCanal[k.clave].ventas} ventas y ${porCanal[k.clave].senas} señas de ${porCanal[k.clave].asistieron} personas que se presentaron`} />
                                ))}
                            </div>
                        )}
                        {filasLlamada.length > 0 && (
                            <div className="tc-ci-grupo"><span className="tc-rot" style={{ paddingLeft: 8 }}>Llamada</span>
                                {filasLlamada.map(f => (
                                    <Linea key={f.clave} nombre={f.nombre} d={f.d} p={f.p} unidad={['llamada', 'llamadas']}
                                        onClick={ir(destinoAsistieronLlamada(f.llamada, f.largo))}
                                        titulo={`${f.largo}: ${f.d.ventas} ventas y ${f.d.senas} señas de ${f.d.asistieron} llamadas con show up`} />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default CierreComercial;
