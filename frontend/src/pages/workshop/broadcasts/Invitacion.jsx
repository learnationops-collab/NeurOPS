// La invitación (la campaña del taller): se arma una vez y sale sola cada día hasta cubrir la lista. Es una sola y va para la
// clase que viene. La hace `app/whatsapp/campana.py`.
import { useState } from 'react';
import { CalendarX, ChevronRight, LayoutTemplate, ListPlus, RefreshCw } from 'lucide-react';
import { toast } from '../../../components/standard';
import { diaCorto, horaAr, nombreDia } from '../../../ventanas/herramientas/broadcastWa/useCampana';
import Cajon from '../cajones/Cajon';
import { useWk } from '../contexto';
import { Boton, Hueso, Ico, Interruptor, Vacio } from '../piezas';
import { useBc } from './contexto';
import Elegir from './lienzo/Elegir';
import { Volver } from './partes';
import { dia, miles } from './revisar';
import VistaPlantilla from './VistaPlantilla';

const AFUERA = [
    ['alumnos', 'Alumnos'], ['clientes', 'Clientes'], ['agendados', 'Agendaron en 30 días'], ['charla', 'Hablando con un setter'], ['descansan', 'Descansan, 3 sin leer'],
    ['bajas', 'Bajas'], ['no_entrega', 'WhatsApp no les entrega'], ['equipo', 'Equipo'], ['ya', 'Ya están en el taller'],
];
const ROTULO = { anterior: 'Taller anterior', opening: 'Opening', libre: 'Margen' };
const alto = (n, max) => ({ height: `${Math.max(3, (n / max) * 100)}%` });

function Dias({ t, hora }) {
    const max = Math.max(1, ...t.calendario.map((d) => d.salio ?? d.plan ?? 0));
    return (
        <ol className="k-cal">
            {t.calendario.map((d) => {
                const n = d.salio ?? d.plan;
                const taller = d.tipo === 'taller';
                const pie = taller ? horaAr(t.inicio_at) || 'Sin hora' : d.tipo !== 'tanda' ? ROTULO[d.tipo] : d.salio != null ? 'Salió' : d.dia === t.ultima ? 'Completa' : hora;
                return (
                    <li key={d.dia} className={taller ? 'es' : d.salio != null ? 'ya' : ''}>
                        <b>{taller ? 'Taller' : d.tipo === 'tanda' && n ? miles(n) : '·'}</b>
                        <span>{(taller || (d.tipo === 'tanda' && n > 0)) && <i style={taller ? undefined : alto(n, max)} />}</span>
                        <small>{diaCorto(d.dia)}</small><small className="t2">{pie}</small>
                    </li>
                );
            })}
        </ol>
    );
}

function Lista({ campana, cerrar }) {
    const { acciones } = useWk();
    const [csv, setCsv] = useState('');
    const [yendo, setYendo] = useState(false);
    const abrir = async (e) => { const caja = e.target; const archivo = caja.files?.[0]; if (archivo) setCsv(await archivo.text()); caja.value = ''; };
    const sumar = () => {
        setYendo(true);
        campana.sumarLista(csv).then((r) => { toast(`${miles(r.sumados)} sumados, ${miles(r.ya_estaban)} ya estaban`, 'success'); cerrar(); })
            .catch(acciones.fallo('No se pudo sumar')).finally(() => setYendo(false));
    };
    return (
        <Cajon titulo="Agregar a la lista" onCerrar={cerrar}>
            <label>Un número por renglón, con el nombre después de una coma<textarea data-foco rows={11} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={'+54 9 11 1234-5678, Laura\n+52 55 1234 5678'} /></label>
            <div className="f"><label className="b sub">Subir CSV<input type="file" accept=".csv,text/csv,text/plain" aria-label="Subir CSV con teléfono y nombre" onChange={abrir} /></label><span className="k-sp" /><Boton tono="p" Icono={ListPlus} disabled={yendo || !csv.trim()} onClick={sumar}>{yendo ? 'Sumando…' : 'Sumar a la lista'}</Boton></div>
        </Cajon>
    );
}

