// La columna izquierda de Embudos (ADR-W626): los pasos del flujo en una lista, agrupados por macroetapa, en el orden
// del camino. Reemplaza al lienzo de cajas y cables: cada fila dice qué es, cuánta gente pasa y si tiene avisos; el
// paso donde más se pierde va marcado. Lo automático de Agenda y las salidas van en sus propios grupos, al final.
import { Plus } from 'lucide-react';
import { MarcaAvisos } from '../lienzo/Cajas';
import { porciento } from '../../estadoFlujo';
import { filasEventos } from './Eventos';
import { filasDelModelo } from './orden';

export default function ListaPasos({ modelo, grupos, sel, onElegir, flujo, palabras, problemas, agenda, eventos, onAgregarEtapa }) {
    const metricas = flujo?.metricas?.nodos;
    const bloques = filasDelModelo({ modelo, grupos, metricas, palabras, entradas: flujo?.metricas?.entradas, problemas, agenda });
    // Los eventos especiales van al final: no son pasos del camino (ADR-W630).
    if (eventos) bloques.push({ id: '_eventos', nombre: 'Fuera del camino', detalle: 'En cualquier paso', filas: filasEventos(eventos) });
    return (
        <nav className="ps-lista" aria-label="Pasos del flujo">
            {bloques.map((b) => (
                <div key={b.id} className="ps-grupo">
                    <div className="ps-grupo-cab"><span>{b.nombre}</span>{b.detalle && <small>{b.detalle}</small>}</div>
                    {b.filas.map((f) => {
                        const Icono = f.icono;
                        return (
                            <button key={f.id} type="button" className={`ps-paso${sel === f.id ? ' ps-paso--on' : ''}${f.rama ? ' ps-paso--rama' : ''}${f.apagado ? ' ps-paso--off' : ''}`}
                                style={{ '--c': f.color }} onClick={() => onElegir(f.id)} aria-current={sel === f.id ? 'step' : undefined}>
                                <span className="ps-ico"><Icono size={15} /></span>
                                <span className="ps-txt"><b>{f.titulo}</b><small>{f.sub}</small></span>
                                <span className="ps-fin">
                                    <MarcaAvisos problemas={f.problemas} />
                                    {f.caida != null && (
                                        <span className={`ps-caida${f.peor ? ' ps-caida--peor' : ''}`} data-tip={f.peor ? 'Acá se pierde más gente|De los que lo recibieron, cuántos no siguieron' : 'No siguieron'}>
                                            −{porciento(f.caida)}
                                        </span>
                                    )}
                                </span>
                            </button>
                        );
                    })}
                </div>
            ))}
            {onAgregarEtapa && <button type="button" className="ps-agregar" onClick={onAgregarEtapa}><Plus size={14} />Agregar etapa</button>}
        </nav>
    );
}
