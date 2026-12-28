// El texto de un mensaje, en verde como en WhatsApp, con los datos que se le pueden poner. Tocar un dato lo mete donde está
// el cursor.
import { useRef } from 'react';
import { Boton } from '../piezas';
import { VARIABLES } from './revisar';

/** Mete `que` donde está el cursor de `campo` y lo deja después. Devuelve el texto nuevo. */
export function meterEn(campo, texto, que) {
    const [a, b] = campo && document.activeElement === campo ? [campo.selectionStart, campo.selectionEnd] : [texto.length, texto.length];
    const antes = texto.slice(0, a);
    const pone = `${antes && !/\s$/.test(antes) ? ' ' : ''}${que}`;
    requestAnimationFrame(() => { campo?.focus(); campo?.setSelectionRange(a + pone.length, a + pone.length); });
    return antes + pone + texto.slice(b);
}

export default function Escribir({ valor, onCambio, etiqueta, pide, datos = VARIABLES, children }) {
    const campo = useRef(null);
    return (
        <div className="col">
            <textarea ref={campo} className="wt" aria-label={etiqueta} placeholder={pide} value={valor} maxLength={1024} onChange={(e) => onCambio(e.target.value)} />
            <div className="f fw k-vars">
                {datos.map((v) => <Boton key={v} className="sm2" onMouseDown={(e) => e.preventDefault()} onClick={() => onCambio(meterEn(campo.current, valor, `{${v}}`))}>{`{${v}}`}</Boton>)}
                {children}
            </div>
        </div>
    );
}
