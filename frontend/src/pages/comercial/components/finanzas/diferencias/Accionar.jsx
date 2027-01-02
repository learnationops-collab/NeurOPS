import { useState } from 'react';
import { AlertTriangle, ArrowRight, Ban, CalendarDays, Check, Clock, Contact, CreditCard, History, Landmark, Link2, MinusCircle, Pencil,
    Percent, Search, Split, Undo2, Unlink, Users, X, Zap } from 'lucide-react';
import { Button, IconButton, Input, Modal, ModalHeader, Select } from '../../../../../components/standard';
import { iniciales, money } from '../app/modelo';
import { verMonto, verTexto } from '../app/montos';
import { Numero } from '../app/piezas';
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
 *
 * Más Learnation (Mario, 24/12/2026, ADR-W642): los dos lados van unidos por un puente que dice la diferencia, o
 * se corta si falta un lado (el hueco late); los datos son chips; cada decisión es una tecla con su ícono y la
 * sugerida lleva la chispa; lo que pasa al elegirla y su botón van juntos en una barra. «Saltar» sube a la cabecera.
 */
// Con qué se unieron cuando no fue por el correo: lo corto va en el chip, lo largo al pasar el mouse.
const DEBILES = {
    nombre: ['Unidos por el nombre', 'El correo es otro'],
    nombre_otro_cliente: ['Unidos por el nombre', 'El correo es de otro cliente'],
    correo_parcial: ['Correo cortado', 'El correo quedó cortado en el sistema'],
    monto_hora: ['Unidos por monto y hora', 'Pagó con otro correo'],
    conjunto: ['Pago repartido', 'Un solo pago repartido entre las ventas que suma'],
};

const Lado = ({ titulo, icono, vacio, children }) => (
    <div className={`fz-acc-lado${vacio ? ' fz-acc-lado--vacio' : ''}`}>
        <small>{icono}{titulo}</small>
        {vacio ? <><span className="fz-acc-hueco" aria-hidden="true" /><p className="fz-acc-falta">{vacio}</p></> : children}
    </div>
);

// El color de cada plataforma, el mismo de Procesadores.
const COLOR_MEDIO = { stripe: 'var(--info, #4E8BD8)', hotmart: 'var(--warning, #D9A441)', paypal: '#8B6CF0', transfer: 'var(--success, #2FBF8F)' };
const colorDe = (medio) => Object.entries(COLOR_MEDIO).find(([k]) => normal(medio).includes(k))?.[1];

// El ícono de cada decisión y lo que dice su botón: la acción, no «Confirmar».
const ICONOS = { cancelar: Ban, editar: Pencil, equipo: Users, usar: Landmark, transf: Landmark, ok: Clock, excluir: MinusCircle, ficha: Contact,
    viejo: History, medio: CreditCard, rechazar: X, separar: Unlink, volver: Undo2, conjunto: Split };
const HACER = { cancelar: 'Cancelar la venta', equipo: 'Tomar el de equipo', usar: 'Tomar el de bancos', transf: 'Tomar el de bancos', excluir: 'Excluir',
    viejo: 'Dejar resuelto', medio: 'Cambiar el medio', rechazar: 'Separar', separar: 'Separar', volver: 'Volver a pendientes', conjunto: 'Repartir el pago',
    ok: 'Guardar' };

