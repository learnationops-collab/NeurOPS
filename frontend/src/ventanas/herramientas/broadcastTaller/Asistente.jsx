// El asistente del broadcast de un taller (ADR-W475, «trituración de tareas»): una decisión por pantalla.
// Nombre de la audiencia → a quién sumar → a quién dejar afuera → el flujo. Sin pestañas ni historial: arriba,
// una barra fina de progreso (cada tramo se toca para volver) y «Volver», discreto; abajo, «Siguiente».
// Si la audiencia ya tiene gente cargada, abre directo en el flujo. Con `alFlujo` (Workshop › Broadcasts, ADR-W666),
// también sin gente: los que se anotan entran solos y lo que se viene a editar son los mensajes.
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import { Button, EmptyState, Skeleton, SkeletonBlock, toast } from '../../../components/standard';
import { useBroadcast } from '../broadcastWa/useBroadcast';
import Flujo from './Flujo';
import PasoDescartar from './PasoDescartar';
import PasoNombre from './PasoNombre';
import PasoSumar from './PasoSumar';
import { fechaCorta, mensajeDe, useBroadcastTaller } from './useBroadcastTaller';

const PASOS = [
    { key: 'nombre', tip: 'Nombre de la audiencia' },
    { key: 'sumar', tip: 'A quién sumar' },
    { key: 'descartar', tip: 'A quién dejar afuera' },
    { key: 'flujo', tip: 'El flujo de mensajes' },
];

function Cargando() {
    return (
        <Skeleton label="Cargando el broadcast del taller…" className="bta-cargando">
            <SkeletonBlock width="34%" height={34} />
            <SkeletonBlock width="56%" height={14} step={1} />
            <SkeletonBlock width="100%" height={260} radius={20} step={2} />
        </Skeleton>
    );
}

/** La barra de arriba: volver, el taller y el progreso. Un tramo ya alcanzado se toca para ir ahí. */
function Cabecera({ plan, paso, alcanzable, onIr, onVolver }) {
    const i = PASOS.findIndex((p) => p.key === paso);
    const programados = plan.pasos.filter((p) => p.estado === 'programado').length;
    return (
        <header className="bta-cab">
            <span className="bta-cab-izq">
                {onVolver && <Button variant="ghost" icon={<ChevronLeft />} onClick={onVolver}>Volver</Button>}
                <span className="bta-taller">
                    <b>{plan.taller.nombre}</b>
                    <small>{plan.taller.inicio_at ? fechaCorta(plan.taller.inicio_at) : 'Sin hora cargada'}</small>
                </span>
            </span>
            <nav className="bta-progreso" aria-label="Pasos del broadcast">
                {PASOS.map((p, j) => (
                    <button key={p.key} type="button" className="bta-tramo" data-hecho={j < i || undefined} data-actual={j === i || undefined}
                        aria-current={j === i ? 'step' : undefined} aria-label={p.tip} data-tip={p.tip}
                        disabled={!alcanzable(p.key)} onClick={() => onIr(p.key)}>
                        <i style={{ '--i': j }} />
                    </button>
                ))}
            </nav>
            <span className="bta-cab-der" data-tip={`${plan.audiencia.se_puede} personas para mandar|${programados} de ${plan.pasos.length} mensajes programados`}>
                <b>{plan.audiencia.se_puede}</b><small>personas</small>
            </span>
        </header>
    );
}

export default function Asistente({ tallerId, onOtro, alFlujo = false }) {
    const datos = useBroadcastTaller(tallerId);
    const wa = useBroadcast();
    const reducir = useReducedMotion();
    const { plan } = datos;
    const [paso, setPaso] = useState(null);
    const [dir, setDir] = useState(1);
    const [ocupado, setOcupado] = useState(false);
    const [nombre, setNombre] = useState(null);   // el nombre que se está escribiendo (se guarda con «Siguiente»)

    if (!plan) return datos.error ? <EmptyState title={datos.error} /> : <Cargando />;
    const conFlujo = plan.audiencia.cargados > 0 || (alFlujo && plan.pasos.length > 0);
    const actual = paso || (conFlujo ? 'flujo' : 'nombre');
    const i = PASOS.findIndex((p) => p.key === actual);
    const hayGente = plan.audiencia.cargados > 0;
    const alcanzable = (key) => key === 'nombre' || key === 'sumar' || hayGente || (key === 'flujo' && conFlujo);

    const ir = (key) => {
        setDir(PASOS.findIndex((p) => p.key === key) >= i ? 1 : -1);
        setPaso(key);
    };
    const volver = i > 0 ? () => ir(PASOS[i - 1].key) : onOtro;

    // «Siguiente» del primer paso guarda el nombre si cambió.
    const siguiente = async () => {
        if (actual === 'nombre') {
            const nuevo = (nombre ?? plan.etiqueta ?? '').trim();
            if (!nuevo) return;
            if (nuevo !== plan.etiqueta) {
                setOcupado(true);
                try {
                    await datos.guardar({ etiqueta: nuevo });
                } catch (e) {
                    toast(mensajeDe(e, 'No se pudo guardar el nombre'), 'error');
                    return;
                } finally {
                    setOcupado(false);
                }
            }
        }
        ir(PASOS[i + 1].key);
    };
    const listo = actual === 'nombre' ? Boolean((nombre ?? plan.etiqueta ?? '').trim()) : hayGente;
    const textoSiguiente = actual === 'descartar' ? 'Revisar el flujo' : 'Siguiente';

    const variantes = {
        entra: (d) => (reducir ? { opacity: 0 } : { opacity: 0, x: 48 * d }),
        quieto: { opacity: 1, x: 0 },
        sale: (d) => (reducir ? { opacity: 0 } : { opacity: 0, x: -32 * d }),
    };
    return (
        <div className="bta-app">
            <Cabecera plan={plan} paso={actual} alcanzable={alcanzable} onIr={ir} onVolver={volver} />
            <main className={`bta-escena bta-escena--${actual}`}>
                <AnimatePresence mode="wait" custom={dir} initial={false}>
                    <motion.section key={actual} className="bta-paso" custom={dir} variants={variantes}
                        initial="entra" animate="quieto" exit="sale" transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}>
                        {actual === 'nombre' && <PasoNombre plan={plan} valor={nombre ?? plan.etiqueta ?? ''} onCambio={setNombre} onListo={siguiente} />}
                        {actual === 'sumar' && <PasoSumar datos={datos} tallerId={tallerId} />}
                        {actual === 'descartar' && <PasoDescartar datos={datos} />}
                        {actual === 'flujo' && <Flujo key={plan.id} datos={datos} wa={wa} />}
                    </motion.section>
                </AnimatePresence>
            </main>
            {actual !== 'flujo' && (
                <footer className="bta-pie">
                    {actual === 'sumar' && !hayGente && <span className="bta-pie-ayuda">Sumá al menos una persona para seguir</span>}
                    <Button variant="primary" size="md" disabled={!listo || ocupado} onClick={siguiente}>
                        {textoSiguiente}<ArrowRight aria-hidden="true" />
                    </Button>
                </footer>
            )}
        </div>
    );
}
