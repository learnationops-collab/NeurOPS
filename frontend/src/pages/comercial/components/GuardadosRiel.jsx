import React, { useState } from 'react';
import { Bookmark, Check, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button, IconButton, Input } from '../../../components/standard';
import useEstadoGuardado from '../../../hooks/useEstadoGuardado';
import { modoCumple } from './filtroFacetas';
import { huella, resumenDe } from './FiltrosGuardados';

/**
 * Los filtros guardados, dentro de la ventana «Filtros» (ADR-W424): la misma lista por persona que
 * `FiltrosGuardados` (`cm_filtros_guardados`), como columna lateral. Tocar uno lo pone; abajo se guarda
 * el filtro de ahora con un nombre.
 */
const GuardadosRiel = ({ tabla, def, facetas, modo, onAplicar }) => {
    const [guardados, poner] = useEstadoGuardado('cm_filtros_guardados', { lista: [] });
    const [nombre, setNombre] = useState('');
    const [error, setError] = useState('');
    const [editando, setEditando] = useState(null);

    const todos = guardados.lista || [];
    const lista = todos.filter(g => g.tabla === tabla);
    const activo = lista.find(g => huella(g.facetas, g.modo) === huella(facetas, modo));
    const condiciones = def.facetas.reduce((a, fa) => a + ((facetas || {})[fa.key]?.length || 0), 0);
    const escribir = (nueva) => poner({ lista: nueva });

    const guardar = () => {
        const n = nombre.trim();
        if (!n) { setError('Escribí un nombre'); return; }
        const limpio = Object.fromEntries(Object.entries(facetas || {}).filter(([, v]) => (v || []).length));
        const resto = todos.filter(g => !(g.tabla === tabla && g.nombre.toLowerCase() === n.toLowerCase()));
        escribir([...resto, { id: `${Date.now()}`, tabla, nombre: n, facetas: limpio, modo: modoCumple(modo) }]);
        setNombre('');
        setError('');
        toast.success(`Filtro «${n}» guardado`);
    };

    const borrar = (g) => {
        escribir(todos.filter(x => x.id !== g.id));
        toast((t) => (
            <span className="fila" style={{ gap: 10 }}>
                {`Filtro «${g.nombre}» borrado`}
                <Button variant="ghost" onClick={() => { escribir(todos); toast.dismiss(t.id); }}>Deshacer</Button>
            </span>
        ), { duration: 6000 });
    };

    const renombrar = () => {
        const n = editando?.texto.trim();
        if (n) escribir(todos.map(x => (x.id === editando.id ? { ...x, nombre: n } : x)));
        setEditando(null);
    };

    return (
        <aside className="fc-riel" aria-label="Filtros guardados">
            <p className="fc-riel-tit"><Bookmark size={14} aria-hidden="true" />Guardados</p>
            {lista.length === 0 && (
                <p className="fc-nota">Armá un filtro y guardalo con un nombre. Después lo ponés con un toque.</p>
            )}
            <div className="fc-riel-lista">
                {lista.map(g => (editando?.id === g.id ? (
                    <div key={g.id} className="fila" style={{ gap: 6 }}>
                        <Input autoFocus value={editando.texto} aria-label="Nuevo nombre"
                            onChange={(e) => setEditando({ ...editando, texto: e.target.value })}
                            onKeyDown={(e) => { if (e.key === 'Enter') renombrar(); if (e.key === 'Escape') { e.stopPropagation(); setEditando(null); } }} />
                        <IconButton icon={<Check size={14} />} label="Guardar el nombre" size="sm" onClick={renombrar} />
                    </div>
                ) : (
                    <div key={g.id} className="fc-guardado" data-on={activo?.id === g.id || undefined}>
                        <button type="button" className="fc-guardado-btn" aria-pressed={activo?.id === g.id}
                            onClick={() => onAplicar({ facetas: g.facetas, modo: g.modo })}>
                            <b className="trunc">{g.nombre}</b>
                            <small className="trunc">{resumenDe(def, g)}</small>
                        </button>
                        <IconButton icon={<Pencil size={13} />} label={`Renombrar ${g.nombre}`} size="xs"
                            onClick={() => setEditando({ id: g.id, texto: g.nombre })} />
                        <IconButton icon={<Trash2 size={13} />} label={`Borrar ${g.nombre}`} size="xs" danger
                            onClick={() => borrar(g)} />
                    </div>
                )))}
            </div>
            <div className="fc-riel-pie">
                {condiciones === 0 ? (
                    <p className="fc-nota">Elegí condiciones para poder guardarlas.</p>
                ) : (
                    <>
                        <label className="fc-rotulo" htmlFor="fc-nombre">Guardar el filtro de ahora</label>
                        <div className="fila" style={{ gap: 6 }}>
                            <Input id="fc-nombre" name="nombre-filtro" autoComplete="off" value={nombre}
                                placeholder="Workshop de Jean Carlo…" invalid={!!error}
                                onChange={(e) => { setNombre(e.target.value); setError(''); }}
                                onKeyDown={(e) => { if (e.key === 'Enter') guardar(); }} />
                            <Button variant="primary" onClick={guardar}>Guardar</Button>
                        </div>
                        {error && <p className="fc-nota" role="alert" style={{ color: 'var(--error)' }}>{error}</p>}
                    </>
                )}
            </div>
        </aside>
    );
};

export default GuardadosRiel;
