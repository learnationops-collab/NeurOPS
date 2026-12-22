// La columna derecha de Embudos (ADR-W626): la charla como la ve el lead, del disparador al paso elegido. Lo que
// viene después se ve tenue. Lo automático de Agenda se ve como WhatsApp. Es una vista: no manda nada.
import { useEffect, useRef } from 'react';
import { duracion } from '../../editor/nodos';
import { visibles, partes } from '../../guia/useGuia';
import { AGENDA } from '../lienzo/Agenda';
import { nodoReal, ordenadas } from './orden';

const EJEMPLO = { nombre: 'Ana', first_name: 'Ana', examen: 'Residencia', pais: 'Argentina' };
const llenar = (t) => String(t || '').replace(/\{\{?\s*([\w.]+)\s*\}?\}/g, (m, k) => EJEMPLO[k] || m);

/** Burbujas de una caja: [{ de: 'bot'|'lead'|'sis', t }]. */
function burbujas(c, { palabra, agenda }) {
    if (c.tipo === 'disparador') return [{ de: 'sis', t: 'Escribe una palabra clave' }, { de: 'lead', t: palabra }];
    if (c.tipo === 'agenda') {
        const p = agenda?.[c.agenda] || {};
        return [{ de: 'sis', t: `${AGENDA[c.agenda].cuando}${p.plantilla ? ` · plantilla ${p.plantilla}` : ''}` }, ...(p.texto ? [{ de: 'bot', t: p.texto }] : [])];
    }
    if (c.tipo === 'bot') {
        const n = nodoReal(c.nodo);
        if (n.tipo === 'esperar') return [{ de: 'sis', t: `Espera ${duracion(n.minutos)}` }];
        if (n.tipo !== 'mensaje') return [];
        const out = (n.contenido || []).map((x) => ({ de: 'bot', t: x.tipo === 'texto' ? x.texto : `[${x.tipo}]` })).filter((x) => x.t);
        if (n.botones?.length) out.push({ de: 'botones', t: n.botones.map((b) => b.texto || b.titulo || b.label).filter(Boolean) });
        const sin = n.sin_respuesta || c.nodo.sin_respuesta;
        if (sin?.minutos) out.push({ de: 'sis', t: `Si no contesta: seguimiento a las ${duracion(sin.minutos)}` });
        if (n.espera || n.botones?.length) out.push({ de: 'lead', t: '…', tenue: true });
        return out;
    }
    const p = visibles(c.etapa?.pasos || [])[0];
    if (!p) return [];
    return [{ de: 'sis', t: `Setter · /${p.atajo || ''}` }, ...partes(p.op?.[0]?.x).map((t) => ({ de: 'bot', t })), { de: 'lead', t: '…', tenue: true }];
}

export default function VistaLead({ modelo, sel, palabras, prueba, agenda }) {
    const chat = useRef(null);
    const cajas = ordenadas(modelo);
    const elegida = cajas.find((c) => c.id === sel);
    const wa = elegida?.tipo === 'agenda' && AGENDA[elegida.agenda].canal === 'WhatsApp';
    // El camino: el eje (fila 0) más la rama elegida si es una rama. Agenda solo si está elegida.
    const camino = cajas.filter((c) => (c.fila === 0 && c.tipo !== 'agenda') || c.id === sel);
    const hasta = camino.findIndex((c) => c.id === sel);
    const palabra = palabras[0]?.texto || prueba[0] || 'Hola';

    useEffect(() => { chat.current?.querySelector('.ps-b--foco')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [sel]);

    return (
        <div className={`ps-tel${wa ? ' ps-tel--wa' : ''}`}>
            <div className="ps-tel-cab">
                <span className="ps-av" />
                <span><b>{wa ? 'Learnation' : 'learnation.institute'}</b><small>{wa ? 'WhatsApp Business' : 'Instagram · mensaje directo'}</small></span>
            </div>
            <div className="ps-tel-chat" ref={chat}>
                {camino.map((c, i) => burbujas(c, { palabra, agenda }).map((b, j) => {
                    const clase = `${c.id === sel ? ' ps-b--foco' : ''}${hasta >= 0 && i > hasta ? ' ps-b--tenue' : ''}${b.tenue ? ' ps-b--tenue' : ''}`;
                    if (b.de === 'sis') return <p key={`${c.id}-${j}`} className={`ps-sis${clase}`}>{b.t}</p>;
                    if (b.de === 'botones') return <div key={`${c.id}-${j}`} className={`ps-btns${clase}`}>{b.t.map((t) => <span key={t}>{t}</span>)}</div>;
                    return <div key={`${c.id}-${j}`} className={`ps-b ps-b--${b.de}${clase}`}>{llenar(b.t)}</div>;
                }))}
            </div>
            <p className="ps-tel-pie">Con datos de ejemplo (Ana). Lo que viene después del paso elegido se ve tenue.</p>
        </div>
    );
}
