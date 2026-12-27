// Editar el calendario del grupo de un taller: cuándo (días antes o después del taller y hora de Brasil), a qué
// grupo y el texto. «Guardar como estándar» deja estos mensajes para cada taller nuevo.
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, Input, LinkButton, Select, TextArea, toast } from '../../../components/standard';
import { GRUPOS } from './useMensajes';
import { mensajeDe } from './useWorkshopDari';

export const DIAS = Array.from({ length: 15 }, (_, i) => i - 10).map((d) => ({
    value: d,
    label: d === 0 ? 'El día del taller' : d === -1 ? 'El día anterior' : d === 1 ? 'El día siguiente'
        : d < 0 ? `${-d} días antes` : `${d} días después`,
}));

export default function EditarMensajes({ mensajes, guardar, estandar, onListo }) {
    const [filas, setFilas] = useState(() => mensajes.map((m) => ({ ...m })));
    const [ocupado, setOcupado] = useState(false);
    const cambiar = (i, k, v) => setFilas(filas.map((f, j) => (j === i ? { ...f, [k]: v } : f)));
    const sumar = () => setFilas([...filas, { id: null, dias: 0, hora: '10:00', grupo: 'ambos', titulo: '', texto: '' }]);
    const enviar = () => {
        setOcupado(true);
        guardar(filas).then(() => { toast('Mensajes guardados', 'success'); onListo(); })
            .catch((e) => toast(mensajeDe(e, 'No se pudieron guardar'), 'error'))
            .finally(() => setOcupado(false));
    };
    // Primero se guarda lo que está en pantalla: el estándar se copia de lo guardado.
    const comoEstandar = () => {
        setOcupado(true);
        guardar(filas).then(estandar)
            .then((r) => { toast(`Cada taller nuevo arranca con estos ${r.mensajes} mensajes`, 'success'); onListo(); })
            .catch((e) => toast(mensajeDe(e, 'No se pudo guardar el estándar'), 'error'))
            .finally(() => setOcupado(false));
    };
    return (
        <div className="wd-col">
            <span className="wd-s">Podés usar {'{fecha}'}, {'{horas}'} (la de cada país), {'{hora}'}, {'{meet}'} y {'{grupo}'} (el link del grupo del mensaje): se completan al copiar. Las horas son las de Brasil.</span>
            {filas.map((f, i) => (
                <div key={f.id || `n${i}`} className="wd-editar">
                    <div className="wd-fila">
                        <Select size="sm" label="Día" value={f.dias} options={DIAS} onChange={(v) => cambiar(i, 'dias', Number(v))} />
                        <Input type="time" aria-label="Hora de Brasil" value={f.hora} onChange={(e) => cambiar(i, 'hora', e.target.value)} />
                        <Select size="sm" label="Grupo" value={f.grupo} options={GRUPOS} onChange={(v) => cambiar(i, 'grupo', v)} />
                        <Input className="wd-titulo" placeholder="Título" maxLength={80} value={f.titulo} onChange={(e) => cambiar(i, 'titulo', e.target.value)} />
                        <IconButton size="sm" danger label="Quitar mensaje" icon={<Trash2 />} onClick={() => setFilas(filas.filter((_, j) => j !== i))} />
                    </div>
                    <TextArea value={f.texto} placeholder="El texto que se pega en el grupo" onChange={(e) => cambiar(i, 'texto', e.target.value)} />
                </div>
            ))}
            <LinkButton icon={<Plus />} onClick={sumar}>Mensaje</LinkButton>
            <div className="wd-fila wd-fila--fin">
                <Button variant="ghost" onClick={onListo}>Cancelar</Button>
                <Button onClick={comoEstandar} disabled={ocupado}>Guardar como estándar</Button>
                <Button variant="primary" onClick={enviar} disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</Button>
            </div>
        </div>
    );
}
