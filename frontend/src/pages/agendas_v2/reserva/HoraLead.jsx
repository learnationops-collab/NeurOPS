// En qué hora están los horarios, dicho con el reloj del lead: «Son las 16:05 en Brasil». Es lo que ve en su
// teléfono, así que lo comprueba de un vistazo; «GMT-3» no se entendía (Mario, 27/12/2026, ADR-W674).

import { useEffect, useState } from 'react';

import { ZONAS, lugarDe } from '../core/catalogos';
import { horaTxt } from '../core/tiempo';
import { Bandera, Icono } from '../ui/base';
import { useEnPantalla } from '../../../components/ui/useEnPantalla';

function useAhora() {
    const [t, setT] = useState(() => Date.now());
    useEffect(() => { const i = setInterval(() => setT(Date.now()), 10000); return () => clearInterval(i); }, []);
    return t;
}

/** fija: el evento muestra una sola zona y el lead no la cambia. */
export default function HoraLead({ tz, fija, abierta, acc }) {
    const ahora = useAhora(), enPantalla = useEnPantalla();
    const { c, pais, region } = lugarDe(tz), hora = horaTxt(ahora, tz);
    return (
        <div className="rv-tzbar">
            {c ? <Bandera c={c} /> : <Icono n="globo" s={22} />}
            <p className="rv-tz-txt">
                <b>{hora.startsWith('01') ? 'Es la ' : 'Son las '}<time className="rv-tz-hora">{hora}</time> en {pais}</b>
                <span>{fija ? 'Horarios en esta hora' : 'Horarios en tu hora local'}{region ? ' (' + region + ')' : ''}</span>
            </p>
            {!fija && <button type="button" className="rv-link rv-tz-cambiar" aria-haspopup="listbox" aria-expanded={abierta} aria-label="Cambiar país u hora" onClick={acc.alternarZona}>Cambiar</button>}
            {abierta && (
                <div ref={enPantalla} className="rv-zpop" role="listbox" aria-label="¿Qué hora es donde estás?">
                    {ZONAS.map(z => (
                        <button key={z.tz} type="button" className="rv-pais-op" role="option" aria-selected={z.tz === tz} onClick={() => acc.elegirTz(z.tz)}>
                            <Bandera c={z.c} /><span>{z.n}</span><span>{horaTxt(ahora, z.tz)}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
