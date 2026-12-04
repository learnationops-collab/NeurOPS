// Qué frases cuentan en cada etapa (las que se ven con lo que ya se respondió) y cuánto se recorrió. Lo usan el
// riel de etapas, la barra de avance y el guardado (`pc`, para la bitácora). Y la fecha del examen (etapa 2).
import { FECHA_EXAMEN, MESES } from './catalogos';
import { ETAPAS } from './guion';
import { objSel } from './lector';
import { M } from './texto';

/** Los ids de las frases visibles de una etapa, con el estado actual. */
export function frasesVisibles(etapa, st) {
  const ids = [];
  const recorrer = (piezas) => piezas.forEach((p) => {
    switch (p.t) {
      case 'frase': ids.push(p.id); break;
      case 'boton': ids.push(`qbt_${p.id}`); break;
      case 'especialidad': ids.push('qesp'); if (String(st.f.esp_sel || '').split('|').filter(Boolean).length > 1) ids.push('qesp2', 'qesp3'); break;
      case 'puntaje': ids.push('qpt1'); break;
      case 'puntajeActual': ids.push('qpt2'); break;
      case 'intentos': ids.push('qint'); break;
      case 'fecha': ids.push('qfecha'); break;
      case 'validacion': ids.push('qvalid'); break;
      case 'cuello': ids.push('qcb'); break;
      case 'dinamica': ids.push(`q_${p.id}`); break;
      case 'sigueVigente': ids.push('qsv'); break;
      case 'ayuda':
        ids.push('qayu');
        if (st.c.yayu === 'Y') ids.push('qayuf');
        if (st.c.yayu === 'N') ids.push('qayun');
        if (st.c.yayu === 'N' && String(st.f.ayuda_freno || '').trim()) ids.push('qcamb');
        break;
      case 'objFlujo': if (objSel(st).length) recorrer(p.piezas); break;
      default: break;
    }
  });
  recorrer(etapa.piezas);
  return ids;
}

export function progresoEtapa(etapa, st) {
  const ids = frasesVisibles(etapa, st);
  const hechas = ids.filter((id) => !!st.c[id]).length;
  return { hechas, total: ids.length, pct: ids.length ? Math.round((hechas / ids.length) * 100) : 0 };
}

export function progresoTotal(st) {
  let hechas = 0; let total = 0;
  const porEtapa = {};
  ETAPAS.forEach((e) => {
    const p = progresoEtapa(e, st);
    hechas += p.hechas; total += p.total;
    porEtapa[e.n] = p.pct;
  });
  return { pct: total ? Math.round((hechas / total) * 100) : 0, porEtapa, hechas };
}

// --- Fecha del examen ------------------------------------------------------------------------

const enMeses = (diff) => (diff <= 0 ? 'este mes' : diff === 1 ? 'falta 1 mes' : `faltan ${diff} meses`);

function opcionesDe(d, hoy = new Date()) {
  const y = hoy.getFullYear(); const m = hoy.getMonth() + 1;
  const y1 = m <= d.m ? y : y + 1;
  const diff = (y1 - y) * 12 + (d.m - m);
  return { cerca: { y: y1, diff }, lejos: { y: y1 + 1, diff: diff + 12 } };
}

function fechaPropia(f, hoy = new Date()) {
  const m = parseInt(f.fx_m, 10); const y = parseInt(f.fx_y, 10); const dd = parseInt(f.fx_d, 10);
  if (!m || !y) return null;
  return { txt: `${dd ? `${dd} de ` : ''}${MESES[m - 1]} de ${y}`, diff: (y - hoy.getFullYear()) * 12 + (m - (hoy.getMonth() + 1)) };
}

/**
 * La pregunta de la fecha según el examen: {texto, chips:[{y, label, on}], propia (se muestra mes/año/día), nota,
 * fecha (para el hueco [fecha]), meses, faltan (la cuenta de la fecha propia)}.
 */
export function fechaExamen(st) {
  const ex = st.f.examen || '';
  const d = FECHA_EXAMEN[ex];
  const vv = st.c.yint === 'Y' ? 'volver a presentar' : 'presentar';
  const propiaOn = !d || st.f.fx_c === '1';
  const cd = fechaPropia(st.f);
  const elFecha = (txt) => `${/^\d/.test(txt) ? 'el' : 'en'} ${M(txt)}`;
  const r = { chips: [], propia: propiaOn, nota: '', fecha: cd?.txt || '', meses: cd ? cd.diff : null,
    faltan: cd ? (cd.diff < 0 ? 'esa fecha ya pasó' : cd.diff === 0 ? 'es este mes' : enMeses(cd.diff)) : '' };
  if (d) {
    const o = opcionesDe(d);
    const elegido = parseInt(st.f.fecha_anio, 10);
    const auto = o.cerca.diff < 4 ? o.lejos : o.cerca;
    const pick = elegido === o.cerca.y ? o.cerca : elegido === o.lejos.y ? o.lejos : auto;
    r.chips = [o.cerca, o.lejos].map((x) => ({ y: x.y, label: `${d.lab} ${x.y} · ${enMeses(x.diff)}`, on: !propiaOn && x === pick }));
    if (!propiaOn) {
      r.texto = pick === o.lejos && o.cerca.diff < 4
        ? `Estás apuntando ${d.pre ? `${d.pre.trim()} ` : 'a '}${M(`${d.lab} de ${pick.y}`)}, ¿no? No al de ${d.lab} de ${o.cerca.y}, que es en ${o.cerca.diff <= 0 ? 'este mes' : o.cerca.diff === 1 ? 'un mes' : `${o.cerca.diff} meses`}.`
        : `Y lo planeás ${vv} ${d.pre || 'en '}${M(`${d.lab} de ${pick.y}`)}, ¿correcto?`;
      r.fecha = `${d.lab} de ${pick.y}`;
      r.meses = pick.diff;
    } else {
      r.texto = cd ? `Y lo planeás ${vv} ${elFecha(cd.txt)}, ¿correcto?` : '¿Para cuándo lo tenés pensado?';
    }
    if (ex === 'ENARM Perú') r.nota = 'Perú se mueve entre junio y agosto: confirmá el mes con el lead.';
  } else if (ex === 'USMLE') {
    r.texto = cd ? `Entonces te ponés fecha para ${M(cd.txt)}, ¿correcto?` : 'El Step lo elegís vos: ¿para cuándo te querés poner fecha?';
    r.nota = 'Sin fecha fija: poner fecha es parte de la llamada. Marcá al menos mes y año.';
  } else {
    r.texto = cd ? `Y lo planeás ${vv} ${elFecha(cd.txt)}, ¿correcto?` : `¿En tu cabeza cuándo tenés estipulado ${vv}lo?`;
    if (ex === 'EUNACOM') r.nota = 'EUNACOM no tiene fecha fija conocida: marcá mes y año aproximados.';
  }
  r.conChips = !!d;
  return r;
}
