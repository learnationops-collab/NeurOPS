// Paso 2 (ADR-W522): a quién le mandamos. Tres fuentes que se combinan; a la derecha, la lista que crece con lo que
// trajo cada carga (lo que no se sumó: ya estaba, repetido o sin número).
import { useState } from 'react';
import { FileUp, GraduationCap, ListChecks, Users } from 'lucide-react';
import { toast } from '../../../components/standard';
import { CuentaAnimada } from '../broadcastTaller/PasoSumar';
import { FuenteAcademia, FuenteCsv, FuenteListas } from './Fuentes';
import { mensajeDe, useFuentes } from './useBroadcasts';

const FUENTES = [
    { key: 'academia', Icono: GraduationCap, t: 'De la Academia', s: 'Estudiantes activos o inactivos' },
    { key: 'listas', Icono: ListChecks, t: 'Una lista vieja', s: 'A quién le llegó otro broadcast' },
    { key: 'csv', Icono: FileUp, t: 'Un CSV', s: 'Un archivo con teléfonos' },
];

export function Opcion({ on, Icono, t, s, extra, onClick, disabled, color, children }) {
    return (
        <button type="button" className="bwz-opt" aria-pressed={on} data-on={on || undefined} disabled={disabled}
            style={color ? { '--c': color } : undefined} onClick={onClick}>
            <span className="bwz-ic"><Icono aria-hidden="true" /></span>
            <span className="bwz-opt-t"><b>{t}</b>{s && <small>{s}</small>}</span>
            {extra}
            {children}
        </button>
    );
}

export default function PasoQuien({ b, abierto }) {
    const fuentes = useFuentes('listas', 'academia');
    const [fuente, setFuente] = useState('academia');
    const [ocupado, setOcupado] = useState(false);
    const sumar = (pedido) => {
        setOcupado(true);
        return abierto.sumar(pedido)
            .then((r) => toast(r.carga?.sumados ? `+${r.carga.sumados} en «${b.nombre}»` : 'Ya estaban todos'))
            .catch((e) => toast(mensajeDe(e, 'No se pudieron sumar'), 'error'))
            .finally(() => setOcupado(false));
    };
    const cargas = [...b.cargas].reverse();
    return (
        <div className="bwz-col">
            <h2 className="bwz-q">¿A quién le mandamos?</h2>
            <p className="bwz-hint">Podés sumar de las tres fuentes. Si un número aparece dos veces, cuenta una.</p>
            <div className="bwz-split">
                <div className="bwz-col">
                    <div className="bwz-opts bwz-opts--3">
                        {FUENTES.map((f) => <Opcion key={f.key} on={fuente === f.key} Icono={f.Icono} t={f.t} s={f.s} onClick={() => setFuente(f.key)} />)}
                    </div>
                    {fuente === 'academia' && <FuenteAcademia grupos={fuentes.academia?.grupos} academiaOk={fuentes.academia?.ok} ocupado={ocupado} onSumar={sumar} />}
                    {fuente === 'listas' && <FuenteListas listas={fuentes.listas} ocupado={ocupado} onSumar={sumar} />}
                    {fuente === 'csv' && <FuenteCsv ocupado={ocupado} onSumar={sumar} />}
                </div>
                <aside className="bwz-aside" aria-label="La lista">
                    <span className="bwz-lbl">En «{b.nombre}»</span>
                    <b className="bwz-big" data-latido={ocupado || undefined}><CuentaAnimada valor={b.audiencia.cargados} /></b>
                    <span className="bwz-aside-t"><Users aria-hidden="true" /> personas cargadas</span>
                    <ul className="bwz-cargas" aria-live="polite">
                        {!cargas.length && <li><span>Todavía nadie</span></li>}
                        {cargas.map((c, k) => {
                            const no = (c.ya_estaban || 0) + (c.repetidos || 0) + (c.invalidos || 0);
                            return (
                                <li key={`${c.en}-${k}`}>
                                    <b>+{c.sumados}</b><span>{c.origen}</span>
                                    {no > 0 && <small data-tip={`Ya estaban ${c.ya_estaban || 0} · repetidos ${c.repetidos || 0} · sin número ${c.invalidos || 0}|No se suman dos veces`}>{no} no</small>}
                                </li>
                            );
                        })}
                    </ul>
                </aside>
            </div>
        </div>
    );
}
