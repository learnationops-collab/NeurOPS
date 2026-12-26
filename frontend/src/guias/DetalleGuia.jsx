// El detalle de una guía en Equipo (ADR-W660): si cambió algo, si la entendieron y dónde se traban.
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import api from '../services/api';
import { IconButton, Skeleton, SkeletonRow } from '../components/standard';

const reloj = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Barra({ rotulo, pct, texto, meta, tono }) {
    return (
        <div className="guia-det-barra">
            <span>{rotulo}</span>
            <i aria-hidden="true"><b className={tono} style={{ width: `${pct || 0}%` }} />{meta != null && <u style={{ left: `${meta}%` }} />}</i>
            <em>{texto}</em>
        </div>
    );
}
const cuenta = (p) => (p.pct == null ? 'sin casos' : `${p.hechas} de ${p.posibles}`);

function Impacto({ impacto }) {
    if (!impacto) return <p className="guia-det-nota">Esta guía no tiene una medida elegida. Se elige en «Editar guías».</p>;
    return (
        <>
            <p>{impacto.titulo}</p>
            {impacto.personas.map((p) => (
                <div key={p.id} className="guia-det-per">
                    <b>{p.nombre}</b>
                    <Barra rotulo="Antes" pct={p.antes.pct} texto={cuenta(p.antes)} meta={impacto.meta} />
                    {p.despues
                        ? <Barra rotulo={p.cerrado ? 'Después' : 'Hasta hoy'} pct={p.despues.pct} texto={cuenta(p.despues)} meta={impacto.meta}
                            tono={p.despues.pct >= impacto.meta ? 'ok' : undefined} />
                        : <p className="guia-det-nota">El «después» empieza cuando la apruebe.</p>}
                </div>
            ))}
            {!impacto.personas.length && <p className="guia-det-nota">Nadie la tiene asignada.</p>}
            <p className="guia-det-nota">14 días antes y 14 después de aprobarla. La marca es la meta, {impacto.meta} %. Con pocas personas orienta, no prueba que haya sido la guía.</p>
        </>
    );
}

function Lista({ filas }) {
    return <dl>{filas.filter(Boolean).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export default function DetalleGuia({ guia, onCerrar }) {
    const [d, setD] = useState(null);
    const [fallo, setFallo] = useState(false);
    const caja = useRef(null);
    useEffect(() => {
        let vivo = true;
        setD(null); setFallo(false);
        api.get(`/guias/${guia.id}/detalle`).then((r) => vivo && setD(r.data)).catch(() => vivo && setFallo(true));
        return () => { vivo = false; };
    }, [guia.id]);
    useEffect(() => { if (d) caja.current?.scrollIntoView({ block: 'nearest' }); }, [d]);

    const lento = d ? Math.max(1, ...d.misiones.map((m) => m.segundos || 0)) : 1;
    return (
        <section ref={caja} className="guia-det" aria-label={`Detalle de ${guia.titulo}`}>
            <header><h3>{guia.titulo}</h3><IconButton size="sm" icon={<X size={15} />} label="Cerrar el detalle" onClick={onCerrar} /></header>
            {fallo ? <p className="guia-det-nota" role="alert">No se pudo cargar el detalle. Cerralo y volvé a tocar la guía.</p>
                : !d ? <Skeleton label="Cargando el detalle…">{[0, 1, 2].map((i) => <SkeletonRow key={i} step={i} height={28} />)}</Skeleton> : (
                    <div className="guia-det-cols">
                        <article><h4>¿Cambió algo?</h4><Impacto impacto={d.impacto} /></article>
                        <article>
                            <h4>¿La usan?</h4>
                            <Lista filas={[
                                ['La abrieron', `${d.uso.abrieron} de ${Math.max(d.uso.asignadas, d.uso.abrieron)}`],
                                ['Antes de vencer', `${d.uso.a_tiempo} de ${d.uso.asignadas}`],
                                ['Veces abierta', d.uso.aperturas],
                                d.practica && ['«Seguir después»', d.uso.seguir_despues],
                            ]} />
                            <p className="guia-det-nota">Desde el 26/12: antes no se guardaba cuándo se abría.</p>
                        </article>
                        {d.practica && (
                            <article>
                                <h4>¿La entendieron?</h4>
                                <Lista filas={[
                                    ['Aprobadas', `${d.entendieron.aprobadas} de ${Math.max(d.uso.asignadas, d.entendieron.aprobadas)}`],
                                    ['A la primera y sin pistas', d.entendieron.a_la_primera],
                                    ['Evaluaciones', d.entendieron.intentos],
                                    ['Pistas', d.entendieron.pistas],
                                ]} />
                                {d.entendieron.fallos.length > 0 && <>
                                    <h5>Lo que más falló</h5>
                                    <Lista filas={d.entendieron.fallos.map((f) => [f.texto, f.veces === 1 ? '1 vez' : `${f.veces} veces`])} />
                                </>}
                            </article>
                        )}
                        {d.practica && (
                            <article>
                                <h4>¿Dónde se traban?</h4>
                                {d.misiones.map((m) => <Barra key={m.mision} rotulo={m.mision} pct={((m.segundos || 0) / lento) * 100}
                                    texto={m.segundos == null ? 'sin datos' : reloj(m.segundos)} />)}
                                <p className="guia-det-nota">Minutos por misión, en el medio del equipo.</p>
                            </article>
                        )}
                    </div>
                )}
        </section>
    );
}
