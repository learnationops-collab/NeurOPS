import { AlignLeft, Check, Copy, PenLine } from 'lucide-react';
import { IconButton, Modal, ModalHeader, toast } from '../../../../../components/standard';
import { COLOR_PARTE, bloquesDe, ctasDeTramo, estructurasDe, lista, piezasDe, sinEtiquetas, tramosDe } from '../datos/modelo';
import { EMBUDOS, formato } from './lecturaMetricas';
import { rotuloDe } from './periodos';
import { ctasDe, rendimiento, useRetencion } from './retencion';

const dos = (n) => String(n).padStart(2, '0');
const pct = (v) => (v == null || !Number.isFinite(v) ? '—' : `${Math.round(v * 100)}%`);
const copiar = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copiado'); } catch { toast('No se pudo copiar', 'error'); } };
function buscar(filas, id, camino = []) {
    for (const f of filas) {
        if (f.id === id) return { fila: f, camino };
        const x = f.hijos && buscar(f.hijos, id, [...camino, f.nombre]);
        if (x) return x;
    }
    return null;
}

function Pieza({ p, tipo, gana, web, ret, gancho }) {
    const costo = web ? p.r?.cpl : p.r?.cpm;
    const baja = ret ? Math.round(Math.max(0, ret.llega - ret.sigue) * 100) : 0;
    return (
        <article className={`prd-med__p${gana ? ' is-gana' : ''}${tipo !== 'body' && !p.r ? ' is-sin' : ''}`}>
            <header><b>{p.n}</b>{p.papel && <small>{p.papel}</small>}<button type="button" aria-label={`Copiar ${p.titulo}`} data-tip="Copiar" onClick={() => copiar(p.texto)}><Copy size={13} aria-hidden="true" /></button></header>
            <p>{p.texto}</p>
            <footer>
                {tipo !== 'body' && !p.r && <span>Sin anuncio acá</span>}
                {gana && <em><Check size={11} aria-hidden="true" />Gana</em>}
                {p.r && <span data-tip={`Costo por ${web ? 'lead' : 'mensaje'}|Gastó ${formato(p.r.gasto, 'usd')}`}><b>{formato(costo, 'usd')}</b> {web ? 'c/lead' : 'c/msj'}</span>}
                {gancho != null && <span data-tip="Gancho|De cada 100 que lo vieron, cuántos se quedaron 2 segundos seguidos"><b>{pct(gancho)}</b> gancho</span>}
                {ret && <span data-tip="Llega|De los que arrancaron el video, cuántos llegan a esta parte (estimado con el guion)"><b>{pct(ret.llega)}</b> llega</span>}
                {baja > 0 && <span className="es-baja" data-tip="Se van mientras dura esta parte"><b>−{baja}</b> pts</span>}
            </footer>
            {ret && <i style={{ '--p': ret.llega }} />}
        </article>
    );
}