function PorDia({ valor, guardar, disabled }) {
    const [texto, setTexto] = useState(null);
    const n = Math.max(1, Math.min(2000, Math.round(Number(texto ?? valor)) || valor));
    return (
        <form className="f" onSubmit={(e) => { e.preventDefault(); if (n !== valor) guardar(n).then(() => setTexto(null)); }}>
            <label className="f k-seg">Hasta<input type="number" min="1" max="2000" value={texto ?? valor} onChange={(e) => setTexto(e.target.value)} />por día</label>
            {texto != null && n !== valor && <Boton tono="p" type="submit" disabled={disabled}>Guardar</Boton>}
        </form>
    );
}

/** Qué pasa ahora, en una frase. */
function sigue(c, t) {
    if (!c.activa) return 'Está apagada: prendela para que salga sola';
    if (!t.proxima) return `Para este taller no sale nada más: ${t.faltan ? 'no quedan días de campaña' : 'ya se invitó a toda la lista'}`;
    return `${diaCorto(t.proxima.dia)} a las ${c.hora} salen ${miles(t.proxima.n)}${t.ultima && t.ultima !== t.proxima.dia ? `. La lista se completa el ${nombreDia(t.ultima).toLowerCase()}` : ''}`;
}

export default function Invitacion({ campana }) {
    const { fichas, irA } = useBc();
    const { acciones } = useWk();
    const [abierto, setAbierto] = useState('');
    const [yendo, setYendo] = useState(false);
    const volver = <Volver a="Volver a flujos" onClick={() => irA({ bc: 'flujos' })} />;
    const { datos, error } = campana;
    if (!datos) return <><div className="bh">{volver}</div>{error ? <Vacio Icono={RefreshCw} titulo={error}><Boton onClick={campana.recargar}>Probar de nuevo</Boton></Vacio> : <section className="ef"><Hueso /><Hueso /></section>}</>;
    const { config: c, taller: t, hoy } = datos;
    /** Guarda con su «Deshacer». */
    const guardar = (cambios, dice) => {
        const antes = Object.fromEntries(Object.keys(cambios).map((k) => [k, c[k]]));
        setYendo(true);
        return campana.guardar(cambios).then(() => acciones.hecho(dice, { deshacer: () => campana.guardar(antes), rehacer: () => campana.guardar(cambios) }))
            .catch(acciones.fallo('No se pudo guardar')).finally(() => setYendo(false));
    };
    const seguir = () => { setYendo(true); campana.seguir().then(() => toast('Sale el resto', 'success')).catch(acciones.fallo('No se pudo mandar')).finally(() => setYendo(false)); };
    const nombre = t?.plantilla || c.plantilla;
    const ficha = fichas.ficha(nombre);
    const valor = (k) => (k === 'nombre' ? 'Laura' : t?.variables?.[k] || `{${k}}`);
    const texto = (ficha?.tx || '').replace(/\{\{(\d+)\}\}/g, (todo, n) => (c.parametros[n - 1] ? valor(c.parametros[n - 1]) : todo));
    const rota = c.variantes.length > 1;
    const cifras = t && [
        [t.en_lista, 'En la lista', c.etiqueta], [t.invitados, 'Ya invitados', 'para este taller'], [t.faltan, 'Faltan', t.ultima ? `salen hasta el ${nombreDia(t.ultima).toLowerCase()}` : 'no quedan días'],
        [t.sumaron, 'Se sumaron', 'tocaron «Darme acceso»'], [(t.afuera.bajas || 0) + (t.afuera.no_entrega || 0), 'Salieron', `${t.afuera.bajas || 0} bajas, ${t.afuera.no_entrega || 0} no reciben`],
    ];
    const afuera = t ? AFUERA.filter(([k]) => t.afuera[k] > 0) : [];
    return (
        <>
            <div className="bh">
                {volver}
                <h2 className="k-tis">Invitación</h2>
                {t && <span className="t2">{dia(t.fecha)}, {horaAr(t.inicio_at) || 'sin hora'}</span>}
                <span className="k-sp" />
                <Boton Icono={ListPlus} onClick={() => setAbierto('lista')}>Agregar a la lista</Boton>
                <span className={`et ${c.activa ? 'ok' : 'wa'}`}>{c.activa ? 'Activa' : 'Apagada'}</span>
                <Interruptor etiqueta="Invitación activa" prendido={c.activa} disabled={yendo} onCambio={(si) => guardar({ activa: si }, si ? 'Invitación activa' : 'Invitación apagada')} />
            </div>
            <section className="ef k-inv">
                {!t ? <Vacio Icono={CalendarX} titulo="No hay un taller por delante" /> : (
                    <div className="sc k-inv-a">
                        {t.falta && <div className="pr"><span>{t.falta}: la invitación no sale hasta cargarlo</span></div>}
                        {t.frenada && <div className="pr"><span>Se frenó después de la prueba: {t.frenada}</span><Boton disabled={yendo} onClick={seguir}>Mandar el resto</Boton></div>}
                        {c.unica && <div className="pr"><span>Sale toda junta el {dia(c.unica)} y ningún otro día</span><Boton disabled={yendo} onClick={() => guardar({ unica: null }, 'Vuelve a repartirse por día')}>Repartir por día</Boton></div>}
                        <div className="pn dosm k-5c">{cifras.map(([n, de, detalle]) => <p key={de}><b className="big">{miles(n)}</b><span className="k-blq k-de5">{de}</span><span className="nt k-blq el" title={detalle}>{detalle}</span></p>)}</div>
                        <div className="pn k-dias">
                            <p className="k-frase">{sigue(c, t)}</p>
                            <Dias t={t} hora={c.hora} />
                            <div className="f fw k-dias-p"><PorDia key={c.por_dia} valor={c.por_dia} disabled={yendo} guardar={(n) => guardar({ por_dia: n }, 'Guardado')} /><span className="nt">Hoy quedan {miles(Math.max(0, hoy.tope - hoy.usados))} de {miles(hoy.tope)} envíos en el número</span></div>
                        </div>
                        {afuera.length > 0 && <div className="pn k-afu"><b className="k-fut">Quedan afuera</b><ul className="ft">{afuera.map(([k, de]) => <li key={k} className="op opi k-fija">{de}<span className="t2">{miles(t.afuera[k])}</span></li>)}</ul></div>}
                    </div>
                )}
                <aside className="k-tel" aria-label="Lo que ve la persona">
                    {rota ? <p className="k-rota"><b className="el">{nombre}</b><span className="nt k-blq">Rota entre {c.variantes.length} variantes, una por taller</span></p>
                        : <button type="button" className="elp" onClick={() => setAbierto('plantilla')}><Ico de={LayoutTemplate} /><span><b className="el">{nombre || 'Elegir plantilla'}</b><small>Cambiar la plantilla</small></span><Ico de={ChevronRight} s /></button>}
                    {ficha ? <VistaPlantilla X={ficha} texto={texto} hora={c.hora} /> : ficha === null ? <Vacio Icono={LayoutTemplate} titulo="Esa plantilla no está aprobada" /> : fichas.listo ? <Vacio Icono={LayoutTemplate} titulo={fichas.problema || 'No se pudo cargar la plantilla'} /> : <Hueso />}
                </aside>
                {abierto === 'plantilla' && <Elegir titulo="Plantilla de la invitación" puesta={nombre} cerrar={() => setAbierto('')} nueva={() => irA({ bc: 'plantillas', pl: 'nueva' })} elegir={(n) => { setAbierto(''); if (n !== c.plantilla) guardar({ plantilla: n }, 'Plantilla cambiada'); }} />}
            </section>
            {abierto === 'lista' && <Lista campana={campana} cerrar={() => setAbierto('')} />}
        </>
    );
}
