// Arriba de «En vivo»: qué parte del pico agendó, cuántos llegaron al pitch y cuántos se quedaron, contra otra clase a elección.
import { useState } from 'react';
import { CalendarPlus, Check, ChevronDown, LogOut, Users, Video } from 'lucide-react';
import { Boton, Ico, Menu, plural } from '../piezas';
import { diaCorto } from '../datos/useWorkshopDari';
import { enMinuto } from '../datos/useSala';

export const dia = (f) => diaCorto(f).replace(/[,.]/g, '');
const pct = (a, b) => (b > 0 && a != null ? Math.round((a / b) * 100) : null);

/** Las cuentas de la clase que se mira, con las de la otra al lado. */
function cuentasDe(d) {
    const vivo = d.minuto != null;
    const { anterior: ant } = d;
    const { inicio, fin } = d.pitch;
    const pico = Math.max(d.pico || 0, ...d.curva.map(([, n]) => n));
    const ahora = d.curva.length ? d.curva[d.curva.length - 1][1] : 0;
    const quedan = fin ? fin.n : vivo ? ahora : null;
    return { vivo, ant, pico, ahora, n: d.agendas.length, inicio, fin, quedan, agendo: pct(d.agendas.length, pico), agendoAntes: ant && pct(ant.agendas, ant.pico), cuando: ant && dia(ant.fecha) };
}

function cifrasDe(d, c) {
    const { vivo, ant, pico, ahora, inicio, fin, quedan, cuando } = c;
    const contra = (n, sufijo = '%') => (ant ? (n == null ? `sin marcar el ${cuando}` : `${n}${sufijo} el ${cuando}`) : '');
    const mismaAltura = vivo && ant ? enMinuto(ant.curva, d.minuto) : null;
    const llegaron = pct(inicio?.n, pico);
    const siguen = pct(quedan, inicio?.n);
    return [
        vivo ? ['sala', Users, ahora, `en la sala, pico de ${pico}`, mismaAltura == null ? '' : `${mismaAltura} el ${cuando} a esta altura`]
            : ['sala', Users, pico, `de pico, pasaron ${d.gente.length}`, contra(ant?.pico, '')],
        inicio ? ['pitch', Video, `${llegaron ?? 0}%`, `llegó al pitch, ${plural(inicio.n, 'persona')}`, contra(pct(ant?.pitch?.n, ant?.pico))]
            : ['pitch', Video, null, vivo ? 'El pitch no empezó' : 'El pitch no se marcó', ''],
        inicio && siguen != null && ['fin', LogOut, `${siguen}%`, `${fin ? 'se quedó hasta el final' : 'sigue en el pitch'}, ${quedan}`, contra(pct(ant?.pitch_fin?.n, ant?.pitch?.n), fin ? '%' : '% al final')],
        ['agendo', CalendarPlus, `${c.agendo ?? 0}%`, `agendó, ${plural(c.n, 'persona')}`, contra(c.agendoAntes)],
    ].filter(Boolean);
}

function fraseDe(d, { vivo, pico, n, agendo }) {
    if (!pico || (vivo && d.minuto < 0)) return vivo ? 'La sala se está llenando' : 'No quedó registrado quién vino';
    if (!n) return vivo ? 'Todavía no agendó nadie' : 'No agendó nadie';
    if (vivo) return `${n === 1 ? 'Va 1 agenda' : `Van ${n} agendas`}, el ${agendo}% del pico`;
    return `Agendó el ${agendo}% del pico: ${n} de ${pico}`;
}

function Comparar({ d, onComparar }) {
    const [abierto, setAbierto] = useState(false);
    const lista = d.comparables || [];
    if (!d.anterior || lista.length < 2) return null;
    return (
        <div className="cam">
            <Boton aria-expanded={abierto} aria-haspopup="true" onClick={() => setAbierto(!abierto)}>Comparar con {dia(d.anterior.fecha)}<Ico de={ChevronDown} s /></Boton>
            <Menu abierto={abierto} onCerrar={() => setAbierto(false)} className="mn mn--d" etiqueta="Con qué clase comparar">
                <p className="nt k-cmt">Qué parte del pico agendó</p>
                {lista.map((c) => {
                    const p = pct(c.agendas, c.pico);
                    return (
                        <button key={c.id} type="button" className="k-cmp" aria-pressed={c.id === d.anterior.id} onClick={() => { setAbierto(false); onComparar(c.id); }}>
                            <Ico de={c.id === d.anterior.id ? Check : Video} s /><b>{dia(c.fecha)}</b>
                            <span><small className="t2">{c.agendas} de {c.pico ?? 'sin dato'}</small><i style={{ width: `${Math.min(100, p || 0)}%` }} /></span><b>{p == null ? '' : `${p}%`}</b>
                        </button>
                    );
                })}
            </Menu>
        </div>
    );
}

export default function Resultado({ datos: d, onComparar }) {
    const c = cuentasDe(d);
    return (
        <>
            <div className="viv-f">
                <h2>{fraseDe(d, c)}</h2>
                <p className="t2 sm">{!c.ant ? 'Desde la próxima clase, acá se compara' : c.agendoAntes == null ? `Del ${c.cuando} no hay pico registrado` : `La clase del ${c.cuando} ${c.vivo ? 'terminó en' : 'fue'} ${c.agendoAntes}%: ${c.ant.agendas} de ${c.ant.pico}`}</p>
            </div>
            <Comparar d={d} onComparar={onComparar} />
            <div className="viv-n">
                {cifrasDe(d, c).map(([k, Icono, n, t, x]) => <p key={k} className={`f cif${k === 'agendo' ? ' ok' : ''}`}><Ico de={Icono} className="t2" />{n != null && <b className="big">{n}</b>}<span className="t2 sm">{t}{x && <><br />{x}</>}</span></p>)}
            </div>
        </>
    );
}
