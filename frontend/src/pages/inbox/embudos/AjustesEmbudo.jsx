// Crear o ajustar un embudo (ADR-W204): nombre, para qué es, sus etapas y macroetapas (`EstructuraEmbudo`,
// ADR-W307: Conversión suma etapas entre las del setting) y las variables que completan los seguimientos
// automáticos ({workshop_fecha}, {workshop_link}…).
import { useState } from 'react';
import { Filter, Trash2 } from 'lucide-react';
import { Button, IconButton, Input, LinkButton, Modal, ModalHeader, TextArea, toast } from '../../../components/standard';
import { inboxApi } from '../api';
import { fijarFasesConversion } from '../conversaciones/fasesSetting';
import EstructuraEmbudo, { aItems, desdeItems } from './EstructuraEmbudo';

function Variables({ filas, onCambiar }) {
    const set = onCambiar;
    return (
        <div className="gu-campo">
            <h3>Variables de los seguimientos</h3>
            {filas.map(([k, v], i) => (
                <div key={i} className="em-aj-var">
                    <Input value={k} onChange={(e) => set(filas.map((f, j) => (j === i ? [e.target.value, f[1]] : f)))} placeholder="nombre_variable" aria-label="Nombre de la variable" />
                    <Input value={v} onChange={(e) => set(filas.map((f, j) => (j === i ? [f[0], e.target.value] : f)))} placeholder="Valor" aria-label="Valor" />
                    <IconButton size="xs" label="Quitar la variable" icon={<Trash2 size={13} />} onClick={() => set(filas.filter((_, j) => j !== i))} />
                </div>
            ))}
            <LinkButton onClick={() => set([...filas, ['', '']])}>Agregar variable</LinkButton>
            <p className="t-cap mut">En el texto o el link de un seguimiento automático, <b>{'{variable}'}</b> se reemplaza por su valor.
                <b>{'{workshop_fecha}'}</b> y <b>{'{workshop_link}'}</b> salen solas del próximo taller de Workshop › Próximos talleres
                (su fecha y su grupo de WhatsApp): lo que se cargue acá con esos nombres no se usa mientras haya un taller por delante.</p>
        </div>
    );
}

export default function AjustesEmbudo({ embudo, onCerrar, onGuardado }) {
    const nuevo = !embudo;
    const [nombre, setNombre] = useState(embudo?.nombre || '');
    const [descripcion, setDescripcion] = useState(embudo?.descripcion || '');
    const [items, setItems] = useState(() => aItems(embudo));
    const [variables, setVariables] = useState(() => Object.entries(embudo?.variables || {}));
    const [guardando, setGuardando] = useState(false);
    const guardar = async () => {
        setGuardando(true);
        try {
            const vars = Object.fromEntries(variables.filter(([k]) => k.trim()));
            const { fases, grupos } = desdeItems(items, embudo?.conversion);
            const cuerpo = { nombre, descripcion, variables: vars, fases, ...(nuevo ? {} : { grupos }) };
            const r = nuevo ? await inboxApi.crearEmbudo(cuerpo) : await inboxApi.guardarEmbudo(embudo.id, cuerpo);
            if (r.conversion) fijarFasesConversion(r.fases);
            toast(nuevo ? `Embudo ${r.nombre} creado` : 'Embudo guardado');
            onGuardado(r);
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo guardar', 'error');
            setGuardando(false);
        }
    };
    return (
        <Modal onClose={onCerrar} className="gu-modal gu-modal--ancho" labelledBy="em-aj-t">
            <ModalHeader icon={<Filter size={18} />} titleId="em-aj-t" title={nuevo ? 'Nuevo embudo' : `Ajustes · ${embudo.nombre}`}
                subtitle={nuevo ? 'Por ejemplo, un lead magnet: entrega, consumo y el puente a Conversión.' : null} onClose={onCerrar} />
            <div className="gu-modal-cuerpo">
                <div className="gu-campo"><h3>Nombre</h3><Input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} aria-label="Nombre del embudo" /></div>
                <div className="gu-campo"><h3>Para qué es</h3><TextArea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={400} aria-label="Descripción" /></div>
                <EstructuraEmbudo items={items} conversion={Boolean(embudo?.conversion)} conGrupos={!nuevo} onCambiar={setItems} />
                <Variables filas={variables} onCambiar={setVariables} />
                <div className="gu-modal-pie">
                    <Button onClick={onCerrar}>Cancelar</Button>
                    <Button variant="primary" onClick={guardar} disabled={guardando || !nombre.trim() || items.some((i) => !String(i.nombre || '').trim())}>{nuevo ? 'Crear embudo' : 'Guardar'}</Button>
                </div>
            </div>
        </Modal>
    );
}
