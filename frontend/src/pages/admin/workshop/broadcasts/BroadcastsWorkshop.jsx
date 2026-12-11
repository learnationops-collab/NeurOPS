import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, Link2, Megaphone } from 'lucide-react';
import api from '../../../../services/api';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { Button, Chip, EmptyState, IconButton, Skeleton, SkeletonPanel } from '../../../../components/standard';
import { PanelCab } from '../../../comercial/components/Shared';
import { abrirVentana } from '../../../../ventanas/ventanasStore';
import { embudo, partesDe } from '../../../../ventanas/herramientas/broadcastWa/useBroadcast';
import { Numeros } from '../../../../ventanas/herramientas/broadcastWa/Historial';
import { ESTADOS } from '../../../../ventanas/herramientas/broadcastTaller/Nodos';
import { cuandoEnPalabras } from '../../../../ventanas/herramientas/broadcastTaller/useBroadcastTaller';
import '../../../../ventanas/herramientas/broadcastWa/broadcast.css';
import './broadcasts.css';

/**
 * Marketing › Workshop › Broadcasts (ADR-W526): leer lo que se mandó a cada taller sin pasar por el asistente paso a
 * paso del broadcast (ADR-W475). A la izquierda, los talleres con broadcast de los últimos 6 meses; a la derecha, los
 * mensajes del elegido en orden, con el texto como llegó, cuándo salió, a quién y cómo le fue. Cada mensaje abre
 * sus números (los mismos del historial de «Broadcast de WhatsApp»). Editar sigue en la herramienta del taller.
 */

const DIA = new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const HORA = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' });
const MOMENTO = new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const sinPunto = (t) => t.replace(/\./g, '');
const diaDe = (t) => sinPunto(DIA.format(new Date(t.fecha)));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const ROTULO = { nombre: 'Nombre', hora: 'Hora', fecha: 'Día', meet: 'Meet', grupo: 'Grupo' };
const A_QUIEN = { todos: 'A todos', no_respondieron: 'A los que no respondieron', tocaron: 'A los que tocaron', etiqueta: 'Con la etiqueta' };

/** El texto de la plantilla con sus {{n}} puestos: el valor del taller o, si es de cada persona, su rótulo. */
function trozos(texto, parametros, variables) {
    return texto.split(/(\{\{\d+\}\})/g).filter(Boolean).map((t) => {
        const m = t.match(/^\{\{(\d+)\}\}$/);
        if (!m) return t;
        const p = parametros[Number(m[1]) - 1];
        if (p && typeof p === 'object') return p.fijo || '';
        if (p && p !== 'nombre' && variables?.[p]) return variables[p];
        return { variable: ROTULO[p] || `{{${m[1]}}}` };
    });
}

/** Lo que mostró el mensaje: texto (con las variables marcadas) y botones. */
function contenidoDe(paso, plantillas, variables) {
    if (paso.tipo === 'mensaje') {
        const m = paso.mensaje || {};
        return { texto: [m.texto || ''], botones: (m.botones || []).map((b) => b.titulo).filter(Boolean), link: m.url ? (m.titulo || 'Abrir') : null };
    }
    const plantilla = plantillas?.find((p) => p.name === paso.plantilla);
    if (!plantilla) return { texto: [], botones: [], falta: Boolean(plantillas) };
    const { cuerpo, botones } = partesDe(plantilla);
    return { texto: trozos(cuerpo, paso.parametros || [], variables), botones };
}

/** Lo que salió de un taller, sumando sus mensajes. */
function totales(taller) {
    const salieron = taller.pasos.filter((p) => p.lote);
    const suma = { enviados: 0, entregados: 0, leidos: 0, respondieron: 0 };
    salieron.forEach((p) => {
        const e = embudo(p.por_estado);
        Object.keys(suma).forEach((k) => { suma[k] += e[k]; });
    });
    return { ...suma, salieron: salieron.length, pasos: taller.pasos.length };
}

