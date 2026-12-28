// Elegir la plantilla que sale en un mensaje. Se usa solo una aprobada; las otras dicen qué les falta.
import { useEffect, useRef, useState } from 'react';
import { Check, LayoutTemplate, Plus, X } from 'lucide-react';
import { toast } from '../../../../components/standard';
import { Boton, Hueso, Ico, Vacio } from '../../piezas';
import { useBc } from '../contexto';
import { TarjetaNueva, TarjetaPlantilla } from '../partes';

const ORDEN = { ok: 0, rev: 1, no: 2, bor: 3 };
const FALTA = { rev: 'Meta la está revisando', no: 'Meta la rechazó, hay que corregirla', bor: 'falta mandarla a aprobar' };

export default function Elegir({ titulo, puesta, elegir, cerrar, nueva }) {
    const { fichas: P } = useBc();
    const [busca, setBusca] = useState('');
    const campo = useRef(null);
    useEffect(() => { campo.current?.focus({ preventScroll: true }); }, []);
    const que = busca.trim().toLowerCase();
    const lista = [...P.fichas].sort((a, b) => ORDEN[a.st] - ORDEN[b.st]).filter((f) => !que || `${f.n} ${f.tx}`.toLowerCase().includes(que));
    return (
        <div className="pkr" role="dialog" aria-label={titulo}>
            <div className="f fw k-pkh">
                <h3>{titulo}</h3>
                <input ref={campo} type="search" autoComplete="off" aria-label="Buscar plantilla" placeholder="Buscar…" value={busca} onChange={(e) => setBusca(e.target.value)} />
                <Boton Icono={X} etiqueta="Cerrar" onClick={cerrar} />
            </div>
            <div className="gp sc">
                {!P.listo && (P.error ? <Vacio Icono={LayoutTemplate} titulo={P.error}><Boton onClick={P.recargar}>Probar de nuevo</Boton></Vacio> : <Hueso n={3} />)}
                {lista.map((f) => (
                    <TarjetaPlantilla key={f.id} f={f} className={f.st === 'ok' ? '' : 'off'} aria-pressed={f.n === puesta} onClick={() => (f.st === 'ok' ? elegir(f.n) : toast(`${f.n || 'Sin nombre'}: ${FALTA[f.st]}`, 'error'))}>
                        <span className="f t2 sm k-pie"><span className="k-cre">{f.cat}</span>{f.st === 'ok' && <span className="usar">{f.n === puesta && <Ico de={Check} s />}{f.n === puesta ? 'Es la que sale' : 'Usar esta'}</span>}</span>
                    </TarjetaPlantilla>
                ))}
                {P.listo && que && !lista.length && <Vacio Icono={LayoutTemplate} titulo={`Ninguna dice «${busca.trim()}»`} />}
                {P.listo && <TarjetaNueva Icono={Plus} texto="Nueva plantilla" onClick={nueva} />}
            </div>
        </div>
    );
}
