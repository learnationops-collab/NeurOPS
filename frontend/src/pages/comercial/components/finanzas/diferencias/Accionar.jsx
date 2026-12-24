import { useState } from 'react';
import { AlertTriangle, ArrowRight, CalendarDays, Check, CreditCard, Landmark, Link2, Search, Users, X, Zap } from 'lucide-react';
import { Button, Input, Modal, ModalHeader, Select } from '../../../../../components/standard';
import { money } from '../app/modelo';
import { analisisDe, propioDe, vinculoDe } from './analisis';
import EditorVenta from './EditorVenta';
import { PASARELAS, TIPOS, comisionDe, dia, diaHora, nCobros, nombreDe, nombreParecido, normal, pendiente, tipoDe } from './modelo';

/**
 * «Accionar» (Mario, 04/12/2026): una fila por vez, los dos lados juntos (Equipo y Bancos), con qué
 * otra fila suelta puede ir y las decisiones posibles, la más probable primero. Al resolver pasa sola a
 * la siguiente pendiente; «Saltar» la deja para después.
 *
 * Más clara (Mario, 04/12/2026): cada lado muestra en grande lo que importa (monto, fecha y procesador)
 * y nada más; el correo y la comisión, al pasar el mouse. Equipo dice de quién es la venta (closer,
 * setter u origen). «Lo que encontré» trae el análisis (`analisisDe`): pagos partidos en dos, otra venta
 * de la misma persona el mismo día. Las decisiones dicen qué pasa: cancelar la venta, cargarla…
 */
const DEBILES = {
    nombre: 'Unidos por el nombre: el correo es otro.',
    nombre_otro_cliente: 'Unidos por el nombre: el correo es de otro cliente.',
    correo_parcial: 'El correo quedó cortado en el sistema.',
    monto_hora: 'Unidos por monto y hora: pagó con otro correo.',
    conjunto: 'Un solo pago repartido entre las ventas que suma.',
};

const Lado = ({ titulo, icono, vacio, children }) => (
    <div className={`fz-acc-lado${vacio ? ' fz-acc-lado--vacio' : ''}`}>
        <small>{icono}{titulo}</small>
        {vacio ? <p className="fz-acc-falta">{vacio}</p> : children}
    </div>
);

/** Lo que importa de un lado, en grande: la fecha y el procesador. */
const Datos = ({ fecha, medio, extra, conHora = true }) => (
    <span className="fz-acc-datos">
        <span><CalendarDays />{conHora ? diaHora(fecha) : dia(fecha)}</span>
        {medio && <span><CreditCard />{medio}</span>}
        {extra && <em>{extra}</em>}
    </span>
);

/** El medio «transferencia» de la lista de la ficha. */
const medioTransferencia = (opciones) => (opciones?.medios || []).map((m) => m.clave).find((c) => /transfer/i.test(c)) || 'Transferencia Bancaria';

// Un cobro chico que nadie reportó suele ser la cuota de una suscripción vieja.
const SUSCRIPCION = 50;

/** A quién pertenece un cobro que nadie reportó: el cliente de la base, o nadie. */
const Duenio = ({ fila }) => {
    const cliente = fila.movimientos.map((m) => m.cliente_nombre).find(Boolean);
    return (
        <span className="fz-acc-duenio">
            {cliente ? <>Es de <b>{cliente}</b>, cliente</> : <>No es de ningún cliente</>}
            {fila.ingresado < SUSCRIPCION && <small>Monto chico: suele ser la cuota de una suscripción vieja</small>}
        </span>
    );
};

/** Qué une a los dos pagos y qué no, en tildes chicos. */
const Vinculo = ({ items }) => (
    <span className="fz-acc-vinc">
        {items.map(([t, ok]) => (
            <i key={t} className={ok === true ? 'si' : ok === false ? 'no' : ''}>{ok === true ? <Check /> : ok === false ? <X /> : null}{t}</i>
        ))}
    </span>
);

