// El recuadro de un bloque del calendario (ADR-W615), como el de Google Calendar: título, cuándo, texto y por dónde
// sale. Un bloque con mensaje de Dari y automático a la vez muestra los dos en pestañas.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button, Chip, IconButton, Input, Segmented, Select, Status, TextArea, subirACapa } from '../../../../components/standard';
import { ESTADO_META, GRUPOS, diaLargo, hhmm, relativoAlVivo } from './embudoApi';

const A_QUIEN = { respondio: 'A quien tocó «Darme acceso» en la invitación', todos: 'A todos los anotados', no_respondieron: 'A los que no respondieron', etiqueta: 'A una etiqueta' };

function Detalle({ item, semana, onGuardar, onBorrar, onActivar, ocupado }) {
    const [titulo, setTitulo] = useState(item.titulo);
    const [texto, setTexto] = useState(item.texto);
    const [borrar, setBorrar] = useState(false);
    const editableTexto = item.fuente === 'dari' || item.tipo === 'mensaje';
    const quieto = item.bloqueado;
    const cambios = {};
    if (titulo.trim() && titulo !== item.titulo) cambios.titulo = titulo.trim();
    if (editableTexto && texto !== item.texto) cambios.texto = texto;
    const meta = item.tipo === 'plantilla' ? ESTADO_META[item.meta] : null;
    const fecha = semana.dias.find((d) => d.dia === item.dia)?.fecha;
    const rel = relativoAlVivo(item, semana.taller.inicio);

    return (
        <div className="emb-pop__cuerpo">
            <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} disabled={quieto} aria-label="Título" className="emb-pop__titulo" />
            <p className="emb-pop__cuando">{fecha ? diaLargo(fecha) : ''} · {hhmm(item.minuto)}{rel ? ` · ${rel}` : ''}</p>
            {item.fuente === 'dari' ? (
                <div className="emb-pop__fila">
                    <Chip color="var(--emb-dari)">Dari</Chip>
                    <Select size="sm" value={item.grupo} options={GRUPOS} label="Grupo" disabled={quieto}
                        onChange={(g) => onGuardar(item, { grupo: g })} />
                    {item.enviado && <Status color="var(--ui-success)">Ya lo mandó</Status>}
                </div>
            ) : (
                <div className="emb-pop__fila">
                    <Chip color="var(--emb-auto)">Automático</Chip>
                    <span className="emb-pop__aquien">{A_QUIEN[item.a_quien] || item.a_quien}</span>
                </div>
            )}
            {item.fuente === 'auto' && (
                <div className="emb-pop__fila">
                    {meta && <Status color={meta.color}>{meta.texto} · {item.plantilla}</Status>}
                    {item.tipo === 'plantilla' && !meta && <Status>Plantilla {item.plantilla}{semana.meta_ok ? ' · no está en Meta' : ''}</Status>}
                    {item.estado === 'borrador' && <Status color="var(--ui-warning)">Sin activar</Status>}
                    {item.estado === 'programado' && <Status color="var(--ui-success)">Programado</Status>}
                    {quieto && <Status>Ya salió</Status>}
                </div>
            )}
            <TextArea value={texto} onChange={(e) => setTexto(e.target.value)} disabled={quieto || !editableTexto} aria-label="Texto" className="emb-pop__texto" />
            {!editableTexto && !quieto && <p className="emb-pop__nota">El texto de una plantilla de Meta no se cambia: hay que crear otra con «Nuevo».</p>}
            {item.link && <p className="emb-pop__nota">Lleva un botón con link: se edita en la herramienta del broadcast.</p>}
            {!quieto && (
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

export default function PopoverMensaje({ bloque, rect, semana, onCerrar, ...acciones }) {
    const ref = useRef(null);
    const [elegido, setElegido] = useState(bloque.items[0].id);
    const item = bloque.items.find((i) => i.id === elegido) || bloque.items[0];

    useLayoutEffect(() => {
        const n = ref.current;
        if (!n) return;
        subirACapa(n);
        const w = n.offsetWidth, h = n.offsetHeight;
        let x = rect.right + 10;
        if (x + w > window.innerWidth - 10) x = rect.left - w - 10;
        n.style.left = `${Math.max(10, x)}px`;
        n.style.top = `${Math.min(Math.max(10, rect.top - 20), window.innerHeight - h - 10)}px`;
    }, [rect, elegido]);

    useEffect(() => {
        const tecla = (e) => { if (e.key === 'Escape') onCerrar(); };
        const afuera = (e) => { if (ref.current && !ref.current.contains(e.target) && !e.target.closest?.('.emb-ev, .ui-select__pop')) onCerrar(); };
        window.addEventListener('keydown', tecla);
        window.addEventListener('pointerdown', afuera);
        return () => { window.removeEventListener('keydown', tecla); window.removeEventListener('pointerdown', afuera); };
    }, [onCerrar]);

    return (
        <div ref={ref} className="emb-pop" role="dialog" aria-label={item.titulo}>
            <div className="emb-pop__cab">
                {bloque.items.length > 1 ? (
                    <Segmented size="sm" value={item.id} label="Qué mensaje" onChange={setElegido}
                        options={bloque.items.map((i) => ({ value: i.id, label: i.fuente === 'dari' ? 'Dari' : 'Automático' }))} />
                ) : <span />}
                <IconButton size="sm" label="Cerrar" icon={<X aria-hidden="true" />} onClick={onCerrar} />
            </div>
            <Detalle key={item.id + item.texto + item.titulo + item.minuto} item={item} semana={semana} {...acciones} />
        </div>
    );
}
