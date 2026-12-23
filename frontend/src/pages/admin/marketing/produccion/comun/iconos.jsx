import {
    Activity, AlertTriangle, Aperture, AppWindow, BarChart3, Bookmark, Brush, Calendar, CheckSquare, CircleDot, Clapperboard, Clock, CloudLightning,
    Eye, FileText, Filter, Flag, Globe, HelpCircle, Hourglass, Layers, LayoutTemplate, Lightbulb, Lock, Megaphone, MessageCircle, Mic, MousePointerClick, PenLine,
    Presentation, Radio, RefreshCw, Scissors, Send, Share2, Smartphone, Sparkles, Tag, Target, TrendingUp, Undo2, User, Video, Zap,
} from 'lucide-react';

// Los íconos se guardan con el nombre que les puso Learnation Marketing; acá está el de lucide que le corresponde.
const ICONOS = {
    pais: Globe, web: Globe, hook: Aperture, impresiones: Eye, audio: Mic, encuesta: HelpCircle, analitica: BarChart3, pendiente: Hourglass,
    comentarios: MessageCircle, conversion: Filter, programar: Calendar, activar: Zap, compartidos: Share2, regenerar: RefreshCw, broadcast: Radio, dm: Send,
    marcador: Bookmark, 'lead-magnet': FileText, 'clase-gratuita': Presentation, checklist: CheckSquare, crecimiento: TrendingUp, plantilla: LayoutTemplate,
    reel: Clapperboard, pizarron: Presentation, camara: Video, historia: Smartphone, version: Layers, clics: MousePointerClick, microfono: Mic, recortar: Scissors,
    campana: Megaphone, layers: Layers, idea: Lightbulb, guion: PenLine, ajustes: Brush, 'prueba-ab': Activity, bloqueado: Lock, target: Target, alcance: Radio,
    perfil: User, persona: User, duracion: Clock, reloj: Clock, dolor: CloudLightning, alerta: AlertTriangle, guardados: Bookmark, deshacer: Undo2, etiqueta: Tag,
    spark: Sparkles, bandera: Flag, exportar: Send, ventana: AppWindow,
};
export function Icono({ n, size = 13 }) {
    const I = ICONOS[n] || CircleDot;
    return <I size={size} aria-hidden="true" />;
}

const v = (...c) => `linear-gradient(90deg,${c.map((x, i) => `${x} ${(i * 100) / c.length}% ${((i + 1) * 100) / c.length}%`).join(',')})`;
const h = (...c) => v(...c).replace('90deg', '180deg');
const BANDERAS = {
    peru: v('#d91023', '#fff', '#d91023'), mexico: v('#006847', '#fff', '#ce1126'),
    espana: 'linear-gradient(180deg,#aa151b 0 25%,#f1bf00 25% 75%,#aa151b 75%)', colombia: 'linear-gradient(180deg,#fcd116 0 50%,#003893 50% 75%,#ce1126 75%)',
    ecuador: 'linear-gradient(180deg,#ffdd00 0 50%,#034ea2 50% 75%,#ed1c24 75%)', argentina: h('#74acdf', '#fff', '#74acdf'),
    usa: 'linear-gradient(#3c3b6e,#3c3b6e) 0 0/45% 55% no-repeat,repeating-linear-gradient(180deg,#b22234 0 1.5px,#fff 1.5px 3px)',
    panama: 'conic-gradient(#d21034 0 25%,#fff 25% 50%,#005293 50% 75%,#fff 75%)', chile: 'linear-gradient(#0039a6,#0039a6) 0 0/35% 50% no-repeat,linear-gradient(180deg,#fff 50%,#d52b1e 50%)',
};
export const Bandera = ({ n }) => <i className="prd-bandera" style={{ background: BANDERAS[n] }} aria-hidden="true" />;
export const tieneBandera = (n) => Boolean(BANDERAS[n]);

/** Lo que lleva adelante un valor de un criterio: su bandera, su ícono o el del criterio. */
export const iconoDeValor = (k, x) => (tieneBandera(x?.flag) ? <Bandera n={x.flag} /> : <Icono n={x?.icono || k.icono} />);
