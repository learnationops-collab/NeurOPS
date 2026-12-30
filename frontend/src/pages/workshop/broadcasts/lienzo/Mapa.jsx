// El mapa de un flujo: los mensajes, qué sigue a cada uno y lo que contesta cada botón. Todo se toca o se arrastra; el panel de
// la derecha edita lo elegido.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FileText, GitBranch, List, Maximize, Minus, Plus, Undo2 } from 'lucide-react';
import { toast } from '../../../../components/standard';
import { useWk } from '../../contexto';
import { Boton } from '../../piezas';
import { rama } from '../arbol';
import { useBc } from '../contexto';
import { bordes, dibujar, linea } from '../mapa.js';
import { alCargarLetra } from '../renglones';
import { contesta, dia, diaHora, esPlantilla, fechaDe, lapso, miles, momento } from '../revisar';
import { POCOS, parte, useUltimas } from '../useUltimas';
import Elegir from './Elegir';
import { Hora, Lista, MenuSumar, lugarDeMenu } from './Flotantes';
import { PanelBoton, PanelRespuesta } from './PanelBoton';
import PanelMensaje from './PanelMensaje';
import { Inicio, Mensaje, Respuesta, Union } from './Tarjetas';
import { useArrastre } from './useArrastre';
import { useVista } from './useVista';

/** {mensaje: las salidas que ya llevan a algo}. */
function tomadas(pasos) {
    const salidas = Object.fromEntries(pasos.map((p) => [p.id, new Set()]));
    pasos.forEach((p) => p.de && salidas[p.de.p]?.add(p.de.b));
    return salidas;
}

const COMPACTO = 'wk_textos_compactos';
const PANEL_ABAJO = '(max-width:960px)';   // el mismo corte que mapa.css: ahí el texto se escribe en el panel

function usePanelAbajo() {
    const [si, setSi] = useState(() => window.matchMedia(PANEL_ABAJO).matches);
    useEffect(() => {
        const mq = window.matchMedia(PANEL_ABAJO);
        const mirar = () => setSi(mq.matches);
        mq.addEventListener('change', mirar);
        return () => mq.removeEventListener('change', mirar);
    }, []);
    return si;
}

/** Lo que va al pie de la tarjeta: cuántos lo leyeron, si fueron suficientes. */
function leidoDe(p, antes) {
    const e = p.env || {};
    const leyeron = (e.leido || 0) + (e.respondio || 0);
    const z = p.ya ? { llegaron: leyeron + (e.entregado || 0), leyeron } : antes;
    if (!z || z.llegaron < POCOS) return null;
    return { leido: `${parte(z.leyeron, z.llegaron)}% lo leyó`, leidoTip: `${miles(z.leyeron)} de ${miles(z.llegaron)} lo leyeron|${p.ya ? 'En esta clase' : `En la clase del ${dia(antes.f)}`}` };
}

