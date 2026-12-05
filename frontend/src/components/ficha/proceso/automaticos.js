// Lo que el proceso completa solo después de cada cambio (artifact: autoCB y el reloj de `paint`):
//   · el cuello de botella se llena con los problemas que ya nombró y queda «ya lo dijo antes» (mientras el closer
//     no lo edite: `problema_auto`), y «¿algo más que hayas ubicado?» se da por hecha si ya nombró dos o más;
//   · el reloj de la llamada arranca con la primera frase tildada.
// Función pura: devuelve el mismo objeto si no hay nada que cambiar (así no se guarda de más).
import { problemas } from './lector';
import { joinY } from './texto';

const SEGUNDO = 'e4_segundo';

function cuello(st, ctx) {
  const pl = problemas(st, ctx);
  const f = { ...st.f };
  const c = { ...st.c };
  let cambio = false;
  const pon = (obj, k, v) => { if (obj[k] !== v) { if (v === undefined) delete obj[k]; else obj[k] = v; cambio = true; } };
  if (pl.length && (!String(f.problema || '').trim() || f.problema_auto === '1')) {
    pon(f, 'problema', joinY(pl.map((x) => x.p)));
    pon(f, 'problema_auto', '1');
    if (!c.qcb || c.qcb === 'skip') pon(c, 'qcb', 'auto');
  } else if (!pl.length && f.problema_auto === '1') {
    pon(f, 'problema', undefined);
    pon(f, 'problema_auto', undefined);
    if (c.qcb === 'auto') pon(c, 'qcb', undefined);
  }
  const nombrados = String(f.problema || '').split(/,|\by\b|\n|;/).map((x) => x.trim()).filter(Boolean).length;
  if (nombrados >= 2) { if (!c[SEGUNDO] || c[SEGUNDO] === 'skip') pon(c, SEGUNDO, 'auto'); } else if (c[SEGUNDO] === 'auto') pon(c, SEGUNDO, undefined);
  return cambio ? { ...st, f, c } : st;
}

/** El estado con lo automático aplicado. `hechas`: cuántas frases van tildadas (para el reloj). */
export function conAutomaticos(st, ctx, hechas) {
  let r = cuello(st, ctx);
  if (hechas > 0 && !r.ses) {
    const ahora = Date.now();
    r = { ...r, ses: { st: ahora, acc: 0, since: ahora } };
  }
  return r;
}

/** Lo que explica una frase marcada sola (se ve al abrirla). */
export const NOTA_AUTOMATICA = {
  qcb: (st) => (st.f.problema_auto === '1' ? 'Marcada sola: ya nombró estos problemas antes. Si querés, editá la respuesta.' : ''),
  [SEGUNDO]: () => 'Marcada sola: ya nombró más de un problema en el cuello de botella.',
};
