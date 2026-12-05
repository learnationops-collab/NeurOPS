import React from 'react';
import { motion } from 'framer-motion';
import { User, Users } from 'lucide-react';
import { Segmented } from '../../../standard';
import { claseDe, claveClase, renglones } from '../lector';
import { useEntrada, useProcesoCtx } from '../ProcesoContexto';

const OPCIONES = [{ value: 'yo', label: 'Individual' }, { value: 'otros', label: 'Para otros' }];

/** Individual o para otros, para un renglón de lo que dijo (se guarda en `st.cl`, por renglón). */
export function ParaQuien({ texto }) {
  const { st, a } = useProcesoCtx();
  const clase = claseDe(st, texto);
  return (
    <span className="pl-cls" onClick={(e) => e.stopPropagation()} role="presentation">
      <Segmented size="sm" value={clase} label="Para quién" options={OPCIONES}
        onChange={(v) => a.cambiar((p) => ({ ...p, cl: { ...(p.cl || {}), [claveClase(texto)]: v } }))} />
    </span>
  );
}

/** Ícono de para quién es (en Lo central y en la lista de capas). */
export const IconoClase = ({ clase, size = 12 }) => (clase === 'otros' ? <Users size={size} /> : <User size={size} />);

/**
 * Cuando una respuesta trae varias cosas (un renglón cada una), se listan para marcar si cada una es individual o
 * para otros: lo que es para otros cambia cómo se baja después (etapa 8, «¿Qué pensaría [persona]…?»).
 */
export default function Clasificar({ valor }) {
  const entrada = useEntrada();
  const { st } = useProcesoCtx();
  const items = renglones(valor);
  if (items.length < 2) return null;
  return (
    <div className="pl-varias">
      <span className="pl-rotulo">{items.length} respuestas distintas</span>
      {items.map((x, i) => (
        <motion.div key={x} className={`pl-varias-fila pl-varias-fila--${claseDe(st, x)}`} {...entrada(i)}>
          <span className="pl-varias-tx"><IconoClase clase={claseDe(st, x)} />{x}</span>
          <ParaQuien texto={x} />
        </motion.div>
      ))}
    </div>
  );
}
