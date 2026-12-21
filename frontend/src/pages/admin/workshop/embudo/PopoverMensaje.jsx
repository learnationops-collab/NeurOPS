// El recuadro de un bloque del calendario (ADR-W615, W620), como el de Google Calendar: la hora en grande, el texto
// y cada salida con su hora y a cuántos llega. Lo que ya salió muestra cómo le fue; una pila se abre en lista.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { Button, IconButton, Input, Segmented, Select, Status, TextArea, subirACapa } from '../../../../components/standard';
import { ESTADO_META, GRUPOS, SALIDAS, diaLargo, hhmm, relativoAlVivo, resultadoDe, salidaDe } from './embudoApi';
import ModalNumeros from './ModalNumeros';

const Marca = ({ k }) => <i className="emb-marca" style={{ '--k': SALIDAS[k].color }}>{SALIDAS[k].texto}</i>;

function Salida({ item, semana, onNumeros }) {
    const k = salidaDe(item), T = hhmm(item.minuto), r = resultadoDe(item);
    const de = (n) => (n == null ? '' : ` ${n}`);
    let que, nota;
    if (k === 'grupo') {
        que = `Dari lo pega en el grupo de ${GRUPOS.find((g) => g.value === item.grupo)?.label.toLowerCase() || 'nuevos y antiguos'}`;
        nota = item.pego ? `Lo pegó a las ${item.pego} (le apareció a las ${T}).` : `Le aparece a las ${T} en su extensión, con el texto listo para copiar.`;
    } else if (k === 'respondio') {
        que = `WhatsApp automático a${de(semana.respondieron)} de${de(semana.anotados)} anotados`;
        nota = 'Solo a los que tocaron «Darme acceso» en la invitación. Al resto no le llega: Meta no deja mandar texto libre a quien no escribió en las últimas 24 h.';
    } else if (k === 'todos') {
        const meta = ESTADO_META[item.meta];
        que = `WhatsApp automático a los${de(semana.anotados)} anotados`;
        nota = `Plantilla de Meta ${item.plantilla}${meta ? `: ${meta.texto.toLowerCase()}` : ''}.${item.meta && item.meta !== 'APPROVED' ? ` Si no se aprueba antes de las ${T}, no sale.` : ''}`;
    } else {
        que = 'WhatsApp automático';
        nota = item.a_quien === 'no_respondieron' ? 'A los que no respondieron los mensajes anteriores.' : 'A una etiqueta de la audiencia.';
    }
    return (
        <div className="emb-salida">
            <span className="emb-salida__hora">{item.pego || T}</span>
            <b><Marca k={k} /> {que}</b>
            {r ? (
                <span className="emb-salida__res">
                    <span>le llegó a {r.enviados}</span><span>lo leyeron {r.leidos} ({r.pctLeido}%)</span><span>respondieron {r.respondieron}</span>
                    {r.fallaron > 0 && <span>fallaron {r.fallaron}</span>}
                    {item.lote && <button type="button" className="emb-link" onClick={() => onNumeros(item)}>Ver a quién</button>}
                </span>
            ) : <small>{nota}</small>}
        </div>
    );
}

