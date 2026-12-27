// Cómo le fue a cada broadcast de la clase (ADR-W650): cuántos llegaron, se leyeron, cuántos se anotaron con el botón y cuántos se
// dieron de baja. Incluye la invitación de la campaña (ADR-W657). Al lado, dónde se edita cada cosa (ADR-W666).
import { Suspense, lazy, useState } from 'react';
import { EmptyState, LinkButton, Segmented } from '../../../components/standard';
import { resultados, useAhora } from './tiempo';
import { diaCorto, horaEn, ZONA_TALLER } from './useWorkshopDari';
import { diaDe } from './useMensajes';

const EditarBroadcasts = lazy(() => import('./EditarBroadcasts'));
const PARTES = [{ value: 'resultados', label: 'Cómo van' }, { value: 'recordatorios', label: 'Recordatorios' }, { value: 'invitacion', label: 'Invitación a la lista' }, { value: 'plantillas', label: 'Plantillas' }];
const COLUMNAS = [['enviados', 'Enviados'], ['llegaron', 'Llegaron'], ['leyeron', 'Leyeron'], ['respondieron', 'Respondieron'], ['se_anotaron', 'Se anotaron'], ['bajas', 'Se dieron de baja'], ['fallaron', 'No llegaron']];
const A_QUIEN = { lista: 'A la lista de antiguos', todos: 'A toda la lista', no_respondieron: 'A quienes no respondieron', tocaron: 'A quienes tocaron un botón', etiqueta: 'A una etiqueta' };

const veces = (n) => (n === 1 ? '1 vez' : `${n} veces`);

/** Cuánto se usó el link de crear evento, que va en los grupos y no en un broadcast (ADR-W663). */
function LinkClase({ link }) {
    if (!link) return null;
    return (
        <p className="tb-pie">
            <b>Link de crear evento:</b> {link.visitas || link.calendario
                ? <>lo abrieron {veces(link.visitas)} y tocaron «Agendar en mi calendario» {veces(link.calendario)}, desde la clase anterior.</>
                : 'todavía no hay visitas medidas para esta clase.'}
        </p>
    );
}

function Resultados({ broadcast, link, onEditar }) {
    const ahora = useAhora(60000);
    if (!broadcast?.pasos.length) return <><p className="tb-vacio tb-pie">Esta clase todavía no tiene broadcasts.</p><LinkClase link={link} /></>;
    const pasos = [...broadcast.pasos].sort((a, b) => (a.momento || '').localeCompare(b.momento || ''));
    return (
        <section>
            <LinkClase link={link} />
            <div className="tb-tabla">
                <table>
                    <thead><tr><th>Mensaje</th><th>Sale (Brasil)</th>{COLUMNAS.map(([k, r]) => <th key={k}>{r}</th>)}</tr></thead>
                    <tbody>
                        {pasos.map((p) => {
                            const r = { ...resultados(p.por_estado), se_anotaron: p.se_anotaron || 0, bajas: p.bajas || 0 };
                            const salio = p.estado === 'lanzado';
                            return (
                                <tr key={p.id}>
                                    <td><b>{p.nombre}</b><small>{A_QUIEN[p.a_quien] || ''}</small>
                                        {!salio && <LinkButton onClick={() => onEditar(p.a_quien === 'lista' ? 'invitacion' : 'recordatorios')}>Editar</LinkButton>}</td>
                                    <td>{p.momento ? `${diaCorto(diaDe(p.momento))} ${horaEn(p.momento, ZONA_TALLER)}` : 'Sin hora'}
                                        <small>{salio ? 'Salió' : p.estado === 'programado' ? (Date.parse(p.momento) > ahora ? 'Programado' : 'Por salir') : 'Sin programar'}</small></td>
                                    {COLUMNAS.map(([k]) => <td key={k}>{salio ? r[k] : '—'}</td>)}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            <p className="tb-nota tb-pie">«Se anotaron» son los que tocaron el botón para entrar a la clase. En las últimas 24 h se le escribió a {broadcast.hoy.usados} personas. «Leyeron» queda corto: no cuenta a quien tiene apagada la confirmación de lectura.</p>
        </section>
    );
}

export default function Broadcasts({ taller, broadcast, link, onCambio }) {
    const [parte, setParte] = useState('resultados');
    // Al volver de editar, los resultados se piden de nuevo: puede haber cambiado una hora o un paso.
    const ir = (p) => { if (p === 'resultados') onCambio(); setParte(p); };
    return (
        <div className="tb-bc">
            <Segmented size="sm" label="Qué ver de los broadcasts" value={parte} options={PARTES} onChange={ir} />
            {parte === 'resultados' ? <Resultados broadcast={broadcast} link={link} onEditar={ir} />
                : <Suspense fallback={<EmptyState title="Abriendo…" />}><EditarBroadcasts parte={parte} tallerId={taller.id} /></Suspense>}
        </div>
    );
}
