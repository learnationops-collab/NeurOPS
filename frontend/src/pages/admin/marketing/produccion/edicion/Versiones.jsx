import { useState } from 'react';
import { Anchor, Check, ExternalLink, FolderSearch, Layers, MousePointerClick, Pencil, Play, Plus, RotateCcw } from 'lucide-react';
import { Button, EmptyState, IconButton, Input, toast } from '../../../../../components/standard';
import { COLOR_PARTE, combosDe, conHook, bloquesDe, duracion, palabras, piezasDe } from '../datos/modelo';
import { mensajeDe } from '../datos/api';
import { linkDeArchivo, repartir, videosDeCarpeta } from './drive';
import { estadoVideos, ponerVideo, revisar, revisionDe, videoDe } from './acciones';

const dos = (n) => String(n).padStart(2, '0');
const ESTADO = { falta: ['Falta', '#8A94A6'], sin: ['Sin revisar', '#5B7CFF'], ok: ['Aprobada', '#2FBF8F'], mal: ['A corregir', '#E0A93F'] };

function Corregir({ onListo, onCancelar }) {
    const [nota, setNota] = useState('');
    const [loom, setLoom] = useState('');
    return (
        <div className="prd-corregir">
            <Input autoFocus placeholder="Qué hay que corregir" value={nota} onChange={(e) => setNota(e.target.value)} />
            <Input placeholder="Link de Loom (opcional)" value={loom} onChange={(e) => setLoom(e.target.value)} />
            <Button variant="primary" disabled={!nota.trim() && !loom.trim()} onClick={() => onListo({ nota: nota.trim(), loom: loom.trim() })}>Marcar</Button>
            <Button variant="ghost" onClick={onCancelar}>Cancelar</Button>
        </div>
    );
}

function Tarjeta({ c, k, n, seg, puedeRevisar }) {
    const [modo, setModo] = useState(null); // 'link' | 'corregir'
    const video = videoDe(c, k.clave);
    const rev = revisionDe(c, k.clave);
    const [texto, color] = ESTADO[!video ? 'falta' : rev?.e || 'sin'];
    const guardarLink = (e) => {
        const u = e.currentTarget.value.trim();
        if (u !== (video?.u || '')) ponerVideo(c.id, k.clave, u ? { u, n: '' } : null);
        setModo(null);
    };
    return (
        <article className="prd-version" style={{ '--c': color }} aria-label={`Hook ${k.h}, CTA ${k.r}: ${texto}`}>
            <div className="prd-version__cuadro">
                <b>{dos(n)}</b>
                <span className="prd-celda">{texto}</span>
                {video ? <a href={video.u} target="_blank" rel="noreferrer" aria-label="Ver el video"><Play size={18} aria-hidden="true" /></a>
                    : <button type="button" aria-label="Pegar el link del video" onClick={() => setModo('link')}><Plus size={20} aria-hidden="true" /></button>}
            </div>
            <div className="prd-version__datos">
                <span className="prd-parte" style={{ '--c': COLOR_PARTE.hook }}><Anchor size={13} aria-hidden="true" />{dos(k.h)}</span>
                <span className="prd-parte" style={{ '--c': COLOR_PARTE.cta }}><MousePointerClick size={13} aria-hidden="true" />{dos(k.r)}</span>
                <span className="prd-dur">{duracion(seg)}</span>
                <span className="sp" />
                {video && <IconButton size="xs" label="Cambiar el link" icon={<Pencil size={12} aria-hidden="true" />} onClick={() => setModo('link')} />}
            </div>
            {video?.n && <small className="prd-version__nombre">{video.n}</small>}
            {rev?.e === 'mal' && (rev.n || rev.loom) && (
                <p className="prd-version__nota">{rev.n} {rev.loom && <a href={rev.loom} target="_blank" rel="noreferrer">Loom <ExternalLink size={11} aria-hidden="true" /></a>}</p>
            )}
            {modo === 'link' ? <Input autoFocus placeholder="Link del video en Drive" aria-label="Link del video" defaultValue={video?.u || ''} onBlur={guardarLink}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                : modo === 'corregir' ? <Corregir onCancelar={() => setModo(null)} onListo={(fb) => { revisar(c.id, k.clave, 'mal', fb); setModo(null); }} />
                    : !video ? <Button onClick={() => setModo('link')}>Pegar link del video</Button>
                        : puedeRevisar && (
                            <div className="prd-version__acc">
                                <Button aria-pressed={rev?.e === 'ok'} icon={<Check size={14} aria-hidden="true" />} onClick={() => revisar(c.id, k.clave, 'ok')}>Aprobar</Button>
                                <Button aria-pressed={rev?.e === 'mal'} icon={<RotateCcw size={14} aria-hidden="true" />} onClick={() => setModo('corregir')}>Corregir</Button>
                            </div>
                        )}
        </article>
    );
}

