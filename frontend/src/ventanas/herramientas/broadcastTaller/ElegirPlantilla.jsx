// Elegir la plantilla de un paso (ADR-W475): una hoja sobre el flujo con las plantillas de Meta como le llegan a la
// persona, filtradas por etiqueta («Workshop» primero). Cada una se usa, se duplica en una nueva o se re-etiqueta
// (las etiquetas son de Work: las pone el sistema la primera vez y el equipo las corrige). «Nueva» abre el
// formulario de Meta; la nueva queda etiquetada con el filtro elegido y se puede usar cuando Meta la aprueba.
import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronLeft, CopyPlus, Plus, Search, Tags, X } from 'lucide-react';
import { Button, Chip, EmptyState, IconButton, InputGroup, Select, toast } from '../../../components/standard';
import { Vista } from '../broadcastWa/Mandar';
import PlantillaNueva from '../broadcastWa/PlantillaNueva';
import { ESTADOS_META } from '../broadcastWa/Plantillas';

const TODAS = '__todas__';
const WORKSHOP = 'Workshop';

/** Sus etiquetas: el desplegable de varias (las que ya existen) y una nueva escrita a mano. */
function Etiquetas({ nombre, actuales, catalogo, wa }) {
    const [nueva, setNueva] = useState(null);
    const poner = (lista) => wa.etiquetar(nombre, lista).catch((e) => toast(wa.mensaje(e, 'No se pudieron guardar las etiquetas'), 'error'));
    const opciones = [...new Set([...catalogo, ...actuales])].map((e) => ({ value: e, label: e }));
    if (nueva != null) {
        return (
            <form className="bta-pl-nueva-et" onSubmit={(e) => { e.preventDefault(); if (nueva.trim()) poner([...actuales, nueva.trim()]); setNueva(null); }}>
                <InputGroup prefix={<Tags aria-hidden="true" />}>
                    <input autoFocus value={nueva} maxLength={60} aria-label="Etiqueta nueva" placeholder="Etiqueta nueva"
                        onChange={(e) => setNueva(e.target.value)} onBlur={() => !nueva.trim() && setNueva(null)} />
                </InputGroup>
                <IconButton size="sm" type="submit" icon={<Check />} label="Poner etiqueta" />
            </form>
        );
    }
    return (
        <span className="bta-pl-et">
            <Select multiple size="sm" label={`Etiquetas de ${nombre}`} placeholder="Sin etiqueta" value={actuales} options={opciones} onChange={poner} />
            <IconButton size="sm" icon={<Plus />} label="Etiqueta nueva" data-tip="Etiqueta nueva" onClick={() => setNueva('')} />
        </span>
    );
}

function Tarjeta({ p, i, actual, etiquetas, catalogo, wa, onUsar, onDuplicar }) {
    const reducir = useReducedMotion();
    const estado = ESTADOS_META[p.status] || { label: p.status, color: 'var(--ln-text-faint, #8a8ea0)' };
    const aprobada = p.status === 'APPROVED';
    return (
        <motion.article className="bta-pl" data-actual={actual || undefined} layout={!reducir}
            initial={reducir ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: reducir ? 0 : Math.min(i, 8) * 0.04, ease: [0.16, 1, 0.3, 1] }}>
            <header className="bta-pl-cab">
                <b title={p.name}>{p.name}</b>
                {!aprobada && <Chip subtle color={estado.color}>{estado.label}</Chip>}
                {actual && <Chip subtle color="var(--ln-success, #1f9d6b)" icon={<Check size={12} />}>En este paso</Chip>}
            </header>
            <Vista plantilla={p} />
            <Etiquetas nombre={p.name} actuales={etiquetas} catalogo={catalogo} wa={wa} />
            <footer className="bta-pl-pie">
                <IconButton size="sm" icon={<CopyPlus />} label="Nueva a partir de esta" data-tip="Nueva a partir de esta|Copia el texto y los botones" onClick={onDuplicar} />
                <Button variant={aprobada && !actual ? 'primary' : 'secondary'} disabled={!aprobada || actual}
                    data-tip={aprobada ? undefined : 'Todavía no se puede usar|Meta tiene que aprobarla'} onClick={onUsar}>
                    {actual ? 'Elegida' : 'Usar esta'}
                </Button>
            </footer>
        </motion.article>
    );
}

