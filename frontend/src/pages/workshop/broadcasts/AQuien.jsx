// A quién le llega un flujo: etiquetas, los que agendaron y no cerraron, una lista propia, y quiénes quedan afuera.
import { useState } from 'react';
import { CalendarPlus, ChevronRight, Lock, Tag, Upload, UserX, X } from 'lucide-react';
import { toast } from '../../../components/standard';
import { useWk } from '../contexto';
import { Boton, Hueso, Ico } from '../piezas';
import { useBc } from './contexto';
import ElegirEtiquetas from './ElegirEtiquetas';
import { FUENTES, dia, miles } from './revisar';

const CLASES = 8;
const SIEMPRE = [['bajas', 'Bajas'], ['no_entrega', 'WhatsApp no les entrega']];
const AFUERA = [['agendados', 'Ya agendaron'], ['clientes', 'Clientes'], ['alumnos', 'Alumnos']];

const Fuente = ({ Icono, titulo, rojo, children }) => <div className="pn fu"><span className={`ci${rojo ? ' k-rojo' : ''}`}><Ico de={Icono} /></span><div><b className="k-fut">{titulo}</b>{children}</div></div>;

/** Los que agendaron en clases pasadas y no compraron. Es una sola fuente con todas las clases elegidas. */
function Talleres({ puestas, elegir, disabled }) {
    const { clases } = useWk();
    const { clase } = useBc();
    const [todas, setTodas] = useState(false);
    if (!clases.lista) return clases.error ? <p className="nt k-fuv">{clases.error}</p> : <div className="ft"><Hueso n={4} alto="44px" className="k-hop" /></div>;
    const hay = clases.lista.filter((c) => c.id !== clase.id && c.date < clase.fecha && (c.agendas_exitosas || 0) > (c.sales || 0));
    if (!hay.length) return <p className="nt k-fuv">Todavía no hay clases con agendas sin cerrar</p>;
    const van = todas ? hay : hay.filter((c, i) => i < CLASES || puestas.includes(c.id));
    const tocar = (id) => elegir(puestas.includes(id) ? puestas.filter((x) => x !== id) : [...puestas, id]);
    return (
        <div className="ft">
            {van.map((c) => <button key={c.id} type="button" className="op opi" aria-pressed={puestas.includes(c.id)} disabled={disabled} onClick={() => tocar(c.id)}>{dia(c.date)}<span className="t2">{c.agendas_exitosas - (c.sales || 0)}</span></button>)}
            {hay.length > van.length && <Boton tono="g" onClick={() => setTodas(true)}>Ver {hay.length - van.length} más</Boton>}
        </div>
    );
}

function Etiqueta({ f, guardar }) {
    const [texto, setTexto] = useState(null);
    const soltar = () => { const v = (texto ?? '').trim(); setTexto(null); if (v && v !== f.aud) guardar(v); };
    return <label>Etiqueta que se les pone<input type="text" autoComplete="off" maxLength={60} placeholder="WS 02/01…" value={texto ?? f.aud} onChange={(e) => setTexto(e.target.value)} onBlur={soltar} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></label>;
}

