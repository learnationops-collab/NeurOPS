import { useState } from 'react';
import { CalendarCheck, Coins, MessageCircle, TrendingUp, UserCheck, Users, XCircle } from 'lucide-react';
import { Fichas } from '../../../comercial/components/MiniGraficos';
import { Panel, PanelCab, Tabs, Tile, v } from '../../../comercial/components/PiezasAnalizar';
import {
    REGLA, SELLO, dia, div, metaDeClave, num, pct, pct1, peor, sinPalabra, usd, validado, veredicto, veredictoDeClave,
} from './cuentas';

/** El sello de una comparación: abre su cuadre. */
export const Sello = ({ v: ver, onClick, titulo }) => (
    <button type="button" className={`sa-sello sa-${ver}`} onClick={onClick} title={titulo}>
        {SELLO[ver][0]} {SELLO[ver][1]}
    </button>
);

/** Los cuatro tiles (ADR-W486): conversaciones, % cualificados, costo por cualificado y por venta, cada uno con su sello. */
export const Tiles = ({ d, ver, cuadre }) => {
    const { meta, work, setting: s, setters } = d;
    const pctMk = div(s.cualificados, s.entrantes);
    const pctSt = div(setters.cualificados, setters.entrantes);
    return (
        <div className="tc-kpis">
            <Tile label="Conversaciones" valor={num(meta.conversaciones)} color={v('brand-secondary')}
                help="Las que cuenta Meta (una persona que escribe después de 7 días sin escribir). El sello compara con las que llegaron a Work, con la misma regla."
                humo={[v('brand-secondary'), v('info'), v('brand-primary'), v('brand-navy')]}
                ver={() => ver('conversaciones', { titulo: 'Conversaciones nuevas en Work' })}
                sub={<>
                    <Sello v={veredicto(work.conversaciones, meta.conversaciones)} onClick={() => cuadre('conversaciones')}
                        titulo={`Work: ${num(work.conversaciones)}`} />
                    <Fichas items={[
                        { clave: 'work', Icono: MessageCircle, rot: 'En Work', valor: num(work.conversaciones), color: v('success'),
                            pct: pct(work.conversaciones, meta.conversaciones), onClick: () => cuadre('conversaciones') },
                        { clave: 'sinflujo', Icono: XCircle, rot: 'Sin flujo', valor: num(work.sin_flujo), color: v('warning'),
                            pct: pct(work.sin_flujo, work.conversaciones),
                            onClick: () => ver('conversaciones', { valor: 'sin_flujo', titulo: 'Escribieron y no entraron a un flujo' }) },
                    ]} />
                </>} />
            <Tile label="Cualificados" valor={pct1(s.cualificados, s.entrantes)} color={v('success')}
                help="Sobre los entrantes por palabra clave de anuncio. El sello compara con el reporte de los setters (canal anuncios)."
                humo={[v('success'), v('info'), v('brand-primary'), v('success')]}
                ver={() => ver('cualificados', { titulo: 'Cualificados' })}
                sub={<>
                    <Sello v={veredicto(pctSt, pctMk)} onClick={() => cuadre('cualificacion')} titulo={`Setters: ${pct1(setters.cualificados, setters.entrantes)}`} />
                    <Fichas items={[
                        { clave: 'personas', Icono: UserCheck, rot: 'Personas', valor: num(s.cualificados), pct: pctMk && pctMk * 100,
                            color: v('success'), onClick: () => ver('cualificados', { titulo: 'Cualificados' }) },
                        { clave: 'setters', Icono: Users, rot: 'Setters', valor: pct1(setters.cualificados, setters.entrantes),
                            pct: pctSt && pctSt * 100, color: v('info'), onClick: () => cuadre('cualificacion') },
                    ]} />
                </>} />
            <Tile label="Costo por cualificado" valor={usd(div(s.gasto, s.cualificados))} color={v('brand-primary')}
                help="Gasto de los anuncios de Setting que Work reparte por palabra clave, dividido los cualificados. El sello compara ese gasto con el de Meta."
                humo={[v('brand-primary'), v('brand-secondary'), v('info'), v('brand-navy')]}
                ver={() => ver('gasto', { titulo: 'Gasto por anuncio' })}
                sub={<>
                    <Sello v={veredicto(s.gasto, meta.gasto)} onClick={() => cuadre('gasto')} titulo={`Meta: ${usd(meta.gasto)}`} />
                    <Fichas items={[
                        { clave: 'gasto', Icono: Coins, rot: 'Gasto', valor: usd(s.gasto), color: v('brand-secondary'), onClick: () => cuadre('gasto') },
                        { clave: 'entrante', Icono: MessageCircle, rot: 'Por entrante', valor: usd(div(s.gasto, s.entrantes)), color: v('info') },
                    ]} />
                </>} />
            <Tile label="Costo por venta" valor={usd(div(s.gasto, s.ventas))} color={v('warning')}
                help="Gasto dividido las ventas de personas que entraron por Setting en el período."
                humo={[v('warning'), v('brand-secondary'), v('success'), v('brand-navy')]}
                ver={() => ver('ventas', { titulo: 'Ventas' })}
                sub={<Fichas items={[
                    { clave: 'agendas', Icono: CalendarCheck, rot: 'Agendas', valor: `${s.agendas} · ${usd(div(s.gasto, s.agendas))}`,
                        pct: pct(s.agendas, s.cualificados), color: v('info'), onClick: () => ver('agendas', { titulo: 'Agendas' }) },
                    { clave: 'cash', Icono: TrendingUp, rot: 'New cash', valor: usd(s.new_cash), color: v('success'),
                        onClick: () => ver('new_cash', { titulo: 'New cash' }) },
                ]} />} />
        </div>
    );
};

