import { useState } from 'react';
import { CalendarCheck, MessageCircle, TrendingUp, UserCheck } from 'lucide-react';
import { Button } from '../../../../components/standard';
import { Fichas } from '../../../comercial/components/MiniGraficos';
import { v } from '../../../comercial/components/PiezasAnalizar';
import { mensajeDeError, sincronizarMeta } from '../anuncios/marketingApi';
import { Barras } from './PanelesLectura';
import { SELLO, dia, div, metaDeClave, num, pct, pct1, sinDms, sinPalabra, usd, validado, veredicto, veredictoDeClave } from './cuentas';

/**
 * Lo que abre un sello o un renglón de «¿Coincide con Meta?» (ADR-W486): los dos lados de la comparación, renglón por
 * renglón, y por qué difieren. Cada cifra de Work abre su lista. `Ficha`: una palabra clave con su copy.
 */
const Sellito = ({ v: x }) => <span className={`sa-sello sa-${x}`}>{SELLO[x][0]} {SELLO[x][1]}</span>;
const Receta = ({ children, fuentes }) => (
    <div className="sa-receta"><span>{children}</span><div className="sa-fuentes">{fuentes.map((f) => <span key={f}>{f}</span>)}</div></div>
);
const Cab = ({ a, b }) => <div className="sa-cq sa-cq--cab"><span>{a}</span><span /><span /><span /><span>{b}</span></div>;
const Fila = ({ izq, a, signo, b, der, v: x = '' }) => (
    <div className={`sa-cq sa-${x}`}><span>{izq}</span><b>{a}</b><i>{signo}</i><b>{b}</b><span>{der}</span></div>
);
const Total = ({ a, b, v: x, extra }) => (
    <div className="sa-cq sa-cq--tot"><span>Total</span><b>{a}</b><i /><b>{b}</b><span><Sellito v={x} /> {extra}</span></div>
);
const Lectura = ({ children }) => <div className="sa-lectura">{children}</div>;
const Boton = ({ onClick, children }) => <button type="button" className="sa-cel" onClick={onClick}>{children}</button>;

const Conversaciones = ({ d, ver }) => {
    const { meta, work } = d;
    const m = work.sin_flujo_por_motivo;
    const rot = work.sin_flujo_rotulos;
    const verC = (valor, titulo) => () => ver('conversaciones', { valor, titulo });
    const sinReparto = meta.clic == null;
    return (
        <>
            <Receta fuentes={['Meta Ads · por clic y por vista', 'Work · ig_mensajes']}>
                Meta cuenta una conversación cuando alguien escribe después de 7 días sin escribir, y se la da al anuncio que <b>tocó en
                los últimos 7 días</b> o que <b>vio ese día</b>. Work cuenta con la misma regla a toda persona que escribió.
            </Receta>
            <div className="sa-cuadre">
                <Cab a="Meta" b="Work" />
                <Fila izq={<>Tocaron un anuncio de Setting<small>y escribieron dentro de los 7 días</small></>} a={num(meta.clic)} signo="≈"
                    b={<Boton onClick={verC('sin_historia', 'No vinieron de una historia')}>{num(work.sin_historia)}</Boton>}
                    der={<>No vinieron de una historia<small>palabra de anuncio, botón, foto u otro texto</small></>} v={veredicto(work.sin_historia, meta.clic)} />
                <Fila izq={<>Vieron el anuncio sin tocarlo<small>y escribieron ese día</small></>} a={num(meta.vista)} signo="≈"
                    b={<Boton onClick={verC('historia', 'Escribieron una palabra de historia')}>{num(work.historia)}</Boton>}
                    der={<>Escribieron una palabra de historia<small>{work.historias.map(([k, n]) => `${k} ${n}`).join(' · ')}</small></>}
                    v={veredicto(work.historia, meta.vista)} />
                <Fila izq={<>Anuncios de otros embudos<small>workshop y landings</small></>} a={num(meta.otros_embudos)} signo="" b="—" der="No son de Setting" v="gris" />
                <Total a={num(meta.conversaciones)} b={num(work.conversaciones)} v={veredicto(work.conversaciones, meta.conversaciones)} />
            </div>
            {sinReparto
                ? <Lectura><b>Falta el reparto por clic y por vista de este período.</b> Volvé a sincronizar Meta (Herramientas › Conexión con Meta) para comparar cada lado.</Lectura>
                : <Lectura><b>El total se compara con el total.</b> Meta le da al anuncio a quien lo vio y después escribió desde una historia; Work se la da a la historia. Por eso se comparan clic con «no vinieron de una historia» y vista con «palabra de historia».</Lectura>}
            <div className="sa-dos">
                <div>
                    <span className="tc-rot">Las {num(work.sin_historia)} que no vinieron de una historia</span>
                    <Barras total={work.sin_historia} onAbrir={(k) => {
                        const valor = k === 'Palabra de anuncio' ? 'anuncio' : Object.keys(rot).find((x) => rot[x] === k);
                        ver('conversaciones', { valor, titulo: k });
                    }} items={[['Palabra de anuncio', work.con_palabra, 'var(--brand-secondary)'], [rot.manychat, m.manychat, 'var(--warning)'],
                        [rot.texto, m.texto, 'var(--text-muted)'], [rot.adjunto, m.adjunto, 'var(--text-muted)']]} />
                </div>
                <div>
                    <span className="tc-rot">Qué falta para cuadrar persona por persona</span>
                    <p className="t-cap tc-mut" style={{ lineHeight: 1.55 }}>Meta dice de qué anuncio viene solo cuando se escribe desde el botón del anuncio (1 de cada 4 mensajes). Para el resto, el reparto por palabra clave es el de lo que escribieron.</p>
                </div>
            </div>
        </>
    );
};

