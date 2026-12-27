// Distribuida: una barra partida entre los closers. Se arrastra la división (o las flechas del teclado) o se
// escribe el número; los demás se acomodan solos y siempre suma 100.

import { useRef, useState } from 'react';
import { colorVar } from '../../core/datos';
import { almacen } from '../../data/hooks';
import { Avatar, Icono } from '../../ui/base';
import { IconButton } from '../../../../components/standard';
import { ajustar, aPesos, fijarUno, moverDivision, porcentajes } from './pesos';

function Numero({ v, nombre, onCambiar, disabled }) {
    const [txt, setTxt] = useState(null);
    const guardar = () => { if (txt != null && txt !== '' && Number(txt) !== v) onCambiar(Number(txt)); setTxt(null); };
    return (
        <label className="rp-num num">
            <input type="text" inputMode="numeric" maxLength={3} disabled={disabled} aria-label={'Porcentaje de ' + nombre} value={txt ?? v}
                onFocus={e => e.target.select()} onChange={e => setTxt(e.target.value.replace(/\D/g, ''))} onBlur={guardar}
                onKeyDown={e => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                    const paso = { ArrowUp: 5, ArrowDown: -5 }[e.key];
                    if (paso) { e.preventDefault(); setTxt(null); onCambiar(v + paso); }
                }} />%
        </label>
    );
}

export default function Reparto({ g, ms, lectura, onQuitar, aviso }) {
    const barra = useRef(null);
    const [temp, setTemp] = useState(null);     // porcentajes mientras se arrastra
    const ids = ms.map(p => p.id), guardados = porcentajes(g, ids), ps = temp && temp.length === ids.length ? temp : guardados;
    const guardar = (nuevos) => almacen.editar('grupos', g.id, { pesos: aPesos(ids, nuevos) }, true);
    const agarrar = (e, i) => {
        if (e.button > 0 || lectura) return;
        e.preventDefault();
        const div = e.currentTarget, x0 = e.clientX, ancho = barra.current.offsetWidth;
        let ult = null;
        div.focus();
        div.setPointerCapture(e.pointerId);
        const mover = (ev) => { ult = moverDivision(guardados, i, (ev.clientX - x0) / ancho * 100); setTemp(ult); };
        const soltar = () => {
            div.removeEventListener('pointermove', mover); div.removeEventListener('pointerup', soltar); div.removeEventListener('pointercancel', soltar);
            setTemp(null);
            if (ult && ult.join() !== guardados.join()) guardar(ult);
        };
        div.addEventListener('pointermove', mover); div.addEventListener('pointerup', soltar); div.addEventListener('pointercancel', soltar);
    };
    const teclas = (e, i) => {
        const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
        if (d && !lectura) { e.preventDefault(); guardar(moverDivision(guardados, i, d)); }
    };
    const iguales = ajustar(ids.map(() => 1));
    return (
        <>
        <div className={'rp' + (temp ? ' rp--moviendo' : '')} ref={barra} role="group" aria-label="Reparto de las agendas">
            {ms.map((p, i) => (
                <div key={p.id} className="rp-parte" style={{ '--c': colorVar(p.color), flexGrow: Math.max(1, ps[i]) }}>
                    <div className="rp-in">
                        <Avatar p={p} clase="avatar--sm" />
                        <b className="trunc" title={p.nombre}>{p.nombre}</b>
                        {aviso(p)}
                        <Numero v={ps[i]} nombre={p.nombre} disabled={lectura} onCambiar={v => guardar(fijarUno(guardados, i, v))} />
                        {!lectura && <button type="button" className="pm-x" aria-label={'Quitar a ' + p.nombre} onClick={() => onQuitar(p.id)}><Icono n="x" s={13} /></button>}
                    </div>
                    {i < ms.length - 1 && !lectura && (
                        <span className="rp-div" role="slider" tabIndex={0} aria-label={'Reparto entre ' + p.nombre + ' y ' + ms[i + 1].nombre}
                            aria-valuemin={0} aria-valuemax={ps[i] + ps[i + 1]} aria-valuenow={ps[i]} aria-valuetext={ps[i] + '% y ' + ps[i + 1] + '%'}
                            data-tip="Arrastrá para repartir" onPointerDown={e => agarrar(e, i)} onKeyDown={e => teclas(e, i)} />
                    )}
                </div>
            ))}
        </div>
        {!lectura && guardados.join() !== iguales.join() && <IconButton className="rp-igual" size="sm" label="Partes iguales" data-tip="Partes iguales" icon={<span aria-hidden="true">=</span>} onClick={() => guardar(iguales)} />}
        </>
    );
}
