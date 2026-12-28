// «Esta clase» y «Clase siguiente»: día, hora, grupos y Meet. La siguiente se puede sacar o volver a poner.
import { useState } from 'react';
import { CalendarX, Undo2 } from 'lucide-react';
import Cajon from './Cajon';
import { Boton } from '../piezas';
import { useWk } from '../contexto';
import { formDe } from '../datos/acciones';
import { NOMBRE_ZONA, ZONAS, diaCorto, horaEn } from '../datos/useWorkshopDari';
import { aInicioUtc } from '../../admin/workshop/agendaTaller';

const TODOS = [['whatsapp_url', 'Grupo de nuevos'], ['whatsapp_url_antiguos', 'Grupo de antiguos'], ['meet_url', 'Google Meet']];
const malo = (v) => v.trim() && !/^https:\/\/\S+$/.test(v.trim());

function Formulario({ taller, siguiente, onListo }) {
    const { acciones } = useWk();
    const LINKS = siguiente ? TODOS.slice(0, 2) : TODOS;   // el Meet se repite de una clase a la otra
    const inicial = formDe(taller);
    const [f, setF] = useState(() => ({ ...inicial, fecha: inicial.inicio_at.slice(0, 10) || taller.date, hora: inicial.inicio_at.slice(11) }));
    const [ocupado, setOcupado] = useState(false);
    const poner = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
    const inicio = f.fecha && f.hora ? aInicioUtc(f.fecha, f.hora) : null;
    const igual = f.whatsapp_url.trim() && f.whatsapp_url.trim() === f.whatsapp_url_antiguos.trim();
    const falta = !inicio ? 'Falta la fecha o la hora' : LINKS.some(([k]) => malo(f[k])) ? 'Hay un link que no empieza con https://' : '';
    const correr = (p) => { setOcupado(true); p.then((ok) => ok && onListo()).finally(() => setOcupado(false)); };
    const guardar = (e) => {
        e.preventDefault();
        const links = Object.fromEntries(LINKS.map(([k]) => [k, f[k].trim()]));
        correr(acciones.guardarClase(taller, { inicio_at: `${f.fecha}T${f.hora}`, ...links }));
    };
    return (
        <form className="col-16" onSubmit={guardar}>
            <div className="f dos"><label>Fecha<input type="date" value={f.fecha} onChange={poner('fecha')} data-foco /></label><label>{`Hora de ${NOMBRE_ZONA}`}<input type="time" value={f.hora} onChange={poner('hora')} /></label></div>
            {inicio && <p className="f fw zns">{ZONAS.map((z) => <span key={z.zona} className="sm">{horaEn(inicio, z.zona)} {z.rotulo}</span>)}</p>}
            {LINKS.map(([k, rotulo]) => (
                <label key={k}>{rotulo}<input type="url" autoComplete="off" spellCheck={false} placeholder="https://" value={f[k]} onChange={poner(k)} aria-invalid={!!malo(f[k])} />{malo(f[k]) && <span className="wa">Tiene que empezar con https://</span>}</label>
            ))}
            {igual && <p className="wa sm">Es el mismo link en los dos grupos</p>}
            <button type="submit" className="b p" disabled={ocupado || !!falta} title={falta || undefined}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
            {siguiente && <Boton tono="g" Icono={CalendarX} disabled={ocupado} onClick={() => correr(acciones.saltear({ id: taller.id, fecha: taller.date }))}>No hay clase esa semana</Boton>}
        </form>
    );
}

export default function ClaseCajon({ siguiente, onCerrar }) {
    const { taller, datos, acciones } = useWk();
    const s = datos.siguiente;
    const cual = siguiente ? s && { ...s, date: s.fecha } : taller;
    const salteadas = datos.salteadas || [];
    return (
        <Cajon titulo={siguiente ? 'Clase siguiente' : 'Esta clase'} onCerrar={onCerrar}>
            {cual ? <Formulario key={cual.id} taller={cual} siguiente={siguiente} onListo={onCerrar} /> : <p className="t2">No hay otra clase por delante.</p>}
            {siguiente && salteadas.length > 0 && (
                <div className="col">
                    <p className="t2 sm fuerte">Semanas sin clase</p>
                    {salteadas.map((x) => { const fecha = x.fecha || x; return <div key={fecha} className="pn av-i"><p>{diaCorto(fecha)}</p><Boton Icono={Undo2} onClick={() => acciones.reponer(fecha)}>Volver a ponerla</Boton></div>; })}
                </div>
            )}
        </Cajon>
    );
}
