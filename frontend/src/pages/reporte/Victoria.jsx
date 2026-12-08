// «Tu victoria»: de un lead (con quién, qué pasó, por qué, prueba y otras) o general, del día (ADR-W436).
import { useEffect, useRef, useState } from 'react';
import { Link2, Trophy, User, X } from 'lucide-react';
import { Avatar, InputGroup, LinkButton, Segmented, TextArea } from '../../components/standard';

export const okVictoria = (v) => {
    if (v?.tipo === 'sin_gente') return String(v.motivo || '').trim().length >= 5;
    if (v?.tipo === 'general') return !!String(v.que || '').trim();
    return !!v?.persona && !!String(v.que || '').trim();
};

const TIPOS = [
    { value: 'persona', label: 'De un lead', icon: <User size={14} aria-hidden="true" /> },
    { value: 'general', label: 'General', icon: <Trophy size={14} aria-hidden="true" /> },
];

function Elegido({ p, children }) {
    return (
        <div className="rp-elegido">
            <Avatar name={p.nombre} size="sm" />
            <span><b>{p.nombre}</b>{p.detalle && <><br /><small>{p.detalle}</small></>}</span>
            {children}
        </div>
    );
}

export default function Victoria({ victoria = {}, candidatos = [], pasado, editar }) {
    const [buscar, setBuscar] = useState('');
    const [conLink, setConLink] = useState(false);
    const cuando = pasado ? 'ese día' : 'hoy';
    // Elegir a la persona ya deja escribiendo qué pasó.
    const que = useRef(null);
    const recienElegida = useRef(false);
    useEffect(() => { if (recienElegida.current) { recienElegida.current = false; que.current?.focus(); } });
    const v = { tipo: 'persona', persona: null, que: '', por: '', prueba_url: '', motivo: '', mas: [], ...victoria };
    const set = (patch, ya = false) => editar({ victoria: patch }, ya);
    const mas = v.mas || [];
    const usados = new Set([v.persona?.id, ...mas.map((m) => m.persona?.id)].filter(Boolean));
    const libres = candidatos.filter((c) => !usados.has(c.id));

    let cuerpo;
    if (v.tipo === 'general') {
        cuerpo = (
            <div className="rp-dos">
                <div className="rp-campo">
                    <label htmlFor="rp-que">Qué lograste</label>
                    <TextArea id="rp-que" name="que" ref={que} value={v.que || ''} placeholder="Algo tuyo, del día…" onChange={(e) => set({ que: e.target.value })} />
                </div>
                <div className="rp-campo">
                    <label htmlFor="rp-por">Por qué importa</label>
                    <TextArea id="rp-por" name="por" value={v.por || ''} placeholder="Opcional…" onChange={(e) => set({ por: e.target.value })} />
                </div>
            </div>
        );
    } else if (v.tipo === 'sin_gente') {
        cuerpo = (
            <>
                <div className="rp-campo">
                    <label htmlFor="rp-motivo">Por qué no hubo leads</label>
                    <TextArea id="rp-motivo" name="motivo" value={v.motivo || ''} placeholder="Ej.: armé el workshop todo el día…"
                        onChange={(e) => set({ motivo: e.target.value })} />
                </div>
                <LinkButton className="rp-solo" onClick={() => set({ tipo: 'persona' }, true)}>Elegir un lead</LinkButton>
            </>
        );
    } else if (!v.persona) {
        const q = buscar.trim().toLowerCase();
        const lista = q ? candidatos.filter((c) => c.nombre.toLowerCase().includes(q)) : candidatos;
        cuerpo = (
            <>
                <h3 className="rp-preg">¿Con quién?</h3>
                {lista.length > 0 && (
                    <div className="rp-lista">
                        {lista.map((c) => (
                            <button key={c.id} type="button" className="rp-persona" onClick={() => { recienElegida.current = true; set({ persona: c }, true); }}>
                                <Avatar name={c.nombre} size="sm" />
                                <span><b>{c.nombre}</b><small>{c.detalle}</small></span>
                            </button>
                        ))}
                    </div>
                )}
                {q && lista.length === 0 && <p className="rp-sub">Nadie de {cuando} coincide con «{buscar}».</p>}
                <div className="rp-fila-acc">
                    {candidatos.length > 0 && (
                        <input className="rp-buscar" type="search" name="buscar-lead" autoComplete="off" placeholder="Buscar…" aria-label="Buscar un lead" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
                    )}
                    <LinkButton onClick={() => set({ tipo: 'sin_gente' }, true)}>Sin leads {cuando}</LinkButton>
                </div>
            </>
        );
    } else {
        cuerpo = (
            <>
                <Elegido p={v.persona}><button type="button" onClick={() => set({ persona: null }, true)}>Cambiar</button></Elegido>
                <div className="rp-dos">
                    <div className="rp-campo">
                        <label htmlFor="rp-que">Qué pasó</label>
                        <TextArea id="rp-que" name="que" ref={que} value={v.que || ''} placeholder="Qué hizo, qué logró…" onChange={(e) => set({ que: e.target.value })} />
                    </div>
                    <div className="rp-campo">
                        <label htmlFor="rp-por">Por qué importa</label>
                        <TextArea id="rp-por" name="por" value={v.por || ''} placeholder="Opcional…" onChange={(e) => set({ por: e.target.value })} />
                    </div>
                </div>
                <div className="rp-prueba">
                    {conLink || v.prueba_url ? (
                        <InputGroup prefix={<Link2 size={16} />} className="rp-prueba__in">
                            <input value={v.prueba_url || ''} type="url" name="prueba" autoComplete="off" placeholder="Link a la captura o al chat…" aria-label="Link de la prueba"
                                autoFocus={conLink && !v.prueba_url} onChange={(e) => set({ prueba_url: e.target.value })} />
                        </InputGroup>
                    ) : (
                        <button type="button" onClick={() => setConLink(true)}><Link2 size={16} aria-hidden="true" />Sumar prueba</button>
                    )}
                </div>
                {mas.map((m, i) => (
                    <div key={m.persona?.id || i} className="rp-mas">
                        <Elegido p={m.persona || { nombre: 'Otra victoria' }}>
                            <button type="button" aria-label="Quitar esta victoria" onClick={() => set({ mas: mas.filter((_, j) => j !== i) }, true)}><X size={14} /></button>
                        </Elegido>
                        <TextArea value={m.que || ''} placeholder="Qué pasó…" aria-label={`Qué pasó con ${m.persona?.nombre || 'esta persona'}`}
                            onChange={(e) => set({ mas: mas.map((x, j) => (j === i ? { ...x, que: e.target.value } : x)) })} />
                    </div>
                ))}
                {libres.length > 0 && (
                    <button className="rp-sumar" type="button" onClick={() => set({ mas: [...mas, { persona: libres[0], que: '' }] }, true)}>+ Otra victoria</button>
                )}
            </>
        );
    }
    return (
        <section className="rp-card ui-panel" id="rp-c-vic">
            <Segmented radio size="sm" label="Tipo de victoria" className="rp-solo" options={TIPOS} value={v.tipo === 'general' ? 'general' : 'persona'}
                onChange={(t) => { recienElegida.current = t === 'general'; set({ tipo: t }, true); }} />
            {cuerpo}
        </section>
    );
}
