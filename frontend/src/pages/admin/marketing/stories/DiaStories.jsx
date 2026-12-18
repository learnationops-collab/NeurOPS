import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Bars, Button, Chip, EmptyState, IconButton, Skeleton, SkeletonPanel } from '../../../../components/standard';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { PanelCab } from '../../../comercial/components/Shared';
import { Kpi } from '../anuncios/TablaAnuncios';
import { ErrorDeCarga, EsqueletoKpis } from '../esqueletos';
import { mensajeDeError } from '../anuncios/marketingApi';
import { abrirCampanas, correrDia, diaLargo, horaAR, hoyAR, pct, pedirDia } from './storiesApi';
import RecorridoStories from './RecorridoStories';
import FichaDia from './FichaDia';
import './stories.css';

function kpisDe(datos) {
    const st = datos.stories;
    const con = st.filter((s) => s.metricas?.views);
    const resp = st.reduce((a, s) => a + s.respuestas, 0);
    const meta = st.reduce((a, s) => a + (s.meta_respuestas || 0), 0);
    const conResp = con.filter((s) => s.respuestas > 0);
    const vistasKw = conResp.reduce((a, s) => a + s.metricas.views, 0);
    const respKw = conResp.reduce((a, s) => a + s.respuestas, 0);
    const primera = con[0]?.metricas;
    const ultima = con[con.length - 1]?.metricas;
    return [
        { titulo: 'Vistas de la primera', valor: primera?.views ?? '—', sub: primera?.reach ? `${primera.reach} personas` : 'sin métricas de Meta' },
        { titulo: 'Respuestas', valor: resp, sub: con.length ? `en el Inbox · Meta dice ${meta}` : 'en el Inbox', tip: 'Una por persona y story. Meta cuenta menos: no suma todas las que llegan.' },
        { titulo: 'Tasa de keyword', valor: vistasKw ? pct(respKw, vistasKw) : '—', sub: vistasKw ? `${respKw} respuestas sobre ${vistasKw} vistas` : null, tip: 'Respuestas sobre vistas de las stories que recibieron respuestas.' },
        { titulo: 'Retención final', valor: con.length > 1 ? pct(ultima.views, primera.views) : '—', sub: con.length > 1 ? `de S1 a S${con.length}` : null, tip: 'Vistas de la última story sobre las de la primera.' },
    ];
}

/**
 * Marketing › Stories › Day (ADR-W608): un día de stories. Arriba las cifras, a la izquierda el recorrido de la
 * secuencia (con el texto de la pieza de LM), a la derecha las keywords y la ficha del día.
 */
export default function DiaStories({ params, cambiar, version }) {
    const navigate = useNavigate();
    const fecha = params.get('fecha') || hoyAR();
    const { datos, error, cargando, setDatos } = useDatosCacheados(`mk:stories:dia:${fecha}`, (signal) => pedirDia(fecha, { signal }),
        { version, onError: (e) => toast.error(mensajeDeError(e, 'No se pudo cargar el día.')) });
    const ir = (n) => cambiar({ fecha: correrDia(fecha, n) });
    const sin = (datos?.keywords || []).filter((k) => !k.campana);
    const leida = datos?.stories.map((s) => s.leida_at).filter(Boolean).sort().pop();

    return (
        <div className={`vista mk-vista${cargando && datos ? ' mk-recargando' : ''}`}>
            <div className="sto-cab">
                <IconButton label="Día anterior" icon={<ChevronLeft aria-hidden="true" />} onClick={() => ir(-1)} />
                <div>
                    <h2 className="t-h3">{diaLargo(fecha)}</h2>
                    {datos && <p className="sto-nota">{datos.stories.length ? `${datos.stories.length} stories` : 'Sin stories'}</p>}
                </div>
                <IconButton label="Día siguiente" icon={<ChevronRight aria-hidden="true" />} onClick={() => ir(1)} disabled={fecha >= hoyAR()} />
                <span className="sto-sp" />
                {leida && <Chip color="var(--success)" subtle>Métricas leídas {horaAR(leida)}</Chip>}
            </div>

            {error && !datos && <ErrorDeCarga titulo="No se pudo cargar el día" />}
            {!datos && !error && (
                <>
                    <EsqueletoKpis titulos={['Vistas de la primera', 'Respuestas', 'Tasa de keyword', 'Retención final']} />
                    <Skeleton label="Cargando las stories…"><SkeletonPanel className="panel" rows={4} rowHeight={110} /></Skeleton>
                </>
            )}
            {datos && !datos.stories.length && <EmptyState title="Ese día no hubo stories">Ni capturadas ni con respuestas en el Inbox.</EmptyState>}
            {datos && datos.stories.length > 0 && (
                <>
                    <div className="pareja mk-kpis" style={{ '--min': '200px', '--g': 'var(--s4)' }}>
                        {kpisDe(datos).map((k, i) => <Kpi key={k.titulo} {...k} i={i} />)}
                    </div>
                    <div className="sto-dia-par">
                        <RecorridoStories stories={datos.stories} pieza={datos.detalle_pieza} />
                        <div className="sto-col">
                            <section className="panel">
                                <PanelCab titulo="Por keyword" tip="Respuestas del día por palabra (2 o más)." />
                                {datos.keywords.length ? (
                                    <Bars variant="rows" label="Respuestas por keyword" items={datos.keywords.map((k) => ({
                                        key: k.clave, value: k.respuestas, label: k.clave, display: String(k.respuestas),
                                        detail: k.campana ? 'con campaña' : 'sin campaña',
                                        color: k.campana ? 'var(--ln-brand, #FF3FA4)' : 'var(--warning)',
                                    }))} />
                                ) : <p className="sto-nota">Ninguna palabra con 2 respuestas o más.</p>}
                                {sin.length > 0 && (
                                    <div className="sto-aviso">
                                        <p><b>{sin.map((k) => k.clave).join(', ')}</b> no está en ninguna campaña: el contacto nuevo cae en «Sin palabra clave» y el que ya escribió no recibe nada.</p>
                                        <Button onClick={() => abrirCampanas(navigate)}>Ir a Campañas</Button>
                                    </div>
                                )}
                            </section>
                            <FichaDia datos={datos} onCambio={setDatos} />
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
