// Elegir cuándo sale un mensaje: contado desde la clase, un día y una hora, o al programar el flujo.
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { sumarDias } from '../../datos/useMensajes';
import { Boton, Grupo } from '../../piezas';
import { UNIDADES, unidadDe } from '../partes';
import { DIA, alDia, dia, diasHasta, fechaDe, horaDe, momento } from '../revisar';

const Dia = ({ texto, mover }) => (
    <div className="f">
        <Boton Icono={ChevronLeft} etiqueta="Un día antes" onClick={() => mover(-1)} /><span className="k-dia" aria-live="polite">{texto}</span><Boton Icono={ChevronRight} etiqueta="Un día después" onClick={() => mover(1)} />
    </div>
);
const Reloj = ({ valor, onCambio }) => <input type="time" aria-label="Hora de Brasil" data-tip="Hora de Brasil" value={valor} onChange={(e) => e.target.value && onCambio(e.target.value)} />;

/** El día y la hora de un instante. */
export function DiaHora({ ms, clase, alCambiar }) {
    const fecha = fechaDe(ms);
    return <><Dia texto={`${dia(fecha)}${fecha === clase.fecha ? ', la clase' : ''}`} mover={(n) => alCambiar(ms + n * 864e5)} /><Reloj valor={horaDe(ms)} onCambio={(h) => alCambiar(alDia(fecha, h))} /></>;
}

const nombreDelDia = (n) => ({ 0: 'El día de la clase', '-1': 'El día anterior', 1: 'El día siguiente' }[n] || (n < 0 ? `${-n} días antes` : `${n} días después`));

export default function Cuando({ p, clase, cambiar }) {
    const [uni, setUni] = useState(() => unidadDe(p.min));
    const [escrito, setEscrito] = useState(null);
    const lado = p.min > 0 ? 1 : -1;
    const poner = (min) => cambiar((x) => { x.min = Math.max(-30 * DIA, Math.min(30 * DIA, Math.round(min))) || 0; });
    const modo = (m) => m !== p.modo && cambiar((x) => {
        const cu = momento(x, clase);
        if (m === 'hora') Object.assign(x, { dias: Math.max(-14, Math.min(14, diasHasta(fechaDe(cu), clase.fecha))), hora: horaDe(cu) });
        else if (m === 'min') x.min = x.modo === 'ahora' ? -DIA : Math.round((cu - clase.ini) / 6e4);
        x.modo = m;
    });
    return (
        <>
            <Grupo lleno className="k-auto" nombre="Cuándo" ops={[['min', 'Antes o después'], ['hora', 'Día y hora'], ['ahora', 'Al programar']]} valor={p.modo} onCambio={modo} />
            {p.modo === 'min' && (
                <>
                    <div className="hrs">
                        <input type="number" min="0" step="any" aria-label="Cuánto" value={escrito ?? Math.round((Math.abs(p.min) / uni) * 100) / 100} onBlur={() => setEscrito(null)}
                            onChange={(e) => { setEscrito(e.target.value); if (e.target.value !== '') poner(Math.max(0, Number(e.target.value)) * uni * lado); }} />
                        <Grupo lleno nombre="Unidad" ops={UNIDADES} valor={uni} onCambio={(u) => { setUni(u); setEscrito(null); poner((p.min / uni) * u); }} />
                    </div>
                    <Grupo lleno nombre="Lado" ops={[[-1, 'Antes'], [1, 'Después']]} valor={lado} onCambio={(l) => poner(Math.abs(p.min || 1) * l)} />
                </>
            )}
            {p.modo === 'hora' && <><Dia texto={nombreDelDia(p.dias)} mover={(n) => cambiar((x) => { x.dias = Math.max(-14, Math.min(14, x.dias + n)); })} /><Reloj valor={p.hora} onCambio={(h) => cambiar((x) => { x.hora = h; })} /></>}
            {p.modo === 'ahora' && <p className="nt">Sale apenas tocás «Programar»</p>}
            {p.modo === 'hora' && <p className="nt">{dia(sumarDias(clase.fecha, p.dias))}, hora de Brasil</p>}
        </>
    );
}