/** De quién es la venta: closer y setter, o de dónde vino si no hubo setter. */
const Quien = ({ venta }) => {
    const partes = [
        venta.closer && ['Closer', venta.closer],
        venta.setter ? ['Setter', venta.setter] : venta.origen && ['Origen', [venta.origen, venta.origen_detalle].filter(Boolean).join(' · ')],
    ].filter(Boolean);
    if (!partes.length) return null;
    return <span className="fz-acc-quien">{partes.map(([k, v]) => <span key={k}>{k} <b>{v}</b></span>)}</span>;
};

/** Lo que se puede hacer con la fila, la más probable primero. */
const excluir = (v) => ({ id: 'excluir', titulo: 'Excluir del payroll', desc: v.is_excluded_from_payroll ? 'Ya está fuera' : 'Cuenta como ingreso, sin comisión para nadie',
    tipo: 'directa', run: (a) => a.excluir(v.id) });

const decisionesDe = (fila) => {
    const v = fila.venta;
    const s = fila.sugerencia;
    if (fila.revisada) return [{ id: 'volver', titulo: 'Volver a pendientes', desc: v?.base_comision === 'equipo' ? 'La comisión vuelve a ir sobre bancos' : undefined,
        tipo: 'directa', run: (a) => a.volver() }];
    const separar = { id: 'separar', titulo: 'Separar', desc: 'Se fusionaron a mano: la venta y el cobro vuelven a ir solos', tipo: 'directa', run: (a) => a.separar() };
    // La venta entró por otra plataforma que la reportada: corregir el medio (ADR-W639).
    const medio = s && { id: 'medio', titulo: `Fue por ${s.metodo_pago}`, desc: v ? `Se reportó por ${v.metodo_pago}: cambiar el medio` : 'Se reportó con la otra plataforma: cambiar el medio',
        tipo: 'directa', run: (a) => a.corregir(s.venta_id, { metodo_pago: s.metodo_pago }, `La venta pasó a ${s.metodo_pago}`) };
    const noEs = ['monto_hora', 'conjunto'].includes(fila.identidad) && { id: 'rechazar', titulo: 'No es este cobro', desc: 'La venta y el cobro vuelven a ir solos',
        tipo: 'directa', run: (a) => a.rechazar() };
    if (fila.estado === 'coincide') {
        return [...(medio ? [medio] : []), ...(v ? [{ id: 'editar', titulo: 'Editar lo reportado', desc: 'Monto, fecha o medio', tipo: 'editor' }] : []), ...(fila.unida ? [separar] : []), ...(noEs ? [noEs] : [])];
    }
    const lista = [];
    if (fila.estado === 'monto_distinto') {
        // Tomar uno de los dos lados (Mario, 04/12/2026): el de bancos corrige lo reportado; el de
        // equipo lo deja como está y la fila queda revisada con la nota de por qué.
        lista.push({ id: 'usar', titulo: `Tomar el de bancos · ${money(fila.ingresado)}`, desc: `Lo reportado pasa de ${money(v.monto)} a ${money(fila.ingresado)}`,
            tipo: 'directa', run: (a) => a.corregir(v.id, { monto: fila.ingresado }, `Tomado el de bancos: ${money(fila.ingresado)}`) });
        // «Equipo» también es la base de la comisión (ADR-W358): por defecto se paga sobre bancos.
        lista.push({ id: 'equipo', titulo: `Tomar el de equipo · ${money(v.monto)}`, desc: 'Queda lo reportado y la comisión se paga sobre esto',
            tipo: 'directa', run: (a) => a.tomarEquipo(`Vale el de equipo: ${money(v.monto)} (bancos ${money(fila.ingresado)})`) });
        lista.push({ id: 'editar', titulo: 'Editar a mano', desc: 'Otro monto, fecha o medio', tipo: 'editor' });
        lista.push({ id: 'cancelar', titulo: 'Cancelar la venta', desc: 'No se pagó: sale de ingresos y comisiones',
            tipo: 'directa', run: (a) => a.cancelar(v.id) });
        lista.push(excluir(v));
        if (fila.unida) lista.push(separar);
        if (medio) lista.unshift(medio);
        return lista;
    }
    if (fila.conjunto) {
        const c = fila.conjunto;
        lista.push({ id: 'conjunto', titulo: `Un pago para ${c.ventas.length} ventas · ${money(c.monto)}`,
            desc: c.ventas.map((x) => `${x.nombre} ${money(x.monto)}`).join(' + '), tipo: 'directa', run: (a) => a.unirVarias(c) });
    }
    if (medio) lista.push(medio);
    if (fila.estado === 'sin_ingreso' && fila.transferencia) {
        // Pagó por transferencia (Mario, 04/12/2026): se toma lo de bancos y la venta pasa a transferencia.
        const t = fila.transferencia;
        lista.unshift({ id: 'transf', titulo: `Tomar el de bancos · ${money(t.monto)}`, desc: `Fue transferencia: lo reportado pasa de ${money(v.monto)} por ${v.metodo_pago} a ${money(t.monto)} por transferencia`,
            tipo: 'transferencia', monto: t.monto });
    }
    if (fila.estado === 'sin_ingreso') {
        lista.push({ id: 'cancelar', titulo: 'Cancelar la venta', desc: 'No se pagó: sale de ingresos y comisiones',
            tipo: 'directa', run: (a) => a.cancelar(v.id) });
        lista.push({ id: 'editar', titulo: 'Fue por otro medio', desc: 'Transferencia u otro: cambiar medio o monto', tipo: 'editor' });
        lista.push({ id: 'equipo', titulo: `Tomar el de equipo · ${money(v.monto)}`, desc: 'Pagó por otro lado: la comisión va sobre lo reportado',
            tipo: 'directa', run: (a) => a.tomarEquipo(`Vale el de equipo: ${money(v.monto)} (no está en bancos)`) });
        lista.push({ id: 'ok', titulo: 'Todavía no pagó', desc: 'Comisión $0 hasta que llegue a bancos', tipo: 'nota' });
        lista.push(excluir(v));
        if (fila.cliente_id) lista.push({ id: 'ficha', titulo: 'Ver la ficha', desc: 'Sus pagos', tipo: 'ficha', seccion: null });
    } else if (fila.estado === 'sin_reportar') {
        if (fila.cliente_id) lista.push({ id: 'ficha', titulo: 'Cargar la venta', desc: 'En su ficha: así entra en equipo', tipo: 'ficha', seccion: 'pagos' });
        const viejo = 'Suscripción o pago viejo: fuera del payroll';
        lista.push({ id: 'viejo', titulo: 'Suscripción o pago viejo', desc: 'No suma comisiones a nadie: queda resuelto',
            tipo: 'directa', run: (a) => a.revisar(true, viejo) });
        if (fila.ingresado < SUSCRIPCION && !fila.cliente_id && !fila.conjunto) lista.unshift(lista.pop());
        lista.push({ id: 'ok', titulo: 'No es una venta', desc: 'Reembolso, prueba u otra cosa', tipo: 'nota' });
    }
    return lista;
};

