import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const sesion = vi.hoisted(() => ({ user: null }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: sesion.user }) }));
const portal = vi.hoisted(() => ({ cambiarDeRolEnLaCuenta: vi.fn(() => new Promise(() => {})), cambiarDeCuenta: vi.fn() }));
vi.mock('../../utils/portal', async (orig) => {
    const real = await orig();
    // entrarPorTarjeta llama a los de adentro del módulo: se rehace con los simulados.
    return {
        ...real, ...portal,
        entrarPorTarjeta: (user, t, navegar) => (t.comun ? navegar(t.ruta) : t.cuenta ? portal.cambiarDeCuenta(t.cuenta, t.ruta)
            : t.rol === user.role ? navegar(t.ruta) : portal.cambiarDeRolEnLaCuenta(t.rol, t.ruta)),
    };
});
vi.mock('./SimularEnPortal', () => ({ default: () => <div data-testid="simular" /> }));

import { PortalProvider, PortalRuta } from '../../sesion/PortalContext';
import { abrirPortal } from '../../sesion/portalBus';
import { abrirSimulacion } from '../../sesion/simulacion';

function Pantalla() {
    const l = useLocation();
    return <span data-testid="donde">{l.pathname}</span>;
}
// La app con el Portal montado encima de lo que sea que se esté viendo.
const montar = (url = '/admin/comercial') => render(
    <MemoryRouter initialEntries={[url]}>
        <PortalProvider>
            <Routes>
                <Route path="/portal" element={<PortalRuta />} />
                <Route path="*" element={<Pantalla />} />
            </Routes>
        </PortalProvider>
    </MemoryRouter>,
);
const abrir = (paso) => act(() => { abrirPortal(paso); });
// Cada grupo con sus áreas, esté adelante o atrás.
const tarjetas = () => Object.fromEntries([...document.querySelectorAll('.pc-lamina')]
    .map((l) => [l.getAttribute('aria-label'), [...l.querySelectorAll('.pc-mini b, .pc-area b')].map((b) => b.textContent)]));
const portalAbierto = () => screen.queryByRole('dialog', { name: 'Portal' });

const MARIO = { id: 3, username: 'mario', role: 'operator', roles: ['operator', 'admin', 'director_comercial'], can_view_finance: true };
const DIR = { id: 7, username: 'dire', role: 'director_comercial', roles: ['director_comercial'] };
const CLOSER = { id: 1, username: 'ana', role: 'closer', roles: ['closer'] };

describe('El Portal', () => {
    beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });

    it('es una pantalla encima de lo que se ve: abrirlo no cambia de ruta, y cerrarlo deja todo igual', () => {
        sesion.user = DIR;
        montar('/admin/comercial');
        expect(portalAbierto()).toBeNull();
        abrir();
        expect(portalAbierto()).toBeTruthy();
        expect(screen.getByTestId('donde').textContent).toBe('/admin/comercial');
        fireEvent.click(screen.getByRole('button', { name: 'Cerrar el Portal' }));
        expect(portalAbierto()).toBeNull();
        expect(screen.getByTestId('donde').textContent).toBe('/admin/comercial');
    });

    it('las áreas en sus grupos, sin repetir', () => {
        sesion.user = MARIO;
        montar();
        abrir();
        // Sin «Administrador» (10/10/2026): lo suyo que ningún otro rol ofrece va con Operador.
        expect(tarjetas()).toEqual({
            Ventas: ['Comercial', 'Sales Max'], Marketing: ['Workshop', 'Anuncios'], Sistemas: ['Operaciones', 'Inbox', 'Thalamus', 'Simulador'],
            'Dirección': ['Finanzas', 'Talent'], Learning: ['Academy', 'Cortex', 'Leadership'],
        });
    });

    it('con un solo rol: sus áreas, Cortex y Leadership', () => {
        sesion.user = CLOSER;
        montar('/closer/deck');
        abrir();
        expect(tarjetas()).toEqual({ Ventas: ['Closing', 'Sales Max'], Learning: ['Academy', 'Cortex', 'Leadership'] });
    });

    it('un área del rol de ahora navega y cierra el Portal; la de otro rol cambia de rol', () => {
        sesion.user = MARIO;
        montar('/ops/dashboard');
        abrir();
        fireEvent.click(screen.getByRole('button', { name: /Cortex/ }));
        expect(screen.getByTestId('donde').textContent).toBe('/cortex');
        expect(portalAbierto()).toBeNull();

        abrir();
        fireEvent.click(screen.getByRole('button', { name: /Finanzas/ }));
        expect(portal.cambiarDeRolEnLaCuenta).toHaveBeenCalledWith('director_comercial', '/finanzas');
    });

    it('«Simulador» elige a un miembro del equipo en el mismo Portal; la «w» abre ahí', () => {
        sesion.user = DIR;
        montar();
        abrir();
        fireEvent.click(screen.getByRole('button', { name: /Simulador/ }));
        expect(screen.getByTestId('simular')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: /Volver al Portal/ }));
        expect(screen.queryByTestId('simular')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Cerrar el Portal' }));

        act(() => { abrirSimulacion(); });
        expect(screen.getByTestId('simular')).toBeTruthy();
    });

    it('quien no simula no tiene Simular, y la «w» no abre nada', () => {
        sesion.user = CLOSER;
        montar();
        act(() => { abrirSimulacion(); });
        expect(portalAbierto()).toBeNull();
    });

    it('Escape vuelve de Simular a la grilla y desde la grilla cierra', () => {
        sesion.user = DIR;
        montar();
        abrir();
        fireEvent.click(screen.getByRole('button', { name: /Simulador/ }));
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(tarjetas()).toEqual({
            Ventas: ['Comercial', 'Sales Max'], Sistemas: ['Inbox', 'Thalamus', 'Simulador'], Learning: ['Academy', 'Cortex', 'Leadership'],
        });
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(portalAbierto()).toBeNull();
    });

    it('«Entrar directo la próxima vez» guarda el área elegida, y la marca', () => {
        sesion.user = DIR;
        const { unmount } = montar();
        abrir();
        fireEvent.click(screen.getByRole('switch'));
        fireEvent.click(screen.getByRole('button', { name: /Thalamus/ }));
        expect(localStorage.getItem('portal_por_defecto_v2_7')).toBe('director_comercial:agendamiento');
        unmount();

        montar();
        abrir();
        expect(screen.getByRole('button', { name: 'Sistemas', expanded: true })).toBeTruthy();
        expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
    });

    it('un link viejo a /portal va a la pantalla de su rol con el Portal abierto', () => {
        sesion.user = CLOSER;
        montar('/portal');
        expect(screen.getByTestId('donde').textContent).toBe('/closer/deck');
        expect(portalAbierto()).toBeTruthy();
    });
});
