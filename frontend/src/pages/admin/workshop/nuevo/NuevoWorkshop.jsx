import { useMemo, useState } from 'react';
import { CalendarPlus, Check, Copy, ExternalLink, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../../services/api';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { Button, Chip, EmptyState, IconButton, Skeleton, SkeletonPanel } from '../../../../components/standard';
import { PanelCab } from '../../../comercial/components/Shared';
import WorkshopProximosView from '../components/WorkshopProximosView';
import { EsqueletoProximos } from '../planificar/EsqueletosPlan';
import { aInicioUtc, formatearInicio, nombreZona, sugerenciaProgramar } from '../agendaTaller';
import CamposTaller, { cuerpoDe } from './CamposTaller';
import HorasPorPais from './HorasPorPais';
import { ModalBorrarTaller, ModalEditarTaller } from './ModalesTaller';
import { LANDING_EVENTO } from './zonas';
import '../planificar/planificar.css';
import './nuevo.css';

/**
 * Marketing › Workshop › New Workshop (ADR-W471): crear el próximo taller (día, hora, Meet y grupo) viendo la hora
 * que la landing le va a mostrar a cada país, y debajo los que ya están programados. Es lo que leen crear-evento y
 * las landings de clase (`/api/public/workshops/proximos`). Antes solo estaba en Workshops › Planificar.
 * También es una pestaña de la herramienta Workshop (ADR-W472), que es por donde entra triage (Dari).
 */

/** El formulario y, al lado, la hora de cada país mientras se carga. Se reinicia con la sugerencia siguiente. */
const NuevoTaller = ({ sugerencia, eventos, onCreado }) => {
    const [form, setForm] = useState(sugerencia);
    const [enviando, setEnviando] = useState(false);
    const [copiado, setCopiado] = useState(false);
    const inicio = aInicioUtc(form.fecha, form.hora);
    const ocupada = eventos.some((e) => e.date === form.fecha);

    const crear = async (e) => {
        e.preventDefault();
        if (enviando || ocupada) return;
        setEnviando(true);
        try {
            await api.post('workshop/events', cuerpoDe(form));
            toast.success('Workshop creado');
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
        <div className="nw-arriba">
            <form className="panel wp-panel nw-form" onSubmit={crear} aria-label="Nuevo workshop">
                <PanelCab titulo="Nuevo workshop"
                    tip={`Cargás la hora en tu zona (${nombreZona()}). La landing se la muestra a cada persona en la suya.`} />
                <CamposTaller form={form} onCambio={(clave, valor) => setForm((f) => ({ ...f, [clave]: valor }))} />
                <div className="nw-pie">
                    {ocupada && <Chip color="var(--warning)">Ese día ya tiene workshop</Chip>}
                    <Button type="submit" variant="primary" size="md" disabled={!inicio || ocupada || enviando}
                        icon={enviando ? <Loader2 className="mk-gira" aria-hidden="true" /> : <CalendarPlus aria-hidden="true" />}>
                        Crear workshop
                    </Button>
                </div>
            </form>

            <section className="panel wp-panel nw-landing" aria-label="La hora en cada país">
                <PanelCab titulo="En cada país"
                    tip="La landing (crear-evento y las de clase) detecta el país de quien entra y le muestra esta hora. De ahí se agenda el evento en su calendario.">
                    <IconButton size="sm" label={copiado ? 'Link copiado' : 'Copiar el link de la landing'} onClick={copiar}
                        icon={copiado ? <Check aria-hidden="true" style={{ color: 'var(--success)' }} /> : <Copy aria-hidden="true" />} />
                    <IconButton size="sm" label="Abrir la landing" onClick={() => window.open(LANDING_EVENTO, '_blank', 'noopener')}
                        icon={<ExternalLink aria-hidden="true" />} />
                </PanelCab>
                <p className="nw-cuando">
                    {inicio ? <><b>{formatearInicio(inicio)}</b><span className="mut">{nombreZona()}</span></> : <span className="mut">Sin fecha y hora</span>}
                </p>
                <HorasPorPais inicio={inicio} />
            </section>
        </div>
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
                <>
                    <NuevoTaller key={`${sugerencia.fecha}T${sugerencia.hora}`} sugerencia={sugerencia} eventos={eventos} onCreado={recargar} />
                    <WorkshopProximosView events={eventos} onEdit={setEditando}
                        onDelete={(id) => setBorrando(eventos.find((e) => e.id === id) || null)} onProgramado={recargar} />
                </>
            ) : (
                <>
                    <div className="nw-arriba">
                        <Skeleton label="Cargando el formulario…"><SkeletonPanel className="panel wp-panel" rows={3} rowHeight={62} /></Skeleton>
                        <Skeleton label="Cargando la hora por país…"><SkeletonPanel className="panel wp-panel" rows={4} rowHeight={44} step={1} /></Skeleton>
                    </div>
                    <EsqueletoProximos />
                </>
            )}

            {editando && <ModalEditarTaller taller={editando} onCerrar={() => setEditando(null)} onGuardado={recargar} />}
            {borrando && <ModalBorrarTaller taller={borrando} onCerrar={() => setBorrando(null)} onBorrado={recargar} />}
        </div>
    );
};

export default NuevoWorkshop;
