import { useState } from 'react';
import { AlertTriangle, ChevronRight, Filter, PhoneCall, PhoneForwarded, Presentation, Repeat, RotateCcw, Target, UserCheck, Users, Zap } from 'lucide-react';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import { Tip } from './Shared';
import { cambioRelativo } from './VsPrevio';
import { CANALES } from './embudoCanales';
import { destinoAsistieronLlamada, destinoPresentaronCanal } from './destinos';
import { Fichas } from './MiniGraficos';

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

/**
 * Una celda de cierre (ADR-W438): el anillo azul es la tasa de ventas y el rosa, a continuación, la de señas; al lado
 * del número, la tasa contando las señas. La cuenta y el período anterior quedan en el `title`.
 */
const celda = ({ clave, Icono, nombre, d, p, onClick, titulo }) => {
    const pv = tasa(d.ventas, d.asistieron);
    const ps = tasa(d.senas, d.asistieron);
    const antes = p?.asistieron > 0 ? ` Antes: ${fmt(tasa(p.ventas, p.asistieron))}.` : '';
    return {
        clave, Icono, rot: nombre, pct: pv, pct2: ps, base: d.asistieron || 0,
        color: 'var(--ci-v)', color2: 'var(--ci-s)',
        extra: d.senas > 0 ? <small className="tc-ci-mas">{Math.round(pv + ps)}%</small> : null,
        titulo: `${titulo}${antes}`, onClick: d.asistieron ? onClick : undefined,
    };
};

const ICONO_CANAL = { directa: Target, triage: Filter };

const MOTIVOS_SEGUNDA = [
    { clave: 'presentacion', nombre: '2ª presentación', largo: 'Segunda llamada de presentación', Icono: PhoneForwarded },
    { clave: 'seguimiento', nombre: '2ª seguimiento', largo: 'Segunda llamada de seguimiento', Icono: Repeat },
];
const LLAMADAS = [
    { clave: 'primera', nombre: '1ª llamada', largo: 'Primera llamada', Icono: PhoneCall },
    { clave: 'segunda', nombre: '2ª o más', largo: 'Segunda llamada o más', Icono: PhoneForwarded },
    { clave: 'momentum', nombre: 'Momentum', largo: 'Momentum', aparte: true, Icono: Zap },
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
        if (!d || !d.asistieron) return [];
        if (f.clave === 'segunda' && d.por_motivo) {
            return MOTIVOS_SEGUNDA.filter(m => d.por_motivo[m.clave]?.asistieron).map(m => ({ ...m, llamada: 'segunda', clave: `segunda:${m.clave}`, d: d.por_motivo[m.clave],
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
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <b>{fmt(oferta)}</b><Chip actual={oferta} antes={p ? tasa(p.presentaciones, p.asistieron) : null} />
                    </span>
                </div>

                <div className="tc-ci-cuerpo">
                    <div className="tc-ci-grupo">
                        <span className="tc-ci-ley"><span className="tc-rot">Tasa de cierre</span>
                            <span><i style={{ background: 'var(--ci-v)' }} />Ventas</span><span><i style={{ background: 'var(--ci-s)' }} />+ Señas</span>
                        </span>
                        {/* Las mismas ventas sobre tres bases que se achican: el anillo se llena más. */}
                        <Fichas className="mg-tira--panel" items={[
                            celda({ clave: 'todas', Icono: Users, nombre: 'Todas', d: { asistieron: base || 0, ventas: c.ventas, senas: c.senas },
                                p: p ? { asistieron: previoAgendas, ventas: p.ventas } : null, onClick: ir(destinos.sin_senas.por_llamada),
                                titulo: `Sobre las ${base || 0} personas con una llamada en el período, también las que no se presentaron.` }),
                            celda({ clave: 'presentaron', Icono: UserCheck, nombre: 'Se presentaron', d: { asistieron: c.asistieron, ventas: c.ventas, senas: c.senas },
                                p: p ? { asistieron: p.asistieron, ventas: p.ventas } : null, onClick: ir(destinos.sin_senas.por_llamada),
                                titulo: `Sobre las ${c.asistieron || 0} personas que se presentaron a alguna de sus llamadas.` }),
                            celda({ clave: 'oferta', Icono: Presentation, nombre: 'Con oferta', d: { asistieron: c.presentaciones, ventas: c.ventas, senas: c.senas },
                                p: p ? { asistieron: p.presentaciones, ventas: p.ventas } : null, onClick: ir(destinos.sin_senas.por_presentacion),
                                titulo: `Sobre las ${c.presentaciones || 0} personas a las que se les presentó la oferta.` }),
                        ]} />
                    </div>
                    {porCanal && CANALES.some(k => porCanal[k.clave]?.asistieron > 0) && (
                        <div className="tc-ci-grupo"><span className="tc-rot">Origen</span>
                            <Fichas className="mg-tira--panel" items={CANALES.map((k) => {
                                const d = porCanal[k.clave] || { asistieron: 0, ventas: 0, senas: 0 };
                                return celda({ clave: k.clave, Icono: ICONO_CANAL[k.clave] || Target, nombre: k.nombre, d, p: previoCanal?.[k.clave],
                                    onClick: ir(destinoPresentaronCanal(k.clave)),
                                    titulo: `${k.nombre}: ${d.ventas} ventas y ${d.senas} señas de ${d.asistieron} personas que se presentaron.` });
                            })} />
                        </div>
                    )}
                    {filasLlamada.length > 0 && (
                        <div className="tc-ci-grupo"><span className="tc-rot">Llamada</span>
                            <Fichas className="mg-tira--panel" items={filasLlamada.map(f => celda({ clave: f.clave, Icono: f.Icono, nombre: f.nombre, d: f.d, p: f.p,
                                onClick: ir(destinoAsistieronLlamada(f.llamada, f.largo)),
                                titulo: `${f.largo}: ${f.d.ventas} ventas y ${f.d.senas} señas de ${f.d.asistieron} llamadas con show up.` }))} />
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};

export default CierreComercial;