const Accionar = ({ fila, filas = [], pasarelas = {}, pistas, opciones, posicion, onCerrar, onSaltar, acciones }) => {
    const decisiones = decisionesDe(fila);
    const [elegida, setElegida] = useState(decisiones[0]?.id || null);
    const [nota, setNota] = useState('');
    const [quien, setQuien] = useState('');
    const [haciendo, setHaciendo] = useState(false);
    const venta = fila.venta;
    const cobros = fila.movimientos;
    const tipo = TIPOS[tipoDe(fila)];
    const comision = comisionDe(cobros);
    const decision = decisiones.find((d) => d.id === elegida);
    const unibles = pistas.filter((p) => p.fila && pendiente(p.fila) && !p.ocupado);
    const hallazgos = analisisDe(fila, filas, pasarelas);
    const propio = propioDe(fila);
    const otrasPistas = pistas.filter((p) => !hallazgos.some((h) => h.fila && h.fila === p.fila));
    const nombre = nombreDe(fila);
    const pagador = cobros.map((m) => m.nombre).find((n) => n && !nombreParecido(n, nombre) && normal(n) !== normal(nombre));

    const hacer = async (fn) => {
        setHaciendo(true);
        try { await fn(acciones); } catch { setHaciendo(false); }
    };

    return (
        <Modal onClose={onCerrar} labelledBy="acc-titulo" className="fz-acc">
            <ModalHeader title={nombreDe(fila)} titleId="acc-titulo" icon={<Zap />} onClose={onCerrar}
                subtitle={<span className="fz-acc-que" style={{ '--c': `var(--${tipo.tono})` }}><i />{fila.revisada ? 'Revisada' : tipo.label}</span>}
                actions={posicion ? <span className="fz-acc-pos">{posicion.n} de {posicion.total}</span> : null} />

            <div className="fz-acc-lados">
                <Lado titulo="Equipo" icono={<Users />} vacio={!venta && <>No lo reportó nadie<Duenio fila={fila} /></>}>
                    {venta && (
                        <>
                            <b className="fz-acc-monto" title={venta.email || undefined}>{money(venta.monto)}</b>
                            <Datos fecha={venta.fecha} medio={venta.metodo_pago} extra={venta.en_periodo ? null : 'otro mes'} />
                            <Quien venta={venta} />
                        </>
                    )}
                </Lado>
                <Lado titulo="Bancos" icono={<Landmark />} vacio={!cobros.length && !fila.transferencia && `No está en ${PASARELAS[fila.pasarela] || 'bancos'}`}>
                    {!cobros.length && fila.transferencia && (
                        <>
                            <b className="fz-acc-monto">{money(fila.transferencia.monto)}</b>
                            <Datos fecha={fila.transferencia.fecha} medio="Transferencia" conHora={false} />
                            <span className="fz-acc-mut">No está en {PASARELAS[fila.pasarela]}: llegó por transferencia (cargada en Procesadores)</span>
                        </>
                    )}
                    {cobros.length > 0 && (
                        <>
                            <b className="fz-acc-monto" title={[...cobros.map((m) => m.email).filter(Boolean),
                                comision != null ? `Comisión ${money(comision)} · llegó ${money(fila.ingresado - comision)}` : null].filter(Boolean).join('\n') || undefined}>
                                {money(fila.ingresado)}
                            </b>
                            <Datos fecha={cobros[0].fecha} medio={PASARELAS[fila.pasarela]} extra={cobros.length > 1 ? nCobros(cobros.length) : null} />
                            {pagador && <span className="fz-acc-mut">Pagó {pagador}</span>}
                        </>
                    )}
                </Lado>
            </div>
            {venta && cobros.length > 0 && (
                <p className="fz-acc-dif">{fila.diferencia < -0.004 ? 'Faltan en bancos' : fila.diferencia > 0.004 ? 'Entró de más' : 'Diferencia'}
                    <b style={{ color: `var(--${fila.diferencia > 0.004 ? 'success' : fila.diferencia < -0.004 ? 'error' : 'text-muted'})` }}>
                        {money(Math.abs(fila.diferencia))}</b></p>
            )}
            {venta && PASARELAS[fila.pasarela] && (
                <p className="fz-acc-mut fz-acc-base">
                    Comisión sobre {venta.base_comision === 'equipo' ? <b>lo de equipo</b>
                        : cobros.length ? <b>lo que llegó a bancos</b> : <><b>bancos</b>: $0 hasta que llegue</>}
                </p>
            )}
            {DEBILES[fila.identidad] && <p className="fz-acc-aviso"><AlertTriangle />{DEBILES[fila.identidad]}</p>}
            {fila.revisada && (
                <p className="fz-acc-mut">Revisada por {fila.revisada.por || 'alguien'} el {dia(fila.revisada.at)}{fila.revisada.nota ? ` · «${fila.revisada.nota}»` : ''}</p>
            )}

            {(hallazgos.length > 0 || otrasPistas.length > 0) && !fila.revisada && (
                <section className="fz-acc-bloque">
                    <h3><Search /> Lo que encontré</h3>
                    <ul className="fz-acc-pistas">
                        {hallazgos.map((h, i) => (
                            <li key={`h${i}`} className={h.fuerte ? 'is-fuerte' : ''}>
                                <span>
                                    <b>{h.texto}</b>
                                    <small>{money(h.monto)} · {dia(h.fecha)}{h.pasarela ? ` · ${PASARELAS[h.pasarela] || h.pasarela}` : ''}</small>
                                    {!h.sinVinculo && <Vinculo items={vinculoDe(propio, h, h.completa)} />}
                                </span>
                                {h.unible && h.fila && (
                                    <Button icon={<Link2 />} disabled={haciendo} onClick={() => hacer((a) => a.unir(h.fila))}>Fusionar</Button>
                                )}
                            </li>
                        ))}
                        {otrasPistas.map((p) => (
                            <li key={p.clave}>
                                <span>
                                    <b>¿{p.nombre || 'Sin nombre'}?</b>
                                    <small>{money(p.monto)} · {dia(p.fecha)}{p.pasarela ? ` · ${PASARELAS[p.pasarela] || p.pasarela}` : ''}{p.ocupado ? ' · ya tiene otro cobro' : ''}</small>
                                    <Vinculo items={vinculoDe(propio, p)} />
                                </span>
                                {unibles.includes(p) && (
                                    <Button icon={<Link2 />} disabled={haciendo} onClick={() => hacer((a) => a.unir(p.fila))}>Fusionar</Button>
                                )}
                                {/* Un pago partido (Mario, 04/12/2026): el cobro suelto se suma a la venta de la misma
                                    persona, aunque esa venta ya tenga otro cobro. */}
                                {!unibles.includes(p) && p.tipo === 'venta' && !venta && cobros.length > 0 && (
                                    <Button icon={<Link2 />} disabled={haciendo} onClick={() => hacer((a) => a.sumarAVenta(p))}>Sumar a su venta</Button>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {decisiones.length > 0 && (
                <section className="fz-acc-bloque">
                    <h3>¿Qué hacemos?</h3>
                    <div className="fz-acc-opciones" role="radiogroup" aria-label="Decisión">
                        {decisiones.map((d, i) => (
                            <button key={d.id} type="button" role="radio" aria-checked={elegida === d.id}
                                className={`fz-acc-op${elegida === d.id ? ' is-on' : ''}`} onClick={() => setElegida(d.id)}>
                                <b>{d.titulo}{i === 0 && decisiones.length > 1 && <em>Sugerida</em>}</b>
                                {d.desc && <small>{d.desc}</small>}
                            </button>
                        ))}
                    </div>
                    {decision?.tipo === 'editor' && venta && (
                        <EditorVenta key={fila.clave} fila={fila} opciones={opciones}
                            onCorregir={(id, cambios, aviso) => hacer((a) => a.corregir(id, cambios, aviso))} />
                    )}
                    {decision?.tipo === 'nota' && (
                        <div className="fz-acc-hacer">
                            <Input value={nota} maxLength={500} placeholder="Nota (opcional)" aria-label="Nota"
                                onChange={(e) => setNota(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') hacer((a) => a.revisar(true, nota.trim())); }} />
                            <Button variant="primary" disabled={haciendo} onClick={() => hacer((a) => a.revisar(true, nota.trim()))}>Confirmar</Button>
                        </div>
                    )}
                    {decision?.tipo === 'transferencia' && (
                        <div className="fz-acc-hacer">
                            <Select label="A quién se le hizo la transferencia" value={quien} onChange={setQuien}
                                options={[{ value: '', label: 'Se le hizo a…' }, ...(opciones?.transferido_a || []).map((o) => ({ value: o.clave, label: o.label }))]} />
                            <Button variant="primary" disabled={haciendo || !quien} onClick={() => hacer((a) => a.corregir(venta.id,
                                { monto: decision.monto, metodo_pago: medioTransferencia(opciones), transferido_a: quien },
                                `Tomado el de bancos: transferencia de ${money(decision.monto)}`))}>Confirmar</Button>
                        </div>
                    )}
                    {decision?.tipo === 'directa' && (
                        <div className="fz-acc-hacer">
                            <Button variant="primary" disabled={haciendo} onClick={() => hacer(decision.run)}>{haciendo ? '…' : 'Confirmar'}</Button>
                        </div>
                    )}
                    {decision?.tipo === 'ficha' && (
                        <div className="fz-acc-hacer">
                            <Button variant="primary" onClick={() => acciones.ficha(decision.seccion)}>Abrir la ficha</Button>
                        </div>
                    )}
                </section>
            )}

            {onSaltar && (
                <footer className="fz-acc-pie">
                    <Button variant="ghost" icon={<ArrowRight />} onClick={onSaltar}>Saltar</Button>
                </footer>
            )}
        </Modal>
    );
};

export default Accionar;