export default function AQuien({ ed, irPaso }) {
    const { f, id } = ed;
    const { F } = useBc();
    const { acciones } = useWk();
    const [yendo, setYendo] = useState(false);
    const g = f.gente || { cargados: 0, descartados: {}, posibles: {}, se_puede: 0 };
    const hacer = (promesa, fallo) => { setYendo(true); return promesa.catch(acciones.fallo(fallo)).finally(() => setYendo(false)); };

    const quitar = (x) => hacer(F.quitarFuente(id, x.id).then((r) => {
        const que = { volver: r.quitada };
        let puesta = null;
        acciones.hecho(`«${x.t}» quitado`, {
            deshacer: () => F.sumarFuente(id, que).then((s) => { puesta = s.flujo.src.at(-1).id; }),
            rehacer: () => F.quitarFuente(id, puesta).then((s) => { que.volver = s.quitada; }),
        });
    }), 'No se pudo quitar');
    /** Suma una fuente y deja cómo sacarla. `dice(carga)`: el aviso. */
    const sumar = (fuente, dice) => {
        const antes = new Set(f.src.map((x) => x.id));
        return hacer(F.sumarFuente(id, fuente).then((r) => {
            const nueva = r.flujo.src.find((x) => !antes.has(x.id));
            const que = { id: nueva?.id, quitada: null };
            const texto = dice ? dice(r.carga) : '';
            if (!nueva) { if (texto) toast(texto, 'success'); return; }
            acciones.hecho(texto, {
                deshacer: () => F.quitarFuente(id, que.id).then((s) => { que.quitada = s.quitada; }),
                rehacer: () => F.sumarFuente(id, { volver: que.quitada }).then((s) => { que.id = s.flujo.src.at(-1).id; }),
            });
        }), 'No se pudo sumar');
    };
    const etiqueta = (nombre) => { const esta = f.src.find((x) => x.k === 'eti' && x.t === nombre); return esta ? quitar(esta) : sumar({ etiqueta: nombre }); };
    const elegidas = f.src.find((x) => x.k === 'ws')?.ws || [];
    const talleres = (ids) => {
        const poner = (lista) => F.sumarFuente(id, { talleres: lista });
        return hacer(poner(ids).then(() => acciones.hecho('', { deshacer: () => poner(elegidas), rehacer: () => poner(ids) })), 'No se pudo cambiar');
    };
    const csv = async (e) => {
        const caja = e.target;
        const archivo = caja.files?.[0];
        if (!archivo) return;
        const texto = await archivo.text();
        caja.value = '';
        if (!texto.split(/\r?\n/).some((l) => (l.match(/\d/g) || []).length >= 8)) { toast('No encontré teléfonos en ese archivo', 'error'); return; }
        sumar({ csv: texto, t: archivo.name.replace(/\.\w+$/, '').slice(0, 60) }, (c) => `${miles(c.sumados)} personas sumadas${c.ya_estaban ? `, ${miles(c.ya_estaban)} ya estaban` : ''}`);
    };
    const renombrar = (nueva) => {
        const antes = f.aud;
        return hacer(F.etiqueta(id, nueva).then(() => (antes ? acciones.hecho('Etiqueta cambiada', { deshacer: () => F.etiqueta(id, antes), rehacer: () => F.etiqueta(id, nueva) }) : null)), 'No se pudo cambiar la etiqueta');
    };
    const afuera = [...SIEMPRE, ...AFUERA].filter(([k]) => g.descartados[k]).map(([k, t]) => `${t} ${miles(g.descartados[k])}`).join(', ');

    return (
        <section className="ef">
            <div className="sc k-fus">
                <Fuente Icono={Tag} titulo="Por etiqueta"><ElegirEtiquetas puestas={f.src.filter((x) => x.k === 'eti').map((x) => x.t)} menos={f.aud ? [f.aud] : []} tocar={etiqueta} disabled={yendo} /></Fuente>
                <Fuente Icono={CalendarPlus} titulo="Agendaron y no cerraron"><Talleres puestas={elegidas} elegir={talleres} disabled={yendo} /></Fuente>
                <Fuente Icono={Upload} titulo="Una lista propia"><div className="ft"><label className="b sub">Subir CSV<input type="file" accept=".csv,text/csv,text/plain" disabled={yendo} aria-label="Subir CSV con teléfono y nombre" onChange={csv} /></label><span className="nt k-med2">Teléfono y nombre</span></div></Fuente>
                <Fuente Icono={UserX} titulo="Dejar afuera" rojo>
                    <div className="ft">
                        {SIEMPRE.map(([k, t]) => <span key={k} className="op opi k-fija" data-tip={`${t}|Quedan afuera siempre`}><Ico de={Lock} s />{t}<span className="t2">{miles(g.posibles[k])}</span></span>)}
                        {AFUERA.map(([k, t]) => <button key={k} type="button" className="op opi" aria-pressed={!!f.desc[k]} onClick={() => ed.mod((c) => { c.desc = { ...c.desc, [k]: !c.desc[k] }; })}>{t}<span className="t2">{miles(g.posibles[k])}</span></button>)}
                    </div>
                </Fuente>
            </div>
            <div className="pn k-osc k-tot">
                <div><b key={g.se_puede} className="k-mega">{miles(g.se_puede)}</b><span className="t2">{g.se_puede === 1 ? 'persona recibe este flujo' : 'personas reciben este flujo'}</span></div>
                <ul className="sc k-src">
                    {f.src.map((x) => <li key={x.id} className="f"><Ico de={FUENTES[x.k] || Tag} s /><span className="el k-cre">{x.t}</span><b className="ok">+{miles(x.c)}</b><Boton tono="g" Icono={X} etiqueta={`Quitar ${x.t}`} disabled={yendo} onClick={() => quitar(x)} /></li>)}
                    {!f.src.length && g.cargados > 0 && <li className="f"><Ico de={Tag} s /><span className="el k-cre">{f.aud}</span><b className="ok k-num">+{miles(g.cargados)}</b></li>}
                    {!f.src.length && !g.cargados && <li className="t2 k-fuv">Tocá una etiqueta, un workshop o subí un CSV.</li>}
                    {g.cargados > g.se_puede && <li className="f t2" data-tip={`Quedan afuera|${afuera}`}><Ico de={X} s /><span className="k-cre">Quedan afuera</span><b className="k-num">−{miles(g.cargados - g.se_puede)}</b></li>}
                </ul>
                <div className="k-pasa"><Etiqueta f={f} guardar={renombrar} /><Boton tono="p" onClick={() => irPaso(2)}>Siguiente<Ico de={ChevronRight} s /></Boton></div>
            </div>
        </section>
    );
}
