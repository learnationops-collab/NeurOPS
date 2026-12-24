import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import api from '../services/api';
import { Avatar, Button, EmptyState, Skeleton, SkeletonRow, toast } from '../components/standard';
import useEnPantalla from '../components/ui/useEnPantalla';
import { useGuias } from './GuiasContext';
import { ROTULO_ROL } from './roles';

// La pestaña «Equipo» de Guías (ADR-W641): persona × guía. Cada celda dice si la vio y abre qué hacer con ella.

const fecha = (iso) => new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
const debe = (c) => c?.asignada && c.pendiente;
const error = (e, texto) => toast(e.response?.data?.message || texto, 'error');

function plazo(c) {
    if (c.vencida) return 'se le venció el plazo y se le abre sola al entrar';
    const dias = Math.max(1, Math.ceil((new Date(c.vence) - Date.now()) / 86400000));
    return dias === 1 ? 'vence en menos de un día' : `vence en ${dias} días`;
}

function detalle(c, total) {
    if (c && !c.pendiente) return `La terminó el ${fecha(c.vista_at)}${c.asignada ? '' : ', sin tenerla asignada'}.`;
    if (debe(c)) return `${c.vistos ? `Va por el paso ${c.vistos} de ${total}` : 'Todavía no la abrió'}; ${plazo(c)}.`;
    return `${c ? `Abrió ${c.vistos} de ${total} pasos por su cuenta. ` : ''}Si se la asignás, tiene 3 días para verla; después se le abre sola al entrar a Work.`;
}

function contenido(c, total) {
    if (!c) return <><span className="guia-eq-raya">–</span><span className="guia-eq-mas">Asignar</span></>;
    if (!c.pendiente) return `Vista ${fecha(c.vista_at)}`;
    const paso = c.vistos ? `${c.vistos} de ${total}` : 'Sin abrir';
    if (!c.asignada) return paso;
    return <>{c.vencida ? `Vencida · ${paso}` : paso}<span className="guia-eq-barra"><i style={{ width: `${(c.vistos / total) * 100}%` }} /></span></>;
}

function tono(c) {
    if (c && !c.pendiente) return 'vista';
    if (!debe(c)) return 'no';
    return c.vencida ? 'vencida' : 'pendiente';
}

function Acciones({ persona, guia, celda, ocupado, onAsignar, onRecordar, onCerrar }) {
    const propia = useRef(null);
    const ref = useEnPantalla(propia);
    useEffect(() => {
        propia.current?.querySelector('button')?.focus({ preventScroll: true });
        // El clic en la propia celda lo maneja la celda (cierra).
        const afuera = (e) => { if (!propia.current?.parentElement?.contains(e.target)) onCerrar(); };
        document.addEventListener('mousedown', afuera);
        return () => document.removeEventListener('mousedown', afuera);
    }, [onCerrar]);
    return (
        <div className="guia-eq-pop" ref={ref} role="dialog" aria-label={`${persona.nombre}: ${guia.titulo}`}>
            <h3>{persona.nombre} · {guia.titulo}</h3>
            <p>{detalle(celda, guia.total)}</p>
            <div>
                {debe(celda) ? <>
                    {!persona.yo && <Button variant="primary" disabled={ocupado} onClick={onRecordar}>Recordar por Ágora</Button>}
                    <Button disabled={ocupado} onClick={() => onAsignar(false)}>Quitar</Button>
                </> : celda && !celda.pendiente ? <>
                    <Button disabled={ocupado} onClick={() => onAsignar(true)}>Que la vea de nuevo</Button>
                    {celda.asignada && <Button disabled={ocupado} onClick={() => onAsignar(false)}>Quitar</Button>}
                </> : <Button variant="primary" disabled={ocupado} onClick={() => onAsignar(true)}>Asignar</Button>}
            </div>
        </div>
    );
}

function Estado({ personas, ocupado, recordado, onRecordar }) {
    const faltan = personas.filter(p => Object.values(p.guias).some(debe));
    const sin = personas.filter(p => !Object.values(p.guias).some(c => c.asignada));
    const notaSin = sin.length ? `${sin.map(p => p.nombre).join(', ')}: sin guías asignadas` : '';
    if (!faltan.length) return <div className="guia-eq-estado"><b>Todos al día</b><span>{notaSin}</span></div>;
    return (
        <div className="guia-eq-estado">
            <b>{faltan.map(p => p.nombre).join(', ')}</b>
            <span>{faltan.length > 1 ? 'tienen' : 'tiene'} guías sin terminar{notaSin && `. ${notaSin}`}</span>
            {faltan.some(p => !p.yo) && <Button variant="primary" icon={<Bell size={14} />} disabled={ocupado || recordado}
                onClick={onRecordar}>{recordado ? 'Recordado' : 'Recordar por Ágora'}</Button>}
        </div>
    );
}

