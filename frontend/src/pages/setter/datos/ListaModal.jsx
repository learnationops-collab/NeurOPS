// La lista detrás de un número, en un modal de dos columnas: a la izquierda el total, la dona con sus grupos (filtran)
// y las barras por día (un día filtra); a la derecha, las conversaciones agrupadas por día, cada una con su chat.
import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { IconButton, Modal } from '../../../components/standard';
import { Ayuda, Dona, fmt } from './Piezas';
import { ETAPAS_FU, LISTAS, diaLargo, grupoDe, grupoVisible, hora, textoRango } from './calculos';

const CONVERSACIONES = new Set(['entrantes', 'cualificados', 'dolor', 'ofertas', 'links', 'aperturas', 'seguimientos', 'bienvenidas']);
// Su grupo ya es la etapa de hoy: no se repite en el renglón.
const POR_ETAPA = new Set(['cualificados', 'dolor', 'ofertas', 'links']);
const SIN_CANAL = new Set(['bienvenidas']);

function Barras({ items, dias, dia, color, onDia }) {
    const pd = {};
    items.forEach((x) => { pd[x.dia] = (pd[x.dia] || 0) + 1; });
    const W = 330, H = 84, bw = W / dias.length, mx = Math.max(1, ...Object.values(pd));
    return (
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Por día">
            {dias.map((d, k) => {
                const v = pd[d] || 0, h = v ? Math.max(4, (v / mx) * 70) : 2;
                return (
                    <rect key={d} x={k * bw + Math.min(2, bw * 0.15)} y={78 - h} width={Math.max(1, bw - Math.min(4, bw * 0.3))} height={h} rx="3" fill={color}
                        opacity={!dia || dia === d ? 1 : 0.3} onClick={() => onDia(dia === d ? null : d)}>
                        <title>{`${diaLargo(d)}: ${v}`}</title>
                    </rect>
                );
            })}
        </svg>
    );
}

