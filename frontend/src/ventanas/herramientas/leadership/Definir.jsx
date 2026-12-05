// Crear, ajustar o definir un quick o un project con un arquetipo (el Simpler Clarity de Leadership): una sola
// pantalla con preguntas cortas. Lo que falte no frena: sale «Al Inbox» y se termina después en Leadership.
// Cada uno define lo que sabe (ADR-W375, Leadership ADR-045): pedírsela a otro es un pedido (qué, cuándo está lista,
// qué tan importante, para cuándo y qué devuelve); quien la hace pone los minutos y los pasos. Para uno mismo no viene
// Quick elegido: los minutos lo sugieren (más de 2 h = Project).
import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Inbox, Plus, Send } from 'lucide-react';
import { Button, FieldError, LinkButton, Segmented, Select, TextArea } from '../../../components/standard';
import { DURACIONES, ENTREGAS, NOMBRE_R, atajosDeFecha, diasHasta, rDe } from './formato';
import { Arquetipos, RChip } from './piezas';

const TITULOS = { nuevo: 'Nuevo', ajustar: 'Ajustar', definir: 'Definir lo que te pasaron' };
const IMPORTANCIA_DESC = {
    frena: 'Algo no anda o alguien está parado.', clave: 'Suma mucho y tiene apuro.',
    suma: 'Mejora algo; puede esperar.', idea: 'Una idea: nada se cae si no se hace.',
};
const MAS_DE_UN_DIA = { value: 480, label: 'Más de un día' };

