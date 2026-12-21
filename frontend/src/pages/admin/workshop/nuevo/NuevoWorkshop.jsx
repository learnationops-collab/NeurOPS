import { useMemo, useState } from 'react';
import { CalendarPlus, Check, Copy, ExternalLink, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../../services/api';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { Button, Chip, EmptyState, IconButton, Skeleton, SkeletonPanel } from '../../../../components/standard';
import { PanelCab } from '../../../comercial/components/Shared';
import WorkshopProximosView from '../components/WorkshopProximosView';
import { EsqueletoProximos } from '../planificar/EsqueletosPlan';
import { aInicioUtc, nombreZona, sugerenciaProgramar } from '../agendaTaller';
import CamposTaller, { cuerpoDe, opcionesAntiguos } from './CamposTaller';
import HorasPorPais from './HorasPorPais';
import { ModalBorrarTaller, ModalEditarTaller } from './ModalesTaller';
import { LANDING_EVENTO } from './zonas';
import '../planificar/planificar.css';
import './nuevo.css';

/**
 * Marketing › Workshop › New Workshop (ADR-W471): crear el próximo taller (día, hora, Meet y grupo) viendo la hora
 * que la landing le va a mostrar a cada país, y al lado los que ya están programados (ADR-W473: entra todo en una
 * pantalla, sin que el dock tape la lista). Es lo que leen crear-evento y
 * las landings de clase (`/api/public/workshops/proximos`). Antes solo estaba en Workshops › Planificar.
 * También es una pestaña de la herramienta Workshop (ADR-W472), que es por donde entra triage (Dari).
 */

/** El formulario con la hora de cada país debajo, mientras se carga. Se reinicia con la sugerencia siguiente. */
const TITULO_MEET = 'Taller en vivo de Learnation';

const NuevoTaller = ({ sugerencia, eventos, onCreado }) => {
    // El Meet lo crea Google con este título y el grupo de antiguos es el de nuevos de un taller anterior (ADR-W620).
    const [form, setForm] = useState(() => ({ ...sugerencia, titulo_meet: TITULO_MEET,
        whatsapp_url_antiguos: opcionesAntiguos(eventos, sugerencia.fecha)[0]?.value || '' }));
    const antiguos = useMemo(() => opcionesAntiguos(eventos, form.fecha), [eventos, form.fecha]);
    const [enviando, setEnviando] = useState(false);
    const [copiado, setCopiado] = useState(false);
    const inicio = aInicioUtc(form.fecha, form.hora);
    const ocupada = eventos.some((e) => e.date === form.fecha);

    const crear = async (e) => {
        e.preventDefault();
        if (enviando || ocupada || !inicio || !form.titulo_meet.trim()) return;
        setEnviando(true);
        try {
            await api.post('workshop/events', cuerpoDe(form));
            toast.success('Workshop creado, con su Meet en Google Calendar');
            onCreado();
        } catch (err) {
            toast.error(err.response?.data?.error || 'No se pudo crear el workshop');
        } finally {
            setEnviando(false);
        }
    };

    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(LANDING_EVENTO);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 1600);
        } catch {
            toast.error('No se pudo copiar el link');
        }
    };

    return (
        <form className="panel wp-panel nw-form" onSubmit={crear} aria-label="Nuevo workshop">
            <PanelCab titulo="Nuevo workshop"
                tip={`La hora va en tu zona (${nombreZona()}). La landing le muestra a cada persona la de su país, y de ahí la agenda en su calendario.`}>
                <IconButton size="sm" className="nw-copiar" data-hecho={copiado ? '1' : undefined} onClick={copiar}
                    label={copiado ? 'Link de la landing copiado' : 'Copiar el link de la landing'} data-tip={copiado ? undefined : 'Copiar el link de la landing'}
                    icon={copiado ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} />
                {/* Es una navegación: link de verdad (se puede abrir en otra pestaña o copiar), con la cara del botón de ícono. */}
                <a className="ui-ibtn ui-ibtn--sm" href={LANDING_EVENTO} target="_blank" rel="noreferrer" aria-label="Abrir la landing" data-tip="Abrir la landing">
                    <ExternalLink aria-hidden="true" />
                </a>
            </PanelCab>
            <CamposTaller form={form} antiguos={antiguos} onCambio={(clave, valor) => setForm((f) => ({ ...f, [clave]: valor }))} />
            <HorasPorPais inicio={inicio} />
            <div className="nw-pie">
                {ocupada && <Chip color="var(--warning)">Ese día ya tiene workshop</Chip>}
                <Button type="submit" variant="primary" size="md" disabled={!inicio || ocupada || enviando || !form.titulo_meet.trim()}
                    icon={enviando ? <Loader2 className="mk-gira" aria-hidden="true" /> : <CalendarPlus aria-hidden="true" />}>
                    Crear workshop
                </Button>
            </div>
        </form>
    );
};

// `onCambio`: quien la aloja (la ventana de Workshop) vuelve a pedir lo suyo cuando acá cambia un taller.
const NuevoWorkshop = ({ version = 0, onCambio }) => {
    const [propia, setPropia] = useState(0);
    const [editando, setEditando] = useState(null);
    const [borrando, setBorrando] = useState(null);
    const recargar = () => { setPropia((n) => n + 1); onCambio?.(); };
    // La misma clave que usa Workshops (`useDatosWorkshop`): lo que ya se pidió allá se ve acá al instante.
    const { datos: eventos, error } = useDatosCacheados('ws:events',
        (signal) => api.get('workshop/events', { signal }).then((r) => r.data),
        { version: version + propia, onError: () => toast.error('No se pudieron cargar los workshops') });
    const sugerencia = useMemo(() => (eventos ? sugerenciaProgramar(eventos) : null), [eventos]);

    if (error && !eventos) {
        return (
            <EmptyState title="No se pudieron cargar los workshops" action={<Button onClick={recargar}>Reintentar</Button>}>
                Revisá la conexión y volvé a intentar.
            </EmptyState>
        );
    }

    return (
        <div className="nw">
            {eventos ? (
                <div className="nw-arriba">
                    <NuevoTaller key={`${sugerencia.fecha}T${sugerencia.hora}`} sugerencia={sugerencia} eventos={eventos} onCreado={recargar} />
                    <WorkshopProximosView events={eventos} onEdit={setEditando}
                        onDelete={(id) => setBorrando(eventos.find((e) => e.id === id) || null)} onProgramado={recargar} />
                </div>
            ) : (
                <div className="nw-arriba">
                    <Skeleton label="Cargando el formulario…"><SkeletonPanel className="panel wp-panel" rows={4} rowHeight={68} /></Skeleton>
                    <EsqueletoProximos />
                </div>
            )}

            {editando && <ModalEditarTaller taller={editando} onCerrar={() => setEditando(null)} onGuardado={recargar} />}
            {borrando && <ModalBorrarTaller taller={borrando} onCerrar={() => setBorrando(null)} onBorrado={recargar} />}
        </div>
    );
};

export default NuevoWorkshop;