export default function EquipoGuias() {
    const { recargar } = useGuias();
    const [datos, setDatos] = useState(null);
    const [fallo, setFallo] = useState(false);
    const [abierta, setAbierta] = useState(null); // `persona-guia`
    const [ocupado, setOcupado] = useState(false);
    const [recordado, setRecordado] = useState(false);
    const cerrar = useRef(() => setAbierta(null)).current;

    useEffect(() => {
        api.get('/guias/equipo').then(r => setDatos(r.data)).catch(() => setFallo(true));
    }, []);

    const asignar = async (p, g, asignada) => {
        setOcupado(true);
        try {
            setDatos((await api.put(`/guias/${g.id}/asignacion/${p.id}`, { asignada })).data);
            toast(asignada ? `Asignada a ${p.nombre}: tiene 3 días` : `${p.nombre} ya no la tiene asignada`, 'success');
            setRecordado(false);
            cerrar();
            if (p.yo) recargar();
        } catch (e) {
            error(e, 'No se pudo guardar');
        } finally {
            setOcupado(false);
        }
    };
    const recordar = async (cuerpo, todos) => {
        setOcupado(true);
        try {
            const { enviados, fallaron } = (await api.post('/guias/recordar', cuerpo)).data;
            if (fallaron.length) toast(`No le llegó a ${fallaron.join(', ')}. Probá en un rato.`, 'error');
            else if (enviados.length) toast(`Mensaje tuyo en Ágora a ${enviados.join(', ')}`, 'success');
            else toast('Ya no debe ninguna guía', 'success');
            if (todos && !fallaron.length) setRecordado(true);
            cerrar();
        } catch (e) {
            error(e, 'No se pudo mandar el recordatorio');
        } finally {
            setOcupado(false);
        }
    };

    if (fallo) return <EmptyState title="No se pudo cargar el equipo">Cerrá Guías y volvé a abrirla.</EmptyState>;
    if (!datos) return <Skeleton label="Cargando el equipo…">{[0, 1, 2, 3, 4, 5].map(i => <SkeletonRow key={i} step={i} avatar height={48} />)}</Skeleton>;
    const { guias, personas } = datos;
    return (
        <div className="guia-eq">
            <Estado personas={personas} ocupado={ocupado} recordado={recordado} onRecordar={() => recordar({}, true)} />
            <div className="guia-eq-caja">
                <table>
                    <thead><tr>
                        <th scope="col">Persona</th>
                        {guias.map(g => {
                            const de = personas.map(p => p.guias[g.id]).filter(c => c?.asignada);
                            return <th key={g.id} scope="col">{g.titulo}<small>{de.length ? `${de.filter(c => !c.pendiente).length} de ${de.length}` : 'Sin asignar'}</small></th>;
                        })}
                    </tr></thead>
                    <tbody>{personas.map(p => (
                        <tr key={p.id}>
                            <th scope="row"><span className="guia-eq-per">
                                <Avatar name={p.nombre} size="sm" color="var(--ln-brand-2, #2b2f6b)" />
                                <span>{p.nombre}<small>{ROTULO_ROL[p.rol] || p.rol}</small></span>
                            </span></th>
                            {guias.map(g => {
                                const c = p.guias[g.id], clave = `${p.id}-${g.id}`, si = abierta === clave;
                                return (
                                    <td key={g.id} onKeyDown={e => {
                                        if (e.key !== 'Escape' || !si) return;
                                        e.preventDefault(); // que no cierre también la ventana
                                        cerrar();
                                        e.currentTarget.querySelector('button')?.focus();
                                    }}>
                                        <button type="button" className={`guia-eq-cel guia-eq-cel--${tono(c)}`} aria-expanded={si} aria-haspopup="dialog"
                                            aria-label={`${p.nombre}, ${g.titulo}: ${detalle(c, g.total)}`}
                                            onClick={() => setAbierta(si ? null : clave)}>{contenido(c, g.total)}</button>
                                        {si && <Acciones persona={p} guia={g} celda={c} ocupado={ocupado} onCerrar={cerrar}
                                            onAsignar={v => asignar(p, g, v)}
                                            onRecordar={() => recordar({ user_id: p.id, guia_id: g.id })} />}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}</tbody>
                </table>
            </div>
        </div>
    );
}
