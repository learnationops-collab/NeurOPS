import { useMemo, useState } from 'react';
import { Check, Film, Layers, Megaphone, Play, Plus, Settings2, Tag, X } from 'lucide-react';
import { Button, EmptyState, HeaderActions, IconButton, Modal, ModalHeader, Segmented, Select, toast } from '../../../../../components/standard';
import { Celda } from '../comun/Celda';
import { mensajeDe } from '../datos/api';
import { docDe } from '../datos/store';
import { arbolDe, llevar, moverAConjunto, ponerKeyword, presupuestoDe, sacarDeCampana } from './arbol';
import { activarEnPausa, archivoDe } from './publicar';
import Keyword, { usePalabras } from './Keyword';
import ModalCampana from './ModalCampana';
import Resumen from './Resumen';
import SalidaOrganica from './SalidaOrganica';

const NUEVA = '__nueva';
const REPARTOS = [{ value: 'creativo', label: 'Un conjunto por creativo' }, { value: 'anuncio', label: 'Uno por anuncio' }, { value: 'uno', label: 'Todos juntos' }];
const plural = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

const creativosDe = (ads, creativos) => [...new Set(ads.map((a) => creativos[a.creativoId]?.nombre || 'Sin nombre'))].join(' + ');

function Casilla({ ids, elegidos, onElegir, label }) {
    const todos = ids.length > 0 && ids.every((id) => elegidos.has(id));
    return (
        <button type="button" className="prd-casilla" role="checkbox" aria-checked={todos} aria-label={`Elegir ${label}`} disabled={!ids.length}
            onClick={() => onElegir(ids, !todos)}><Check size={12} aria-hidden="true" /></button>
    );
}

function Fila({ nivel, Icono, color, nombre, detalle, casilla, medio, fin }) {
    return (
        <div className={`prd-rama prd-rama--${nivel}`} style={{ '--c': color }} role="treeitem" aria-level={nivel} aria-selected="false">
            {casilla}
            <span className="prd-icono"><Icono size={15} aria-hidden="true" /></span>
            <span className="prd-rama__nombre"><b>{nombre}</b>{detalle && <small>{detalle}</small>}</span>
            {medio}
            {fin}
        </div>
    );
}

function Anuncio({ a, creativo, casilla, mover, onAbrir }) {
    const arch = archivoDe(a);
    const video = a.metaId ? 'En pausa en Meta' : a.videoMeta?.id ? 'Video en Meta' : arch ? 'Video listo' : 'Sin video en Drive';
    return (
        <Fila nivel={3} Icono={Film} color="#9B7BFF" casilla={casilla} nombre={a.codigo} detalle={video} medio={mover}
            fin={creativo && <IconButton size="sm" label="Abrir el creativo" icon={<Play size={13} aria-hidden="true" />} onClick={() => onAbrir(a.creativoId)} />} />
    );
}

