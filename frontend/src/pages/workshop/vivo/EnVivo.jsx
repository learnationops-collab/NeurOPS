// En vivo (ADR-W652): la clase mientras pasa. La curva contra la anterior, quién está y desde cuándo, el pitch y quién agendó.
// Cuando termina queda igual, y desde el menú se ve cualquiera de las anteriores.
import { Suspense, lazy, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CalendarPlus, Check, Clock, History, Users, Video } from 'lucide-react';
import { toast } from '../../../components/standard';
import { useReloj, useWk } from '../contexto';
import { BotonMenu, Hueso, Ico, Menu, Vacio } from '../piezas';
import Agendaron from './Agendaron';
import Curva from './Curva';
import Gente, { enPitch } from './Gente';
import Persona from './Persona';
import Pitch from './Pitch';
import { useEnsayo } from './ensayo';
import { duracion } from '../datos/tiempo';
import { useSala, useTurnos } from '../datos/useSala';
import { diaCorto } from '../datos/useWorkshopDari';

const FichaLeadModal = lazy(() => import('../../../components/ficha/FichaLeadModal'));
const dia = (f) => diaCorto(f).replace(/[,.]/g, '');

function cifrasDe(d) {
    const pico = Math.max(0, ...d.curva.map(([, n]) => n));
    const vivo = d.minuto != null;
    const ahora = d.curva.length ? d.curva[d.curva.length - 1][1] : 0;
    return [
        vivo ? [Users, ahora, 'en la sala', `entraron ${d.gente.length}`] : [Users, d.gente.length, 'vinieron', `pico de ${pico}`],
        ...(d.pitch.inicio ? [[Video, d.gente.filter((p) => enPitch(p, d)).length, 'en el pitch', d.anterior?.pitch ? `${d.anterior.pitch.n} la anterior` : 'primera registrada']] : []),
        [History, d.gente.filter((p) => p.veces > 1).length, 'repitientes', 'misma cuenta'],
        [CalendarPlus, d.agendas.length, d.agendas.length === 1 ? 'agendó' : 'agendaron', 'una llamada'],
    ];
}

function Elegir({ taller, vista, enVivo, clases, onElegir }) {
    const [abierto, setAbierto] = useState(false);
    const ahora = useReloj();
    const falta = Date.parse(taller.inicio_at) - ahora;
    const elegir = (id) => { setAbierto(false); onElegir(id); };
    return (
        <div className="cam">
            <BotonMenu rotulo="Workshop" valor={dia(vista.fecha)} abierto={abierto} onClick={() => setAbierto(!abierto)} />
            <Menu abierto={abierto} onCerrar={() => setAbierto(false)} etiqueta="Elegir workshop">
                <button type="button" className="mr" aria-pressed={vista.id === taller.id} onClick={() => (enVivo || falta <= 0 ? elegir(taller.id) : toast('Se abre sola cuando empieza la clase'))}>
                    <Ico de={vista.id === taller.id ? Check : enVivo ? Video : Clock} s /><b>{dia(taller.date)}</b><span className="mr-f">{enVivo ? 'En vivo' : falta > 0 ? `en ${duracion(falta)}` : 'Terminó'}</span>
                </button>
                {(clases.lista || []).map((c) => (
                    <button key={c.id} type="button" className="mr" aria-pressed={c.id === vista.id} onClick={() => elegir(c.id)}>
                        <Ico de={c.id === vista.id ? Check : Video} s /><b>{dia(c.date)}</b>
                        <span className="f" data-tip="Vinieron"><Ico de={Users} s className="t2" titulo="Vinieron" />{c.show_up || 0}</span><span className="f" data-tip="Agendaron"><Ico de={CalendarPlus} s className="ok" titulo="Agendaron" />{c.agendas_exitosas || 0}</span>
                    </button>
                ))}
            </Menu>
        </div>
    );
}

export default function EnVivo() {
    const { taller, enVivo, clases } = useWk();
    const [elegida, setElegida] = useState(null);
    const [filtro, setFiltro] = useState('todos');
    const [q, setQ] = useState('');
    const [persona, setPersona] = useState(null);
    const [ficha, setFicha] = useState(null);
    const sala = useSala(elegida ?? taller.id, enVivo && (elegida == null || elegida === taller.id));
    const { dias: turnos } = useTurnos();
    const ensayo = useEnsayo({ base: sala.datos?.minuto == null ? sala.datos : null, taller, turnos });
    const d = ensayo.datos || sala.datos;
    const elegir = (id) => { ensayo.salir(); setElegida(id === taller.id ? null : id); setPersona(null); setQ(''); setFiltro('todos'); };
    if (!d) return <main className="main viv">{sala.error ? <Vacio Icono={AlertTriangle} titulo={sala.error} detalle="Se vuelve a intentar solo" /> : <><Hueso alto="52px" /><Hueso /></>}</main>;
    if (!d.taller) return <main className="main"><Vacio Icono={Video} titulo="Se ve desde una hora antes de la clase" detalle="Acá aparece quién entra, minuto a minuto" /></main>;
    const vivo = d.minuto != null;
    const p = d.gente.find((x) => x.clave === persona);
    const deAgenda = (a) => {
        if (a.clave && d.gente.some((x) => x.clave === a.clave)) setPersona(a.clave);
        else if (a.person_uuid) setFicha(a.person_uuid);
        else toast(`${a.nombre} no figura en la sala`);
    };
    return (
        <main className="main viv">
            <section className="f fw viv-c">
                {vivo && <p className={`env${ensayo.datos ? ' env--e' : ''}`}><i />{ensayo.datos ? 'Ensayo' : 'En vivo'}<b>min {Math.max(0, Math.round(d.minuto))}</b></p>}
                <Elegir taller={taller} vista={d.taller} enVivo={enVivo} clases={clases} onElegir={elegir} />
                {cifrasDe(d).map(([Icono, n, t, x]) => <p key={t} className="f cif"><Ico de={Icono} className="t2" /><b className="big">{n}</b><span className="t2 sm">{t}<br />{x}</span></p>)}
            </section>
            <section className="viv-g">
                <Curva datos={d} />
                <Gente datos={d} filtro={filtro} setFiltro={setFiltro} q={q} setQ={setQ} elegida={p?.clave} onElegir={setPersona} />
            </section>
            <aside className="lad">
                <div className="col-14">
                    <Pitch datos={vivo ? d : null} marcar={ensayo.datos ? ensayo.marcar : sala.marcarPitch} ensayo={ensayo} inicio={taller.inicio_at} enVivo={enVivo}
                        viendoOtra={enVivo && !ensayo.datos && elegida != null} onVerVivo={() => elegir(taller.id)} />
                    {!ensayo.datos && (sala.error || d.sin_meet) && <p className="pr"><Ico de={AlertTriangle} s /><span>{sala.error || 'Meet no responde: la lista puede estar vieja'}</span></p>}
                </div>
                {p ? <Persona key={p.clave} p={p} datos={d} sala={sala} soloVer={!!ensayo.datos} onFicha={setFicha} onCerrar={() => setPersona(null)} />
                    : <Agendaron agendas={d.agendas} turnos={turnos} onElegir={deAgenda} />}
            </aside>
            {ficha && createPortal(<Suspense fallback={null}><FichaLeadModal personUuid={ficha} onCerrar={() => setFicha(null)} /></Suspense>, document.body)}
        </main>
    );
}
