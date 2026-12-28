// Lo que flota sobre el mapa: qué sigue en una salida, a qué hora sale un mensaje y la lista de todos.
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Minus, Plus, Reply, Trash2, X } from 'lucide-react';
import { Boton, Ico, Interruptor } from '../../piezas';
import { Unidad, unidadDe } from '../partes';
import { NO } from '../arbol';
import { PARA_SUMAR, TIPOS, dia, fechaDe, horaDe, momento } from '../revisar';
import { DiaHora } from './Cuando';

/** Lleva el foco adentro al abrirse; al cerrarse vuelve a donde estaba. */
function useFoco() {
    const caja = useRef(null);
    useEffect(() => {
        const antes = document.activeElement;
        caja.current?.querySelector('button, input')?.focus({ preventScroll: true });
        return () => { if (antes?.isConnected && !document.querySelector('.pan')?.contains(document.activeElement)) antes.focus({ preventScroll: true }); };
    }, []);
    return caja;
}

const tituloDe = (sal, boton) => (boton ? `Cuando tocan «${boton.t || 'el botón'}»` : sal?.b === NO ? 'Si no responde' : sal ? 'Siguiente paso' : 'Primer mensaje');

/** `m`: {sal, x, y}. `tam`: el mapa. `boton`: el de esa salida, si es de un botón. `puedeContestar`: todavía no contesta nada. */
export function MenuSumar({ m, tam, boton, puedeContestar, contestar, sumar, cerrar }) {
    const caja = useFoco();
    const [x, y] = lugarDeMenu(m, tam, puedeContestar);
    return (
        <div ref={caja} className="mpx" role="group" aria-label={tituloDe(m.sal, boton)} style={{ left: x, top: y }}>
            <p className="el">{tituloDe(m.sal, boton)}</p>
            {puedeContestar && <button type="button" onClick={contestar}><Ico de={Reply} s />Contestar al toque</button>}
            {PARA_SUMAR.map(([k, t]) => <button key={k} type="button" onClick={() => sumar(k)}><Ico de={TIPOS[k][1]} s />{t}</button>)}
            <button type="button" className="k-x" aria-label="Cancelar" onClick={cerrar}><Ico de={X} s /></button>
        </div>
    );
}
export function lugarDeMenu({ x, y }, { w, h }, unaMas) {
    const alto = (PARA_SUMAR.length + (unaMas ? 1 : 0)) * 44 + 58;
    return [Math.max(8, Math.min(x, w - 262)), Math.max(8, Math.min(y, h - alto - 8))];
}

/** Cuándo sale un mensaje. Con uno antes, se cuenta desde ese; también se puede correr todo lo que sigue. */
export function Hora({ h, tam, p, antes, siguen, clase, correr, cerrar }) {
    const caja = useFoco();
    const cu = momento(p, clase);
    const van = antes ? Math.round((cu - momento(antes, clase)) / 6e4) : 0;
    const [uni, setUni] = useState(() => unidadDe(van));
    const [todos, setTodos] = useState(false);
    const [escrito, setEscrito] = useState(null);
    const mover = (m) => correr(p.id, m, todos);
    const de = uni === 1 ? 5 : uni;
    const cantidad = Math.round((van / uni) * 100) / 100;
    return (
        <div ref={caja} className="mpx gpx" role="group" aria-label={`Cuándo sale «${p.n}»`} data-deshace
            style={{ left: Math.max(8, Math.min(h.x, tam.w - 296)), top: Math.max(8, Math.min(h.y, tam.h - (antes ? 340 : 220))) }}>
            <div className="f"><b className="el k-cre">{p.n}</b><Boton tono="g" Icono={X} etiqueta="Cerrar" onClick={cerrar} /></div>
            {antes && (
                <div className="gr">
                    <span className="el">Después de «{antes.n}»</span>
                    <div className="stp">
                        <Boton Icono={Minus} etiqueta="Menos" disabled={van <= 0} onClick={() => mover(-Math.min(van, de))} />
                        <input type="number" min="0" step="any" aria-label="Cuánto después" value={escrito ?? cantidad} onBlur={() => setEscrito(null)}
                            onChange={(e) => { setEscrito(e.target.value); if (e.target.value !== '') mover(Math.round(Math.max(0, Number(e.target.value)) * uni) - van); }} />
                        <Boton Icono={Plus} etiqueta="Más" onClick={() => mover(de)} />
                    </div>
                    <Unidad valor={uni} onCambio={(u) => { setUni(u); setEscrito(null); }} />
                </div>
            )}
            <div className="gr"><span>Sale</span><DiaHora ms={cu} clase={clase} alCambiar={(ms) => mover(Math.round((ms - cu) / 6e4))} /></div>
            {siguen > 0 && <div className="f"><Interruptor etiqueta={siguen > 1 ? `Mover también los ${siguen} que siguen` : 'Mover también el que sigue'} prendido={todos} onCambio={setTodos} /><span className="sm k-cre">{siguen > 1 ? `Mover también los ${siguen} que siguen` : 'Mover también el que sigue'}</span></div>}
        </div>
    );
}

/** Todos los mensajes por día. Arriba, cada tipo se prende o se apaga entero. */
export function Lista({ orden, elegido, errores, clase, abrir, quitar, prenderTipo }) {
    const tipos = Object.entries(TIPOS).map(([k, [t, Icono]]) => { const son = orden.filter((p) => p.k === k); return { k, t, Icono, n: son.length, on: son.some((p) => p.on) }; }).filter((x) => x.n);
    let ultimo = '';
    return (
        <aside className="pl lista" aria-label="Mensajes del flujo">
            <header role="group" aria-label="Prender o apagar por tipo">
                {tipos.map(({ k, t, Icono, n, on }) => <button key={k} type="button" className="tt" aria-pressed={on} data-tip={on ? 'Apagar todos' : 'Prender todos'} onClick={() => prenderTipo(k, !on)}><Ico de={Icono} s />{t}<b>{n}</b></button>)}
            </header>
            <div className="sc k-lis">
                {orden.map((p) => {
                    const cu = momento(p, clase);
                    const fecha = fechaDe(cu);
                    const nuevo = fecha !== ultimo;
                    ultimo = fecha;
                    const error = errores.find((e) => e.id === p.id);
                    return (
                        <div key={p.id}>
                            {nuevo && <p className={`di${fecha === clase.fecha ? ' cl' : ''}`}>{dia(fecha)}{fecha === clase.fecha ? ', la clase' : ''}</p>}
                            <div className={`fi${p.id === elegido ? ' on' : ''}${p.on ? '' : ' no'}`}>
                                <button type="button" className="go" aria-pressed={p.id === elegido} onClick={() => abrir(p.id)}>
                                    <Ico de={(TIPOS[p.k] || TIPOS.otro)[1]} s /><span className="t2 sm">{horaDe(cu)}</span><span className="el k-nom">{p.n}</span>{error && <Ico de={AlertTriangle} s className="wa" titulo={error.t} />}
                                </button>
                                {!p.ya && <button type="button" className="qt" aria-label={`Quitar ${p.n}`} data-tip="Quitar" onClick={() => quitar(p.id)}><Ico de={Trash2} s /></button>}
                            </div>
                        </div>
                    );
                })}
                {!orden.length && <p className="t2 sm k-vac">Todavía no hay mensajes</p>}
            </div>
        </aside>
    );
}
