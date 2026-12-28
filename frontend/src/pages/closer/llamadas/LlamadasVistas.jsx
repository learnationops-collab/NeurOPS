// Llamadas con tres vistas (ADR-W441), como Confirmar: Tablero (las columnas de siempre, que dibuja la página),
// Tabla y Calendario de 1 a 9 días. Quien tiene la dirección comercial ve, con un toque, las de todo el equipo,
// cada persona con su color.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import { Segmented } from '../../../components/standard';
import { localToday } from '../../../utils/datetime';
import { useTelefono } from '../confirmar/useTelefono';
import { IconoDeVista } from '../confirmar/iconos';
import { BarraCalendario } from '../confirmar/BarraVistas';
import { periodoDe } from '../confirmar/VistaCalendario';
import { ALTOS_CALENDARIO } from '../confirmar/vistasConfirmar';
import { useBloques } from '../../../salesMax/useBloques';
import { RUTA_HOY } from '../../../salesMax/colas';
import { useLlamadasRango } from './useLlamadasRango';
import { ESTADOS, ORDEN_ESTADOS, estadoDeLlamada, paraAbrir, personasDe, primerNombre } from './estado';
import LlamadasCalendario from './LlamadasCalendario';
import LlamadasTabla from './LlamadasTabla';
import '../confirmar/confirmar.css';
import './llamadas.css';

