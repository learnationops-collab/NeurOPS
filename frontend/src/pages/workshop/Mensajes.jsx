// Mensajes: el guion del grupo a la izquierda, cómo se ve en WhatsApp en el medio y qué hacer con él a la derecha.
import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Copy, List, MessageCircle, Pencil, Plus, Undo2, Users } from 'lucide-react';
import { useWk } from './contexto';
import { Boton, Campo, Grupo, Ico, TextoWa, Vacio } from './piezas';
import { GRUPOS, copiarYAbrir, textoFinal } from './datos/useMensajes';

const QUIEN = { nuevos: 'Nuevos', antiguos: 'Antiguos', ambos: 'Los dos grupos' };
const VARIABLES = ['{horas}', '{fecha}', '{meet}', '{grupo}'];

/** Los botones que escriben un dato que se completa solo, donde está el cursor. */
export function Variables({ campo, valor, onCambio, ops = VARIABLES }) {
    const poner = (v) => {
        const el = campo.current;
        const [a, b] = el ? [el.selectionStart, el.selectionEnd] : [valor.length, valor.length];
        const antes = valor.slice(0, a);
        const texto = `${antes}${antes && !/\s$/.test(antes) ? ' ' : ''}${v}`;
        onCambio(texto + valor.slice(b));
        requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(texto.length, texto.length); });
    };
    return <div className="vs" role="group" aria-label="Insertar un dato que se completa solo">{ops.map((v) => <Boton key={v} onClick={() => poner(v)}>{v}</Boton>)}</div>;
}

function Lista({ actual }) {
    const { guion, verMensaje } = useWk();
    const caja = useRef(null);
    useEffect(() => { caja.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); }, [actual.id]);
    return (
        <nav className="sc guion" aria-label="Guion de mensajes" ref={caja}>
            {guion.map((m) => [
                m.abreDia && <p key={`d${m.f}`} className="t2 sm">{m.dia}</p>,
                <button key={m.id} type="button" className={`ch ${m.c}`} aria-pressed={m.id === actual.id} onClick={() => verMensaje(m.id)}>
                    <Ico de={m.Icono} s /><span className="el">{m.titulo}</span><small>{m.hora} {m.nota}</small>
                </button>,
            ])}
        </nav>
    );
}

function Editor({ m, form, setForm, onListo }) {
    const { acciones } = useWk();
    const [todas, setTodas] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const texto = useRef(null);
    const poner = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));
    const falta = !form.titulo.trim() ? 'Falta el título' : !form.hora ? 'Falta la hora' : '';
    const guardar = () => {
        setGuardando(true);
        acciones.editar(m, form, todas).then((ok) => ok && onListo()).finally(() => setGuardando(false));
    };
    return (
        <div className="edi">
            <label>Título<input type="text" autoComplete="off" value={form.titulo} onChange={poner('titulo')} /></label>
            <div className="edi-2">
                <label>Hora de Brasil<input type="time" value={form.hora} onChange={poner('hora')} /></label>
                <Campo rotulo="Grupo"><Grupo ops={GRUPOS} valor={form.grupo} onCambio={poner('grupo')} nombre="Grupo" lleno /></Campo>
            </div>
            <label className="tx">Texto<textarea ref={texto} value={form.texto} onChange={poner('texto')} /></label>
            <Variables campo={texto} valor={form.texto} onCambio={poner('texto')} />
            <Campo rotulo="Guardar en"><Grupo ops={[[false, 'Esta clase'], [true, 'Y las próximas']]} valor={todas} onCambio={setTodas} nombre="Guardar en" lleno /></Campo>
            <div className="f dos"><Boton onClick={onListo}>Cancelar</Boton><Boton tono="p" disabled={!!falta || guardando} title={falta || undefined} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</Boton></div>
        </div>
    );
}

