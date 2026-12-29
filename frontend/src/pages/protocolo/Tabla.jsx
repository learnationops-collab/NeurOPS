// La lista del protocolo, con la misma tabla de Agendas: filas tildables, encabezados que ordenan y grupos. La etapa
// se elige ahí mismo. En el teléfono cada fila se compacta; el resto se ve al abrir a la persona.
import { useState } from 'react';
import { ChevronDown, ChevronUp, CircleDashed, MessageCircle, Plus, Sparkles, StickyNote, Undo2, UserX } from 'lucide-react';
import { Avatar, Button, IconButton, Select } from '../../components/standard';
import { Bandera } from '../agendas_v2/ui/base';
import { colorDe } from '../../salesMax/colas';
import { useProceso } from './Acciones';
import { OBJECIONES, PROTOCOLOS, atrasado, cuandoToca, cuotaQueDebe, detalleDeEtapa, diaCorto, dinero, elegiblesDe, eraDe, etapaDe, fechaCorta, linkWhatsApp, objecionDe, pagoDe, paraDe, pct, resultadoDe, segmentoDe, sinTomar } from './modelo';

const TANDA = 80;
const opciones = (protocolo) => elegiblesDe(protocolo).map((id) => { const e = etapaDe(id); return { value: id, label: e.label, icon: <e.Icono size={14} style={{ color: e.color }} aria-hidden="true" /> }; });
const OPCIONES = Object.fromEntries(Object.keys(PROTOCOLOS).map((p) => [p, opciones(p)]));
// A quien ya está en seguimiento se le suma otro intento desde la misma lista.
const OTRO = { value: 'otro', label: 'Otro seguimiento', icon: <Plus size={14} style={{ color: 'var(--pt-seguimiento)' }} aria-hidden="true" /> };
const CON_OTRO = Object.fromEntries(Object.entries(OPCIONES).map(([p, l]) => [p, l.flatMap((o) => (o.value === 'seguimiento' ? [o, OTRO] : [o]))]));
const nada = <span className="pt-sin">–</span>;
const parar = (e) => e.stopPropagation();

function Tilde({ checked, mixto = false, onChange, label }) {
    return (
        <input type="checkbox" className="pt-tilde" aria-label={label} checked={checked} ref={(el) => { if (el) el.indeterminate = mixto; }}
            onClick={parar} onChange={(e) => onChange(e.target.checked)} />
    );
}

/** La etapa de la fila: tocarla abre la lista y elegir otra la mueve. «Pagó» y «Salió» las pone el sistema. */
export function Etapa({ caso, protocolo, tope, onPaso }) {
    const e = etapaDe(caso.etapa), detalle = detalleDeEtapa(caso, tope);
    const [fase, correr] = useProceso();
    const lista = (caso.etapa === 'seguimiento' ? CON_OTRO : OPCIONES)[protocolo];
    const elegir = (id) => correr((op) => onPaso(id === 'otro' ? 'seguimiento' : id, op));
    return (
        <span className={'pt-etapa' + (atrasado(caso) ? ' pt-etapa--tarde' : '')} style={{ '--c': e.color }} data-fase={fase || undefined} onClick={parar} onKeyDown={parar}>
            {lista.some((o) => o.value === caso.etapa)
                ? <Select size="sm" className="pt-etapa-sel" label={`Etapa de ${caso.nombre || 'la persona'}`} value={caso.etapa} options={lista} onChange={elegir} disabled={!!fase} />
                : <span className="pt-etapa-n"><e.Icono size={13} aria-hidden="true" />{e.label}</span>}
            {detalle && <small className="num">{detalle}</small>}
        </span>
    );
}

/** Qué pasó en la última call y cuándo fue. */
export function UltimaCall({ caso }) {
    const r = resultadoDe(caso);
    if (!r) return caso.fecha ? <span className="num">{fechaCorta(caso.fecha)}</span> : nada;
    return <span className="ag-estado" style={{ '--c': r.c }}><i><r.Icono size={13} aria-hidden="true" /></i><span>{r.label}<em className="num">{fechaCorta(caso.fecha)}</em></span></span>;
}

