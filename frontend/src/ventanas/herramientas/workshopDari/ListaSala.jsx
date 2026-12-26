// Las personas de la clase (ADR-W652): cada una con una barra de cuándo estuvo, sobre el mismo eje que la curva. Al tocarla
// se ve el detalle y se dice quién es. Meet solo da el nombre: la ficha se sugiere y la confirma una persona.
import { useEffect, useMemo, useState } from 'react';
import { Button, Input, Segmented, toast } from '../../../components/standard';
import api from '../../../services/api';
import { mensajeDe } from './useWorkshopDari';
import { adentro, enMinutos, estaba, finDelEje, horaDe, llamadaDe, minutosDe, pct } from './useSala';

const conFicha = (p) => (p.persona ? 2 : p.sugerida ? 1 : 0);
export const alPitch = (p, datos) => datos.pitch.inicio && estaba(p, datos.pitch.inicio.minuto);

/** Los filtros que sirven en cada momento: con la sala abierta, quién está; cuando termina, a quién escribirle. */
function filtrosDe(datos) {
    const sinAgenda = { value: 'pitch', label: 'En el pitch, sin agendar', de: (p) => alPitch(p, datos) && !p.agenda };
    const pitch = datos.pitch.inicio ? [sinAgenda] : [];
    const comunes = [{ value: 'agendo', label: 'Agendaron', de: (p) => p.agenda }, { value: 'volvio', label: 'Ya vinieron antes', de: (p) => p.veces > 1 }];
    if (datos.minuto != null) {
        return [{ value: 'sala', label: 'En la sala', de: adentro }, { value: 'fue', label: 'Se fueron', de: (p) => !adentro(p) }, ...pitch,
            ...comunes.filter((f) => f.value !== 'agendo' || datos.pitch.inicio)];
    }
    return [...pitch, { value: 'todos', label: 'Todos', de: () => true }, ...comunes];
}

function Pista({ p, datos, fin }) {
    const { pitch, minuto, taller } = datos;
    const hasta = datos.hasta;
    const agendo = p.agenda && (Date.parse(p.agenda.agendo_at) - Date.parse(taller.inicio_at)) / 60000;
    const a = pitch.inicio?.minuto;
    return (
        <span className={`sl-pista${adentro(p) ? ' sl-pista--esta' : ''}`} aria-hidden="true">
            {a != null && <i className="sl-p" style={{ left: `${pct(a, fin)}%`, width: `${pct(pitch.fin?.minuto ?? minuto ?? hasta, fin) - pct(a, fin)}%` }} />}
            {p.tramos.map(([d, h]) => <i key={d} className="sl-t" style={{ left: `${pct(d, fin)}%`, width: `${pct(h ?? hasta, fin) - pct(d, fin)}%` }} />)}
            {minuto != null && <i className="sl-a" style={{ left: `${pct(minuto, fin)}%` }} />}
            {p.agenda && agendo <= fin && <i className="sl-g" style={{ left: `${pct(agendo, fin)}%` }} />}
        </span>
    );
}

/** Buscar la ficha a mano, con la búsqueda de «Buscar lead». */
function BuscarFicha({ nombre, onElegir, onCancelar }) {
    const [q, setQ] = useState(nombre);
    const [encontradas, setLista] = useState(null);
    const puede = q.trim().length >= 2;
    const lista = puede ? encontradas : null;
    useEffect(() => {
        if (!puede) return undefined;
        let vale = true;
        const t = setTimeout(() => {
            api.get('/closer/leads/search', { params: { q: q.trim() } })
                .then((r) => { if (vale) setLista((Array.isArray(r.data) ? r.data : []).filter((l) => l.person_uuid).slice(0, 6)); })
                .catch((e) => { if (vale) { setLista([]); toast(mensajeDe(e, 'No se pudo buscar'), 'error'); } });
        }, 300);
        return () => { vale = false; clearTimeout(t); };
    }, [q, puede]);
    return (
        <div className="sl-buscar">
            <div className="tb-linea">
                <Input autoFocus value={q} aria-label="Buscar la ficha" placeholder="Nombre, mail, Instagram o teléfono" onChange={(e) => setQ(e.target.value)} />
                <Button variant="ghost" onClick={onCancelar}>Cancelar</Button>
            </div>
            {lista && !lista.length && <p className="tb-nota">No hay fichas con eso.</p>}
            {lista?.map((l) => (
                <div key={l.person_uuid} className="tb-linea">
                    <span><b>{l.username || 'Sin nombre'}</b> <span className="tb-nota">{l.instagram ? `@${String(l.instagram).replace('@', '')}` : l.email || l.phone || ''}</span></span>
                    <span className="tb-sp" />
                    <Button onClick={() => onElegir(l.person_uuid)}>Es esta</Button>
                </div>
            ))}
        </div>
    );
}

