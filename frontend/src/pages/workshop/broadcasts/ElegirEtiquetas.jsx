// Elegir etiquetas de la lista de WhatsApp: se tocan para poner o sacar. Con muchas aparece el buscador.
import { useState } from 'react';
import { Hueso } from '../piezas';
import { miles } from './revisar';
import { useEtiquetas } from './useEtiquetas';

const A_LA_VISTA = 12;

/** `puestas`: sus nombres. `tocar(nombre)`. `menos`: las que no se ofrecen. */
export default function ElegirEtiquetas({ puestas, tocar, menos = [], chicas, disabled }) {
    const { lista, listo, error } = useEtiquetas();
    const [busca, setBusca] = useState('');
    const que = busca.trim().toLowerCase();
    const todas = [...puestas.filter((p) => !lista.some((e) => e.nombre === p)).map((nombre) => ({ nombre })), ...lista].filter((e) => !menos.includes(e.nombre));
    // Las puestas siempre se ven; las demás, las que tienen más gente o las que se buscan.
    const van = [...todas.filter((e) => puestas.includes(e.nombre)), ...todas.filter((e) => !puestas.includes(e.nombre) && (!que || e.nombre.toLowerCase().includes(que))).slice(0, A_LA_VISTA)];
    if (!listo && !error) return <div className="ft"><Hueso n={3} alto="44px" className="k-hop" /></div>;
    return (
        <>
            {todas.length > A_LA_VISTA && <input type="search" autoComplete="off" className="k-bus" aria-label="Buscar etiqueta" placeholder="Buscar etiqueta…" value={busca} onChange={(e) => setBusca(e.target.value)} />}
            <div className={`ft${chicas ? ' k-chi' : ''}`}>
                {van.map((e) => <button key={e.nombre} type="button" className="op opi" aria-pressed={puestas.includes(e.nombre)} disabled={disabled} onClick={() => tocar(e.nombre)}>{e.nombre}{e.n != null && <span className="t2">{miles(e.n)}</span>}</button>)}
                {!van.length && <p className="nt">{error ? 'No se pudieron cargar las etiquetas' : que ? `Ninguna dice «${busca.trim()}»` : 'Todavía no hay etiquetas con gente'}</p>}
            </div>
        </>
    );
}
