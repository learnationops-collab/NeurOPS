import { Clapperboard, Compass, GraduationCap, LayoutGrid, User, Users } from 'lucide-react';
import api from '../services/api';
import { saveSession, isIsolatedTab } from './sessionStore';
import { AREAS, areasDe } from './areas';
import { ICONO_CASH, ICONO_DE_ROL, RUTA_CASH, TITULO_CASH, otrasCuentas, rolDeFinanzas, rolesDeLaCuenta, rotuloDeRol } from './cuentasVinculadas';
import { roleLandingPath } from './roleLanding';
import { abrirPortal } from '../sesion/portalBus';

// El Portal (10/10/2026): una pantalla que se abre ENCIMA de lo que se está viendo (no es una ruta; ver
// sesion/PortalContext.jsx), al iniciar sesión si hay más de un área y desde «Portal» del menú de sesión.
// Distingue ROLES de ÁREAS (utils/areas.js): una tarjeta por cada área de cada rol de la cuenta y de sus
// cuentas vinculadas; después Cortex, que es común a todos los roles (y Simular a
// alguien, para quien puede). Finances es un área del rol con el que se entra a ella.
// «Entrar directo la próxima vez» guarda el área elegida (por cuenta, en este navegador) y la próxima
// entrada va directo ahí.

export const CORTEX = AREAS.cortex;

const tarjeta = (rol, area, cuenta = null) => ({
    clave: `${cuenta ? `cuenta-${cuenta}` : rol}:${area.id}`, titulo: area.label, Icono: area.Icono, rol, ruta: area.ruta,
    acento: area.acento, gesto: area.gesto,
    ...(area.logo ? { logo: true } : {}),
    ...(cuenta ? { cuenta } : {}),
});
// Un rol sin pantalla en Work (Fulfillment trabaja en la Academia) no va en el Portal: su tarjeta llevaba al login.
const tienePantalla = (rol) => roleLandingPath(rol) !== '/login';
// Un rol sin áreas conocidas entra a su pantalla de siempre.
const areasDelRol = (rol) => {
    const areas = areasDe(rol);
    return areas.length ? areas : [{ id: 'inicio', label: rotuloDeRol(rol), ruta: roleLandingPath(rol), Icono: ICONO_DE_ROL[rol] || User }];
};

/**
 * Los grupos del Portal: [{ clave, titulo, detalle?, Icono, tarjetas: [{ clave, titulo, Icono, rol, ruta, cuenta? }] }].
 * Un grupo por rol de la cuenta (simulando, solo el simulado) y uno por cuenta vinculada.
 *
 * El admin ya no es una vista (10/10/2026): una cuenta con admin y operador no ve el grupo «Administrador».
 * Las áreas del admin que ningún otro rol de la cuenta ofrece van al grupo Operador y entran con el rol admin
 * (por ejemplo Talent, para quien no tiene hiring); las demás ya están en su grupo.
 */
export function gruposDelPortal(user) {
    if (!user) return [];
    const roles = user.is_impersonating ? [user.role] : rolesDeLaCuenta(user);
    const rolFinanzas = rolDeFinanzas(roles, user.can_view_finance);
    const areasConFinanzas = (rol) => [...areasDelRol(rol), ...(rol === rolFinanzas ? [AREAS.finanzas] : [])];
    const plegarAdmin = roles.includes('admin') && roles.includes('operator');
    const visibles = roles.filter((rol) => tienePantalla(rol) && !(plegarAdmin && rol === 'admin'));
    const ofrecidas = new Set(visibles.flatMap((rol) => areasConFinanzas(rol).map((a) => a.id)));
    const delAdmin = plegarAdmin ? areasConFinanzas('admin').filter((a) => !ofrecidas.has(a.id)) : [];
    const propios = visibles.map((rol) => ({
        clave: rol, titulo: rotuloDeRol(rol), Icono: ICONO_DE_ROL[rol] || User,
        tarjetas: [
            ...areasConFinanzas(rol).map((a) => tarjeta(rol, a)),
            ...(rol === 'operator' ? delAdmin.map((a) => tarjeta('admin', a)) : []),
        ],
    }));
    const vinculadas = otrasCuentas(user).filter((c) => tienePantalla(c.role)).map((c) => ({
        clave: `cuenta-${c.id}`, titulo: rotuloDeRol(c.role), detalle: `Cuenta vinculada · ${c.username}`, Icono: ICONO_DE_ROL[c.role] || Users,
        tarjetas: areasDelRol(c.role).map((a) => tarjeta(c.role, a, c.id)),
    }));
    return [...propios, ...vinculadas];
}

