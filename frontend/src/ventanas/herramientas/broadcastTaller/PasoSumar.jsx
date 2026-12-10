// Paso 2 del asistente (ADR-W475): «¿A quién querés agregar?». Tres fuentes, cada una se suma sola: un CSV
// (arrastrado o elegido), los que agendaron y no cerraron en uno o varios talleres, y los de una o varias etiquetas
// (desplegables con varias opciones). A la derecha, la audiencia crece con cada carga (cuenta animada y lo último sumado).
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { CalendarX, FileUp, Plus, Tags, Users } from 'lucide-react';
import api from '../../../services/api';
import { Button, Select, toast } from '../../../components/standard';
import { mensajeDe } from './useBroadcastTaller';

const DIA = new Intl.DateTimeFormat('es', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });

/** Un número que cuenta hasta su valor nuevo cada vez que cambia. */
export function CuentaAnimada({ valor }) {
    const reducir = useReducedMotion();
    const [visto, setVisto] = useState(valor);
    const desde = useRef(valor);
    useEffect(() => {
        if (reducir) { setVisto(valor); desde.current = valor; return undefined; }
        const ctrl = animate(desde.current, valor, {
            duration: 0.9, ease: [0.16, 1, 0.3, 1],
            onUpdate: (v) => setVisto(Math.round(v)),
            onComplete: () => { desde.current = valor; },
        });
        return () => { desde.current = valor; ctrl.stop(); };
    }, [valor, reducir]);
    return <>{visto.toLocaleString('es-AR')}</>;
}

function Fuente({ icono, titulo, children }) {
    return (
        <div className="bta-fuente">
            <span className="bta-fuente-ic" aria-hidden="true">{icono}</span>
            <b className="bta-fuente-t">{titulo}</b>
            <div className="bta-fuente-acc">{children}</div>
        </div>
    );
}

function SoltarCsv({ ocupado, onTexto }) {
    const input = useRef(null);
    const [encima, setEncima] = useState(false);
    const leer = (f) => f && f.text().then(onTexto);
    return (
        <button type="button" className="bta-drop" data-encima={encima || undefined} disabled={ocupado}
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)}
            onDrop={(e) => { e.preventDefault(); setEncima(false); leer(e.dataTransfer.files?.[0]); }}>
            <FileUp aria-hidden="true" />
            <span><b>Soltá el CSV acá</b><small>o tocá para elegirlo · teléfono y nombre</small></span>
            <input ref={input} type="file" accept=".csv,text/csv,text/plain" hidden
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; leer(f); }} />
        </button>
    );
}

