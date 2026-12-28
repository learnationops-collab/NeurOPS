// El panel de un botón: su texto y qué pasa cuando lo tocan. Y el de lo que contesta solo.
import { Check, ChevronLeft, Clock, ExternalLink, Phone, Reply, Trash2, Users } from 'lucide-react';
import { toast } from '../../../../components/standard';
import { useBc } from '../contexto';
import { Boton, Campo, Ico } from '../../piezas';
import { cuelga, respuestas } from '../arbol';
import Contestar, { AlAbrir, LARGO } from '../Contestar';
import { contesta, esPlantilla, linkBien } from '../revisar';
import { Cabeza } from './PanelMensaje';

/** `hacer`: {cerrar, volver, contestar(bid), sumar(bid), abrir(pid), elegido(bid)}. */
export function PanelBoton({ p, b, ed, hacer }) {
    const libre = !esPlantilla(p);
    const sigue = cuelga(ed.f.pasos, p.id, b.id);
    const re = contesta(b);
    const [resp, link] = [b.tipo === 'resp', b.tipo === 'link'];
    const alSetter = () => {
        if (sigue) { toast(`Primero quitá «${sigue.n}», que cuelga de este botón`, 'error'); return; }
        if (link) hacer.elegido(ed.tipoBoton(p.id, b.id, 'resp'));
        else if (b.re) ed.alSetter(p.id, b.id, 'Ahora va al setter');
    };
    const cuando = [
        resp && ['re', 'Contestar al toque', re ? 'Listo, tocá para editarla' : 'Un texto apenas lo tocan', Reply, !!re, () => hacer.contestar(b.id)],
        resp && ['des', 'Mandar un mensaje después', sigue ? `Sigue «${sigue.n}»` : 'Dolor, caso, link…', Clock, !!sigue, () => (sigue ? hacer.abrir(sigue.id) : hacer.sumar(b.id))],
        libre && (link || (p.bt.length === 1 && !re && !sigue)) && ['link', 'Abrir un link', 'Lleva a una página', ExternalLink, link, () => link || hacer.elegido(ed.tipoBoton(p.id, b.id, 'link'))],
        (resp || (libre && link)) && ['set', 'Pasarlo al setter', 'No contesta nada solo', Users, resp && !re && !sigue, alSetter],
        !libre && link && ['link', 'Abre un link', b.url || 'El de la plantilla', ExternalLink, true, null],
        !libre && b.tipo === 'tel' && ['tel', 'Llama por teléfono', b.url, Phone, true, null],
    ].filter(Boolean);
    return (
        <>
            <Cabeza cerrar={hacer.cerrar}><Boton tono="g" Icono={ChevronLeft} etiqueta="Volver al mensaje" onClick={hacer.volver} /><h3 className="el k-cre">Editar botón</h3></Cabeza>
            <label>Texto del botón<input type="text" autoComplete="off" maxLength={libre ? LARGO : 25} placeholder="Darme acceso…" readOnly={!libre} value={b.t} onChange={(e) => ed.boton(p.id, b.id, (x) => { x.t = e.target.value; }, 't')} /></label>
            {!libre && <p className="nt">Este texto viene de la plantilla</p>}
            <Campo rotulo="Cuando lo tocan">
                {cuando.map(([k, t, x, Icono, on, ir]) => (
                    <button key={k} type="button" className="elp" aria-pressed={on} disabled={!ir} onClick={ir || undefined}><Ico de={Icono} s /><span><b className="el">{t}</b><small className="el">{x}</small></span>{on ? <Ico de={Check} s /> : <span />}</button>
                ))}
            </Campo>
            {libre && link && (
                <>
                    <label>Link<input type="text" inputMode="url" spellCheck={false} autoComplete="off" placeholder="https://…" value={b.url} aria-invalid={!linkBien(b.url)} onChange={(e) => ed.boton(p.id, b.id, (x) => { x.url = e.target.value; }, 'url')} /></label>
                    <div className="f fw k-vars">{['meet', 'grupo'].map((v) => <Boton key={v} className="sm2" aria-pressed={b.url === `{${v}}`} onClick={() => ed.boton(p.id, b.id, (x) => { x.url = `{${v}}`; })}>{v === 'meet' ? 'El Meet de la clase' : 'El grupo'}</Boton>)}</div>
                    <AlAbrir des={b.des} destinos={respuestas(p).map((x) => x.t).filter(Boolean)} onCambio={(des) => ed.boton(p.id, b.id, (x) => { x.des = des; }, 'des')} />
                </>
            )}
            <div className="f">{libre && <Boton tono="g" Icono={Trash2} onClick={() => { hacer.volver(); ed.quitarBoton(p.id, b.id); }}>Quitar botón</Boton>}<span className="k-sp" /><Boton tono="p" Icono={Check} onClick={hacer.cerrar}>Listo</Boton></div>
        </>
    );
}

export function PanelRespuesta({ p, b, ed, hacer }) {
    const { F } = useBc();
    const heredada = b.re.her;
    const poner = (re) => ed.boton(p.id, b.id, (x) => { x.re = { ...re, her: false }; }, 're');
    return (
        <>
            <Cabeza cerrar={hacer.cerrar}><Boton tono="g" Icono={ChevronLeft} etiqueta="Volver al mensaje" onClick={hacer.volver} /><h3 className="el k-cre">«{b.t || 'Botón sin texto'}»</h3></Cabeza>
            {heredada && <p className="nt">Es la respuesta de la plantilla. Lo que cambies acá vale solo para este flujo</p>}
            <Contestar re={b.re} onCambio={poner} destinos={respuestas(p).filter((x) => x.id !== b.id).map((x) => x.t).filter(Boolean)} asignables={F.asignables} />
            {!heredada && b.pre && <div><Boton className="sm2" onClick={() => ed.boton(p.id, b.id, (x) => { x.re = { her: true }; })}>Usar la de la plantilla</Boton></div>}
            <div className="f"><Boton tono="g" Icono={Trash2} onClick={() => { hacer.volver(b.id); ed.alSetter(p.id, b.id, 'Respuesta quitada'); }}>Quitar</Boton><span className="k-sp" /><Boton tono="p" Icono={Check} onClick={hacer.cerrar}>Listo</Boton></div>
        </>
    );
}
