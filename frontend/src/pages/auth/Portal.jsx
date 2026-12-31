// El Portal (10/10/2026): una pantalla que se abre ENCIMA de lo que se está viendo, sin cambiar de ruta
// (la monta sesion/PortalContext.jsx). Acá está qué ofrece y qué pasa al elegir; cómo se ve, en ciudad/PortalCiudad.jsx, con las
// áreas clasificadas en grupos (ciudad/grupos.js, ADR-W717). Elegir un área del rol con el que se está navega y cierra el Portal;
// la de otro rol (o cuenta) cambia de rol y entra. Simulador es un paso del mismo Portal (SimularEnPortal).
// Escape o la X lo cierran y dejan todo como estaba.

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BarChart3, Clapperboard, VenetianMask, X } from 'lucide-react';
import { TARJETA_ACADEMY, TARJETA_CASH, TARJETA_CORTEX, TARJETA_LEADERSHIP, TARJETA_PRODUCCION, entrarPorTarjeta, fijarTarjetaPorDefecto, gruposDelPortal, hayPortal, tarjetaPorDefecto } from '../../utils/portal';
import { puedeSimular } from '../../sesion/simulacion';
import Eleccion from './Eleccion';
import PortalCiudad from './ciudad/PortalCiudad';
import { enGrupos } from './ciudad/grupos';
import SimularEnPortal from './SimularEnPortal';

/**
 * Las áreas de cada rol y cuenta. Sin el rol escrito arriba (ADR-W680), la misma área en dos roles de la cuenta va una
 * sola vez: la elegida por defecto, si no la del rol de ahora, si no la primera.
 */
function areasDelPortal(user, porDefecto) {
    const todas = gruposDelPortal(user).flatMap((g) => g.tarjetas.map((t) => ({ ...t, detalle: g.detalle || null })));
    const peso = (t) => (t.clave === porDefecto?.clave ? 2 : t.rol === user.role ? 1 : 0);
    const areas = [];
    todas.forEach((t) => {
        const i = t.cuenta ? -1 : areas.findIndex((x) => !x.cuenta && x.ruta === t.ruta);
        if (i < 0) areas.push(t);
        else if (peso(t) > peso(areas[i])) areas[i] = t;
    });
    return areas;
}