const Gasto = ({ d, ver }) => {
    const { meta, setting: s } = d;
    const landings = sinDms(d);
    const sinPal = sinPalabra(d);
    const porClave = d.claves.filter((c) => c.gasto || c.meta_gasto);
    return (
        <>
            <Receta fuentes={['Meta Ads · por anuncio', 'Work · meta_gastos_diarios']}>
                Meta: lo gastado en los anuncios del embudo Setting. Work: el mismo gasto, repartido por la palabra clave de cada anuncio.
            </Receta>
            <div className="sa-cuadre">
                <Cab a="Meta" b="Work" />
                {porClave.map((c) => {
                    const suyas = landings.filter((l) => l.clave === c.clave);
                    return (
                        <Fila key={c.clave} izq={c.nombre} a={usd(c.meta_gasto)} signo={validado(veredicto(c.gasto, c.meta_gasto)) ? '=' : '≠'}
                            b={<Boton onClick={() => ver('gasto', { clave: c.clave, titulo: `Gasto · ${c.nombre}` })}>{usd(c.gasto)}</Boton>}
                            der={suyas.length ? <>{c.nombre}<small>suma {usd(suyas.reduce((a, l) => a + l.gasto, 0))} de {suyas.map((l) => l.campana).join(', ')}, que casi no traen DMs</small></> : c.nombre}
                            v={veredicto(c.gasto, c.meta_gasto)} />
                    );
                })}
                {sinPal.map((c) => (
                    <Fila key={c.anuncio} izq={c.anuncio} a={usd(c.gasto)} signo="≠" b="—" der={<>Sin palabra en Work<small>el anuncio no tiene palabra clave cargada</small></>} v="mal" />
                ))}
                <Total a={usd(meta.gasto)} b={usd(s.gasto)} v={veredicto(s.gasto, meta.gasto)} extra={meta.gasto - s.gasto > 0.5 ? `faltan ${usd(meta.gasto - s.gasto)}` : null} />
            </div>
            {(sinPal.length > 0 || landings.length > 0) && (
                <Lectura>
                    {sinPal.length > 0 && <><b>Cargarle la palabra clave a {sinPal.map((c) => c.anuncio.split('|')[0].trim()).filter((x, i, a) => a.indexOf(x) === i).join(', ')}</b> (Herramientas › Etiquetar anuncios). </>}
                    {landings.map((l) => {
                        const c = d.claves.find((x) => x.clave === l.clave);
                        return c && <span key={l.campana}><b>{l.campana}</b> le sube a {c.nombre} el costo por cualificado de {usd(div(c.gasto - l.gasto, c.cualificados))} a {usd(div(c.gasto, c.cualificados))}. </span>;
                    })}
                </Lectura>
            )}
        </>
    );
};

