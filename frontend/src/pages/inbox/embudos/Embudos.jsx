// Sección Embudos del Inbox (ADR-W204): reemplaza a Flujos y Guía. Desde ADR-W299 se ve como un lienzo por
// macroetapas: de la palabra clave a la llamada, con lo que manda el bot (el flujo elegido), lo que manda el setter
// (la Guía) y qué pasa si el lead no contesta (los seguimientos). La Guía y los seguimientos se editan en un
// borrador y se publican juntos; los flujos se guardan y publican en su editor, como siempre. «Flujos» muestra
// la lista de flujos del embudo para crearlos, pausarlos o clonarlos.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, FlaskConical, History, Maximize2, Minimize2, Plus, Settings2, UserCheck } from 'lucide-react';
import { Button, EmptyState, IconButton, Modal, ModalHeader, Segmented, Select, Skeleton, SkeletonPanel, Switch, toast } from '../../../components/standard';
import { inboxApi } from '../api';
import EditorFlujo from '../editor/EditorFlujo';
import EditorMensajes from '../flujos/EditorMensajes';
import Flujos from '../Flujos';
import HistorialGuia, { Proponer } from '../guia/HistorialGuia';
import QuienEsLead from '../guia/QuienEsLead';
import { useGuia } from '../guia/useGuia';
import '../guia/guia.css';
import AjustesEmbudo from './AjustesEmbudo';
import HistorialFlujo from './lienzo/HistorialFlujo';
import Inspector from './lienzo/Inspector';
import Lienzo from './lienzo/Lienzo';
import MenuVista from './lienzo/MenuVista';
import { armarModelo } from './lienzo/modelo';
import Revision from './lienzo/Revision';
import { useLienzo } from './lienzo/useLienzo';
import './lienzo/lienzo.css';
import Simulador from './Simulador';
import { SALIDAS, copia, nuevoId, useEmbudos, useGuiaDe } from './useEmbudos';
import './embudos.css';

