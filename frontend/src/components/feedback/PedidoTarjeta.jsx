// Un pedido en Pedidos (ADR-W371): tipo, qué se pidió, quién (en «Del equipo»), cuándo, si salió de Learnito, cuántos
// mensajes tiene y la última respuesta de los devs. Solo el propio se abre (la conversación es de quien lo pidió).
import { Clock, MessageCircle, Sparkles } from 'lucide-react';
import { reportTypeMeta } from './reportTypes';

const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-BO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export default function PedidoTarjeta({ r, conAutor, propio, onAbrir }) {
    const { icon: Icon, label, text } = reportTypeMeta(r.report_type);
    const Contenedor = propio ? 'button' : 'div';
    return (
        <Contenedor {...(propio ? { type: 'button', onClick: () => onAbrir(r.id) } : {})}
            className={`w-full text-left bg-surface border border-base rounded-2xl p-3 space-y-2 relative ${propio ? 'hover:border-primary/50 transition-all' : ''}`}>
            {r.unread_for_user && <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-rose-500" />}
            <div className="flex items-center gap-2 flex-wrap pr-4">
                <span className={`text-[10px] font-black uppercase tracking-widest flex items-center gap-1 ${text}`}><Icon size={11} /> {label}</span>
                {r.learnito && <span className="text-[10px] font-bold text-primary flex items-center gap-1"><Sparkles size={10} /> Learnito</span>}
                <span className="text-[10px] text-muted flex items-center gap-1 ml-auto"><Clock size={10} /> {fecha(r.created_at)}</span>
            </div>
            <p className="text-sm break-words">{r.problem || r.description}</p>
            {(conAutor || r.message_count > 0) && (
                <div className="flex items-center gap-2 text-[11px] text-muted">
                    {conAutor && <span><b className="text-base">{propio ? 'Vos' : r.user_name}</b>{r.user_role ? ` · ${r.user_role.replace('_', ' ')}` : ''}</span>}
                    {r.message_count > 0 && <span className="flex items-center gap-1 ml-auto"><MessageCircle size={10} /> {r.message_count}</span>}
                </div>
            )}
            {r.ultima_respuesta && (
                <p className="text-xs text-muted bg-white/5 rounded-lg px-2 py-1.5 break-words">
                    <b className="text-base">{r.ultima_respuesta.quien}:</b> {r.ultima_respuesta.texto}
                </p>
            )}
        </Contenedor>
    );
}
