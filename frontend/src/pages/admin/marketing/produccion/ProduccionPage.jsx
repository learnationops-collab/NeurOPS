import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlignLeft, Leaf, Link2, Megaphone, PenLine, PowerOff, Radio, Rocket, Scissors, TrendingUp, Video } from 'lucide-react';
import { EmptyState, PageHeader, Segmented, SkeletonPanel, Tooltip } from '../../../../components/standard';
import { useAuth } from '../../../../contexts/AuthContext';
import { armarMenuSesion, rotuloDeSesion } from '../../../../sesion/menuSesion';
import { useConfiguracion } from '../../../../sesion/ConfiguracionContext';
import DockSecciones from '../../../comercial/components/DockSecciones';
import MenuSesion from '../../../comercial/components/MenuSesion';
import CambiarDeMarketing from '../CambiarDeMarketing';
import { useProduccion } from './datos/store';
import { ETAPAS, lista, pestanaDe } from './datos/modelo';
import { useMinimizados } from './comun/useMinimizados';
import Creativos from './tabla/Creativos';
import Montaje from './publicacion/Montaje';
import Metricas from './publicacion/Metricas';
import Organico from './publicacion/Organico';
import Externos from './publicacion/Externos';
import Hoja from './editor/Hoja';
import '../../../comercial/comercial.css';
import '../unificado/unificado.css';
import './produccion.css';
import './hoja.css';
import './publicacion/publicacion.css';

const ICONOS = { produccion: Video, publicacion: Megaphone, copywriting: PenLine, grabacion: Video, edicion: Scissors, montaje: Rocket,
    testeo: Radio, escalado: TrendingUp, apagado: PowerOff, organico: Leaf, fuera: Link2 };
const CONTENIDO = { copywriting: Creativos, grabacion: Creativos, edicion: Creativos, montaje: Montaje, testeo: Metricas, escalado: Metricas,
    apagado: Metricas, organico: Organico, fuera: Externos };
// Lo que buscan los pasos de la guía «Marketing: Análisis y Producción», con los rótulos de la versión anterior.
const GUIA = { copywriting: 'Guiones', montaje: 'Para publicar', testeo: 'En Meta', fuera: 'Hechos por fuera' };

/** Cuántos hay en cada pestaña; `null` si solo se sabe al abrirla (depende de Meta). */
function cuentaDe(p, creativos, ads, leidas) {
    if (p.id === 'fuera' || p.id === 'apagado') return leidas[p.id] ?? null;
    if (p.id === 'montaje') return ads.filter((a) => p.estados.includes(a.estado) && !a.metaId).length;
    if (p.id === 'testeo' || p.id === 'escalado') return ads.filter((a) => a.metaId && a.estado === p.id).length;
    return creativos.filter((c) => p.estados.includes(c.estado)).length;
}

/**
 * Marketing › Producción: Learnation Marketing en Work, con la estructura que diseñó Mario (ADR-W622 y ADR-W634). El dock
 * trae dos etapas, 01 Producción y 02 Publicación, y cada una sus pestañas. Un creativo se abre en una hoja encima de lo
 * que se esté mirando (`?c=`) y se puede minimizar al dock. Lee y escribe el almacén de Learnation Marketing
 * (`app/marketing_app`), así no hay migración. Plan y reglas: docs/plan_produccion_marketing.md.
 */
