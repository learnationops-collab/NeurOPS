// Un mensaje de WhatsApp como lo vio la persona (ADR-W679): links tocables, *negrita*, _cursiva_ y ~tachado~, y los
// botones debajo del globo, a todo el ancho. El texto llega completo del backend (`app/whatsapp/como_se_vio.py`).
import { Fragment } from 'react';
import { Check, ExternalLink, Reply } from 'lucide-react';

// Los links van primero: un «_» adentro de una dirección no abre cursiva.
const LINK = /(https?:\/\/[^\s]+[^\s.,;:!?)»"'])/g;
const FORMATO = /(^|[\s(¡¿«"'.,;:!?])([*_~])(?=\S)([^\n]*?\S)\2(?=$|[\s).,;:!?»"'])/;
const ETIQUETA = { '*': 'strong', _: 'em', '~': 's' };

function conFormato(texto) {
    const m = texto.match(FORMATO);
    if (!m) return texto;
    const T = ETIQUETA[m[2]];
    const desde = m.index + m[1].length;
    return <>{texto.slice(0, desde)}<T>{conFormato(m[3])}</T>{conFormato(texto.slice(m.index + m[0].length))}</>;
}

export function TextoWhatsapp({ texto }) {
    return (
        <p>{String(texto).split(LINK).map((parte, i) => (i % 2
            ? <a key={i} href={parte} target="_blank" rel="noreferrer">{parte}</a>
            : <Fragment key={i}>{conFormato(parte)}</Fragment>))}</p>
    );
}

// `elegido`: el que tocó el lead. `link`: {titulo, url}, el botón que abre una página.
export function BotonesWhatsapp({ botones = [], elegido, link }) {
    if (!botones.length && !link) return null;
    return (
        <div className={`wa-botones${elegido ? ' wa-botones--respondido' : ''}`}>
            {botones.map((b) => (b === elegido
                ? <span key={b} className="wa-elegido" data-tip="Lo eligió el lead"><Check size={14} aria-hidden="true" />{b}</span>
                : <span key={b}><Reply size={14} aria-hidden="true" />{b}</span>))}
            {link && <a href={link.url} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />{link.titulo}</a>}
        </div>
    );
}
