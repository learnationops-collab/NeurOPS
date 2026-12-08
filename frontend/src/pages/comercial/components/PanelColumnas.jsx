import { useState } from 'react';
import { CalendarPlus, Clock, Columns, DollarSign, Eye, EyeOff, Filter, Flag, GitBranch, Globe, GripVertical,
    Headphones, MessageCircle, MessageSquare, PhoneCall, PhoneForwarded, PhoneIncoming, Radio, Repeat, RotateCcw, Route,
    Tag, User, UserCheck, X } from 'lucide-react';
import './columnasVista.css';

/**
 * «Columnas» de Revisar (ADR-W440), como el de Learnation Marketing: cada columna con su ícono, el ojo para mostrarla u
 * ocultarla y el agarre para cambiarla de lugar (arrastrando o con las flechas del teclado). El ancho se cambia en la
 * tabla, tirando del borde del encabezado.
 */
const ICONOS = {
    fecha: Clock, cliente: User, fuente: Radio, triage: Filter, closer: Headphones, setter: MessageCircle,
    pre_call: PhoneIncoming, post_call: PhoneCall, closing: PhoneForwarded, motivo: MessageSquare, recorrido: Route,
    estado_final: Flag, presento: UserCheck, seguimiento: Repeat, creada: CalendarPlus, segmento: Tag, pais_nombre: Globe,
    canal: GitBranch, monto: DollarSign,
};
const TONOS = { fecha: 'info', recorrido: 'brand-secondary', estado_final: 'success', closer: 'info', setter: 'brand-secondary',
    seguimiento: 'warning', presento: 'success', creada: 'info', pais_nombre: 'info', segmento: 'warning', monto: 'success' };

const PanelColumnas = ({ vista, onCerrar }) => {
    const [arrastrada, setArrastrada] = useState(null);
    const [sobre, setSobre] = useState(null);
    const algunaOculta = vista.lista.some(c => !c.visible);
    const soltar = (i) => {
        if (arrastrada != null && arrastrada !== i) vista.mover(arrastrada, i);
        setArrastrada(null);
        setSobre(null);
    };
    const teclas = (i) => (e) => {
        const a = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : null;
        if (a == null || a < 0 || a >= vista.lista.length) return;
        e.preventDefault();
        vista.mover(i, a);
        requestAnimationFrame(() => document.querySelector(`[data-col-grip="${a}"]`)?.focus());
    };
    return (
        <div className="menu pcol" role="dialog" aria-label="Columnas">
            <div className="pcol-cab">
                <span className="pcol-tit">Columnas</span>
                <button type="button" className="pcol-x" onClick={onCerrar} aria-label="Cerrar"><X size={15} /></button>
            </div>
            <div className="pcol-sub">
                <span>En la tabla</span>
                <button type="button" onClick={() => vista.ponerTodas(algunaOculta)}>{algunaOculta ? 'Mostrar todo' : 'Ocultar todo'}</button>
            </div>
            <ul className="pcol-lista">
                {vista.lista.map((c, i) => {
                    const Icono = ICONOS[c.key] || Columns;
                    return (
                        <li key={c.key} className={`pcol-fila${c.visible ? '' : ' pcol-fila--oculta'}${arrastrada === i ? ' pcol-fila--arrastra' : ''}${sobre === i && arrastrada !== i ? ' pcol-fila--sobre' : ''}`}
                            style={{ '--i': i, '--c': `var(--${TONOS[c.key] || 'text-muted'})` }}
                            draggable onDragStart={(e) => { setArrastrada(i); e.dataTransfer.effectAllowed = 'move'; }}
                            onDragOver={(e) => { e.preventDefault(); setSobre(i); }} onDrop={() => soltar(i)}
                            onDragEnd={() => { setArrastrada(null); setSobre(null); }}>
                            <button type="button" className="pcol-grip" data-col-grip={i} onKeyDown={teclas(i)}
                                aria-label={`Mover ${c.header || c.key}: flechas arriba y abajo`}>
                                <GripVertical size={14} aria-hidden="true" />
                            </button>
                            <Icono size={16} className="pcol-ico" aria-hidden="true" />
                            <span className="pcol-nom trunc">{c.header || c.label || c.key}</span>
                            <button type="button" className="pcol-ojo" onClick={() => vista.alternar(c.key)} aria-pressed={c.visible}
                                aria-label={`${c.visible ? 'Ocultar' : 'Mostrar'} ${c.header || c.key}`}>
                                {c.visible ? <Eye size={17} /> : <EyeOff size={17} />}
                            </button>
                        </li>
                    );
                })}
            </ul>
            {vista.personalizada && (
                <button type="button" className="pcol-rest" onClick={vista.restablecer}>
                    <RotateCcw size={13} aria-hidden="true" /> Volver a las de siempre
                </button>
            )}
        </div>
    );
};

export default PanelColumnas;
