// «En vivo» (ADR-W652): la clase mientras pasa. La curva contra la anterior, quién está y desde cuándo, el pitch, los
// horarios libres de los closers y quién agendó. Cuando termina, queda la lista de quienes vieron el pitch y no agendaron.
import { Suspense, lazy, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle } from 'lucide-react';
import { Button, EmptyState, toast } from '../../../components/standard';
import { abrirVentana, minimizarVentana } from '../../ventanasStore';
import CurvaSala, { TablaSala } from './CurvaSala';
import ListaSala from './ListaSala';
import { estaba, horaDe, llamadaDe, useSala, useTurnos } from './useSala';
import { ZONA_TALLER, diaCorto, horaEn, mensajeDe } from './useWorkshopDari';
import './sala.css';

const FichaLeadModal = lazy(() => import('../../../components/ficha/FichaLeadModal'));
const MAX_HORARIOS = 8;

function Cifra({ n, titulo, nota }) {
    return <div className="sl-cifra"><b>{n}</b><span>{titulo}</span>{nota && <small>{nota}</small>}</div>;
}

export function BotonPitch({ datos, sala }) {
    const [ocupado, setOcupado] = useState(false);
    const { inicio, fin } = datos.pitch;
    if (datos.minuto == null || datos.minuto < 0) return null;
    const marcar = (momento, texto) => {
        setOcupado(true);
        sala.marcarPitch(momento).then(() => toast(texto, 'success'))
            .catch((e) => toast(mensajeDe(e, 'No se pudo marcar'), 'error')).finally(() => setOcupado(false));
    };
    const hora = (m) => horaDe(datos.taller.inicio_at, m.minuto);
    return (
        <div className="sl-pitch">
            {inicio && <span className="tb-nota">Pitch desde las {hora(inicio)}{fin ? ` hasta las ${hora(fin)}` : ''}</span>}
            {inicio && <Button size="md" variant="ghost" disabled={ocupado} onClick={() => marcar('inicio', 'Inicio del pitch corregido')}>Empezó recién ahora</Button>}
            {!inicio && <Button size="md" variant="primary" disabled={ocupado} onClick={() => marcar('inicio', 'Inicio del pitch anotado')}>Empezó el pitch</Button>}
            {inicio && !fin && <Button size="md" variant="primary" disabled={ocupado} onClick={() => marcar('fin', 'Fin del pitch anotado')}>Terminó el pitch</Button>}
        </div>
    );
}

function Resumen({ datos, sala }) {
    const { gente, pitch, anterior, agendas, minuto } = datos;
    const pico = datos.curva.reduce((m, [, n]) => Math.max(m, n), 0);
    const volvieron = gente.filter((p) => p.veces > 1).length;
    const enPitch = pitch.inicio && gente.filter((p) => estaba(p, pitch.inicio.minuto)).length;
    return (
        <div className="sl-resumen">
            <Cifra n={gente.length} titulo={minuto != null ? 'entraron hasta ahora' : 'vinieron'} nota={`pico de ${pico}`} />
            {pitch.inicio && <Cifra n={enPitch} titulo="al empezar el pitch" nota={anterior?.pitch && `${anterior.pitch.n} la clase anterior`} />}
            <Cifra n={volvieron} titulo="ya vinieron antes" nota="con la misma cuenta de Google" />
            {(pitch.inicio || agendas.length > 0) && <Cifra n={agendas.length} titulo={agendas.length === 1 ? 'agendó' : 'agendaron'} />}
            <BotonPitch datos={datos} sala={sala} />
        </div>
    );
}

function Turnos() {
    const { dias, error } = useTurnos();
    if (!dias) return <p className="tb-nota">{error || 'Calculando los horarios…'}</p>;
    if (!dias.length) return <p className="tb-nota">El link de Workshop no ofrece ningún día.</p>;
    return dias.map((d) => {
        const horas = d.horarios.map((t) => horaEn(t, ZONA_TALLER));
        return (
            <div key={d.dia} className="sl-dia">
                <b>{diaCorto(d.dia)}</b>
                <p>
                    <strong>{horas.length ? `${horas.length} ${horas.length === 1 ? 'libre' : 'libres'}` : 'Sin horarios'}</strong>
                    {horas.length > 0 && <span>{horas.slice(0, MAX_HORARIOS).join(', ')}{horas.length > MAX_HORARIOS ? ` y ${horas.length - MAX_HORARIOS} más` : ''}</span>}
                    {d.closers.length > 0 && <span>{d.closers.join(' y ')}</span>}
                </p>
            </div>
        );
    });
}

function Agendas({ datos }) {
    if (!datos.agendas.length) return <p className="tb-nota">{datos.minuto != null ? 'Nadie todavía. Aparecen acá cuando reservan.' : 'Nadie agendó desde esta clase.'}</p>;
    const nombres = new Map(datos.gente.map((p) => [p.clave, p]));
    return [...datos.agendas].reverse().map((a) => {
        const p = nombres.get(a.clave);
        return (
            <div key={a.id} className="sl-ag">
                <b>{a.nombre}</b>
                <p>{llamadaDe(a)}</p>
                <p>Agendó a las {horaEn(a.agendo_at, ZONA_TALLER)}{p ? `, estaba desde las ${horaDe(datos.taller.inicio_at, p.tramos[0][0])}` : ''}</p>
            </div>
        );
    });
}

export default function EnVivo({ taller, fija = false }) {
    const sala = useSala(taller.id);
    const [ficha, setFicha] = useState(null);
    const { datos, error } = sala;
    // La ventana va por encima de la ficha: se minimiza mientras tanto, como en «Buscar lead».
    const verFicha = (uuid) => { setFicha(uuid); if (!fija) minimizarVentana('workshop'); };
    const cerrarFicha = () => { setFicha(null); if (!fija) abrirVentana('workshop'); };
    if (!datos) return <EmptyState title={error || 'Leyendo la sala…'} />;
    if (!datos.taller) return <EmptyState title="Se ve desde una hora antes de la clase" />;
    const otra = datos.taller.id !== taller.id;
    return (
        <div className="sl">
            {otra && <p className="tb-nota">Falta para la próxima clase. Esta es la del {diaCorto(datos.taller.fecha)}.</p>}
            {(error || datos.sin_meet) && (
                <p className="tb-problema"><AlertTriangle aria-hidden="true" /> {error || 'Meet no responde: la lista puede estar vacía o vieja.'}</p>
            )}
            <Resumen datos={datos} sala={sala} />
            <div className="sl-dos">
                <section>
                    <CurvaSala datos={datos} />
                    <ListaSala datos={datos} sala={sala} onFicha={verFicha} />
                    {!datos.exacta && <p className="tb-nota sl-pie">Durante la clase, a quien sale y vuelve se lo ve de corrido. Las salidas exactas aparecen unas tres horas después del inicio.</p>}
                    <TablaSala datos={datos} />
                </section>
                <aside>
                    <section><h2>Turnos libres</h2><p className="tb-nota">Lo que ofrece ahora el link de Workshop, en hora de Brasil</p><Turnos /></section>
                    <section><h2>Agendaron</h2><Agendas datos={datos} /></section>
                </aside>
            </div>
            {ficha && createPortal(
                <Suspense fallback={null}><FichaLeadModal personUuid={ficha} onCerrar={cerrarFicha} /></Suspense>, document.body)}
        </div>
    );
}