const Cualificacion = ({ d, ver }) => {
    const { setting: s, setters } = d;
    return (
        <>
            <Receta fuentes={['Marketing · entradas de Setting', 'Reporte de setters · canal anuncios']}>
                Desde el 09/12 los dos usan la regla de Marketing para decidir quién está cualificado (ADR-W465). Lo que cambia es qué se cuenta como entrante.
            </Receta>
            <div className="sa-cuadre">
                <Cab a="Marketing" b="Reporte de setters" />
                <Fila izq={<>Entrantes<small>la primera vez que escribió cada palabra</small></>}
                    a={<Boton onClick={() => ver('entrantes', { titulo: 'Entrantes' })}>{num(s.entrantes)}</Boton>} signo="≈" b={num(setters.entrantes)}
                    der={<>Entrantes<small>contactos del día en el Inbox, canal anuncios</small></>} v={veredicto(setters.entrantes, s.entrantes)} />
                <Fila izq="Cualificados" a={<Boton onClick={() => ver('cualificados', { titulo: 'Cualificados' })}>{num(s.cualificados)}</Boton>} signo="≈"
                    b={num(setters.cualificados)} der="Leads − no leads" v={veredicto(setters.cualificados, s.cualificados)} />
                <Total a={pct1(s.cualificados, s.entrantes)} b={pct1(setters.cualificados, setters.entrantes)}
                    v={veredicto(div(setters.cualificados, setters.entrantes), div(s.cualificados, s.entrantes))} />
            </div>
            <Lectura>
                <b>Los setters cuentan a la persona el día en que escribe al Inbox; Marketing, el día en que escribió la palabra.</b> Quien escribe la
                palabra un día y contesta al siguiente cae en días distintos: el % se parece aunque las cantidades no.
            </Lectura>
        </>
    );
};