function Fila({ taller, elegido, i, onElegir }) {
    const t = totales(taller);
    const hora = taller.inicio_at ? HORA.format(new Date(taller.inicio_at)) : null;
    return (
        <li style={{ '--i': Math.min(i, 10) }}>
            <button type="button" className="wbc-fila" aria-pressed={elegido} onClick={onElegir}>
                <span className="wbc-fila-cab">
                    <b>{diaDe(taller)}</b>
                    {hora && <span className="wbc-fila-hora">{hora}</span>}
                    <span className="wbc-fila-cifra" data-tip={t.enviados ? `${t.enviados} envíos|${pct(t.respondieron, t.entregados)}% contestó` : 'Todavía no salió nada'}>
                        {t.enviados || '—'}
                    </span>
                </span>
                <span className="wbc-puntos" aria-label={`${t.salieron} de ${t.pasos} mensajes salieron`}>
                    {taller.pasos.map((p) => <i key={p.id} data-estado={p.estado} />)}
                </span>
            </button>
        </li>
    );
}

function Barra({ rotulo, valor, base, color }) {
    const p = pct(valor, base);
    return (
        <span className="wbc-barra" style={{ '--c': color }} data-tip={`${valor} de ${base}`}>
            <span className="wbc-barra-t"><small>{rotulo}</small><b>{base ? `${p}%` : '—'}</b></span>
            <span className="wbc-barra-riel"><i style={{ width: `${p}%` }} /></span>
        </span>
    );
}

function Mensaje({ paso, i, taller, plantillas }) {
    const reducir = useReducedMotion();
    const [abierto, setAbierto] = useState(false);
    const estado = ESTADOS[paso.estado] || ESTADOS.borrador;
    const e = paso.lote ? embudo(paso.por_estado) : null;
    const c = contenidoDe(paso, plantillas, taller.variables);
    const cuando = paso.lanzado_en || paso.momento;
    // `Numeros` pide los números con `datos.numeros(lote)`: acá, los del paso.
    const datos = useMemo(() => ({ numeros: () => api.get(`/whatsapp/talleres/${taller.id}/pasos/${paso.id}`).then((r) => r.data.numeros) }), [taller.id, paso.id]);
    const total = e ? Object.values(paso.por_estado || {}).reduce((a, b) => a + b, 0) : 0;
    return (
        <motion.li className="wbc-msj" data-estado={paso.estado}
            initial={reducir ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: Math.min(i, 8) * 0.05, ease: [0.22, 0.7, 0.2, 1] }}>
            <span className="wbc-msj-punto" style={{ '--c': estado.color }} aria-hidden="true" />
            <div className="wbc-msj-cab">
                <span className="wbc-msj-cuando">
                    <b>{cuando ? sinPunto(MOMENTO.format(new Date(cuando))) : cuandoEnPalabras(paso)}</b>
                    <small>{cuandoEnPalabras(paso)}</small>
                </span>
                <Chip subtle color={estado.color}>{estado.label}</Chip>
            </div>
            <div className="wbc-msj-cuerpo">
                <div className="wbc-burbuja">
                    <span className="wbc-burbuja-nom">{paso.nombre || paso.plantilla || 'Mensaje'}</span>
                    {c.texto.length > 0 ? (
                        <p>{c.texto.map((t, k) => (typeof t === 'string' ? t : <mark key={k} className="wbc-var">{t.variable}</mark>))}</p>
                    ) : (
                        <p className="wbc-burbuja-falta">{c.falta ? `La plantilla «${paso.plantilla}» ya no está en Meta` : 'Cargando el texto…'}</p>
                    )}
                    {(c.botones.length > 0 || c.link) && (
                        <span className="wbc-botones">
                            {c.link && <span><Link2 aria-hidden="true" />{c.link}</span>}
                            {c.botones.map((b) => <span key={b}>{b}</span>)}
                        </span>
                    )}
                </div>
                <div className="wbc-msj-lado">
                    <span className="wbc-aquien">{A_QUIEN[paso.a_quien] || paso.a_quien}{paso.valor ? ` «${paso.valor}»` : ''}</span>
                    {e ? (
                        <>
                            <span className="wbc-enviados"><b>{e.enviados}</b><small>envíos</small></span>
                            <Barra rotulo="Leyó" valor={e.leidos} base={e.entregados} color="var(--ln-info, #3b7dd8)" />
                            <Barra rotulo="Contestó" valor={e.respondieron} base={e.entregados} color="#7D63E6" />
                            {(e.fallaron > 0 || e.pendientes > 0) && (
                                <small className="wbc-nota">
                                    {e.fallaron > 0 && `${e.fallaron} fallaron`}{e.fallaron > 0 && e.pendientes > 0 && ' · '}{e.pendientes > 0 && `${e.pendientes} en cola`}
                                </small>
                            )}
                            <Button variant="ghost" size="sm" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}
                                icon={<ChevronDown className="wbc-gira" data-abierto={abierto || undefined} aria-hidden="true" />}>
                                Números
                            </Button>
                        </>
                    ) : (
                        <small className="wbc-nota">{paso.estado === 'programado' ? 'Todavía no salió' : 'No salió'}</small>
                    )}
                </div>
            </div>
            {abierto && e && (
                <div className="wbc-numeros">
                    <Numeros lote={{ lote: paso.lote, total, creado_en: paso.lanzado_en || taller.fecha }} datos={datos} />
                </div>
            )}
        </motion.li>
    );
}

