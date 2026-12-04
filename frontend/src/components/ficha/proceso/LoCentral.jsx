import React from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Sparkles } from 'lucide-react';
import { Accordion, Chip, LinkButton, Switch } from '../../standard';
import { CLAVES_OBJECION, COLOR_NOTA, OBJECIONES } from './catalogos';
import { alegriasConClase, cuentaObjeciones, deDonde, nivelTermometro, objSel, termometro } from './lector';
import { IconoClase } from './piezas/Clasificar';
import { fechaExamen } from './progreso';
import { useEntrada, useProcesoCtx } from './ProcesoContexto';

const GRUPOS = [['dolor', 'Dolores'], ['alegria', 'Alegrías'], ['problema', 'Problemas'], ['intento', 'Intentos'], ['dato', 'Datos']];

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
  const mueve = alegriasConClase(st, ctx);
  const termo = termometro(st);
  const nivel = termo ? nivelTermometro(termo.p) : null;
  const marcadas = objSel(st);
  const cuenta = cuentaObjeciones(st, ctx);
  const objeciones = CLAVES_OBJECION.filter((k) => cuenta[k] > 0 || marcadas.includes(k)).sort((x, y) => cuenta[y] - cuenta[x]);
  const grupos = GRUPOS.map(([t, rotulo]) => [t, rotulo, d.notas.filter((x) => x.t === t)]).filter((g) => g[2].length);
  const vacio = !mueve.length && !grupos.length && !objeciones.length && !termo;

  return (
    <aside className="pl-central" aria-label="Lo central">
      {datos.length > 0 && <p className="pl-central-datos">{datos.join(' · ')}</p>}
      {termo && (
        <div className={`pl-termo pl-termo--${nivel[1]}`}>
          <span className="pl-rotulo">Termómetro</span>
          <span className="pl-termo-barra"><motion.i initial={false} animate={{ width: `${Math.max(6, termo.p)}%` }} /></span>
          <span className="pl-termo-n">{nivel[0]}</span>
          <span className="pl-termo-tx">
            {termo.primero} al primer intento{termo.despues ? ` · ${termo.despues} después de reformular` : ''}{termo.no ? ` · ${termo.no} no entraron` : ''}
          </span>
        </div>
      )}
      {mueve.length > 0 && (
        <div className="pl-central-grupo">
          <span className="pl-rotulo">Lo mueve</span>
          <div className="pl-fila">
            {mueve.map((x) => (
              <Chip key={x.v} color={COLOR_NOTA.mueve} subtle icon={<IconoClase clase={x.clase} />}
                data-tip={x.clase === 'otros' ? 'Para otros' : 'Individual'}>{x.v}</Chip>
            ))}
          </div>
        </div>
      )}
      {grupos.map(([t, rotulo, notas]) => (
        <div key={t} className="pl-central-grupo">
          <span className="pl-rotulo">{rotulo}</span>
          <div className="pl-fila">
            {notas.map((x, i) => (
              <motion.span key={x.id} {...entrada(i)}>
                <Chip as="button" type="button" color={COLOR_NOTA[t]} subtle={x.src !== 'ia'}
                  icon={x.src === 'ia' ? <Sparkles size={12} /> : undefined}
                  data-tip={`${x.l || x.x}|${x.x ? `«${x.x}» · ` : ''}${deDonde(x)}`} onClick={() => x.e != null && onIr(String(x.e), 'tarjetas')}>
                  {x.l || x.x}
                </Chip>
              </motion.span>
            ))}
          </div>
        </div>
      ))}
      {objeciones.length > 0 && (
        <div className="pl-central-grupo">
          <span className="pl-rotulo">Objeciones</span>
          <div className="pl-fila">
            {objeciones.map((k, i) => (
              <motion.span key={k} {...entrada(i)}>
                <Chip as="button" type="button" color={COLOR_NOTA.objecion} subtle={!marcadas.includes(k)}
                  data-tip={marcadas.includes(k) ? 'Marcada para trabajar' : 'Salió en la llamada'} onClick={() => onIr('5', { clave: 'objecion' })}>
                  {OBJECIONES[k].l}{cuenta[k] > 1 && <span className="pl-cuenta">×{cuenta[k]}</span>}
                </Chip>
              </motion.span>
            ))}
          </div>
        </div>
      )}
      {vacio && <p className="pl-nota">Se llena solo a medida que anotás.</p>}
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
