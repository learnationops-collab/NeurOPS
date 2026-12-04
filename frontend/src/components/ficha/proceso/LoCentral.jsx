import React from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Sparkles } from 'lucide-react';
import { Accordion, Chip, LinkButton, Switch } from '../../standard';
import { COLOR_NOTA, OBJECIONES } from './catalogos';
import { alegrias, deDonde, nivelTermometro, objSel, termometro } from './lector';
import { fechaExamen } from './progreso';
import { useEntrada, useProcesoCtx } from './ProcesoContexto';

const GRUPOS = [['dolor', 'Dolores'], ['problema', 'Problemas'], ['objecion', 'Objeciones'], ['intento', 'Intentos'], ['dato', 'Datos']];

const Renglon = ({ rotulo, children }) => (
  <div className="pl-ctx-renglon"><span className="pl-ctx-rot">{rotulo}</span><span className="pl-ctx-tx">{children}</span></div>
);

/** Lo que Work ya sabía del lead antes de la llamada: formulario, triage, setting, confirmación y equipo. */
function AntesDeLaLlamada() {
  const { ctx } = useProcesoCtx();
  const items = [];
  if (ctx.formulario.length) {
    items.push({ key: 'form', title: 'Formulario', meta: String(ctx.formulario.length),
      children: ctx.formulario.map((r) => <Renglon key={r.pregunta} rotulo={r.rotulo}>{r.respuesta}</Renglon>) });
  }
  const conf = ctx.confirmacion;
  if (conf.comoViene || conf.dolores.length || conf.nota || conf.mensaje) {
    items.push({ key: 'conf', title: 'Confirmación', children: (
      <>
        {conf.comoViene && <Renglon rotulo="Cómo viene">{conf.comoViene}</Renglon>}
        {conf.dolores.length > 0 && <Renglon rotulo="Dolores">{conf.dolores.join(', ')}</Renglon>}
        {conf.nota && <Renglon rotulo="Nota">{conf.nota}</Renglon>}
        {conf.mensaje && <Renglon rotulo="Mensaje">{conf.mensaje}</Renglon>}
      </>
    ) });
  }
  if (ctx.triage?.nota) {
    items.push({ key: 'tri', title: 'Triage', children: <Renglon rotulo={ctx.triage.por || 'Triage'}>{ctx.triage.nota}</Renglon> });
  }
  if (ctx.setting.length) {
    items.push({ key: 'set', title: 'Setting', meta: ctx.setter || undefined,
      children: ctx.setting.map((x) => <Renglon key={x.id || x.texto} rotulo={x.autor || 'Setter'}>{x.texto}</Renglon>) });
  }
  if (ctx.equipo.length) {
    items.push({ key: 'eq', title: 'Equipo', children: ctx.equipo.map((x) => <Renglon key={x.id || x.texto} rotulo={x.autor || ''}>{x.texto}</Renglon>) });
  }
  if (!items.length) return null;
  return <Accordion className="pl-ctx-acc" items={items} />;
}

/**
 * «Lo central» (como el panel del artifact): lo que importa del lead a mano durante toda la llamada. Arriba, los
 * datos duros; después lo que lo mueve, lo que el lector encontró (cada chip lleva a la etapa donde se trabaja),
 * el termómetro, Learnito y lo que Work ya sabía.
 */
export default function LoCentral({ learnito, onIr }) {
  const { st, ctx, d } = useProcesoCtx();
  const entrada = useEntrada();
  const fx = fechaExamen(st);
  const datos = [d.esp, d.puntaje && `objetivo ${d.puntaje}`, st.f.puntaje_actual && `hoy ${st.f.puntaje_actual}%`, fx.fecha].filter(Boolean);
  const mueve = alegrias(st, ctx, 3);
  const termo = termometro(st);
  const nivel = termo ? nivelTermometro(termo.p) : null;
  const marcadas = objSel(st).filter((k) => OBJECIONES[k]);

  return (
    <aside className="pl-central" aria-label="Lo central">
      {datos.length > 0 && <p className="pl-central-datos">{datos.join(' · ')}</p>}
      {mueve.length > 0 && (
        <div className="pl-central-grupo">
          <span className="pl-rotulo">Lo mueve</span>
          <div className="pl-fila">{mueve.map((x) => <Chip key={x} color={COLOR_NOTA.mueve} subtle>{x}</Chip>)}</div>
        </div>
      )}
      {GRUPOS.map(([t, rotulo]) => {
        const notas = d.notas.filter((x) => x.t === t);
        const extra = t === 'objecion' ? marcadas.filter((k) => !notas.some((x) => x.ok === k)) : [];
        if (!notas.length && !extra.length) return null;
        return (
          <div key={t} className="pl-central-grupo">
            <span className="pl-rotulo">{rotulo}</span>
            <div className="pl-fila">
              {notas.map((x, i) => (
                <motion.span key={x.id} {...entrada(i)}>
                  <Chip as="button" type="button" color={COLOR_NOTA[t]} subtle={x.src !== 'ia'}
                    icon={x.src === 'ia' ? <Sparkles size={12} /> : undefined}
                    data-tip={`${x.l}|${x.x ? `«${x.x}» · ` : ''}${deDonde(x)}`} onClick={() => x.e != null && onIr(String(x.e))}>
                    {x.l}
                  </Chip>
                </motion.span>
              ))}
              {extra.map((k) => <Chip key={k} as="button" type="button" color={COLOR_NOTA.objecion} onClick={() => onIr('5')}>{OBJECIONES[k].l}</Chip>)}
            </div>
          </div>
        );
      })}
      {termo && (
        <div className={`pl-termo pl-termo--${nivel[1]}`} data-tip={`Termómetro|Entró de una: ${termo.primero} · Después de reformular: ${termo.despues} · No entró: ${termo.no}`}>
          <span className="pl-rotulo">Termómetro</span>
          <span className="pl-termo-barra"><motion.i initial={false} animate={{ width: `${termo.p}%` }} /></span>
          <span className="pl-termo-n">{nivel[0]}</span>
        </div>
      )}
      <div className="pl-learnito">
        <Switch checked={learnito.prendido} onChange={learnito.alternar} label="Learnito lee en vivo" />
        <span className="pl-learnito-n"><Sparkles size={14} aria-hidden="true" />Learnito</span>
        <LinkButton icon={<RotateCcw size={13} />} disabled={learnito.leyendo} onClick={learnito.leerAhora}
          data-tip="Leer ahora|Learnito lee lo anotado y marca dónde repreguntar">Leer ahora</LinkButton>
        {learnito.mensaje && <span className={`pl-learnito-msj${learnito.leyendo ? ' pl-learnito-msj--leyendo' : ''}`}>{learnito.mensaje}</span>}
      </div>
      <AntesDeLaLlamada />
    </aside>
  );
}
