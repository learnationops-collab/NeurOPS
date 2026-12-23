import { useEffect, useMemo, useState } from 'react';
import { Clock, Film, Layers, Maximize2, Megaphone, PanelRight, Play, Plus, Tag, X } from 'lucide-react';
import { Button, EmptyState, HeaderActions, IconButton, Modal, ModalHeader, Segmented, Select, toast } from '../../../../../components/standard';
import { Celda } from '../comun/Celda';
import { iconoDeValor } from '../comun/iconos';
import { mensajeDe } from '../datos/api';
import { docDe } from '../datos/store';
import { criteriosDe, duracion, lista, palabrasDeAnuncio, valoresDe } from '../datos/modelo';
import { arbolDe, llevar, moverAConjunto, nuevoConjunto, ponerKeyword, porDiaDe, sacarDeCampana } from './arbol';
import { nombreAnuncio, nombreCampana, nombreConjunto } from './metaPedidos';
import { activarEnPausa, archivoDe } from './publicar';
import Keyword, { usePalabras } from './Keyword';
import ModalCampana from './ModalCampana';
import { Accion, Casilla, ChipPresupuesto, ChipsConjunto, Configurar, CopiarNombre, Cuentas, Nivel, Publicar, Rama, Videos, plural } from './Rama';
import Resumen from './Resumen';
import SalidaOrganica from './SalidaOrganica';

const NUEVA = '__nueva';
const REPARTOS = [{ value: 'creativo', label: 'Un conjunto por creativo' }, { value: 'anuncio', label: 'Uno por anuncio' }, { value: 'uno', label: 'Todos juntos' }];
const creativosDe = (ads, creativos) => [...new Set(ads.map((a) => creativos[a.creativoId]?.nombre || 'Sin nombre'))].join(' + ');
const porSalir = (ads) => ads.filter((a) => !a.metaId);
const sinVideo = (a) => !a.metaId && !a.videoMeta?.id && !archivoDe(a);
const abiertasAntes = () => { try { return new Set(JSON.parse(localStorage.getItem('prd-ramas'))); } catch { return new Set(); } };