/** Montaje: lo aprobado se lleva a una campaña y sale desde el Resumen. Campaña → conjunto (con su keyword) → anuncio. */
export default function Montaje({ datos, onAbrir }) {
    const { campanas, sueltos } = useMemo(() => arbolDe(datos), [datos]);
    const { datos: palabras } = usePalabras();
    const [elegidos, setElegidos] = useState(() => new Set());
    const [reparto, setReparto] = useState('creativo');
    const [modal, setModal] = useState(null); // { id } campaña abierta, { id: null, ads } campaña nueva, { organico }
    const [activando, setActivando] = useState(null);
    const todas = datos.criterios.campana?.valores || [];
    const sugerir = (nombre) => (palabras?.palabras || []).find((p) => p.texto.toUpperCase() === nombre.trim().toUpperCase())?.texto.toUpperCase() || '';

    const porSalir = (ads) => ads.filter((a) => !a.metaId);
    const elegir = (ids, si) => setElegidos((s) => { const n = new Set(s); ids.forEach((id) => (si ? n.add(id) : n.delete(id))); return n; });
    const adsSueltos = sueltos.flatMap(([, l]) => l);
    const adsEnCampana = campanas.flatMap((c) => c.conjuntos.flatMap((j) => j.ads));
    const aLaVista = [...adsSueltos, ...adsEnCampana].filter((a) => elegidos.has(a.id) && !a.metaId);
    const eligiendo = adsEnCampana.some((a) => elegidos.has(a.id) && !a.metaId);
    const planes = campanas.map((c) => ({ campana: c.v, cfg: c.cfg,
        conjuntos: c.conjuntos.map((j) => ({ ...j, ads: porSalir(j.ads).filter((a) => !eligiendo || elegidos.has(a.id)) })).filter((j) => j.ads.length) }))
        .filter((p) => p.conjuntos.length);

    const llevarA = (id, ads) => {
        if (id === NUEVA) { setModal({ id: null, ads }); return; }
        llevar(ads, todas.find((v) => v.id === id), reparto, sugerir);
        elegir(ads.map((a) => a.id), false);
    };
    const opcionesCampana = [{ value: '', label: 'Llevar a una campaña' }, ...todas.map((v) => ({ value: v.id, label: v.label, meta: v.metaId ? 'ya en Meta' : 'nueva' })), { value: NUEVA, label: 'Campaña nueva…' }];
    const activar = async (c, ads) => {
        setActivando(c.v.id);
        try {
            await activarEnPausa({ campana: c.v, ads, conjuntos: c.conjuntos.filter((j) => j.v?.metaId && j.ads.some((a) => ads.includes(a))).map((j) => j.v.metaId) });
            toast(`Listo: ${plural(ads.length, 'anuncio activo', 'anuncios activos')} en Meta`);
        } catch (e) { toast(mensajeDe(e, 'Meta no los pudo prender'), 'error'); } finally { setActivando(null); }
    };
    const mover = (a, c, j) => (a.metaId ? null : (
        <Celda label={`Mover ${a.codigo}`} vacia value="" placeholder="Mover"
            options={[{ value: '', label: 'Mover' }, ...c.conjuntos.filter((x) => x.v && x !== j).map((x) => ({ value: x.v.id, label: x.kw || 'Sin keyword' })),
                { value: NUEVA, label: 'Conjunto nuevo' }, { value: 'fuera', label: 'Sacar de la campaña' }]}
            onChange={(v) => { if (v === 'fuera') sacarDeCampana([a]); else if (v === NUEVA) llevar([a], c.v, 'anuncio', () => ''); else if (v) moverAConjunto([a], c.v.id, v); }} />
    ));

    return (
        <>
            <HeaderActions>
                <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setModal({ id: null, ads: [] })}>Campaña</Button>
            </HeaderActions>
            <div className="prd-montaje">
                <div className="prd-montaje__arbol">
                    {!campanas.length && !sueltos.length && <EmptyState title="No hay anuncios para montar">Llegan acá cuando en Edición se aprueba un video.</EmptyState>}
                    {campanas.length > 0 && (
                        <section className="prd-arbol" role="tree" aria-label="Campañas">
                            {campanas.map((c) => {
                                const ads = c.conjuntos.flatMap((j) => j.ads);
                                const enPausa = ads.filter((a) => a.metaId);
                                const dia = presupuestoDe(c.v, c.cfg, c.conjuntos);
                                return (
                                    <div key={c.v.id} role="group">
                                        <Fila nivel={1} Icono={Megaphone} color="#FF3FA4" nombre={c.v.label}
                                            detalle={`${plural(c.conjuntos.length, 'conjunto', 'conjuntos')} · ${plural(ads.length, 'anuncio', 'anuncios')}`}
                                            casilla={<Casilla ids={porSalir(ads).map((a) => a.id)} elegidos={elegidos} onElegir={elegir} label={c.v.label} />}
                                            medio={enPausa.length > 0
                                                ? <Button disabled={activando === c.v.id} onClick={() => activar(c, enPausa)} data-tip={`Prender en Meta|${plural(enPausa.length, 'anuncio quedó en pausa', 'anuncios quedaron en pausa')}`}>Activar {enPausa.length}</Button>
                                                : <small className="prd-rama__dato">{dia ? `USD ${dia} / día` : 'Ya en Meta'}</small>}
                                            fin={<IconButton size="sm" label="Configurar la campaña" icon={<Settings2 size={14} aria-hidden="true" />} onClick={() => setModal({ id: c.v.id })} />} />
                                        {c.conjuntos.map((j) => (
                                            <div key={j.v?.id || 'sin'} role="group">
                                                <Fila nivel={2} Icono={Layers} color="#2FBF8F" nombre={creativosDe(j.ads, datos.creativos)} detalle={plural(j.ads.length, 'anuncio', 'anuncios')}
                                                    casilla={<Casilla ids={porSalir(j.ads).map((a) => a.id)} elegidos={elegidos} onElegir={elegir} label={`el conjunto ${j.kw}`} />}
                                                    medio={j.v?.metaId ? <span className="prd-celda" style={{ '--c': '#2FBF8F' }} data-tip="Keyword|El conjunto ya está en Meta"><Tag size={12} aria-hidden="true" />{j.kw}</span>
                                                        : <Keyword valor={j.kw} onElegir={(kw) => ponerKeyword(c.v, j, kw)} />} />
                                                {j.ads.map((a) => (
                                                    <Anuncio key={a.id} a={a} creativo={datos.creativos[a.creativoId]} onAbrir={onAbrir} mover={mover(a, c, j)}
                                                        casilla={a.metaId ? <span className="prd-casilla is-hueca" /> : <Casilla ids={[a.id]} elegidos={elegidos} onElegir={elegir} label={a.codigo} />} />
                                                ))}
                                            </div>
                                        ))}
                                        {!c.conjuntos.length && <p className="prd-rama prd-rama--2 prd-chico">Elegí anuncios de «Sin campaña» y llevalos acá.</p>}
                                    </div>
                                );
                            })}
                        </section>
                    )}
                    {sueltos.length > 0 && (
                        <section className="prd-arbol" aria-label="Sin campaña">
                            <header className="prd-arbol__cab">
                                <h3>Sin campaña <span>{adsSueltos.length}</span></h3>
                                <Segmented size="sm" value={reparto} label="Cómo se arman los conjuntos" options={REPARTOS} onChange={setReparto} />
                            </header>
                            {sueltos.map(([cid, l]) => (
                                <div key={cid} role="group">
                                    <Fila nivel={2} Icono={Layers} color="#8A94A6" nombre={datos.creativos[cid]?.nombre || 'Sin nombre'} detalle={plural(l.length, 'anuncio', 'anuncios')}
                                        casilla={<Casilla ids={porSalir(l).map((a) => a.id)} elegidos={elegidos} onElegir={elegir} label={datos.creativos[cid]?.nombre || 'el creativo'} />}
                                        medio={<Select size="sm" label="Llevar a una campaña" value="" options={opcionesCampana} onChange={(v) => v && llevarA(v, porSalir(l))} />} />
                                    {l.map((a) => (
                                        <Anuncio key={a.id} a={a} creativo={datos.creativos[cid]} onAbrir={onAbrir}
                                            casilla={a.metaId ? <span className="prd-casilla is-hueca" /> : <Casilla ids={[a.id]} elegidos={elegidos} onElegir={elegir} label={a.codigo} />} />
                                    ))}
                                </div>
                            ))}
                        </section>
                    )}
                </div>
                <Resumen planes={planes} criterios={datos.criterios} sueltos={adsSueltos.length} eligiendo={eligiendo} onListo={() => setElegidos(new Set())} />
            </div>
            {aLaVista.length > 0 && (
                <div className="prd-elegidos" role="toolbar" aria-label="Con los elegidos">
                    <b>{plural(aLaVista.length, 'elegido', 'elegidos')}</b>
                    <Select size="sm" label="Llevar a una campaña" value="" options={opcionesCampana} onChange={(v) => v && llevarA(v, aLaVista)} />
                    <Button variant="ghost" onClick={() => setModal({ organico: aLaVista })}>Sale orgánico</Button>
                    <IconButton size="sm" label="Soltar la selección" icon={<X size={15} aria-hidden="true" />} onClick={() => setElegidos(new Set())} />
                </div>
            )}
            {modal && !modal.organico && (
                <ModalCampana id={modal.id} campanas={todas} onClose={() => setModal(null)}
                    onCreada={(id) => { if (modal.ads?.length) { llevar(modal.ads, docDe('criterios', 'campana').valores.find((v) => v.id === id), reparto, sugerir); setElegidos(new Set()); } setModal({ id }); }} />
            )}
            {modal?.organico && (
                <Modal onClose={() => setModal(null)} labelledBy="prd-organico" className="prd-modal prd-modal--ancho">
                    <ModalHeader titleId="prd-organico" title="Sale orgánico" subtitle="Lo subís a mano y queda con su keyword" icon={<Film size={18} aria-hidden="true" />} onClose={() => setModal(null)} />
                    <div className="prd-papelera"><SalidaOrganica ads={modal.organico} creativos={datos.creativos} onListo={() => { setModal(null); setElegidos(new Set()); }} /></div>
                </Modal>
            )}
        </>
    );
}
