// Segmentación: las reglas agrupadas por la estrategia a la que mandan. Si dos chocan (un mismo lead cumple las dos), se
// dice con cuál y se corrige ahí; sin choques, el orden no importa. Lo que no cumple ninguna va a «Todo lo demás».
// «Simular» muestra a dónde va un lead según sus respuestas. Sin segmentación, cada link va a la persona de su evento.

import { useMemo, useRef, useState } from 'react';
import { almacen } from '../../data/hooks';
import { conOpciones } from '../../core/catalogos';
import { MAX_REGLAS, choquesDe, corregirChoque, corregirTodos } from '../../core/choques';
import { buscar, nombreGrupo } from '../../core/datos';
import { preguntasRuteo, reglasRotas, revisarSegmentacion } from '../../core/formulario';
import { uid } from '../../core/util';
import { Humo, HUMO_MARCA, Icono } from '../../ui/base';
import { toast } from '../../ui/toast';
import { gruposDeReglas, mutarForm, nombreCorto, nombreRegla, setFormUi, useEnfocar } from './comun';
import Regla from './Regla';
import { Destino } from './ReglaEditor';
import RuteoSimulador from './RuteoSimulador';
import RuteoSinSegmentacion from './RuteoSinSegmentacion';
import { Button, Segmented, Switch } from '../../../../components/standard';
import './ruteo.css';

const AYUDA_RUTEO = 'El lead va a la estrategia de la regla que cumple. En cada pregunta alcanza cualquiera de las respuestas de la regla. Si cumple dos, chocan: tocá a dónde tiene que ir.';
const cuantas = (n) => n + (n === 1 ? ' regla' : ' reglas');

const Letra = ({ g }) => <span className="sgr-letra" aria-hidden="true">{g.letra || <Icono n={g.icono || 'users'} s={15} />}</span>;

// Cuántos choques hay y cómo salir de ellos.
function Resumen({ n, onTodos, onVer }) {
    if (!n) return <p className="sgr-ok" role="status"><Icono n="check" s={16} />Cada combinación de respuestas tiene un solo destino.</p>;
    return (
        <div className="sgr-resumen" role="status">
            <span className="sgr-resumen-n num">{n}</span>
            <p><b>{n === 1 ? 'choque entre reglas' : 'choques entre reglas'}</b><span>Hay leads que cumplen dos a la vez.</span></p>
            <Button data-nav="" onClick={onVer}>Ver uno por uno</Button>
            <Button variant="primary" onClick={onTodos} title="Cada lead sigue yendo a donde va hoy">Corregir todos</Button>
        </div>
    );
}

