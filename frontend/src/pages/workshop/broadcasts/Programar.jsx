// El último paso de un flujo: todo de un vistazo, lo que falta y el botón que lo programa.
import { useState } from 'react';
import { AlertTriangle, Check, ChevronRight, Clock, Pause } from 'lucide-react';
import { useWk } from '../contexto';
import { Boton, Campo, Grupo, Ico, plural } from '../piezas';
import { useBc } from './contexto';
import { Linea } from './partes';
import { TIPOS, diaHora, esPlantilla, faltaPara, miles, momento, tieneRespuestas } from './revisar';

const A_LA_VISTA = 5;
const Cifra = ({ n, de, chica }) => <p><b className={chica ? 'k-cif' : 'big'}>{n}</b><span className="nt k-blq">{de}</span></p>;

function PorDia({ f, ed }) {
    const [texto, setTexto] = useState(null);
    const escribir = (v) => { setTexto(v); if (Number(v) > 0) ed.mod((c) => { c.lote = Math.min(2000, Math.round(Number(v))) || 1; }, 'lote'); };
    return <label className="f k-seg">Hasta<input type="number" min="1" max="2000" data-deshace value={texto ?? f.lote} onBlur={() => setTexto(null)} onChange={(e) => escribir(e.target.value)} />por día</label>;
}

export default function Programar({ ed, irPaso }) {
    const { f, id, orden, errores, sueltos } = ed;
    const { F, clase } = useBc();
    const { acciones } = useWk();
    const [yendo, setYendo] = useState(false);
    const van = orden.filter((p) => p.on);
    const alProgramar = (p) => p.modo === 'ahora' && !p.ya;
    const cuando = (p) => (!p ? '·' : alProgramar(p) ? 'Al programar' : diaHora(momento(p, clase)));
    const corto = (p) => { const [d, , h] = cuando(p).split(' '); return alProgramar(p) ? 'Ahora' : `${d} ${h}`; };
    const personas = f.gente?.se_puede || 0;
    const cuelgan = van.filter((p) => p.a === 'tocaron').length;
    const sola = van.filter((p) => esPlantilla(p) && tieneRespuestas(p)).length === 1;
    const falta = f.on ? '' : faltaPara(f, errores);
    const yaMismo = van.filter(alProgramar).length;
    const quedan = F.hoy ? Math.max(0, F.hoy.tope - F.hoy.usados) : null;
    const con = (promesa) => { setYendo(true); return promesa.finally(() => setYendo(false)); };
    const programar = () => con(ed.prender());
    const repetir = (si) => con(F.repetir(id, si).then(() => acciones.hecho(si ? 'Se usa en todos los workshops' : 'Queda solo en este workshop', { deshacer: () => F.repetir(id, !si), rehacer: () => F.repetir(id, si) })).catch(acciones.fallo('No se pudo cambiar')));
    const otra = () => { const r = ed.rescate(); if (r) irPaso(0, { suma: `${r.p}|${r.b}` }); };

    return (
        <section className="ef">
            <div className="k-res">
                <div className="pn dosm k-4c">
                    <Cifra n={van.length} de={van.length === 1 ? 'mensaje' : 'mensajes'} /><Cifra n={miles(personas)} de={personas === 1 ? 'persona' : 'personas'} />
                    <Cifra chica n={cuando(van[0])} de="sale el primero" /><Cifra chica n={cuando(van.at(-1))} de="sale el último" />
                </div>
                <div className="pn k-lin"><Linea f={f} clase={clase} /></div>
                <div className="pn sc k-rev">
                    {!errores.length && van.length > 0 && <p className="f ok k-ok"><Ico de={Check} />Textos, botones, links y horas están bien</p>}
                    {errores.slice(0, A_LA_VISTA).map((e) => <button key={`${e.id}${e.t}`} type="button" className="k-st" onClick={() => irPaso(0, { m: e.id })}><Ico de={AlertTriangle} s className="wa" /><span><b>{e.n}</b><span className="nt k-blq">{e.t}</span></span><Ico de={ChevronRight} s /></button>)}
                    {errores.length > A_LA_VISTA && <p className="nt">{errores.length - A_LA_VISTA} más en el mapa</p>}
                    {cuelgan > 0 && sola && <div className="pr"><span>Quien no toque el botón de la plantilla no recibe {cuelgan === 1 ? 'el otro mensaje' : `los otros ${cuelgan} mensajes`}</span><Boton onClick={otra}>Sumar otra plantilla</Boton></div>}
                    <div className="seq">
                        {orden.map((p) => <button key={p.id} type="button" className={p.on ? '' : 'no'} onClick={() => irPaso(0, { m: p.id })}><Ico de={p.ya ? Check : (TIPOS[p.k] || TIPOS.otro)[1]} s className={p.ya ? 'ok' : ''} /><span className="t2 sm">{corto(p)}</span><b className="el">{p.n}</b></button>)}
                    </div>
                </div>
            </div>
            <div className="pn k-osc k-pro">
                <div className="k-pro-a">
                    <Campo rotulo="Se usa en"><Grupo lleno nombre="Se usa en" ops={[[false, 'Solo este workshop'], [true, 'Todos los workshops']]} valor={f.std} onCambio={(v) => v !== f.std && repetir(v)} disabled={yendo} /></Campo>
                    {f.std && !f.principal && <p className="nt">Cada clase nueva trae su copia, apagada</p>}
                    <Campo rotulo="Cómo se reparte"><Grupo lleno nombre="Cómo se reparte" ops={[['todos', 'Todos juntos'], ['lotes', `${miles(f.lote)} por día`]]} valor={f.rep} onCambio={(v) => v !== f.rep && ed.mod((c) => { c.rep = v; })} /></Campo>
                    {f.rep === 'lotes' && <PorDia f={f} ed={ed} />}
                    {quedan != null && <p className="nt">Hoy quedan {miles(quedan)} de {miles(F.hoy.tope)} envíos en el número</p>}
                </div>
                <div className="k-pasa">
                    {falta && <p className="f wa k-falta"><Ico de={AlertTriangle} s />{falta}</p>}
                    {!f.on && !falta && yaMismo > 0 && <p className="nt">{plural(yaMismo, 'mensaje sale', 'mensajes salen')} apenas lo programes</p>}
                    {f.on && <p className="f ok k-ok"><Ico de={Check} />Programado, sale solo</p>}
                    {f.hecho && !f.on && <p className="f ok k-ok"><Ico de={Check} />Ya salió todo</p>}
                    {!f.on && !f.hecho && <Boton tono="p" Icono={Clock} disabled={!!falta || yendo} onClick={programar}>{yendo ? 'Programando…' : 'Programar el flujo'}</Boton>}
                    {f.on && sueltos.size > 0 && <Boton tono="p" Icono={Clock} disabled={yendo} onClick={programar}>{sueltos.size === 1 ? 'Programar el nuevo' : `Programar los ${sueltos.size} nuevos`}</Boton>}
                    {f.on && <Boton Icono={Pause} disabled={yendo} onClick={() => con(ed.pausar())}>Poner en pausa</Boton>}
                </div>
            </div>
        </section>
    );
}
