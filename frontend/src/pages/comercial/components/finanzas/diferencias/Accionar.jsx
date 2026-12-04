import { useState } from 'react';
import { AlertTriangle, ArrowRight, Landmark, Link2, Users, Zap } from 'lucide-react';
import { Button, Input, Modal, ModalHeader } from '../../../../../components/standard';
import { money } from '../app/modelo';
import EditorVenta from './EditorVenta';
import { PASARELAS, TIPOS, comisionDe, dia, nCobros, nombreDe, pendiente, tipoDe } from './modelo';

/**
 * «Accionar» (Mario, 04/12/2026): una fila por vez, los dos lados juntos (Equipo y Bancos), con qué
 * otra fila suelta puede ir y las decisiones posibles, la más probable primero. Al resolver pasa sola a
 * la siguiente pendiente; «Saltar» la deja para después.
 */
const DEBILES = {
    nombre: 'Unidos por el nombre: el correo es otro.',
    nombre_otro_cliente: 'Unidos por el nombre: el correo es de otro cliente.',
    correo_parcial: 'El correo quedó cortado en el sistema.',
};

const Lado = ({ titulo, icono, vacio, children }) => (
    <div className={`fz-acc-lado${vacio ? ' fz-acc-lado--vacio' : ''}`}>
        <small>{icono}{titulo}</small>
        {vacio ? <p className="fz-acc-falta">{vacio}</p> : children}
    </div>
);

/** Lo que se puede hacer con la fila, la más probable primero. */
const decisionesDe = (fila) => {
    const v = fila.venta;
    const s = fila.sugerencia;
    if (fila.revisada) return [{ id: 'volver', titulo: 'Volver a pendientes', tipo: 'directa', run: (a) => a.revisar(false) }];
    if (fila.estado === 'coincide') return v ? [{ id: 'editar', titulo: 'Editar lo reportado', desc: 'Monto, fecha o medio', tipo: 'editor' }] : [];
    const ok = (desc) => ({ id: 'ok', titulo: 'Ya lo revisé', desc, tipo: 'nota' });
    const lista = [];
    if (fila.estado === 'monto_distinto') {
        lista.push({ id: 'usar', titulo: `Corregir equipo a ${money(fila.ingresado)}`, desc: 'Lo que entró en bancos pasa a ser lo reportado',
            tipo: 'directa', run: (a) => a.corregir(v.id, { monto: fila.ingresado }, `Corregida a ${money(fila.ingresado)}`) });
        lista.push(ok('La diferencia está bien así'));
        lista.push({ id: 'editar', titulo: 'Editar a mano', desc: 'Otro monto, fecha o medio', tipo: 'editor' });
        return lista;
    }
    if (s) {
        lista.push({ id: 'medio', titulo: `Fue por ${s.metodo_pago}`, desc: 'Se reportó con la otra plataforma: cambiar el medio',
            tipo: 'directa', run: (a) => a.corregir(s.venta_id, { metodo_pago: s.metodo_pago }, `La venta pasó a ${s.metodo_pago}`) });
    }
    if (fila.estado === 'sin_ingreso') {
        lista.push({ id: 'editar', titulo: 'Cambiar medio o monto', desc: 'Si fue transferencia u otro medio', tipo: 'editor' });
        if (fila.cliente_id) lista.push({ id: 'ficha', titulo: 'Ver la ficha', desc: 'Revisar sus pagos', tipo: 'ficha', seccion: null });
        lista.push(ok('Ej: todavía no pagó'));
    } else if (fila.estado === 'sin_reportar') {
        if (fila.cliente_id) lista.push({ id: 'ficha', titulo: 'Cargar el pago en su ficha', desc: 'Así entra en equipo', tipo: 'ficha', seccion: 'pagos' });
        lista.push(ok(fila.cliente_id ? 'Ej: no es una venta' : 'Su correo no es de ningún cliente: no es una venta o falta cargarla'));
    }
    return lista;
};

const Accionar = ({ fila, pistas, opciones, posicion, onCerrar, onSaltar, acciones }) => {
    const decisiones = decisionesDe(fila);
    const [elegida, setElegida] = useState(decisiones[0]?.id || null);
    const [nota, setNota] = useState('');
    const [haciendo, setHaciendo] = useState(false);
    const venta = fila.venta;
    const cobros = fila.movimientos;
    const tipo = TIPOS[tipoDe(fila)];
    const comision = comisionDe(cobros);
    const decision = decisiones.find((d) => d.id === elegida);
    const unibles = pistas.filter((p) => p.fila && pendiente(p.fila) && !p.ocupado);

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
                <Lado titulo="Equipo" icono={<Users />} vacio={!venta && 'No lo reportó nadie'}>
                    {venta && (
                        <>
                            <b className="fz-acc-monto">{money(venta.monto)}</b>
                            <span>{dia(venta.fecha)} · {venta.metodo_pago}{venta.en_periodo ? '' : ' · otro mes'}</span>
                            {venta.email && <span className="fz-acc-mut">{venta.email}</span>}
                        </>
                    )}
                </Lado>
                <Lado titulo="Bancos" icono={<Landmark />} vacio={!cobros.length && `No está en ${PASARELAS[fila.pasarela] || 'bancos'}`}>
                    {cobros.length > 0 && (
                        <>
                            <b className="fz-acc-monto">{money(fila.ingresado)}</b>
                            <span>{PASARELAS[fila.pasarela]} · {dia(cobros[0].fecha)}{cobros.length > 1 ? ` · ${nCobros(cobros.length)}` : ''}</span>
                            {cobros.map((m) => (
                                <span key={m.id} className="fz-acc-mut">{m.nombre || 'Sin nombre'}{m.email ? ` · ${m.email}` : ''}</span>
                            ))}
                            {comision != null && <span className="fz-acc-mut">Comisión {money(comision)} · llegó {money(fila.ingresado - comision)}</span>}
                        </>
                    )}
                </Lado>
            </div>
            {venta && cobros.length > 0 && (
                <p className="fz-acc-dif">Diferencia <b style={{ color: `var(--${fila.diferencia > 0.004 ? 'success' : fila.diferencia < -0.004 ? 'error' : 'text-muted'})` }}>
                    {fila.diferencia > 0.004 ? '+' : ''}{money(fila.diferencia)}</b></p>
            )}
            {DEBILES[fila.identidad] && <p className="fz-acc-aviso"><AlertTriangle />{DEBILES[fila.identidad]}</p>}
            {fila.revisada && (
                <p className="fz-acc-mut">Revisada por {fila.revisada.por || 'alguien'} el {dia(fila.revisada.at)}{fila.revisada.nota ? ` · «${fila.revisada.nota}»` : ''}</p>
            )}

            {pistas.length > 0 && !fila.revisada && (
                <section className="fz-acc-bloque">
                    <h3>Puede ir con</h3>
                    <ul className="fz-acc-pistas">
                        {pistas.map((p) => (
                            <li key={p.clave}>
                                <span>
                                    <b>{p.nombre || 'Sin nombre'}</b> · {money(p.monto)} · {dia(p.fecha)}{p.pasarela ? ` · ${PASARELAS[p.pasarela] || p.pasarela}` : ''}
                                    <small>{p.razones.join(' · ')}{p.ocupado ? ' · ya va con otra' : ''}</small>
                                </span>
                                {unibles.includes(p) && (
                                    <Button icon={<Link2 />} disabled={haciendo} onClick={() => hacer((a) => a.unir(p.fila))}>Es esta</Button>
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
