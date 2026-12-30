// Un flujo por dentro: el mapa de mensajes, a quién le llega y programarlo. El paso va en la dirección.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ChevronRight, SearchX } from 'lucide-react';
import { Boton, Ico, Vacio } from '../piezas';
import AQuien from './AQuien';
import { useBc } from './contexto';
import Mapa from './lienzo/Mapa';
import { Estado, Pasos, Volver } from './partes';
import Programar from './Programar';
import { estadoDe } from './revisar';
import { useEditor } from './useEditor';

const PASOS = [null, 'gente', 'programar'];

export default function EditorFlujo({ id }) {
    const { F, irA, params } = useBc();
    const ed = useEditor(id);
    const paso = Math.max(0, PASOS.indexOf(params.get('paso')));
    const irPaso = useCallback((i, extra) => irA({ bc: 'flujos', flujo: id, paso: PASOS[i], ...extra }), [irA, id]);
    const [ver, setVer] = useState(null);
    const visto = useCallback(() => setVer(null), []);
    const ultimo = useRef(null);
    // Quién escribió en las últimas 24 h cambia solo: antes de programar se vuelve a contar.
    const { contar } = ed;
    useEffect(() => { if (paso === 2) contar(); }, [paso, contar]);
    /** Abre el mensaje que hay que revisar; tocando de nuevo, el que sigue. */
    const revisarOtro = () => {
        const ids = [...new Set(ed.errores.map((e) => e.id))];
        ultimo.current = ids[(ids.indexOf(ultimo.current) + 1) % ids.length];
        setVer(ultimo.current);
        if (paso) irPaso(0);
    };
    const volver = () => irA({ bc: 'flujos' });
    const { f } = ed;
    if (!f) return <><div className="bh"><Volver a="Volver a flujos" onClick={volver} /></div><Vacio Icono={SearchX} titulo="Ese flujo ya no está"><Boton onClick={volver}>Ver los flujos</Boton></Vacio></>;
    const listos = [f.pasos.length > 0 && !ed.errores.length, !!f.gente?.cargados, f.on];
    const [suma, bs] = (params.get('suma') || '').split('|');
    return (
        <>
            <div className="bh">
                <Volver a="Volver a flujos" onClick={volver} />
                <input className="ti" type="text" autoComplete="off" maxLength={80} aria-label="Nombre del flujo" data-deshace value={f.n} onChange={(e) => ed.mod((c) => { c.n = e.target.value; }, 'n')} />
                <Estado de={estadoDe(f)} />
                <Pasos lista={['Mensajes', 'A quién', 'Programar'].map((t, i) => [t, listos[i]])} actual={paso} ir={(i) => irPaso(i)} />
                <span className="nt k-gua" role="status">{F.guardando[id] ? 'Guardando…' : ''}</span>
                {ed.errores.length > 0 && <Boton tono="g" className="wa" Icono={AlertTriangle} onClick={revisarOtro}>{ed.errores.length} para revisar</Boton>}
                {paso === 0 && <Boton tono="p" onClick={() => irPaso(1)}>Siguiente<Ico de={ChevronRight} s /></Boton>}
            </div>
            {paso === 0 && <Mapa key={`${params.get('m')}|${params.get('suma')}`} ed={ed} inicial={params.get('m')} suma={suma ? { p: suma, b: bs } : null} ver={ver} visto={visto} irPaso={irPaso} />}
            {paso === 1 && <AQuien ed={ed} irPaso={irPaso} />}
            {paso === 2 && <Programar ed={ed} irPaso={irPaso} />}
        </>
    );
}
