// El «?» de cada cosa de la oferta de Elite Learners (ADR-W584): al pasar el mouse o con el foco
// abre una explicación animada que usa el número cargado. Flota en la capa superior (`useEnPantalla`).

import { useState } from 'react';
import { ArrowRight, HelpCircle, Pencil, Send, User } from 'lucide-react';
import { useEnPantalla } from '../../ui/useEnPantalla';

const TEXTOS = {
  individuales: 'Encuentros privados 1 a 1 con el coach, en todo el programa.',
  grupales: 'Cada día se da el mismo tema a la tarde y a la noche, así que va a una sola por día, en el turno que le quede. El número es cuántos días por semana puede ir (hasta 5).',
  correcciones: 'Por cada ejecución: el envío trae la primera corrección y cada reenvío suma otra.',
};
const ORDEN_DIAS = [0, 3, 1, 4, 2];

function Individuales({ n }) {
  return (
    <>
      <div className="fi-ex-uno">
        <span className="fi-ex-persona"><User aria-hidden="true" /><small>Coach</small></span>
        <i className="fi-ex-guion" aria-hidden="true" />
        <span className="fi-ex-persona fi-ex-persona--alumna"><b>LF</b><small>Alumna</small></span>
      </div>
      <div className="fi-ex-sesiones">
        {Array.from({ length: Math.min(n, 8) }, (_, j) => (
          <span key={j} className="fi-ex-slot" style={{ animationDelay: `${j * 70}ms` }}>{j + 1}</span>
        ))}
        {n > 8 && <span className="fi-ex-slot fi-ex-slot--mas">{`+${n - 8}`}</span>}
      </div>
    </>
  );
}

function Grupales({ n }) {
  const dias = ORDEN_DIAS.slice(0, n);
  return (
    <div className="fi-ex-semana">
      <span />
      {['L', 'M', 'M', 'J', 'V'].map((d, i) => <small key={`${d}${i}`}>{d}</small>)}
      {['Tarde', 'Noche'].map((franja, f) => [
        <small key={franja} className="fi-ex-franja">{franja}</small>,
        ...[0, 1, 2, 3, 4].map((d) => {
          const orden = dias.indexOf(d);
          return (
            <i key={`${franja}${d}`} className="fi-ex-celda" data-on={orden >= 0 ? '1' : undefined}
              data-fila={f} style={{ animationDelay: `${orden >= 0 ? 120 + orden * 120 : 0}ms` }} />
          );
        }),
      ])}
    </div>
  );
}

function Correcciones({ n }) {
  const cadena = [];
  if (n > 0) {
    cadena.push(['Envío', false]);
    for (let k = 1; k <= Math.min(n, 4); k += 1) {
      if (k > 1) cadena.push(['Reenvío', false]);
      cadena.push([`Corrección ${k}`, true]);
    }
    if (n > 4) cadena.push([`+${n - 4} más`, true]);
  }
  if (!cadena.length) return <small className="fi-ex-vacio">Sin correcciones.</small>;
  return (
    <div className="fi-ex-cadena">
      {cadena.map(([label, corr], i) => (
        <span key={label} className="fi-ex-eslabon-wrap">
          <span className="fi-ex-eslabon" data-corr={corr ? '1' : undefined} style={{ animationDelay: `${i * 70}ms` }}>
            {corr ? <Pencil aria-hidden="true" /> : <Send aria-hidden="true" />} {label}
          </span>
          {i < cadena.length - 1 && <ArrowRight className="fi-ex-flecha" aria-hidden="true" />}
        </span>
      ))}
    </div>
  );
}

export default function ExplicaOferta({ clave, label, n, alDerecha }) {
  const [abierto, setAbierto] = useState(false);
  const pop = useEnPantalla();
  const Dibujo = { individuales: Individuales, grupales: Grupales, correcciones: Correcciones }[clave];
  return (
    <span className="fi-ex" onMouseEnter={() => setAbierto(true)} onMouseLeave={() => setAbierto(false)}>
      <button type="button" className="fi-ex-btn" aria-label={`Qué es: ${label}`} aria-expanded={abierto}
        onFocus={() => setAbierto(true)} onBlur={() => setAbierto(false)}
        onKeyDown={(e) => { if (e.key === 'Escape' && abierto) { e.stopPropagation(); setAbierto(false); } }}>
        <HelpCircle aria-hidden="true" />
      </button>
      {abierto && (
        <span ref={pop} className={`fi-ex-pop${alDerecha ? ' fi-ex-pop--der' : ''}`} role="tooltip">
          <Dibujo n={n} />
          <small className="fi-ex-txt">{TEXTOS[clave]}</small>
        </span>
      )}
    </span>
  );
}