/** Lo que trajo cada carga, la más nueva arriba: entra deslizando. */
function Cargas({ cargas }) {
    return (
        <ul className="bta-cargas" aria-live="polite">
            <AnimatePresence initial={false}>
                {cargas.map((c) => (
                    <motion.li key={c.id} layout initial={{ opacity: 0, y: -12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
                        <b>+{c.sumados}</b><span>{c.origen}</span>
                        {(c.ya_estaban > 0 || c.repetidos > 0 || c.invalidos > 0) && (
                            <small data-tip={`Ya estaban ${c.ya_estaban || 0} · repetidos ${c.repetidos || 0} · inválidos ${c.invalidos || 0}|No se suman dos veces`}>
                                {(c.ya_estaban || 0) + (c.repetidos || 0) + (c.invalidos || 0)} no
                            </small>
                        )}
                    </motion.li>
                ))}
            </AnimatePresence>
        </ul>
    );
}

export default function PasoSumar({ datos, tallerId }) {
    const { plan } = datos;
    const [talleres, setTalleres] = useState([]);
    const [etiquetas, setEtiquetas] = useState([]);
    const [elegidosT, setElegidosT] = useState([]);
    const [elegidasE, setElegidasE] = useState([]);
    const [ocupado, setOcupado] = useState(null);   // qué fuente está cargando
    const [cargas, setCargas] = useState([]);

    useEffect(() => {
        api.get('/whatsapp/talleres/lista').then((r) => {
            setTalleres((r.data.talleres || []).filter((e) => e.id !== tallerId && new Date(e.fecha) <= new Date()));
        }).catch(() => setTalleres([]));
        api.get('/whatsapp/talleres/etiquetas').then((r) => setEtiquetas(r.data.etiquetas || [])).catch(() => setEtiquetas([]));
    }, [tallerId]);

    const sumar = (fuente, cuerpo, origen) => {
        setOcupado(fuente);
        return datos.sumar(cuerpo)
            .then((r) => {
                setCargas((x) => [{ id: Date.now(), origen, ...r.carga }, ...x].slice(0, 6));
                if (fuente === 'talleres') setElegidosT([]);
                if (fuente === 'etiquetas') setElegidasE([]);
            })
            .catch((e) => toast(mensajeDe(e, 'No se pudieron sumar'), 'error'))
            .finally(() => setOcupado(null));
    };
    const propias = new Set([plan.etiqueta]);
    const opcionesE = etiquetas.filter((e) => !propias.has(e.nombre)).map((e) => ({ value: e.nombre, label: e.nombre, meta: e.n }));
    const opcionesT = talleres.map((t) => ({ value: String(t.id), label: t.nombre, meta: DIA.format(new Date(t.fecha)) }));
    // Cómo se nombra la carga en la lista de la derecha: hasta dos por su nombre, más, por la cantidad.
    const rotulo = (lista, unidad) => (lista.length <= 2 ? lista.join(' + ') : `${lista.length} ${unidad}`);

    return (
        <div className="bta-dos">
            <div className="bta-col">
                <h2 className="bta-titulo">¿A quién querés agregar?</h2>
                <Fuente icono={<FileUp />} titulo="Un CSV">
                    <SoltarCsv ocupado={Boolean(ocupado)} onTexto={(csv) => sumar('csv', { csv }, 'CSV')} />
                </Fuente>
                <Fuente icono={<CalendarX />} titulo="Agendaron y no cerraron">
                    <Select multiple label="Talleres" placeholder={opcionesT.length ? 'Elegí uno o varios talleres' : 'Sin talleres anteriores'}
                        value={elegidosT} onChange={setElegidosT} options={opcionesT} disabled={!opcionesT.length} />
                    <Button variant="primary" icon={<Plus />} disabled={!elegidosT.length || Boolean(ocupado)}
                        onClick={() => sumar('talleres', { no_cerraron: elegidosT.map(Number) },
                            `No cerraron · ${rotulo(opcionesT.filter((o) => elegidosT.includes(o.value)).map((o) => o.label), 'talleres')}`)}>
                        Sumar
                    </Button>
                </Fuente>
                <Fuente icono={<Tags />} titulo="Otras etiquetas">
                    <Select multiple label="Etiquetas" placeholder={opcionesE.length ? 'Elegí una o varias etiquetas' : 'Sin otras etiquetas'}
                        value={elegidasE} onChange={setElegidasE} options={opcionesE} disabled={!opcionesE.length} />
                    <Button variant="primary" icon={<Plus />} disabled={!elegidasE.length || Boolean(ocupado)}
                        onClick={() => sumar('etiquetas', { etiquetas: elegidasE }, rotulo(elegidasE, 'etiquetas'))}>
                        Sumar
                    </Button>
                </Fuente>
            </div>
            <aside className="bta-audiencia" aria-label="La audiencia">
                <span className="bta-audiencia-ic" data-latido={ocupado ? true : undefined}><Users aria-hidden="true" /></span>
                <b className="bta-grande"><CuentaAnimada valor={plan.audiencia.cargados} /></b>
                <span className="bta-audiencia-t">en «{plan.etiqueta}»</span>
                <Cargas cargas={cargas} />
            </aside>
        </div>
    );
}
