import { X } from 'lucide-react';
import { Bars, Button, Chip, IconButton, Panel } from '../../../../components/standard';
import { formatear } from '../anuncios/metricas';
import { diagnosticoDe, metricasDe, veredictoDe } from './juicio';
import { COLOR_VEREDICTO, QUIEN } from './TablaKeywords';

/**
 * El detalle de una palabra clave de Rendimiento (ADR-W444): el embudo con el costo de cada paso, el diagnóstico de las
 * dos calidades, quién la descalificó y su madurez. «Ver el creativo» lleva a Learnation Marketing.
 */
const DetalleKeyword = ({ fila: r, datos, juzgar, cohorte, onCerrar, onCreativo }) => {
    const refs = datos.referencias;
    const { minimos } = refs;
    const m = metricasDe(r, cohorte);
    const ve = veredictoDe(r, refs, minimos, juzgar, cohorte);
    const dx = diagnosticoDe(r, refs, minimos);
    const dinero = (v) => formatear(v, 'money', datos.moneda);
    const pasos = [
        ['entrantes', 'Entrantes', r.entrantes, m.ent], ['cualificados', 'Cualificados', r.cualificados, m.cual],
        ['agendas', 'Agendas', r.agendas, m.age], ['ab', 'Agendas A+B', r.agendas_ab, r.agendas_ab ? r.gasto / r.agendas_ab : null],
        ['ventas', cohorte ? 'Ventas (entraron en el período)' : 'Ventas (cobradas)', m.ventas, m.cac],
    ];
    const items = pasos.map(([key, label, n, costo]) => ({
        key, label, value: n, display: formatear(n, 'num'), color: 'var(--brand-secondary)',
        detail: costo != null ? `${dinero(costo)} c/u` : '—',
    }));
    return (
        <Panel className="mku-det" aura>
            <div className="mku-det-cab">
                <div>
                    <p className="t-eyebrow">{[r.campana, r.conjunto].filter(Boolean).join(' › ') || 'Sin campaña'}</p>
                    <h2 className="t-h2 mku-det-titulo">{r.nombre} <Chip color={COLOR_VEREDICTO[ve.v]}>{ve.t}</Chip></h2>
                </div>
                <div className="mku-det-acciones">
                    <Button variant="primary" onClick={onCreativo}>Ver el creativo</Button>
                    <IconButton label="Cerrar el detalle" onClick={onCerrar} icon={<X aria-hidden="true" />} />
                </div>
            </div>
            <div className="mku-det-cuerpo">
                <div>
                    <p className="t-cap mut">Embudo y costo por paso</p>
                    <Bars variant="rows" scale="sqrt" label={`Embudo de ${r.nombre}`} items={items} />
                </div>
                <div className="mku-det-lectura">
                    <div><b>Diagnóstico</b>{dx ? dx.largo : `Todavía no alcanza: hacen falta ${minimos.min_e} entrantes y ${minimos.min_a} agendas.`}</div>
                    <div><b>Quién descalificó</b>{QUIEN.map((q) => `${q.corto} ${r.desc[q.key] || 0}`).join(' · ')}</div>
                    <div><b>Madurez</b>
                        {r.dias == null ? 'Sin fecha de inicio.' : `${r.dias} días desde su primer rastro (anuncio o gasto). `}
                        {r.dias != null && (r.dias < minimos.madurez ? `Su ROAS cuenta desde el día ${minimos.madurez}.` : 'Ya se juzga por venta si tiene volumen.')}
                    </div>
                    <div><b>Ventas</b>{`${r.ventas_cohorte} de quienes entraron en el período (${dinero(r.new_cash_cohorte)}) · ${r.ventas} cobradas en el período (${dinero(r.new_cash)})`}</div>
                </div>
            </div>
        </Panel>
    );
};

export default DetalleKeyword;