function Detalle({ p, datos, sala, onFicha }) {
    const [ocupado, setOcupado] = useState(false);
    const [buscando, setBuscando] = useState(false);
    const hora = (m) => horaDe(datos.taller.inicio_at, m);
    const guardar = (pedido, texto) => {
        setOcupado(true);
        pedido.then(() => { toast(texto, 'success'); setBuscando(false); })
            .catch((e) => toast(mensajeDe(e, 'No se pudo guardar'), 'error')).finally(() => setOcupado(false));
    };
    const es = (uuid) => guardar(sala.esEsta(p.clave, uuid), p.cuenta ? 'Guardado. En las próximas clases se lo reconoce solo' : 'Guardado para esta clase');
    const s = p.sugerida;
    return (
        <div className="sl-det">
            <dl>
                <div><dt>En la sala</dt><dd>{p.tramos.map(([a, b]) => `${hora(a)}${b == null ? ' y sigue' : ` a ${hora(b)}`}`).join(', ')}</dd></div>
                <div><dt>Clases</dt><dd>{!p.cuenta ? 'No se sabe, entró sin cuenta' : p.veces > 1 ? `Ya vino ${p.veces - 1} ${p.veces > 2 ? 'veces' : 'vez'}` : 'La primera que tenemos registrada'}</dd></div>
                {p.agenda && <div><dt>Agendó</dt><dd>{llamadaDe(p.agenda)}</dd></div>}
                {p.persona && <div><dt>Su ficha</dt><dd>{[p.persona.nombre, p.persona.dato].filter(Boolean).join(', ')}</dd></div>}
            </dl>
            {buscando ? <BuscarFicha nombre={p.nombre} onElegir={es} onCancelar={() => setBuscando(false)} /> : (
                <div className="tb-linea">
                    {p.persona && <Button onClick={() => onFicha(p.persona.uuid)}>Abrir la ficha</Button>}
                    {s && (
                        <>
                            <span>¿Es <b>{s.nombre}</b>{s.dato ? `, ${s.dato}` : ''}?</span>
                            <Button disabled={ocupado} onClick={() => es(s.uuid)}>Sí, es</Button>
                            <Button disabled={ocupado} onClick={() => guardar(sala.noEs(p.clave, s.uuid), 'Listo, no se vuelve a sugerir')}>No es</Button>
                        </>
                    )}
                    <Button variant="ghost" onClick={() => setBuscando(true)}>{p.persona ? 'No es esta ficha' : s ? 'Buscar otra' : 'Buscar su ficha'}</Button>
                </div>
            )}
        </div>
    );
}

export default function ListaSala({ datos, sala, onFicha }) {
    const [elegido, setElegido] = useState(null);
    const [q, setQ] = useState('');
    const [abierta, setAbierta] = useState(null);
    const fin = finDelEje(datos);
    const filtros = filtrosDe(datos);
    const filtro = filtros.find((f) => f.value === elegido) || filtros[0];
    const texto = q.trim().toLowerCase();
    const lista = useMemo(() => datos.gente.filter(filtro.de).filter((p) => p.nombre.toLowerCase().includes(texto)).sort((a, b) => (
        filtro.value === 'pitch' ? conFicha(b) - conFicha(a) || minutosDe(b, datos.hasta) - minutosDe(a, datos.hasta) : a.tramos[0][0] - b.tramos[0][0]
    )), [datos, filtro.value, texto]); // eslint-disable-line react-hooks/exhaustive-deps -- `filtro.de` cambia con `datos`
    const quien = (p) => [p.veces > 1 && `${p.veces}.ª clase`, p.persona ? 'Tiene ficha' : p.sugerida ? 'Puede tener ficha' : !p.cuenta && 'Entró sin cuenta'].filter(Boolean).join(', ');
    return (
        <>
            <div className="sl-barra">
                <Segmented size="sm" label="A quiénes ver" value={filtro.value} onChange={(v) => { setElegido(v); setAbierta(null); }}
                    options={filtros.map((f) => ({ value: f.value, label: `${f.label} ${datos.gente.filter(f.de).length}` }))} />
                <Input type="search" value={q} aria-label="Buscar por nombre" placeholder="Buscar por nombre" onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="sl-lista">
                {lista.map((p) => (
                    <div key={p.clave}>
                        <button type="button" className="sl-fila" aria-expanded={abierta === p.clave} onClick={() => setAbierta(abierta === p.clave ? null : p.clave)}>
                            <span className="sl-n"><b>{p.nombre}</b>{quien(p) && <small>{quien(p)}</small>}</span>
                            <Pista p={p} datos={datos} fin={fin} />
                            <span className="sl-min">{enMinutos(minutosDe(p, datos.hasta))}</span>
                        </button>
                        {abierta === p.clave && <Detalle p={p} datos={datos} sala={sala} onFicha={onFicha} />}
                    </div>
                ))}
                {!lista.length && <p className="tb-vacio sl-nadie">{texto ? 'Nadie con ese nombre en esta lista.' : 'Nadie en esta lista todavía.'}</p>}
            </div>
        </>
    );
}
