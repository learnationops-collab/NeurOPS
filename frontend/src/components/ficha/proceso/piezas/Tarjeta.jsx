import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, ChevronDown, Minus, Plus, Undo2, X } from 'lucide-react';
import { Chip, Input, LinkButton } from '../../../standard';
import { AYUDAS, COLOR_NOTA, OBJECIONES, TIPO_NOTA } from '../catalogos';
import { ayudasDeNota, ayudasTodas, deDonde, lista, objSel } from '../lector';
import { useEntrada, useProcesoCtx } from '../ProcesoContexto';
import { M, hash, joinY, nrm } from '../texto';
import Frase from './Frase';
import Respuesta, { alternarObjecion } from './Respuesta';

// Lo que se anota desde una tarjeta, según su tipo: en qué respuesta y con qué rótulo (artifact: TACT).
const ANOTAR = { problema: ['problema', 'Anotar en Problemas', '4'], intento: ['ayuda', 'Anotar en Intentos pasados', '5'] };

/** Lo que hace «Anotar en Intentos pasados»: buscó ayuda (Sí), con lo que nombró, y lo que respondió a «qué le faltó». */
function anotarIntento(p, ctx, nota, h) {
  const usadas = lista(p.f.ayuda_usado);
  ayudasDeNota(p, ctx, nota).forEach((x) => { if (!usadas.includes(x)) usadas.push(x); });
  const f = { ...p.f, ayuda_usado: usadas.join('|') };
  const dichas = Object.keys(p.f).filter((k) => k.startsWith(`nqa_${h}`)).map((k) => p.f[k]).filter(Boolean).join('. ');
  if (dichas && !String(f.ayuda_falta || '').trim()) f.ayuda_falta = dichas;
  const nuevo = { ...p, f, c: { ...p.c, yayu: 'Y', qayu: p.c.qayu && p.c.qayu !== 'skip' ? p.c.qayu : 1 } };
  return { ...nuevo, f: { ...nuevo.f, ayuda: joinY(ayudasTodas(nuevo, ctx)) } };
}

/**
 * Una tarjeta de «Profundizar lo que ya dijo»: la cita, las preguntas para elegir (la primera a la vista, el resto
 * con «Ver las otras preguntas»), otra pregunta propia, y las acciones: anotarla donde va, marcar la objeción que
 * trae, saltearla o descartarla.
 */