export default function ProduccionPage() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const [params, setParams] = useSearchParams();
    const datos = useProduccion();
    const [leidas, setLeidas] = useState({});
    const { minimizados, minimizar, sacar } = useMinimizados();
    const pestana = pestanaDe(params.get('s'));
    const { etapa } = pestana;
    const creativos = lista(datos.creativos);
    const ads = lista(datos.ads);
    const abierto = params.get('c');

    const elegir = useCallback((id) => {
        setParams((prev) => { const p = new URLSearchParams(prev); p.set('s', id); p.delete('c'); return p; });
        window.scrollTo({ top: 0 });
    }, [setParams]);
    const abrir = useCallback((id) => {
        if (id) sacar(id);
        setParams((prev) => { const p = new URLSearchParams(prev); if (id) p.set('c', id); else p.delete('c'); return p; });
    }, [setParams, sacar]);
    const onCuenta = useCallback((id, n) => setLeidas((x) => (x[id] === n ? x : { ...x, [id]: n })), []);
    // Un link a un creativo que ya no está (borrado) no deja la dirección colgada.
    useEffect(() => {
        if (datos.listo && abierto && (!datos.creativos[abierto] || datos.creativos[abierto].borrado)) abrir(null);
    }, [datos.listo, datos.creativos, abierto, abrir]);

    const total = (e) => e.pestanas.reduce((n, p) => n + (['copywriting', 'grabacion', 'edicion', 'montaje'].includes(p.id) ? cuentaDe(p, creativos, ads, leidas) : 0), 0);
    const secciones = [
        ...ETAPAS.map((e) => ({ id: e.id, label: e.label, Icono: ICONOS[e.id],
            ...(datos.listo ? { marca: { tipo: 'cuenta', texto: String(total(e)), titulo: `${total(e)} en curso` } } : {}) })),
        ...minimizados.filter((id) => datos.creativos[id] && !datos.creativos[id].borrado)
            .map((id) => ({ id: `min:${id}`, label: datos.creativos[id].nombre || 'Sin nombre', Icono: AlignLeft })),
    ];
    const enDock = (id) => {
        if (id.startsWith('min:')) abrir(id.slice(4));
        else if (id !== etapa.id) elegir(ETAPAS.find((e) => e.id === id).pestanas[0].id);
    };
    const pestanas = etapa.pestanas.map((p) => {
        const Icono = ICONOS[p.id];
        return { value: p.id, label: p.label, icon: <Icono aria-hidden="true" />, count: datos.listo ? cuentaDe(p, creativos, ads, leidas) : null,
            props: { style: { '--c': p.color }, 'data-guia': GUIA[p.id] } };
    });
    const grupos = armarMenuSesion({ user, navigate, logout, configuracion: { onClick: () => abrirConfiguracion() } });
    const Contenido = CONTENIDO[pestana.id];

    return (
        <div className="mk-espacio mku mku--ancha prd">
            <Tooltip />
            <div className="dc-shell dc-shell--embebido mk-shell">
                <div className="mk-wrap">
                    <PageHeader title={etapa.label} logo={<span className="prd-numero" aria-hidden="true">{etapa.numero}</span>}
                        badges={<CambiarDeMarketing en="produccion" />}
                        actions={<Segmented className="prd-pestanas" value={pestana.id} options={pestanas} onChange={elegir} label={`Pestañas de ${etapa.label}`} />} />
                    {datos.error && !datos.listo ? <EmptyState title="No se pudo abrir Producción">{datos.error}</EmptyState>
                        : !datos.listo ? <SkeletonPanel title={false} rows={8} rowHeight={34} />
                            : <Contenido key={pestana.id} datos={datos} pestana={pestana} onAbrir={abrir} onCuenta={onCuenta} />}
                </div>
            </div>
            <div className="dc-shell dc-shell--embebido">
                <DockSecciones secciones={secciones} activa={etapa.id} onElegir={enDock} ariaLabel="Etapas de Producción" area="marketing"
                    despues={<MenuSesion nombre={user?.name || user?.username || ''} rol={rotuloDeSesion(user, 'Producción')} grupos={grupos} />} />
            </div>
            {abierto && datos.creativos[abierto] && !datos.creativos[abierto].borrado && (
                <Hoja key={abierto} cid={abierto} datos={datos} onCerrar={() => abrir(null)}
                    onMinimizar={() => { minimizar(abierto); abrir(null); }} />
            )}
        </div>
    );
}
