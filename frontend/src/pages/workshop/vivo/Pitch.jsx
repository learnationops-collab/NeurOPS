// «Marcar pitch»: apagado hasta que empieza la clase, encendido para tocarlo, corriendo y terminado.
import { useState } from 'react';
import { Check, Flame, Pause, RotateCcw, Undo2, Video, X } from 'lucide-react';
import { toast } from '../../../components/standard';
import { useReloj } from '../contexto';
import { Boton, Ico } from '../piezas';
import { duracion } from '../datos/tiempo';
import { mensajeDe } from '../datos/useWorkshopDari';

const LO_USUAL = 22;   // minutos que suele durar

const COMO = {
    off: [Video, 'Marcar pitch'], lis: [Flame, 'Marcar pitch'], cor: [Pause, 'Terminar pitch'], fin: [Check, 'Pitch marcado'], otra: [Video, 'La clase está en vivo'],
};

/** `datos`: la sala que corre (la clase o el ensayo), o null si no hay ninguna. */
export default function Pitch({ datos, marcar, ensayo, inicio, enVivo, viendoOtra, onVerVivo }) {
    const ahora = useReloj();
    const [ocupado, setOcupado] = useState(false);
    const abierta = datos?.minuto != null && datos.minuto >= 0;
    const { inicio: ini, fin } = (abierta && datos.pitch) || {};
    const c = viendoOtra ? 'otra' : !abierta ? 'off' : !ini ? 'lis' : !fin ? 'cor' : 'fin';
    const va = ini ? Math.max(0, Math.round((fin?.minuto ?? datos.minuto) - ini.minuto)) : 0;
    const falta = Date.parse(inicio) - ahora;
    const [Icono, titulo] = COMO[c];
    const texto = { off: enVivo ? 'Se enciende cuando se abre la sala' : falta > 0 ? `Se enciende en ${duracion(falta)}` : 'Se enciende cuando empieza la clase', lis: 'Tocalo cuando arranques la oferta', cor: `Va ${va} min`, fin: `Duró ${va} min`, otra: 'Tocá para verla y marcar el pitch' }[c];
    const hacer = (momento, listo) => {
        setOcupado(true);
        marcar(momento).then(() => toast(listo, 'success')).catch((e) => toast(mensajeDe(e, 'No se pudo marcar'), 'error')).finally(() => setOcupado(false));
    };
    const tocar = () => {
        if (c === 'otra') onVerVivo();
        else if (c === 'lis') hacer('inicio', `Pitch marcado en el minuto ${Math.round(datos.minuto)}`);
        else if (c === 'cor') hacer('fin', `El pitch duró ${va} min`);
    };
    return (
        <section className={`pit ${c === 'otra' ? 'cor' : c}`} aria-label="Pitch">
            <i className="on1" /><i className="on2" />
            <button type="button" disabled={ocupado || c === 'off' || c === 'fin'} onClick={tocar}><span className="pic"><Ico de={Icono} /></span><span><b>{titulo}</b><small>{texto}</small></span></button>
            {c === 'cor' && <div className="pba" aria-hidden="true"><i style={{ width: `${Math.min(100, (va / LO_USUAL) * 100)}%` }} /></div>}
            {(ensayo.datos || c === 'off' || c === 'cor' || c === 'fin') && (
                <div className="f pie">
                    {c === 'off' && !ensayo.datos && <Boton tono="g" Icono={Video} onClick={ensayo.empezar}>Ver un ensayo</Boton>}
                    {c === 'cor' && <Boton tono="g" Icono={RotateCcw} disabled={ocupado} onClick={() => hacer('inicio', 'Inicio corregido')}>Empezó recién ahora</Boton>}
                    {c === 'fin' && <Boton tono="g" Icono={Undo2} disabled={ocupado} onClick={() => hacer('inicio', 'Pitch marcado de nuevo')}>Marcar de nuevo</Boton>}
                    {ensayo.datos && <Boton tono="g" Icono={X} onClick={ensayo.salir}>Salir del ensayo</Boton>}
                </div>
            )}
        </section>
    );
}
