import { COLOR_PARTE, bloquesDe, combosDe, palabras, piezasDe, reloj, ritmo, segundosDe } from '../datos/modelo';

const IDEAL = 60; // un anuncio apunta a un minuto

/** Cuánto dura en promedio, cuánto se pasa del minuto y cómo se reparte entre hook, body y CTA. */
export default function Duracion({ c, piezas }) {
    const prom = (tipo) => { const l = piezasDe(piezas, c.id, tipo); return l.length ? l.reduce((n, p) => n + palabras(p.texto), 0) / l.length : 0; };
    const partes = [['hook', prom('hook')], ['body', palabras(bloquesDe(c).join(' '))], ['cta', prom('cta')]].map(([k, n]) => [k, segundosDe(n)]);
    const total = partes.reduce((n, [, s]) => n + s, 0);
    const de = total - IDEAL;
    const versiones = combosDe(c, piezas).length;
    return (
        <div className="prd-durbox" data-tip={`Duración promedio|A ${ritmo()} palabras por minuto · ${versiones} ${versiones === 1 ? 'versión' : 'versiones'}`}>
            <p><b>{reloj(total)}</b>{total > 0 && de !== 0 && <small className={de > 0 ? 'is-pasa' : ''}>{de > 0 ? '+' : '−'}{reloj(Math.abs(de))}</small>}</p>
            <span aria-hidden="true">{partes.filter(([, s]) => s).map(([k, s]) => <i key={k} style={{ flexGrow: s, background: COLOR_PARTE[k] }} />)}</span>
        </div>
    );
}
