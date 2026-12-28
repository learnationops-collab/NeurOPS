// Un flujo por dentro: el mapa de mensajes, a quién le llega y programarlo. El paso va en la dirección.
import { useCallback } from 'react';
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
                {ed.errores.length > 0 && <span className="et wa"><Ico de={AlertTriangle} s />{ed.errores.length} para revisar</span>}
                {paso === 0 && <Boton tono="p" onClick={() => irPaso(1)}>Siguiente<Ico de={ChevronRight} s /></Boton>}
            </div>
            {paso === 0 && <Mapa key={`${params.get('m')}|${params.get('suma')}`} ed={ed} inicial={params.get('m')} suma={suma ? { p: suma, b: bs } : null} irPaso={irPaso} />}
            {paso === 1 && <AQuien ed={ed} irPaso={irPaso} />}
            {paso === 2 && <Programar ed={ed} irPaso={irPaso} />}
        </>
    );
}