// La de la IA solo está en la lista de quien la tiene: elegir la de al lado la confirma o la corrige.
const TIPOS = [...OBJECIONES.map((o) => ({ value: o.id, label: o.label, short: o.de && <span className="pt-obj-ia">{o.corto}<Sparkles size={11} aria-label="IA" /></span>, icon: <o.Icono size={14} style={{ color: o.c }} aria-hidden="true" /> })),
    { value: '', label: 'Sin clasificar', short: 'Marcar', icon: <CircleDashed size={14} style={{ color: 'var(--text-muted)' }} aria-hidden="true" /> }];
/** Si la objeción fue logística o de miedo: tocarla la marca. Al pasar el mouse se lee lo que escribió el closer. */
function Objecion({ caso, onObjecion }) {
    const o = objecionDe(caso), dicho = caso.objecion?.replace(/\|/g, '/');
    if (!o.id && !dicho && sinTomar(caso)) return nada;  // no hubo llamada: no hay qué marcar
    return (
        <span className={'pt-obj' + (o.id ? ' pt-obj--puesta' + (o.de ? ' pt-obj--ia' : '') : caso.objecion ? ' pt-obj--falta' : '')} style={{ '--c': o.c }} data-tip={dicho ? `${o.id ? o.label : 'Objeción'}|${dicho.length > 220 ? dicho.slice(0, 220) + '…' : dicho}` : o.id ? `Objeción|${o.label}` : 'Marcar la objeción'} onClick={parar} onKeyDown={parar}>
            <Select size="sm" label={`Objeción de ${caso.nombre || 'la persona'}`} value={o.id || ''} options={TIPOS.filter((t) => t.value === (o.id || '') || !t.value.endsWith('_ia'))} onChange={(v) => onObjecion([caso], v || null)} />
        </span>
    );
}

/** De quién es: tocarlo abre el equipo. «Yo» la toma; «Sin asignar» la suelta. */
export function Asignado({ caso, equipo, onAsignar }) {
    const opciones = [...equipo.map((p) => ({ value: String(p.id), label: p.yo ? 'Yo' : p.nombre, short: p.yo ? 'Yo' : p.corto, icon: <Avatar name={p.nombre} color={p.c} size="xs" /> })),
        { value: '', label: 'Sin asignar', short: 'Nadie', icon: <span className="pt-nadie"><UserX size={12} aria-hidden="true" /></span> }];
    return (
        <span className={'pt-asig' + (caso.asignado_id ? '' : ' pt-asig--nadie')} onClick={parar} onKeyDown={parar}>
            <Select size="sm" label={`Asignado de ${caso.nombre || 'la persona'}`} value={caso.asignado_id ? String(caso.asignado_id) : ''} options={opciones}
                onChange={(v) => onAsignar([caso], v ? Number(v) : null)} />
        </span>
    );
}

/** De qué closer era la última call. La propia va callada: lo que hay que ver es que era de otro. */
function CloserInicial({ caso, equipo }) {
    if (!caso.closer) return nada;
    const p = equipo.find((x) => x.id === caso.closer_id);
    return <span className={'pt-closer' + (p?.yo ? ' pt-closer--yo' : '')} data-tip={`Tuvo la última call|${caso.closer}`}><Avatar name={caso.closer} color={p?.c || colorDe(caso.closer_id)} size="xs" /><span className="trunc">{p?.yo ? 'Yo' : p?.corto || caso.closer}</span></span>;
}
/** «Era de Jean Carlo»: la llamada la tuvo otro closer. En la ficha, y en la lista donde no entra «Closer inicial». */
export function EraDe({ caso }) {
    const closer = eraDe(caso);
    return closer && <span className="pt-era" data-tip={`Era de ${closer}|Tuvo la última call con esta persona.`}><Undo2 size={11} aria-hidden="true" /><span>Era de {closer}</span></span>;
}

