// El guion de la clase (ADR-W650): todos los mensajes del grupo en una línea de tiempo, con el inicio de la clase y la
// marca de «ahora». Tocar uno lo abre al lado.
import { useState } from 'react';
import { AlertTriangle, Check, Plus } from 'lucide-react';
import { Button, LinkButton } from '../../../components/standard';
import { hoyTaller, sumarDias } from './useMensajes';
import { duracion, momentoDe, TOLERANCIA, useAhora } from './tiempo';
import { diaCorto, horaEn, ZONA_TALLER } from './useWorkshopDari';

function Fila({ m, falta, elegido, mal, onElegir }) {
    const tarde = !m.enviado_at && falta < -TOLERANCIA;
    const estado = m.enviado_at ? 'Enviado' : tarde ? `Atrasado ${duracion(-falta)}` : falta <= 0 ? 'Ahora' : falta < 86400000 ? `en ${duracion(falta)}` : '';
    return (
        <li className={`tb-fila${m.enviado_at ? ' tb-fila--lista' : ''}${tarde || mal ? ' tb-fila--mal' : ''}`}>
            <button type="button" aria-current={elegido || undefined} onClick={() => onElegir(m.id)}>
                <time>{m.hora}</time>
                <span className="tb-punto" aria-hidden="true">{m.enviado_at ? <Check /> : tarde || mal ? <AlertTriangle /> : null}</span>
                <span className="tb-fila-t">{m.titulo}{(mal || estado) && <small>{mal && !tarde ? 'Para corregir' : estado}</small>}</span>
            </button>
        </li>
    );
}

export default function Guion({ taller, mensajes, problemas, elegido, onElegir, onNuevo, onEditarTodos }) {
    const ahora = useAhora(15000);
    const [anteriores, setAnteriores] = useState(false);
    const hoy = hoyTaller();
    const inicio = Date.parse(taller.inicio_at);
    const conDia = mensajes.map((m) => ({ m, dia: sumarDias(taller.date, m.dias), t: momentoDe(m, taller.date) })).sort((a, b) => a.t - b.t);
    const pasados = conDia.filter((x) => x.dia < hoy).length;
    const malos = new Set(problemas.map((p) => p.id));
    const dias = [...new Set([...conDia.map((x) => x.dia), taller.date])].filter((d) => anteriores || d >= hoy).sort();
    return (
        <nav className="tb-guion" aria-label="Mensajes de la clase">
            <Button icon={<Plus />} onClick={onNuevo}>Nuevo mensaje</Button>
            {pasados > 0 && <LinkButton subtle onClick={() => setAnteriores(!anteriores)}>{anteriores ? 'Ocultar los días anteriores' : `Ver los días anteriores (${pasados})`}</LinkButton>}
            {dias.map((dia) => {
                // El inicio de la clase y «ahora» son dos filas más, en su lugar de la línea.
                const filas = conDia.filter((x) => x.dia === dia).map((x) => ({ t: x.t, k: x.m.id, m: x.m }));
                if (dia === taller.date && inicio) filas.push({ t: inicio - 1, k: 'clase' });
                if (dia === hoy) filas.push({ t: ahora, k: 'ahora' });
                filas.sort((a, b) => a.t - b.t);
                return (
                    <section key={dia}>
                        <h3>{dia === hoy ? 'Hoy' : diaCorto(dia)}</h3>
                        <ol>
                            {filas.map((f) => {
                                if (f.k === 'ahora') return <li key="ahora" className="tb-ahora"><span>{horaEn(new Date(ahora).toISOString(), ZONA_TALLER)}</span></li>;
                                if (f.k === 'clase') return <li key="clase" className="tb-clase"><time>{horaEn(taller.inicio_at, ZONA_TALLER)}</time><b>Empieza la clase</b></li>;
                                return <Fila key={f.k} m={f.m} falta={f.t - ahora} elegido={f.k === elegido} mal={malos.has(f.k)} onElegir={onElegir} />;
                            })}
                        </ol>
                    </section>
                );
            })}
            <LinkButton subtle onClick={onEditarTodos}>Agregar o editar todos</LinkButton>
        </nav>
    );
}
