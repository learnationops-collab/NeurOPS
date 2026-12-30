// En el panel: cómo le fue a este mensaje la última vez que salió.
import { esPlantilla, dia, miles } from '../revisar';
import { POCOS, parte } from '../useUltimas';

export default function AntesLeFue({ p, z }) {
    if (z === undefined) return null;
    if (!z) return <p className="nt">Todavía no salió en ninguna clase</p>;
    const cambio = z.dice !== (esPlantilla(p) ? p.pl : p.tx) ? (esPlantilla(p) ? ', con otra plantilla' : ', con otro texto') : '';
    if (z.llegaron < POCOS) return <p className="nt">El {dia(z.f)} le llegó a {z.llegaron === 1 ? '1 persona' : `${z.llegaron} personas`}{cambio}: son pocas para sacar conclusiones</p>;
    return (
        <section className="k-ant" aria-label="Cómo le fue la última vez">
            <p className="nt">Cómo le fue el {dia(z.f)}{cambio}</p>
            {[['Lo leyeron', z.leyeron], ['Respondieron', z.respondieron]].map(([t, n]) => (
                <div key={t}><p className="f"><span>{t}</span><span className="k-sp" /><b>{parte(n, z.llegaron)}%</b><small className="t2">{miles(n)} de {miles(z.llegaron)}</small></p>
                    <div className="k-via"><div className="br" style={{ width: `${parte(n, z.llegaron)}%` }} /></div></div>
            ))}
        </section>
    );
}
