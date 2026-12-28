// Lo que se repite en Broadcasts (ADR-W688): los pasos de arriba, el estado, la línea de un flujo y cómo se ve una plantilla.
import { Fragment } from 'react';
import { Check, ChevronDown, ChevronLeft } from 'lucide-react';
import { sumarDias } from '../datos/useMensajes';
import { Boton, Grupo, Ico, TextoWa } from '../piezas';
import { useWk } from '../contexto';
import { EJE, ESTADO_PLANTILLA, alDia, comoSeVe, dia, diaHora, enLinea, momento } from './revisar';

/** Los pasos de un editor: [[nombre, si ya está]]. */
export function Pasos({ lista, actual, ir }) {
    return (
        <nav className="pas" aria-label="Pasos">
            {lista.map(([texto, listo], i) => (
                <Fragment key={texto}>
                    {i > 0 && <i className="ra" />}
                    <button type="button" className={listo && i !== actual ? 'ya' : ''} aria-current={i === actual ? 'step' : undefined} onClick={() => ir(i)}>
                        <span className="bo">{listo && i !== actual ? <Ico de={Check} s /> : i + 1}</span><span className="pas-t">{texto}</span>
                    </button>
                </Fragment>
            ))}
        </nav>
    );
}

/** [texto, ícono, color], como los dan `estadoDe` y `ESTADO_PLANTILLA`. */
export const Estado = ({ de: [texto, Icono, color], children }) => <span className={`et ${color}`}><Ico de={Icono} s />{children || texto}</span>;

/** Los mensajes de un flujo en los días que rodean a la clase. */
export function Linea({ f, clase }) {
    return (
        <div className="lt" aria-hidden="true">
            {EJE.map((d) => <span key={d} className="ej" style={{ left: enLinea(alDia(sumarDias(clase.fecha, d), '12:00'), clase) }}>{dia(sumarDias(clase.fecha, d)).split('/')[0]}</span>)}
            <i className="cl" style={{ left: enLinea(clase.ini, clase) }} />
            {f.pasos.map((p) => <i key={p.id} className={p.ya ? 'ya' : p.on ? 'on' : ''} style={{ left: enLinea(momento(p, clase), clase) }} data-tip={`${p.n}|${diaHora(momento(p, clase))}`} />)}
        </div>
    );
}

/** El texto de una plantilla con sus ejemplos puestos. */
export const conEjemplos = (f) => (f.tx || '').replace(/\{\{(\d+)\}\}/g, (todo, n) => (f.ej?.[n - 1] || '').trim() || (n === '1' ? 'Laura' : todo));

/** Una plantilla en su tarjeta: nombre, estado, el mensaje y sus botones. `children`: el pie. */
export function TarjetaPlantilla({ f, className = '', children, ...resto }) {
    return (
        <button type="button" className={`cp${className ? ` ${className}` : ''}`} {...resto}>
            <span className="f"><b className="el k-nom">{f.n || 'Sin nombre'}</b><Estado de={ESTADO_PLANTILLA[f.st]} /></span>
            <span className="k-ver">
                <span className="gl in">{f.tx ? <TextoWa texto={conEjemplos(f)} /> : 'Sin texto todavía'}</span>
                {f.bt.length > 0 && <span className="wbt">{f.bt.map((b, i) => <span key={i}>{b.t || 'Botón sin texto'}</span>)}</span>}
            </span>
            {children}
        </button>
    );
}

export const TarjetaNueva = ({ Icono, texto, className = '', ...resto }) => (
    <button type="button" className={`cp nu ${className}`} {...resto}>{className ? <><Ico de={Icono} className="mg" /><b>{texto}</b></> : <span><Ico de={Icono} className="mg" /><b>{texto}</b></span>}</button>
);

/** Un renglón que se abre: título, lo que tiene adentro en pocas palabras y su contenido. */
export function Plegable({ Icono, titulo, resumen, abierto, children }) {
    return (
        <details open={abierto || undefined}>
            <summary className="su"><Ico de={Icono} s /><span><b>{titulo}</b><small className="el">{resumen}</small></span><Ico de={ChevronDown} s /></summary>
            <div className="k-ple">{children}</div>
        </details>
    );
}

/** Segundos de espera: «Contesta a los [3] segundos». */
export const Segundos = ({ antes, despues = 'segundos', valor, onCambio }) => (
    <label className="f k-seg">{antes}<input type="number" min="0" max="3600" value={valor || 0} onChange={(e) => onCambio(Math.max(0, Math.min(3600, Math.round(Number(e.target.value)) || 0)))} />{despues}</label>
);

/** Minutos, horas o días. */
export const UNIDADES = [[1, 'min'], [60, 'h'], [1440, 'días']];
export const unidadDe = (m) => { const n = Math.abs(m); return n && n % 1440 === 0 ? 1440 : n && n % 60 === 0 ? 60 : 1; };
export const Unidad = ({ valor, onCambio }) => <Grupo lleno nombre="Unidad" ops={UNIDADES} valor={valor} onCambio={onCambio} />;

export const Volver = ({ a, onClick, tono }) => <Boton Icono={ChevronLeft} tono={tono} etiqueta={a} onClick={onClick} />;

/** Lo que dice un mensaje con los datos de la clase, como en WhatsApp. */
export function Globo({ texto, variables, hora, children }) {
    return <p className="gl in">{children}<TextoWa texto={comoSeVe(texto, variables)} />{hora && <time>{hora}</time>}</p>;
}
export const useVariables = () => useWk().flujos.variables;