/** Cuánto dijo que puede invertir, en cuatro escalones. */
export function Nivel({ caso, solo = false }) {
    if (caso.inversion_nivel == null) return <span className="pt-sin">–</span>;
    return (
        <span className="pt-nivel" data-tip={solo ? undefined : caso.inversion}>
            <span className="pt-nivel-b" aria-hidden="true">{[1, 2, 3, 4].map((n) => <i key={n} className={n <= caso.inversion_nivel ? 'on' : undefined} />)}</span>
            {!solo && <span>{caso.inversion}</span>}
        </span>
    );
}
/** El segmento, con la letra y el color de Agendas. */
export function LetraSegmento({ caso }) {
    const s = segmentoDe(caso);
    return <span className={'seg-letra' + (s.k === 'Alfa' ? ' seg-letra--alfa' : '')} style={{ '--c': s.c }} data-tip={s.n}>{s.letra}</span>;
}

/** Cómo pagó: el total del plan y si fue pay in full, split o solo la seña. */
function Plan({ caso }) {
    const t = pagoDe(caso), { total, pagos = [], de } = caso.plan || {};
    const n = de || (caso.plan?.tipo === 'split' ? pagos.filter(([x]) => x !== 'seña').length : 0);
    return <span className="pt-call"><b className="num pt-monto">{total ? dinero(total) : '–'}</b><em className="pt-pago" style={{ '--c': t.c }}><t.Icono size={12} aria-hidden="true" />{t.label}{caso.plan?.tipo === 'split' && n > 1 ? ` · ${n} pagos` : ''}</em></span>;
}
/** Cuánto entró (neto), con la parte del plan que cubre. */
export function Entro({ caso }) {
    const { entro = 0, avance } = caso.plan || {};
    return <span className="pt-entro" data-tip={`Entró ${dinero(entro)}|Ya sin comisiones${avance != null ? ` · pagó el ${pct(avance, 1)} del plan` : ''}`}><b className="num pt-monto">{dinero(entro)}</b><i aria-hidden="true"><u style={{ width: (avance || 0) * 100 + '%' }} /></i></span>;
}
/** Un tramo por pago del plan: pagado, vencido o por venir. */
export function Tramos({ caso }) {
    const de = caso.plan?.de;
    if (!de || de < 2 || de > 12) return null;
    const porN = Object.fromEntries((caso.plan.cuotas || []).map((c) => [c.n, c.dias <= 0 ? 'vencida' : 'falta']));
    return <span className="pt-tramos" aria-hidden="true">{Array.from({ length: de }, (_, i) => <i key={i} data-e={porN[i + 1] || 'pagada'} />)}</span>;
}
/** Qué cuota debe ahora. */
function Debe({ caso }) {
    const t = cuotaQueDebe(caso);
    return <span className="pt-debe">{t ? <b className="num">{t}</b> : <span className="pt-sin">Sin fechas</span>}<Tramos caso={caso} /></span>;
}
/** Cuándo vence lo próximo; sin fechas, cuándo pagó por última vez. */
function Vence({ caso }) {
    const pago = caso.plan?.pagos?.at(-1), vencio = caso.dias_atraso != null, cual = cuotaQueDebe(caso);
    if (caso.vence) return <span className="pt-call"><b className={'num pt-dia' + (vencio ? ' pt-dia--mal' : '')}>{diaCorto(caso.vence)}</b><em className="num">{caso.para ? cual : cuandoToca(caso.vence)}</em></span>;
    return <span className="pt-call"><b className="pt-sin">{caso.para ? 'Todo pago' : 'Sin fechas'}</b>{pago && <em className="num">{caso.para ? 'pagó' : 'seña'} {diaCorto(pago[2])}</em>}</span>;
}
function Para({ caso }) {
    const p = paraDe(caso);
    return <span className="ag-estado" style={{ '--c': p.c }} data-tip={p.tip || undefined}><i><p.Icono size={13} aria-hidden="true" /></i><span>{p.label}</span></span>;
}

