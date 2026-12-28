// «Nuevo mensaje» y «Todos los mensajes» del grupo.
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Star, Trash2 } from 'lucide-react';
import { toast } from '../../../components/standard';
import Cajon from './Cajon';
import { Variables } from '../Mensajes';
import { Boton, Grupo, Ico } from '../piezas';
import { useWk } from '../contexto';
import { nombreDia } from '../datos/guion';
import { GRUPOS, sumarDias } from '../datos/useMensajes';
import { mensajeDe } from '../datos/useWorkshopDari';

const DESDE = -14;
const HASTA = 7;

/** El día del mensaje, con flechas: uno antes, uno después. */
function Dia({ dias, onCambio }) {
    const { taller } = useWk();
    const f = sumarDias(taller.date, dias);
    return (
        <div className="f dia-p" role="group" aria-label="Día">
            <Boton Icono={ChevronLeft} etiqueta="Un día antes" disabled={dias <= DESDE} onClick={() => onCambio(dias - 1)} />
            <b aria-live="polite">{dias === 0 ? 'Día de la clase' : nombreDia(f)}</b>
            <Boton Icono={ChevronRight} etiqueta="Un día después" disabled={dias >= HASTA} onClick={() => onCambio(dias + 1)} />
        </div>
    );
}

function Campos({ m, onCambio, foco }) {
    const texto = useRef(null);
    const poner = (k) => (v) => onCambio({ [k]: v?.target ? v.target.value : v });
    return (
        <>
            <label>Título<input type="text" autoComplete="off" maxLength={80} value={m.titulo} onChange={poner('titulo')} {...(foco ? { 'data-foco': true } : {})} /></label>
            <div className="f fila-d"><Dia dias={m.dias} onCambio={poner('dias')} /><label className="hr">Hora de Brasil<input type="time" value={m.hora} onChange={poner('hora')} /></label></div>
            <Grupo ops={GRUPOS} valor={m.grupo} onCambio={poner('grupo')} nombre="Grupo" lleno />
            <label>Texto<textarea ref={texto} maxLength={4000} value={m.texto} onChange={poner('texto')} /></label>
            <Variables campo={texto} valor={m.texto} onCambio={poner('texto')} />
        </>
    );
}

export function NuevoCajon({ dias = 0, onCerrar }) {
    const { acciones, verMensaje } = useWk();
    const [m, setM] = useState({ titulo: '', dias: Math.max(DESDE, Math.min(HASTA, dias)), hora: '18:00', grupo: 'ambos', texto: '' });
    const [ocupado, setOcupado] = useState(false);
    const falta = !m.titulo.trim() ? 'Falta el título' : !m.hora ? 'Falta la hora' : !m.texto.trim() ? 'Falta el texto' : '';
    const agregar = () => {
        setOcupado(true);
        acciones.sumar(m).then((id) => { if (id) { onCerrar(); verMensaje(id); } }).finally(() => setOcupado(false));
    };
    return (
        <Cajon titulo="Nuevo mensaje" onCerrar={onCerrar}>
            <Campos m={m} onCambio={(x) => setM((a) => ({ ...a, ...x }))} foco />
            <Boton tono="p" disabled={!!falta || ocupado} title={falta || undefined} onClick={agregar}>{ocupado ? 'Agregando…' : 'Agregar'}</Boton>
            {falta && <p className="t2 sm">{falta}</p>}
        </Cajon>
    );
}

export function TodosCajon({ onCerrar }) {
    const { guion, mensajes, acciones, estandar } = useWk();
    const [lista, setLista] = useState(() => guion.map((g) => ({ ...mensajes.mensajes.find((m) => m.id === g.id), clave: g.id })));
    const [ocupado, setOcupado] = useState(false);
    const [abierto, setAbierto] = useState(null);
    const poner = (clave, cambios) => setLista((l) => l.map((m) => (m.clave === clave ? { ...m, ...cambios } : m)));
    const mal = lista.find((m) => !m.titulo.trim() || !m.hora);
    const cambio = JSON.stringify(lista.map(({ clave: _, ...m }) => m)) !== JSON.stringify(guion.map((g) => mensajes.mensajes.find((m) => m.id === g.id)));
    const correr = (p, listo) => { setOcupado(true); p.then((ok) => ok !== false && listo?.()).finally(() => setOcupado(false)); };
    const guardar = () => acciones.guardarTodos(lista.map(({ clave: _, ...m }) => m));
    const deEstandar = () => correr((cambio ? guardar() : Promise.resolve(true)).then((ok) => ok && estandar()
        .then((r) => { toast(`Cada clase nueva arranca con estos ${r.mensajes}`, 'success'); return true; })
        .catch((e) => { toast(mensajeDe(e, 'No se pudo guardar el estándar'), 'error'); return false; })), onCerrar);
    return (
        <Cajon titulo="Todos los mensajes" onCerrar={onCerrar}>
            {lista.map((m) => (
                <details key={m.clave} className="pn det-m" open={abierto === m.clave} onToggle={(e) => { if (e.currentTarget.open) setAbierto(m.clave); else setAbierto((a) => (a === m.clave ? null : a)); }}>
                    <summary><DiaCorto m={m} /><span className="el">{m.titulo || 'Sin título'}</span><Ico de={Pencil} s /></summary>
                    {abierto === m.clave && <div className="col-10"><Campos m={m} onCambio={(x) => poner(m.clave, x)} /><Boton tono="g" Icono={Trash2} className="ini" onClick={() => setLista((l) => l.filter((x) => x.clave !== m.clave))}>Quitar</Boton></div>}
                </details>
            ))}
            <div className="f pie-c">
                <Boton tono="p" disabled={ocupado || !!mal || !cambio} title={mal ? 'Hay un mensaje sin título o sin hora' : undefined} onClick={() => correr(guardar(), onCerrar)}>{ocupado ? 'Guardando…' : 'Guardar'}</Boton>
                <Boton Icono={Star} disabled={ocupado || !!mal} data-tip="Usar de estándar|Cada clase nueva arranca con estos mensajes" onClick={deEstandar}>Usar de estándar</Boton>
            </div>
        </Cajon>
    );
}

function DiaCorto({ m }) {
    const { taller } = useWk();
    return <span className="t2">{nombreDia(sumarDias(taller.date, m.dias))} {m.hora}</span>;
}
