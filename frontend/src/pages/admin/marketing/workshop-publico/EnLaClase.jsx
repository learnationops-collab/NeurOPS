import { CalendarCheck, Clock, Presentation, Users } from 'lucide-react';
import { Button } from '../../../../components/standard';
import { Fichas } from '../../../comercial/components/MiniGraficos';
import { Panel, PanelCab, Vacio, v } from '../../../comercial/components/PiezasAnalizar';
import { BANDERA, div, num } from '../setting-analizar/cuentas';
import { SIN } from './datos';

/**
 * En la clase (Mario, 31/12/2026): quién entra al Meet de los talleres del período, y de qué país son los que se reconocen. Meet
 * no da mail ni teléfono: sin una persona confirmada en «En vivo» o un nombre único en Work, no hay país.
 */
const EnLaClase = ({ clase, ver }) => {
    const { total: t, fechas, con_pais: conPais } = clase;
    const paises = clase.paises.filter((p) => p.key !== SIN);
    const max = Math.max(...paises.map((p) => p.personas), 1);
    return (
        <Panel id="p-ws-clase" className="tc-c5" cab={
            <PanelCab titulo="En la clase" ayuda="Personas en el Meet de los talleres del período, una vez aunque vuelvan. Minutos: promedio por clase. Al pitch: los que seguían adentro cuando empezó, en las clases que lo tienen marcado. El país sale de reconocer a la persona: la confirmada en «En vivo» o la única de Work con ese nombre. Como se reconoce más a quien agendó, sirve para comparar países, no para sacar un show up de la clase.">
                {t.entradas > 0 && <Button size="sm" onClick={() => ver('clase', { titulo: 'Asistentes a la clase' })}>Ver asistentes</Button>}
            </PanelCab>
        }>
            {!t.entradas ? <Vacio texto="Ningún taller del período tiene la asistencia de Meet guardada." /> : (
                <>
                    <Fichas cols={2} className="mg-tira--panel" items={[
                        { clave: 'p', Icono: Users, rot: 'Personas', valor: num(t.personas), color: v('info') },
                        { clave: 'm', Icono: Clock, rot: 'Minutos', valor: num(t.minutos), color: v('brand-secondary') },
                        { clave: 'pi', Icono: Presentation, rot: 'Al pitch', pct: 100 * (div(t.pitch, t.base_pitch) || 0), base: t.base_pitch, color: v('warning'), titulo: `${t.pitch} de ${t.base_pitch}` },
                        { clave: 'a', Icono: CalendarCheck, rot: 'Agendaron', valor: num(t.agendaron), color: v('success'), titulo: 'Asistentes que se pudieron unir con su agenda' },
                    ]} />
                    {paises.length > 0 && (
                        <div className="wp-clase">
                            <div className="wp-cl wp-cl-cab"><span>País</span><span>Personas</span><span>Minutos</span><span>Agendaron</span></div>
                            {paises.map((p) => (
                                <button key={p.key} type="button" className="wp-cl" onClick={() => ver('clase', { corte: 'pais', valor: p.key, titulo: `En la clase · ${p.label}` })}>
                                    <span className="sa-ppx-pais"><em aria-hidden="true">{BANDERA[p.key] || '🏳️'}</em>{p.label}</span>
                                    <span className="wp-barra" style={{ '--w': p.personas / max, '--c': 'var(--info)' }}><i /><b>{num(p.personas)}</b></span>
                                    <span className="sa-ppx-n">{num(p.minutos)}</span>
                                    <span className="sa-ppx-n">{p.agendaron || '—'}</span>
                                </button>
                            ))}
                        </div>
                    )}
                    <p className="wp-nota">{fechas.length === 1 ? '1 clase' : `${fechas.length} clases`} · país conocido: {num(conPais)} de {num(t.personas)} personas</p>
                </>
            )}
        </Panel>
    );
};

export default EnLaClase;
