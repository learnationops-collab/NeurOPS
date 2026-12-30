// El panel de un mensaje: qué sale, sus botones, cuándo y a quién. Si ya salió, cómo le fue.
import { AlertTriangle, ChevronRight, Clock, Copy, ExternalLink, Image, Plus, Reply, Tag, Trash2, UserX, Users, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from '../../../../components/standard';
import { useBc } from '../contexto';
import { mensajeDe } from '../../datos/useWorkshopDari';
import { Boton, Campo, Grupo, Ico, Interruptor } from '../../piezas';
import { cuelga, rama, respuestas } from '../arbol';
import { Opciones } from '../Contestar';
import ElegirEtiquetas from '../ElegirEtiquetas';
import Escribir from '../Escribir';
import { Plegable } from '../partes';
import { ESTADO_PLANTILLA, aQuienDe, contesta, diaHora, esPlantilla, miles, momento, tieneRespuestas } from '../revisar';
import { subirArchivo } from '../useFichas';
import AntesLeFue from './AntesLeFue';
import ComoLeFue from './ComoLeFue';
import Cuando from './Cuando';

const DATOS = [['nombre', 'Nombre'], ['hora', 'Hora'], ['fecha', 'Fecha'], ['meet', 'Meet'], ['grupo', 'Grupo'], ['fijo', 'Otro']];

export function Cabeza({ children, cerrar }) {
    return <div className="f">{children}<Boton tono="g" Icono={X} etiqueta="Cerrar" onClick={cerrar} /></div>;
}

/** Qué va en cada dato de la plantilla. El primero es el nombre: se muestra solo si lleva otra cosa. */
function Datos({ p, ed }) {
    return p.par.map((v, i) => {
        if (!i && v === 'nombre') return null;
        const fijo = v && typeof v === 'object';
        const poner = (x) => ed.enPaso(p.id, (q) => { q.par[i] = x; }, `dato${i}`);
        return (
            <Campo key={i} rotulo={`Dato ${i + 1}`}>
                <Grupo lleno className="k-auto" nombre={`Dato ${i + 1}`} ops={i ? DATOS.slice(1) : DATOS} valor={fijo ? 'fijo' : v} onCambio={(x) => poner(x === 'fijo' ? { fijo: '' } : x)} />
                {fijo && <input type="text" autoComplete="off" maxLength={200} aria-label={`Texto del dato ${i + 1}`} placeholder="Lo que va ahí…" value={v.fijo} onChange={(e) => poner({ fijo: e.target.value })} />}
            </Campo>
        );
    });
}

/** La imagen y, si no se escribe en la tarjeta (`aca`), el texto. */
function Texto({ p, ed, aca }) {
    const [subiendo, setSubiendo] = useState(false);
    const subir = (e) => {
        const archivo = e.target.files?.[0];
        e.target.value = '';
        if (!archivo) return;
        setSubiendo(true);
        subirArchivo(archivo).then((r) => ed.enPaso(p.id, (q) => { q.img = r.id; })).catch((x) => toast(mensajeDe(x, 'No se pudo subir la imagen'), 'error')).finally(() => setSubiendo(false));
    };
    const sumar = !p.img && <label className="b sm2 sub"><Ico de={Image} s />{subiendo ? 'Subiendo…' : 'Imagen'}<input type="file" accept="image/png,image/jpeg" disabled={subiendo} aria-label="Agregar imagen" onChange={subir} /></label>;
    return (
        <>
            {p.img && (
                <div className="k-img"><img src={`/api/whatsapp/archivos/${p.img}`} alt="La imagen del mensaje" />
                    <Boton Icono={Trash2} etiqueta="Quitar imagen" onClick={() => ed.enPaso(p.id, (q) => { q.img = ''; })} /></div>
            )}
            {aca ? <Escribir etiqueta="Texto del mensaje" pide="Escribí el mensaje…" valor={p.tx} onCambio={(tx) => ed.enPaso(p.id, (q) => { q.tx = tx; }, 'tx')}>{sumar}</Escribir>
                : sumar && <div>{sumar}</div>}
        </>
    );
}

function Botones({ p, ed, abrirBoton }) {
    const hace = (b) => {
        if (b.tipo === 'link') return b.des ? 'Abre un link y manda otro mensaje' : 'Abre un link';
        if (b.tipo !== 'resp') return 'Llama por teléfono';
        const sigue = cuelga(ed.f.pasos, p.id, b.id);
        return contesta(b) ? 'Contesta al toque' : sigue ? `Manda «${sigue.n}»` : 'Va al setter';
    };
    const [libre, resp, link] = [!esPlantilla(p), respuestas(p).length, p.bt.some((b) => b.tipo === 'link')];
    const sumar = (tipo) => abrirBoton(ed.sumarBoton(p.id, tipo));
    if (!libre && !p.bt.length) return null;
    return (
        <Campo rotulo="Botones">
            {p.bt.map((b) => (
                <button key={b.id} type="button" className="elp" onClick={() => abrirBoton(b.id)}>
                    <Ico de={b.tipo === 'link' ? ExternalLink : Reply} s /><span><b className="el">{b.t || 'Botón sin texto'}</b><small className="el">{hace(b)}</small></span><Ico de={ChevronRight} s />
                </button>
            ))}
            {libre && resp > 0 && link && <p className="nt">WhatsApp los manda en dos mensajes seguidos: primero el link</p>}
            {libre && (resp < 3 || !link) && (
                <div className="f fw">
                    {resp < 3 && <Boton className="sm2" Icono={Plus} onClick={() => sumar('resp')}>Botón de respuesta</Boton>}
                    {!link && <Boton className="sm2" Icono={Plus} onClick={() => sumar('link')}>Botón con link</Boton>}
                </div>
            )}
        </Campo>
    );
}

function Quien({ p, ed }) {
    const { pasos } = ed.f;
    const suyos = rama(pasos, p.id);
    const titulos = [...new Set([...pasos.filter((q) => !suyos.has(q.id)).flatMap((q) => respuestas(q).map((b) => b.t)).filter(Boolean), ...(p.a === 'tocaron' && p.av ? [p.av] : [])])];
    const con = pasos.some((q) => q.id !== p.id && tieneRespuestas(q));
    const ops = [['todos|', 'A todos', Users], ...(con || p.a === 'no' ? [['no|', 'No respondieron', Clock]] : []), ...titulos.map((t) => [`tocaron|${t}`, `Tocaron «${t}»`, Reply])];
    const [todos, abiertos] = [ed.estimados[p.id], ed.abiertos[p.id]];
    // Un mensaje común que sale al programar les llega solo a los que escribieron en las últimas 24 h.
    const hoy = todos == null ? '' : p.modo === 'ahora' && !esPlantilla(p) && abiertos != null && abiertos < todos ? `, hoy ${miles(abiertos)} de ${miles(todos)}` : `, hoy ${miles(todos)}`;
    const [porEtiqueta, setPorEtiqueta] = useState(false);
    const etiqueta = porEtiqueta || p.a === 'etiqueta';
    const elegir = (v) => {
        if (v === 'etiqueta|') { setPorEtiqueta(true); return; }
        const i = v.indexOf('|');
        setPorEtiqueta(false);
        ed.aQuien(p.id, v.slice(0, i), v.slice(i + 1));
    };
    const excluir = (t) => ed.enPaso(p.id, (q) => { q.exc = q.exc.includes(t) ? q.exc.filter((x) => x !== t) : [...q.exc, t].slice(-10); });
    return (
        <>
            <Plegable Icono={Users} titulo="A quién" resumen={`${aQuienDe(p)}${hoy}`}>
                <Opciones nombre="A quién" ops={[...ops, ['etiqueta|', 'Con una etiqueta', Tag]]} valor={etiqueta ? 'etiqueta|' : `${p.a}|${p.a === 'tocaron' ? p.av : ''}`} onCambio={elegir} />
                {etiqueta && <ElegirEtiquetas chicas puestas={p.a === 'etiqueta' && p.av ? [p.av] : []} tocar={(t) => ed.aQuien(p.id, 'etiqueta', t)} />}
            </Plegable>
            <Plegable Icono={UserX} titulo="Dejar afuera" resumen={p.exc.length ? p.exc.join(', ') : 'A nadie más'}>
                <ElegirEtiquetas chicas puestas={p.exc} tocar={excluir} />
            </Plegable>
        </>
    );
}

/** `antes`: cómo le fue la última vez. `aca`: el texto se escribe en el panel (teléfono) y no en la tarjeta.
 *  `hacer`: {cerrar, boton(id), plantilla(), programar(), abrir(id)}. */
export default function PanelMensaje({ p, ed, antes, aca, hacer }) {
    const { clase, fichas } = useBc();
    const pl = esPlantilla(p);
    const ficha = pl ? fichas.ficha(p.pl) : null;
    const [estado, IcoEstado, color] = ficha ? ESTADO_PLANTILLA[ficha.st] : [p.pl ? (ficha === null ? 'Ya no existe en Meta' : 'Sin datos de Meta') : 'Tocá para elegirla', p.pl ? AlertTriangle : Plus, 'wa'];
    const suelto = ed.sueltos.has(p.id);
    const errores = ed.errores.filter((e) => e.id === p.id);
    if (p.ya) return <><Cabeza cerrar={hacer.cerrar}><h3 className="el k-cre">{p.n}</h3></Cabeza><ComoLeFue p={p} ed={ed} /></>;
    const cambiarTipo = (v) => { if (v === 'p' && !pl) hacer.plantilla(); else if (v === 'm' && pl) ed.aMensaje(p.id); };
    return (
        <>
            <Cabeza cerrar={hacer.cerrar}>
                <Interruptor etiqueta="Mensaje activo" prendido={p.on} onCambio={(on) => ed.enPaso(p.id, (q) => { q.on = on; })} />
                <input className="ti k-cre" type="text" autoComplete="off" maxLength={60} aria-label="Nombre" value={p.n} onChange={(e) => ed.enPaso(p.id, (q) => { q.n = e.target.value; }, 'n')} />
            </Cabeza>
            {errores.map((e) => <p key={e.t} className="pr k-prc"><Ico de={AlertTriangle} s /><span>{e.t}</span></p>)}
            {suelto && <div className="pr"><span>Todavía no está programado</span><Boton onClick={hacer.programar}>Programar</Boton></div>}
            <Grupo lleno nombre="Qué sale" ops={[['p', 'Plantilla'], ['m', 'Mensaje']]} valor={pl ? 'p' : 'm'} onCambio={cambiarTipo} />
            <p className="nt">{pl ? 'Le llega a cualquiera' : 'Solo a quien respondió en las últimas 24 h'}</p>
            {pl ? (
                <>
                    <button type="button" className="elp" onClick={hacer.plantilla}><Ico de={IcoEstado} s className={color} /><span><b className="el">{p.pl || 'Elegir plantilla'}</b><small>{estado}</small></span><em>{p.pl ? 'Cambiar' : 'Elegir'}</em></button>
                    <Datos p={p} ed={ed} />
                </>
            ) : <Texto p={p} ed={ed} aca={aca} />}
            <Botones p={p} ed={ed} abrirBoton={hacer.boton} />
            <AntesLeFue p={p} z={antes} />
            <Plegable Icono={Clock} titulo="Cuándo" resumen={p.modo === 'ahora' ? 'Al programar' : diaHora(momento(p, clase))}>
                <Cuando p={p} clase={clase} cambiar={(f) => ed.enPaso(p.id, f, 'cuando')} />
            </Plegable>
            <Quien p={p} ed={ed} />
            <div className="f"><Boton Icono={Copy} onClick={() => hacer.abrir(ed.duplicar(p.id))}>Duplicar</Boton><Boton tono="g" Icono={Trash2} onClick={() => { hacer.cerrar(); ed.quitar(p.id); }}>Quitar</Boton></div>
        </>
    );
}
