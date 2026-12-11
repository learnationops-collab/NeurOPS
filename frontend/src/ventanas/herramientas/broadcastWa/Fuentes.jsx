// Las tres fuentes de la audiencia (ADR-W522): la Academia (activos o inactivos, con un filtro, actividad y
// programa, ADR-W529), una lista vieja
// (todos, los que contestaron o los que no) y un CSV. Cada una suma sola con su botón.
import { useMemo, useRef, useState } from 'react';
import { FileUp, GraduationCap, Plus, Search } from 'lucide-react';
import { Button, Chip, InputGroup, Segmented, Skeleton, SkeletonRow } from '../../../components/standard';

const FECHA = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' });
const fmt = (n) => (n ?? 0).toLocaleString('es-AR');
const COLORES = { activos: 'var(--ln-success, #1f9d6b)', inactivos: 'var(--ln-warning, #c98a14)' };

const FRANJAS = ['Activo', 'Se enfría', 'Rescate', 'Perdido', 'Sin actividad'];
const alternar = (lista, v) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

// Quiénes del grupo cumplen el filtro, las franjas y los programas elegidos (vacío = sin filtrar por eso).
function cumplen(personas, filtro, franjas, programas, sin) {
    return personas.filter((p) => p.f.includes(filtro)
        && (sin === 'franjas' || !franjas.length || franjas.includes(p.franja))
        && (sin === 'programas' || !programas.length || p.programas.some((x) => programas.includes(x))));
}

function FiltroMulti({ titulo, opciones, elegidas, color, onChange }) {
    return (
        <span className="bwz-acad-fil">
            <small>{titulo}</small>
            <span className="bwz-chips">
                {opciones.map(([v, n]) => (
                    <Chip key={v} as="button" color={color} subtle={!elegidas.includes(v)} aria-pressed={elegidas.includes(v)}
                        disabled={!n && !elegidas.includes(v)} onClick={() => onChange(alternar(elegidas, v))}>{v} · {fmt(n)}</Chip>
                ))}
            </span>
        </span>
    );
}

function GrupoAcademia({ clave, g, academiaOk, ocupado, onSumar }) {
    const [filtro, setFiltro] = useState('todos');
    const [franjas, setFranjas] = useState([]);
    const [programas, setProgramas] = useState([]);
    const personas = g.personas || [];
    const elegido = g.filtros.find((f) => f.clave === filtro) || g.filtros[0];
    const n = cumplen(personas, elegido.clave, franjas, programas).length;
    const porFranja = cumplen(personas, elegido.clave, franjas, programas, 'franjas');
    const porPrograma = cumplen(personas, elegido.clave, franjas, programas, 'programas');
    const nombres = [...new Set(personas.flatMap((p) => p.programas))].sort();
    const color = COLORES[clave];
    return (
        <div className="bwz-acad-g" style={{ '--c': color }}>
            <span className="bwz-acad-cab">
                <span className="bwz-ic"><GraduationCap aria-hidden="true" /></span>
                <b>{g.titulo}</b>
                <span className="bwz-n">{fmt(g.filtros[0].n)}</span>
            </span>
            <span className="bwz-chips">
                {g.filtros.map((f) => (
                    <Chip key={f.clave} as="button" color={color} subtle={f.clave !== elegido.clave} aria-pressed={f.clave === elegido.clave}
                        onClick={() => setFiltro(f.clave)}>{f.titulo} · {fmt(f.n)}</Chip>
                ))}
            </span>
            {academiaOk ? (
                <>
                    <FiltroMulti titulo="Actividad en la plataforma" color={color} elegidas={franjas} onChange={setFranjas}
                        opciones={FRANJAS.map((v) => [v, porFranja.filter((p) => p.franja === v).length])} />
                    {nombres.length > 0 && (
                        <FiltroMulti titulo={clave === 'activos' ? 'Programa' : 'Programa que tuvo'} color={color} elegidas={programas} onChange={setProgramas}
                            opciones={nombres.map((v) => [v, porPrograma.filter((p) => p.programas.includes(v)).length])} />
                    )}
                </>
            ) : <small className="bwz-hint">La Academia no respondió: por ahora no se puede filtrar por actividad ni programa.</small>}
            <Button icon={<Plus />} disabled={ocupado || !n}
                onClick={() => onSumar({ academia: clave, filtro: elegido.clave, franjas, programas })}>Sumar {fmt(n)}</Button>
        </div>
    );
}

