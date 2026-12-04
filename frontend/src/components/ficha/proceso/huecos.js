// Con qué se llena cada [hueco] del guion. Lo que falta se adivina cuando se puede (el primer problema o la
// primera objeción nombrados) y se pinta distinto: es una sugerencia, no algo que dijo.
import { palabrasHasta, textoObjecion } from './lector';
import { fechaExamen } from './progreso';
import { DURACIONES, llenarHuecos, low1 } from './texto';

export function valorHueco(d) {
  const { st, ctx } = d;
  return (clave, pieza) => {
    if (clave === 'palabras') return { v: low1(palabrasHasta(st, pieza?.clave)) };
    if (DURACIONES.includes(clave)) return { v: d.durV(clave) };
    if (clave === 'fecha_examen') return { v: fechaExamen(st).fecha };
    if (clave === 'nombre') return { v: st.f.nombre || ctx.primerNombre };
    if (clave === 'objecion') {
      const v = textoObjecion(st);
      if (v) return { v };
      const o = d.notas.find((x) => x.t === 'objecion');
      return o ? { v: o.l, adivinado: true } : null;
    }
    if (clave === 'problema') {
      if (String(st.f.problema || '').trim()) return { v: st.f.problema };
      return d.probs[0] ? { v: d.probs[0].p, adivinado: true } : null;
    }
    if (clave === 'metodo') {
      if (String(st.f.metodo || '').trim()) return { v: st.f.metodo };
      return st.f.a_complemento ? { v: st.f.a_complemento, adivinado: true } : null;
    }
    const v = st.f[clave];
    return v ? { v: String(v) } : null;
  };
}

/** El texto de una pieza listo para dibujar: los [huecos] llenos. */
export const textoListo = (d, texto, pieza) => llenarHuecos(texto, valorHueco(d), pieza);
