// El texto de un mensaje, en verde como en WhatsApp, con lo que ayuda a escribirlo.
import { useRef } from 'react';
import Herramientas from './Herramientas';

export default function Escribir({ valor, onCambio, etiqueta, pide, datos, children }) {
    const campo = useRef(null);
    return (
        <div className="col">
            <textarea ref={campo} className="wt" aria-label={etiqueta} placeholder={pide} value={valor} maxLength={1024} onChange={(e) => onCambio(e.target.value)} />
            <Herramientas campo={campo} valor={valor} onCambio={onCambio} datos={datos}>{children}</Herramientas>
        </div>
    );
}