/** Las áreas de trabajo del Portal, todas juntas (sin Cortex ni Simular). Vacío simulando. */
export const tarjetasDelPortal = (user) => (
    !user || user.is_impersonating ? [] : gruposDelPortal(user).flatMap((g) => g.tarjetas)
);

/** True si tiene más de un área de trabajo: al entrar elige en el Portal (si no, va directo a la suya). */
export const hayPortal = (user) => tarjetasDelPortal(user).length > 1;

// La tarjeta por defecto es de cada cuenta, en este navegador (como el tema). La de antes era el área
// por rol (`area_por_defecto_<id>_<rol>`): se sigue leyendo hasta que se elija de nuevo.
const claveDefecto = (user) => `portal_por_defecto_v2_${user.id}`;
function guardada(user) {
    try {
        const nueva = localStorage.getItem(claveDefecto(user));
        if (nueva) return nueva;
        const area = localStorage.getItem(`area_por_defecto_${user.id}_${user.role}`);
        return area ? `${user.role}:${area === 'direccion' ? 'ventas' : area}` : null;
    } catch {
        return null;
    }
}

/** La tarjeta con la que entra directo, si eligió una y todavía la tiene. */
export function tarjetaPorDefecto(user) {
    if (!user) return null;
    const clave = guardada(user);
    return (clave && tarjetasDelPortal(user).find((t) => t.clave === clave)) || null;
}

export function fijarTarjetaPorDefecto(user, clave) {
    try {
        if (clave) localStorage.setItem(claveDefecto(user), clave);
        else localStorage.removeItem(claveDefecto(user));
        localStorage.removeItem(`area_por_defecto_${user.id}_${user.role}`);
    } catch { /* sin storage: se elige cada vez */ }
}

/**
 * A dónde va al entrar con ese rol: su área por defecto si es de ese mismo rol, y si no, la pantalla de su
 * rol. Simulando, siempre la del rol simulado.
 */
export function destinoDeEntrada(user) {
    if (!user) return '/login';
    if (user.is_impersonating) return roleLandingPath(user.role);
    const def = tarjetaPorDefecto(user);
    return def && !def.cuenta && def.rol === user.role ? def.ruta : roleLandingPath(user.role);
}

/**
 * Al iniciar sesión: con un área por defecto, entra a esa (cambiando de rol o de cuenta si hace falta);
 * si no, a la pantalla de su rol y, si tiene más de un área, con el Portal abierto encima.
 */
export function entrarAlIniciar(user, navegar) {
    const def = tarjetaPorDefecto(user);
    if (def) return entrarPorTarjeta(user, def, navegar);
    navegar(roleLandingPath(user.role));
    if (hayPortal(user)) abrirPortal();
    return undefined;
}

/** Cortex en el Portal: un área común a todos los roles, que entra sin cambiar de rol. */
export const TARJETA_CORTEX = { clave: 'cortex', titulo: CORTEX.label, Icono: CORTEX.Icono, ruta: CORTEX.ruta, acento: CORTEX.acento, gesto: CORTEX.gesto, comun: true };

/** Sales Maximization en el Portal (ADR-W675): de todo el equipo, entra sin cambiar de rol. */
export const TARJETA_CASH = { clave: 'cash', titulo: TITULO_CASH, Icono: ICONO_CASH, ruta: RUTA_CASH, acento: '#3ddc84', gesto: 'moneda', comun: true };

/**
 * Marketing › Producción en el Portal (t5 de Ventas 17/12, reemplaza la tarjeta de Learnation Marketing): para quien
 * tiene `marketing_app` pero no el área Marketing (la tarjeta Marketing ya la abre en Análisis o Producción).
 * Entra sin cambiar de rol.
 */
export const TARJETA_PRODUCCION = {
    clave: 'produccion', titulo: 'Producción', Icono: Clapperboard, ruta: '/marketing/produccion', acento: '#ff8a3d', gesto: 'balancea', comun: true,
};