/** Lo que importa de un lado, en grande: la fecha y el procesador. */
const Datos = ({ fecha, medio, extra, conHora = true }) => (
    <span className="fz-acc-datos">
        <span><CalendarDays aria-hidden="true" />{conHora ? diaHora(fecha) : dia(fecha)}</span>
        {medio && <span className="fz-acc-medio" style={{ '--c': colorDe(medio) }}><i aria-hidden="true" />{medio}</span>}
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
            <span>{cliente ? <>Es de <b>{cliente}</b>, cliente</> : 'No es de ningún cliente'}</span>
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
    return (
        <span className="fz-acc-quien">
            {partes.map(([k, v]) => <span key={k}>{k !== 'Origen' && <i aria-hidden="true">{iniciales(v)}</i>}{k} <b>{v}</b></span>)}
        </span>
    );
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
        lista.push({ id: 'usar', titulo: `Tomar el de bancos · ${verMonto(fila.ingresado)}`, desc: `Lo reportado pasa de ${verMonto(v.monto)} a ${verMonto(fila.ingresado)}`,
            tipo: 'directa', run: (a) => a.corregir(v.id, { monto: fila.ingresado }, `Tomado el de bancos: ${verMonto(fila.ingresado)}`) });
        // «Equipo» también es la base de la comisión (ADR-W358): por defecto se paga sobre bancos.
        lista.push({ id: 'equipo', titulo: `Tomar el de equipo · ${verMonto(v.monto)}`, desc: 'Queda lo reportado y la comisión se paga sobre esto',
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
        lista.push({ id: 'conjunto', titulo: `Un pago para ${c.ventas.length} ventas · ${verMonto(c.monto)}`,
            desc: c.ventas.map((x) => `${x.nombre} ${verMonto(x.monto)}`).join(' + '), tipo: 'directa', run: (a) => a.unirVarias(c) });
    }
    if (medio) lista.push(medio);
    if (fila.estado === 'sin_ingreso' && fila.transferencia) {
        // Pagó por transferencia (Mario, 04/12/2026): se toma lo de bancos y la venta pasa a transferencia.
        const t = fila.transferencia;
        lista.unshift({ id: 'transf', titulo: `Tomar el de bancos · ${verMonto(t.monto)}`, desc: `Fue transferencia: lo reportado pasa de ${verMonto(v.monto)} por ${v.metodo_pago} a ${verMonto(t.monto)} por transferencia`,
            tipo: 'transferencia', monto: t.monto });
    }
    if (fila.estado === 'sin_ingreso') {
        lista.push({ id: 'cancelar', titulo: 'Cancelar la venta', desc: 'No se pagó: sale de ingresos y comisiones',
            tipo: 'directa', run: (a) => a.cancelar(v.id) });
        lista.push({ id: 'editar', titulo: 'Fue por otro medio', desc: 'Transferencia u otro: cambiar medio o monto', tipo: 'editor' });
        lista.push({ id: 'equipo', titulo: `Tomar el de equipo · ${verMonto(v.monto)}`, desc: 'Pagó por otro lado: la comisión va sobre lo reportado',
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
    // El puente entre los dos lados: la diferencia si están los dos, o cortado hacia el lado que falta.
    const enBancos = cobros.length > 0 || !!fila.transferencia;
    const dif = !cobros.length && fila.transferencia && venta ? Math.round((fila.transferencia.monto - venta.monto) * 100) / 100 : fila.diferencia;
    const falta = !venta ? 'equipo' : !enBancos ? 'bancos' : null;
    const igual = !falta && Math.abs(dif) < 0.005;
    const puente = falta ? `Falta en ${falta}` : igual ? 'Mismo monto' : `${dif > 0 ? 'Entró de más' : 'Faltan en bancos'} ${verMonto(Math.abs(dif))}`;
    const tono = fila.revisada ? 'ui-muted' : igual ? 'success' : tipo.tono;

    const hacer = async (fn) => {
        setHaciendo(true);
        try { await fn(acciones); } catch { setHaciendo(false); }
    };

    return (
        <Modal onClose={onCerrar} labelledBy="acc-titulo" className="fz-acc">
            <ModalHeader title={nombreDe(fila)} titleId="acc-titulo" icon={<Zap aria-hidden="true" />} onClose={onCerrar}
                subtitle={<span className="fz-acc-que" style={{ '--c': `var(--${fila.revisada ? 'ui-muted' : tipo.tono})` }}><i />{fila.revisada ? 'Revisada' : tipo.label}</span>}
                actions={(posicion || onSaltar) ? (
                    <span className="fz-acc-nav">
                        {posicion && <span className="fz-acc-pos">{posicion.n} de {posicion.total}</span>}
                        {onSaltar && <IconButton size="sm" icon={<ArrowRight />} label="Saltar" title="Saltar: queda para después" onClick={onSaltar} />}
                    </span>
                ) : null} />
            <div className="fz-acc-humo" aria-hidden="true"><i /><i /><i /></div>

            <div className="fz-acc-lados" data-falta={falta || undefined} style={{ '--t': `var(--${tono})` }}>
                <Lado titulo="Equipo" icono={<Users aria-hidden="true" />} vacio={!venta && <>No lo reportó nadie<Duenio fila={fila} /></>}>
                    {venta && (
                        <>
                            <span title={venta.email || undefined}><Numero valor={venta.monto} dec={2} className="fz-acc-monto" /></span>
                            <Datos fecha={venta.fecha} medio={venta.metodo_pago} extra={venta.en_periodo ? null : 'otro mes'} />
                            <Quien venta={venta} />
                        </>
                    )}
                </Lado>
                <span className="fz-acc-puente" title={puente}>
                    <i aria-hidden="true" />
                    <b role="img" aria-label={puente}>{falta ? <Unlink /> : igual ? <Check /> : `${dif > 0 ? '+' : '−'}${verMonto(Math.abs(dif))}`}</b>
                </span>
                <Lado titulo="Bancos" icono={<Landmark aria-hidden="true" />} vacio={!cobros.length && !fila.transferencia && `No está en ${PASARELAS[fila.pasarela] || 'bancos'}`}>
                    {!cobros.length && fila.transferencia && (
                        <>
                            <Numero valor={fila.transferencia.monto} dec={2} className="fz-acc-monto" />
                            <Datos fecha={fila.transferencia.fecha} medio="Transferencia" conHora={false} />
                            <span className="fz-acc-mut">No está en {PASARELAS[fila.pasarela]}: llegó por transferencia (cargada en Procesadores)</span>
                        </>
                    )}
                    {cobros.length > 0 && (
                        <>
                            <span title={[...cobros.map((m) => m.email).filter(Boolean),
                                comision != null ? `Comisión ${verMonto(comision)} · llegó ${verMonto(fila.ingresado - comision)}` : null].filter(Boolean).join('\n') || undefined}>
                                <Numero valor={fila.ingresado} dec={2} className="fz-acc-monto" />
                            </span>
                            <Datos fecha={cobros[0].fecha} medio={PASARELAS[fila.pasarela]} extra={cobros.length > 1 ? nCobros(cobros.length) : null} />
                            {pagador && <span className="fz-acc-mut">Pagó {pagador}</span>}
                        </>
                    )}
                </Lado>
            </div>
            {(fila.revisada || DEBILES[fila.identidad] || (venta && PASARELAS[fila.pasarela])) && (
                <div className="fz-acc-meta">
                    {venta && PASARELAS[fila.pasarela] && (
                        <span className="fz-acc-chip" title={venta.base_comision === 'equipo' ? 'La comisión se paga sobre lo reportado'
                            : cobros.length ? 'La comisión se paga sobre lo que llegó a bancos' : 'La comisión se paga sobre bancos: $0 hasta que llegue'}>
                            <Percent aria-hidden="true" />Comisión {venta.base_comision === 'equipo' ? <b>sobre equipo</b> : cobros.length ? <b>sobre bancos</b> : <b>$0</b>}
                        </span>
                    )}
                    {DEBILES[fila.identidad] && (
                        <span className="fz-acc-chip fz-acc-chip--aviso" title={DEBILES[fila.identidad][1]}><AlertTriangle aria-hidden="true" />{DEBILES[fila.identidad][0]}</span>
                    )}
                    {fila.revisada && (
                        <span className="fz-acc-chip" title={verTexto(fila.revisada.nota) || undefined}>
                            <Check aria-hidden="true" />Revisada por <b>{fila.revisada.por || 'alguien'}</b> el {dia(fila.revisada.at)}{fila.revisada.nota ? ` · «${verTexto(fila.revisada.nota)}»` : ''}
                        </span>
                    )}
                </div>
            )}

            {(hallazgos.length > 0 || otrasPistas.length > 0) && !fila.revisada && (
                <section className="fz-acc-bloque">
                    <h3><Search aria-hidden="true" />Lo que encontré</h3>
                    <ul className="fz-acc-pistas">
                        {hallazgos.map((h, i) => (
                            <li key={`h${i}`} className={h.fuerte ? 'is-fuerte' : ''}>
                                <span>
                                    <b>{h.texto}</b>
                                    <small>{verMonto(h.monto)} · {dia(h.fecha)}{h.pasarela ? ` · ${PASARELAS[h.pasarela] || h.pasarela}` : ''}</small>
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
                                    <small>{verMonto(p.monto)} · {dia(p.fecha)}{p.pasarela ? ` · ${PASARELAS[p.pasarela] || p.pasarela}` : ''}{p.ocupado ? ' · ya tiene otro cobro' : ''}</small>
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
                    <h3 id="acc-decision">¿Qué hacemos?</h3>
                    <div className="fz-acc-opciones" role="radiogroup" aria-labelledby="acc-decision">
                        {decisiones.map((d, i) => {
                            const Icono = ICONOS[d.id] || Zap;
                            return (
                                <button key={d.id} type="button" role="radio" aria-checked={elegida === d.id} title={d.desc || undefined}
                                    className={`fz-acc-op${elegida === d.id ? ' is-on' : ''}`} style={{ '--i': i }} onClick={() => setElegida(d.id)}>
                                    <Icono aria-hidden="true" /><span>{d.titulo}</span>
                                    {i === 0 && decisiones.length > 1 && <em role="img" aria-label="Sugerida" title="Sugerida"><Zap /></em>}
                                </button>
                            );
                        })}
                    </div>
                    {decision && (
                        <div className="fz-acc-hacer" key={decision.id}>
                            {decision.desc && <p className="fz-acc-que-pasa"><ArrowRight aria-hidden="true" />{decision.desc}</p>}
                            {decision.tipo === 'editor' && venta && (
                                <EditorVenta key={fila.clave} fila={fila} opciones={opciones}
                                    onCorregir={(id, cambios, aviso) => hacer((a) => a.corregir(id, cambios, aviso))} />
                            )}
                            {decision.tipo === 'nota' && (
                                <>
                                    <Input value={nota} name="nota" autoComplete="off" maxLength={500} placeholder="Nota (opcional)" aria-label="Nota"
                                        onChange={(e) => setNota(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') hacer((a) => a.revisar(true, nota.trim())); }} />
                                    <Button variant="primary" disabled={haciendo} onClick={() => hacer((a) => a.revisar(true, nota.trim()))}>Guardar</Button>
                                </>
                            )}
                            {decision.tipo === 'transferencia' && (
                                <>
                                    <Select label="A quién se le hizo la transferencia" value={quien} onChange={setQuien}
                                        options={[{ value: '', label: 'Se le hizo a…' }, ...(opciones?.transferido_a || []).map((o) => ({ value: o.clave, label: o.label }))]} />
                                    <Button variant="primary" disabled={haciendo || !quien} onClick={() => hacer((a) => a.corregir(venta.id,
                                        { monto: decision.monto, metodo_pago: medioTransferencia(opciones), transferido_a: quien },
                                        `Tomado el de bancos: transferencia de ${verMonto(decision.monto)}`))}>{HACER.transf}</Button>
                                </>
                            )}
                            {decision.tipo === 'directa' && (
                                <Button variant="primary" disabled={haciendo} onClick={() => hacer(decision.run)}>{haciendo ? '…' : HACER[decision.id] || 'Confirmar'}</Button>
                            )}
                            {decision.tipo === 'ficha' && <Button variant="primary" onClick={() => acciones.ficha(decision.seccion)}>Abrir la ficha</Button>}
                        </div>
                    )}
                </section>
            )}
        </Modal>
    );
};

export default Accionar;
