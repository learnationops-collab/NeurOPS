// Tabla de Llamadas (ADR-W441): los días a la vista, uno debajo del otro, con una fila por llamada.
import { cuandoEs } from '../confirmar/propiedades';
import { TONO_SEGMENTO } from '../confirmar/Celda';
import { ESTADOS, estadoDeLlamada } from './estado';

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const TIPO = { segunda: '2ª llamada', momentum: 'Momentum' };

function rotuloDia(d, hoy) {
    const k = iso(d);
    const largo = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '');
    return k === hoy ? `Hoy · ${largo}` : largo;
}

export default function LlamadasTabla({ filas, periodo, hoy, ahora, equipo, personas, seleccionada, onAbrir }) {
    const persona = new Map(personas.map(p => [p.id, p]));
    const cols = equipo ? '74px minmax(180px,1.6fr) minmax(130px,1fr) 150px 120px 90px' : '74px minmax(200px,2fr) 150px 130px 90px';
    const porDia = new Map();
    filas.forEach(a => { const c = cuandoEs(a); if (!porDia.has(c.dia)) porDia.set(c.dia, []); porDia.get(c.dia).push({ a, ...c }); });

    return (
        <div className="ll-tabla">
            {periodo.dias.map(d => {
                const k = iso(d), del = (porDia.get(k) || []).sort((x, y) => x.minuto - y.minuto);
                return (
                    <section key={k} className={`ll-dia${k === hoy ? ' ll-dia--hoy' : ''}`}>
                        <h3 className="ll-dia__tit"><span>{rotuloDia(d, hoy)}</span><b>{del.length}</b></h3>
                        {del.length === 0 ? <p className="ll-vacio">Sin llamadas.</p> : (
                            <div className="cv-tabla" style={{ '--cols': cols }}>
                                <div className="cv-tr cv-tr--cab">
                                    <div>Hora</div><div>Lead</div>{equipo && <div>Closer</div>}<div>Estado</div><div>Tipo</div><div>Segmento</div>
                                </div>
                                {del.map(({ a, hora }, i) => {
                                    const e = ESTADOS[estadoDeLlamada(a, ahora)];
                                    const p = persona.get(String(a.closer_id));
                                    return (
                                        <div key={a.id} role="button" tabIndex={0} style={{ '--i': i }}
                                            className={`cv-tr cv-tr--fila ll-fila${seleccionada === a.id ? ' cv-tr--sel' : ''}`}
                                            onClick={() => onAbrir(a)} onKeyDown={(ev) => { if (ev.key === 'Enter') onAbrir(a); }}>
                                            <div className="cv-hora"><span className="cv-urg" style={{ '--t': equipo && p ? p.color : e.color }} /><b>{hora}</b></div>
                                            <div><span className="cv-nombre">{a.lead_name || 'Sin nombre'}</span></div>
                                            {equipo && <div><i className="cv-chip" style={{ '--c': p?.color }}><i className="cv-ini">{(p?.nombre || '?')[0]}</i>{p?.nombre || 'Sin closer'}</i></div>}
                                            <div><i className="cv-chip cv-chip--fuerte" style={{ '--c': e.color }}><b className={`cv-punto${e.late ? ' cv-punto--late' : ''}`} />{e.titulo}</i></div>
                                            <div className="cv-txt">{TIPO[a.tipo_llamada] || 'Primera'}</div>
                                            <div>{a.segmento ? <i className="cv-chip cv-chip--fuerte" style={{ '--c': TONO_SEGMENTO[a.segmento] }}>{a.segmento}</i> : <span className="cv-mute">—</span>}</div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                );
            })}
        </div>
    );
}
