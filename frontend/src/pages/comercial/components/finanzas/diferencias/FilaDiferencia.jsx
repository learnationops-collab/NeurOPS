import { Zap } from 'lucide-react';
import { Chip } from '../../../../../components/standard';
import { verMonto } from '../app/montos';
import { COLOR_PASARELA, PASARELAS, TIPOS, dia, diaHora, emailDe, esCambio, nCobros, nombreDe, pendiente, pistaCorta, tipoDe } from './modelo';

/**
 * Una fila (Mario, 04/12/2026): el cliente, por qué procesador va (31/12/2026), qué pasó dicho con los dos lados (Equipo / Bancos), lo de
 * cada lado, la diferencia y un solo botón, «Accionar», que abre las decisiones.
 */
const Lado = ({ monto, sub }) => (monto == null ? <span className="fz-dl-monto fz-dl-falta">—</span> : (
    <span className="fz-dl-monto"><b>{verMonto(monto)}</b><small>{sub}</small></span>
));

const FilaDiferencia = ({ fila, pista, onAccionar }) => {
    const tipo = TIPOS[tipoDe(fila)];
    const venta = fila.venta;
    const cobros = fila.movimientos;
    const abierta = pendiente(fila);
    // El cobro pudo entrar por otra plataforma que la reportada: ahí Bancos dice cuál.
    const entroPor = cobros[0]?.pasarela && cobros[0].pasarela !== fila.pasarela ? `${PASARELAS[cobros[0].pasarela]} · ` : '';
    const transf = fila.transferencia;
    const dif = !cobros.length && transf && venta ? Math.round((transf.monto - venta.monto) * 100) / 100 : fila.diferencia;
    return (
        <div className={`fz-dl-fila${fila.revisada ? ' fz-dl-revisada' : ''}`}>
            <span className="fz-dl-cliente">
                <b title={nombreDe(fila)}>{nombreDe(fila)}</b>
                {/* El closer (Mario, 04/12/2026): a quién preguntarle; el correo, al pasar el mouse. */}
                {venta?.closer || venta?.setter ? (
                    <small className="fz-dl-closer" title={emailDe(fila) || undefined}>
                        {venta.closer && <>Closer <b>{venta.closer}</b></>}
                        {venta.closer && venta.setter && ' · '}
                        {venta.setter && <>Setter <b>{venta.setter}</b></>}
                    </small>
                ) : <small>{emailDe(fila) || '—'}</small>}
            </span>
            <span className="fz-dl-proc">
                <Chip color={COLOR_PASARELA[fila.pasarela]} subtle>{PASARELAS[fila.pasarela] || fila.pasarela || '—'}</Chip>
            </span>
            <span className="fz-dl-que" style={{ '--c': `var(--${fila.revisada ? 'text-muted' : tipo.tono})` }}>
                <b><i aria-hidden="true" />{fila.revisada ? 'Revisada' : tipo.label}</b>
                {esCambio(fila) && <small>Cambio de moneda</small>}
                {abierta && fila.conjunto ? (
                    <button type="button" className="fz-dl-pista" onClick={onAccionar} title="Ver y decidir">
                        Un pago de {verMonto(fila.conjunto.monto)} para {fila.conjunto.ventas.map((v) => v.nombre).join(' y ')}
                    </button>
                ) : abierta && pista && (
                    <button type="button" className="fz-dl-pista" onClick={onAccionar} title="Ver y decidir">{pistaCorta(pista, fila)}</button>
                )}
            </span>
            <Lado monto={venta ? venta.monto : null} sub={venta && `${diaHora(venta.fecha)}${venta.en_periodo ? '' : ' · otro mes'}`} />
            {/* Sin cobro en la pasarela pero con una transferencia de la misma persona: esa es la de bancos. */}
            {!cobros.length && transf ? <Lado monto={transf.monto} sub={`Transferencia · ${dia(transf.fecha)}`} /> : (
                <Lado monto={cobros.length ? fila.ingresado : null}
                    sub={cobros.length && `${entroPor}${cobros.length > 1 ? nCobros(cobros.length) : diaHora(cobros[0].fecha)}`} />
            )}
            <span className="fz-dl-dif" style={{ color: `var(--${dif > 0.004 ? 'success' : dif < -0.004 ? 'error' : 'text-muted'})` }}>
                {dif > 0.004 ? '+' : ''}{verMonto(dif)}
            </span>
            <span className="fz-dl-accion">
                {abierta ? (
                    <button type="button" className="btn btn--cta btn--sm" onClick={onAccionar}><Zap /> Accionar</button>
                ) : (
                    <button type="button" className="btn btn--linea btn--sm" onClick={onAccionar}>Ver</button>
                )}
            </span>
        </div>
    );
};

export default FilaDiferencia;