function Detalle({ m, onEditar }) {
    const { guion, mensajes, acciones, verMensaje, abrirCajon, proximoDia } = useWk();
    const [ocupado, setOcupado] = useState(false);
    const cola = guion.filter((x) => x.falta && x.id !== m.id).slice(0, 3);
    const marcar = () => {
        setOcupado(true);
        acciones.marcar(m).then((ok) => { if (ok && !m.enviado_at && cola[0]) verMensaje(cola[0].id); }).finally(() => setOcupado(false));
    };
    return (
        <>
            <div className="det">
                <div>
                    <p className="f t2 det-c"><span className="f"><Ico de={Clock} s />{m.dia}, {m.hora}</span><span className="f"><Ico de={Users} s />{QUIEN[m.grupo]}</span></p>
                    <h2>{m.titulo}</h2>
                    <p className={`f det-e ${m.color}`}><Ico de={m.Icono} s />{m.estado}</p>
                </div>
                {m.motivo && !m.pasado && <div className="pr"><span>{m.motivo}</span><Boton onClick={() => acciones.estaBien(m)}>Está bien</Boton></div>}
                <div className="col">
                    <Boton tono="p" Icono={Copy} disabled={!m.texto.trim()} onClick={() => copiarYAbrir(m, mensajes.variables)}>Copiar y abrir el grupo</Boton>
                    <Boton Icono={m.enviado_at ? Undo2 : Check} disabled={ocupado} onClick={marcar}>{m.enviado_at ? 'Desmarcar' : 'Ya lo mandé'}</Boton>
                    <Boton Icono={Pencil} onClick={onEditar}>Editar</Boton>
                </div>
            </div>
            <div className="col">
                {cola.length > 0 && <p className="t2 sm fuerte">Después</p>}
                <div className="cola col">
                    {cola.map((x) => (
                        <button key={x.id} type="button" className="k-st" onClick={() => verMensaje(x.id)}>
                            <Ico de={x.Icono} className={x.color} /><span className="el fuerte">{x.titulo}</span><span className="t2 sm">{x.dia} {x.hora}</span>
                        </button>
                    ))}
                </div>
                <div className="f fw">
                    <Boton tono="g" className="flaco" Icono={Plus} onClick={() => abrirCajon('nuevo', { dias: proximoDia })}>Nuevo mensaje</Boton>
                    <Boton tono="g" className="flaco" Icono={List} onClick={() => abrirCajon('todos')}>Editar todos</Boton>
                </div>
            </div>
        </>
    );
}

export default function Mensajes() {
    const { guion, mensajes, sel, abrirCajon, proximoDia } = useWk();
    const m = guion.find((x) => x.id === sel) || guion.find((x) => x.falta) || guion[guion.length - 1];
    const [form, setForm] = useState(null);   // {id, titulo, hora, grupo, texto} mientras se edita
    const editando = form && m && form.id === m.id;
    if (!m) {
        return (
            <main className="main"><Vacio Icono={MessageCircle} titulo="Esta clase no tiene mensajes" detalle="Armá el guion del grupo">
                <Boton tono="p" Icono={Plus} onClick={() => abrirCajon('nuevo', { dias: proximoDia })}>Nuevo mensaje</Boton>
            </Vacio></main>
        );
    }
    const { id, titulo, hora, grupo, texto } = m;
    const visto = editando ? { ...m, ...form } : m;
    return (
        <main className="main men">
            <Lista actual={m} />
            <section className="wb sc" aria-label="Vista previa en WhatsApp">
                {visto.texto.trim() ? <p className="gl" key={id}><TextoWa texto={textoFinal(visto, mensajes.variables)} /><time>{visto.hora}</time></p> : <p className="t2 centro">Sin texto todavía</p>}
            </section>
            <section className="sc men-d">
                {editando ? <Editor m={m} form={form} setForm={setForm} onListo={() => setForm(null)} /> : <Detalle m={m} onEditar={() => setForm({ id, titulo, hora, grupo, texto })} />}
            </section>
        </main>
    );
}
