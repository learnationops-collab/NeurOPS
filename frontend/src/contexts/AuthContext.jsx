import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import { browserTimezone } from '../utils/datetime';
import { loadSession, saveSession, clearSession } from '../utils/sessionStore';
import { limpiarCache } from '../services/cacheDeVistas';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Inicializar desde sessionStorage (pestaña de simulación aislada) o localStorage
        // (flujo normal) para evitar parpadeos - ver utils/sessionStore.js.
        const savedUser = loadSession();
        if (savedUser) {
            setUser(savedUser);
            // Las cuentas vinculadas y los roles se agregaron después del login: una sesión guardada antes
            // no los trae, y nunca se pedían de nuevo. Se refrescan solo ellos; el rol activo sigue siendo el guardado.
            if (savedUser.is_impersonating) {
                // Una simulación empezada antes del ADR-W681 no trae la zona de la persona (la usa el reloj del Portal).
                if (savedUser.timezone === undefined) {
                    api.get('/auth/me').then((res) => {
                        const me = res.data?.user || {};
                        if (me.id !== savedUser.id || !me.timezone) return;
                        const zona = { timezone: me.timezone, timezone_fija: !!me.timezone_fija };
                        saveSession({ ...savedUser, ...zona });
                        setUser((u) => (u && u.id === me.id ? { ...u, ...zona } : u));
                    }).catch(() => { /* sin la zona, el reloj marca la de este equipo */ });
                }
            } else {
                api.get('/auth/me').then((res) => {
                    const me = res.data?.user || {};
                    const cuentas = me.cuentas_vinculadas || [];
                    const roles = me.roles || [];
                    // Learnation Marketing (ADR-W280): quién la ve se decide en el servidor y puede cambiar sin login.
                    const marketing = !!me.marketing_app;
                    // Lo de la cuenta (dock y novedades vistas, ADR-W285): lo guardado al entrar puede ser de hace días.
                    const dock = me.dock_prefs && typeof me.dock_prefs === 'object' ? me.dock_prefs : savedUser.dock_prefs;
                    // Su zona horaria (ADR-W681): pudo cambiarla en otro equipo.
                    const zona = me.timezone ? { timezone: me.timezone, timezone_fija: !!me.timezone_fija } : {};
                    if (JSON.stringify([cuentas, roles, marketing, dock, zona.timezone, zona.timezone_fija]) === JSON.stringify([savedUser.cuentas_vinculadas || [], savedUser.roles || [], !!savedUser.marketing_app, savedUser.dock_prefs, savedUser.timezone, savedUser.timezone_fija])) return;
                    const nuevo = { cuentas_vinculadas: cuentas, roles, marketing_app: marketing, dock_prefs: dock, ...zona };
                    saveSession({ ...savedUser, ...nuevo });
                    setUser((u) => (u && u.id === savedUser.id ? { ...u, ...nuevo } : u));
                }).catch(() => { /* sin cuentas que mostrar: el menú queda como estaba */ });
            }
        }
        setLoading(false);

        // Listen for 401 Unauthorized events from apiInterceptor
        const handleUnauthorized = () => {
            logout();
        };
        window.addEventListener('auth-unauthorized', handleUnauthorized);

        return () => {
            window.removeEventListener('auth-unauthorized', handleUnauthorized);
        };
    }, []);

    // Lo recordado de las vistas es de quien lo pidió: otro usuario o rol empieza de cero.
    useEffect(() => { limpiarCache(); }, [user?.id, user?.role, user?.is_impersonating]);

    const guardar = ({ user: userData, token }) => {
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
        if (token) {
            localStorage.setItem('auth_token', token);
        }
        return userData;
    };

    const login = async (username, password, recordar = true) => {
        const response = await api.post('/auth/login', { username, password, recordar, timezone: browserTimezone() });
        return guardar(response.data);
    };

    // «Entrar con Google»: va a Google y vuelve a /login?google=ok con la sesión de cookie, que
    // completarLoginGoogle canjea por el token (ver app/services/login_google.py).
    const entrarConGoogle = async () => {
        const response = await api.get('/auth/google');
        window.location.href = response.data.auth_url;
    };

    const completarLoginGoogle = async () => {
        const response = await api.post('/auth/google/sesion');
        return guardar(response.data);
    };

    // Llegar desde Academy (ADR-W517): el pase de un solo uso de /login?pase=… se canjea por la sesión (simulando, si
    // venía simulando). Va a la pestaña normal: una aislada de antes no se toca.
    const canjearPase = async (pase) => {
        const response = await api.post('/auth/puente', { pase });
        sessionStorage.removeItem('auth_token');
        sessionStorage.removeItem('user');
        return guardar(response.data);
    };

    // El usuario sin email lo carga al entrar, para poder entrar con Google la próxima vez.
    const cargarEmail = async (email) => {
        const response = await api.put('/auth/me/email', { email });
        return guardar({ user: { ...user, ...response.data.user } });
    };

    const logout = async () => {
        try {
            await api.post('/auth/logout');
        } catch (e) { /* ignore */ }
        finally {
            setUser(null);
            // Limpia solo el store activo de ESTA pestaña (sessionStorage si es una pestaña
            // de simulación aislada, localStorage si es la pestaña normal) - no debe apagar
            // la sesión de otras pestañas simuladas ni la de la pestaña "real".
            clearSession();
            window.location.href = '/login';
        }
    };

    const value = useMemo(() => ({
        user,
        role: user?.role,
        isAuthenticated: !!user,
        loading,
        login,
        entrarConGoogle,
        completarLoginGoogle,
        canjearPase,
        cargarEmail,
        logout,
        setUser
    }), [user, loading]);

    return (
        <AuthContext.Provider value={value}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth debe usarse dentro de un AuthProvider');
    }
    return context;
};