const sub = { cash: (c) => c.formacion, cuotas: (c) => c.programa, adelantos: (c) => c.programa };
const CELDAS = {
    segmento: (c) => <LetraSegmento caso={c} />,
    telefono: (c) => {
        const wa = linkWhatsApp(c.telefono);
        if (!c.telefono) return nada;
        return wa
            ? <a className="pt-tel num" href={wa} target="_blank" rel="noreferrer" data-tip="Abrir WhatsApp" onClick={parar}><MessageCircle size={14} aria-hidden="true" /><span>{c.telefono}</span></a>
            : <span className="num">{c.telefono}</span>;
    },
    inversion: (c) => <Nivel caso={c} />,
    fecha: (c) => <UltimaCall caso={c} />,
    vencido: (c) => (
        <span className="pt-call"><b className="num pt-monto">{dinero(c.vencido)}</b>
            <em className="num pt-dia--mal">{c.dias_atraso ? `${c.dias_atraso}\u00a0días` : c.dias_atraso === 0 ? 'vence hoy' : ''}</em></span>
    ),
    plan: (c) => <Plan caso={c} />,
    entro: (c) => <Entro caso={c} />,
    debe: (c) => <Debe caso={c} />,
    falta: (c) => (c.plan?.falta > 0 ? <b className="num pt-monto">{dinero(c.plan.falta)}</b> : nada),
    vence: (c) => <Vence caso={c} />,
    para: (c) => <Para caso={c} />,
};