export default function Definir({ opciones, base, modo, onVolver, onGuardar, onAbrir }) {
    const [f, setF] = useState(() => ({
        titulo: '', tipo: '', listo: '', paraQue: '', importancia: '', pedido: null, arquetipo: '', minutos: null, minAuto: false, fecha: '', para: '', entrega: 'nada',
        area: '', areaTocada: false, actividad: '', pasos: [{ titulo: '', para: '' }, { titulo: '', para: '' }], ...base,
    }));
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState(null);
    const set = (cambios) => { setF(prev => ({ ...prev, ...cambios })); setError(null); };

    const arq = opciones.arquetipos.find(a => a.clave === f.arquetipo) || null;
    const r = rDe(arq, f.fecha || null);
    const esOtro = modo === 'nuevo' && Boolean(f.para);
    const conTipo = modo !== 'ajustar';
    const conClarity = f.clase !== 'tarea';
    const pasosOk = f.pasos.filter(p => p.titulo.trim()).length >= 2;
    const areaPuesto = opciones.area_puesto?.clave || '';
    // Quick o Project: el elegido, o el que dicen los minutos; null si todavía no se sabe.
    const tipo = !conTipo ? (f.tipo || 'quick') : (f.tipo || (f.minutos ? (f.minutos > 120 ? 'project' : 'quick') : null));
    const delPedido = modo === 'definir' && Boolean(f.pedido?.importancia);

    const faltan = esOtro ? [
        !f.titulo.trim() && 'qué necesitás',
        f.listo.trim().length < 10 && 'cuándo está lista',
        !f.importancia && 'qué tan importante es',
    ].filter(Boolean) : [
        !f.titulo.trim() && 'el nombre',
        conClarity && !f.arquetipo && !delPedido && 'cómo es',
        (!tipo || (tipo === 'quick' && !f.minutos)) && 'cuánto lleva',
        tipo === 'project' && modo !== 'ajustar' && !pasosOk && '2 pasos',
    ].filter(Boolean);

    const areas = useMemo(() => [
        { value: '', label: areaPuesto ? `${opciones.area_puesto.nombre} (tu puesto)` : 'Sin área' },
        ...opciones.areas.flatMap(g => g.areas.filter(a => a.clave !== areaPuesto).map(a => ({ value: a.clave, label: a.nombre }))),
    ], [opciones, areaPuesto]);
    const actividades = [{ value: '', label: 'Según el título' }, ...opciones.actividades.map(a => ({ value: a.clave, label: a.nombre }))];
    const personas = [{ value: '', label: 'Yo' }, ...opciones.personas.map(p => ({ value: p.email, label: p.nombre }))];

    const elegirArquetipo = (clave) => {
        const a = opciones.arquetipos.find(x => x.clave === clave);
        set({ arquetipo: clave, ...(!f.minutos || f.minAuto ? { minutos: a?.minutos_sugeridos || null, minAuto: true } : {}) });
    };
    const cambiarPaso = (i, cambios) => set({ pasos: f.pasos.map((p, j) => (j === i ? { ...p, ...cambios } : p)) });

    const datos = () => {
        const d = { titulo: f.titulo.trim() };
        // Un pedido: lo que sabe quien pide. El tipo, los minutos y el arquetipo los pone quien la hace.
        if (esOtro) {
            return {
                ...d, para: f.para, entrega: f.entrega, listo: f.listo.trim(), importancia: f.importancia,
                ...(f.paraQue.trim() ? { para_que: f.paraQue.trim() } : {}), ...(f.fecha ? { fecha: f.fecha } : {}),
            };
        }
        if (conTipo && tipo) d.tipo = tipo;
        if (conClarity && f.arquetipo) d.arquetipo = f.arquetipo;
        if (tipo !== 'project' && f.minutos) d.minutos = f.minutos;
        if (f.fecha || modo !== 'nuevo') d.fecha = f.fecha || null;
        // Sin tocarla, la del puesto (la de quien la hace, si es otra persona, la pone Leadership).
        if (f.areaTocada || modo === 'definir' || (modo === 'nuevo' && !esOtro)) d.area = f.area || areaPuesto || null;
        if (tipo === 'quick' && f.actividad) d.actividad = f.actividad;
        if (tipo === 'project' && modo !== 'ajustar') {
            d.pasos = f.pasos.filter(p => p.titulo.trim()).map(p => ({ titulo: p.titulo.trim(), ...(p.para ? { para: p.para } : {}) }));
        }
        return d;
    };

    const guardar = async () => {
        if (!f.titulo.trim() || guardando) return;
        setGuardando(true);
        try {
            await onGuardar(datos());
        } catch (e) {
            const ocupan = e.datos?.ocupan?.map(o => o.titulo).join(', ');
            setError(ocupan ? `${e.message} Hoy están: ${ocupan}.` : e.message);
        } finally {
            setGuardando(false);
        }
    };

    const quien = esOtro ? opciones.personas.find(p => p.email === f.para)?.nombre : null;
    const resumen = faltan.length
        ? <><b className="lr-falta">Falta {faltan.join(', ')}.</b> {esOtro ? 'Sin eso no se la podés pedir.' : 'Si lo guardás así, va a tu Inbox y lo terminás después.'}</>
        : esOtro ? <>Le llega a <b>{quien}</b>: pone cuánto lleva y si es Quick o Project.</>
            : <>{conClarity && r && <RChip r={r} largo />} {modo === 'nuevo' ? 'va a tu Momentum' : 'queda en tu Momentum'}</>;

    return (
        <div className="lr-definir">
            <div className="lr-cuerpo">
                <div className="lr-definir__top">
                    <Button variant="ghost" icon={<ArrowLeft size={15} />} onClick={onVolver}>Volver</Button>
                    <span className="lr-sec">{TITULOS[modo]}</span>
                </div>
                <input className="lr-titulo" value={f.titulo} placeholder="¿Qué hay que hacer?" autoFocus={modo === 'nuevo'}
                    onChange={e => set({ titulo: e.target.value })} aria-label="Qué hay que hacer" />
                {f.de && <p className="lr-de">{f.de.nombre} te la pasó{f.entregaDe ? ` y pide ${f.entregaDe}` : ''}.</p>}
                {f.pedido && (
                    <div className="lr-pedido">
                        {f.pedido.listo && <p><b>Lista cuando</b> {f.pedido.listo}</p>}
                        {f.pedido.para_que && <p><b>Para qué</b> {f.pedido.para_que}</p>}
                        {f.pedido.importancia && <p><b>Importancia</b> {f.pedido.importancia.nombre}</p>}
                    </div>
                )}

                {modo === 'nuevo' && (
                    <>
                        <p className="lr-paso">¿Quién la hace?</p>
                        <Select value={f.para} options={personas} label="Quién la hace" onChange={v => set({ para: v })} />
                    </>
                )}

                {esOtro && (
                    <>
                        <p className="lr-paso">¿Cuándo está lista? <small>Cómo se va a dar cuenta de que terminó</small></p>
                        <TextArea rows={2} value={f.listo} maxLength={1000} onChange={e => set({ listo: e.target.value })} aria-label="Cuándo está lista"
                            placeholder="Por ejemplo: el formulario guarda el teléfono y lo veo en la ficha del alumno" />
                        <p className="lr-paso">¿Para qué? <small>Opcional: el contexto que le falta</small></p>
                        <TextArea rows={2} value={f.paraQue} maxLength={2000} onChange={e => set({ paraQue: e.target.value })} aria-label="Para qué"
                            placeholder="Por ejemplo: los closers no pueden llamar a los que se anotan" />
                        <p className="lr-paso">¿Qué tan importante es?</p>
                        <div className="lr-tipos lr-tipos--2x2">
                            {(opciones.importancias || []).map(i => (
                                <button key={i.clave} type="button" className="lr-tipo" aria-pressed={f.importancia === i.clave} onClick={() => set({ importancia: i.clave })}>
                                    <b>{i.nombre}</b><span>{IMPORTANCIA_DESC[i.clave]}</span>
                                </button>
                            ))}
                        </div>
                    </>
                )}

                {conClarity && !esOtro && (delPedido ? (
                    <details className="lr-ayuda">
                        <summary>{f.arquetipo ? 'Arquetipo elegido' : 'El arquetipo sale de la importancia y tus minutos · Cambiarlo'}</summary>
                        <Arquetipos arquetipos={opciones.arquetipos} valor={f.arquetipo} fecha={f.fecha || null} onElegir={elegirArquetipo} />
                    </details>
                ) : (
                    <>
                        <p className="lr-paso">¿Cómo es? <small>Con esto Leadership le pone el Clarity</small></p>
                        <Arquetipos arquetipos={opciones.arquetipos} valor={f.arquetipo} fecha={f.fecha || null} onElegir={elegirArquetipo} />
                    </>
                ))}

                {!esOtro && conTipo && (
                    <>
                        <p className="lr-paso">¿Cuánto lleva? {f.minAuto && <small>Sugerido por el arquetipo</small>}</p>
                        <Segmented size="sm" value={f.minutos} options={[...DURACIONES, MAS_DE_UN_DIA]} label="Duración"
                            onChange={v => set({ minutos: v, minAuto: false })} />
                        {tipo ? (
                            <p className="lr-ayuda">
                                Es un <b>{tipo === 'project' ? 'Project' : 'Quick'}</b>
                                {tipo === 'project' ? (f.minutos > 120 && !f.tipo ? ' · lleva más de 2 h, conviene partirlo en pasos' : ' · varios pasos') : ' · una sola cosa'}
                                {' · '}<LinkButton onClick={() => set({ tipo: tipo === 'project' ? 'quick' : 'project' })}>
                                    {tipo === 'project' ? 'Es una sola cosa' : 'Tiene varios pasos'}
                                </LinkButton>
                            </p>
                        ) : (
                            <LinkButton onClick={() => set({ tipo: 'project' })}>Tiene varios pasos</LinkButton>
                        )}
                    </>
                )}

                {esOtro ? null : tipo === 'project' && modo !== 'ajustar' ? (
                    <>
                        <p className="lr-paso">Los pasos <small>Mínimo 2. Cada uno puede hacerlo otra persona.</small></p>
                        <div className="lr-pasos">
                            {f.pasos.map((p, i) => (
                                <div className="lr-paso-fila" key={i}>
                                    <span className="lr-paso-fila__n">{i + 1}</span>
                                    <input value={p.titulo} placeholder={i === 0 ? 'Primer paso' : 'Después…'} aria-label={`Paso ${i + 1}`}
                                        onChange={e => cambiarPaso(i, { titulo: e.target.value })} />
                                    <Select size="sm" value={p.para} options={personas} label={`Quién hace el paso ${i + 1}`}
                                        onChange={v => cambiarPaso(i, { para: v })} />
                                </div>
                            ))}
                            <LinkButton icon={<Plus size={14} />} onClick={() => set({ pasos: [...f.pasos, { titulo: '', para: '' }] })}>Otro paso</LinkButton>
                        </div>
                    </>
                ) : !conTipo && tipo === 'quick' && (
                    <>
                        <p className="lr-paso">¿Cuánto lleva? {f.minAuto && <small>Sugerido por el arquetipo</small>}</p>
                        <Segmented size="sm" value={f.minutos} options={DURACIONES} label="Duración"
                            onChange={v => set({ minutos: v, minAuto: false })} />
                    </>
                )}

                <p className="lr-paso">¿Para cuándo?</p>
                <Segmented size="sm" value={f.fecha} label="Fecha"
                    options={[...atajosDeFecha(), ...(f.fecha && !atajosDeFecha().some(o => o.value === f.fecha) ? [{ value: f.fecha, label: f.fecha }] : [])]}
                    onChange={v => set({ fecha: v })} />
                {arq && !arq.urgente && diasHasta(f.fecha) !== null && diasHasta(f.fecha) <= 7 && (
                    <p className="lr-ayuda">Con fecha en 7 días o menos pasa a R1 · {NOMBRE_R.R1}, aunque el arquetipo no sea urgente.</p>
                )}

                {esOtro && (
                    <>
                        <p className="lr-paso">¿Qué te tiene que devolver?</p>
                        <Segmented size="sm" value={f.entrega} options={ENTREGAS} label="Entrega" onChange={v => set({ entrega: v })} />
                    </>
                )}

                <div className="lr-extra">
                    {f.clase !== 'tarea' && !esOtro && (
                        <Select size="sm" value={f.area} options={areas} label="Área" onChange={v => set({ area: v, areaTocada: true })} />
                    )}
                    {tipo === 'quick' && !esOtro && (
                        <Select size="sm" value={f.actividad} options={actividades} label="Actividad" onChange={v => set({ actividad: v })} />
                    )}
                    {onAbrir && <LinkButton onClick={onAbrir}>Más opciones en Leadership</LinkButton>}
                </div>
                {error && <FieldError>{error}</FieldError>}
            </div>

            <footer className="lr-barra">
                <span className="lr-barra__res">{resumen}</span>
                <Button variant="primary" size="md" disabled={!f.titulo.trim() || guardando || (esOtro && faltan.length > 0)} onClick={guardar}
                    icon={esOtro ? <Send size={15} /> : faltan.length ? <Inbox size={15} /> : <Check size={15} />}>
                    {esOtro ? 'Pedírsela' : faltan.length ? 'Al Inbox' : modo === 'nuevo' ? 'Crear' : modo === 'definir' ? 'Aceptar' : 'Listo'}
                </Button>
            </footer>
        </div>
    );
}