const Claves = ({ d, ver, clave }) => {
    const filas = d.claves.filter((c) => (clave ? c.clave === clave : metaDeClave(c)));
    const conReparto = d.meta.clic != null;
    return (
        <>
            <Receta fuentes={['Meta Ads · por clic y por vista', 'Work · flujos por palabra']}>
                Meta reparte por el anuncio que la persona tocó o vio. Work, por la palabra que escribió. Se compara lo que Meta cuenta
                {conReparto ? ' por clic' : ''} con las conversaciones nuevas que escribieron esa palabra.
            </Receta>
            <div className="sa-tw">
                <table>
                    <thead><tr><th>Palabra</th><th>Meta · clic</th><th>Meta · vista</th><th>Meta · total</th><th>Work · escribieron</th><th>Diferencia</th><th /><th style={{ textAlign: 'left' }}>Por qué</th></tr></thead>
                    <tbody>
                        {filas.map((c) => {
                            const x = veredictoDeClave(c);
                            const dif = metaDeClave(c) - c.conversaciones;
                            return (
                                <tr key={c.clave}>
                                    <td><b>{c.nombre}</b></td><td>{num(c.meta_clic)}</td><td>{num(c.meta_vista)}</td><td>{num(c.meta_mensajes)}</td>
                                    <td><Boton onClick={() => ver('conversaciones', { clave: c.clave, valor: 'anuncio', titulo: `Escribieron ${c.nombre}` })}>{num(c.conversaciones)}</Boton></td>
                                    <td>{dif > 0 ? `−${dif}` : `+${-dif}`}</td><td><Sellito v={x} /></td>
                                    <td className="sa-porque">{x === 'robusto' ? 'Igual a Meta.' : x === 'ok' ? 'Validado: menos de 5% de diferencia.' : !c.conversaciones ? `Nadie escribió ${c.nombre}: revisar que el anuncio pida esa palabra.`
                                        : dif > 0 ? `${dif} tocaron el anuncio y escribieron otra cosa: el botón de ManyChat, una foto u otro texto.`
                                            : `${-dif} escribieron ${c.nombre} sin que Meta se lo atribuya al anuncio (lo vieron antes, o desde una historia).`}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            <div className="sa-lectura">
                <Boton onClick={() => ver('conversaciones', { valor: 'sin_flujo', titulo: 'Escribieron y no entraron a un flujo' })}>Ver los {num(d.work.sin_flujo)} que escribieron otra cosa →</Boton>
            </div>
        </>
    );
};

const Dias = ({ d, ver }) => {
    const max = Math.max(...d.dias.map((x) => Math.max(x.meta || 0, x.work)), 1);
    const conDato = d.dias.filter((x) => x.meta != null);
    const sm = conDato.reduce((a, x) => a + x.meta, 0);
    const sw = conDato.reduce((a, x) => a + x.work, 0);
    return (
        <>
            <Receta fuentes={['Meta · día de la impresión', 'Work · día del mensaje']}>
                Meta anota cada conversación el día en que la persona <b>vio el anuncio</b>, que puede ser hasta 7 días antes. Work, el día en
                que llegó el mensaje. Por eso un día alto en Work suele tener días bajos antes: el período cuadra aunque los días no.
            </Receta>
            <div className="sa-tw">
                <table>
                    <thead><tr><th>Día</th><th>Meta</th><th>Work</th><th style={{ textAlign: 'left' }}>Comparación</th><th>Diferencia</th><th /></tr></thead>
                    <tbody>
                        {d.dias.map((x) => (
                            <tr key={x.fecha}>
                                <td>{dia(x.fecha)}</td><td>{num(x.meta)}</td>
                                <td><Boton onClick={() => ver('conversaciones', { valor: x.fecha, titulo: `Conversaciones del ${dia(x.fecha)}` })}>{x.work}</Boton></td>
                                <td style={{ minWidth: 180 }}>
                                    <span className="sa-pista" style={{ '--c': 'var(--text-muted)', marginBottom: 3 }}><i style={{ width: `${(100 * (x.meta || 0)) / max}%` }} /></span>
                                    <span className="sa-pista"><i style={{ width: `${(100 * x.work) / max}%` }} /></span>
                                </td>
                                <td>{x.meta == null ? '—' : `${x.work - x.meta > 0 ? '+' : ''}${x.work - x.meta}`}</td>
                                <td><Sellito v={veredicto(x.work, x.meta)} /></td>
                            </tr>
                        ))}
                        <tr className="sa-suma"><td>Período</td><td>{num(sm)}</td><td>{num(sw)}</td><td /><td>{sw - sm > 0 ? '+' : ''}{sw - sm}</td><td><Sellito v={veredicto(sw, sm)} /></td></tr>
                    </tbody>
                </table>
            </div>
        </>
    );
};

const Faltante = ({ d, recargar }) => {
    const [estado, setEstado] = useState(null);
    const dias = d.meta.dias_sin_dato;
    const pedir = async () => {
        setEstado('pidiendo');
        try {
            const n = Math.round((new Date(d.hasta) - new Date(d.desde)) / 86400000) + 1;
            await sincronizarMeta(Math.min(n, 30), d.hasta);
            setEstado('listo');
            recargar();
        } catch (e) {
            setEstado(mensajeDeError(e, 'Meta no respondió.'));
        }
    };
    return (
        <>
            <Receta fuentes={['meta_gastos_diarios']}>
                {dias.length ? <>Meta no tiene conversaciones guardadas para {dias.map(dia).join(', ')}: se sincronizaron antes de que Work las guardara. El gasto sí está.</> : null}
                {d.meta.clic == null ? <> Tampoco está el reparto por clic y por vista (se guarda desde el 10/12/2026).</> : null}
                {' '}Mientras falte, el período compara de menos.
            </Receta>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <Button variant="primary" onClick={pedir} disabled={estado === 'pidiendo'}>
                    {estado === 'pidiendo' ? 'Pidiendo a Meta…' : 'Pedírselo de nuevo a Meta'}
                </Button>
                {estado && estado !== 'pidiendo' && <span className="t-cap tc-mut">{estado === 'listo' ? 'Listo: se actualizó el período.' : estado}</span>}
            </div>
        </>
    );
};

export const CUADRES = {
    conversaciones: ['¿Coincide con Meta?', 'Conversaciones', Conversaciones],
    gasto: ['¿Coincide con Meta?', 'Gasto', Gasto],
    cualificacion: ['¿Coincide con los setters?', '% cualificados', Cualificacion],
    claves: ['¿Coincide con Meta?', 'Por palabra clave', Claves],
    dias: ['¿Coincide con Meta?', 'Día por día', Dias],
    faltante: ['Dato que falta', 'Meta sin dato', Faltante],
};

/** El copy con lo que dice a quién le habla, marcado. */
const MARCAR = /(médic[oa]s?|doctor[ae]?s?|residentes?|examen de residencia|USMLE|Step 1|Step 2|estudiantes?)/gi;
const Copy = ({ texto }) => (
    <p>{texto.split(MARCAR).map((t, i) => (i % 2 ? <mark key={i}>{t}</mark> : t))}</p>
);

export const Ficha = ({ d, clave, ver, cuadre }) => {
    const c = d.claves.find((x) => x.clave === clave);
    if (!c) return null;
    const x = veredictoDeClave(c);
    const abrir = (que, rot) => () => ver(que, { clave, titulo: `${rot} · ${c.nombre}` });
    return (
        <>
            {c.copy ? (
                <div className="sa-copy">
                    <span className="tc-rot">El copy · {c.copy.anuncio} · lo marcado es a quién le habla</span>
                    <Copy texto={c.copy.texto} />
                </div>
            ) : <p className="t-cap tc-mut">Meta no trae el texto de estos anuncios.</p>}
            <Fichas className="mg-tira--panel" items={[
                { clave: 'e', Icono: MessageCircle, rot: 'Entrantes', valor: num(c.entrantes), color: v('info'), onClick: abrir('entrantes', 'Entrantes') },
                { clave: 'c', Icono: UserCheck, rot: 'Cualificados', valor: `${pct(c.cualificados, c.entrantes) ?? '—'}% · ${usd(div(c.gasto, c.cualificados))}`,
                    pct: pct(c.cualificados, c.entrantes), color: v('success'), onClick: abrir('cualificados', 'Cualificados') },
                { clave: 'a', Icono: CalendarCheck, rot: 'Agendas', valor: c.agendas ? `${c.agendas} · ${usd(div(c.gasto, c.agendas))}` : '0',
                    pct: pct(c.agendas, c.cualificados), color: v('info'), onClick: abrir('agendas', 'Agendas') },
                { clave: 'v', Icono: TrendingUp, rot: 'Ventas', valor: c.ventas ? `${c.ventas} · ${usd(div(c.gasto, c.ventas))}` : '0',
                    color: v('brand-secondary'), onClick: abrir('ventas', 'Ventas') },
            ]} />
            <div className="sa-dos">
                <div>
                    <span className="tc-rot">Por qué no califican</span>
                    {c.respuestas.length ? <Barras items={c.respuestas.map(([k, n]) => [k, n])} total={c.descalificados}
                        onAbrir={(k) => ver('respuesta', { clave, valor: k, titulo: `Respondieron «${k}» · ${c.nombre}` })} />
                        : <p className="t-cap tc-mut">Sin descalificados.</p>}
                </div>
                <div>
                    <span className="tc-rot">De dónde son sus agendas</span>
                    {c.paises.length ? <Barras items={c.paises.map(([p, n]) => [(d.paises.find((x) => x.key === p) || {}).label || p, n, 'var(--info)'])} total={c.agendas}
                        onAbrir={(label) => {
                            const p = d.paises.find((x) => x.label === label);
                            ver('pais', { clave, valor: p?.key || label, titulo: `Agendas de ${label} · ${c.nombre}` });
                        }} />
                        : <p className="t-cap tc-mut">Sin agendas.</p>}
                </div>
            </div>
            <div className="sa-vf">
                <button type="button" className={`sa-vf-fila sa-${x}`} onClick={() => cuadre(`clave:${clave}`)}>
                    <i>{SELLO[x][0]}</i>
                    <span className="sa-vf-que"><b>Conversaciones contra Meta</b>
                        <small>Meta {num(metaDeClave(c))}{c.meta_clic != null ? ' por clic' : ''} · Work {num(c.conversaciones)} escribieron {c.nombre}</small></span>
                    <span className="sa-vf-par">{SELLO[x][1]}</span>
                </button>
            </div>
        </>
    );
};

export { Claves };
