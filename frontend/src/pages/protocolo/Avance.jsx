// Trabajar una cola de a una persona (ADR-W694): «Empezar» toma los pendientes en orden, abre a la primera y, al marcar qué
// pasó, pasa sola a la siguiente. La barra dice cuántas van, salta a la que sigue y lleva el Flowmodoro.
import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SkipForward, X } from 'lucide-react';
import { Button, IconButton } from '../../components/standard';
import { colaDe } from '../../salesMax/colas';
import { Pastilla } from '../../salesMax/PastillaFoco';

/** `abrir(cola, quien)`: muestra a esa persona. `alTerminar(cola, hechas)`: no queda nadie. `gente`: [{id, nombre, t}] (`t`: su lista).
 *  Devuelve {cola, quien, id, nombre, i, total, empezar(cola, gente), siguiente(hecha), salir()}; `cola` es null si no se está avanzando. */
export function useAvance({ abrir, alTerminar }) {
    const [a, setA] = useState(null);
    const va = useRef(null);
    const poner = (x) => { va.current = x; setA(x); };
    const empezar = (cola, gente) => { poner({ cola, gente, i: 0, hechas: 0 }); abrir(cola, gente[0]); };
    const salir = useCallback(() => poner(null), []);
    const siguiente = (hecha = false) => {
        const x = va.current;
        if (!x) return;
        const hechas = x.hechas + (hecha ? 1 : 0);
        if (x.i + 1 >= x.gente.length) { poner(null); alTerminar(x.cola, hechas); return; }
        poner({ ...x, i: x.i + 1, hechas });
        abrir(x.cola, x.gente[x.i + 1]);
    };
    const quien = a ? a.gente[a.i] : null;
    return { ...(a || {}), cola: a?.cola || null, quien, id: quien?.id ?? null, nombre: quien?.nombre, total: a?.gente.length || 0, va, empezar, siguiente, salir };
}

/** `encima`: la ficha está abierta y la barra va sobre ella. */
export function BarraAvance({ avance, encima, onReabrir, onSalir }) {
    const c = colaDe(avance.cola), { nombre } = avance;
    const barra = (
        <div className="sm-av" style={{ '--c': c.c }} role="region" aria-label={`${c.label}, de a uno`}>
            <span className="sm-ico" aria-hidden="true"><c.Icono size={16} /></span>
            <button type="button" className="sm-av-q" onClick={onReabrir} aria-label={`Abrir a ${nombre}`}><small className="num">{avance.i + 1} de {avance.total}</small><b className="trunc">{nombre}</b></button>
            <span className="sm-av-p" aria-hidden="true"><i style={{ width: ((avance.i + 1) / avance.total) * 100 + '%' }} /></span>
            <Pastilla foco={avance.cola} />
            <Button size="sm" icon={<SkipForward size={14} aria-hidden="true" />} onClick={() => avance.siguiente()}>Siguiente</Button>
            <IconButton size="sm" variant="ghost" label="Terminar" data-tip="Terminar por ahora" icon={<X size={15} aria-hidden="true" />} onClick={onSalir} />
        </div>
    );
    return encima ? createPortal(<div className="thalamus cprot sm-av-sobre" data-theme="dark">{barra}</div>, document.body) : barra;
}
