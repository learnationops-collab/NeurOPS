// El broadcast paso a paso (ADR-W522), con el patrón de Estudiar de la Academia: a la izquierda la ruta de los seis
// pasos, cada uno con lo que ya se decidió, y a cuántos les llega; a la derecha una pregunta por pantalla.
// Sin `id` arranca en el nombre: «Siguiente» lo crea. Uno ya mandado abre en «Mandar», con cómo va.
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, ChevronLeft } from 'lucide-react';
import { Button, EmptyState, Skeleton, SkeletonBlock, toast } from '../../../components/standard';
import { CuentaAnimada } from '../broadcastTaller/PasoSumar';
import { QUIEN } from './Hub';
import { mensajeDe, plan, useBroadcastAbierto } from './useBroadcasts';
import PasoNombre from './PasoNombre';
import PasoQuien from './PasoQuien';
import PasoAfuera from './PasoAfuera';
import PasoMensaje from './PasoMensaje';
import PasoContesta from './PasoContesta';
import PasoMandar from './PasoMandar';

export const PASOS = [
    { key: 'nombre', t: 'Qué es', resumen: (b) => b?.nombre || 'Sin nombre' },
    { key: 'quien', t: 'A quién', resumen: (b) => `${b.audiencia.cargados} personas · ${b.cargas.length} ${b.cargas.length === 1 ? 'carga' : 'cargas'}` },
    { key: 'afuera', t: 'A quién no', resumen: (b) => `${b.audiencia.se_puede} les llega` },
    { key: 'mensaje', t: 'El mensaje', resumen: (b) => (b.plantillas.length ? b.plantillas.map((p) => p.nombre).join(' · ') : 'Sin plantilla') },
    { key: 'contesta', t: 'Quién contesta', resumen: (b) => `${QUIEN[b.contesta]} · ${b.flujo ? b.flujo.nombre : 'sin flujo'}` },
    { key: 'mandar', t: b0 => (b0?.mandado_en ? 'Cómo va' : 'Revisar y mandar'), resumen: (b) => (b.mandado_en ? `${b.total} en el lote` : 'Falta mandarlo') },
];

function inicial(b) {
    if (!b) return 'nombre';
    if (b.mandado_en) return 'mandar';
    if (!b.audiencia.cargados) return 'quien';
    if (!b.plantillas.length) return 'mensaje';
    return 'mandar';
}

function Ruta({ b, actual, onIr }) {
    const i = PASOS.findIndex((p) => p.key === actual);
    return (
        <nav className="bwz-ruta" aria-label="Pasos del broadcast">
            <span className="bwz-lbl">El broadcast en 6 pasos</span>
            {PASOS.map((p, j) => {
                const hecho = b && j !== i && (j < i || b.mandado_en);
                const titulo = typeof p.t === 'function' ? p.t(b) : p.t;
                return (
                    <button key={p.key} type="button" className="bwz-vs" data-actual={j === i || undefined} data-hecho={hecho || undefined}
                        aria-current={j === i ? 'step' : undefined} disabled={!b && j > 0} onClick={() => onIr(p.key)}>
                        <span className="bwz-vs-d">{hecho ? <Check aria-hidden="true" /> : j + 1}</span>
                        <span className="bwz-vs-t"><b>{titulo}</b><small>{b ? p.resumen(b) : j === 0 ? 'Empezá por acá' : '—'}</small></span>
                    </button>
                );
            })}
        </nav>
    );
}

function Mini({ b }) {
    if (!b) return null;
    const { dias, libres } = plan(b.audiencia.por_mandar, b.hoy);
    const hoy = dias[0] || 0;
    const tope = b.hoy.tope || 1;
    return (
        <div className="bwz-mini">
            <span className="bwz-lbl">A cuántos les llega</span>
            <span className="bwz-mini-n"><b><CuentaAnimada valor={b.audiencia.se_puede} /></b><span>personas</span></span>
            <span className="bwz-tope" role="img" aria-label={`El número ya usó ${b.hoy.usados} de ${tope} en 24 horas`}>
                <i style={{ width: `${Math.min(100, (b.hoy.usados / tope) * 100)}%` }} />
                <i style={{ width: `${Math.min(100, (hoy / tope) * 100)}%` }} />
            </span>
            <small>{b.audiencia.por_mandar
                ? <>Hoy salen <b>{hoy}</b>{dias.length > 1 ? `, el resto en ${dias.length - 1} día${dias.length > 2 ? 's' : ''} más` : ''}</>
                : <>Quedan <b>{libres}</b> de {tope} hoy</>}</small>
        </div>
    );
}