/** `whatsapp(caso)`: quien tiene número propio en Work escribe desde ahí; null = el link de WhatsApp. */
export default function Tabla({ lista, protocolo, whatsapp = null, grupos, orden, onOrden, elegidos, onElegir, abierto, onAbrir, onPaso, hechos, tope, equipo, mias, onAsignar, onObjecion }) {
    // En «Mías» todas son tuyas: la columna de quién la tiene no dice nada.
    const columnas = lista.columnas.filter(([k]) => !(mias && k === 'asignado'));
    // En Cash el dueño ya sale del closer; acá la tuvo uno y la puede seguir otro.
    const era = (c) => protocolo === 'cash' && eraDe(c);
    const [cuantas, setCuantas] = useState(TANDA);
    const total = grupos.reduce((n, g) => n + g.filas.length, 0);
    const visibles = grupos.flatMap((g) => g.filas);
    const todas = visibles.length > 0 && visibles.every((c) => elegidos.has(c.id));
    const algunas = visibles.some((c) => elegidos.has(c.id));
    // Se dibujan hasta `cuantas` filas en total, repartidas entre los grupos en orden.
    const tramos = grupos.reduce((l, g) => { const ya = l.reduce((n, t) => n + t.filas.length, 0); return ya < cuantas ? [...l, { g, filas: g.filas.slice(0, cuantas - ya) }] : l; }, []);

    return (
        <div className="pt-caja">
            <table className={'pt-tabla' + (lista.monto ? ' pt-tabla--cobro' : ' pt-tabla--call') + (mias ? '' : ' pt-tabla--todas')} data-lista={lista.id}>
                <thead>
                    <tr>
                        <th scope="col" className="pt-c-tilde"><Tilde checked={todas} mixto={algunas && !todas} label="Elegir todas" onChange={(v) => onElegir(visibles, v)} /></th>
                        {columnas.map(([k, n]) => (
                            <th key={k} scope="col" data-c={k} aria-sort={orden.k === k ? (orden.asc ? 'ascending' : 'descending') : 'none'}>
                                <button type="button" onClick={() => onOrden(k)}>{n}{orden.k === k && orden.asc ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}</button>
                            </th>
                        ))}
                        <th scope="col" className="pt-c-acc"><span className="pt-vh">Nota</span></th>
                    </tr>
                </thead>
                {tramos.map(({ g, filas }) => {
                    const delGrupo = g.filas.every((c) => elegidos.has(c.id)), parte = g.filas.some((c) => elegidos.has(c.id));
                    return (
                        <tbody key={g.nombre ?? 'todas'}>
                            {g.nombre != null && (
                                <tr className="pt-grupo">
                                    <td className="pt-c-tilde"><Tilde checked={delGrupo} mixto={parte && !delGrupo} label={`Elegir ${g.nombre}`} onChange={(v) => onElegir(g.filas, v)} /></td>
                                    <th scope="colgroup" colSpan={columnas.length + 1}>
                                        <span>{g.nombre}</span><span className="pt-cuenta num">{g.filas.length}</span>
                                        {lista.monto && <span className="pt-cuenta num">{dinero(g.filas.reduce((s, c) => s + (lista.monto(c) || 0), 0))}</span>}
                                    </th>
                                </tr>
                            )}
                            {filas.map((c, i) => (
                                <tr key={c.id} className={'pt-fila' + (abierto === c.id ? ' pt-fila--abierta' : '') + (elegidos.has(c.id) ? ' pt-fila--elegida' : '') + (hechos.has(c.id) ? ' pt-fila--hecho' : '')}
                                    style={{ '--d': Math.min(i, 14) * 22 + 'ms', viewTransitionName: total <= 160 ? `pt-f${c.id}` : undefined }} onClick={() => onAbrir(c.id)}>
                                    <td className="pt-c-tilde"><Tilde checked={elegidos.has(c.id)} label={`Elegir a ${c.nombre}`} onChange={(v) => onElegir([c], v)} /></td>
                                    <th scope="row" data-c="nombre">
                                        <span className="pt-lead">
                                            <span className="pt-lead-b"><Bandera c={c.pais} /></span>
                                            <span className="pt-lead-t">
                                                <button type="button" className="pt-nombre trunc" onClick={(e) => { e.stopPropagation(); onAbrir(c.id); }}>{c.nombre || 'Sin nombre'}</button>
                                                {(sub[protocolo](c) || era(c)) && <em className="pt-lead-s">{era(c) && <EraDe caso={c} />}{sub[protocolo](c) && <span className="trunc">{sub[protocolo](c)}</span>}</em>}
                                            </span>
                                        </span>
                                    </th>
                                    {columnas.slice(1).map(([k]) => (
                                        <td key={k} data-c={k}>
                                            {k === 'closer' ? <CloserInicial caso={c} equipo={equipo} />
                                                : k === 'telefono' && whatsapp && c.telefono ? <button type="button" className="pt-tel num" data-tip="Escribirle por WhatsApp" onClick={(e) => { e.stopPropagation(); whatsapp(c); }}><MessageCircle size={14} aria-hidden="true" /><span>{c.telefono}</span></button>
                                                : k === 'etapa' ? <Etapa caso={c} protocolo={protocolo} tope={tope} onPaso={(clave, op) => onPaso([c], clave, op)} />
                                                : k === 'asignado' ? <Asignado caso={c} equipo={equipo} onAsignar={onAsignar} />
                                                    : k === 'objecion' ? <Objecion caso={c} onObjecion={onObjecion} /> : CELDAS[k](c)}
                                        </td>
                                    ))}
                                    <td className="pt-c-acc" onClick={parar}>
                                        <IconButton size="sm" className={'pt-con-nota' + (c.nota ? ' pt-con-nota--hay' : '')} label={c.nota ? `Nota: ${c.nota}` : 'Marcar con nota'} data-tip={c.nota ? `Nota|${c.nota.replace(/\|/g, '/')}` : 'Marcar con nota|Escribí qué pasó y elegí la etapa.'}
                                            icon={<StickyNote size={15} aria-hidden="true" />} onClick={() => onPaso([c], null, { conNota: true })} />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    );
                })}
            </table>
            {total > cuantas && <div className="ag-mas"><Button onClick={() => setCuantas((n) => n + TANDA * 2)}>Ver más · quedan {total - cuantas}</Button></div>}
        </div>
    );
}