/** Las versiones del creativo: una tarjeta por hook y recorrido de CTA, con su video, su estado y la revisión. */
export default function Versiones({ c, piezas }) {
    const [leyendo, setLeyendo] = useState(false);
    const combos = combosDe(c, piezas);
    const ev = estadoVideos(c, piezas);
    const paso = c.edPaso || 'editar';
    const fb = paso === 'editar' ? (c.edRondas || []).at(-1)?.fb || (c.edRondas || []).at(-2)?.fb : null;
    const hooks = piezasDe(piezas, c.id, 'hook');
    const segDe = (k) => {
        const h = hooks.find((x) => x.id === k.hid);
        const ctas = k.ids.map((id) => piezas.find((p) => p.id === id)?.texto);
        return palabras([h?.texto, ...bloquesDe(c), ...ctas].map((t) => conHook(t, h, hooks)).join(' '));
    };
    const leerCarpeta = async () => {
        setLeyendo(true);
        try {
            const videos = await videosDeCarpeta(c.entrega);
            const reparto = repartir(videos, combos.filter((k) => !videoDe(c, k.clave)));
            const n = Object.keys(reparto).length;
            Object.entries(reparto).forEach(([clave, f]) => ponerVideo(c.id, clave, { u: linkDeArchivo(f), n: f.title, id: f.id }));
            toast(n ? `Se cargaron ${n} videos de la carpeta` : `La carpeta tiene ${videos.length} videos y no quedó ninguno libre para asignar`);
        } catch (e) {
            toast(mensajeDe(e, 'No se pudo leer la carpeta'), 'error');
        } finally {
            setLeyendo(false);
        }
    };
    return (
        <div className="prd-versiones">
            <header className="prd-versiones__cab" style={{ '--c': '#9B7BFF' }}>
                <span className="prd-icono"><Layers size={15} aria-hidden="true" /></span>
                <h2>Versiones</h2>
                <span className="prd-barra prd-barra--larga" aria-hidden="true"><i style={{ width: `${ev.total ? (ev.conVideo / ev.total) * 100 : 0}%` }} /></span>
                <span>{ev.conVideo} de {ev.total} subidas · {ev.ok + ev.mal} revisadas</span>
                <span className="sp" />
                <Button icon={leyendo ? <RotateCcw size={15} className="prd-gira" aria-hidden="true" /> : <FolderSearch size={15} aria-hidden="true" />}
                    disabled={!c.entrega || leyendo} onClick={leerCarpeta}
                    data-tip={c.entrega ? 'Toma los videos de la carpeta del material|Los asigna por H01 y C01 en el nombre, o por orden' : 'Falta la carpeta|Pegá el link en «Material»'}>
                    Leer carpeta
                </Button>
            </header>
            {fb && (fb.texto || fb.loom) && (
                <p className="prd-aviso">Corrección pedida: {fb.texto}{fb.loom && <> · <a href={fb.loom} target="_blank" rel="noreferrer">Loom</a></>}</p>
            )}
            {!combos.length && <EmptyState title="Todavía no hay versiones">Este guion necesita al menos un hook y una CTA para armar videos.</EmptyState>}
            <div className="prd-versiones__grilla">
                {combos.map((k, i) => <Tarjeta key={k.clave} c={c} k={k} n={i + 1} seg={segDe(k)} puedeRevisar={paso !== 'editar'} />)}
            </div>
        </div>
    );
}