function Detalle({ taller, plantillas }) {
    const t = totales(taller);
    const hora = taller.inicio_at ? HORA.format(new Date(taller.inicio_at)) : '';
    return (
        <section className="panel wp-panel wbc-detalle" aria-label={`Broadcast de ${taller.nombre}`}>
            <PanelCab titulo={`${diaDe(taller)}${hora ? ` · ${hora}` : ''}`}
                tip={`${taller.nombre}${taller.etiqueta ? ` · audiencia «${taller.etiqueta}»` : ''}. Para cambiar mensajes o sumar gente, abrí el broadcast.`}>
                <IconButton size="sm" icon={<Megaphone aria-hidden="true" />} label={`Abrir el broadcast de ${taller.nombre}`} data-tip="Abrir el broadcast"
                    onClick={() => abrirVentana('broadcast-taller', { tallerId: taller.id })} />
            </PanelCab>
            <div className="wbc-kpis">
                <span><b>{t.salieron}<small>/{t.pasos}</small></b><small>mensajes salieron</small></span>
                <span><b>{t.enviados}</b><small>envíos</small></span>
                <span><b>{t.entregados ? `${pct(t.leidos, t.entregados)}%` : '—'}</b><small>leyó</small></span>
                <span><b>{t.entregados ? `${pct(t.respondieron, t.entregados)}%` : '—'}</b><small>contestó</small></span>
            </div>
            <ol className="wbc-msjs" key={taller.id}>
                {taller.pasos.map((p, i) => <Mensaje key={p.id} paso={p} i={i} taller={taller} plantillas={plantillas} />)}
            </ol>
        </section>
    );
}

const BroadcastsWorkshop = ({ version = 0 }) => {
    const { datos, error } = useDatosCacheados('ws:broadcasts',
        (signal) => api.get('/whatsapp/talleres/historial', { signal }).then((r) => r.data.talleres), { version });
    const [plantillas, setPlantillas] = useState(null);
    const [elegido, setElegido] = useState(null);
    useEffect(() => {
        api.get('/whatsapp/plantillas').then((r) => setPlantillas(r.data.plantillas || [])).catch(() => setPlantillas([]));
    }, []);

    if (error && !datos) {
        return <EmptyState icon={<Megaphone />} title="No se pudieron cargar los broadcasts">Revisá la conexión y volvé a intentar.</EmptyState>;
    }
    if (!datos) {
        return (
            <div className="wbc">
                <Skeleton label="Cargando los broadcasts…"><SkeletonPanel className="panel wp-panel" rows={6} rowHeight={52} /></Skeleton>
                <Skeleton label="Cargando los mensajes…"><SkeletonPanel className="panel wp-panel" rows={3} rowHeight={150} /></Skeleton>
            </div>
        );
    }
    if (!datos.length) {
        return <EmptyState icon={<Megaphone />} title="Todavía no hay broadcasts de talleres">Cuando un taller tenga mensajes, aparecen acá.</EmptyState>;
    }
    // De entrada, el último taller que ya mandó algo (el de mañana suele estar recién programado).
    const actual = datos.find((t) => t.id === elegido) || datos.find((t) => t.pasos.some((p) => p.lote)) || datos[0];
    return (
        <div className="wbc">
            <nav className="panel wp-panel wbc-lista" aria-label="Talleres con broadcast">
                <PanelCab titulo="Talleres" tip="Los de los últimos 6 meses con broadcast. Cada punto es un mensaje: verde salió, azul programado, gris desactivado." />
                <ol>
                    {datos.map((t, i) => <Fila key={t.id} taller={t} i={i} elegido={t.id === actual.id} onElegir={() => setElegido(t.id)} />)}
                </ol>
            </nav>
            <Detalle taller={actual} plantillas={plantillas} />
        </div>
    );
};

export default BroadcastsWorkshop;