export function FuenteAcademia({ grupos, academiaOk, ocupado, onSumar }) {
    if (grupos == null) {
        return <Skeleton label="Contando estudiantes…" className="bwz-zona"><SkeletonRow cells={['60%']} height={90} /><SkeletonRow cells={['60%']} height={90} step={1} /></Skeleton>;
    }
    return (
        <div className="bwz-zona">
            <span className="bwz-lbl">Con las suscripciones de Work · actividad y programa de la Academia, al momento</span>
            <div className="bwz-acad">
                {Object.entries(grupos).map(([clave, g]) => (
                    <GrupoAcademia key={clave} clave={clave} g={g} academiaOk={academiaOk} ocupado={ocupado} onSumar={onSumar} />
                ))}
            </div>
        </div>
    );
}

export function FuenteListas({ listas, ocupado, onSumar }) {
    const [buscar, setBuscar] = useState('');
    const [sel, setSel] = useState(null);
    const [modo, setModo] = useState('todos');
    const visibles = useMemo(() => (listas || []).filter((l) => l.nombre.toLowerCase().includes(buscar.trim().toLowerCase())), [listas, buscar]);
    if (listas == null) {
        return <Skeleton label="Cargando las listas viejas…" className="bwz-zona">{[0, 1, 2].map((k) => <SkeletonRow key={k} cells={['50%', '15%', '15%']} height={46} step={k} />)}</Skeleton>;
    }
    const elegida = listas.find((l) => l.clave === sel);
    const cuanto = elegida ? { todos: elegida.n, contestaron: elegida.contestaron, no: elegida.n - elegida.contestaron }[modo] : 0;
    return (
        <div className="bwz-zona">
            <span className="bwz-zona-cab">
                <span className="bwz-lbl">A quién le llegó un broadcast, un taller o un envío a mano</span>
                <InputGroup prefix={<Search aria-hidden="true" />} className="bwz-buscar">
                    <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar" aria-label="Buscar una lista" name="buscar-lista" autoComplete="off" />
                </InputGroup>
            </span>
            <div className="bwz-listas" role="listbox" aria-label="Listas viejas">
                {!visibles.length && <span className="bwz-hint">Nada con ese nombre.</span>}
                {visibles.map((l) => (
                    <button key={l.clave} type="button" role="option" aria-selected={sel === l.clave} className="bwz-lrow" onClick={() => setSel(l.clave)}>
                        <span className="bwz-lrow-t"><b>{l.nombre}</b><small>{l.tipo} · {FECHA.format(new Date(l.fecha))}</small></span>
                        <span className="bwz-num">{fmt(l.n)}<small>les llegó</small></span>
                        <span className="bwz-num">{fmt(l.contestaron)}<small>contestaron</small></span>
                    </button>
                ))}
            </div>
            {elegida && (
                <span className="bwz-zona-pie">
                    <Segmented size="sm" label="A quiénes de la lista" value={modo} onChange={setModo} options={[
                        { value: 'todos', label: 'Todos', count: elegida.n },
                        { value: 'contestaron', label: 'Contestaron', count: elegida.contestaron },
                        { value: 'no', label: 'No contestaron', count: elegida.n - elegida.contestaron },
                    ]} />
                    <Button variant="primary" icon={<Plus />} disabled={ocupado || !cuanto}
                        onClick={() => onSumar({ lista: elegida.clave, modo })}>Sumar {fmt(cuanto)}</Button>
                </span>
            )}
        </div>
    );
}

export function FuenteCsv({ ocupado, onSumar }) {
    const input = useRef(null);
    const [encima, setEncima] = useState(false);
    const leer = (f) => f && f.text().then((csv) => onSumar({ csv }));
    return (
        <div className="bwz-zona">
            <button type="button" className="bwz-drop" data-encima={encima || undefined} disabled={ocupado}
                onClick={() => input.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)}
                onDrop={(e) => { e.preventDefault(); setEncima(false); leer(e.dataTransfer.files?.[0]); }}>
                <FileUp aria-hidden="true" />
                <span><b>Soltá el CSV acá</b><small>o tocá para elegirlo</small></span>
                <input ref={input} type="file" accept=".csv,text/csv,text/plain" hidden
                    onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; leer(f); }} />
            </button>
            <small className="bwz-hint">Columnas: teléfono (obligatoria) y nombre. Se reconocen aunque se llamen distinto; sin encabezado, la primera es el teléfono.</small>
        </div>
    );
}
