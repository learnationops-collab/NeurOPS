// Una persona por dentro (ADR-W694): su día dibujado (o un renglón por día si el período es más largo), sus tareas y, uno por
// uno, lo que hizo con cada lead. Tocar un lead abre su ficha.
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, X } from 'lucide-react';
import { Button, IconButton, LinkButton, SkeletonPanel } from '../../../../components/standard';
import { mensajeDeError } from '../../../../components/ficha/fichaApi';
import api from '../../../../services/api';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { LineaDelDia } from '../../../../salesMax/Flowmodoro';
import { COLAS, colaDe, duracion, hora } from '../../../../salesMax/colas';
import { useBloques } from '../../../../salesMax/useBloques';

const TANDA = 12;
const pad = (n) => String(n).padStart(2, '0');
const isoDe = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const corto = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es', { weekday: 'short', day: 'numeric' }).replace(/[.,]/g, '');

/** Un renglón por día trabajado, el más nuevo arriba. */
function PorDia({ tramos }) {
    const dias = {};
    tramos.forEach((t) => { const d = (dias[isoDe(t.inicio)] ||= { total: 0, por: {} }); d.total += t.segundos; d.por[t.foco] = (d.por[t.foco] || 0) + t.segundos; });
    const lista = Object.entries(dias).sort(([a], [b]) => (a < b ? 1 : -1)), mayor = Math.max(1, ...lista.map(([, d]) => d.total));
    return (
        <ul className="sme-dias">
            {lista.map(([iso, d]) => (
                <li key={iso}><span>{corto(iso)}</span>
                    <span className="sme-barra" aria-hidden="true">{COLAS.filter((c) => d.por[c.id]).map((c) => <i key={c.id} style={{ width: (d.por[c.id] / mayor) * 100 + '%', '--c': c.c }} data-tip={`${c.label}|${duracion(d.por[c.id])}`} />)}</span>
                    <b className="num">{duracion(d.total)}</b></li>
            ))}
        </ul>
    );
}

export default function DetallePersona({ persona, fechas, unDia, version, onTarea, onCambio, onAbrirFila }) {
    const [cuantos, setCuantos] = useState(TANDA);
    const { datos, error, setDatos } = useDatosCacheados(`salesmax:equipo:persona:${persona.id}:${fechas.desde}:${fechas.hasta}`,
        (signal) => api.get(`/sales-max/equipo/${persona.id}`, { params: fechas, signal }).then((r) => r.data), { version });
    const huecos = useBloques({ desde: fechas.desde, hasta: fechas.hasta, de: persona.id, equipo: true, activo: unDia });
    if (!datos) return error ? <p className="sme-nada">No se pudo traer. Probá de nuevo en un momento.</p> : <SkeletonPanel title={false} rows={3} rowHeight={34} />;
    const { foco, hechos, tareas } = datos, usadas = COLAS.filter((c) => foco.por_foco[c.id]);
    const enTareas = (fn) => setDatos((d) => ({ ...d, tareas: fn(d.tareas) }));
    const falla = (volver) => (e) => { volver(); toast.error(mensajeDeError(e)); };
    const tildar = (t, hecha) => {
        const poner = (v) => { enTareas((l) => l.map((x) => (x.id === t.id ? { ...x, hecha: v } : x))); onCambio(v ? { hechas: 1, pendientes: -1 } : { hechas: -1, pendientes: 1 }); };
        poner(hecha);
        api.patch(`/sales-max/tareas/${t.id}`, { hecha }).catch(falla(() => poner(!hecha)));
    };
    const borrar = (t) => {
        const k = t.hecha ? 'hechas' : 'pendientes';
        enTareas((l) => l.filter((x) => x.id !== t.id)); onCambio({ [k]: -1 });
        api.delete(`/sales-max/tareas/${t.id}`).catch(falla(() => { enTareas((l) => [...l, t]); onCambio({ [k]: 1 }); }));
    };
    return (
        <div className="sme-detalle">
            <div className="sme-tiempos">
                {unDia ? <LineaDelDia bloques={huecos.bloques.map((b) => [b.inicio, b.fin])} tramos={foco.tramos} ahora={Date.now()} /> : foco.tramos.length > 0 && <PorDia tramos={foco.tramos} />}
                {usadas.length > 0 ? <ul className="sme-usos">{usadas.map((c) => <li key={c.id} style={{ '--c': c.c }}><i aria-hidden="true" />{c.label}<b className="num">{duracion(foco.por_foco[c.id])}</b></li>)}</ul>
                    : <p className="sme-nada">Sin tiempo registrado.</p>}
            </div>
            <div className="sme-col">
                <h3>Tareas<Button size="sm" icon={<Plus size={14} aria-hidden="true" />} onClick={onTarea}>Agregar</Button></h3>
                {tareas.length ? (
                    <ul className="sme-tareas">
                        {tareas.map((t) => (
                            <li key={t.id} className={t.hecha ? 'sme-hecha' : undefined}>
                                <label><input type="checkbox" className="sme-tilde" checked={t.hecha} onChange={(e) => tildar(t, e.target.checked)} /><span>{t.titulo}{!t.propia && t.por && <small>{t.por}</small>}</span></label>
                                <IconButton size="sm" label={`Borrar ${t.titulo}`} icon={<X size={14} aria-hidden="true" />} onClick={() => borrar(t)} />
                            </li>
                        ))}
                    </ul>
                ) : <p className="sme-nada">Sin tareas.</p>}
            </div>
            <div className="sme-col">
                <h3>Lo que hizo{hechos.length > 0 && <span className="num">{hechos.length}</span>}</h3>
                {hechos.length ? (
                    <ul className="sme-hechos">
                        {hechos.slice(0, cuantos).map((h, i) => {
                            const c = colaDe(h.cola);
                            return (
                                <li key={i} style={{ '--c': c.c }}>
                                    <button type="button" disabled={!h.agenda} onClick={() => onAbrirFila({ tipo: 'agenda', id: h.agenda })}>
                                        <c.Icono size={15} aria-label={c.label} /><b>{h.nombre}</b><span>{h.que}</span><time className="num">{unDia ? hora(h.t) : `${corto(isoDe(h.t))} · ${hora(h.t)}`}</time>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                ) : <p className="sme-nada">Todavía nada.</p>}
                {hechos.length > cuantos && <LinkButton onClick={() => setCuantos((n) => n + 40)}>Ver más · quedan {hechos.length - cuantos}</LinkButton>}
            </div>
        </div>
    );
}