const PASOS = [
    ['Entrantes', (x) => x.entrantes, 'entrantes'],
    ['Respondieron', (x) => x.entrantes - x.sin_respuesta, 'respondieron'],
    ['Cualificados', (x) => x.cualificados, 'cualificados'],
    ['Agendas', (x) => x.agendas, 'agendas'],
    ['Ventas', (x) => x.ventas, 'ventas'],
];
const ANCHO_MIN = 9;

/** El embudo por persona, en bandas que se angostan (como el de Closing), cortado por palabra clave. */
export const Embudo = ({ d, ver }) => {
    const [corte, setCorte] = useState('todas');
    const principales = d.claves.filter((c) => c.entrantes >= 20).slice(0, 5);
    const base = corte === 'todas' ? d.setting : d.claves.find((c) => c.clave === corte) || d.setting;
    const clave = corte === 'todas' ? undefined : corte;
    const pasos = PASOS.map(([nom, n, que]) => ({ nom, n: n(base), que }));
    const tope = pasos[0].n;
    const ancho = (n) => (tope && n > 0 ? Math.max(ANCHO_MIN, (100 * n) / tope) : ANCHO_MIN);
    const tasas = pasos.map((p, i) => (i ? pct(p.n, pasos[i - 1].n) : null));
    const cuello = tasas.reduce((m, t, i) => (i >= 2 && t != null && (m == null || t < tasas[m]) ? i : m), null);
    const gasto = corte === 'todas' ? d.setting.gasto : base.gasto;
    const ops = [['todas', <>Todas<span className="tc-cuenta">{d.setting.entrantes}</span></>], ...principales.map((c) => [c.clave, c.nombre])];
    const suf = clave ? ` · ${clave}` : '';
    return (
        <Panel id="p-embudo" className="tc-c7" cab={
            <PanelCab titulo="Embudo" ayuda="Por persona: cada una cuenta una vez por palabra. El % es cuántas pasaron del paso anterior. Tocá una banda para ver la lista.">
                <Tabs valor={corte} onChange={setCorte} ops={ops} aria="Palabra clave" />
            </PanelCab>
        }>
            <div className="tc-emb" key={corte}>
                {pasos.map((p, i) => {
                    const arriba = ancho(p.n);
                    const abajo = pasos[i + 1] ? ancho(pasos[i + 1].n) : Math.max(ANCHO_MIN, arriba * 0.82);
                    return (
                        <div key={p.nom} className="tc-emb-paso">
                            <span className="tc-emb-id"><span className="tc-emb-nom">{p.nom}</span><b className="tc-emb-n">{num(p.n)}</b></span>
                            <button type="button" className="tc-emb-banda" aria-label={`${p.nom}: ${p.n}. Ver la lista`}
                                onClick={() => ver(p.que, { clave, titulo: `${p.nom}${suf}` })}>
                                <i style={{ '--a': `${(100 - arriba) / 2}%`, '--b': `${(100 - abajo) / 2}%`, '--i': i, opacity: p.n ? 1 : 0.25,
                                    '--c': `color-mix(in oklab, var(--ramp-a), var(--ramp-b) ${i * 25}%)` }} />
                            </button>
                            <span className="tc-emb-tasa" data-cuello={i === cuello ? '1' : undefined}
                                title={i ? `${p.n} de ${pasos[i - 1].n} · ${pasos[i - 1].nom}` : undefined}>
                                {i > 0 && <b>{tasas[i] == null ? '—' : `${tasas[i]}%`}</b>}
                                {i >= 2 && p.n > 0 && gasto > 0 && <small className="tc-mut">{usd(gasto / p.n)} c/u</small>}
                                {i === cuello && <span className="tc-chip tc-chip--dn" title="El paso donde más personas se caen">Cuello</span>}
                            </span>
                        </div>
                    );
                })}
            </div>
            <div className="tc-fuera">
                {[['sin_respuesta', 'Sin responder', base.sin_respuesta], ['conversando', 'En conversación', base.conversando],
                    ['descalificados', 'Descalificados', base.descalificados]].map(([que, rot, n]) => (
                    <button key={que} type="button" className="tc-fuera-celda" onClick={() => ver(que, { clave, titulo: `${rot}${suf}` })}>
                        {rot} <b>{num(n)}</b>
                    </button>
                ))}
            </div>
        </Panel>
    );
};

