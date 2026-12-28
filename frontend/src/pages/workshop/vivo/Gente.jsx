// Quién estuvo y cuándo: una barra por persona sobre el mismo eje que la curva. Al tocarla, su detalle aparece al costado.
import { useMemo } from 'react';
import { HelpCircle } from 'lucide-react';
import { Boton, Grupo } from '../piezas';
import { DESDE, adentro, enMinutos, estaba, finDelEje, minutosDe, pct } from '../datos/useSala';

export const enPitch = (p, datos) => !!datos.pitch.inicio && estaba(p, datos.pitch.inicio.minuto);

/** Con la sala abierta, además quién está y quién se fue; con el pitch marcado, a quién escribirle. */
function filtrosDe(datos) {
    const vivo = datos.minuto != null;
    return [
        ['todos', 'Todos', () => true], ...(vivo ? [['sala', 'En la sala', adentro], ['fue', 'Se fueron', (p) => !adentro(p)]] : []),
        ['volvio', 'Repitientes', (p) => p.veces > 1], ...(datos.pitch.inicio ? [['pitch', 'En pitch', (p) => enPitch(p, datos)], ['falta', 'Sin agendar', (p) => enPitch(p, datos) && !p.agenda]] : []),
        ['agendo', 'Agendaron', (p) => !!p.agenda],
    ];
}

function Barra({ p, datos, fin }) {
    const { pitch, minuto, taller, hasta } = datos;
    const a = pitch.inicio?.minuto;
    const agendo = p.agenda?.agendo_at && (Date.parse(p.agenda.agendo_at) - Date.parse(taller.inicio_at)) / 60000;
    const ancho = (x, y) => `${Math.max(0.3, pct(y, fin) - pct(x, fin))}%`;
    return (
        <span className="ba" aria-hidden="true">
            {a != null && <i className="ba-p" style={{ left: `${pct(a, fin)}%`, width: ancho(a, pitch.fin?.minuto ?? minuto ?? hasta) }} />}
            {p.tramos.map(([x, y]) => <i key={x} className={`ba-t${enPitch(p, datos) && !p.agenda ? ' ba-t--mg' : ''}`} style={{ left: `${pct(x, fin)}%`, width: ancho(x, y ?? hasta) }} />)}
            {agendo != null && agendo >= DESDE && agendo <= fin && <i className="ba-g" style={{ left: `${pct(agendo, fin)}%` }} />}
        </span>
    );
}

export default function Gente({ datos, filtro, setFiltro, q, setQ, elegida, onElegir }) {
    const fin = finDelEje(datos);
    const filtros = filtrosDe(datos);
    const [clave, , sirve] = filtros.find(([k]) => k === filtro) || filtros[0];
    const texto = q.trim().toLowerCase();
    // Al buscar se busca en todos, no solo en el filtro.
    const lista = useMemo(() => datos.gente.filter((p) => (texto ? p.nombre.toLowerCase().includes(texto) : sirve(p)))
        .sort((a, b) => (clave === 'pitch' ? !!a.agenda - !!b.agenda : 0) || (clave === 'falta' ? minutosDe(b, datos.hasta) - minutosDe(a, datos.hasta) : 0) || a.tramos[0][0] - b.tramos[0][0]),
    [datos, clave, texto]); // eslint-disable-line react-hooks/exhaustive-deps -- `sirve` sale de `datos` y `clave`
    return (
        <>
            <div className="f fw gen-f">
                <Grupo ops={filtros.map(([k, t, de]) => [k, <span key={k}>{t}</span>, datos.gente.filter(de).length])} valor={texto ? null : clave} onCambio={(k) => { setQ(''); setFiltro(k); }} nombre="A quiénes ver" />
                <input type="search" aria-label="Buscar por nombre" placeholder="Buscar…" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
                {!datos.exacta && <Boton tono="g" Icono={HelpCircle} aria-label="Las salidas exactas aparecen unas tres horas después" data-tip="Todavía no es exacto|A quien sale y vuelve se lo ve de corrido. Las salidas exactas aparecen unas tres horas después del inicio." />}
            </div>
            <div className="sc gen-l">
                <div className="lp">
                    {lista.map((p) => (
                        <button key={p.clave} type="button" className="ge" aria-expanded={elegida === p.clave} onClick={() => onElegir(elegida === p.clave ? null : p.clave)}>
                            <span className="f"><span className="el fuerte">{p.nombre}</span>{p.veces > 1 && <span className="t2 sm">{p.veces}.ª</span>}</span>
                            <Barra p={p} datos={datos} fin={fin} />
                            <span className="t2 sm">{enMinutos(minutosDe(p, datos.hasta))}</span>
                        </button>
                    ))}
                    {!lista.length && <p className="t2 gen-n">{texto ? 'Nadie con ese nombre.' : 'Nadie en esta lista todavía.'}</p>}
                </div>
            </div>
        </>
    );
}