const VISTAS = [['tablero', 'tablero', 'Tablero'], ['tabla', 'lista', 'Tabla'], ['calendario', 'semana', 'Calendario']];
const DIRECCION = ['admin', 'director_comercial'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function usePreferencias(userId) {
    const clave = `llamadas-vista:${userId || 'yo'}`;
    const [pref, setPref] = useState(() => {
        try { return { tipo: 'tablero', dias: 3, diasTel: 1, alto: 80, equipo: false, ...JSON.parse(localStorage.getItem(clave) || '{}') }; } catch { return { tipo: 'tablero', dias: 3, diasTel: 1, alto: 80, equipo: false }; }
    });
    const cambiar = (cambios) => setPref(p => {
        const n = { ...p, ...cambios };
        try { localStorage.setItem(clave, JSON.stringify(n)); } catch { /* sin almacenamiento: dura la sesión */ }
        return n;
    });
    return [pref, cambiar];
}

export default function LlamadasVistas({ user, fechaBase, ahora, seleccionada, onAbrir, version, renderTablero }) {
    const navigate = useNavigate();
    const [pref, cambiar] = usePreferencias(user?.id);
    const [offset, setOffset] = useState(0);
    const [ocultas, setOcultas] = useState(() => new Set());
    const telefono = useTelefono();
    const campoDias = telefono ? 'diasTel' : 'dias';
    const dias = pref[campoDias] || (telefono ? 1 : 3);
    const hoy = localToday();
    const periodo = periodoDe(fechaBase || hoy, offset, dias);
    const conRango = pref.tipo !== 'tablero';

    const porRol = (user?.roles || []).some(r => DIRECCION.includes(r)) || DIRECCION.includes(user?.role);
    const { filas, puedeEquipo: porServidor, cargando, error } = useLlamadasRango({
        desde: iso(periodo.dias[0]), hasta: iso(periodo.dias[periodo.dias.length - 1]),
        equipo: pref.equipo, activo: conRango, version,
    });
    const puedeEquipo = porRol || porServidor || pref.puedeEquipo;
    useEffect(() => { if (porServidor && !pref.puedeEquipo) cambiar({ puedeEquipo: true }); }, [porServidor]); // eslint-disable-line react-hooks/exhaustive-deps
    const equipo = puedeEquipo && pref.equipo;

    const personas = useMemo(() => personasDe(filas), [filas]);
    const visibles = useMemo(() => (equipo ? filas.filter(a => !ocultas.has(String(a.closer_id))) : filas), [filas, equipo, ocultas]);
    // «Sales Maximization» en los horarios sin llamada: los propios o, mirando al equipo, los de la única persona a la vista
    // (los de todos juntos taparían el calendario).
    const solo = equipo ? personas.filter(p => !ocultas.has(p.id)) : [];
    const deOtro = solo.length === 1 && String(solo[0].id) !== String(user?.id) ? solo[0] : null;
    const huecos = useBloques({
        desde: iso(periodo.dias[0]), hasta: iso(periodo.dias[periodo.dias.length - 1]),
        de: !equipo ? user?.id : solo.length === 1 ? solo[0].id : null, equipo, activo: pref.tipo === 'calendario', version,
    });
    // El propio abre el checklist de ese día; el de otra persona, lo que la dirección ve de ella.
    const abrirHueco = (dia) => navigate(deOtro ? `/admin/comercial?s=salesmax&quien=${deOtro.id}&p=custom&d=${dia}&h=${dia}` : dia === hoy ? RUTA_HOY : `${RUTA_HOY}&dia=${dia}`);
    const porEstado = useMemo(() => {
        const m = {};
        visibles.forEach(a => { const e = estadoDeLlamada(a, ahora); m[e] = (m[e] || 0) + 1; });
        return m;
    }, [visibles, ahora]);

    // Teclas, como en Confirmar: 1 a 9 eligen los días, ← → se mueven, T vuelve a hoy. No con el foco en un campo ni con la ficha abierta.
    useEffect(() => {
        if (!conRango) return undefined;
        const tecla = (e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
            if (e.target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], .ui-modal')) return;
            if (document.querySelector('[aria-modal="true"]')) return;
            if (/^[1-9]$/.test(e.key)) { e.preventDefault(); setOffset(0); cambiar({ [campoDias]: Number(e.key) }); return; }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setOffset(o => o + (e.key === 'ArrowLeft' ? -1 : 1)); return; }
            if (e.key === 't' || e.key === 'T') setOffset(0);
        };
        window.addEventListener('keydown', tecla);
        return () => window.removeEventListener('keydown', tecla);
    }, [conRango, campoDias]); // eslint-disable-line react-hooks/exhaustive-deps

    // El tablero es lo propio por reportar: ver al equipo lleva al calendario.
    const verEquipo = (si) => cambiar(si && pref.tipo === 'tablero' ? { equipo: si, tipo: 'calendario' } : { equipo: si });
    const alternar = (id) => setOcultas(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const abrir = (a) => onAbrir(paraAbrir(a, { userId: user?.id, ahora }));

    return (
        <div className={`vc ll ll--${pref.tipo}${cargando ? ' ll--cargando' : ''}`}>
            <div className="vc-barra">
                <div className="cv-tabs" role="tablist" aria-label="Vista de llamadas">
                    {VISTAS.map(([clave, icono, titulo]) => (
                        <button key={clave} type="button" role="tab" aria-selected={pref.tipo === clave}
                            className={`cv-tab${pref.tipo === clave ? ' cv-tab--on' : ''}`} onClick={() => { cambiar({ tipo: clave }); setOffset(0); }}>
                            <IconoDeVista tipo={icono} />{titulo}
                        </button>
                    ))}
                </div>
                <span className="cv-sep" />
                {puedeEquipo && (
                    <span className={`ll-equipo${equipo ? ' ll-equipo--on' : ''}`}>
                        <Users aria-hidden="true" />
                        <Segmented size="sm" label="De quién son las llamadas" value={equipo ? 'equipo' : 'mias'} onChange={(v) => verEquipo(v === 'equipo')}
                            options={[{ value: 'mias', label: 'Mías' }, { value: 'equipo', label: 'Equipo' }]} />
                    </span>
                )}
                {conRango && (
                    <BarraCalendario c={{
                        rotulo: periodo.rotulo, desplazado: offset !== 0, dias, alto: pref.alto,
                        mover: (d) => setOffset(o => (d === 0 ? 0 : o + d)),
                        cambiar: ({ dias: d, alto }) => {
                            if (d) { setOffset(0); cambiar({ [campoDias]: d }); }
                            if (alto && ALTOS_CALENDARIO.includes(alto)) cambiar({ alto });
                        },
                    }} />
                )}
            </div>

            {conRango && (
                <div className="ll-leyenda" aria-live="polite">
                    {equipo
                        ? personas.map((p, i) => (
                            <button key={p.id} type="button" style={{ '--c': p.color, '--i': i }} aria-pressed={!ocultas.has(p.id)}
                                className={`ll-persona${ocultas.has(p.id) ? ' ll-persona--off' : ''}`} onClick={() => alternar(p.id)}
                                title={ocultas.has(p.id) ? `Mostrar a ${p.nombre}` : `Ocultar a ${p.nombre}`}>
                                <i className="cv-ini">{p.nombre[0]}</i>{primerNombre(p.nombre)}<b>{p.n}</b>
                            </button>
                        ))
                        : ORDEN_ESTADOS.filter(k => porEstado[k]).map((k, i) => (
                            <span key={k} className="ll-estado" style={{ '--c': ESTADOS[k].color, '--i': i }}>
                                <b className={`vc-punto${ESTADOS[k].late ? ' vc-punto--late' : ''}`} />{ESTADOS[k].titulo}<b>{porEstado[k]}</b>
                            </span>
                        ))}
                    {!cargando && !error && filas.length === 0 && <span className="ll-nada">Sin llamadas en estos días.</span>}
                    {error && <span className="ll-nada">No se pudieron cargar. Probá de nuevo en un momento.</span>}
                </div>
            )}

            {pref.tipo === 'tablero' && renderTablero()}
            {pref.tipo === 'tabla' && (
                <LlamadasTabla filas={visibles} periodo={periodo} hoy={hoy} ahora={ahora} equipo={equipo} personas={personas}
                    seleccionada={seleccionada} onAbrir={abrir} />
            )}
            {pref.tipo === 'calendario' && (
                <LlamadasCalendario filas={visibles} periodo={periodo} hoy={hoy} ahora={ahora} alto={pref.alto} equipo={equipo} personas={personas}
                    seleccionada={seleccionada} onAbrir={abrir} huecos={huecos} deQuien={deOtro?.nombre} onHueco={deOtro && !DIRECCION.includes(user?.role) ? null : abrirHueco} />
            )}
        </div>
    );
}