export default function Asistente({ id, onCreado, onSalir }) {
    const abierto = useBroadcastAbierto(id);
    const { b } = abierto;
    const reducir = useReducedMotion();
    const [paso, setPaso] = useState(null);
    const [dir, setDir] = useState(1);
    const [nombre, setNombre] = useState(null);
    const [ocupado, setOcupado] = useState(false);

    if (id && !b) {
        return abierto.error ? <EmptyState title={abierto.error} /> : (
            <Skeleton label="Abriendo el broadcast…" className="bwz-cargando">
                <SkeletonBlock width={300} height={420} radius={20} />
                <SkeletonBlock width="100%" height={420} radius={20} step={1} />
            </Skeleton>
        );
    }
    const actual = paso || inicial(b);
    const i = PASOS.findIndex((p) => p.key === actual);
    const ir = (key) => { setDir(PASOS.findIndex((p) => p.key === key) >= i ? 1 : -1); setPaso(key); };

    const escrito = (nombre ?? b?.nombre ?? '').trim();
    const siguiente = async () => {
        if (actual === 'nombre' && escrito !== (b?.nombre || '')) {
            setOcupado(true);
            try {
                if (!b) { await onCreado(escrito); return; }
                await abierto.guardar({ nombre: escrito });
            } catch (e) {
                toast(mensajeDe(e, 'No se pudo guardar el nombre'), 'error');
                return;
            } finally {
                setOcupado(false);
            }
        }
        ir(PASOS[i + 1].key);
    };
    const listo = actual === 'nombre' ? Boolean(escrito) : actual === 'quien' ? b.audiencia.cargados > 0 : true;
    const variantes = {
        entra: (d) => (reducir ? { opacity: 0 } : { opacity: 0, y: 14 * d, filter: 'blur(3px)' }),
        quieto: { opacity: 1, y: 0, filter: 'blur(0px)' },
        sale: (d) => (reducir ? { opacity: 0 } : { opacity: 0, y: -10 * d }),
    };
    const props = { b, abierto, ir };
    return (
        <div className="bwz-wz">
            <aside className="bwz-izq">
                <Ruta b={b} actual={actual} onIr={ir} />
                <Mini b={b} />
            </aside>
            <section className="bwz-panel">
                <AnimatePresence mode="wait" custom={dir} initial={false}>
                    <motion.div key={actual} className="bwz-paso" custom={dir} variants={variantes} initial="entra" animate="quieto" exit="sale"
                        transition={{ duration: 0.3, ease: [0.2, 0.9, 0.3, 1] }}>
                        <span className="bwz-kick"><span className="bwz-lbl">Paso {i + 1} de 6</span>
                            <span className="bwz-lbl bwz-lbl--ac">{typeof PASOS[i].t === 'function' ? PASOS[i].t(b) : PASOS[i].t}</span></span>
                        {actual === 'nombre' && <PasoNombre valor={nombre ?? b?.nombre ?? ''} onCambio={setNombre} onListo={siguiente} bloqueado={Boolean(b?.cargas.length)} />}
                        {actual === 'quien' && <PasoQuien {...props} />}
                        {actual === 'afuera' && <PasoAfuera {...props} />}
                        {actual === 'mensaje' && <PasoMensaje {...props} />}
                        {actual === 'contesta' && <PasoContesta {...props} />}
                        {actual === 'mandar' && <PasoMandar {...props} onSalir={onSalir} />}
                    </motion.div>
                </AnimatePresence>
                {actual !== 'mandar' && (
                    <footer className="bwz-pie">
                        <Button variant="ghost" icon={<ChevronLeft />} onClick={() => (i > 0 ? ir(PASOS[i - 1].key) : onSalir())}>
                            {i > 0 ? 'Volver' : 'Tus broadcasts'}
                        </Button>
                        <span className="bwz-pie-sp" />
                        {actual === 'quien' && !listo && <span className="bwz-pie-ayuda">Sumá al menos una fuente</span>}
                        <Button variant="primary" size="md" disabled={!listo || ocupado} onClick={siguiente}>
                            {actual === 'contesta' ? 'Revisar' : 'Siguiente'}<ArrowRight aria-hidden="true" />
                        </Button>
                    </footer>
                )}
            </section>
        </div>
    );
}
