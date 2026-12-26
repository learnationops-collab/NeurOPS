// Una fila de la bandeja: quién es, en qué etapa va (la barrita de `Indicadores`, ADR-W238), si
// califica, cuánto hace que espera, la tarea que vence y a quién está asignada. Se decide a quién atender
// sin abrir el chat. Lo no leído va en negrita con su cuenta. También: el borrador sin mandar, el seguimiento
// programado y cuánto falta para que Instagram no deje escribirle (últimas 24 h).
import { AlarmClock, Check, CheckCheck, Clock, PencilLine, Repeat2, Search, User, X } from 'lucide-react';
import { Avatar, Chip } from '../../../components/standard';
import Funnel from './Funnel';
import { avisoCierre, cierreMin, esperaMin, esperaSeguimiento, examenDe, haceDias, quien, seguimientosDe, vistaPrevia } from './colas';
import IconoCanal from './IconoCanal';
import { colorDe, corto, faseDe } from './fasesSetting';
import { EtapaMini, Ventana } from './Indicadores';
import Cronometro from './Cronometro';

export function hora(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const hoy = new Date().toDateString() === d.toDateString();
    return d.toLocaleString('es', hoy ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' });
}

// La hora de la fila (bug #29): hoy «14:32», ayer «Ayer 20:30», este año «25/11 20:30» y antes con el año.
const dosDig = (n) => String(n).padStart(2, '0');
export function horaLista(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const hoy = new Date();
    const hm = `${dosDig(d.getHours())}:${dosDig(d.getMinutes())}`;
    if (hoy.toDateString() === d.toDateString()) return hm;
    const ayer = new Date(hoy);
    ayer.setDate(hoy.getDate() - 1);
    if (ayer.toDateString() === d.toDateString()) return `Ayer ${hm}`;
    const dia = `${dosDig(d.getDate())}/${dosDig(d.getMonth() + 1)}`;
    return d.getFullYear() === hoy.getFullYear() ? `${dia} ${hm}` : `${dia}/${d.getFullYear()} ${hm}`;
}
const fechaCompleta = (iso) => (iso ? new Date(iso).toLocaleString('es', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

// Quién escribió el último (bug #32): el lead va sin prefijo, como en WhatsApp.
export function quienUltimo(c, yo) {
    if (c.ultimo_de === 'motor') return 'Bot';
    if (c.ultimo_de !== 'otro') return null;
    if (c.ultimo_autor?.id != null && c.ultimo_autor.id === yo) return 'Vos';
    return c.ultimo_autor?.username || 'Equipo';
}

// Enviado o visto (bug #28, ADR-W535): visto si el lead leyó después de que salió.
export const vistoDe = (enviado, leadVio) => Boolean(enviado && leadVio && new Date(leadVio) >= new Date(enviado));
export function Tildes({ visto, conTexto }) {
    const Ico = visto ? CheckCheck : Check;
    return (
        <span className={`cv-tilde${visto ? ' cv-tilde--visto' : ''}`} aria-label={visto ? 'Visto' : 'Enviado'}>
            <Ico size={13} strokeWidth={2.6} aria-hidden="true" />{conTexto && (visto ? 'Visto' : 'Enviado')}
        </span>
    );
}

export function Asignado({ asignado, yo, mini }) {
    if (mini) {
        if (!asignado) return <span className="cv-item-ico cv-asignado--sin" data-tip="Sin asignar"><User size={12} aria-hidden="true" /></span>;
        return <span className="cv-item-asig" data-tip={`Asignada a|${asignado.id === yo ? 'vos' : asignado.username}`}><Avatar name={asignado.username} size="xs" /></span>;
    }
    if (!asignado) return <span className="cv-asignado cv-asignado--sin"><User size={12} aria-hidden="true" />Sin asignar</span>;
    const mio = asignado.id === yo;
    return (
        <span className={`cv-asignado${mio ? ' cv-asignado--mio' : ''}`}>
            <Avatar name={asignado.username} size="xs" />{mio ? 'Vos' : asignado.username}
        </span>
    );
}

export function Califica({ valor, mini }) {
    if (mini) {
        if (valor == null) return null;
        return <span className="cv-item-ico" style={{ color: valor ? 'var(--success)' : 'var(--error)' }} data-tip={valor ? 'Califica' : 'No califica'}>
            {valor ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}</span>;
    }
    if (valor === true) return <Chip subtle color="var(--success)" icon={<Check />}>Califica</Chip>;
    if (valor === false) return <Chip subtle color="var(--error)" icon={<X />}>No califica</Chip>;
    return null;
}

export function Vence({ tarea, ahora }) {
    if (!tarea) return null;
    const tarde = tarea.vence && new Date(tarea.vence) < ahora;
    const cuando = tarea.vence ? hora(tarea.vence) : 'sin fecha';
    return <span className={`cv-vence${tarde ? ' cv-vence--tarde' : ''}`} data-tip={`Tarea|${tarea.titulo}`}><Clock size={11} aria-hidden="true" />{cuando}</span>;
}

// Lo que pasó con el broadcast que no contestó (ADR-W369): entregado o leído, como en WhatsApp.
const ENTREGA = { enviado: ['Enviado', false], entregado: ['Entregado', false], leido: ['Leído', true] };
function Entrega({ estado }) {
    const [label, leido] = ENTREGA[estado] || [];
    if (!label) return null;
    return <span className={`cv-entrega${leido ? ' cv-entrega--leido' : ''}`} data-tip={`El broadcast|${label}, sin respuesta`}><CheckCheck size={12} aria-hidden="true" />{label}</span>;
}

// La fase del setting, con el color de su etapa (ADR-W184).
export function ChipFase({ fase }) {
    if (!fase) return null;
    const f = faseDe(fase);
    return <Chip subtle color={colorDe(f)} className="cv-fase" data-tip={`Etapa del setting|${f.n} · ${f.label}`}>{f.n} {corto(f)}</Chip>;
}

// `eligiendo`: con «Elegir» puesto, tocar la fila la marca para etiquetarla (1426) en lugar de abrirla.
// Dos líneas (ADR-W238): quién es, su examen, cuánto espera y la hora; debajo, lo último que se dijo y, a la derecha,
// en íconos, la etapa, la ventana si se cierra, tareas y seguimientos, las etiquetas como puntos y a quién está asignada.
// `fases`: las del filtro; los seguimientos hechos se cuentan en esas (todas si no hay, ADR-W254).
// `ver(clave)`: lo que la persona dejó a la vista en Configuración › Inbox (ADR-W535).
const TODO = () => true;
export default function Fila({ c, elegida, ahora, yo, conAsignado, borrador, onElegir, eligiendo, marcada, onMarcar, fases, ver = TODO }) {
    const espera = esperaMin(c, ahora);
    const cierre = cierreMin(c, ahora);
    const examen = examenDe(c);
    const nombre = quien(c);
    const hechos = seguimientosDe(c, fases);
    const autor = ver('quien') ? quienUltimo(c, yo) : null;
    const nuestro = c.ultimo_de === 'motor' || c.ultimo_de === 'otro';
    return (
        <li>
            <button type="button" className={`cv-item${c.sin_leer ? ' cv-item--nuevo' : ''}${marcada ? ' cv-item--marcada' : ''}${c.broadcast_contesto === false ? ' cv-item--mudo' : ''}`}
                aria-pressed={eligiendo ? marcada : elegida} data-conversacion={c.id} data-guia={`Chat de ${nombre}`} onClick={() => (eligiendo ? onMarcar(c.id) : onElegir(c.id))}>
                {eligiendo && <span className="cv-item-check" aria-hidden="true">{marcada && <Check size={12} strokeWidth={3} />}</span>}
                {/* Solo la red, grande (Mario, 26/11/2026): las iniciales no decían nada. */}
                <span className="cv-item-avatar cv-item-avatar--red">
                    <IconoCanal c={c} size={17} />
                </span>
                <span className="cv-item-cuerpo">
                    <span className="cv-item-cab">
                        <strong data-tip={c.nombre_real && c.nombre && c.nombre !== c.nombre_real ? `En el perfil|${c.nombre}` : undefined}>{nombre}</strong>
                        {ver('examen') && examen && <span className="cv-item-examen">{examen}</span>}
                        {ver('origen') && <Funnel funnel={c.funnel} mini />}
                        {ver('califica') && <Califica valor={c.califica} mini />}
                        <span className="cv-item-der">
                            {ver('espera') && espera != null && <Cronometro desde={c.ultimo_en} />}
                            {/* Buscando «#texto», la hora es la del mensaje encontrado: por esa va ordenada la lista (bug #54). */}
                            {(c.coincide || ver('hora')) && (
                                <span className="mut cv-item-hora" data-tip={`${c.coincide ? 'Se lo mandaron|' : ''}${fechaCompleta(c.coincide?.en || c.ultimo_en)}`}>
                                    {horaLista(c.coincide?.en || c.ultimo_en)}
                                </span>
                            )}
                        </span>
                    </span>
                    <span className="cv-item-texto mut">
                        {c.coincide
                            ? <span className="cv-coincide" data-tip={`Lo que le escribió el equipo|${c.coincide.texto}`}><Search size={11} aria-hidden="true" />{c.coincide.texto}</span>
                            : borrador && !elegida
                            ? <span className="cv-borrador"><PencilLine size={11} aria-hidden="true" />{borrador}</span>
                            : <span>{ver('visto') && nuestro && <Tildes visto={vistoDe(c.ultimo_en, c.lead_vio_en)} />}{autor && <b className="cv-item-quien">{autor}:</b>}{vistaPrevia(c)}</span>}
                        <span className="cv-item-der">
                            {c.broadcast_contesto === false && <Entrega estado={c.broadcast_estado} />}
                            {ver('etapa') && <EtapaMini fase={c.fase} etapas={c.etapas} compacta />}
                            {ver('ventana') && cierre != null && cierre <= avisoCierre(c) && <Ventana contacto={c} queda={cierre} aviso={avisoCierre(c)} mini />}
                            {ver('tarea') && <Vence tarea={c.tarea} ahora={ahora} />}
                            {ver('seguimientos') && c.toca && (
                                <span className="cv-item-ico cv-item-ico--toca" data-tip={`Toca seguimiento|${c.toca}`}><AlarmClock size={12} aria-hidden="true" /></span>
                            )}
                            {/* Le escribiste y no contestó (Mario, 27/11/2026): cuántos seguimientos van desde su última respuesta y
                                hace cuánto fue tu último mensaje. Sin seguimiento, en rojo. */}
                            {!ver('seguimientos') ? null : esperaSeguimiento(c) ? (
                                <span className={`cv-item-racha${c.racha.n ? '' : ' cv-item-racha--cero'}`}
                                    data-tip={`Sin respuesta|Tu último mensaje: ${haceDias(c.racha.ultimo, ahora)} · ${c.racha.n ? `${c.racha.n} ${c.racha.n === 1 ? 'seguimiento' : 'seguimientos'} desde su última respuesta` : 'todavía sin seguimiento'}`}>
                                    <Repeat2 size={11} aria-hidden="true" />{c.racha.n}<em>{haceDias(c.racha.ultimo, ahora, true)}</em>
                                </span>
                            ) : hechos.n > 0 && (
                                <span className="cv-item-fu" data-tip={`Seguimientos hechos|${hechos.n}${fases?.length ? ' en esa etapa' : ''} · el último ${hora(hechos.en)}${hechos.resp ? ', contestó' : ', sin respuesta'}`}>
                                    <Repeat2 size={11} aria-hidden="true" />{hechos.n}
                                </span>
                            )}
                            {ver('programado') && c.seguimiento && (
                                <span className="cv-item-ico" data-tip={`Seguimiento programado|Sale ${hora(c.seguimiento)} si no responde`}><AlarmClock size={12} aria-hidden="true" /></span>
                            )}
                            {ver('etiquetas') && (c.etiquetas || []).length > 0 && (
                                <span className="cv-item-tags" data-tip={`Etiquetas|${c.etiquetas.map((e) => e.name).join(' · ')}`}>
                                    {c.etiquetas.slice(0, 4).map((e) => <i key={e.id} style={{ '--c': e.color || 'var(--text-muted)' }} />)}
                                </span>
                            )}
                            {ver('asignado') && conAsignado && <Asignado asignado={c.asignado} yo={yo} mini />}
                            {c.sin_leer > 0 && <i className="cv-sin-leer" aria-label={`${c.sin_leer} sin leer`}>{c.sin_leer}</i>}
                        </span>
                    </span>
                </span>
            </button>
        </li>
    );
}
