import { useState } from 'react';
import { CalendarCheck, DollarSign, MessageCircle, TrendingUp, UserCheck } from 'lucide-react';
import { Fichas } from '../../../comercial/components/MiniGraficos';
import { Tabs, v } from '../../../comercial/components/PiezasAnalizar';
import { agruparFilas } from '../anuncios/metricas';
import { Barras } from './PanelesLectura';
import { SELLO, colorRoas, div, metaDeClave, num, pct, roas, sinRepetir, usd, veces, veredictoDeClave } from './cuentas';

/**
 * La ficha de una palabra clave, en dos pestañas (Mario, 10/12/2026): Info (el copy y cómo está armada en Meta:
 * campañas, conjuntos y anuncios con su estado) y Rendimiento (sus cifras, partidas por campaña y conjunto, para ver
 * cuál apagar).
 */
const MARCAR = /(médic[oa]s?|doctor[ae]?s?|residentes?|examen de residencia|USMLE|Step 1|Step 2|estudiantes?)/gi;
const Copy = ({ texto }) => <p>{texto.split(MARCAR).map((t, i) => (i % 2 ? <mark key={i}>{t}</mark> : t))}</p>;
const Estado = ({ activo }) => <span className={`sa-estado${activo ? ' sa-estado--on' : ''}`}>{activo ? 'Activo' : 'Pausado'}</span>;
const sep = '␟';

/** {campaña: {conjunto: [anuncios]}} de los anuncios de Meta de la palabra. */
const arbol = (anuncios) => anuncios.reduce((a, x) => {
    ((a[x.campana] ||= {})[x.conjunto] ||= []).push(x);
    return a;
}, {});

