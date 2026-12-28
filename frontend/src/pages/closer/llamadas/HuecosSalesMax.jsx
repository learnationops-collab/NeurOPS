// Los horarios disponibles sin llamada, en el calendario (ADR-W694): cada uno es un evento «Sales Maximization» que abre el
// checklist de ese día. No se guardan: al entrar una agenda, el hueco se achica solo. El que está pasando late; en el que
// sigue se ven las tareas que faltan, y en el último que ya empezó, el tiempo que se le dedicó al día.
import { ListChecks, Timer } from 'lucide-react';
import { CalendarEvent, calendarY } from '../../../components/standard';
import { Icono, TITULO, duracion, hora } from '../../../salesMax/colas';

const pad = (n) => String(n).padStart(2, '0');
const isoDe = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** {día: [{inicio, fin, a, b}]}, con `a` y `b` en minutos del día. Un hueco que cruza la medianoche va en los dos días. */
export function huecosPorDia(bloques) {
    const dias = {};
    bloques.forEach(({ inicio, fin }) => {
        for (let t = inicio; t < fin;) {
            const d = new Date(t), manana = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(), hasta = Math.min(fin, manana);
            const a = d.getHours() * 60 + d.getMinutes();
            (dias[isoDe(d)] ||= []).push({ inicio: t, fin: hasta, a, b: a + Math.round((hasta - t) / 60000) });
            t = hasta;
        }
    });
    Object.values(dias).forEach((l) => l.sort((x, y) => x.a - y.a));
    return dias;
}

/** `info`: {pendientes, segundos} del día. `quien`: el nombre si no es uno mismo. */
export default function HuecosDelDia({ huecos, info, ahora, desde, hasta, alto, quien, onAbrir }) {
    const proximo = huecos.findIndex((h) => h.fin > ahora), ultimo = huecos.findLastIndex((h) => h.inicio <= ahora);
    return huecos.map((h, i) => {
        const a = Math.max(h.a, desde * 60), b = Math.min(h.b, hasta * 60);
        if (b <= a) return null;
        const va = h.inicio <= ahora && ahora < h.fin, altura = (b - a) / 60 * alto - 3;
        const tareas = i === proximo ? info?.pendientes : 0, tiempo = i === ultimo ? info?.segundos : 0;
        const rango = `${hora(h.inicio)} a ${hora(h.fin)}`;
        return (
            <button key={h.inicio} type="button" className="ll-hueco-b" onClick={onAbrir} disabled={!onAbrir}
                aria-label={[`${TITULO}${quien ? ` de ${quien}` : ''}, ${rango}`, tareas ? `${tareas} tareas` : null].filter(Boolean).join(', ')}>
                <CalendarEvent className={'cv-ev ll-hueco' + (va ? ' ll-hueco--va' : h.fin <= ahora ? ' ll-hueco--paso' : '')} top={calendarY(a, desde, alto) + 1} height={altura} style={{ '--h': altura + 'px' }}
                    icon={<Icono size={14} aria-hidden="true" />} title={TITULO} tooltip={`${TITULO}|${rango}`}
                    line={tareas || tiempo ? (
                        <span className="ll-hueco-c num">
                            {tareas > 0 && <i><ListChecks size={12} aria-hidden="true" />{tareas}</i>}
                            {tiempo > 0 && <i><Timer size={12} aria-hidden="true" />{duracion(tiempo)}</i>}
                        </span>
                    ) : null}
                    time={rango} />
            </button>
        );
    });
}
