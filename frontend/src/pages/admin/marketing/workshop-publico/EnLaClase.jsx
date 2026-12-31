import { Button } from '../../../../components/standard';
import Cifra from '../../../comercial/components/Cifra';
import { Panel, PanelCab, Vacio } from '../../../comercial/components/PiezasAnalizar';
import { BANDERA, div, num } from '../setting-analizar/cuentas';
import { SIN } from './datos';
import { Anillo, Puntos, Reloj, personasPorPunto } from './Dibujos';
import { useEntrada } from './useEntrada';

/**
 * En la clase (Mario, 31/12/2026): quién entra al Meet de los talleres del período, y de qué país son los que se reconocen. Meet
 * no da mail ni teléfono: sin una persona confirmada en «En vivo» o un nombre único en Work, no hay país.
 */
const EnLaClase = ({ clase, ver }) => {
    const { total: t, fechas, con_pais: conPais } = clase;
    const paises = clase.paises.filter((p) => p.key !== SIN);
    const por = personasPorPunto(t.personas, 90);
    const porPais = personasPorPunto(Math.max(...paises.map((p) => p.personas), 1), 24);
    const minutos = Math.max(...paises.map((p) => p.minutos || 0), 1);
    const pitch = div(t.pitch, t.base_pitch);
    const caja = useEntrada(`${t.personas}`);
    return (
        <Panel id="p-ws-clase" className="tc-c5" cab={
            <PanelCab titulo="En la clase" ayuda="Personas en el Meet de los talleres del período, una vez aunque vuelvan. Minutos: promedio por clase. Al pitch: los que seguían adentro cuando empezó, en las clases que lo tienen marcado. El país sale de reconocer a la persona: la confirmada en «En vivo» o la única de Work con ese nombre. Como se reconoce más a quien agendó, sirve para comparar países, no para sacar un show up de la clase.">
                {t.entradas > 0 && <Button size="sm" onClick={() => ver('clase', { titulo: 'Asistentes a la clase' })}>Ver asistentes</Button>}
            </PanelCab>
        }>
            {!t.entradas ? <Vacio texto="Ningún taller del período tiene la asistencia de Meet guardada." /> : (
                <div ref={caja}>
                    <div className="wc-sala">
                        <div className="wc-publico">
                            <p><Cifra className="wc-n" valor={num(t.personas)} /> personas</p>
                            <Puntos por={por} partes={[{ n: t.agendaron, tipo: 'compro' }, { n: t.personas - t.agendaron, tipo: 'vino' }]} />
                            <span className="wd-ley"><span><i className="wd--compro" aria-hidden="true" />Agendaron <b>{num(t.agendaron)}</b></span>{por > 1 && <small>Cada punto, {por} personas</small>}</span>
                        </div>
                        <div className="wc-dato">
                            <Reloj minutos={t.minutos || 0} /><span><b>{num(t.minutos)} min</b><small>se quedan</small></span>
                        </div>
                        {pitch != null && (
                            <div className="wc-dato" title={`${t.pitch} de ${t.base_pitch}`}>
                                <Anillo parte={pitch} color="var(--warning)" n={2} lado={58} /><span><b>{Math.round(100 * pitch)}%</b><small>llega al pitch</small></span>
                            </div>
                        )}
                    </div>
                    {paises.length > 0 && (
                        <div className="wp-clase">
                            <div className="wp-cl wp-cl-cab"><span>País</span><span>{porPais === 1 ? 'Personas' : `Personas (de a ${porPais})`}</span><span>Minutos</span><span>Agendaron</span></div>
                            {paises.map((p, i) => (
                                <button key={p.key} type="button" className="wp-cl" onClick={() => ver('clase', { corte: 'pais', valor: p.key, titulo: `En la clase · ${p.label}` })}>
                                    <span className="sa-ppx-pais"><em aria-hidden="true">{BANDERA[p.key] || '🏳️'}</em>{p.label}</span>
                                    <span className="wc-gente"><Puntos fila={i} por={porPais} partes={[{ n: p.agendaron, tipo: 'compro' }, { n: p.personas - p.agendaron, tipo: 'vino' }]} /><b>{num(p.personas)}</b></span>
                                    <span className="sa-ppx-n wc-min">{num(p.minutos)}<i style={{ width: `${(100 * (p.minutos || 0)) / minutos}%` }} data-m="barra" data-n={i} /></span>
                                    <span className="sa-ppx-n">{p.agendaron || '—'}</span>
                                </button>
                            ))}
                        </div>
                    )}
                    <p className="wp-nota">{fechas.length === 1 ? '1 clase' : `${fechas.length} clases`} · país conocido: {num(conPais)} de {num(t.personas)} personas</p>
                </div>
            )}
        </Panel>
    );
};

export default EnLaClase;
