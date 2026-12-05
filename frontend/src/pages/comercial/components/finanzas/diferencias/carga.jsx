import { useRef, useState } from 'react';
import { AlertTriangle, FileUp, X } from 'lucide-react';
import { PASARELAS } from './modelo';

/** El campo de archivos, escondido: lo abre un botón o la zona de arrastre. */
export const useElegirArchivos = (onArchivos) => {
    const input = useRef(null);
    const campo = (
        <input ref={input} type="file" accept=".csv,text/csv" multiple hidden aria-label="Archivos CSV"
            onChange={(e) => {
                const archivos = [...(e.target.files || [])];
                e.target.value = '';
                if (archivos.length) onArchivos(archivos);
            }} />
    );
    return [campo, () => input.current?.click()];
};

/** Sin ningún CSV en el período: la zona donde soltarlos. */
export const ZonaDeCarga = ({ onArchivos, subiendo }) => {
    const [encima, setEncima] = useState(false);
    const [campo, elegir] = useElegirArchivos(onArchivos);
    return (
        <div className={`fz-dif-zona${encima ? ' fz-dif-zona--encima' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setEncima(true); }}
            onDragLeave={() => setEncima(false)}
            onDrop={(e) => {
                e.preventDefault();
                setEncima(false);
                const archivos = [...(e.dataTransfer?.files || [])];
                if (archivos.length) onArchivos(archivos);
            }}>
            <span className="vacio-icono"><FileUp size={24} /></span>
            <p className="t-sm">Subí los CSV de Stripe y Hotmart del período para ver qué no cierra.</p>
            <p className="t-cap mut">Se reconoce solo de cuál es cada uno. Se pueden soltar acá.</p>
            <button type="button" className="btn btn--cta btn--sm" onClick={elegir} disabled={subiendo}>
                <FileUp /> {subiendo ? 'Subiendo…' : 'Elegir archivos'}
            </button>
            {campo}
        </div>
    );
};

/** Los archivos que no dicen de qué pasarela son: se elige y se vuelven a subir. */
export const ElegirPasarela = ({ archivos, onElegir, onDescartar }) => archivos.map((archivo) => (
    <div key={archivo.name} className="fz-dif-elegir" role="group" aria-label={`Pasarela de ${archivo.name}`}>
        <AlertTriangle aria-hidden="true" />
        <span className="fz-dif-elegir-txt">No se reconoce de qué pasarela es <b>{archivo.name}</b>.</span>
        {Object.entries(PASARELAS).map(([clave, label]) => (
            <button key={clave} type="button" className="btn btn--linea btn--sm" onClick={() => onElegir(archivo, clave)}>
                Es de {label}
            </button>
        ))}
        <button type="button" className="ibtn ibtn--sm" aria-label={`Descartar ${archivo.name}`} onClick={() => onDescartar(archivo)}>
            <X />
        </button>
    </div>
));