const iniciales = (q) => String(q || '?').replace(/[^a-záéíóúñ ]/gi, '').trim().slice(0, 2).toUpperCase() || '?';
const tono = (q) => [...String(q || '')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360;

export default function ListaModal({ lista, items, canal, opts = {}, dias, desde, hasta, onClose }) {
    const def = LISTAS[lista];
    // Lo que viene fijo de afuera: la etapa de los seguimientos, el país de una agenda.
    const etapa = lista === 'seguimientos' && opts.filtro?.[0]?.includes(':') ? opts.filtro[0].split(':')[0] : null;
    const [sel, setSel] = useState(etapa ? null : (opts.filtro || null));
    const [dia, setDia] = useState(opts.dia || null);

    const base = useMemo(() => items.filter((x) => (!canal || SIN_CANAL.has(lista) || x.canal === canal)
        && (!etapa || String(x.grupo).startsWith(`${etapa}:`))
        && (!opts.pais || (x.pais || 'XX') === opts.pais)), [items, canal, lista, etapa, opts.pais]);
    const delDia = base.filter((x) => !dia || x.dia === dia);
    const vis = grupoVisible.bind(null, lista);
    const partes = useMemo(() => {
        const n = {};
        delDia.forEach((x) => { const g = vis(x.grupo); n[g] = (n[g] || 0) + 1; });
        const orden = def.grupos.map(([k]) => k);
        return Object.keys(n).sort((a, b) => (orden.indexOf(a) + 1 || 99) - (orden.indexOf(b) + 1 || 99))
            .map((k) => ({ ...grupoDe(lista, k), n: n[k] }));
    }, [delDia, def, lista, vis]);
    const elegidas = sel ? partes.filter((p) => sel.includes(p.k)) : [];
    const tot = delDia.length;
    const enSel = elegidas.reduce((a, p) => a + p.n, 0);
    const mostrar = delDia.filter((x) => !sel || sel.includes(vis(x.grupo)))
        .sort((a, b) => (b.dia || '').localeCompare(a.dia || '') || (b.en || '').localeCompare(a.en || ''));
    const color = elegidas.length === 1 ? elegidas[0].c : 'var(--ln-brand-2,#7c6cff)';
    const paraBarras = base.filter((x) => !sel || sel.includes(vis(x.grupo)));
    const pais = opts.pais ? items.find((x) => (x.pais || 'XX') === opts.pais)?.pais_label || 'Sin país' : null;
    const titulo = [def.titulo, etapa && ETAPAS_FU.find(([k]) => k === etapa)?.[1], pais].filter(Boolean).join(' · ');

    let ultimo = null;
    return (
        <Modal onClose={onClose} className="md-modal" labelledBy="md-lista-t">
            <div className="md-h-izq">
                <div className="md-h-cab">
                    <span className="md-tit"><span className="md-rot" id="md-lista-t">{titulo}</span><Ayuda titulo={def.titulo} texto={def.ayuda} /></span>
                    <div className="md-h-num"><b className="num">{fmt(tot)}</b><span>{dia ? diaLargo(dia) : textoRango(desde, hasta)}</span></div>
                </div>
                {partes.length > 0 && (
                    <div className="md-dona-w">
                        <Dona partes={partes} filtro={sel} size={168}
                            centro={sel && tot ? `${Math.round((enSel / tot) * 100)}%` : fmt(tot)} sub={sel ? 'DEL TOTAL' : 'TOTAL'} />
                        <div className="md-filtros">
                            {partes.map((p) => (
                                <button key={p.k} type="button" style={{ '--c': p.c }} aria-pressed={!!sel && sel.length === 1 && sel[0] === p.k}
                                    onClick={() => setSel(sel && sel.length === 1 && sel[0] === p.k ? null : [p.k])}>
                                    <i /><span>{p.l}</span><b className="num">{fmt(p.n)}</b>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                {dias.length > 1 && (
                    <div className="md-h-dias">
                        <span className="md-rot">Por día</span>
                        <Barras items={paraBarras} dias={dias} dia={dia} color={color} onDia={setDia} />
                    </div>
                )}
            </div>
            <div className="md-h-der">
                <div className="md-h-der-cab">
                    <span className="md-rot">
                        <b className="num">{fmt(mostrar.length)}</b> {lista === 'agendas' ? (mostrar.length === 1 ? 'agenda' : 'agendas') : (mostrar.length === 1 ? 'conversación' : 'conversaciones')}
                        {elegidas.length > 0 && ` · ${elegidas.map((p) => p.l).join(' y ')}`}{dia && ` · ${diaLargo(dia)}`}
                    </span>
                    <IconButton label="Cerrar" icon={<X size={16} />} size="sm" onClick={onClose} />
                </div>
                <ul className="md-lista">
                    {mostrar.length === 0 && <li className="md-vacio" style={{ padding: '20px 10px' }}>Nada en este filtro.</li>}
                    {mostrar.map((x, i) => {
                        const sep = x.dia !== ultimo;
                        ultimo = x.dia;
                        const g = grupoDe(lista, x.grupo), h = tono(x.quien);
                        return [
                            sep && (
                                <li key={`s-${x.dia}`} className="md-sep">
                                    <span>{x.dia ? diaLargo(x.dia) : 'Sin fecha'}</span><span>{mostrar.filter((v) => v.dia === x.dia).length}</span>
                                </li>
                            ),
                            <li key={`${x.id}-${x.en}-${i}`} className="md-it" style={{ animationDelay: `${Math.min(i, 14) * 22}ms` }}>
                                <span className="md-av" style={{ background: `linear-gradient(135deg,hsl(${h} 85% 74%),hsl(${(h + 50) % 360} 80% 64%))` }}>{iniciales(x.quien)}</span>
                                <div style={{ minWidth: 0 }}>
                                    <div className="md-it-q">{lista === 'agendas' ? (x.cliente || x.quien) : `@${x.quien}`}</div>
                                    <div className="md-it-m">
                                        <span className="md-pill" style={{ '--c': g.c }}>{g.l}</span>
                                        <span>{hora(x.en)}</span>
                                        {lista === 'agendas' && x.quien && x.cliente && <span>@{String(x.quien).replace(/^@/, '')}</span>}
                                        {lista === 'agendas' && x.cita && <span>llamada {x.cita.slice(8, 10)}/{x.cita.slice(5, 7)}</span>}
                                        {CONVERSACIONES.has(lista) && x.fase && !POR_ETAPA.has(lista) && <span>hoy en {x.fase}</span>}
                                    </div>
                                </div>
                                {CONVERSACIONES.has(lista) && (
                                    <a href={`/setter/deck?step=conversaciones&c=${x.id}`} target="_blank" rel="noopener noreferrer">Abrir chat ›</a>
                                )}
                            </li>,
                        ];
                    })}
                </ul>
            </div>
        </Modal>
    );
}