export default function Ruteo({ f, d, modo, msel }) {
    const raiz = useRef(null), enfocar = useEnfocar(raiz);
    const [solo, setSolo] = useState('');          // el grupo elegido arriba ('' = todos)
    const [abierta, setAbierta] = useState(null);  // id de la regla en edición
    const [aca, setAca] = useState({ id: null, n: 0 }); // a cuál se saltó
    const qs = preguntasRuteo(f).filter(q => conOpciones(q.tipo) && q.opciones.some(o => o.texto.trim()));
    const grupos = gruposDeReglas(f, d);
    const { choques, nunca } = useMemo(() => choquesDe(f), [f]);
    const avisos = useMemo(() => revisarSegmentacion(f, (id) => nombreGrupo(d, id)), [f, d]);
    const rotas = reglasRotas(f), resto = buscar(d, 'grupos', f.resto);
    const elegido = grupos.some(g => g.k === solo) ? solo : '';
    const grupoDe = (i) => grupos.find(g => g.reglas.includes(i));

    const ir = (i) => { if (elegido && grupoDe(i).k !== elegido) setSolo(''); setAca(x => ({ id: f.reglas[i].id, n: x.n + 1 })); };
    const verOtro = () => { const orden = grupos.flatMap(g => g.reglas).filter(i => choques.some(c => c.b === i)), k = orden.findIndex(i => f.reglas[i].id === aca.id); ir(orden[(k + 1) % orden.length]); };
    const poner = (reglas, txt) => {
        if (reglas.length > MAX_REGLAS) { toast('No se puede: quedarían más de ' + MAX_REGLAS + ' reglas.', 'error'); return; }
        const antes = f.reglas;
        almacen.editar('formularios', f.id, { reglas });
        toast(txt, 'ok', { txt: 'Deshacer', fn: () => almacen.editar('formularios', f.id, { reglas: antes }) });
    };
    const gana = (g, p) => {
        const reglas = corregirChoque(f, g, p), n = reglas.length - f.reglas.length + 1, nom = nombreRegla(grupos, p);
        poner(reglas, n < 1 ? nom + ' se eliminó: no le quedaban casos' : n > 1 ? nom + ' quedó en ' + n + ' reglas' : 'Corregido');
    };
    const agregar = (g) => {
        if (f.reglas.length >= MAX_REGLAS) { toast('Hasta ' + MAX_REGLAS + ' reglas por formulario.', 'error'); return; }
        const id = uid('r');
        mutarForm(f.id, 'reglas', rs => { rs.push({ id, grupo: g ? g.id : '', cond: [{ q: qs[0].id, ops: [] }] }); });
        setAbierta(id); setAca(x => ({ id, n: x.n + 1 }));
        enfocar('[data-r="' + f.reglas.length + '"] .msel');
    };
    // Con otra sesión en el mismo segmento, lo que cambia es la sesión.
    const destino = (i, otra) => {
        const g = grupoDe(i), e = grupoDe(otra) === g ? buscar(d, 'eventos', f.reglas[i].evento) : null;
        return { n: g.k === '__url' ? f.reglas[i].url.replace(/^https:\/\//i, '') : grupoDe(otra) === g ? (e ? e.nombre : 'Sesión del link') : g.nombre, c: g.color };
    };
    const avisoDe = (i) => (rotas.includes(i) ? { t: 'Usa una pregunta o respuesta que ya no existe.' }
        : avisos.some(a => a.k === 'sin-regla' && a.regla === i) ? { t: 'Todavía no toma ningún lead.' }
            : nunca.includes(i) && !choques.some(c => c.b === i) ? { t: 'Sobra: otras reglas ya toman todos sus casos.', borrar: true } : null);

    const vistas = elegido ? grupos.filter(g => g.k === elegido) : grupos;
    const deResto = avisos.filter(a => a.regla == null);

    return (
        <section className="ruteo caja" ref={raiz}>
            <Humo clase="humo--tarjeta humo--suave" cols={HUMO_MARCA} />
            <div className="ruteo-cab">
                <h2 className="t-h3">Segmentación</h2>
                <span className="ayuda" tabIndex={0} role="note" aria-label={AYUDA_RUTEO} data-tip={AYUDA_RUTEO}>?</span>
                <label className="ruteo-usa">
                    <Switch checked={!f.sinSegmentacion} label="Usa segmentación"
                        onChange={v => { almacen.editar('formularios', f.id, { sinSegmentacion: !v }); setFormUi({ ruteoModo: 'reglas', msel: null }); }} />
                    <span>{f.sinSegmentacion ? 'Sin segmentación' : 'Con segmentación'}</span>
                </label>
                {!f.sinSegmentacion && <Segmented size="sm" label="Vista del ruteo" style={{ marginLeft: 'auto' }} itemProps={{ 'data-nav': '' }} value={modo}
                    onChange={v => setFormUi({ ruteoModo: v, msel: null })}
                    options={[{ value: 'reglas', label: 'Reglas', icon: <Icono n="lista" /> },
                        { value: 'probar', label: 'Simular', icon: <Icono n="rayo" /> }]} />}
            </div>
            {f.sinSegmentacion ? <RuteoSinSegmentacion f={f} d={d} />
                : modo === 'probar' ? <RuteoSimulador f={f} d={d} /> : (
                    <>
                        {qs.length > 0 && <Resumen n={choques.length} onVer={verOtro}
                            onTodos={() => poner(corregirTodos(f), 'Sin choques. Cada lead sigue yendo a donde iba')} />}
                        {qs.length > 0 && grupos.length > 1 && (
                            <div className="sgr-nav" role="group" aria-label="Ver las reglas de">
                                <button type="button" data-nav="" aria-pressed={!elegido} onClick={() => setSolo('')}>Todas<span className="num">{f.reglas.length}</span></button>
                                {grupos.map(g => {
                                    const mal = choques.filter(c => g.reglas.includes(c.b)).length;
                                    return (
                                        <button key={g.k} type="button" data-nav="" style={{ '--c': g.color }} aria-pressed={elegido === g.k} onClick={() => setSolo(elegido === g.k ? '' : g.k)}>
                                            <Letra g={g} />{g.nombre}<span className="num">{g.reglas.length}</span>
                                            {mal > 0 && <i title={mal + (mal === 1 ? ' choque' : ' choques')}><Icono n="alerta" s={13} />{mal}</i>}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                        {!qs.length && <p className="t-sm mut">Agregá preguntas de opción para armar reglas.</p>}
                        {qs.length > 0 && vistas.map(g => {
                            const rs = g.reglas.map(i => f.reglas[i]), cols = qs.filter(q => rs.some(r => r.cond.some(c => c.q === q.id)));
                            const evs = new Set(rs.map(r => r.evento || '')), ev = evs.size === 1 ? buscar(d, 'eventos', [...evs][0]) : null;
                            return (
                                <section key={g.k} className={'sgr-grupo' + (rs.length ? '' : ' sgr-grupo--vacio')} style={{ '--c': g.color, '--n': cols.length }} aria-label={g.nombre}>
                                    <header className="sgr-cab">
                                        <Letra g={g} /><h3>{g.nombre}</h3>
                                        <span className="sgr-cab-n">{rs.length ? cuantas(rs.length) : 'Ninguna regla manda leads acá'}</span>
                                        {ev && <span className="sgr-cab-ses"><Icono n="calendar" s={14} />{ev.nombre}</span>}
                                        {(g.g || g.k === '__sin') && <button type="button" className="cond-mas" data-regla-add={g.k} onClick={() => agregar(g.g)}><Icono n="plus" />Regla</button>}
                                    </header>
                                    {cols.length > 0 && <div className="sgr-cols" aria-hidden="true"><i />{cols.map(q => <span key={q.id} title={q.titulo}>{nombreCorto(q)}</span>)}<i /></div>}
                                    {rs.length > 0 && (
                                        <ol className="sgr-lista">
                                            {g.reglas.map((i, j) => {
                                                const r = f.reglas[i];
                                                return (
                                                    <Regla key={r.id} r={r} i={i} n={j + 1} f={f} d={d} qs={qs} cols={cols} msel={msel} abierta={abierta === r.id} sesion={!ev}
                                                        aviso={avisoDe(i)} resaltada={aca.id === r.id ? aca.n : 0} enfocar={enfocar}
                                                        choca={choques.filter(c => c.b === i).map(c => ({ con: c.a, nombre: nombreRegla(grupos, c.a), difiere: c.difiere, gana: destino(c.a, i), propio: destino(i, c.a) }))}
                                                        chocan={choques.filter(c => c.a === i).map(c => ({ con: c.b, nombre: nombreRegla(grupos, c.b) }))}
                                                        onAbrir={() => { setFormUi({ msel: null }); setAbierta(abierta === r.id ? null : r.id); }} onIr={ir} onGana={gana}
                                                        onEliminar={() => poner(f.reglas.filter(x => x.id !== r.id), 'Regla eliminada')}
                                                        onMudar={() => { setSolo(''); setAca(x => ({ id: r.id, n: x.n + 1 })); }} />
                                                );
                                            })}
                                        </ol>
                                    )}
                                </section>
                            );
                        })}
                        {!elegido && (
                            <div className="sgr-resto" style={{ '--c': resto ? 'var(--border-control)' : 'var(--error)' }}>
                                <p><b>{qs.length ? 'Todo lo demás' : 'Todos'}</b>{deResto.map(a => <span key={a.k + a.t} className={a.nivel === 'error' ? 'sgr-falta' : undefined}>{a.t}</span>)}</p>
                                <Destino d={d} valor={f.resto} label="Estrategia" onChange={v => almacen.editar('formularios', f.id, { resto: v })} />
                            </div>
                        )}
                    </>
                )}
        </section>
    );
}
