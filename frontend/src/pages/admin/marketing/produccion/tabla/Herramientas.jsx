import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Search, Settings2, Trash2 } from 'lucide-react';
import { Button, Chip, IconButton, Input, LinkButton, Select, subirACapa } from '../../../../../components/standard';

/** La lupa de la cabecera: al tocarla se abre el campo, y se cierra sola si queda vacío. */
export function Buscador({ valor, onCambio }) {
    const [abierto, setAbierto] = useState(false);
    if (!abierto && !valor) return <IconButton label="Buscar" icon={<Search size={17} aria-hidden="true" />} onClick={() => setAbierto(true)} />;
    return (
        <Input autoFocus className="prd-busca" placeholder="Buscar en guiones, hooks y CTA" aria-label="Buscar" value={valor}
            onChange={(e) => onCambio(e.target.value)} onBlur={() => setAbierto(false)}
            onKeyDown={(e) => { if (e.key === 'Escape') { onCambio(''); setAbierto(false); } }} />
    );
}

/** El engranaje: qué columnas, cómo se agrupa y se ordena, los filtros y la papelera. */
export function Ajustes({ columnas, visibles, pref, poner, limpiar, filtrables, onPapelera }) {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const panel = useRef(null);
    const activos = Object.values(pref.filtros).filter((v) => v?.length).length;
    useLayoutEffect(() => {
        const el = panel.current;
        if (!abierto || !el) return;
        subirACapa(el);
        const r = caja.current.getBoundingClientRect();
        el.style.top = `${r.bottom + 8}px`;
        el.style.left = `${Math.max(12, Math.min(r.right - el.offsetWidth, window.innerWidth - el.offsetWidth - 12))}px`;
    }, [abierto]);
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false); };
        const tecla = (e) => { if (e.key === 'Escape') setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [abierto]);

    const alternar = (key) => poner({ cols: visibles.includes(key) ? visibles.filter((k) => k !== key) : [...visibles, key] });
    const tocado = activos > 0 || pref.grupo || pref.orden || pref.cols;
    return (
        <span className="prd-ajustes" ref={caja}>
            <IconButton label="Columnas, filtros, agrupar y papelera" pressed={abierto} aria-expanded={abierto} aria-haspopup="dialog"
                icon={<Settings2 size={17} aria-hidden="true" />} onClick={() => setAbierto((v) => !v)} />
            {activos > 0 && <i className="prd-ajustes__n" aria-label={`${activos} filtros puestos`}>{activos}</i>}
            {abierto && (
                <div className="prd-ajustes__panel" ref={panel} role="dialog" aria-label="Ajustes de la tabla">
                    <h4>Columnas</h4>
                    <div className="prd-ajustes__chips">
                        {columnas.map((c) => (
                            <Chip key={c.key} as="button" subtle className={visibles.includes(c.key) ? 'is-on' : ''} aria-pressed={visibles.includes(c.key)}
                                onClick={() => alternar(c.key)}>{c.header}</Chip>
                        ))}
                    </div>
                    <div className="prd-ajustes__par">
                        <div><h4>Agrupar</h4>
                            <Select size="sm" label="Agrupar por" value={pref.grupo} onChange={(v) => poner({ grupo: v })}
                                options={[{ value: '', label: 'Sin agrupar' }, ...filtrables.map((f) => ({ value: f.key, label: f.label }))]} /></div>
                        <div><h4>Ordenar</h4>
                            <Select size="sm" label="Ordenar por" value={pref.orden} onChange={(v) => poner({ orden: v })}
                                options={[{ value: '', label: 'A mano' }, { value: 'nombre', label: 'Nombre' }, ...columnas.filter((c) => c.valor).map((c) => ({ value: c.key, label: c.header }))]} /></div>
                    </div>
                    <h4>Filtros</h4>
                    <div className="prd-ajustes__filtros">
                        {filtrables.filter((f) => f.opciones.length).map((f) => (
                            <label key={f.key}><span>{f.label}</span>
                                <Select size="sm" multiple label={`Filtrar por ${f.label}`} placeholder="Todos" value={pref.filtros[f.key] || []} options={f.opciones}
                                    onChange={(v) => poner({ filtros: { ...pref.filtros, [f.key]: v } })} /></label>
                        ))}
                    </div>
                    <footer>
                        {onPapelera && <Button variant="ghost" icon={<Trash2 size={15} aria-hidden="true" />} onClick={() => { setAbierto(false); onPapelera(); }}>Papelera</Button>}
                        <span className="sp" />
                        {tocado && <LinkButton onClick={limpiar}>Volver a como viene</LinkButton>}
                    </footer>
                </div>
            )}
        </span>
    );
}
