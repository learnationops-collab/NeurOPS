import { ArrowDown, ArrowUp, Play, Trash2 } from 'lucide-react';
import { IconButton, Input, Select, TextArea } from '../components/standard';

// Un paso de la guía en el editor: lo que se ve, lo que dice la voz y dónde se para en la pantalla. Con práctica
// (`esperas`, las acciones del escenario), también qué lo hace avanzar.
export default function EditorPaso({ paso, n, total, esperas, onChange, onMover, onBorrar, onProbar }) {
    const campo = (k) => ({ value: paso[k] || '', onChange: (e) => onChange({ ...paso, [k]: e.target.value }) });
    return (
        <div className="guia-ed-paso">
            <div className="guia-ed-paso-top">
                <span className="guia-ed-n">{n + 1}</span>
                <Input placeholder={esperas ? 'Misión (agrupa pasos: «Escribirle desde Work»)' : 'Sección (agrupa pasos: «Reportar una llamada»)'} {...campo('sec')} />
                <IconButton icon={<Play size={14} />} label="Probar desde este paso" size="sm" onClick={onProbar} />
                <IconButton icon={<ArrowUp size={14} />} label="Subir" size="sm" disabled={n === 0} onClick={() => onMover(-1)} />
                <IconButton icon={<ArrowDown size={14} />} label="Bajar" size="sm" disabled={n === total - 1} onClick={() => onMover(1)} />
                <IconButton icon={<Trash2 size={14} />} label="Borrar el paso" size="sm" danger onClick={onBorrar} />
            </div>
            <Input placeholder="Título corto" {...campo('titulo')} />
            <TextArea placeholder="Lo que dice la voz: una o dos oraciones, como se diría en voz alta." {...campo('voz')} />
            <div className="guia-ed-pantalla">
                <label>Pantalla<Input placeholder="/closer/deck?step=calls (opcional)" {...campo('ruta')} /></label>
                <label>Si no está, tocar<Input placeholder="Dashboard (opcional)" {...campo('abrir')} /></label>
                <label>Resaltar<Input placeholder="Texto del botón o data-guia" {...campo('objetivo')} /></label>
            </div>
            {esperas && (
                <div className="guia-ed-espera">
                    <span>Avanza cuando</span>
                    <Select size="sm" label="Avanza cuando" value={paso.espera || ''} onChange={(v) => onChange({ ...paso, espera: v })}
                        options={[{ value: '', label: 'Termina la voz' }, { value: 'toca', label: 'Toca lo resaltado' }, ...esperas.map(({ value, label }) => ({ value, label }))]} />
                </div>
            )}
        </div>
    );
}
