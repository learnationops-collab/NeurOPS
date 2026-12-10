import { BANDERA, num, pct, usd } from './cuentas';

/**
 * Lo que se abre bajo una palabra clave: de qué países vienen sus agendas y sus ventas (Mario, 10/12/2026: «para saber
 * qué países me conviene segmentar»). El país es el del WhatsApp de la persona. Cada barra abre su lista.
 */
const Lista = ({ titulo, filas, total, color, valor, vacio }) => {
    const max = Math.max(...filas.map((f) => f.n), 1);
    return (
        <div className="sa-pc-col">
            <span className="tc-rot">{titulo}</span>
            {!filas.length ? <p className="t-cap tc-mut">{vacio}</p> : filas.map((f, i) => (
                <button key={f.key} type="button" className="sa-pc-fila" onClick={f.onClick} style={{ '--i': i }}
                    title={`${f.label}: ${f.n} de ${total} (${pct(f.n, total) ?? '—'}%)${f.cash != null ? ` · ${usd(f.cash)}` : ''}`}>
                    <span className="sa-pc-pais"><em aria-hidden="true">{BANDERA[f.key] || '🏳️'}</em>{f.label}</span>
                    <span className="sa-pc-pista" style={{ '--c': color }}><i style={{ '--w': f.n / max }} /></span>
                    <b>{valor(f)}</b>
                    <small>{pct(f.n, total) ?? '—'}%</small>
                </button>
            ))}
        </div>
    );
};

const PaisesDeClave = ({ c, d, ver }) => {
    const nombre = (k) => d.nombres_pais?.[k] || k;
    const agendas = c.paises.map(([k, n]) => ({
        key: k, label: nombre(k), n,
        onClick: () => ver('pais', { clave: c.clave, valor: k, titulo: `Agendas de ${nombre(k)} · ${c.nombre}` }),
    }));
    const ventas = (c.paises_ventas || []).map(([k, n, cash]) => ({
        key: k, label: nombre(k), n, cash,
        onClick: () => ver('ventas', { clave: c.clave, titulo: `Ventas · ${c.nombre}` }),
    }));
    return (
        <div className="sa-pc">
            <Lista titulo="Agendas por país" filas={agendas} total={c.agendas} color="var(--info)" valor={(f) => num(f.n)} vacio="Sin agendas." />
            <Lista titulo="Ventas por país" filas={ventas} total={c.ventas} color="var(--brand-secondary)" vacio="Sin ventas."
                valor={(f) => <>{f.n}<span className="sa-pc-cash">{usd(f.cash)}</span></>} />
        </div>
    );
};

export default PaisesDeClave;
