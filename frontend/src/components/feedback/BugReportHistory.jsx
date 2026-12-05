import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, History, Loader2, ArrowLeft } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import BugReportThread from './BugReportThread';
import PedidoTarjeta from './PedidoTarjeta';

// Pedidos (ADR-W371; antes «Mis reportes»): lo que reportó o pidió cada uno, por estado, y para el equipo comercial
// también «Del equipo», para no pedir dos veces lo mismo. Abrir uno propio lleva a su conversación y marca sus
// mensajes como leídos (GET .../messages lo hace); el fetch pasivo de BugReportWidget solo lista.
const ESTADOS = [
    { id: 'open', label: 'Pendiente', punto: 'bg-amber-400' },
    { id: 'reviewed', label: 'En revisión', punto: 'bg-sky-400' },
    { id: 'resolved', label: 'Resuelto', punto: 'bg-emerald-400' },
];
const TIPOS = [[null, 'Todos'], ['bug', 'Errores'], ['solicitud', 'Pedidos'], ['mejora', 'Mejoras']];
// Los que ven «Del equipo» (los mismos que `pedidos.VEN_EQUIPO` del backend).
const VEN_EQUIPO = ['setter', 'closer', 'triage', 'director_comercial', 'admin', 'operator'];

function Segmentos({ opciones, valor, onCambiar }) {
    return (
        <div className="inline-flex bg-white/5 border border-white/10 rounded-xl p-0.5">
            {opciones.map(([v, l]) => (
                <button key={String(v)} type="button" onClick={() => onCambiar(v)} aria-pressed={v === valor}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${v === valor ? 'bg-surface shadow text-base' : 'text-muted hover:text-base'}`}>
                    {l}
                </button>
            ))}
        </div>
    );
}

const BugReportHistory = ({ isOpen, onClose }) => {
    const { user } = useAuth() || {};
    const veEquipo = VEN_EQUIPO.includes(user?.role);
    const [mios, setMios] = useState([]);
    const [equipo, setEquipo] = useState(null);
    const [quien, setQuien] = useState('mios');
    const [tipo, setTipo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeReportId, setActiveReportId] = useState(null);

    useEffect(() => {
        if (!isOpen) return;
        setActiveReportId(null);
        setLoading(true);
        api.get('/bug-reports/mine', { skipBugReport: true })
            .then(res => setMios(res.data))
            .catch(err => console.error('Error al cargar tus pedidos:', err))
            .finally(() => setLoading(false));
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen || quien !== 'equipo' || equipo) return;
        api.get('/bug-reports/equipo', { skipBugReport: true })
            .then(res => setEquipo(res.data))
            .catch(() => setEquipo([]));
    }, [isOpen, quien, equipo]);

    const handleReportUpdate = (updatedReport) => {
        setMios(prev => prev.map(r => r.id === updatedReport.id ? { ...r, ...updatedReport } : r));
    };

    const activeReport = mios.find(r => r.id === activeReportId);
    const base = quien === 'equipo' ? (equipo || []) : mios;
    const lista = base.filter(r => !tipo || r.report_type === tipo);
    const cargando = quien === 'equipo' ? !equipo : loading;

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    data-bug-report-ignore="true"
                    initial={{ opacity: 0, y: 40, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 40, scale: 0.95 }}
                    className={`fixed bottom-8 right-8 z-[210] ${activeReportId ? 'w-[min(26rem,calc(100vw-2rem))]' : 'w-[min(64rem,calc(100vw-2rem))]'} max-h-[80vh] bg-surface rounded-[2rem] shadow-2xl border border-white/10 flex flex-col overflow-hidden`}
                >
                    <div className="flex items-center justify-between p-5 border-b border-white/5 bg-white/5">
                        <div className="flex items-center gap-3">
                            {activeReportId ? (
                                <button onClick={() => setActiveReportId(null)} className="p-2 -ml-2 hover:bg-white/10 rounded-xl text-muted hover:text-base transition-all active:scale-95">
                                    <ArrowLeft size={18} />
                                </button>
                            ) : (
                                <div className="w-9 h-9 bg-primary/20 rounded-xl flex items-center justify-center text-primary">
                                    <History size={18} />
                                </div>
                            )}
                            <h3 className="text-sm font-black uppercase tracking-tight">{activeReportId ? 'Conversación' : 'Pedidos'}</h3>
                        </div>
                        <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl text-muted hover:text-base transition-all active:scale-95">
                            <X size={18} />
                        </button>
                    </div>

                    {activeReportId ? (
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-5">
                            {activeReport && (
                                <div className="mb-3 pb-3 border-b border-white/5 space-y-1">
                                    {activeReport.problem && <p className="text-xs text-muted italic">"{activeReport.problem}"</p>}
                                    <p className="text-sm break-words">{activeReport.description}</p>
                                </div>
                            )}
                            <BugReportThread reportId={activeReportId} onReportUpdate={handleReportUpdate} />
                        </div>
                    ) : (
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
                            <div className="flex items-center gap-2 flex-wrap">
                                {veEquipo && <Segmentos opciones={[['mios', 'Míos'], ['equipo', 'Del equipo']]} valor={quien} onCambiar={setQuien} />}
                                <Segmentos opciones={TIPOS} valor={tipo} onCambiar={setTipo} />
                                <span className="text-[11px] text-muted ml-auto">También se cargan desde Learnito: «cargá estos pedidos».</span>
                            </div>
                            {cargando ? (
                                <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted">
                                    <Loader2 size={14} className="animate-spin" /> Cargando...
                                </div>
                            ) : !base.length ? (
                                <p className="text-xs text-muted text-center py-10">{quien === 'equipo' ? 'El equipo no pidió nada en los últimos 90 días.' : 'Todavía no pediste ni reportaste nada.'}</p>
                            ) : (
                                <div className="grid gap-3 md:grid-cols-3">
                                    {ESTADOS.map(e => {
                                        const suyos = lista.filter(r => r.status === e.id);
                                        return (
                                            <div key={e.id} className="bg-white/5 rounded-2xl p-2.5 space-y-2 content-start">
                                                <p className="flex items-center gap-2 text-xs font-bold px-1">
                                                    <i className={`w-2 h-2 rounded-full ${e.punto}`} />{e.label}<span className="text-muted font-semibold">{suyos.length}</span>
                                                </p>
                                                {suyos.length ? suyos.map(r => (
                                                    <PedidoTarjeta key={r.id} r={r} conAutor={quien === 'equipo'} propio={r.user_id === user?.id}
                                                        onAbrir={setActiveReportId} />
                                                )) : <p className="text-[11px] text-muted text-center py-6">Nada acá</p>}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default BugReportHistory;
