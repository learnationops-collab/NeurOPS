// Las cajas del lienzo por macroetapas (ADR-W299): el disparador, un paso del bot y lo que manda el setter en una
// etapa. Cada salida tiene su punto (`data-port`), que el lienzo usa para tirar los cables. Al pie de las cajas del
// setter, «Si no contesta» resume los seguimientos de la etapa en una línea; tocarlo abre su editor.
import { Bot, Clock, Flag, GitBranch, MessageSquare, Timer, User, Zap } from 'lucide-react';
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

export function CajaBot({ id, nodo, metrica, principal, terminal }) {
    const pregunta = nodo.tipo === 'mensaje' && (nodo.espera || nodo.botones?.length);
    const [Icono, tipo] = TIPO_BOT[pregunta ? 'pregunta' : nodo.tipo] || TIPO_BOT.fin;
    return (
        <>
            <Cabecera icono={Icono} tipo={tipo} titulo={nodo.nombre || tipo} />
            <div className="lz-cuerpo">
                {nodo.tipo === 'mensaje' && (nodo.contenido || []).map((c, i) => (
                    <div key={i} className="lz-blq">{c.tipo === 'texto' ? c.texto || <em>Texto vacío</em> : `[${c.tipo}]`}</div>
                ))}
                {nodo.tipo === 'esperar' && <div className="lz-blq">Espera {duracion(nodo.minutos)} y sigue</div>}
                {nodo.tipo === 'condicion' && (nodo.reglas || []).map((r, i) => (
                    <div key={i} className="lz-blq">Si {r.campo || '…'} {OPERADOR[r.operador] || r.operador} {r.valor}</div>
                ))}
                {nodo.tipo === 'accion' && (nodo.acciones || []).map((a, i) => <div key={i} className="lz-blq">{textoAccion(a)}</div>)}
                {nodo.espera?.guardar_en && <span className="lz-nota">Guarda la respuesta en <b className="lz-var">{`{{${nodo.espera.guardar_en}}}`}</b></span>}
                {salidas(nodo).map((s) => (
                    <Salida key={s} port={`${id}|${s}`} pct={metrica?.salidas?.[s]}
                        clase={s === 'sin_respuesta' ? 'lz-salida--sin' : principal.has(s) ? 'lz-salida--eje' : ''}>
                        {s === 'sin_respuesta' ? `Si no contesta en ${duracion(nodo.sin_respuesta?.minutos)}` : rotuloSalida(nodo, s)}
                    </Salida>
                ))}
                {terminal && <Salida port={`${id}|_fin`} clase="lz-salida--eje">Sigue el setter</Salida>}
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
                            {p.atajo && <span className="lz-atajo">/{p.atajo}</span>}<span>{p.t}</span>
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
