// Las cajas del lienzo por macroetapas (ADR-W299): el disparador, un paso del bot y lo que manda el setter en una
// etapa. Cada salida tiene su punto (`data-port`), que el lienzo usa para tirar los cables. Al pie de las cajas del
// setter, «Si no contesta» resume los seguimientos de la etapa en una línea; tocarlo abre su editor.
import { useState } from 'react';
import { AlertTriangle, Bot, Clock, Flag, GitBranch, MessageSquare, Timer, User, Zap } from 'lucide-react';
import { rotuloSalida, salidas } from '../../editor/grafoFlujo';
import { duracion, OPERADOR } from '../../editor/nodos';
import { porciento } from '../../estadoFlujo';

const TIPO_BOT = {
    mensaje: [MessageSquare, 'Mensaje del bot'], pregunta: [MessageSquare, 'Pregunta del bot'], esperar: [Clock, 'Espera'],
    condicion: [GitBranch, 'Condición'], accion: [Zap, 'Acción'], fin: [Flag, 'Termina'],
};
const MAX_PALABRAS = 9;

function Cabecera({ icono: Icono, tipo, titulo }) {
    return (
        <div className="lz-cab">
            <span className="lz-ico"><Icono size={14} /></span>
            <span className="lz-tt"><span>{tipo}</span><b>{titulo}</b></span>
        </div>
    );
}

/** Las variables ({nombre}, {{examen}}) resaltadas dentro del texto. */
export function ConVariables({ texto }) {
    return String(texto).split(/(\{\{?[\w.]+\}?\})/g).map((t, i) => (i % 2 ? <span key={i} className="lz-var">{t}</span> : t));
}

/** La marca de la esquina: cuántos avisos o errores tiene la caja en la revisión. */
export function MarcaAvisos({ problemas }) {
    if (!problemas?.length) return null;
    const error = problemas.some((p) => p.nivel === 'error');
    return (
        <span className={`lz-marca${error ? ' lz-marca--err' : ''}`} data-tip={`${error ? 'Error' : 'Aviso'}|${problemas.map((p) => p.texto).join(' · ')}`}>
            <AlertTriangle size={10} />{problemas.length}
        </span>
    );
}

function Salida({ port, children, pct, clase = '' }) {
    return (
        <div className={`lz-salida ${clase}`} data-port={port}>
            <span>{children}</span>{pct != null && <b>{porciento(pct)}</b>}<i className="lz-pt" />
        </div>
    );
}

function textoAccion(a) {
    if (a.tipo === 'variable') return `${a.nombre || a.campo || '…'} = ${a.valor ?? ''}`;
    if (a.tipo === 'etapa') return `Etapa ${a.valor ?? ''}`;
    if (a.tipo === 'califica') return a.valor ? 'Califica' : 'No califica';
    if (a.tipo === 'pausar_bot') return `Pausa el bot ${a.horas || 24} h`;
    return a.tipo;
}

export function CajaDisparador({ id, palabras, entradas, prueba }) {
    const resto = palabras.length - MAX_PALABRAS;
    return (
        <>
            <Cabecera icono={Zap} tipo="Cuando…" titulo="Entra un mensaje" />
            <div className="lz-cuerpo">
                <span className="lz-mini">{palabras.length} palabra{palabras.length === 1 ? '' : 's'} activa{palabras.length === 1 ? '' : 's'}</span>
                <div className="lz-kws">
                    {palabras.slice(0, MAX_PALABRAS).map((p) => <span key={p.texto} className="lz-kw" title={p.campana}>{p.texto}</span>)}
                    {resto > 0 && <span className="lz-kw lz-kw--mas">+{resto}</span>}
                </div>
                {!palabras.length && <span className="lz-nota">Ninguna campaña vigente apunta a este flujo.</span>}
                {prueba.length > 0 && <span className="lz-nota">Para probar: {prueba.join(' · ')}</span>}
                <Salida port={`${id}|arranca`} clase="lz-salida--eje">Arranca</Salida>
            </div>
            {entradas != null && <div className="lz-stats"><b>{entradas}</b> entraron · 7 d</div>}
        </>
    );
}