/** Los anuncios de un conjunto, como tabla: código, duración, formato, entrega y acciones. */
function Anuncios({ ads, datos, piezas, formato, casilla, mover, onAbrir }) {
    return (
        <div className="prd-ads">
            <div className="prd-ads__fila prd-ads__cab" aria-hidden="true"><span>Anuncio</span><span>Duración</span><span>Formato</span><span>Entrega</span><span>Acciones</span></div>
            {ads.map((a) => {
                const c = datos.creativos[a.creativoId];
                const f = formato?.valores.find((v) => v.id === (valoresDe(a, 'formato')[0] || valoresDe(c, 'formato')[0]));
                const arch = archivoDe(a);
                return (
                    <div key={a.id} className="prd-ads__fila">
                        <div className="prd-fila__margen">{casilla(a)}</div>
                        <b data-tip={a.codigo}>{a.codigo}</b>
                        <span className="prd-dur"><Clock size={13} aria-hidden="true" />{duracion(palabrasDeAnuncio(a, c, piezas))}</span>
                        <span>{f ? <span className="prd-celda" style={{ '--c': formato.color }}>{iconoDeValor(formato, f)}{f.label}</span> : <span className="prd-nada">—</span>}</span>
                        <span className="prd-ads__entrega">
                            {a.metaId ? <span className="prd-celda" style={{ '--c': '#E0A93F' }}>En pausa en Meta</span>
                                : arch?.id ? <><span className="prd-celda" style={{ '--c': '#2FBF8F' }} data-tip={arch.nombre || 'Video de Drive'}>Video</span>
                                    <Accion color="#2FBF8F" label="Ver el video" icono={<Play aria-hidden="true" />} onClick={() => window.open(`https://drive.google.com/file/d/${arch.id}/view`, '_blank', 'noopener')} /></>
                                    : a.videoMeta?.id ? <span className="prd-celda" style={{ '--c': '#2FBF8F' }}>Video en Meta</span> : <span className="prd-celda" style={{ '--c': '#FF5C7A' }}>Sin video</span>}
                        </span>
                        <span className="prd-rama__acc">
                            {mover?.(a)}<CopiarNombre nombre={nombreAnuncio(a)} />
                            {c && <Accion color="#5B7CFF" label="Abrir el creativo" icono={<Maximize2 aria-hidden="true" />} onClick={() => onAbrir(a.creativoId)} />}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

/** Montaje: lo aprobado se lleva a una campaña y sale desde el Resumen. Campaña → conjunto (con su keyword) → anuncio. */
export default function Montaje({ datos, onAbrir }) {
    const { campanas, sueltos } = useMemo(() => arbolDe(datos), [datos]);
    const { datos: palabras } = usePalabras();
    const piezas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const formato = useMemo(() => criteriosDe(datos.criterios).find((k) => k.id === 'formato'), [datos.criterios]);
    const [abiertas, setAbiertas] = useState(abiertasAntes);
    const [resumen, setResumen] = useState(false);
    const [elegidos, setElegidos] = useState(() => new Set());
    const [reparto, setReparto] = useState('creativo');
    const [modal, setModal] = useState(null); // { id, conjunto? } campaña abierta, { id: null, ads } campaña nueva, { organico }
    const [activando, setActivando] = useState(null);
    useEffect(() => { localStorage.setItem('prd-ramas', JSON.stringify([...abiertas])); }, [abiertas]);
    const todas = datos.criterios.campana?.valores || [];
    const sugerir = (nombre) => (palabras?.palabras || []).find((p) => p.texto.toUpperCase() === nombre.trim().toUpperCase())?.texto.toUpperCase() || '';

    const alternar = (id) => setAbiertas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const abrirRamas = (ids) => setAbiertas((s) => new Set([...s, ...ids]));
    const elegir = (ids, si) => setElegidos((s) => { const n = new Set(s); ids.forEach((id) => (si ? n.add(id) : n.delete(id))); return n; });
    const adsSueltos = sueltos.flatMap(([, l]) => l);
    const adsEnCampana = campanas.flatMap((c) => c.conjuntos.flatMap((j) => j.ads));
    const aLaVista = [...adsSueltos, ...adsEnCampana].filter((a) => elegidos.has(a.id) && !a.metaId);
    const eligiendo = adsEnCampana.some((a) => elegidos.has(a.id) && !a.metaId);
    const planes = campanas.map((c) => ({ campana: c.v, cfg: c.cfg,
        conjuntos: c.conjuntos.map((j) => ({ ...j, ads: porSalir(j.ads).filter((a) => !eligiendo || elegidos.has(a.id)) })).filter((j) => j.ads.length) }))
        .filter((p) => p.conjuntos.length);
    const esperan = campanas.flatMap((c) => c.conjuntos.filter((j) => porSalir(j.ads).length && (!j.kw || j.ads.some(sinVideo)))
        .map((j) => ({ id: `${c.v.id}/${j.v?.id || 'sin'}`, campana: c.v, conjunto: j.kw || 'Sin keyword', falta: [!j.kw && 'falta la keyword', j.ads.some(sinVideo) && plural(j.ads.filter(sinVideo).length, 'video por cargar', 'videos por cargar')].filter(Boolean).join(' · ') })));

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
    const mover = (c, j) => (a) => (a.metaId ? null : (
        <Celda label={`Mover ${a.codigo}`} vacia value="" placeholder="Mover"
            options={[{ value: '', label: 'Mover' }, ...c.conjuntos.filter((x) => x.v && x !== j).map((x) => ({ value: x.v.id, label: x.kw || 'Sin keyword' })),
                { value: NUEVA, label: 'Conjunto nuevo' }, { value: 'fuera', label: 'Sacar de la campaña' }]}
            onChange={(v) => { if (v === 'fuera') sacarDeCampana([a]); else if (v === NUEVA) llevar([a], c.v, 'anuncio', () => ''); else if (v) moverAConjunto([a], c.v.id, v); }} />
    ));
    const casillaDe = (a) => (a.metaId ? null : <Casilla ids={[a.id]} elegidos={elegidos} onElegir={elegir} label={a.codigo} />);
    const publicarSolo = (ads) => { setElegidos(new Set(porSalir(ads).map((a) => a.id))); setResumen(true); };

    return (
        <>
            <HeaderActions>
                <Button size="md" variant="primary" className="prd-nuevo" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setModal({ id: null, ads: [] })}>Campaña</Button>
                <span className="prd-ajustes">
                    <Button size="md" className="prd-nuevo" aria-expanded={resumen} icon={<PanelRight size={16} aria-hidden="true" />} onClick={() => setResumen((v) => !v)}>Resumen</Button>
                    {esperan.length > 0 && <i className="prd-ajustes__n" aria-label={`${esperan.length} en espera`}>{esperan.length}</i>}
                </span>
            </HeaderActions>
            <div className={`prd-montaje${resumen ? ' is-resumen' : ''}`}>
                {!campanas.length && !sueltos.length && <EmptyState title="No hay anuncios para montar">Llegan acá cuando en Edición se aprueba un video.</EmptyState>}
                {campanas.length > 0 && (
                    <section className="prd-arbol" aria-label="Campañas">
                        {campanas.map((c) => {
                            const ads = c.conjuntos.flatMap((j) => j.ads);
                            const enPausa = ads.filter((a) => a.metaId);
                            const clave = `c:${c.v.id}`; const abierta = abiertas.has(clave);
                            const verConjuntos = () => abrirRamas([clave, ...c.conjuntos.filter((j) => j.ads.some(sinVideo)).map((j) => `j:${c.v.id}/${j.v?.id || 'sin'}`)]);
                            return (
                                <div key={c.v.id} className="prd-bloque">
                                    <Rama nivel={1} abierta={abierta} onAlternar={() => alternar(clave)} Icono={Megaphone} color="#FF3FA4" rotulo={c.v.label} avisa={esperan.some((e) => e.campana === c.v)}
                                        nombre={<><b>{c.v.label}</b><Nivel>Campaña</Nivel></>}
                                        casilla={<Casilla ids={porSalir(ads).map((a) => a.id)} elegidos={elegidos} onElegir={elegir} label={c.v.label} />}
                                        chips={<><ChipPresupuesto n={porDiaDe(c.cfg, c.conjuntos)} cbo={c.cfg.nivel === 'campana'} onClick={() => setModal({ id: c.v.id })} /><Cuentas conjuntos={c.conjuntos.length} ads={ads} /></>}
                                        acciones={<>
                                            {enPausa.length > 0 && <Button disabled={activando === c.v.id} onClick={() => activar(c, enPausa)} data-tip={`Prender en Meta|${plural(enPausa.length, 'anuncio quedó en pausa', 'anuncios quedaron en pausa')}`}>Activar {enPausa.length}</Button>}
                                            <Videos falta={ads.filter(sinVideo).length} total={ads.length} onVer={verConjuntos} />
                                            <CopiarNombre nombre={nombreCampana(c.v)} />
                                            {porSalir(ads).length > 0 && <Publicar label="Publicar esta campaña" onClick={() => publicarSolo(ads)} />}
                                            <Configurar label="Configurar la campaña" onClick={() => setModal({ id: c.v.id })} />
                                        </>} />
                                    {abierta && c.conjuntos.map((j) => {
                                        const kj = `j:${c.v.id}/${j.v?.id || 'sin'}`; const ver = abiertas.has(kj);
                                        const cfg = () => (j.v ? setModal({ id: c.v.id, conjunto: j.v.id }) : setModal({ id: c.v.id }));
                                        return (
                                            <div key={kj}>
                                                <Rama nivel={2} abierta={ver} onAlternar={() => alternar(kj)} Icono={Layers} color="#2FBF8F" rotulo={j.kw || 'el conjunto'} avisa={esperan.some((e) => `j:${e.id}` === kj)}
                                                    nombre={<>{j.v?.metaId ? <span className="prd-celda" style={{ '--c': '#9B7BFF' }} data-tip="Keyword|El conjunto ya está en Meta"><Tag aria-hidden="true" />{j.kw}</span>
                                                        : <Keyword valor={j.kw} onElegir={(kw) => ponerKeyword(c.v, j, kw)} />}<Nivel>Conjunto</Nivel></>}
                                                    detalle={[creativosDe(j.ads, datos.creativos), plural(j.ads.length, 'anuncio', 'anuncios')].filter(Boolean).join(' · ')}
                                                    casilla={<Casilla ids={porSalir(j.ads).map((a) => a.id)} elegidos={elegidos} onElegir={elegir} label={`el conjunto ${j.kw}`} />}
                                                    chips={<ChipsConjunto cfg={j.cfg} onClick={cfg} />}
                                                    acciones={<><Videos falta={j.ads.filter(sinVideo).length} total={j.ads.length} onVer={() => abrirRamas([kj])} /><CopiarNombre nombre={nombreConjunto(j.kw, j.cfg)} /><Configurar label="Configurar el conjunto" onClick={cfg} /></>} />
                                                {ver && (j.ads.length ? <Anuncios ads={j.ads} datos={datos} piezas={piezas} formato={formato} casilla={casillaDe} mover={mover(c, j)} onAbrir={onAbrir} />
                                                    : <p className="prd-rama__vacio">Movele anuncios desde otro conjunto o desde «Sin campaña».</p>)}
                                            </div>
                                        );
                                    })}
                                    {abierta && <div className="prd-rama__mas"><button type="button" onClick={() => nuevoConjunto(c.v)}><Plus size={13} aria-hidden="true" />Conjunto</button></div>}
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
                        {sueltos.map(([cid, l]) => {
                            const nombre = datos.creativos[cid]?.nombre || 'Sin nombre'; const ks = `s:${cid}`;
                            return (
                                <div key={cid}>
                                    <Rama nivel={1} abierta={abiertas.has(ks)} onAlternar={() => alternar(ks)} Icono={Film} color="#8A94A6" rotulo={nombre} nombre={<b>{nombre}</b>} detalle={plural(l.length, 'anuncio', 'anuncios')}
                                        casilla={<Casilla ids={porSalir(l).map((a) => a.id)} elegidos={elegidos} onElegir={elegir} label={nombre} />}
                                        acciones={<><Videos falta={l.filter(sinVideo).length} total={l.length} onVer={() => abrirRamas([ks])} /><Select size="sm" label="Llevar a una campaña" value="" options={opcionesCampana} onChange={(v) => v && llevarA(v, porSalir(l))} /></>} />
                                    {abiertas.has(ks) && <Anuncios ads={l} datos={datos} piezas={piezas} formato={formato} casilla={casillaDe} onAbrir={onAbrir} />}
                                </div>
                            );
                        })}
                    </section>
                )}
            </div>
            {resumen && <Resumen campanas={campanas} planes={planes} criterios={datos.criterios} sueltos={adsSueltos.length} eligiendo={eligiendo} esperan={esperan} onClose={() => setResumen(false)}
                onVer={(e) => abrirRamas([`c:${e.campana.id}`, `j:${e.id}`])} onListo={() => setElegidos(new Set())} />}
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
                    conjunto={modal.conjunto ? (datos.criterios.conjunto?.valores || []).find((v) => v.id === modal.conjunto) : null}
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
