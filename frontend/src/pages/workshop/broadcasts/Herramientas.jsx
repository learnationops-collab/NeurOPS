// Lo que ayuda a escribir un mensaje: los íconos, los datos que se completan solos y «Mejorar» con Learnito, que propone otra
// versión y no cambia nada hasta que se elige.
import { useEffect, useRef, useState } from 'react';
import { Braces, Check, Smile, Sparkles } from 'lucide-react';
import api from '../../../services/api';
import { toast } from '../../../components/standard';
import { mensajeDe } from '../datos/useWorkshopDari';
import { Boton, TextoWa } from '../piezas';
import { ICONOS } from './iconos';
import { VARIABLES } from './revisar';

const MODOS = [['corto', 'Más corto'], ['cerca', 'Más cercano'], ['claro', 'Más claro']];
const quieto = (e) => e.preventDefault();   // el cursor se queda en el texto

/** Mete `que` donde está el cursor de `campo` y lo deja después. Devuelve el texto nuevo. */
export function meterEn(campo, texto, que) {
    const [a, b] = campo && document.activeElement === campo ? [campo.selectionStart, campo.selectionEnd] : [texto.length, texto.length];
    const antes = texto.slice(0, a);
    const pone = `${antes && !/\s$/.test(antes) ? ' ' : ''}${que}`;
    requestAnimationFrame(() => { campo?.focus({ preventScroll: true }); campo?.setSelectionRange(a + pone.length, a + pone.length); });
    return antes + pone + texto.slice(b);
}

function Propuesta({ pro, largo, pedir, usar, dejar }) {
    if (pro.va) return <p className="k-pro k-pro--va" role="status">Learnito está escribiendo…</p>;
    if (pro.error) {
        return (
            <div className="k-err" role="alert"><p className="wa">{pro.error}. Tu texto quedó igual.</p>
                <div className="f fw"><Boton className="sm2" onClick={() => pedir(pro.modo)}>Probar de nuevo</Boton><Boton tono="g" className="sm2" onClick={dejar}>Cerrar</Boton></div></div>
        );
    }
    return (
        <>
            <p className="nt" role="status">Propuesta de Learnito: {pro.texto.length} letras, la tuya tiene {largo}</p>
            <p className="k-pro"><TextoWa texto={pro.texto} /></p>
            <div className="f fw">
                <Boton tono="p" className="sm2 k-lis" Icono={Check} onClick={usar}>Usar esta</Boton>
                <Boton className="sm2" onClick={() => pedir(pro.modo)}>Probar otra</Boton>
                <Boton tono="g" className="sm2" onClick={dejar}>Dejar la mía</Boton>
            </div>
        </>
    );
}

/** `plegados`: los datos van detrás de un botón, para cuando hay poco lugar. */
export default function Herramientas({ campo, valor, onCambio, datos = VARIABLES, plegados, maximo = 1024, children }) {
    const [abre, setAbre] = useState('');     // '' | 'iconos' | 'datos' | 'mejorar'
    const [pro, setPro] = useState(null);     // {modo, previas, va} | {…, texto} | {…, error}
    const turno = useRef(0);
    useEffect(() => () => { turno.current += 1; }, []);
    const alternar = (k) => setAbre((a) => (a === k ? '' : k));
    const meter = (que) => {
        const nuevo = meterEn(campo.current, valor, que);
        if (nuevo.length > maximo) toast(`El mensaje va hasta ${maximo} letras`, 'error'); else onCambio(nuevo);
    };
    const dejar = () => { turno.current += 1; setPro(null); };
    const pedir = (modo) => {
        const mio = (turno.current += 1);
        const previas = [...(pro?.previas || []), pro?.texto].filter(Boolean).slice(-4);
        setPro({ modo, previas, va: true });
        api.post('/whatsapp/flujos/mejorar', { texto: valor, modo, previas })
            .then((r) => mio === turno.current && setPro({ modo, previas, texto: r.data.texto }))
            .catch((e) => mio === turno.current && setPro({ modo, previas, error: mensajeDe(e, 'Learnito no respondió') }));
    };
    const usar = () => {
        const antes = valor;
        onCambio(pro.texto);
        dejar();
        setAbre('');
        toast('Quedó la versión de Learnito', 'success', { label: 'Deshacer', onClick: () => onCambio(antes) });
    };
    const mejorar = () => { if (valor.trim()) alternar('mejorar'); else toast('Escribí algo primero y Learnito lo mejora', 'error'); };
    if (pro) return <div className="k-her"><Propuesta pro={pro} largo={valor.length} pedir={pedir} usar={usar} dejar={dejar} /></div>;
    const chips = datos.map((v) => <Boton key={v} className="sm2" onMouseDown={quieto} onClick={() => meter(`{${v}}`)}>{`{${v}}`}</Boton>);
    return (
        <div className="k-her">
            {!plegados && datos.length > 0 && <div className="f fw k-vars">{chips}</div>}
            <div className="f fw k-hb">
                <Boton className="sm2" Icono={Smile} aria-expanded={abre === 'iconos'} onMouseDown={quieto} onClick={() => alternar('iconos')}>Íconos</Boton>
                {plegados && <Boton className="sm2" Icono={Braces} aria-expanded={abre === 'datos'} onMouseDown={quieto} onClick={() => alternar('datos')}>Datos</Boton>}
                <Boton className="sm2" Icono={Sparkles} aria-expanded={abre === 'mejorar'} onMouseDown={quieto} onClick={mejorar}>Mejorar</Boton>
                {children}
            </div>
            {abre === 'iconos' && <div className="k-ico" role="group" aria-label="Íconos">{ICONOS.map(([i, nombre]) => <button key={i} type="button" aria-label={nombre} onMouseDown={quieto} onClick={() => meter(i)}>{i}</button>)}</div>}
            {abre === 'datos' && plegados && <div className="f fw" role="group" aria-label="Datos que se completan solos">{chips}</div>}
            {abre === 'mejorar' && <div className="f fw" role="group" aria-label="Cómo mejorarlo">{MODOS.map(([k, t]) => <Boton key={k} className="sm2" onClick={() => pedir(k)}>{t}</Boton>)}</div>}
        </div>
    );
}
