// Una persona de la sala: cuándo estuvo, si ya vino, si agendó y cuál es su ficha. Meet solo da el nombre: la ficha se sugiere y
// la confirma alguien.
import { useEffect, useState } from 'react';
import { CalendarPlus, Clock, History, UserCheck, X } from 'lucide-react';
import { toast } from '../../../components/standard';
import api from '../../../services/api';
import { Boton, Ico } from '../piezas';
import { horaDe, llamadaDe } from '../datos/useSala';
import { mensajeDe } from '../datos/useWorkshopDari';

function Buscar({ nombre, onElegir, onCancelar }) {
    const [q, setQ] = useState(nombre);
    const [lista, setLista] = useState(null);
    const puede = q.trim().length >= 2;
    useEffect(() => {
        if (!puede) { setLista(null); return undefined; }
        let vale = true;
        const t = setTimeout(() => {
            api.get('/closer/leads/search', { params: { q: q.trim() } })
                .then((r) => { if (vale) setLista((Array.isArray(r.data) ? r.data : []).filter((l) => l.person_uuid).slice(0, 6)); })
                .catch((e) => { if (vale) { setLista([]); toast(mensajeDe(e, 'No se pudo buscar'), 'error'); } });
        }, 300);
        return () => { vale = false; clearTimeout(t); };
    }, [q, puede]);
    return (
        <div className="col">
            <div className="f"><input type="search" autoFocus value={q} aria-label="Buscar la ficha" placeholder="Nombre, mail o Instagram" onChange={(e) => setQ(e.target.value)} /><Boton tono="g" Icono={X} etiqueta="Cancelar" onClick={onCancelar} /></div>
            {lista && !lista.length && <p className="t2 sm">No hay fichas con eso.</p>}
            {lista?.map((l) => (
                <button key={l.person_uuid} type="button" className="k-st" onClick={() => onElegir(l.person_uuid)}>
                    <Ico de={UserCheck} s /><span><b className="el fuerte">{l.username || 'Sin nombre'}</b><span className="t2 sm el">{l.instagram ? `@${String(l.instagram).replace('@', '')}` : l.email || l.phone || ''}</span></span><span className="sm">Es esta</span>
                </button>
            ))}
        </div>
    );
}

export default function Persona({ p, datos, sala, onFicha, onCerrar, soloVer }) {
    const [ocupado, setOcupado] = useState(false);
    const [buscando, setBuscando] = useState(false);
    const hora = (m) => horaDe(datos.taller.inicio_at, m);
    const guardar = (pedido, texto) => {
        setOcupado(true);
        pedido.then(() => { toast(texto, 'success'); setBuscando(false); }).catch((e) => toast(mensajeDe(e, 'No se pudo guardar'), 'error')).finally(() => setOcupado(false));
    };
    const es = (uuid) => guardar(sala.esEsta(p.clave, uuid), p.cuenta ? 'Guardado. La próxima se reconoce sola' : 'Guardado para esta clase');
    const s = !p.persona && p.sugerida;
    return (
        <section className="pn per sc">
            <div className="f"><h3>{p.nombre}</h3><Boton tono="g" Icono={X} etiqueta="Cerrar detalle" onClick={onCerrar} /></div>
            <p className="f"><Ico de={Clock} s className="t2" />{p.tramos.map(([a, b]) => `${hora(a)}${b == null ? ' y sigue' : ` a ${hora(b)}`}`).join(', ')}</p>
            <p className="f"><Ico de={History} s className="t2" />{!p.cuenta ? 'Entró sin cuenta' : p.veces > 1 ? `${p.veces}.ª clase` : 'Primera clase'}</p>
            {p.agenda && <p className="f ok"><Ico de={CalendarPlus} s />{llamadaDe(p.agenda) || 'Agendó'}</p>}
            {p.persona && <p className="f"><Ico de={UserCheck} s className="t2" /><span className="el">{[p.persona.nombre, p.persona.dato].filter(Boolean).join(', ')}</span></p>}
            {!soloVer && (buscando ? <Buscar nombre={p.nombre} onElegir={es} onCancelar={() => setBuscando(false)} /> : (
                <>
                    {s && <><p>¿Es <b className="fuerte">{s.nombre}</b>{s.dato ? `, ${s.dato}` : ''}?</p><div className="f"><Boton disabled={ocupado} onClick={() => es(s.uuid)}>Sí, es</Boton><Boton tono="g" disabled={ocupado} onClick={() => guardar(sala.noEs(p.clave, s.uuid), 'No se sugiere más')}>No es</Boton></div></>}
                    {p.persona && <Boton onClick={() => onFicha(p.persona.uuid)}>Abrir ficha</Boton>}
                    <Boton tono={p.persona ? 'g' : ''} onClick={() => setBuscando(true)}>{p.persona ? 'No es esta ficha' : 'Buscar ficha'}</Boton>
                </>
            ))}
        </section>
    );
}