/** Cada renglón compara dos fuentes; tocarlo abre de dónde sale la diferencia. */
export const filasDeVerificacion = (d) => {
    const { meta, work, setting: s, setters } = d;
    const conMeta = d.claves.filter((c) => metaDeClave(c));
    const deClaves = conMeta.map(veredictoDeClave);
    const malas = conMeta.filter((c) => !validado(veredictoDeClave(c)));
    const gastoClaves = d.claves.filter((c) => c.gasto || c.meta_gasto).map((c) => veredicto(c.gasto, c.meta_gasto));
    const sinPal = sinPalabra(d);
    const conDato = d.dias.filter((x) => x.meta != null);
    const difDias = conDato.filter((x) => veredicto(x.work, x.meta) === 'mal').length;
    const sm = conDato.reduce((a, x) => a + x.meta, 0);
    const sw = conDato.reduce((a, x) => a + x.work, 0);
    return [
        { v: veredicto(work.conversaciones, meta.conversaciones), que: 'Mensajes entrantes', sub: 'Conversaciones nuevas de Meta contra las que llegaron a Work',
            par: <><b>{num(meta.conversaciones)}</b> · {num(work.conversaciones)}</>, abre: 'conversaciones' },
        { v: veredicto(s.gasto, meta.gasto), que: 'Gasto',
            sub: sinPal.length ? `${sinPal.length} anuncios de Setting sin palabra clave` : 'Meta contra el que reparte Work por palabra',
            par: <><b>{usd(meta.gasto)}</b> · {usd(s.gasto)}</>, abre: 'gasto' },
        { v: peor(gastoClaves), que: 'Gasto por palabra clave', sub: 'El de Meta de cada palabra contra el que reparte Work',
            par: <><b>{gastoClaves.filter(validado).length}</b> de {gastoClaves.length}</>, abre: 'gasto' },
        { v: veredicto(div(setters.cualificados, setters.entrantes), div(s.cualificados, s.entrantes)), que: '% cualificados',
            sub: 'Marketing contra el reporte de los setters', par: <><b>{pct1(s.cualificados, s.entrantes)}</b> · {pct1(setters.cualificados, setters.entrantes)}</>,
            abre: 'cualificacion' },
        { v: peor(deClaves), que: 'Mensajes por palabra clave',
            sub: malas.length ? `${malas.map((c) => c.nombre).join(', ')} sin validar` : 'Todas validadas contra Meta',
            par: <><b>{conMeta.length - malas.length}</b> de {conMeta.length} validadas</>, abre: 'claves' },
        { v: work.sin_flujo ? 'rev' : 'robusto', que: 'Escribieron y no entraron',
            sub: `${num(work.sin_flujo_por_motivo.manychat)} tocaron un botón de ManyChat`, par: <b>{num(work.sin_flujo)}</b>, lista: 'sin_flujo' },
        { v: veredicto(sw, sm), que: 'Día por día', sub: difDias ? `${difDias} días no coinciden: Meta anota el día del anuncio; Work, el del mensaje` : 'El período coincide día por día',
            par: <><b>{num(sm)}</b> · {num(sw)}</>, abre: 'dias' },
        ...(meta.dias_sin_dato.length ? [{ v: 'gris', que: `Meta sin dato ${meta.dias_sin_dato.length > 1 ? `${meta.dias_sin_dato.length} días` : `el ${dia(meta.dias_sin_dato[0])}`}`,
            sub: 'Se puede volver a pedir', par: <b>{meta.dias_sin_dato.length}</b>, abre: 'faltante' }] : []),
        ...(meta.clic == null ? [{ v: 'gris', que: 'Meta sin reparto por clic y vista', sub: 'Volver a sincronizar el período', par: '—', abre: 'faltante' }] : []),
    ];
};