/**
 * Leadership en el Portal: otra app, para todas las cuentas. El backend firma un pase de un solo uso
 * (api/leadership.py) y se entra con él; no se ofrece simulando, porque el pase sería del simulado.
 */
export const TARJETA_LEADERSHIP = { clave: 'leadership', titulo: 'Leadership', Icono: Compass, acento: '#ff6464', gesto: 'gira', comun: true, externa: true };

export const entrarALeadership = async () => {
    const res = await api.get('/leadership/entrar');
    window.location.href = res.data.url;
};

/**
 * Academy en el Portal (ADR-W517): la misma persona por el correo. Work le pide a la Academia una entrada de un solo
 * uso (api/puente_academia.py) y va ahí. Simulando, entra a Academy simulando a esa misma persona (la vista del closer,
 * por ejemplo), si allá también se puede.
 */
export const TARJETA_ACADEMY = { clave: 'academy', titulo: 'Academy', Icono: GraduationCap, acento: '#7d8cff', gesto: 'salta', comun: true, externa: true };

export const entrarAAcademy = async () => {
    const res = await api.get('/academy/entrar');
    window.location.href = res.data.url;
};

/**
 * Leadership en otra pestaña, sin dejar Work (Leadership rápido): `abrir` = task:ID | project:ID | habit:ID |
 * mapa:ID, lo que Leadership abre al llegar. La pestaña se abre antes de pedir el pase (si no, el navegador la
 * bloquea por no venir del clic); sin pestaña, entra en esta.
 */
export const abrirEnLeadership = async (abrir = '') => {
    const pestana = window.open('', '_blank');
    try {
        const res = await api.get('/leadership/entrar', { params: abrir ? { abrir } : {} });
        if (pestana) pestana.location.href = res.data.url;
        else window.location.href = res.data.url;
    } catch (e) {
        pestana?.close();
        throw e;
    }
};

/**
 * Pasa a otra cuenta de la persona en ESTA pestaña (en una aislada no toca la cookie) y entra a `destino`
 * o a donde entra esa cuenta.
 */
export const cambiarDeCuenta = async (userId, destino = null) => {
    const res = await api.post('/auth/switch-role', { user_id: userId, isolated: isIsolatedTab() });
    const { user, token } = res.data;
    saveSession(user, token);
    window.location.href = destino || destinoDeEntrada(user);
};

/** Pasa a otro rol de la MISMA cuenta (no es una simulación) y entra a `destino` o a donde entra ese rol. */
export const cambiarDeRolEnLaCuenta = async (rol, destino = null) => {
    const res = await api.post('/auth/switch-role', { role: rol, isolated: isIsolatedTab() });
    const { user, token } = res.data;
    saveSession(user, token);
    window.location.href = destino || destinoDeEntrada(user);
};

/** Entra por una tarjeta: con el rol que ya tiene solo navega; si no, cambia de rol o de cuenta. */
export function entrarPorTarjeta(user, tarjeta, navegar) {
    if (tarjeta.clave === TARJETA_ACADEMY.clave) return entrarAAcademy();
    if (tarjeta.externa) return entrarALeadership();
    if (tarjeta.comun) return navegar(tarjeta.ruta);
    if (tarjeta.cuenta) return cambiarDeCuenta(tarjeta.cuenta, tarjeta.ruta);
    if (tarjeta.rol === user.role) return navegar(tarjeta.ruta);
    return cambiarDeRolEnLaCuenta(tarjeta.rol, tarjeta.ruta);
}

/**
 * «Portal» para el menú de sesión: está siempre (ahí están Cortex y Simular) y abre el Portal encima de la
 * pantalla. `pendientes`: las guías nuevas (también en Cortex), con la cuenta en la opción.
 */
export const opcionPortal = (user, pendientes = 0) => (user ? [{
    id: 'portal', label: 'Portal', Icono: LayoutGrid, onClick: () => abrirPortal(),
    cuenta: pendientes > 0 ? pendientes : null,
    titulo: pendientes > 0 ? `${pendientes} ${pendientes === 1 ? 'guía nueva' : 'guías nuevas'}, en Cortex` : null,
}] : []);