/** `inicial`: el mensaje que se abre al entrar. `ver`: el que se pide abrir desde «para revisar»; `visto()` avisa que ya está. `suma`: la salida a la que se le está por sumar una plantilla. */
export default function Mapa({ ed, inicial, suma, ver, visto, irPaso }) {
    const { f, texto } = ed;
    const { clase, fichas, irA } = useBc();
    const { historia } = useWk();
    const [sel, setSel] = useState(inicial ? { que: 'msg', p: inicial } : null);   // lo que está abierto en el panel: {que, p, b}
    const [menu, setMenu] = useState(null);      // {sal, x, y, xy}
    const [hora, setHora] = useState(null);      // {id, x, y}
    const [elige, setElige] = useState(suma ? { m: 'nuevo', sal: suma } : null);   // {m: 'nuevo'|'cambia', sal, xy, pid}
    const [lista, setLista] = useState(false);
    const [completo, setCompleto] = useState(() => localStorage.getItem(COMPACTO) !== '1');
    const [altoPie, setAltoPie] = useState(36);   // lo que ocupan las herramientas de la tarjeta que se escribe
    const [letra, setLetra] = useState(0);
    const enPanel = usePanelAbajo();
    const ultimas = useUltimas(clase.id);
    const foco = useRef(false);
    useEffect(() => alCargarLetra(() => setLetra((n) => n + 1)), []);
    const porVer = useRef(inicial || suma?.p || null);

    const cerrarFlotantes = useCallback(() => { setMenu(null); setHora(null); }, []);
    const V = useVista(f.id, cerrarFlotantes);
    const abrir = useCallback((que, p, b) => {
        cerrarFlotantes();
        setSel({ que, p, b });
        porVer.current = que === 're' ? `${p}~${b}` : p;
        if (V.tam().w < 700) setLista(false);
    }, [V, cerrarFlotantes]);
    useEffect(() => { if (ver) { abrir('msg', ver); visto(); } }, [ver, visto, abrir]);
    const cerrarPanel = useCallback(() => setSel(null), []);
    const abrirMenu = useCallback((sal, x, y, xy) => { setHora(null); setSel(null); setMenu({ sal, x, y, xy }); }, []);

    const dibujo = useRef(null);
    const A = useArrastre({
        V, dibujo, empezar: cerrarFlotantes,
        soltar: {
            tarjeta: (id, xy) => {
                const [pid, bid] = id.split('~');
                if (bid) ed.boton(pid, bid, (b) => { b.re = { ...b.re, xy }; });
                else ed.enPaso(pid, (p) => { p.xy = xy; });
            },
            en: (sal, id) => { ed.colgar(sal, id); porVer.current = id; },
            vacio: (sal, e, xy) => { const c = V.mapa.current.getBoundingClientRect(); abrirMenu(sal, e.clientX - c.left, e.clientY - c.top - 24, xy); },
        },
    });
    const toma = useMemo(() => tomadas(f.pasos), [f.pasos]);

    // Lo elegido puede ya no estar: se deshizo, lo quitaron o cambió la plantilla.
    const p = sel && f.pasos.find((x) => x.id === sel.p);
    const b = p && sel.b && p.bt.find((x) => x.id === sel.b);
    const que = !p ? null : b && sel.que === 're' && contesta(b) ? 're' : b && sel.que !== 'msg' ? 'btn' : 'msg';
    const escribe = que === 'msg' && !enPanel && !p.ya && !esPlantilla(p) ? p.id : null;   // la tarjeta que se escribe en el mapa

    const dib = useMemo(() => dibujar(f.pasos, texto, A.movido, { completo, edita: escribe && { id: escribe, alto: altoPie } }),
        [f.pasos, texto, A.movido, completo, escribe, altoPie, letra]);   // eslint-disable-line react-hooks/exhaustive-deps -- `letra`: volver a medir con la letra cargada
    dibujo.current = dib;
    const { enPaso } = ed;
    const edicion = useMemo(() => escribe && { foco, alMedir: setAltoPie, onCambio: (tx) => enPaso(escribe, (q) => { q.tx = tx; }, 'tx') }, [escribe, enPaso]);

    useLayoutEffect(() => {
        const caja = porVer.current && dib.cajas[porVer.current];
        if (!caja) return;
        porVer.current = null;
        V.enfocar(caja, !!que, escribe && 'abre');
    });
    // Al abrir los íconos o una propuesta la tarjeta crece: que se vean.
    const cajaEscrita = useRef(null);
    cajaEscrita.current = escribe && dib.cajas[escribe];
    useLayoutEffect(() => { if (cajaEscrita.current) V.enfocar(cajaEscrita.current, true, 'crece'); }, [altoPie]);   // eslint-disable-line react-hooks/exhaustive-deps -- solo cuando cambian las herramientas

    const { hubo } = A;
    const hacer = useMemo(() => {
        const toque = (fn) => (...a) => { if (!hubo()) fn(...a); };
        const lugar = (e, dx, dy) => { const [c, r] = [V.mapa.current.getBoundingClientRect(), e.currentTarget.getBoundingClientRect()]; return [r.right - c.left + dx, r.top - c.top + dy]; };
        return {
            abrir: toque((id) => abrir('msg', id)),
            escribir: toque((id) => { foco.current = true; abrir('msg', id); }),
            boton: toque((id, bid) => abrir('btn', id, bid)),
            respuesta: toque((id, bid) => abrir('re', id, bid)),
            cambiar: toque((id) => { cerrarFlotantes(); setElige({ m: 'cambia', pid: id }); }),
            hora: toque((id, e) => { const [x, y] = lugar(e, 12, -20); setMenu(null); setHora({ id, x, y }); }),
            sumar: toque((sal, e) => abrirMenu(sal, ...lugar(e, 44, -14))),
        };
    }, [V, abrir, abrirMenu, cerrarFlotantes, hubo]);

    const sumar = (k, { sal, xy }) => {
        if (k === 'plantilla') { setMenu(null); setElige({ m: 'nuevo', sal, xy }); } else { foco.current = true; abrir('msg', ed.agregar(k, sal, { xy })); }
    };
    const elegir = (nombre) => {
        const e = elige;
        setElige(null);
        if (e.m === 'nuevo') { abrir('msg', ed.agregar('plantilla', e.sal, { xy: e.xy, plantilla: nombre })); return; }
        ed.cambiarPlantilla(e.pid, nombre);
        abrir('msg', e.pid);
        toast(`Ahora sale ${nombre}`, 'success', { label: 'Deshacer', onClick: historia.deshacer });
    };
    const contestar = (pid, bid) => { ed.contestar(pid, bid); abrir('re', pid, bid); };
    /** El menú de una salida, pedido desde el panel: se abre al lado de esa salida. */
    const sumarDesde = (pid, bid) => { const [x, y] = V.aPantalla(dib.puertos[`${pid}|${bid}`]); abrirMenu({ p: pid, b: bid }, x + 58, y - 24); };
    const quitar = (id) => { if (sel?.p === id) setSel(null); cerrarFlotantes(); ed.quitar(id); };

    const nada = (e) => { if (hubo() || e.target.closest('[data-n],[data-p],.pm,.ini')) return; cerrarFlotantes(); setSel(null); };
    const escape = (e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        if (elige) setElige(null); else if (hora) setHora(null); else if (menu) setMenu(null); else setSel(null);
    };

    const tam = V.mapa.current ? V.tam() : { w: 1200, h: 600 };
    const mp = menu && (menu.sal ? f.pasos.find((x) => x.id === menu.sal.p) : true) ? menu : null;
    const mb = mp?.sal && f.pasos.find((x) => x.id === mp.sal.p).bt.find((x) => x.id === mp.sal.b);
    const puedeContestar = !!mb && !contesta(mb);
    let abanico = '';
    if (mp && V.vista.current) {
        const [x, y] = lugarDeMenu(mp, tam, puedeContestar);
        const desde = dib.puertos[mp.sal ? `${mp.sal.p}|${mp.sal.b}` : 'ini'];
        const v = V.vista.current;
        if (desde) abanico = linea(desde, [(x - v.x) / v.z - 2, (y + 24 - v.y) / v.z]);
    }
    const hp = hora && f.pasos.find((x) => x.id === hora.id);
    const antes = hp?.de && f.pasos.find((x) => x.id === hp.de.p);
    const n = f.gente?.se_puede || 0;
    const tiempo = (u) => {
        const [hijo, padre] = [f.pasos.find((x) => x.id === u.id), u.sal && f.pasos.find((x) => x.id === u.sal.p)];
        return padre && hijo.modo !== 'ahora' && padre.modo !== 'ahora' ? lapso(Math.round((momento(hijo, clase) - momento(padre, clase)) / 6e4)) : '';
    };
    const cuando = (x) => (x.modo === 'ahora' && !x.ya ? 'Al programar' : diaHora(momento(x, clase)));

    return (
        <section className="mapw" aria-label="Mapa del flujo" onKeyDown={escape}>
            <div ref={V.mapa} className="mapa" onClick={nada} {...A.eventos}>
                <div ref={V.lienzo} className="lienzo">
                    <svg className="hilos" width="1" height="1" aria-hidden="true"><path className="of" d={dib.apagadas} /><path d={dib.vivas} /><path className="gh" d={abanico} /><path ref={A.hilo} className="gh fan" d="" /></svg>
                    <Inicio personas={n ? `${miles(n)} personas` : 'Se elige después'} etiqueta={f.aud} hay={f.pasos.length > 0} abrir={() => hubo() || irPaso(1)} sumar={(e) => hacer.sumar(null, e)} />
                    {dib.mensajes.map((m) => (
                        <Mensaje key={m.p.id} m={m} cuando={cuando(m.p)} enClase={fechaDe(momento(m.p, clase)) === clase.fecha} elegido={que && sel.p === m.p.id ? (que === 'btn' ? sel.b : que === 'msg' ? 'msg' : '') : ''}
                            avisos={ed.errores.find((e) => e.id === m.p.id)?.t || ''} suelto={ed.sueltos.has(m.p.id)} ficha={m.p.pl ? fichas.ficha(m.p.pl) : null} toma={toma[m.p.id]} hacer={hacer}
                            {...leidoDe(m.p, ultimas(m.p))} edicion={escribe === m.p.id ? edicion : null} />
                    ))}
                    {dib.respuestas.map((r) => <Respuesta key={r.id} r={r} elegida={que === 're' && sel.p === r.p.id && sel.b === r.b.id} sigue={toma[r.p.id].has(r.b.id)} hacer={hacer} />)}
                    {dib.uniones.map((u) => <Union key={u.id} u={u} tiempo={tiempo(u)} fijo={f.pasos.find((x) => x.id === u.id).ya} hacer={hacer} />)}
                </div>
                {!f.pasos.length && <p className="k-tocar">Tocá el + para el primer mensaje</p>}
            </div>
            <div className="barra" role="toolbar" aria-label="Mapa">
                <Boton Icono={List} aria-pressed={lista} onClick={() => { cerrarFlotantes(); setSel(null); setLista(!lista); }}>Lista</Boton><i />
                <Boton tono="g" Icono={Minus} etiqueta="Alejar" onClick={() => { cerrarFlotantes(); V.zoom(1 / 1.2); }} /><span ref={V.numero} className="zz" />
                <Boton tono="g" Icono={Plus} etiqueta="Acercar" onClick={() => { cerrarFlotantes(); V.zoom(1.2); }} /><i />
                <Boton tono="g" Icono={Maximize} onClick={() => { cerrarFlotantes(); setSel(null); V.verTodo(bordes(dib.cajas)); }}>Ver todo</Boton>
                <Boton tono="g" Icono={FileText} aria-pressed={completo} data-tip="Textos completos|Apagado, cada mensaje muestra hasta 7 renglones" onClick={() => { cerrarFlotantes(); localStorage.setItem(COMPACTO, completo ? '1' : '0'); setCompleto(!completo); }}>Textos completos</Boton>
                <Boton tono="g" Icono={GitBranch} disabled={!f.pasos.length} onClick={() => { cerrarFlotantes(); ed.ordenar(); }}>Ordenar</Boton><i />
                <Boton tono="g" Icono={Undo2} disabled={!historia.hayAtras} data-tip="Deshacer|Ctrl Z" onClick={historia.deshacer}>Deshacer</Boton>
            </div>
            {lista && <Lista orden={ed.orden} elegido={que ? sel.p : null} errores={ed.errores} clase={clase} abrir={(id) => abrir('msg', id)} quitar={quitar} prenderTipo={ed.prenderTipo} />}
            {mp && <MenuSumar key={`${mp.x}|${mp.y}`} m={mp} tam={tam} boton={mb} puedeContestar={puedeContestar} contestar={() => contestar(mp.sal.p, mp.sal.b)} sumar={(k) => sumar(k, mp)} cerrar={cerrarFlotantes} />}
            {hp && !hp.ya && <Hora key={hp.id} h={hora} tam={tam} p={hp} antes={antes} siguen={rama(f.pasos, hp.id).size - 1} clase={clase} correr={ed.correr} cerrar={cerrarFlotantes} />}
            {que && !elige && (
                <aside key={`${sel.p}|${que}|${sel.b || ''}`} className="pan sc" aria-label="Configuración" data-deshace>
                    {que === 'msg' && <PanelMensaje p={p} ed={ed} antes={ultimas(p)} aca={enPanel} hacer={{ cerrar: cerrarPanel, boton: (bid) => abrir('btn', p.id, bid), plantilla: () => { cerrarFlotantes(); setElige({ m: 'cambia', pid: p.id }); }, programar: () => irPaso(2), abrir: (id) => abrir('msg', id) }} />}
                    {que === 'btn' && <PanelBoton p={p} b={b} ed={ed} hacer={{ cerrar: cerrarPanel, volver: () => abrir('msg', p.id), contestar: (bid) => contestar(p.id, bid), sumar: (bid) => sumarDesde(p.id, bid), abrir: (id) => abrir('msg', id), elegido: (bid) => abrir('btn', p.id, bid) }} />}
                    {que === 're' && <PanelRespuesta p={p} b={b} ed={ed} hacer={{ cerrar: cerrarPanel, volver: (bid) => abrir(bid ? 'btn' : 'msg', p.id, bid) }} />}
                </aside>
            )}
            {elige && <Elegir titulo={elige.m === 'nuevo' ? '¿Qué plantilla sumás?' : '¿Qué plantilla sale?'} puesta={elige.pid && f.pasos.find((x) => x.id === elige.pid)?.pl} elegir={elegir} cerrar={() => setElige(null)}
                nueva={() => irA({ bc: 'plantillas', pl: 'nueva', vuelve: f.id })} />}
        </section>
    );
}
