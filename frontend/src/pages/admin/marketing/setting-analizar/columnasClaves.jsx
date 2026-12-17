import { CalendarCheck, Coins, Crown, DollarSign, Hourglass, Inbox, Megaphone, Percent, Rocket, ShoppingBag, User, Wallet } from 'lucide-react';
import { colorRoas, div, metaDeClave, num, pct, pct1, roas, usd, validado, veces, veredictoDeClave } from './cuentas';

/** Una cifra que abre su lista. */
export const Cel = ({ n, children, onClick }) => (n ? <button type="button" className="sa-cel" onClick={onClick}>{children}</button> : <span className="tc-mut">0</span>);
export const Marca = ({ v, titulo }) => <span className={`sa-dif sa-${v}`} title={titulo}>!</span>;
const Roas = ({ x }) => <span className="sa-roas" style={{ '--c': colorRoas(x) }}>{veces(x)}</span>;

/** Una cifra de una palabra de «Otras, sin gasto» (abierta): abre su lista como las de arriba. */
const deOtra = (k, que, rot, fmt = num) => (o, h) => (o.clave && o[k] ? <Cel n onClick={h.abrir(que, o, rot)}>{fmt(o[k])}</Cel> : fmt(o[k] || 0));

const porc = (c, ver) => {
    const p = pct(c.cualificados, c.entrantes);
    if (p == null) return '—';
    const color = p >= 40 ? 'var(--success)' : p >= 30 ? 'var(--info)' : 'var(--error)';
    return (
        <span className="sa-pista-pct">
            <span className="sa-pista" style={{ '--c': color }}><i style={{ width: `${p}%` }} /></span>
            <Cel n onClick={() => ver('cualificados', { clave: c.clave, titulo: `Cualificados · ${c.nombre}` })}>{p}%</Cel>
        </span>
    );
};

/**
 * Las columnas de Palabras clave: rótulo, ancho por defecto y qué muestra cada tipo de fila (una palabra, «Otras, sin
 * gasto» (y cada palabra suya, abierta), «Sin palabra clave» y el total). El encabezado es un ícono (Mario, 10/12/2026): `Icono` en
 * su color (`tono`), con una `Insignia` chica ($ en los costos, que van en ámbar); el `nombre` aparece al pasar el mouse o al tocarlo.
 * `cab`: el nombre corto del encabezado, una o dos líneas (Mario, 17/12/2026).
 * `valor`: el número por el que se ordenan las palabras (null va al final); `barato`: el primer toque ordena de menor a mayor (los costos).
 * `h`: { ver, cuadre, abrir, landings }.
 */