export function CajaBot({ id, nodo, metricas, principal, terminal }) {
    const [tab, setTab] = useState(0);
    const variantes = nodo.variantes || null;
    const activa = variantes ? variantes[Math.min(tab, variantes.length - 1)] : null;
    const real = activa ? activa.nodo : nodo;
    const metrica = metricas?.[real.id];
    // La salida de la caja → la de la variante elegida (cada una tiene sus ids de botón).
    const deVariante = activa ? Object.fromEntries(Object.entries(activa.salidas).map(([v, c]) => [c, v])) : {};
    const pregunta = real.tipo === 'mensaje' && (real.espera || real.botones?.length);
    const [Icono, tipo] = TIPO_BOT[pregunta ? 'pregunta' : real.tipo] || TIPO_BOT.fin;
    const titulo = variantes?.length && nodo.condicion ? nodo.condicion.nombre || nodo.nombre || tipo : nodo.nombre || tipo;
    const sin = salidas(nodo).includes('sin_respuesta');
    const segs = real.seguimientos || nodo.seguimientos || [];
    const fines = nodo.fines || [];
    return (
        <>
            <Cabecera icono={Icono} tipo={tipo} titulo={titulo} />
            <div className="lz-cuerpo">
                {variantes && (
                    <div className="lz-tabs" role="tablist">
                        {variantes.map((v, i) => (
                            <button key={v.nodo.id} type="button" role="tab" aria-selected={v === activa} className={`lz-tab${v === activa ? ' lz-tab--on' : ''}`}
                                onClick={(e) => { e.stopPropagation(); setTab(i); }}>{v.rotulo}</button>
                        ))}
                    </div>
                )}
                {real.tipo === 'mensaje' && (real.contenido || []).map((c, i) => (
                    <div key={i} className="lz-blq">{c.tipo === 'texto' ? (c.texto ? <ConVariables texto={c.texto} /> : <em>Texto vacío</em>) : `[${c.tipo}]`}</div>
                ))}
                {real.tipo === 'esperar' && <div className="lz-blq">Espera {duracion(real.minutos)} y sigue</div>}
                {real.tipo === 'condicion' && (real.reglas || []).map((r, i) => (
                    <div key={i} className="lz-blq">Si {r.campo || '…'} {OPERADOR[r.operador] || r.operador} {r.valor}</div>
                ))}
                {real.tipo === 'accion' && (real.acciones || []).map((a, i) => <div key={i} className="lz-blq">{textoAccion(a)}</div>)}
                {variantes && <span className="lz-nota">Una caja con {variantes.length} variantes (en el flujo son {variantes.length} cajas{nodo.condicion ? ' y una condición' : ''}).</span>}
                {real.espera?.guardar_en && <span className="lz-nota">Guarda la respuesta en <b className="lz-var">{`{{${real.espera.guardar_en}}}`}</b></span>}
                {salidas(nodo).filter((s) => s !== 'sin_respuesta').map((s) => {
                    const termina = fines.includes(s);
                    return (
                        <Salida key={s} port={termina && terminal && s === fines[0] ? `${id}|_fin` : `${id}|${s}`} pct={metrica?.salidas?.[deVariante[s] || s]}
                            clase={principal.has(s) || (termina && terminal) ? 'lz-salida--eje' : ''}>
                            {rotuloSalida(real, deVariante[s] || s)}
                            {termina && <span className="lz-fin"><Flag size={11} />sigue el setter</span>}
                        </Salida>
                    );
                })}
                {terminal && !fines.length && <Salida port={`${id}|_fin`} clase="lz-salida--eje">Sigue el setter</Salida>}
                {sin && (
                    <div className="lz-seg lz-seg--port" data-port={`${id}|sin_respuesta`}>
                        <span className="lz-seg-t"><Timer size={12} />Si no contesta</span>
                        {segs.length ? segs.map((x, i) => (
                            <span key={x.nodo.id} className="lz-toque-w">{i > 0 && <span className="lz-fl">›</span>}
                                <span className="lz-toque lz-toque--auto">{duracion(x.minutos)} <Bot size={11} /></span></span>
                        )) : <span className="lz-toque lz-toque--auto">{duracion((real.sin_respuesta || nodo.sin_respuesta)?.minutos)} <Bot size={11} /></span>}
                        <i className="lz-pt" />
                    </div>
                )}
                {segs.map((x, i) => {
                    const texto = (x.nodo.contenido || []).find((c) => c.tipo === 'texto' && c.texto)?.texto;
                    const recibieron = metricas?.[x.nodo.id]?.alcance;
                    return (
                        <div key={x.nodo.id} className="lz-segtxt">
                            <span className="lz-segtxt-t">Seguimiento {segs.length > 1 ? `${i + 1} ` : ''}· a las {duracion(x.minutos)}{recibieron != null && <> · <b>{recibieron}</b> lo recibieron</>}</span>
                            {texto ? <ConVariables texto={texto} /> : <em>Sin texto</em>}
                        </div>
                    );
                })}
            </div>
            {metrica && (
                <div className="lz-stats"><b>{metrica.alcance}</b> lo recibieron · 7 d
                    {metrica.caida != null && metrica.caida < 1 && <> · <b>{porciento(1 - metrica.caida)}</b> siguió</>}
                </div>
            )}
        </>
    );
}

export function PieSeguimientos({ id, seguimientos, prendidos, onElegir }) {
    return (
        <button type="button" className={`lz-seg${prendidos ? '' : ' lz-seg--off'}`} data-tip="Si no contesta|Tocá para editar los seguimientos de esta etapa"
            onClick={(e) => { e.stopPropagation(); onElegir(id, 'seg'); }}>
            <span className="lz-seg-t"><Timer size={12} />Si no contesta</span>
            {seguimientos.length
                ? seguimientos.map((s) => (
                    <span key={s.id} className={`lz-toque lz-toque--${s.quien}`}>{s.h} h {s.quien === 'auto' ? <Bot size={11} /> : <User size={11} />}</span>
                ))
                : <span className="lz-toque">Sin seguimientos</span>}
            {!prendidos && seguimientos.length > 0 && <span className="lz-seg-off">apagados</span>}
        </button>
    );
}

export function CajaSetter({ id, etapa, titulo, salida, conSiguiente, prendidos, onElegir }) {
    const pasos = (etapa?.pasos || []).filter((p) => p.uso !== 'no se usa');
    return (
        <>
            <Cabecera icono={User} tipo={salida ? 'Salida del embudo' : 'Lo manda el setter'} titulo={titulo} />
            <div className="lz-cuerpo">
                {pasos.length
                    ? pasos.map((p) => (
                        <div key={p.id} className="lz-paso">
                            {p.atajo && <span className="lz-atajo">/{p.atajo}</span>}<span><ConVariables texto={p.t || ''} /></span>
                            {p.uso && <span className="lz-uso">{p.uso}</span>}
                        </div>
                    ))
                    : <span className="lz-nota">Sin pasos en la Guía.</span>}
                {conSiguiente && <Salida port={`${id}|sig`} clase="lz-salida--eje">Siguiente etapa</Salida>}
            </div>
            {!salida && <PieSeguimientos id={id} seguimientos={etapa?.seguimientos || []} prendidos={prendidos} onElegir={onElegir} />}
        </>
    );
}
