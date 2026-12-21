import { useNavigate, useSearchParams } from 'react-router-dom';
import { PenLine, Scissors, Upload, Video } from 'lucide-react';
import { EmptyState, PageHeader, Tooltip } from '../../../../components/standard';
import { useAuth } from '../../../../contexts/AuthContext';
import { armarMenuSesion, rotuloDeSesion } from '../../../../sesion/menuSesion';
import { useConfiguracion } from '../../../../sesion/ConfiguracionContext';
import DockSecciones from '../../../comercial/components/DockSecciones';
import MenuSesion from '../../../comercial/components/MenuSesion';
import { Isotipo } from '../../../comercial/components/Shared';
import { useProduccion } from './datos/store';
import { SECCIONES, lista } from './datos/modelo';
import Guiones from './guiones/Guiones';
import Grabacion from './grabacion/Grabacion';
import Edicion from './edicion/Edicion';
import Publicacion from './publicacion/Publicacion';
import '../../../comercial/comercial.css';
import '../unificado/unificado.css';
import './produccion.css';

const ICONOS = { guiones: PenLine, grabacion: Video, edicion: Scissors, publicacion: Upload };
const CONTENIDO = { guiones: Guiones, grabacion: Grabacion, edicion: Edicion, publicacion: Publicacion };
const SUBTITULO = {
    guiones: 'Idea · Redacción · Optimización',
    grabacion: 'Grabar · Subir el material',
    edicion: 'Editar · Revisar · Subir',
    publicacion: 'Anuncios en Meta y orgánico',
};

/**
 * Marketing › Producción (t5 de Ventas 17/12): Learnation Marketing reescrito en Work. El Portal abre Marketing en
 * Análisis o Producción; acá el dock trae las cuatro secciones. Lee y escribe el almacén de Learnation Marketing
 * (`app/marketing_app`), así no hay migración. Sin separar orgánico de pago al crear: el destino se elige al publicar.
 * Plan y reglas: docs/plan_produccion_marketing.md.
 */
export default function ProduccionPage() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const [params, setParams] = useSearchParams();
    const datos = useProduccion();
    const activa = SECCIONES.some((s) => s.id === params.get('s')) ? params.get('s') : 'guiones';
    const seccion = SECCIONES.find((s) => s.id === activa);
    const creativos = lista(datos.creativos);
    const ads = lista(datos.ads);
    const cuenta = (s) => (s.id === 'publicacion'
        ? ads.filter((a) => a.estado === 'montaje').length + creativos.filter((c) => c.estado === 'porpublicar').length
        : creativos.filter((c) => s.estados.includes(c.estado)).length);
    const secciones = SECCIONES.map((s) => ({
        id: s.id, label: s.label, Icono: ICONOS[s.id],
        ...(datos.listo ? { marca: { tipo: 'cuenta', texto: String(cuenta(s)), titulo: `${cuenta(s)} en ${s.label}` } } : {}),
    }));
    const elegir = (id) => {
        const p = new URLSearchParams(params);
        p.set('s', id);
        p.delete('c');
        setParams(p);
        window.scrollTo({ top: 0 });
    };
    const grupos = armarMenuSesion({ user, navigate, logout, configuracion: { onClick: () => abrirConfiguracion() } });
    const Contenido = CONTENIDO[activa];

    return (
        <div className="mk-espacio mku prd">
            <Tooltip />
            <div className="dc-shell dc-shell--embebido mk-shell">
                <div className="mk-wrap">
                    <PageHeader title={seccion.label} logo={<Isotipo idGrad="lnGradProduccion" />}
                        badges={<span className="prd-sub">{SUBTITULO[activa]}</span>} />
                    {datos.error && !datos.listo
                        ? <EmptyState title="No se pudo abrir Producción">{datos.error}</EmptyState>
                        : <Contenido datos={datos} params={params} setParams={setParams} irA={elegir} />}
                </div>
            </div>
            <div className="dc-shell dc-shell--embebido">
                <DockSecciones secciones={secciones} activa={activa} onElegir={elegir} ariaLabel="Secciones de Producción" area="marketing"
                    despues={<MenuSesion nombre={user?.name || user?.username || ''} rol={rotuloDeSesion(user, 'Producción')} grupos={grupos} />} />
            </div>
        </div>
    );
}