export default function Portal({ user, pasoInicial = null, onCerrar }) {
    const navigate = useNavigate();
    const simula = puedeSimular(user);
    const porDefecto = tarjetaPorDefecto(user);
    const [simulando, setSimulando] = useState(pasoInicial === 'simular' && simula);
    const [directo, setDirecto] = useState(() => !!porDefecto);
    const [eligiendo, setEligiendo] = useState(null);
    // Anuncios se abre en dos (Análisis y Producción) para quien tiene Producción (Learnation Marketing).
    const [marketing, setMarketing] = useState(null);
    const [error, setError] = useState(null);
    // Al volver de Simulador, su grupo queda adelante.
    const [grupo, setGrupo] = useState(null);

    // Escape vuelve de Simulador o de Anuncios, y si no, cierra.
    useEffect(() => {
        const alTeclear = (e) => {
            // Con la elección de rol de una simulación abierta, Escape es de ella.
            if (e.key !== 'Escape' || eligiendo || document.querySelector('.elegir-rol-simular')) return;
            e.preventDefault();
            if (marketing) setMarketing(null);
            else if (simulando) { setGrupo('sistemas'); setSimulando(false); }
            else onCerrar();
        };
        window.addEventListener('keydown', alTeclear);
        return () => window.removeEventListener('keydown', alTeclear);
    }, [simulando, marketing, eligiendo, onCerrar]);

    const entrar = async (t) => {
        if (!t.comun && !user.is_impersonating && hayPortal(user)) fijarTarjetaPorDefecto(user, directo ? t.clave : null);
        setEligiendo(t.clave);
        setError(null);
        try {
            // Con el rol de ahora solo navega: el Portal se cierra y queda la pantalla elegida.
            await entrarPorTarjeta(user, t, (ruta) => { navigate(ruta); onCerrar(); });
        } catch (err) {
            setError(err?.response?.data?.message || 'No se pudo entrar ahí');
            setEligiendo(null);
        }
    };
    const alternar = (v) => {
        setDirecto(v);
        if (!v) fijarTarjetaPorDefecto(user, null);
    };

    const elegirArea = (t) => (t.ruta === '/marketing' && user.marketing_app && !user.is_impersonating ? setMarketing(t) : entrar(t));
    const areas = areasDelPortal(user, porDefecto);
    const grupos = enGrupos([
        ...areas.map((t) => ({ ...t, onElegir: () => elegirArea(t) })),
        ...(user.marketing_app && !user.is_impersonating && !areas.some((t) => t.ruta === '/marketing') ? [TARJETA_PRODUCCION] : []),
        TARJETA_CASH, TARJETA_CORTEX, TARJETA_ACADEMY,
        ...(user.is_impersonating ? [] : [TARJETA_LEADERSHIP]),
        ...(simula ? [{ clave: 'simular', titulo: 'Simulador', Icono: VenetianMask, onElegir: () => setSimulando(true) }] : []),
    ].map((t) => ({ ...t, onElegir: t.onElegir || (() => entrar(t)) })));
    const abierta = marketing && {
        grupo: 'marketing', titulo: marketing.titulo, onVolver: () => setMarketing(null),
        tarjetas: [
            { ...marketing, clave: `${marketing.clave}:analisis`, titulo: 'Análisis', Icono: BarChart3, color: '#f4743b',
                detalle: 'Resumen, Setting, Workshop, Stories y Otras', ruta: '/marketing' },
            { ...marketing, clave: `${marketing.clave}:produccion`, titulo: 'Producción', Icono: Clapperboard, color: '#a078ff',
                detalle: 'Guiones, grabación, edición y publicación', ruta: '/marketing/produccion' },
        ].map((t) => ({ ...t, onElegir: () => entrar(t) })),
    };
    // Abre en el grupo de la tarjeta por defecto; si no hay, en el primero con un área propia (no de las que tiene todo el equipo).
    const inicial = (grupos.find((g) => g.tarjetas.some((t) => t.clave === porDefecto?.clave))
        || grupos.find((g) => g.tarjetas.some((t) => t.rol)) || grupos[0]).id;

    return createPortal(
        <div className="pt" role="dialog" aria-modal="true" aria-label="Portal">
            {simulando ? (
                <>
                    <button type="button" className="pt-cerrar" onClick={onCerrar} aria-label="Cerrar el Portal" title="Cerrar (Esc)">
                        <X size={18} aria-hidden="true" />
                    </button>
                    <Eleccion nombre={user.username} titulo="Simulador"
                        pregunta="Entrás a la app como esa persona. Lo que hagas queda hecho en su cuenta."
                        contenido={<SimularEnPortal />}
                        pie={(
                            <button type="button" className="lg-link pt-atras" onClick={() => { setGrupo('sistemas'); setSimulando(false); }}>
                                <ArrowLeft size={14} aria-hidden="true" />Volver al Portal
                            </button>
                        )} />
                </>
            ) : (
                <PortalCiudad user={user} grupos={grupos} inicial={grupo || inicial} abierta={abierta} eligiendo={eligiendo} error={error}
                    marcada={porDefecto?.clave} onCerrar={onCerrar}
                    directo={!user.is_impersonating && hayPortal(user) ? directo : null} onDirecto={alternar} />
            )}
            {user.is_impersonating && (
                <span className="pt-sim" role="status" title={`Estás simulando a ${user.username}: lo que hagas queda hecho en su cuenta`}>
                    <span className="pt-sim-ico" aria-hidden="true"><VenetianMask size={15} /></span>
                    Simulando
                </span>
            )}
        </div>,
        document.body,
    );
}