const Info = ({ c }) => {
    const grupos = arbol(c.anuncios_meta || []);
    return (
        <>
            {c.copy ? (
                <div className="sa-copy">
                    <span className="tc-rot">{c.copy.anuncio} · lo marcado es a quién le habla</span>
                    <Copy texto={sinRepetir(c.copy.texto)} />
                </div>
            ) : <p className="t-cap tc-mut">Meta no trae el texto de estos anuncios.</p>}
            <div className="sa-conf">
                {!Object.keys(grupos).length && <p className="t-cap tc-mut">Sin anuncios activos ni con gasto en el período.</p>}
                {Object.entries(grupos).map(([campana, conjuntos]) => (
                    <div key={campana} className="sa-conf-camp">
                        <span className="sa-conf-nom">{campana}<Estado activo={Object.values(conjuntos).flat().some((a) => a.activo)} /></span>
                        {Object.entries(conjuntos).map(([conjunto, anuncios]) => (
                            <div key={conjunto} className="sa-conf-conj">
                                <span className="sa-conf-nom sa-conf-nom--conj">{conjunto}<Estado activo={anuncios.some((a) => a.activo)} /></span>
                                {anuncios.map((a) => (
                                    <div key={`${a.nombre}${a.gasto}`} className="sa-conf-ad">
                                        <span className={`sa-punto${a.activo ? ' sa-punto--on' : ''}`} title={a.activo ? 'Activo' : a.estado} />
                                        <span className="sa-conf-ad-nom">{a.nombre}</span>
                                        <span>{num(a.resultados)} <small>resultados</small></span>
                                        <span>{usd(a.gasto)}</span>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </>
    );
};

const CIFRAS = [
    ['Entrantes', (g) => num(g.entrantes)],
    ['$ / lead', (g) => usd(div(g.gasto, g.entrantes))],
    ['Cualif.', (g) => num(g.calificados)],
    ['%', (g) => (pct(g.calificados, g.entrantes) ?? '—') + (g.entrantes ? '%' : '')],
    ['$ / cualif.', (g) => usd(div(g.gasto, g.calificados))],
    ['Agendas', (g) => num(g.agendas)],
    ['Ventas', (g) => num(g.ventas)],
    ['Cash', (g) => (g.new_cash ? usd(g.new_cash) : '—')],
    ['ROAS', (g) => (g.gasto ? <span className="sa-roas" style={{ '--c': colorRoas(roas(g.new_cash, g.gasto)) }}>{veces(roas(g.new_cash, g.gasto))}</span> : '—')],
    ['Gasto', (g) => usd(g.gasto)],
];

const PorGrupo = ({ c }) => {
    const fila = { ...c.grupo, clave: c.clave };
    const campanas = agruparFilas([fila], 'campanas').filter((g) => g.medido || g.entrantes);
    const conjuntos = agruparFilas([fila], 'conjuntos').filter((g) => g.medido || g.entrantes);
    const activo = (campana, conjunto) => (c.anuncios_meta || []).some((a) => a.activo && a.campana === campana && (conjunto == null || a.conjunto === conjunto));
    if (campanas.length < 1) return null;
    return (
        <div className="sa-tw sa-grupos">
            <table>
                <thead><tr><th>Campaña y conjunto</th>{CIFRAS.map(([r]) => <th key={r}>{r}</th>)}</tr></thead>
                <tbody>
                    {campanas.map((g) => (
                        [<tr key={g.id} className={`sa-grupo-camp${activo(g.campana) ? '' : ' sa-pausa'}`}>
                            <td><span className="sa-grupo-nom"><span className={`sa-punto${activo(g.campana) ? ' sa-punto--on' : ''}`} />{g.nombre}</span></td>
                            {CIFRAS.map(([r, f]) => <td key={r}>{f(g)}</td>)}
                        </tr>,
                        ...conjuntos.filter((j) => j.campana === g.campana).map((j) => (
                            <tr key={`${g.id}${sep}${j.id}`} className={`sa-grupo-conj${activo(j.campana, j.conjunto) ? '' : ' sa-pausa'}`}>
                                <td><span className="sa-grupo-nom"><span className={`sa-punto${activo(j.campana, j.conjunto) ? ' sa-punto--on' : ''}`} />{j.nombre}</span></td>
                                {CIFRAS.map(([r, f]) => <td key={r}>{f(j)}</td>)}
                            </tr>
                        ))]
                    ))}
                </tbody>
            </table>
        </div>
    );
};

const Rendimiento = ({ c, d, ver, cuadre }) => {
    const x = veredictoDeClave(c);
    const abrir = (que, rot) => () => ver(que, { clave: c.clave, titulo: `${rot} · ${c.nombre}` });
    const r = roas(c.new_cash, c.gasto);
    return (
        <>
            <Fichas className="mg-tira--panel" items={[
                { clave: 'e', Icono: MessageCircle, rot: 'Entrantes', valor: `${num(c.entrantes)} · ${usd(div(c.gasto, c.entrantes))}`, color: v('info'), onClick: abrir('entrantes', 'Entrantes') },
                { clave: 'c', Icono: UserCheck, rot: 'Cualificados', valor: `${pct(c.cualificados, c.entrantes) ?? '—'}% · ${usd(div(c.gasto, c.cualificados))}`,
                    pct: pct(c.cualificados, c.entrantes), color: v('success'), onClick: abrir('cualificados', 'Cualificados') },
                { clave: 'a', Icono: CalendarCheck, rot: 'Agendas', valor: c.agendas ? `${c.agendas} · ${usd(div(c.gasto, c.agendas))}` : '0',
                    pct: pct(c.agendas, c.cualificados), color: v('info'), onClick: abrir('agendas', 'Agendas') },
                { clave: 'v', Icono: TrendingUp, rot: 'Ventas', valor: c.ventas ? `${c.ventas} · ${usd(div(c.gasto, c.ventas))}` : '0',
                    color: v('brand-secondary'), onClick: abrir('ventas', 'Ventas') },
                { clave: 'r', Icono: DollarSign, rot: 'Cash · ROAS', valor: `${usd(c.new_cash || 0)} · ${veces(r)}`, color: colorRoas(r), onClick: abrir('ventas', 'Ventas') },
            ]} />
            <PorGrupo c={c} />
            <div className="sa-dos">
                <div>
                    <span className="tc-rot">Por qué no califican</span>
                    {c.respuestas.length ? <Barras items={c.respuestas.map(([k, n]) => [k, n])} total={c.descalificados}
                        onAbrir={(k) => ver('respuesta', { clave: c.clave, valor: k, titulo: `Respondieron «${k}» · ${c.nombre}` })} />
                        : <p className="t-cap tc-mut">Sin descalificados.</p>}
                </div>
                <div>
                    <span className="tc-rot">De dónde son sus agendas</span>
                    {c.paises.length ? <Barras items={c.paises.map(([p, n]) => [d.nombres_pais?.[p] || p, n, 'var(--info)'])} total={c.agendas}
                        onAbrir={(label) => {
                            const p = Object.keys(d.nombres_pais || {}).find((k) => d.nombres_pais[k] === label) || label;
                            ver('pais', { clave: c.clave, valor: p, titulo: `Agendas de ${label} · ${c.nombre}` });
                        }} />
                        : <p className="t-cap tc-mut">Sin agendas.</p>}
                </div>
            </div>
            <div className="sa-vf">
                <button type="button" className={`sa-vf-fila sa-${x}`} onClick={() => cuadre(`clave:${c.clave}`)}>
                    <i>{SELLO[x][0]}</i>
                    <span className="sa-vf-que"><b>Conversaciones contra Meta</b>
                        <small>Meta {num(metaDeClave(c))} resultados · Work {num(c.conversaciones)} escribieron {c.nombre}</small></span>
                    <span className="sa-vf-par">{SELLO[x][1]}</span>
                </button>
            </div>
        </>
    );
};

export const Ficha = ({ d, clave, ver, cuadre }) => {
    const [pestana, setPestana] = useState('info');
    const c = d.claves.find((x) => x.clave === clave);
    if (!c) return null;
    return (
        <>
            <Tabs valor={pestana} onChange={setPestana} aria="Qué ver" ops={[['info', 'Info'], ['rendimiento', 'Rendimiento']]} />
            <div key={pestana} className="sa-pestana">
                {pestana === 'info' ? <Info c={c} /> : <Rendimiento c={c} d={d} ver={ver} cuadre={cuadre} />}
            </div>
        </>
    );
};
