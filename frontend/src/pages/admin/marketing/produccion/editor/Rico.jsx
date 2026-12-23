import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { subirACapa } from '../../../../../components/standard';
import { useCampo } from '../comun/useCampo';
import { aHtml, deHtml } from './formato';

const RESALTADOS = ['rgba(255,63,164,.38)', 'rgba(224,169,63,.38)', 'rgba(47,191,143,.38)', 'rgba(91,124,255,.38)'];
const FORMATOS = [['bold', 'Negrita', 'B'], ['italic', 'Cursiva', 'I'], ['underline', 'Subrayado', 'U']];

/** Un bloque de guion orgánico: se escribe con formato, y al elegir texto aparece la barra (negrita, cursiva, subrayado, resaltar). */
export default function Rico({ valor, onGuardar, placeholder, etiqueta }) {
    const caja = useRef(null);
    const barra = useRef(null);
    const [lugar, setLugar] = useState(null);
    const campo = useCampo(valor || '', onGuardar);

    // Lo que llega de afuera se dibuja solo si no se está escribiendo acá.
    useLayoutEffect(() => {
        const el = caja.current;
        if (el && document.activeElement !== el) el.innerHTML = aHtml(valor);
    }, [valor]);
    useEffect(() => {
        const mirar = () => {
            const s = window.getSelection();
            if (!s || s.isCollapsed || !s.rangeCount || !caja.current?.contains(s.anchorNode) || !caja.current.contains(s.focusNode)) { setLugar(null); return; }
            const r = s.getRangeAt(0).getBoundingClientRect();
            setLugar({ x: r.left + r.width / 2, y: r.top });
        };
        document.addEventListener('selectionchange', mirar);
        return () => document.removeEventListener('selectionchange', mirar);
    }, []);
    useLayoutEffect(() => {
        const el = barra.current;
        if (!lugar || !el) return;
        subirACapa(el);
        el.style.left = `${Math.max(8, Math.min(lugar.x - el.offsetWidth / 2, window.innerWidth - el.offsetWidth - 8))}px`;
        el.style.top = `${Math.max(8, lugar.y - el.offsetHeight - 8)}px`;
    }, [lugar]);

    const guardar = () => campo.onChange(deHtml(caja.current.innerHTML));
    const aplicar = (orden, v = null) => {
        document.execCommand('styleWithCSS', false, true);
        document.execCommand(orden, false, v);
        guardar();
    };
    return (
        <>
            <div ref={caja} className="prd-rico" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={etiqueta}
                data-ph={placeholder} onInput={guardar} onBlur={campo.onBlur}
                onPaste={(e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }} />
            {lugar && (
                <div className="prd-formato" ref={barra} role="toolbar" aria-label="Formato" onMouseDown={(e) => e.preventDefault()}>
                    {FORMATOS.map(([orden, label, letra]) => (
                        <button key={orden} type="button" className={`es-${orden}`} aria-label={label} data-tip={label} onClick={() => aplicar(orden)}>{letra}</button>
                    ))}
                    {RESALTADOS.map((color) => (
                        <button key={color} type="button" aria-label="Resaltar" data-tip="Resaltar" onClick={() => aplicar('hiliteColor', color)}><i style={{ background: color }} /></button>
                    ))}
                    <button type="button" aria-label="Sin formato" data-tip="Sin formato" onClick={() => aplicar('removeFormat')}>Tx</button>
                </div>
            )}
        </>
    );
}
