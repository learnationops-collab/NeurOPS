import React from 'react';
import { DONDE_CLAVE } from '../guion';
import { useProcesoCtx } from '../ProcesoContexto';
import { MAPA_HUECOS, trozosConHuecos } from '../texto';

// De qué respuesta sale un [hueco] que todavía no tiene valor, y en qué etapa está.
const FUENTE = { palabras: 'emocional' };
const ETAPA_EXTRA = { fecha_examen: '2', puntaje: '2', objecion: '5', ayuda: '5' };
const dondeHueco = (rotulo) => {
  const k0 = MAPA_HUECOS[String(rotulo).trim().toLowerCase()];
  const clave = FUENTE[k0] || k0;
  const etapa = clave && (DONDE_CLAVE[clave]?.etapa || ETAPA_EXTRA[clave]);
  return etapa ? { clave, etapa } : null;
};

/** Un hueco sin llenar: un toque lleva a la respuesta que lo llena (y la hace destellar). */
function Hueco({ t }) {
  const { ir } = useProcesoCtx();
  const donde = dondeHueco(t);
  if (!donde) return <span className="pl-hueco" data-tip="Todavía no lo dijo">{t}</span>;
  const irAlli = (e) => {
    // Si la respuesta está en la misma frase, el toque sigue siendo «la dije».
    const propia = e.currentTarget.closest('.pl-frase')?.querySelector(`[data-clave="${donde.clave}"]`);
    if (propia) return;
    e.stopPropagation();
    e.preventDefault();
    ir(donde.etapa, { clave: donde.clave });
  };
  return (
    <span className="pl-hueco pl-hueco--ir" role="link" data-tip="Todavía no lo dijo|Tocá para ir a anotarlo" onClick={irAlli}>{t}</span>
  );
}

/**
 * Un texto del guion dibujado: lo que sale de lo que dijo el lead, resaltado; lo sugerido, en otro tono; y lo que
 * falta, como hueco («[especialidad]»), que lleva a donde se anota. Los párrafos se separan con una línea en blanco.
 */
export default function Texto({ texto, as: Tag = 'span' }) {
  const parrafos = String(texto || '').split(/\n\n+/);
  return (
    <Tag className="pl-texto">
      {parrafos.map((p, i) => (
        <span key={i} className="pl-parrafo">
          {trozosConHuecos(p).map((x, j) => {
            if (x.tipo === 'texto') return <React.Fragment key={j}>{x.t}</React.Fragment>;
            if (x.tipo === 'hueco') return <Hueco key={j} t={x.t} />;
            return (
              <span key={j} className={`pl-${x.tipo}`} data-tip={x.tipo === 'marca' ? 'Sale de lo que dijo' : 'Sugerido con lo que ya dijo'}>{x.t}</span>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}