function Detalle({ item, semana, onGuardar, onBorrar, onActivar, onNumeros, ocupado }) {
    const [titulo, setTitulo] = useState(item.titulo);
    const [texto, setTexto] = useState(item.texto);
    const [borrar, setBorrar] = useState(false);
    const quieto = semana.pasado || item.bloqueado;
    const editableTexto = !quieto && (item.fuente === 'dari' || item.tipo === 'mensaje');
    const cambios = {};
    if (titulo.trim() && titulo !== item.titulo) cambios.titulo = titulo.trim();
    if (editableTexto && texto !== item.texto) cambios.texto = texto;
    const meta = item.tipo === 'plantilla' ? ESTADO_META[item.meta] : null;
    const fecha = semana.dias.find((d) => d.dia === item.dia)?.fecha;
    const rel = relativoAlVivo(item, semana.taller.inicio);

    return (
        <div className="emb-pop__cuerpo">
            <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} disabled={quieto} aria-label="Título" className="emb-pop__titulo" />
            <p className="emb-pop__cuando"><b>{hhmm(item.minuto)}</b> {fecha ? diaLargo(fecha) : ''}{rel ? ` · ${rel}` : ''}</p>
            <TextArea value={texto} onChange={(e) => setTexto(e.target.value)} readOnly={!editableTexto} aria-label="Texto" className="emb-pop__texto" />
            <Salida item={item} semana={semana} onNumeros={onNumeros} />
            {item.fuente === 'dari' && !quieto && (
                <div className="emb-pop__fila">
                    <Select size="sm" value={item.grupo} options={GRUPOS} label="Grupo" onChange={(g) => onGuardar(item, { grupo: g })} />
                </div>
            )}
            {item.fuente === 'auto' && !semana.pasado && (
                <div className="emb-pop__fila">
                    {item.tipo === 'plantilla' && !meta && <Status>Plantilla {item.plantilla}{semana.meta_ok ? ' · no está en Meta' : ''}</Status>}
                    {item.estado === 'borrador' && <Status color="var(--ui-warning)">Sin activar</Status>}
                    {item.estado === 'programado' && <Status color="var(--ui-success)">Programado</Status>}
                </div>
            )}
            {item.tipo === 'plantilla' && !quieto && <p className="emb-pop__nota">El texto de una plantilla de Meta no se cambia: hay que crear otra con «Nuevo».</p>}
            {item.link && !quieto && <p className="emb-pop__nota">Lleva un botón con link: se edita en la herramienta del broadcast.</p>}
            {quieto ? (
                <p className="emb-pop__nota">{semana.pasado ? 'Este taller ya fue: queda como historial.' : 'Ya salió: queda fijo.'}</p>
            ) : (
                <div className="emb-pop__pie">
                    {borrar ? (
                        <>
                            <span className="emb-pop__nota">¿Borrar «{item.titulo}»?</span>
                            <Button size="sm" onClick={() => setBorrar(false)}>No</Button>
                            <Button size="sm" variant="dangerSolid" disabled={ocupado} onClick={() => onBorrar(item)}>Borrar</Button>
                        </>
                    ) : (
                        <>
                            <Button size="sm" variant="danger" onClick={() => setBorrar(true)}>Borrar</Button>
                            <span className="emb-pop__sp" />
                            {item.fuente === 'auto' && item.estado === 'borrador' && (
                                <Button size="sm" disabled={ocupado || (meta && item.meta !== 'APPROVED')} onClick={() => onActivar(item)}
                                    title={meta && item.meta !== 'APPROVED' ? 'Se activa cuando Meta la aprueba' : undefined}>Activar</Button>
                            )}
                            <Button size="sm" variant="primary" disabled={ocupado || !Object.keys(cambios).length} onClick={() => onGuardar(item, cambios)}>Guardar</Button>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

/** La lista de una pila: cada mensaje con su hora y sus marcas. */
const Lista = ({ pila, onAbrir }) => (
    <div className="emb-pop__cuerpo">
        <p className="emb-pop__cuando"><b>{hhmm(pila.minuto)}–{hhmm(pila.hasta)}</b> {pila.pila.length} mensajes seguidos</p>
        <p className="emb-pop__nota">Elegí uno para verlo o editarlo. Arrastrando la pila se mueven todos juntos.</p>
        <div className="emb-lista">
            {pila.pila.map((b) => (
                <button key={b.key} type="button" onClick={() => onAbrir(b.key)}>
                    <b>{hhmm(b.minuto)}</b><span>{b.items[0].titulo}</span>
                    {[...new Set(b.items.map(salidaDe))].map((k) => <Marca key={k} k={k} />)}
                </button>
            ))}
        </div>
    </div>
);

export default function PopoverMensaje({ bloque, rect, semana, onCerrar, ...acciones }) {
    const ref = useRef(null);
    const [dentro, setDentro] = useState(null);          // en una pila, el bloque elegido de la lista
    const [numeros, setNumeros] = useState(null);
    const actual = bloque.pila ? bloque.pila.find((b) => b.key === dentro) : bloque;
    const [elegido, setElegido] = useState(null);
    const item = actual ? (actual.items.find((i) => i.id === elegido) || actual.items[0]) : null;

    useLayoutEffect(() => {
        const n = ref.current;
        if (!n) return;
        subirACapa(n);
        const w = n.offsetWidth, h = n.offsetHeight;
        let x = rect.right + 10;
        if (x + w > window.innerWidth - 10) x = rect.left - w - 10;
        n.style.left = `${Math.max(10, x)}px`;
        n.style.top = `${Math.min(Math.max(10, rect.top - 20), window.innerHeight - h - 10)}px`;
    }, [rect, dentro, elegido]);

    useEffect(() => {
        const tecla = (e) => { if (e.key === 'Escape' && !numeros) { e.stopPropagation(); onCerrar(); } };
        const afuera = (e) => {
            if (numeros || !ref.current || ref.current.contains(e.target) || e.target.closest?.('.emb-ev, .ui-select__pop')) return;
            onCerrar();
        };
        window.addEventListener('keydown', tecla, true);
        window.addEventListener('pointerdown', afuera);
        return () => { window.removeEventListener('keydown', tecla, true); window.removeEventListener('pointerdown', afuera); };
    }, [onCerrar, numeros]);

    return (
        <div ref={ref} className="emb-pop" role="dialog" aria-label={item ? item.titulo : 'Mensajes seguidos'}>
            <div className="emb-pop__cab">
                {bloque.pila && actual ? (
                    <button type="button" className="emb-link" onClick={() => { setDentro(null); setElegido(null); }}>
                        <ChevronLeft aria-hidden="true" /> Los {bloque.pila.length} de la pila
                    </button>
                ) : actual && actual.items.length > 1 ? (
                    <Segmented size="sm" value={item.id} label="Qué mensaje" onChange={setElegido}
                        options={actual.items.map((i) => ({ value: i.id, label: SALIDAS[salidaDe(i)].texto }))} />
                ) : <span />}
                <IconButton size="sm" label="Cerrar" icon={<X aria-hidden="true" />} onClick={onCerrar} />
            </div>
            {item ? (
                <Detalle key={item.id + item.texto + item.titulo + item.minuto} item={item} semana={semana} onNumeros={setNumeros} {...acciones} />
            ) : (
                <Lista pila={bloque} onAbrir={setDentro} />
            )}
            {numeros && <ModalNumeros item={numeros} semana={semana} onCerrar={() => setNumeros(null)} />}
        </div>
    );
}

