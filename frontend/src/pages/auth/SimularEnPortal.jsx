// «Simular a alguien», en el Portal (/portal?simular=1, 10/10/2026): la única simulación, para todos los
// que pueden simular. Se llega desde la tarjeta del Portal o con la tecla «w» en cualquier pantalla
// (sesion/simulacion.js). Reemplaza a «Simular a un closer», «a un setter», «Configurar a un closer» y
// el panel «Acceso simulado» del operador.
//
// Es la lista del equipo que el backend deja simular (`GET /auth/impersonate/equipo`: la dirección
// comercial ve closers y setters; admin y operador, a todos), con buscador y filtro por rol. Tocar a
// alguien simula en esta pestaña; el botón de la esquina, en una pestaña nueva y aislada. A quien tiene
// varios roles (o ve Finances) se le pregunta con cuál (ElegirRolAlSimular). Cada persona lleva el color de su rol
// principal, el mismo que tiene en el Portal (ADR-W681).

import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Loader2, Search, User } from 'lucide-react';
import api from '../../services/api';
import AvatarIniciales from '../../sesion/AvatarIniciales';
import ElegirRolAlSimular, { hayQueElegir } from '../../components/shared/ElegirRolAlSimular';
import { ACENTO_DE_ROL, ICONO_DE_ROL, rotuloDeRol } from '../../utils/cuentasVinculadas';
import { simularA, simularEnPestanaNueva } from '../../utils/impersonation';
import { seguirLuz } from './TarjetaEntrada';
import './portal.css';
import './simular.css';

const ORDEN = ['closer', 'setter', 'triage', 'operator', 'hiring', 'hiring_closers', 'workshop', 'director_comercial', 'director_marketing', 'fulfillment', 'admin'];
const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// El rótulo de un rol no se parte en dos líneas.
const rotuloEntero = (r) => rotuloDeRol(r).replace(/ /g, '\u00a0');
const mensaje = (e) => e?.response?.data?.message || e?.message || 'No se pudo iniciar la simulación';

export default function SimularEnPortal() {
    const [equipo, setEquipo] = useState(null);
    const [error, setError] = useState(null);
    const [q, setQ] = useState('');
    const [rol, setRol] = useState(null);
    // Ya se filtró alguna vez: las tarjetas que vuelven no esperan la entrada de la primera.
    const [filtrada, setFiltrada] = useState(false);
    const filtrarRol = (r) => { setFiltrada(true); setRol(r); };
    const [entrando, setEntrando] = useState(null);
    // Eligiendo con qué rol: { persona, nueva } (nueva: en una pestaña nueva).
    const [eligiendo, setEligiendo] = useState(null);

    useEffect(() => {
        let vivo = true;
        api.get('/auth/impersonate/equipo').then(
            (res) => { if (vivo) setEquipo(res.data?.equipo || []); },
            () => { if (vivo) setError('No se pudo cargar el equipo.'); },
        );
        return () => { vivo = false; };
    }, []);

    const roles = useMemo(() => {
        const hay = new Set((equipo || []).flatMap((p) => p.roles));
        return ORDEN.filter((r) => hay.has(r));
    }, [equipo]);
    const lista = useMemo(() => (equipo || []).filter((p) => (!rol || p.roles.includes(rol))
        && (!q || sinTildes(p.username).includes(sinTildes(q)))), [equipo, rol, q]);

    // `rolElegido` null: el principal. Con la elección de rol abierta, el error lo muestra esa pantalla
    // (por eso lanza). En una pestaña nueva hay que llamarla directo desde el clic (ver simularEnPestanaNueva).
    const simular = async (persona, rolElegido = null, destino = null, nueva = false) => {
        setError(null);
        if (nueva) {
            await simularEnPestanaNueva(persona.id, destino, rolElegido);
            setEligiendo(null);
            return;
        }
        setEntrando(persona.id);
        try {
            await simularA(persona.id, destino, rolElegido);
        } catch (e) {
            setEntrando(null);
            throw e;
        }
    };

    const entrar = (persona, nueva = false) => {
        if (hayQueElegir(persona)) { setEligiendo({ persona, nueva }); return; }
        simular(persona, null, null, nueva).catch((e) => setError(mensaje(e)));
    };

    return (
        <div className="sp">
            {eligiendo && (
                <ElegirRolAlSimular persona={eligiendo.persona}
                    onElegir={(r, destino) => simular(eligiendo.persona, r, destino, eligiendo.nueva)}
                    onCancelar={() => setEligiendo(null)} />
            )}
            <div className="sp-barra">
                <label className="sp-buscar">
                    <Search size={18} aria-hidden="true" />
                    <input className="lg-input" type="search" placeholder="Buscar por nombre" aria-label="Buscar por nombre"
                        value={q} onChange={(e) => { setFiltrada(true); setQ(e.target.value); }} autoFocus />
                </label>
                {roles.length > 1 && (
                    <div className="sp-roles" role="group" aria-label="Filtrar por rol">
                        <button type="button" aria-pressed={!rol} onClick={() => filtrarRol(null)}>Todos</button>
                        {roles.map((r) => {
                            const Icono = ICONO_DE_ROL[r] || User;
                            return (
                                <button key={r} type="button" aria-pressed={rol === r} style={{ '--acento': ACENTO_DE_ROL[r] }} onClick={() => filtrarRol(r)}>
                                    <Icono size={15} aria-hidden="true" />{rotuloDeRol(r)}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
            {error && <p className="lg-error" role="alert">{error}</p>}
            {equipo === null && !error && (
                <div className="sp-lista" role="status" aria-label="Cargando el equipo">
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <span key={n} className="sp-hueco" style={{ '--n': n }} />)}
                </div>
            )}
            {equipo !== null && !lista.length && <p className="sp-nota" role="status">{q || rol ? 'Nadie coincide con la búsqueda.' : 'No hay a quién simular.'}</p>}
            <ul className={'sp-lista' + (filtrada ? ' sp-lista--filtrada' : '')}>
                {lista.map((p, i) => {
                    const Icono = ICONO_DE_ROL[p.roles[0]] || User;
                    return (
                        <li key={p.id} className="sp-persona" style={{ '--n': Math.min(i, 12), '--acento': ACENTO_DE_ROL[p.roles[0]] || '#9fb0dc' }}>
                            <button type="button" className={'el-tarjeta' + (entrando === p.id ? ' el-tarjeta--entrando' : '')} style={{ '--acento': 'inherit' }} disabled={!!entrando}
                                aria-label={`Simular a ${p.username}`} onPointerMove={seguirLuz} onClick={() => entrar(p)}>
                                <span className="el-luz" aria-hidden="true" />
                                <span className="el-eco" aria-hidden="true"><Icono size={104} strokeWidth={1} /></span>
                                <span className="sp-avatar" aria-hidden="true"><AvatarIniciales nombre={p.name || p.username} userId={p.id} size={56} /></span>
                                <span className="sp-txt">
                                    <b>{p.username}</b>
                                    <small>{p.roles.map(rotuloEntero).join(' · ')}</small>
                                </span>
                                {entrando === p.id && <Loader2 size={18} className="lg-gira el-cargando" />}
                            </button>
                            <button type="button" className="sp-nueva" disabled={!!entrando}
                                aria-label={`Simular a ${p.username} en una pestaña nueva`} title="En una pestaña nueva"
                                onClick={() => entrar(p, true)}>
                                <ExternalLink size={15} aria-hidden="true" />
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
