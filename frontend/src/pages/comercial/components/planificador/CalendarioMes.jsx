import { esDeTrabajo } from './series';

const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const NOMBRES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const QUE = { paso: 'ya pasó, cuenta lo cobrado', cuenta: 'cuenta', fiesta: 'fiesta, no cuenta', domingo: 'domingo' };

/**
 * El mes en un calendario (ADR-W562): en verde los días de trabajo que entran en la proyección, rayados
 * los de fiesta, apagados los que ya pasaron (ahí cuenta lo cobrado) y los domingos. Se toca un día que
 * falta para marcarlo o desmarcarlo de fiesta. `onCambiar(lista de días)`.
 */
const CalendarioMes = ({ dias, onCambiar }) => {
    const tipoDe = (d) => {
        if (d < dias.hoyDia) return 'paso';
        if (!esDeTrabajo(dias, d)) return 'domingo';
        return dias.fiestas.includes(d) ? 'fiesta' : 'cuenta';
    };
    const marcar = (d) => onCambiar(dias.fiestas.includes(d) ? dias.fiestas.filter(x => x !== d) : [...dias.fiestas, d]);
    const hueco = (dias.primerDia + 6) % 7;
    const leyenda = [
        { tipo: 'cuenta', label: 'Cuentan', n: dias.quedan },
        { tipo: 'fiesta', label: 'De fiesta', n: dias.menos },
        { tipo: 'paso', label: 'Ya pasaron', n: dias.hoyDia - 1 },
    ];
    return (
        <div className="pl-cal">
            <div className="pl-cal-info">
                <h3 className="pl-cal-t">Días de {dias.etiqueta}</h3>
                <ul className="pl-cal-ley">
                    {leyenda.map(x => (
                        <li key={x.tipo} data-tipo={x.tipo}><i aria-hidden="true" />{x.label}<b className="num">{x.n}</b></li>
                    ))}
                </ul>
                <p className="pl-cal-nota">Tocá un día que falta para marcarlo de fiesta.</p>
            </div>
            <div className="pl-cal-grid" role="group" aria-label={`Calendario de ${dias.etiqueta}`}>
                {SEMANA.map((s, i) => <span key={`s${i}`} className="pl-cal-sem" aria-hidden="true">{s}</span>)}
                {hueco > 0 && <span style={{ gridColumn: `span ${hueco}` }} aria-hidden="true" />}
                {Array.from({ length: dias.total }, (_, i) => {
                    const d = i + 1;
                    const tipo = tipoDe(d);
                    const nombre = `${NOMBRES[new Date(dias.anio, dias.mes, d, 12).getDay()]} ${d}`;
                    const comun = { className: 'pl-cal-d num', 'data-tipo': tipo, 'data-hoy': d === dias.hoyDia ? '1' : undefined, style: { '--i': i } };
                    return tipo === 'cuenta' || tipo === 'fiesta' ? (
                        <button key={d} type="button" {...comun} aria-pressed={tipo === 'fiesta'} onClick={() => marcar(d)}
                            aria-label={`${nombre}: ${QUE[tipo]}`} title={tipo === 'fiesta' ? 'Fiesta: tocá para que cuente' : 'Tocá para marcarlo de fiesta'}>
                            {d}
                        </button>
                    ) : <span key={d} {...comun} aria-label={`${nombre}: ${QUE[tipo]}`}>{d}</span>;
                })}
            </div>
        </div>
    );
};

export default CalendarioMes;