function Guion({ fila, camino, embudo, cuenta, per, elegido, datos, c, onAbrir, onClose }) {
    const piezas = lista(datos.piezas);
    const v = useRetencion(cuenta, per, fila.ads, c, piezas);
    const web = embudo === 'workshop';
    const papeles = estructurasDe(datos.criterios);
    const bloques = bloquesDe(c);
    const tramos = tramosDe(c);
    const col = {
        hook: piezasDe(piezas, c.id, 'hook').map((p, i) => ({ k: `h:${p.id}`, id: p.id, n: dos(i + 1), titulo: `Hook ${dos(i + 1)}`, texto: sinEtiquetas(p.texto).trim(), r: rendimiento(fila.ads, (a) => a.hookId === p.id) })),
        body: bloques.map((t, i) => ({ k: `b:${i}`, n: dos(i + 1), titulo: `Body ${dos(i + 1)}`, papel: papeles.find((e) => e.id === (c.bodyEstructura || [])[i])?.label, texto: sinEtiquetas(t).trim() })),
        cta: tramos.flatMap((t) => ctasDeTramo(piezas, c.id, t.i).map((p, i) => ({ k: `c:${p.id}`, id: p.id, n: dos(i + 1), titulo: `CTA ${dos(i + 1)}`, papel: tramos.length > 1 ? `Tramo ${t.i + 1}` : '', texto: sinEtiquetas(p.texto).trim(),
            r: rendimiento(fila.ads, (a) => ctasDe(a).includes(p.id)) }))),
    };
    Object.keys(col).forEach((k) => { col[k] = col[k].filter((p) => p.texto); });
    const ganador = (l) => { const con = l.filter((p) => p.r); const costo = (p) => p.r[web ? 'cpl' : 'cpm']; return con.length > 1 ? con.filter((p) => costo(p) != null).sort((a, b) => costo(a) - costo(b))[0] : null; };
    const { cols, cifras, color } = EMBUDOS[embudo];
    const nums = [...cifras.slice(0, 3).map((k) => { const [, t, f] = cols.find((x) => x[0] === k); return [t, formato(fila.r[k], f)]; }),
        ['Gancho', v.cargando ? '…' : pct(v.gancho), 'De cada 100 que vieron el anuncio, cuántos se quedaron 2 segundos seguidos'],
        ['ThruPlay', v.cargando ? '…' : pct(v.thru), 'De cada 100 que lo vieron, cuántos lo miraron 15 segundos o entero'],
        ['Visto en promedio', v.cargando ? '…' : v.visto != null ? `${Math.round(v.visto)} s` : '—', 'Cuánto se mira el video en promedio']];
    const todo = () => ['hook', 'body', 'cta'].flatMap((k) => col[k].map((p) => `${p.titulo.toUpperCase()}\n${p.texto}`)).join('\n\n');
    return (
        <Modal onClose={onClose} labelledBy="prd-medido" className="prd-modal prd-modal--medido">
            <ModalHeader titleId="prd-medido" title={c.nombre || 'Sin nombre'} subtitle={`${camino.join(' › ')} · ${fila.ads.length} ${fila.ads.length === 1 ? 'anuncio' : 'anuncios'} · ${rotuloDe(elegido)}`} icon={<AlignLeft size={18} aria-hidden="true" />} onClose={onClose} />
            <div className="prd-med" style={{ '--c': color }}>
                <div className="prd-med__nums">
                    {nums.map(([t, x, tip]) => <span key={t} data-tip={tip ? `${t}|${tip}` : undefined}><small>{t}</small><b>{x}</b></span>)}
                    <IconButton size="sm" label="Copiar el guion entero" data-tip="Copiar el guion entero" icon={<Copy size={15} aria-hidden="true" />} onClick={() => copiar(todo())} />
                    <IconButton size="sm" label="Abrir para editar" data-tip="Abrir para editar" icon={<PenLine size={15} aria-hidden="true" />} onClick={() => { onClose(); onAbrir(c.id); }} />
                </div>
                {v.error && <p className="prd-aviso">Sin retención: {v.error}</p>}
                {!v.cargando && !v.error && !v.hay && <p className="prd-aviso es-info">Meta no tiene reproducciones de video de estos anuncios en el período.</p>}
                <div className="prd-med__cols">
                    {[['hook', 'Hook'], ['body', 'Body'], ['cta', 'CTA']].map(([k, t]) => {
                        const g = k === 'body' ? null : ganador(col[k]);
                        return (
                            <section key={k} style={{ '--c': COLOR_PARTE[k] }}>
                                <h4>{t}<span>{col[k].length}</span></h4>
                                {!col[k].length && <p className="prd-chico">Nada escrito.</p>}
                                {col[k].map((p) => <Pieza key={p.k} p={p} tipo={k} gana={g === p} web={web} ret={v.partes?.[p.k]} gancho={k === 'hook' ? v.hooks?.[p.id] : null} />)}
                            </section>
                        );
                    })}
                </div>
            </div>
        </Modal>
    );
}

/** El creativo que está saliendo, con su guion en tres columnas y cómo le va a cada pieza: costo por resultado y retención. */
export default function CreativoMedido({ id, campanas, datos, ...resto }) {
    const x = buscar(campanas, id);
    const c = x && datos.creativos[x.fila.cid];
    return c ? <Guion {...x} {...resto} datos={datos} c={{ ...c, id: x.fila.cid }} /> : null;
}