export const COLUMNAS = [
    {
        key: 'meta', cab: ['Meta'], valor: (c) => metaDeClave(c) || 0,  rot: 'Meta', nombre: 'Resultados de Meta', Icono: Megaphone, tono: 'cat-5', ancho: 92, ayuda: 'Clic + vista. «!»: no coincide con los que escribieron la palabra.',
        fila: (c, { cuadre }) => {
            const n = metaDeClave(c);
            if (!n) return '—';
            const vv = veredictoDeClave(c);
            return <><Cel n={n} onClick={() => cuadre(`clave:${c.clave}`)}>{num(n)}</Cel>
                {!validado(vv) && <Marca v={vv} titulo={`Work: ${num(c.conversaciones)} escribieron ${c.nombre}`} />}</>;
        },
        sin: (s) => num(s.mensajes), total: (t) => num(t.meta_mensajes),
    },
    {
        key: 'entrantes', cab: ['Entrantes'], valor: (c) => c.entrantes,  rot: 'Entrantes', nombre: 'Entrantes', Icono: Inbox, tono: 'info', ancho: 92, ayuda: 'Los que escribieron la palabra.',
        fila: (c, { abrir }) => <Cel n={c.entrantes} onClick={abrir('entrantes', c, 'Entrantes')}>{num(c.entrantes)}</Cel>,
        otras: deOtra('entrantes', 'entrantes', 'Entrantes'), sin: () => 0, total: (t) => num(t.entrantes),
    },
    {
        key: 'costo_lead', cab: ['Costo por', 'lead'], valor: (c) => div(c.gasto, c.entrantes), barato: true,  rot: '$ / lead', nombre: 'Costo por lead', Icono: Inbox, Insignia: DollarSign, tono: 'warning', ancho: 88, ayuda: 'Gasto ÷ entrantes.',
        fila: (c) => usd(div(c.gasto, c.entrantes)), total: (t) => usd(div(t.gasto, t.entrantes)),
    },
    {
        key: 'cualificados', cab: ['Cualificados'], valor: (c) => c.cualificados,  rot: 'Cualificados', nombre: 'Cualificados', Icono: User, Insignia: Crown, tono: 'cat-6', ancho: 100, ayuda: 'Entrantes que calificaron.',
        fila: (c, { abrir }) => <Cel n={c.cualificados} onClick={abrir('cualificados', c, 'Cualificados')}>{num(c.cualificados)}</Cel>,
        otras: deOtra('cualificados', 'cualificados', 'Cualificados'), sin: () => 0, total: (t) => num(t.cualificados),
    },
    {
        key: 'pct', cab: ['% de', 'cualificados'], valor: (c) => div(c.cualificados, c.entrantes),  rot: '% cualif.', nombre: '% de cualificados', Icono: Crown, Insignia: Percent, tono: 'cat-6', ancho: 132, ayuda: 'Cualificados ÷ entrantes.',
        fila: (c, { ver }) => porc(c, ver), otras: (o) => pct1(o.cualificados, o.entrantes), total: (t) => pct1(t.cualificados, t.entrantes),
    },
    {
        // Mario, 14/12/2026: los que todavía no se marcaron (sin responder o conversando), para leer bien el % cualificados.
        key: 'pendientes', cab: ['Pendientes'], valor: (c) => c.pendientes || 0,  rot: 'Pendientes', nombre: 'Pendientes de calificar', Icono: Hourglass, tono: 'info', ancho: 112,
        ayuda: 'Entrantes sin calificar todavía: no respondieron o siguen conversando.',
        fila: (c, { abrir }) => (c.pendientes
            ? <Cel n onClick={abrir('pendientes', c, 'Pendientes')}>{num(c.pendientes)} <span className="tc-mut">· {pct(c.pendientes, c.entrantes)}%</span></Cel>
            : <span className="tc-mut">0</span>),
        otras: deOtra('pendientes', 'pendientes', 'Pendientes'), sin: () => 0, total: (t) => num(t.pendientes),
    },
    {
        key: 'costo_cualif', cab: ['Costo por', 'cualificado'], valor: (c) => div(c.gasto, c.cualificados), barato: true,  rot: '$ / cualif.', nombre: 'Costo por cualificado', Icono: Crown, Insignia: DollarSign, tono: 'warning', ancho: 96, ayuda: 'Gasto ÷ cualificados.',
        fila: (c) => usd(div(c.gasto, c.cualificados)), total: (t) => usd(div(t.gasto, t.cualificados)),
    },
    {
        key: 'agendas', cab: ['Agendas'], valor: (c) => c.agendas,  rot: 'Agendas', nombre: 'Agendas', Icono: CalendarCheck, tono: 'brand-secondary', ancho: 84,
        fila: (c, { abrir }) => <Cel n={c.agendas} onClick={abrir('agendas', c, 'Agendas')}>{c.agendas}</Cel>,
        otras: deOtra('agendas', 'agendas', 'Agendas'), sin: () => 0, total: (t) => t.agendas,
    },
    {
        key: 'costo_agenda', cab: ['Costo por', 'agenda'], valor: (c) => div(c.gasto, c.agendas), barato: true,  rot: '$ / agenda', nombre: 'Costo por agenda', Icono: CalendarCheck, Insignia: DollarSign, tono: 'warning', ancho: 100, ayuda: 'Gasto ÷ agendas.',
        fila: (c) => usd(div(c.gasto, c.agendas)), total: (t) => usd(div(t.gasto, t.agendas)),
    },
    {
        key: 'ventas', cab: ['Ventas'], valor: (c) => c.ventas,  rot: 'Ventas', nombre: 'Ventas', Icono: ShoppingBag, tono: 'success', ancho: 80,
        fila: (c, { abrir }) => <Cel n={c.ventas} onClick={abrir('ventas', c, 'Ventas')}>{c.ventas}</Cel>,
        otras: deOtra('ventas', 'ventas', 'Ventas'), sin: () => 0, total: (t) => t.ventas,
    },
    {
        key: 'costo_venta', cab: ['Costo por', 'venta'], valor: (c) => div(c.gasto, c.ventas), barato: true,  rot: '$ / venta', nombre: 'Costo por venta', Icono: ShoppingBag, Insignia: DollarSign, tono: 'warning', ancho: 96, ayuda: 'Gasto ÷ ventas.',
        fila: (c) => usd(div(c.gasto, c.ventas)), total: (t) => usd(div(t.gasto, t.ventas)),
    },
    {
        key: 'cash', cab: ['Cash'], valor: (c) => c.new_cash || 0,  rot: 'Cash collected', nombre: 'Cash collected', Icono: Wallet, tono: 'success', ancho: 116, ayuda: 'Lo cobrado de las ventas nuevas del período, neto de comisiones.',
        fila: (c, { abrir }) => (c.new_cash ? <Cel n onClick={abrir('ventas', c, 'Ventas')}>{usd(c.new_cash)}</Cel> : '—'),
        otras: (o, h) => (o.new_cash ? deOtra('new_cash', 'ventas', 'Ventas', usd)(o, h) : '—'), total: (t) => usd(t.new_cash),
    },
    {
        key: 'roas', cab: ['ROAS'], valor: (c) => roas(c.new_cash, c.gasto),  rot: 'ROAS', nombre: 'ROAS', Icono: Rocket, tono: 'brand-secondary', ancho: 84, ayuda: 'Cash collected ÷ gasto. Verde desde 3x; amarillo desde 1x (recupera lo gastado).',
        fila: (c) => (c.gasto ? <Roas x={roas(c.new_cash, c.gasto)} /> : '—'), total: (t) => <Roas x={roas(t.new_cash, t.gasto)} />,
    },
    {
        key: 'gasto', cab: ['Gasto'], valor: (c) => c.gasto || 0,  rot: 'Gasto', nombre: 'Gasto', Icono: Coins, tono: 'warning', ancho: 100, ayuda: 'Lo que gastó Meta en sus anuncios.',
        fila: (c, { ver, cuadre, landings }) => <>
            <Cel n={c.gasto} onClick={() => (landings.has(c.clave) ? cuadre('gasto') : ver('gasto', { clave: c.clave, titulo: `Gasto · ${c.nombre}` }))}>
                {usd(c.gasto)}
            </Cel>
            {landings.has(c.clave) && <Marca v="rev" titulo="Incluye campañas que no traen DMs (landings)" />}
        </>,
        sin: (s, { cuadre }) => <><Cel n onClick={() => cuadre('gasto')}>{usd(s.gasto)}</Cel><Marca v="mal" titulo="Meta gastó y Work no lo reparte" /></>,
        total: (t) => usd(t.gasto),
    },
];
