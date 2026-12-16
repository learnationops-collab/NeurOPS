// Las tarjetas de opción del árbol de «Resultado» (ADR-W584, mockup aprobado el 16/12/2026).
//
// Cada opción lleva el color de lo que significa (sí verde, no rojo, después amarillo; la seña
// amarilla, el split pay lila, el pay in full verde) en el borde, en la caja del ícono, que se dibuja
// solo al entrar, y en el humo, que está siempre y se enciende en la elegida
// (`docs/diseno_humo_aura.md`). Los programas van los cinco en una fila, del más completo al más
// simple. Una opción con `hijos` («Ya es alumno») no elige: abre sus hijas debajo.

import { motion } from 'framer-motion';
import {
  AlertTriangle, CheckCircle2, Clock, Coins, Crown, Eye, EyeOff, Gem, GraduationCap, HelpCircle, Map as MapIcon, Rocket,
  Split, ThumbsDown, ThumbsUp, Ticket, User, UserCheck, Users, UserX, X,
} from 'lucide-react';
import { colorDeOpcion } from '../arbolResultado.elite';
import './opciones.css';

const ICONOS_OPCION = {
  'decisor:true': UserCheck, 'decisor:false': UserX,
  'oferta:true': Eye, 'oferta:false': EyeOff,
  'cierre:true': ThumbsUp, 'cierre:false': ThumbsDown, 'cierre:paga_despues': Clock,
  'que_registra:venta': Coins, 'que_registra:pago': Clock,
  'tipo_pago:Seña': Coins, 'tipo_pago:parcial': Split, 'tipo_pago:completo': CheckCircle2, 'tipo_pago:alumno': GraduationCap,
  'refs_ask:si': Users, 'refs_ask:no': User, 'refs_ask:no_pedido': X,
};
const ICONOS_PROGRAMA = { Crown, Map: MapIcon, Gem, Rocket, Ticket };

export const iconoDeOpcion = (clave, valor) => ICONOS_OPCION[`${clave}:${valor}`]
  || (valor === true ? ThumbsUp : valor === false ? ThumbsDown : null);

const entrada = (reducido, i) => (reducido ? {} : { style: { animationDelay: `${i * 45}ms` } });

export function OpcionGrande({ opcion, activa, onClick, reducido, clave, indice = 0, abierta = false }) {
  const Icono = iconoDeOpcion(clave, opcion.valor);
  const color = colorDeOpcion(opcion);
  const { style } = entrada(reducido, indice);
  return (
    <motion.button
      type="button"
      className={`fi-op${color ? ' fi-op--color' : ''}`}
      onClick={onClick}
      aria-pressed={activa}
      aria-expanded={opcion.hijos ? abierta : undefined}
      title={opcion.aviso || undefined}
      style={{ ...(color ? { '--c': color } : {}), ...style }}
      whileTap={reducido ? undefined : { scale: 0.98 }}
      data-aviso={opcion.aviso ? '1' : undefined}
    >
      <span className="fi-humo fi-humo--tile" aria-hidden="true"><i /><i /><i /></span>
      {Icono && <span className="fi-op-ico"><Icono aria-hidden="true" /></span>}
      <b className="ln-t-body">{opcion.label}</b>
      {opcion.sub && <small className="ln-t-caption ln-muted">{opcion.sub}</small>}
      {opcion.aviso && (
        <small className="ln-t-caption fi-op-aviso">
          <AlertTriangle size={12} aria-hidden="true" />
          {opcion.aviso}
        </small>
      )}
    </motion.button>
  );
}

/** Renovación y Upsell, debajo de «Ya es alumno». */
export function HijasDeOpcion({ hijos, valor, onElegir, reducido }) {
  return (
    <motion.div className="fi-op-hijas" role="group" aria-label="Ya es alumno"
      initial={reducido ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
      {hijos.map((h) => (
        <button key={h.valor} type="button" className="fi-op-hija" aria-pressed={valor === h.valor}
          title={h.aviso || undefined} data-aviso={h.aviso ? '1' : undefined} onClick={() => onElegir(h)}>
          <b>{h.label}</b>
          <small>{h.aviso || h.sub}</small>
        </button>
      ))}
    </motion.div>
  );
}

/** ¿Qué programa compró? Los cinco en una fila, del más completo al más simple. */
export function ProgramasFila({ opciones, valor, onElegir, reducido }) {
  return (
    <>
      <div className="fi-prog-escala" aria-hidden="true">
        <span>Más completo</span><i /><span>Más simple</span>
      </div>
      <div className="fi-prog" role="group" aria-label="Programas">
        {opciones.map((p, i) => {
          const Icono = ICONOS_PROGRAMA[p.icono] || Gem;
          return (
            <motion.button key={p.valor} type="button" className="fi-op fi-op--color fi-prog-op" aria-pressed={valor === p.valor}
              style={{ '--c': p.color, ...entrada(reducido, i).style }} whileTap={reducido ? undefined : { scale: 0.98 }}
              onClick={() => onElegir(p)}>
              <span className="fi-humo fi-humo--tile" aria-hidden="true"><i /><i /><i /></span>
              {p.nuevo && <span className="fi-prog-nuevo">Nuevo</span>}
              <span className="fi-prog-cab">
                <span className="fi-op-ico"><Icono aria-hidden="true" /></span>
                <span className="fi-prog-code">{p.valor}</span>
              </span>
              <b className="ln-t-body">{p.label}</b>
              {p.tip && <Globito texto={p.tip} />}
            </motion.button>
          );
        })}
      </div>
    </>
  );
}

// El «?» de un programa: el texto en el `data-tip` global de la ficha (no abre nada propio).
function Globito({ texto }) {
  return (
    <span className="fi-prog-tip" data-tip={texto} aria-label={texto} role="img">
      <HelpCircle aria-hidden="true" />
    </span>
  );
}
