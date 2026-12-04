import React from 'react';
import { FRASES } from '../frasesDinamicas';
import { capaActual, objSel } from '../lector';
import { useProcesoCtx } from '../ProcesoContexto';
import Casos from './Casos';
import Frase from './Frase';
import PiezaEspecialidad from './PiezaEspecialidad';
import { PiezaCuello, PiezaFecha, PiezaIntentos } from './PiezaIntentos';
import { PiezaPuntaje, PiezaPuntajeActual } from './PiezaPuntaje';
import { PiezaCapa, PiezaDinamica, PiezaValidacion } from './PiezasEmocion';
import { PiezaAyuda, PiezaObjeciones, Reframes, SigueVigente } from './PiezasObjecion';
import Ramas from './Ramas';
import Sugerencias from './Sugerencias';

const PROPIAS = {
  especialidad: PiezaEspecialidad, puntaje: PiezaPuntaje, puntajeActual: PiezaPuntajeActual, intentos: PiezaIntentos,
  fecha: PiezaFecha, validacion: PiezaValidacion, capa: PiezaCapa, cuello: PiezaCuello, ayuda: PiezaAyuda,
  objeciones: PiezaObjeciones, sigueVigente: SigueVigente, reframes: Reframes,
};

/** Dibuja una pieza del guion (`guion.js`) según su tipo. */
export default function Pieza({ pieza: p, etapa }) {
  const { st, d, texto } = useProcesoCtx();
  switch (p.t) {
    case 'frase': {
      const armada = p.din ? FRASES[p.din](d) : { texto: p.texto };
      const sugerida = !!p.clave && capaActual(st).sugerida === p.clave;
      return <Frase id={p.id} texto={texto(armada.texto, p)} clave={p.clave} etapa={etapa} elegir={armada.elegir} sugerida={sugerida} />;
    }
    case 'titulo': return <h4 className="pl-titulo">{p.texto}</h4>;
    case 'nota': return <p className="pl-nota">{p.texto}</p>;
    case 'casos': return <Casos pieza={p} etapa={etapa} />;
    case 'boton': {
      const armada = p.din ? FRASES[p.din](d) : { texto: p.texto };
      const marca = `qbt_${p.id}`;
      return (
        <Frase id={marca} texto={texto(armada.texto, p)} etapa={etapa} elegir={armada.elegir}>
          <Ramas id={`bt_${p.id}`} opciones={p.opciones} marca={marca} clave={(v) => `bt_${p.id}_${v}`} />
        </Frase>
      );
    }
    case 'dinamica': return <PiezaDinamica id={p.id} />;
    case 'sugs': return <Sugerencias etapa={etapa} />;
    case 'objFlujo':
      if (!objSel(st).length) return null;
      return <div className="pl-flujo">{p.piezas.map((x, i) => <Pieza key={x.id || `${x.t}${i}`} pieza={x} etapa={etapa} />)}</div>;
    default: {
      const Propia = PROPIAS[p.t];
      return Propia ? <Propia /> : null;
    }
  }
}