export const FilaVerif = ({ f, onClick }) => (
    <button type="button" className={`sa-vf-fila sa-${f.v}`} onClick={onClick}>
        <i>{SELLO[f.v][0]}</i>
        <span className="sa-vf-que"><b>{f.que}</b><small>{f.sub}</small></span>
        <span className="sa-vf-par">{f.par}</span>
    </button>
);

const CONTEO = [['robusto', 'robustos'], ['ok', 'validados'], ['rev', 'a revisar'], ['mal', 'no coinciden']];

export const Verificacion = ({ d, ver, cuadre }) => {
    const filas = filasDeVerificacion(d);
    const cuenta = (x) => filas.filter((f) => !f.lista && f.v === x).length;
    return (
        <Panel id="p-verif" className="tc-c5" cab={
            <PanelCab titulo="¿Coincide con Meta?" ayuda={`Cada renglón compara dos fuentes. Tocá uno para ver de dónde sale la diferencia. ${REGLA}`}>
                <span className="sa-conteo">
                    {CONTEO.filter(([x]) => cuenta(x)).map(([x, rot]) => (
                        <span key={x} className={`sa-sello sa-${x}`} title={REGLA}>{SELLO[x][0]} {cuenta(x)} {rot}</span>
                    ))}
                </span>
            </PanelCab>
        }>
            <div className="sa-vf">
                {filas.map((f) => (
                    <FilaVerif key={f.que} f={f} onClick={() => (f.lista
                        ? ver('conversaciones', { valor: f.lista, titulo: 'Escribieron y no entraron a un flujo' }) : cuadre(f.abre))} />
                ))}
            </div>
        </Panel>
    );
};
