import React from 'react';
import { trozosConHuecos } from '../texto';

/**
 * Un texto del guion dibujado: lo que sale de lo que dijo el lead, resaltado; lo sugerido, en otro tono; y lo que
 * falta, como hueco («[especialidad]»). Los párrafos se separan con una línea en blanco.
 */
export default function Texto({ texto, as: Tag = 'span' }) {
  const parrafos = String(texto || '').split(/\n\n+/);
  return (
    <Tag className="pl-texto">
      {parrafos.map((p, i) => (
        <span key={i} className="pl-parrafo">
          {trozosConHuecos(p).map((x, j) => (x.tipo === 'texto' ? <React.Fragment key={j}>{x.t}</React.Fragment> : (
            <span key={j} className={`pl-${x.tipo}`}
              data-tip={x.tipo === 'marca' ? 'Sale de lo que dijo' : x.tipo === 'adivinado' ? 'Sugerido con lo que ya dijo' : 'Todavía no lo dijo'}>
              {x.t}
            </span>
          )))}
        </span>
      ))}
    </Tag>
  );
}