export default function ElegirPlantilla({ wa, actual, inicio = 'lista', onUsar, onCerrar }) {
    const reducir = useReducedMotion();
    const todas = wa.todas;
    const etiquetas = wa.etiquetas || {};
    const catalogo = wa.catalogo || [];
    const hayWorkshop = Object.values(etiquetas).some((l) => l.includes(WORKSHOP));
    const [filtro, setFiltro] = useState(hayWorkshop ? WORKSHOP : TODAS);
    const [buscar, setBuscar] = useState('');
    // `nueva`: null = la lista; { base } = el formulario (base null = desde cero, o la plantilla a duplicar).
    const [nueva, setNueva] = useState(inicio === 'nueva' ? { base: todas?.find((p) => p.name === actual) || null } : null);
    useEffect(() => {
        const esc = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (nueva) setNueva(null); else onCerrar(); } };
        document.addEventListener('keydown', esc, true);
        return () => document.removeEventListener('keydown', esc, true);
    }, [nueva, onCerrar]);

    const lista = useMemo(() => (todas || [])
        .filter((p) => p.status !== 'REJECTED' && p.status !== 'DISABLED')
        .filter((p) => filtro === TODAS || (etiquetas[p.name] || []).includes(filtro))
        .filter((p) => !buscar.trim() || p.name.includes(buscar.trim().toLowerCase().replace(/\s+/g, '_')))
        // La del paso primero; después las aprobadas.
        .sort((a, b) => (b.name === actual) - (a.name === actual) || (b.status === 'APPROVED') - (a.status === 'APPROVED')),
    [todas, filtro, buscar, etiquetas, actual]);
    const filtros = [{ value: TODAS, label: 'Todas' }, ...catalogo.map((e) => ({ value: e, label: e }))];
    const creada = (nombre) => {
        if (filtro !== TODAS) wa.etiquetar(nombre, [filtro]).catch(() => {});
        toast(`${nombre} fue a revisión de Meta: cuando la aprueben, la elegís acá`);
        setNueva(null);
    };

    return (
        <motion.div className="bta-hoja" role="dialog" aria-modal="true" aria-label="Elegir la plantilla del paso"
            initial={reducir ? { opacity: 0 } : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}>
            <header className="bta-hoja-cab">
                {nueva
                    ? <Button variant="ghost" icon={<ChevronLeft />} onClick={() => setNueva(null)}>Plantillas</Button>
                    : <h2 className="bta-titulo bta-titulo--chico">¿Usás una o hacés una nueva?</h2>}
                <span className="bta-hoja-acc">
                    {!nueva && <Button variant="primary" icon={<Plus />} onClick={() => setNueva({ base: null })}>Nueva plantilla</Button>}
                    <IconButton icon={<X />} label="Cerrar" onClick={onCerrar} />
                </span>
            </header>
            {nueva ? (
                <div className="bta-hoja-cuerpo bta-hoja-cuerpo--form">
                    <PlantillaNueva key={nueva.base?.name || 'nueva'} base={nueva.base} datos={wa} onLista={() => setNueva(null)} onCreada={creada} />
                </div>
            ) : (
                <>
                    <div className="bta-hoja-filtros">
                        <Select size="sm" label="Etiqueta" value={filtro} onChange={setFiltro} options={filtros} />
                        <InputGroup prefix={<Search aria-hidden="true" />} className="bta-buscar">
                            <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre" aria-label="Buscar plantilla"
                                name="buscar-plantilla" autoComplete="off" spellCheck={false} />
                        </InputGroup>
                    </div>
                    <div className="bta-hoja-cuerpo">
                        {todas == null ? <EmptyState title="Trayendo las plantillas de Meta…" />
                            : !lista.length ? (
                                <EmptyState title={filtro === TODAS ? 'Ninguna plantilla con ese nombre' : `Ninguna con «${filtro}»`}
                                    action={<Button icon={<Plus />} onClick={() => setNueva({ base: null })}>Nueva plantilla</Button>}>
                                    {filtro === TODAS ? null : 'Probá con «Todas» o poné la etiqueta en una plantilla.'}
                                </EmptyState>
                            ) : (
                                <div className="bta-pls">
                                    {lista.map((p, i) => (
                                        <Tarjeta key={`${p.name}|${p.language}`} p={p} i={i} actual={p.name === actual} etiquetas={etiquetas[p.name] || []}
                                            catalogo={catalogo} wa={wa} onUsar={() => onUsar(p)} onDuplicar={() => setNueva({ base: p })} />
                                    ))}
                                </div>
                            )}
                    </div>
                </>
            )}
        </motion.div>
    );
}
