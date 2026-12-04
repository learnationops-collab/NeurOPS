import { useCallback, useEffect, useState } from 'react';

// Ir a un punto del guion (artifact: firstMissing, goFlash y el clic en un [hueco]): abre la etapa y, cuando ya
// está dibujada, baja hasta el destino y lo hace destellar.
//   'falta'     la primera frase sin decir (ni salteada, ni «ya lo dijo antes»)
//   'tarjetas'  las tarjetas de «Profundizar lo que ya dijo»
//   {clave}     la respuesta con esa clave (y le pone el foco)

const DURACION_DESTELLO = 1600;

export function destellar(el, quieto) {
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: quieto ? 'auto' : 'smooth' });
  el.classList.remove('pl-destello');
  void el.offsetWidth; // eslint-disable-line no-void
  el.classList.add('pl-destello');
  setTimeout(() => el.classList.remove('pl-destello'), DURACION_DESTELLO);
}

function buscar(destino) {
  const etapa = document.querySelector('.pl-etapa');
  if (!etapa) return null;
  if (destino === 'falta') return etapa.querySelector('[data-frase][data-estado=""]') || etapa;
  if (destino === 'tarjetas') return etapa.querySelector('.pl-sugs') || etapa;
  if (destino?.clave) return etapa.querySelector(`[data-clave="${destino.clave}"]`);
  return null;
}

/** `ir(n, destino)`: abre la etapa `n` y lleva la vista al destino. */
export function useNavegar(etapaActual, irA, quieto) {
  const [pedido, setPedido] = useState(null);
  const ir = useCallback((n, destino = null) => {
    irA(String(n));
    setPedido({ n: String(n), destino, t: Date.now() });
  }, [irA]);

  useEffect(() => {
    if (!pedido || pedido.n !== etapaActual) return undefined;
    let vueltas = 0;
    let raf = 0;
    const paso = () => {
      // Si el destino no está a la vista (una respuesta que todavía no se abrió), se queda en la etapa.
      const el = buscar(pedido.destino) || (vueltas > 20 ? document.querySelector('.pl-etapa') : null);
      if (el || vueltas > 20) {
        if (el) {
          destellar(el, quieto);
          if (pedido.destino?.clave) el.querySelector('textarea, input')?.focus({ preventScroll: true });
        }
        setPedido(null);
        return;
      }
      vueltas += 1;
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [pedido, etapaActual, quieto]);

  return { ir, conDestino: !!pedido?.destino };
}
