import { useMemo, useState } from 'react';
import { ExternalLink, FileText, FolderOpen, Layers, Lightbulb, Pencil, Plus, StickyNote, User, Workflow } from 'lucide-react';
import { IconButton, Input, Select, TextArea } from '../../../../../components/standard';
import { Celda, CeldaCriterio, CeldaEstado } from '../comun/Celda';
import { Icono as Dibujo } from '../comun/iconos';
import { useCampo } from '../comun/useCampo';
import { ponerCampos } from '../datos/acciones';
import { criteriosDe, estructurasDe, lista, valoresDe } from '../datos/modelo';

const NUEVO = '__nuevo';
// Las características que siempre están a la vista; el resto aparece cuando tiene valor o se agrega.
const A_LA_VISTA = ['campana', 'pais', 'angulo'];

function Prop({ Icono, n, label, children }) {
    return <div className="prd-prop"><span>{n ? <Dibujo n={n} size={15} /> : <Icono size={15} aria-hidden="true" />}{label}</span><div>{children}</div></div>;
}

function Editor({ c, datos }) {
    const [escribe, setEscribe] = useState(false);
    const editores = [...new Set(lista(datos.creativos).map((x) => (x.editor || '').trim()).filter(Boolean))].sort();
    if (escribe) {
        const guardar = (e) => { const v = e.currentTarget.value.trim(); if (v) ponerCampos(c.id, { editor: v }); setEscribe(false); };
        return <Input autoFocus placeholder="Nombre y Enter" aria-label="Editor nuevo" onBlur={guardar} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
    }
    return (
        <Celda label="Editor" color="#F2994A" vacia={!c.editor} value={c.editor || ''}
            options={[{ value: '', label: '—' }, ...editores.map((e) => ({ value: e, label: e })), { value: NUEVO, label: 'Otra persona…' }]}
            onChange={(v) => (v === NUEVO ? setEscribe(true) : ponerCampos(c.id, { editor: v || null }))} />
    );
}

function Enlace({ c, campo, texto, color }) {
    const [escribe, setEscribe] = useState(false);
    const valor = useCampo(c[campo] || '', (v) => ponerCampos(c.id, { [campo]: v.trim() }));
    const esLink = /^https?:\/\//.test(c[campo] || '');
    if (escribe) {
        return <Input autoFocus placeholder="Pegá el link" aria-label={texto} {...valor} onBlur={() => { valor.onBlur(); setEscribe(false); }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
    }
    if (!c[campo]) return <button type="button" className="prd-celda is-vacia" onClick={() => setEscribe(true)}>Pegar link</button>;
    return (
        <>
            {esLink ? <a className="prd-celda" style={{ '--c': color }} href={c[campo]} target="_blank" rel="noreferrer">{texto}<ExternalLink size={12} aria-hidden="true" /></a>
                : <span className="prd-celda" style={{ '--c': color }}>{c[campo]}</span>}
            <IconButton size="xs" label="Cambiar el link" icon={<Pencil size={12} aria-hidden="true" />} onClick={() => setEscribe(true)} />
        </>
    );
}

/** Las propiedades del creativo, una por fila, cada una se cambia desde su chip. */
export default function Propiedades({ c, datos }) {
    const [agregadas, setAgregadas] = useState([]);
    const crits = useMemo(() => criteriosDe(datos.criterios).filter((k) => k.id !== 'conjunto'), [datos.criterios]);
    const notas = useCampo(c.notas || '', (v) => ponerCampos(c.id, { notas: v }));
    const version = crits.find((k) => k.id === 'version');
    const propios = crits.filter((k) => !k.deAd && k.valores.length);
    const aLaVista = propios.filter((k) => A_LA_VISTA.includes(k.id) || agregadas.includes(k.id) || valoresDe(c, k.id).length);
    const faltan = propios.filter((k) => !aLaVista.includes(k));
    const papeles = (c.bodyEstructura || []).map((id) => estructurasDe(datos.criterios).find((e) => e.id === id)).filter(Boolean);
    return (
        <div className="prd-props">
            <header className="prd-props__cab">
                <h3>Características</h3>
                {faltan.length > 0 && (
                    <Select size="sm" className="prd-mas" label="Sumar una característica" value=""
                        options={[{ value: '', label: 'Elegir', icon: <Plus size={13} /> }, ...faltan.map((k) => ({ value: k.id, label: k.nombre, icon: <Dibujo n={k.icono} />, iconColor: k.color }))]}
                        onChange={(id) => id && setAgregadas((l) => [...l, id])} />
                )}
            </header>
            <Prop Icono={Workflow} label="Estado"><CeldaEstado c={c} /></Prop>
            <Prop Icono={User} label="Editor"><Editor c={c} datos={datos} /></Prop>
            {aLaVista.map((k) => <Prop key={k.id} n={k.icono} label={k.nombre}><CeldaCriterio c={c} k={k} /></Prop>)}
            {version && (
                <Prop Icono={Layers} label="Versiones">
                    <Celda label="Versiones" color={version.color} multiple vacia={!c.versiones?.length} placeholder="Una sola" value={c.versiones || []}
                        options={version.valores.map((v) => ({ value: v.id, label: v.label, meta: v.grupo === 'edicion' ? 'Edición' : 'Grabación' }))}
                        onChange={(v) => ponerCampos(c.id, { versiones: v })} />
                </Prop>
            )}
            <Prop Icono={Lightbulb} label="Idea"><Enlace c={c} campo="referencia" texto="Ver referencia" color="#2BB3C4" /></Prop>
            <Prop Icono={FolderOpen} label="Material"><Enlace c={c} campo="entrega" texto="Carpeta de Drive" color="#2FBF8F" /></Prop>
            {papeles.length > 0 && (
                <Prop Icono={FileText} label="Fórmula">
                    {papeles.map((e, i) => <span key={`${e.id}-${i}`} className="prd-celda" style={{ '--c': e.color }}>{e.label}</span>)}
                </Prop>
            )}
            <Prop Icono={StickyNote} label="Notas"><TextArea bare className="prd-notas" placeholder="Lo que haga falta saber" aria-label="Notas" {...notas} /></Prop>
        </div>
    );
}
