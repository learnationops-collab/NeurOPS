import { useEffect, useRef } from 'react';
import Cifra from '../Cifra';
import { Humo, useMontado } from '../Shared';
import Tip from '../Tip';
import { PARTES, Tend, cambio, dinero, dinero2, entero, porc, veces } from './piezas';

const igual = (a, b) => Math.abs((a || 0) - (b || 0)) < 1e-6 * Math.max(1, Math.abs(a || 0));

/** Una cifra del resultado: el valor del escenario y, si cambió, cuánto contra la base (en el tooltip). */
const Res = ({ label, tip, f, base, esc, mejor = true }) => (
    <div className="pl-res">
        <span className="pl-dato-l">{label}{tip && <Tip texto={tip} titulo={label} />}</span>
        <span className="pl-res-v num">
            <b>{f(esc)}</b>
            {esc !== null && base !== null && !igual(base, esc) && <Tend pct={cambio(esc, base)} mejor={mejor} titulo={`Base: ${f(base)}`} />}
        </span>
    </div>
);

/** De qué está hecho el cash: una barra por parte, con su monto en la leyenda. */
const Partes = ({ m }) => {
    const montado = useMontado();
    const partes = PARTES.filter(x => m[x.clave] > 0.5);
    return (
        <div className="pl-partes">
            <span className="pl-partes-barra" aria-hidden="true">
                {partes.map(x => <i key={x.clave} style={{ flexGrow: montado ? m[x.clave] : 0.0001, background: x.color }} />)}
            </span>
            <ul className="pl-leyenda">
                {partes.map(x => (
                    <li key={x.clave}><i className="pl-muestra" style={{ '--c': x.color }} />{x.label} <b className="num">{dinero(m[x.clave])}</b></li>
                ))}
            </ul>
        </div>
    );
};

/** El mes elegido con el escenario puesto: el cash, de qué está hecho, lo que cuesta y lo que queda. */
const Resultado = ({ mes }) => {
    const { base: b, esc: e } = mes;
    const par = (clave) => ({ base: b[clave], esc: e[clave] });
    // El panel acompaña al scroll. Si es más alto que la ventana, CSS necesita su alto para dejarlo
    // subir hasta que se vea el final (ver `.pl-resultado`).
    const ref = useRef(null);
    useEffect(() => {
        const el = ref.current;
        if (!el || typeof ResizeObserver === 'undefined') return undefined;
        const ro = new ResizeObserver(() => el.style.setProperty('--alto', `${el.offsetHeight}px`));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    return (
        <section ref={ref} className="panel caja pl-resultado" aria-label={`Resultado de ${mes.etiqueta}`}>
            <Humo colores={['var(--brand-secondary)', 'var(--brand-primary)', 'var(--cat-6)']} tarjeta />
            <div className="pl-resultado-cab">
                <h2 className="t-h3 pl-resultado-t">Cash de {mes.etiqueta}</h2>
                <Tip titulo="Cash" texto={`Todo lo que entra en el mes, en neto: ventas nuevas, cuotas, señas y otros cobros.${mes.actual ? ' En el mes en curso suma lo ya cobrado.' : ''}`} />
            </div>
            <div className="pl-resultado-n">
                <Cifra className="num" valor={dinero(e.cash)} desdeAnterior />
                <Tend pct={cambio(e.cash, b.cash)} titulo={`Base: ${dinero(b.cash)}`} />
            </div>
            {!igual(b.cash, e.cash) && <p className="t-cap mut num">base {dinero(b.cash)}</p>}
            <Partes m={e} />
            <div className="pl-res-grid">
                <Res label="Queda" f={dinero} {...par('queda')} tip="El cash menos la inversión en anuncios y las comisiones de closers y setters." />
                <Res label="Ventas" f={entero} {...par('ventas')} />
                <Res label="Inversión" f={dinero} {...par('gasto')} mejor={null} />
                <Res label="ROAS" f={veces} {...par('roas')} tip="New cash por cada dólar invertido en anuncios." />
                <Res label="Costo por agenda" f={dinero2} {...par('costoAgenda')} mejor={false} />
                <Res label="Costo por venta" f={dinero} {...par('cac')} mejor={false} />
                <Res label="Close rate" f={porc} {...par('closeRate')} />
                <Res label="Con señas" f={porc} {...par('closeSenas')} />
                <Res label="Comisiones" f={dinero} {...par('comisiones')} mejor={null} />
            </div>
        </section>
    );
};

export default Resultado;