export default function Tarjeta({ nota: x, etapa, i }) {
  const { st, ctx, a, ir } = useProcesoCtx();
  const entrada = useEntrada();
  const [todas, setTodas] = useState(false);
  const [otraAbierta, setOtraAbierta] = useState(false);
  const h = hash(x.id);
  const salteada = st.c[`sk_${h}`] === 'skip';
  const color = COLOR_NOTA[x.t] || COLOR_NOTA.dato;
  const preguntas = x.qs && x.qs.length ? x.qs : (x.q ? [x.q] : []);

  // En un intento, la pregunta arranca con lo que ya usó: «Me dijiste que intentaste con la academia.»
  let antes = '';
  if (x.t === 'intento') {
    const usadas = ayudasDeNota(st, ctx, x).filter((l) => l !== 'Por su cuenta' && l !== 'Otro')
      .map((l) => (AYUDAS.find((y) => y[0] === l) || [null, l.toLowerCase()])[1]).filter(Boolean);
    if (usadas.length) antes = `Me dijiste que intentaste con ${M(joinY(usadas))}. `;
  }

  const ob = x.ob && OBJECIONES[x.ob] ? x.ob : null;
  const obMarcada = ob && objSel(st).includes(ob);
  const obMismo = ob && nrm(x.l || '').includes(nrm(OBJECIONES[ob].l).split(' ')[0]);

  const anotar = ANOTAR[x.t];
  const valorNota = x.l || x.x || '';
  const yaVa = x.t === 'intento'
    ? ayudasDeNota(st, ctx, x, true).length > 0
    : !!anotar && !!valorNota && nrm(st.f[anotar[0]] || '').includes(nrm(valorNota));
  const hacerAnotar = () => {
    if (yaVa) { ir(anotar[2], { clave: anotar[0] }); return; }
    if (x.t === 'intento') { a.cambiar((p) => anotarIntento(p, ctx, x, h)); ir('5', { clave: 'ayuda' }); return; }
    a.cambiar((p) => {
      const cur = String(p.f[anotar[0]] || '').trim();
      const f = { ...p.f, [anotar[0]]: cur ? `${cur}, ${valorNota}` : valorNota };
      if (anotar[0] === 'problema') delete f.problema_auto;
      return { ...p, f };
    });
  };

  const otra = `nqo_${h}`;
  const conOtra = otraAbierta || !!st.f[otra];

  return (
    <motion.div className={`pl-sug${salteada ? ' pl-sug--salteada' : ''}`} style={{ '--pl-c': color }} {...entrada(i)}>
      <div className="pl-sug-cab">
        <Chip color={color} subtle>{TIPO_NOTA[x.t] || 'Nota'}</Chip>
        {x.l && <span className="pl-sug-l">{x.l}</span>}
        <span className="pl-origen">{deDonde(x)}</span>
        {ob && (
          <Chip as="button" type="button" color={COLOR_NOTA.objecion} subtle={!obMarcada} aria-pressed={!!obMarcada}
            icon={obMarcada ? <Check size={12} /> : <Plus size={12} />} onClick={() => alternarObjecion(a, ob)}
            data-tip={obMarcada ? 'Marcada para trabajar|Tocá para desmarcar' : 'Marcar como objeción para trabajar'}>
            Objeción{obMismo ? '' : ` · ${OBJECIONES[ob].l}`}
          </Chip>
        )}
        <button type="button" className="pl-saltear" aria-pressed={salteada} aria-label={salteada ? 'Retomar' : 'Saltear'}
          data-tip={salteada ? 'Retomar' : 'Saltear|No la voy a profundizar'} onClick={() => a.alternar(`sk_${h}`, 'skip')}>
          {salteada ? <Undo2 size={14} /> : <Minus size={14} />}
        </button>
        <button type="button" className="pl-saltear" aria-label={`Descartar ${x.l || TIPO_NOTA[x.t] || 'nota'}`} data-tip="Descartar|No aplica a este lead"
          onClick={() => a.cambiar((p) => ({ ...p, nd: { ...(p.nd || {}), [x.id]: 1 } }))}><X size={14} /></button>
      </div>
      {!salteada && (
        <>
          {x.x && <p className="pl-cita">«{x.x}»</p>}
          {preguntas.length > 0 && <span className="pl-rotulo">Elegí qué preguntar</span>}
          {preguntas.map((q0, j) => {
            if (j > 0 && !todas) return null;
            const principal = q0[0] === '!';
            const q = principal ? q0.slice(1) : q0;
            return (
              <div key={q} className={principal ? 'pl-sug-q pl-sug-q--obj' : 'pl-sug-q'}>
                {principal && <i className="pl-sug-punto" data-tip="Trabaja la objeción" aria-label="Trabaja la objeción" />}
                <Frase id={`nq_${h}_${j}`} etapa={etapa} clave={`nqa_${h}${j}_${etapa}`} texto={`${antes}${q}`} cuenta={false} sinSaltear />
              </div>
            );
          })}
          {conOtra && (
            <div className="pl-sug-otra">
              <div className="pl-fila">
                <button type="button" className="pl-decir pl-decir--mini" aria-pressed={!!st.c[otra]} aria-label="Marcar pregunta hecha"
                  onClick={() => a.alternar(otra)}>
                  <span className={`pl-tick${st.c[otra] ? ' pl-tick--on' : ''}`} aria-hidden="true">{st.c[otra] && <Check size={13} strokeWidth={3} />}</span>
                </button>
                <Input className="pl-sug-oq" value={st.f[otra] || ''} placeholder="Tu pregunta" aria-label="Otra pregunta" autoFocus={otraAbierta && !st.f[otra]}
                  onChange={(e) => a.anotar(otra, e.target.value)} />
              </div>
              <Respuesta id={otra} clave={`nqa_${h}o_${etapa}`} placeholder="Lo que te responde" />
            </div>
          )}
          <div className="pl-fila pl-sug-acc">
            {preguntas.length > 1 && (
              <LinkButton icon={<ChevronDown size={14} className={todas ? 'pl-girado' : ''} />} aria-expanded={todas} onClick={() => setTodas(!todas)}>
                {todas ? 'Ocultar las otras preguntas' : 'Ver las otras preguntas'}
              </LinkButton>
            )}
            {!conOtra && <LinkButton icon={<Plus size={14} />} onClick={() => setOtraAbierta(true)}>Otra pregunta</LinkButton>}
            {anotar && (
              <LinkButton icon={yaVa ? <Check size={14} /> : <Plus size={14} />} onClick={hacerAnotar}>
                {yaVa ? (x.t === 'intento' ? 'Ya va en Intentos pasados · ver' : 'Anotado · ver') : anotar[1]}
              </LinkButton>
            )}
          </div>
        </>
      )}
    </motion.div>
  );
}