const CLAVE = 'inbox-embudo';
const CLAVE_PANTALLA = 'inbox-embudos-pantalla';
const cuando = (iso) => (iso ? new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' }) : null);
const leer = (k = CLAVE) => { try { return window.localStorage.getItem(k); } catch { return null; } };
const guardar = (v, k = CLAVE) => { try { window.localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

/** Cada fase del embudo con su etapa, aunque la guía publicada no la traiga todavía. */
function completa(contenido, embudo) {
    const c = copia(contenido || {});
    c.quien = c.quien || {};
    c.etapas = c.etapas || {};
    [...embudo.fases, ...SALIDAS].forEach((f) => {
        const e = c.etapas[f.id] || {};
        c.etapas[f.id] = { nota: e.nota || '', pasos: e.pasos || [], seguimientos: e.seguimientos || [] };
    });
    return c;
}

export default function Embudos() {
    const { datos, error, cargar } = useEmbudos();
    const lista = datos?.embudos || [];
    const [slug, setSlug] = useState(() => leer() || 'conversion');
    const embudo = lista.find((e) => e.id === slug) || lista[0] || null;
    const puede = !!datos?.puede_editar;
    const [guia, fijar, recargar] = useGuiaDe(embudo);
    const guiaConversion = useGuia();
    const [borrador, setBorrador] = useState(null);
    const [base, setBase] = useState(null);
    const [sel, setSel] = useState(null);
    const [vista, setVista] = useState('lienzo');
    const [verGrupo, setVerGrupo] = useState(null);
    const [resaltar, setResaltar] = useState(() => new Set());
    const [abierto, setAbierto] = useState(null);
    const [textos, setTextos] = useState(null);
    const [editando, setEditando] = useState(false);
    const [modal, setModal] = useState(null);
    const [publicando, setPublicando] = useState(false);
    // Pantalla completa (como el mockup ADR-W299): tapa la cabecera y el dock; Esc la cierra.
    const [pantalla, setPantallaEstado] = useState(() => leer(CLAVE_PANTALLA) === '1');
    const setPantalla = useCallback((v) => { setPantallaEstado(v); guardar(v ? '1' : '0', CLAVE_PANTALLA); }, []);
    const enPantalla = pantalla && vista === 'lienzo' && !abierto && !textos;
    useEffect(() => {
        if (!enPantalla) return undefined;
        const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.ui-scrim')) setPantalla(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [enPantalla, setPantalla]);

    // Solo al cargar y al publicar otra versión: refrescar la misma no pisa lo que se está editando.
    const vigente = embudo && guia?.contenido && guia.embudo?.id === embudo.id ? `${embudo.id}:${guia.version?.id ?? 'inicial'}` : null;
    if (vigente !== null && vigente !== base) {
        setBase(vigente);
        setBorrador(completa(guia.contenido, embudo));
    }
    const listo = !!(embudo && borrador && base?.startsWith(`${embudo.id}:`));
    const publicado = useMemo(() => (listo ? completa(guia.contenido, embudo) : null), [listo, guia, embudo]);
    const fasesTodas = useMemo(() => (embudo ? [...embudo.fases, ...SALIDAS] : []), [embudo]);
    const lz = useLienzo(embudo);
    const faseBot = lz.actual ? (lz.actual.fase || embudo?.fases[0]?.id) : null;
    const modelo = useMemo(() => (listo ? armarModelo({ embudo, etapas: borrador.etapas, flujo: lz.flujo, faseBot }) : null),
        [listo, embudo, borrador, lz.flujo, faseBot]);
    const grupos = useMemo(() => (embudo?.grupos || []).map((g) => ({ ...g, fases: g.fases.map((id) => fasesTodas.find((f) => f.id === id)).filter(Boolean) })),
        [embudo, fasesTodas]);

    const sucias = useMemo(() => {
        if (!listo || !publicado) return new Set();
        const s = new Set(fasesTodas.map((f) => f.id).filter((f) => JSON.stringify(borrador.etapas[f]) !== JSON.stringify(publicado.etapas[f])));
        if (JSON.stringify(borrador.quien) !== JSON.stringify(publicado.quien)) s.add('quien');
        return s;
    }, [listo, borrador, publicado, fasesTodas]);

    const onEditando = useCallback((v) => setEditando(v), []);
    if (error) return <EmptyState>No se pudieron cargar los embudos.</EmptyState>;
    if (!embudo || !listo || !modelo) return <Skeleton label="Cargando los embudos…"><SkeletonPanel className="gu-esqueleto" rows={8} rowHeight={44} /></Skeleton>;

    const elegirEmbudo = (s) => {
        if (s === embudo.id) return;
        if (sucias.size) { toast('Publicá o descartá los cambios antes de cambiar de embudo', 'error'); return; }
        setSlug(s);
        guardar(s);
    };
    const publicar = async () => {
        setPublicando(true);
        try {
            const r = await inboxApi.publicarGuia(borrador, guia.version.id, null, embudo.conversion ? undefined : embudo.id);
            fijar({ ...guia, ...r });
            toast('Publicado: ya corre así');
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo publicar', 'error');
        } finally {
            setPublicando(false);
        }
    };
    const prender = async (v) => {
        try {
            await inboxApi.guardarEmbudo(embudo.id, { seguimientos_activos: v });
            toast(v ? 'Seguimientos prendidos: cuentan las conversaciones que empiecen desde ahora' : 'Seguimientos apagados');
            cargar();
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo cambiar', 'error');
        }
    };
    const setEtapa = (id, e) => setBorrador((b) => ({ ...b, etapas: { ...b.etapas, [id]: e } }));
    const deEmbudo = (f) => (f.embudo_id ?? null) === embudo.pk;
    const copiarA = (desde, dest) => {
        setEtapa(dest, { ...borrador.etapas[dest], seguimientos: borrador.etapas[desde].seguimientos.map((s) => ({ ...s, id: nuevoId() })) });
        toast(`Seguimientos copiados a ${fasesTodas.find((f) => f.id === dest)?.nombre}: publicá para que corran`);
    };
    // El setter abre lo publicado para proponer (ADR-W147); quien edita, el borrador.
    const abrirFlujo = async (nodo = null) => {
        if (!lz.actual) return;
        try {
            if (!puede) {
                const f = await inboxApi.paraProponer(lz.actual.id).catch(() => null);
                if (f) { setAbierto({ flujo: f, nodo, modo: 'proponer' }); return; }
            }
            setAbierto({ flujo: await inboxApi.flujo(lz.actual.id), nodo });
        } catch {
            toast('No se pudo abrir el flujo', 'error');
        }
    };
    const abrirPropuesta = async (pid) => {
        try {
            const d = await inboxApi.propuesta(pid);
            const revisar = puede && d.propuesta.estado === 'pendiente';
            setModal(null);
            setAbierto({ flujo: d.flujo, nodo: null, modo: revisar ? 'revisar' : undefined, propuesta: d.propuesta, soloVer: !revisar });
        } catch {
            toast('No se pudo abrir la propuesta', 'error');
        }
    };
    const volver = () => { setAbierto(null); setTextos(null); lz.cargarFlujo(); };
    if (textos) return <EditorMensajes id={textos} onVolver={volver} />;
    if (abierto) {
        return <EditorFlujo flujoInicial={abierto.flujo} nodoInicial={abierto.nodo} lectura={!puede || !!abierto.soloVer}
            modo={abierto.modo} propuesta={abierto.propuesta} onVolver={volver} />;
    }
    const elegirCaja = (id, modo = 'caja') => setSel(id ? { id, modo } : null);
    const v = guia.version;
    const publicada = v.id ? `Guía publicada el ${cuando(v.en)}${v.por ? ` por ${v.por}` : ''}` : 'Guía sin publicar todavía';
    const problemas = (lz.chequeos || []).flatMap((c) => c.problemas || []);
    const conError = problemas.some((p) => p.nivel === 'error');
    const pendientes = guia.propuestas_pendientes || 0;
    const lienzo = vista === 'lienzo';
    return (
        <div className={`em${editando ? ' em--flujo' : ''}${lienzo ? ' em--lienzo' : ''}${enPantalla ? ' em--pantalla' : ''}`}>
            <div className="em-barra">
                {enPantalla && <><b className="em-marca">Embudos</b><span className="em-sep" aria-hidden="true">/</span></>}
                <Segmented label="Embudo" value={embudo.id} onChange={elegirEmbudo}
                    options={lista.map((e) => ({ value: e.id, label: e.nombre, count: e.leads, props: { title: `${e.leads} leads escribieron en los últimos ${datos.dias_leads} días` } }))} />
                <Segmented label="Vista" value={vista} onChange={setVista} options={[{ value: 'lienzo', label: 'Lienzo' }, { value: 'flujos', label: 'Flujos' }]} />
                {vista === 'lienzo' && lz.flujos.length > 1 && (
                    <Select size="sm" label="Flujo del bot" value={String(lz.actual?.id ?? '')} onChange={(id) => { lz.elegir(Number(id)); setSel(null); }}
                        options={lz.flujos.map((f) => ({ value: String(f.id), label: f.nombre }))} />
                )}
                {vista === 'lienzo' && <MenuVista grupos={grupos} verGrupo={verGrupo} resaltar={resaltar} onVer={setVerGrupo} onResaltar={setResaltar} />}
                <span className="em-barra-der">
                    <label className="em-prender" data-tip="Seguimientos|Apagados, los automáticos no salen y a los setters no les llegan avisos. Al prenderlos solo cuentan las conversaciones que empiecen desde ese momento: las de antes no reciben nada.">
                        <Switch checked={embudo.seguimientos_activos} onChange={puede ? prender : undefined} label="Seguimientos" />
                        Seguimientos
                    </label>
                    <IconButton icon={<FlaskConical />} label="Simular una conversación" data-tip="Simular una conversación" onClick={() => setModal({ tipo: 'simular' })} />
                    <span className="em-ib">
                        <IconButton icon={<History />} label="Historial" data-tip={pendientes ? `Historial y propuestas|${pendientes} propuesta${pendientes > 1 ? 's' : ''} de la Guía pendiente${pendientes > 1 ? 's' : ''}` : 'Historial y propuestas'}
                            onClick={() => setModal(pendientes ? { tipo: 'historial', inicial: 'propuestas' } : { tipo: 'historialFlujo' })} />
                        {pendientes > 0 && <i className="em-nb">{pendientes}</i>}
                    </span>
                    {embudo.conversion && <IconButton icon={<UserCheck />} label="Quién es lead" data-tip="Quién es lead" onClick={() => setModal({ tipo: 'quien' })} />}
                    {puede && <IconButton icon={<Settings2 />} label="Ajustes del embudo" data-tip="Ajustes del embudo" onClick={() => setModal({ tipo: 'ajustes' })} />}
                    {puede && <IconButton icon={<Plus />} label="Embudo nuevo" data-tip="Embudo nuevo" onClick={() => setModal({ tipo: 'nuevo' })} />}
                    {lienzo && (
                        <IconButton icon={enPantalla ? <Minimize2 /> : <Maximize2 />} label={enPantalla ? 'Salir de pantalla completa' : 'Pantalla completa'}
                            data-tip={enPantalla ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa'} onClick={() => setPantalla(!enPantalla)} />
                    )}
                    <Button variant={sucias.size ? 'primary' : 'secondary'} className="em-publicar" onClick={() => setModal({ tipo: 'revision' })}
                        data-tip={`Revisar y publicar|${sucias.size ? `${sucias.size} etapa${sucias.size > 1 ? 's' : ''} con cambios. ` : ''}${problemas.length ? `${problemas.length} aviso${problemas.length > 1 ? 's' : ''} en el flujo. ` : ''}${publicada}.`}>
                        {problemas.length > 0 && <span className={`em-alerta${conError ? ' em-alerta--err' : ''}`}><AlertTriangle />{problemas.length}</span>}
                        Publicar
                    </Button>
                </span>
            </div>
            {!lienzo && <div className="em-estado">
                {embudo.descripcion && <span className="t-cap mut">{embudo.descripcion}</span>}
                <span className="t-cap mut">{publicada}</span>
                {guia.propuestas_pendientes > 0 && (
                    <Button variant="ghost" onClick={() => setModal({ tipo: 'historial', inicial: 'propuestas' })}>
                        {guia.propuestas_pendientes} propuesta{guia.propuestas_pendientes > 1 ? 's' : ''} de la Guía pendiente{guia.propuestas_pendientes > 1 ? 's' : ''}
                    </Button>
                )}
            </div>}
            {vista === 'flujos' ? (
                <div className="em-cuerpo em-cuerpo--uno"><div className="em-centro"><section className="em-bloque em-bloque--flujos">
                    <Flujos incrustado puedeEditar={puede} deLaFase={deEmbudo} ubicacion={{ embudo: embudo.id, fase: embudo.fases[0]?.id }} onEditando={onEditando} />
                </section></div></div>
            ) : (
                <div className={`lz-zona${sel ? ' lz-zona--insp' : ''}`}>
                    <Lienzo modelo={modelo} grupos={grupos} verGrupo={verGrupo} resaltar={resaltar} sel={sel?.id} onElegir={elegirCaja}
                        onVerGrupo={setVerGrupo} flujo={lz.flujo} palabras={lz.palabras} prueba={lz.prueba} prendidos={embudo.seguimientos_activos}
                        problemas={lz.problemas} flujosEmbudo={lz.flujos.length} onAgregarEtapa={puede ? () => setModal({ tipo: 'ajustes' }) : undefined} agenda={embudo.agenda} />
                    {sel && (
                        <Inspector sel={sel} modelo={modelo} embudo={embudo} borrador={borrador} publicado={publicado} guia={guia} puede={puede}
                            flujo={lz.flujo} campanas={lz.campanas} prueba={lz.prueba} onEtapa={setEtapa} onCopiar={copiarA}
                            onProponer={(f) => setModal({ tipo: 'proponer', etapa: f })} onAbrirFlujo={abrirFlujo}
                            onTextos={() => lz.actual && setTextos(lz.actual.id)} onCampanas={lz.cargarCampanas} onCerrar={() => setSel(null)} onRecargar={cargar} />
                    )}
                </div>
            )}
            {modal?.tipo === 'revision' && (
                <Revision flujo={lz.flujo} chequeos={lz.chequeos} sucias={sucias} nombre={modelo.nombre} publicando={publicando}
                    onPublicar={async () => { await publicar(); setModal(null); }} onDescartar={() => { setBorrador(copia(publicado)); setModal(null); }}
                    onIr={(nodo) => { setModal(null); setVerGrupo(null); setSel({ id: `n:${modelo.alias[nodo] || nodo}`, modo: 'caja' }); }}
                    onAbrirFlujo={() => { setModal(null); abrirFlujo(); }} onCerrar={() => setModal(null)} />
            )}
            {modal?.tipo === 'historialFlujo' && (
                <HistorialFlujo flujo={lz.flujo} onGuia={() => setModal({ tipo: 'historial' })} onPropuesta={abrirPropuesta} onCerrar={() => setModal(null)} />
            )}
            {modal?.tipo === 'simular' && (
                <Simulador embudo={embudo} embudos={lista} borrador={borrador} guiaConversion={guiaConversion} onCerrar={() => setModal(null)} />
            )}
            {modal?.tipo === 'proponer' && <Proponer etapa={modal.etapa} onCerrar={() => setModal(null)} />}
            {modal?.tipo === 'historial' && (
                <HistorialGuia puede={guia.puede_aprobar} embudo={embudo.conversion ? undefined : embudo.id} inicial={modal.inicial}
                    onCerrar={() => { setModal(null); recargar(); }} onRestaurada={(r) => fijar({ ...guia, ...r })} />
            )}
            {modal?.tipo === 'quien' && (
                <Modal onClose={() => setModal(null)} className="gu-modal gu-modal--ancho" labelledBy="em-quien-t">
                    <ModalHeader titleId="em-quien-t" title="Quién es lead" subtitle="Se publica con el resto de los cambios." onClose={() => setModal(null)} />
                    <div className="gu-modal-cuerpo">
                        <QuienEsLead quien={borrador.quien} puede={guia.puede_aprobar} onCambiar={(quien) => setBorrador({ ...borrador, quien })}
                            onProponer={() => setModal({ tipo: 'proponer' })} />
                    </div>
                </Modal>
            )}
            {(modal?.tipo === 'nuevo' || modal?.tipo === 'ajustes') && (
                <AjustesEmbudo embudo={modal.tipo === 'ajustes' ? embudo : null} onCerrar={() => setModal(null)}
                    onGuardado={(r) => { setModal(null); cargar(); if (modal.tipo === 'nuevo') { setSlug(r.id); guardar(r.id); } }} />
            )}
        </div>
    );
}
