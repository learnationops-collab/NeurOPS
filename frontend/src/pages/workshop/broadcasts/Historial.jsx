// Cómo le fue a cada envío de una clase: el embudo de todos juntos y una fila por mensaje.
import { useState } from 'react';
import { AlertTriangle, CalendarPlus, Check, Clock, History, Megaphone, Pause, Pencil, RefreshCw } from 'lucide-react';
import { useWk } from '../contexto';
import { useEnvios } from '../datos/useFlujos';
import { Boton, BotonMenu, Grupo, Hueso, Ico, Menu, Vacio } from '../piezas';
import { useBc } from './contexto';
import { TIPOS, dia, diaHora, miles } from './revisar';

const EMBUDO = [['enviados', 'Enviados'], ['llegaron', 'Llegaron'], ['leyeron', 'Leyeron'], ['respondieron', 'Respondieron'], ['tocaron', 'Tocaron']];
const COLUMNAS = [...EMBUDO, ['bajas', 'Bajas'], ['fallaron', 'Fallaron']];
const ESTADOS = {
    salio: ['Salió', Check, 'ok'], saliendo: ['Saliendo', Clock, 'ok'], programado: ['Programado', Clock, 't2'], pausado: ['En pausa', Pause, 'wa'],
    sin_programar: ['Sin programar', Pencil, 't2'], no_salio: ['No salió', AlertTriangle, 'wa'],
};

function ElegirWorkshop() {
    const { clase, irA } = useBc();
    const { taller, datos, clases } = useWk();
    const [abierto, setAbierto] = useState(false);
    const sig = datos.siguiente;
    const cerca = [{ id: taller.id, fecha: taller.date, va: 'Esta clase' }, ...(sig ? [{ id: sig.id, fecha: sig.fecha, va: 'La que sigue' }] : [])];
    const lista = [...cerca, ...(clases.lista || []).filter((c) => !cerca.some((x) => x.id === c.id)).map((c) => ({ id: c.id, fecha: c.date, va: 'Terminó' }))];
    const elegir = (id) => { setAbierto(false); irA({ bc: 'historial', taller: id === taller.id ? null : id }); };
    return (
        <div className="cam">
            <BotonMenu rotulo="Workshop" valor={dia(clase.fecha)} abierto={abierto} onClick={() => setAbierto(!abierto)} />
            <Menu abierto={abierto} onCerrar={() => setAbierto(false)} etiqueta="Elegir workshop">
                {lista.map((c) => <button key={c.id} type="button" className="mr" aria-pressed={c.id === clase.id} onClick={() => elegir(c.id)}><Ico de={c.id === clase.id ? Check : c.va === 'Terminó' ? History : Clock} s /><b>{dia(c.fecha)}</b><span className="mr-f t2 sm">{c.va}</span></button>)}
            </Menu>
        </div>
    );
}

function Fila({ r, abrir }) {
    const Icono = r.flujo === 'invitacion' ? Megaphone : (TIPOS[r.k] || TIPOS.otro)[1];
    const [estado, IconoEstado, color] = ESTADOS[r.st] || ESTADOS.sin_programar;
    return (
        <tr>
            <th scope="row">{r.flujo ? <button type="button" className="f k-abre" data-tip={r.flujo === 'invitacion' ? 'Abrir la invitación' : 'Abrir en el flujo'} onClick={abrir}><Ico de={Icono} s />{r.n}</button> : <span className="f k-abre"><Ico de={Icono} s />{r.n}</span>}</th>
            <td className="t2">{r.f}</td>
            <td>{r.cu ? diaHora(Date.parse(r.cu)) : '·'}</td>
            <td><span className={`et ${color}`}><Ico de={IconoEstado} s />{estado}</span></td>
            {COLUMNAS.map(([k]) => <td key={k} className={(k === 'fallaron' || k === 'bajas') && r.z?.[k] ? 'wa' : ''}>{r.z ? miles(r.z[k]) : '·'}</td>)}
        </tr>
    );
}

export default function Historial({ barra }) {
    const { clase, irA } = useBc();
    const { datos, error, recargar } = useEnvios(clase.id);
    const [cual, setCual] = useState('todos');
    const todas = datos?.envios || [];
    const clave = (r) => String(r.flujo ?? r.f);   // uno que ya se quitó no tiene número
    const flujos = [...new Map(todas.map((r) => [clave(r), r.f]))];
    const elegido = flujos.some(([id]) => id === cual) ? cual : 'todos';
    const filas = todas.filter((r) => elegido === 'todos' || clave(r) === elegido);
    const suma = (k) => filas.reduce((n, r) => n + (r.z?.[k] || 0), 0);
    const tope = Math.max(1, suma('enviados'));
    const link = datos?.link_clase;
    const abrir = (r) => irA(r.flujo === 'invitacion' ? { bc: 'invitacion' } : { bc: 'flujos', flujo: r.flujo, m: r.paso });
    let cuerpo = null;
    if (!datos) cuerpo = error ? <Vacio Icono={RefreshCw} titulo={error}><Boton onClick={recargar}>Probar de nuevo</Boton></Vacio> : <section className="k-his"><Hueso alto="112px" /><Hueso /></section>;
    else if (!todas.length) cuerpo = <Vacio Icono={History} titulo="Esta clase todavía no tiene envíos" detalle="Cuando programes un flujo, acá ves cómo le va"><Boton onClick={() => irA({ bc: 'flujos' })}>Ver los flujos</Boton></Vacio>;
    else {
        cuerpo = (
            <section className="k-his">
                <div className="pn dosm k-emb" role="group" aria-label="Lo que ya salió">
                    {EMBUDO.map(([k, t]) => <div key={k}><p className="big">{miles(suma(k))}</p><p className="t2 sm">{t}</p><div className="br" style={{ width: `${Math.max(2, (suma(k) / tope) * 100)}%` }} /></div>)}
                    {link && <div data-tip="Link de crear evento|Los que agendaron la clase en su calendario"><p className="big">{miles(link.calendario)}</p><p className="t2 sm">Agendaron el evento</p><p className="f t2 sm k-de"><Ico de={CalendarPlus} s />de {miles(link.visitas)} que lo abrieron</p></div>}
                </div>
                <div className="pn sc tw">
                    <table className="k-tb k-env">
                        <thead><tr>{['Mensaje', 'Flujo', 'Sale', 'Estado', ...COLUMNAS.map((c) => c[1])].map((t) => <th key={t} scope="col">{t}</th>)}</tr></thead>
                        <tbody>{filas.map((r) => <Fila key={r.id} r={r} abrir={() => abrir(r)} />)}</tbody>
                    </table>
                </div>
            </section>
        );
    }
    return (
        <>
            <div className="bh fw">{barra}<ElegirWorkshop />{flujos.length > 1 && <Grupo nombre="Flujo" ops={[['todos', 'Todos'], ...flujos]} valor={elegido} onCambio={setCual} />}</div>
            {cuerpo}
        </>
    );
}
