import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Pause, Plus, Upload } from 'lucide-react';
import { Button, Chip, Input, LinkButton, Panel, Segmented, Select, toast } from '../../../../../components/standard';
import { mensajeDe } from '../datos/api';
import { lista, porOrden } from '../datos/modelo';
import { guardar } from '../datos/store';
import { archivoDe, metaDe, publicar } from './publicar';
import { CAMP_DEF, cfgDe, faltas, nombreAnuncio, nombreCampana, nombreConjunto } from './metaPedidos';
import ConfigCampana from './ConfigCampana';
import Keyword from './Keyword';
import Organico from './Organico';

const slug = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function Anuncio({ a, elegido, onAlternar }) {
    const arch = archivoDe(a);
    return (
        <label className={`prd-ad${elegido ? ' is-on' : ''}`}>
            <input type="checkbox" checked={elegido} onChange={onAlternar} />
            <span className="prd-ad__que"><b>{a.codigo}</b></span>
            {a.videoMeta?.id ? <Chip color="#2FBF8F" subtle>Video en Meta</Chip> : arch ? <Chip subtle>Video en Drive</Chip> : <Chip color="#E85C4A" subtle>Sin video</Chip>}
        </label>
    );
}

/** Para publicar: qué anuncios (de Montaje), dónde salen (Meta u orgánico) y la revisión antes de publicar. */
export default function ParaPublicar({ datos }) {
    const ads = useMemo(() => lista(datos.ads).filter((a) => (a.estado === 'montaje' || a.estado === 'publicacion') && !a.metaId).sort(porOrden), [datos.ads]);
    const creativos = datos.creativos;
    const campanas = datos.criterios.campana?.valores || [];
    const [sel, setSel] = useState(() => new Set());
    const [destino, setDestino] = useState('meta');
    const [campanaId, setCampanaId] = useState(campanas[0]?.id || '');
    const [reparto, setReparto] = useState('creativo');
    const [kws, setKws] = useState({});
    const [nuevaCamp, setNuevaCamp] = useState(null);
    const [progreso, setProgreso] = useState(null);
    const meta = metaDe(datos.criterios);
    const campana = campanas.find((v) => v.id === campanaId);
    const elegidos = ads.filter((a) => sel.has(a.id));

    const porCreativo = useMemo(() => {
        const m = new Map();
        ads.forEach((a) => { if (!m.has(a.creativoId)) m.set(a.creativoId, []); m.get(a.creativoId).push(a); });
        return [...m.entries()];
    }, [ads]);
    const grupos = useMemo(() => {
        if (reparto === 'uno') return elegidos.length ? [{ key: 'todos', ads: elegidos, sugerida: creativos[elegidos[0].creativoId]?.nombre }] : [];
        if (reparto === 'anuncio') return elegidos.map((a) => ({ key: a.id, ads: [a], sugerida: creativos[a.creativoId]?.nombre }));
        const m = new Map();
        elegidos.forEach((a) => { if (!m.has(a.creativoId)) m.set(a.creativoId, []); m.get(a.creativoId).push(a); });
        return [...m.entries()].map(([cid, l]) => ({ key: cid, ads: l, sugerida: creativos[cid]?.nombre }));
    }, [elegidos, reparto, creativos]);
    const conjuntos = grupos.map((g) => ({ key: g.key, ads: g.ads, kw: kws[g.key] ?? String(g.sugerida || '').toUpperCase() }));
    const cfg = campana ? cfgDe(campana) : null;
    const falta = campana ? faltas(cfg, meta, conjuntos, datos.criterios['@salas']) : ['la campaña'];
    const sinVideo = elegidos.filter((a) => !a.videoMeta?.id && !archivoDe(a));

    const alternar = (id) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const crearCampana = () => {
        const label = nuevaCamp.trim();
        const doc = datos.criterios.campana || { nombre: 'Campaña', valores: [] };
        const id = slug(label) || `camp-${Date.now().toString(36)}`;
        guardar('criterios', 'campana', { ...doc, valores: [...(doc.valores || []), { id, label, cfg: { ...CAMP_DEF } }] });
        setCampanaId(id);
        setNuevaCamp(null);
    };
    const salir = async (activar) => {
        setProgreso({ fase: 'videos', hechos: 0, total: elegidos.length });
        try {
            const r = await publicar({ campana, conjuntos, activar, alPaso: (p) => setProgreso((x) => ({ ...x, ...p })) });
            toast(activar ? `Listo: ${r.anuncios} anuncios activos en Meta` : `Listo: ${r.anuncios} anuncios creados en pausa`);
            setSel(new Set());
        } catch (e) {
            setProgreso((x) => ({ ...x, error: mensajeDe(e, 'Meta rechazó un paso') }));
        }
    };
    const corriendo = progreso && !progreso.error && progreso.fase !== 'listo';

    return (
        <div className="prd-pub">
            <Panel className="prd-pub__col">
                <h3>1 · Qué anuncios <span>{ads.length} en Montaje</span></h3>
                {!ads.length && <p className="prd-vacio">No hay anuncios listos. Llegan acá cuando en Edición se aprueba un video.</p>}
                {porCreativo.map(([cid, l]) => (
                    <div key={cid} className="prd-grupo">
                        <header>
                            <b>{creativos[cid]?.nombre || 'Sin nombre'}</b>
                            <LinkButton onClick={() => setSel((s) => { const n = new Set(s); const todos = l.every((a) => n.has(a.id)); l.forEach((a) => (todos ? n.delete(a.id) : n.add(a.id))); return n; })}>
                                {l.every((a) => sel.has(a.id)) ? 'Ninguno' : 'Todos'}
                            </LinkButton>
                        </header>
                        {l.map((a) => <Anuncio key={a.id} a={a} elegido={sel.has(a.id)} onAlternar={() => alternar(a.id)} />)}
                    </div>
                ))}
            </Panel>

            <Panel className="prd-pub__col">
                <h3>2 · Dónde sale</h3>
                <Segmented value={destino} label="Destino" onChange={setDestino}
                    options={[{ value: 'meta', label: 'Anuncio en Meta' }, { value: 'organico', label: 'Orgánico' }]} />
                {destino === 'organico' ? <Organico ads={elegidos} creativos={creativos} /> : (
                    <>
                        <div className="prd-pub__fila">
                            <Select value={campanaId} placeholder="Campaña" onChange={setCampanaId}
                                options={campanas.map((v) => ({ value: v.id, label: v.label, meta: v.metaId ? 'ya en Meta' : 'nueva en Meta' }))} />
                            {nuevaCamp == null
                                ? <LinkButton icon={<Plus size={13} aria-hidden="true" />} onClick={() => setNuevaCamp('')}>Nueva campaña</LinkButton>
                                : (
                                    <span className="prd-kw prd-kw--nueva">
                                        <Input autoFocus placeholder="Nombre (ej. Lead Magnet | Gral)" value={nuevaCamp} onChange={(e) => setNuevaCamp(e.target.value)} />
                                        <Button variant="primary" disabled={!nuevaCamp.trim()} onClick={crearCampana}>Crear</Button>
                                        <Button variant="ghost" onClick={() => setNuevaCamp(null)}>Cancelar</Button>
                                    </span>
                                )}
                        </div>
                        {campana && <ConfigCampana campana={campana} />}
                        <h4>Conjuntos</h4>
                        <Segmented size="sm" value={reparto} label="Cómo se arman los conjuntos" onChange={setReparto}
                            options={[{ value: 'creativo', label: 'Uno por creativo' }, { value: 'anuncio', label: 'Uno por anuncio' }, { value: 'uno', label: 'Todos juntos' }]} />
                        {!conjuntos.length && <p className="prd-vacio">Elegí anuncios a la izquierda.</p>}
                        {conjuntos.map((j) => (
                            <div key={j.key} className="prd-conj">
                                <Keyword valor={j.kw} onElegir={(v) => setKws((k) => ({ ...k, [j.key]: v }))} />
                                {cfg && (
                                    <div className="prd-arbol">
                                        <small>{nombreCampana(campana)}</small>
                                        <small className="n2">{nombreConjunto(j.kw, cfg)}</small>
                                        {j.ads.map((a) => <small key={a.id} className="n3">{nombreAnuncio(a)}</small>)}
                                    </div>
                                )}
                            </div>
                        ))}
                    </>
                )}
            </Panel>

            {destino === 'meta' && (
                <Panel className="prd-pub__col">
                    <h3>3 · Antes de publicar</h3>
                    <div className="prd-total"><b>{elegidos.length}</b><span>anuncios en {conjuntos.length} {conjuntos.length === 1 ? 'conjunto' : 'conjuntos'}{campana ? ` · ${campana.label}` : ''}</span></div>
                    {[...falta.map((f) => `Falta ${f}`), ...(sinVideo.length ? [`${sinVideo.length} sin video en Drive`] : [])].map((t) => (
                        <p key={t} className="prd-check is-mal"><AlertTriangle size={14} aria-hidden="true" />{t}</p>
                    ))}
                    {!falta.length && !sinVideo.length && elegidos.length > 0 && (
                        <p className="prd-check"><Check size={14} aria-hidden="true" />Todo listo. Los videos se suben solos desde Drive.</p>
                    )}
                    <p className="prd-nota">La segmentación detallada y los públicos excluidos se siguen cargando en el Administrador de anuncios.</p>
                    <div className="prd-pub__botones">
                        <Button icon={<Pause size={15} aria-hidden="true" />} disabled={!elegidos.length || falta.length > 0 || sinVideo.length > 0 || corriendo} onClick={() => salir(false)}>Crear en pausa</Button>
                        <Button variant="primary" icon={<Upload size={15} aria-hidden="true" />} disabled={!elegidos.length || falta.length > 0 || sinVideo.length > 0 || corriendo} onClick={() => salir(true)}>
                            Publicar {elegidos.length || ''}
                        </Button>
                    </div>
                    {progreso && (
                        <div className="prd-progreso" role="status">
                            <b>{progreso.error ? 'Se frenó' : progreso.fase === 'listo' ? 'Listo' : 'Publicando…'}</b>
                            {progreso.total ? <span>{progreso.hechos || 0} de {progreso.total} {progreso.fase === 'videos' ? 'videos' : 'anuncios'}</span> : null}
                            {progreso.texto && <small>{progreso.texto}</small>}
                            {progreso.error && <p className="prd-check is-mal">{progreso.error}</p>}
                        </div>
                    )}
                </Panel>
            )}
        </div>
    );
}
