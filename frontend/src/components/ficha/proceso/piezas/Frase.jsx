import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, CheckCheck, Minus, Plus, Undo2 } from 'lucide-react';
import { Chip, LinkButton } from '../../../standard';
import { NOTA_AUTOMATICA } from '../automaticos';
import { useProcesoCtx } from '../ProcesoContexto';
import { textoPlano, tipoNumero } from '../texto';
import Aceptacion, { pideAceptacion } from './Aceptacion';
import Elegir from './Elegir';
import Respuesta, { Duracion } from './Respuesta';
import Texto from './Texto';

/** Lleva la vista a la frase que sigue (o a su respuesta): «tocar avanza». */
export function avanzarDesde(el, reducido) {
  if (!el) return;
  // La primera frase que viene después en la página (también desde una tarjeta que no cuenta como frase).
  const sig = [...document.querySelectorAll('.pl-etapa [data-frase]')]
    .find((x) => x !== el && !el.contains(x) && (el.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING)); // eslint-disable-line no-bitwise
  if (sig) sig.scrollIntoView({ block: 'center', behavior: reducido ? 'auto' : 'smooth' });
}

/** Pistas de Work: lo que ya contestó en el formulario o la confirmación, con «Usar» para pasarlo a la respuesta. */
function Pistas({ id, clave }) {
  const { st, ctx, a } = useProcesoCtx();
  const pistas = (ctx.pistas?.[clave] || []).filter((p) => String(st.f[clave] || '').trim() !== p.texto);
  if (!pistas.length) return null;
  return (
    <div className="pl-pistas">
      {pistas.map((p) => (
        <div key={`${p.origen}${p.texto}`} className="pl-pista">
          <span className="pl-pista-de">{p.origen}</span>
          <span className="pl-pista-tx">{p.texto}</span>
          <LinkButton icon={<Plus size={14} />} data-tip="Usar|Pasa a la respuesta y queda como «ya lo dijo antes»"
            onClick={() => a.cambiar((s) => ({ ...s, f: { ...s.f, [clave]: p.texto }, c: { ...s.c, [id]: 'auto' } }))}>Usar</LinkButton>
        </div>
      ))}
    </div>
  );
}

/**
 * Una frase del guion: se toca al decirla (queda tildada y la vista baja a la que sigue). Puede llevar respuesta
 * (texto, duración o lo que pase la pieza en `children`), la fila para elegir qué nombrar, «¿Entró?» y saltear.
 * La que ya contestó antes (`'auto'`) se ve cerrada: «Completada · ya lo dijo antes», y se abre para ver o editar.
 * `sugerida`: la pregunta que conviene hacer ahora (etapa 3, según la capa). `sinSaltear`: las de las tarjetas.
 */
export default function Frase({ id, texto, clave = null, etapa, elegir = null, sinRespuesta = false, placeholder, children, cuenta = true, sugerida = false, sinSaltear = false }) {
  const { st, a } = useProcesoCtx();
  const reducido = useReducedMotion();
  const ref = useRef(null);
  const [abierta, setAbierta] = useState(false);
  const estado = st.c[id];
  const hecha = !!estado && estado !== 'skip';
  const salteada = estado === 'skip';
  const auto = estado === 'auto';
  const plano = textoPlano(texto);
  const numero = clave ? tipoNumero(plano) : null;
  const marca = hecha ? (auto ? 'auto' : 'hecha') : salteada ? 'salteada' : '';
  const notaAuto = auto ? NOTA_AUTOMATICA[id]?.(st) : '';

  const tocar = () => {
    a.alternar(id);
    if (hecha) return;
    const area = ref.current?.querySelector('textarea, input');
    if (area && !String(area.value || '').trim()) { area.focus(); return; }
    avanzarDesde(ref.current, reducido);
  };

  if (auto && !abierta) {
    return (
      <div className="pl-frase pl-frase--auto" data-frase={cuenta ? id : undefined} data-estado="auto" data-clave={clave || undefined} ref={ref}>
        <span className="pl-tick pl-tick--on" aria-hidden="true"><CheckCheck size={14} /></span>
        <span className="pl-frase-corta">{plano}</span>
        <Chip subtle color="#2EE6C8">Completada · ya lo dijo antes</Chip>
        <LinkButton onClick={() => setAbierta(true)}>Ver o editar</LinkButton>
      </div>
    );
  }

  return (
    <motion.div className={`pl-frase${hecha ? ' pl-frase--hecha' : ''}${salteada ? ' pl-frase--salteada' : ''}${sugerida && !hecha ? ' pl-frase--sugerida' : ''}`}
      data-frase={cuenta ? id : undefined} data-estado={marca} data-clave={clave || undefined} ref={ref} layout={reducido ? false : 'position'}>
      <div className="pl-frase-cab">
        <button type="button" className="pl-decir" aria-pressed={hecha} onClick={tocar}>
          <span className={`pl-tick${hecha ? ' pl-tick--on' : ''}`} aria-hidden="true">{hecha && <Check size={14} strokeWidth={3} />}</span>
          <Texto texto={texto} />
          {sugerida && !hecha && <Chip subtle color="#2EE6C8" className="pl-sugerida">Sugerida</Chip>}
        </button>
        {!sinSaltear && <button type="button" className="pl-saltear" aria-pressed={salteada}
          aria-label={salteada ? 'Volver a incluir esta pregunta' : 'No la voy a hacer'}
          data-tip={salteada ? 'La voy a hacer' : 'Saltear|No la voy a hacer'}
          onClick={() => a.marcar(id, salteada ? undefined : 'skip')}>
          {salteada ? <Undo2 size={15} /> : <Minus size={15} />}
        </button>}
      </div>
      {!salteada && (
        <div className="pl-frase-cuerpo">
          {auto && <LinkButton onClick={() => setAbierta(false)}>Contraer</LinkButton>}
          {notaAuto && <p className="pl-nota">{notaAuto}</p>}
          {elegir && <Elegir {...elegir} />}
          {children}
          {clave && !sinRespuesta && (numero
            ? <Duracion id={id} clave={clave} tipo={numero} />
            : <Respuesta id={id} clave={clave} placeholder={placeholder} />)}
          {clave && <Pistas id={id} clave={clave} />}
          {pideAceptacion(etapa, plano) && <Aceptacion id={id} />}
        </div>
      )}
    </motion.div>
  );
}
