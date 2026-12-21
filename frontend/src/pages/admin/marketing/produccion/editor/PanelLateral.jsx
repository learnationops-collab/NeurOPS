import { useMemo } from 'react';
import { ExternalLink } from 'lucide-react';
import { Input, Select, TextArea } from '../../../../../components/standard';
import { useCampo } from '../comun/useCampo';
import { ponerCampos } from '../datos/acciones';
import { guardar } from '../datos/store';
import { criteriosDe, lista, valoresDe } from '../datos/modelo';

function Campo({ label, children }) {
    return <label className="prd-campo"><span>{label}</span>{children}</label>;
}

function Texto({ label, valor, onGuardar, area, placeholder, link, disabled }) {
    const campo = useCampo(valor || '', onGuardar);
    const Comp = area ? TextArea : Input;
    return (
        <Campo label={label}>
            <span className="prd-campo__fila">
                <Comp placeholder={placeholder} disabled={disabled} {...campo} />
                {link && /^https?:\/\//.test(campo.value) && (
                    <a className="prd-campo__ir" href={campo.value} target="_blank" rel="noreferrer" aria-label={`Abrir ${label.toLowerCase()}`}>
                        <ExternalLink size={14} aria-hidden="true" />
                    </a>
                )}
            </span>
        </Campo>
    );
}

/** Pone los criterios del creativo con el documento entero (una clave sacada no vuelve con la fusión). */
const ponerCriterios = (c, critId, valor) => {
    const crits = { ...(c.criterios || {}) };
    if (valor == null || (Array.isArray(valor) && !valor.length) || valor === '') delete crits[critId];
    else crits[critId] = valor;
    const { id, ...resto } = c;
    guardar('creativos', id, { ...resto, criterios: crits });
};

/** El costado del editor: criterios, versiones, editor, referencia, entrega y notas. */
export default function PanelLateral({ c, datos, soloLectura }) {
    const crits = useMemo(() => criteriosDe(datos.criterios).filter((k) => !k.soloAd), [datos.criterios]);
    const editores = useMemo(() => [...new Set(lista(datos.creativos).map((x) => (x.editor || '').trim()).filter(Boolean))].sort(), [datos.creativos]);
    const version = crits.find((k) => k.id === 'version');
    const otros = crits.filter((k) => k.id !== 'version' && k.valores.length);

    return (
        <aside className="prd-panel">
            <Campo label="Editor">
                <Select value={c.editor || ''} disabled={soloLectura} placeholder="Sin editor"
                    options={[{ value: '', label: 'Sin editor' }, ...editores.map((e) => ({ value: e, label: e })),
                        ...(c.editor && !editores.includes(c.editor) ? [{ value: c.editor, label: c.editor }] : [])]}
                    onChange={(v) => ponerCampos(c.id, { editor: v || null })} />
            </Campo>
            {!soloLectura && (
                <Campo label="Editor nuevo">
                    <Input placeholder="Escribí un nombre y Enter" onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                        onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v) { ponerCampos(c.id, { editor: v }); e.currentTarget.value = ''; } }} />
                </Campo>
            )}
            {version && (
                <Campo label="Versiones">
                    <Select multiple value={c.versiones || []} disabled={soloLectura} placeholder="Una sola"
                        options={version.valores.map((v) => ({ value: v.id, label: v.label, meta: v.grupo === 'edicion' ? 'Edición' : 'Grabación' }))}
                        onChange={(v) => ponerCampos(c.id, { versiones: v })} />
                </Campo>
            )}
            {otros.map((k) => (
                <Campo key={k.id} label={k.nombre}>
                    <Select multiple={k.varios} disabled={soloLectura} placeholder="—"
                        value={k.varios ? valoresDe(c, k.id) : (valoresDe(c, k.id)[0] || '')}
                        options={[...(k.varios ? [] : [{ value: '', label: '—' }]), ...k.valores.map((v) => ({ value: v.id, label: v.label, iconColor: k.color }))]}
                        onChange={(v) => ponerCriterios(c, k.id, v)} />
                </Campo>
            ))}
            <Texto label="Referencia" placeholder="Link de la idea" valor={c.referencia} link disabled={soloLectura}
                onGuardar={(v) => ponerCampos(c.id, { referencia: v })} />
            <Texto label="Material (carpeta de Drive)" placeholder="Link de la carpeta" valor={c.entrega} link disabled={soloLectura}
                onGuardar={(v) => ponerCampos(c.id, { entrega: v })} />
            <Texto label="Notas" area placeholder="Lo que haga falta saber" valor={c.notas} disabled={soloLectura}
                onGuardar={(v) => ponerCampos(c.id, { notas: v })} />
        </aside>
    );
}
