import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SeguimientosPane from './SeguimientosPane';
import api from '../../../services/api';
import { escalonDe } from '../../../components/huesos/Huesos';

vi.mock('../../../services/api', () => ({ default: { get: vi.fn() } }));

/**
 * Las filas entran de a una sólo en la tanda que reemplaza al esqueleto.
 */

const fila = (id, lead_name) => ({ id, lead_name, dias_retraso: 0, origin: 'Meta Ads' });
const COBROS = [fila(1, 'Ana Uno'), fila(2, 'Beto Dos'), fila(3, 'Caro Tres')];

const RESPUESTAS = {
    '/closer/followups/today': { grouped: { cerrada: COBROS, tomada: [], no_tomada: [] } },
    '/closer/followups/pool-counts': { cerrada: 0, tomada: 0, no_tomada: 0 },
    '/closer/followups/goal': { hechos: 1, meta: 50, faltan: 49, pct: 2 },
    '/closer/followups/earnings-stats': null,
    '/closer/followups/pool': { items: [] },
};

const retrasos = (filas) => filas.map(f => f.closest('.sg-card').style.animationDelay);

describe('SeguimientosPane: entrada de las filas', () => {
    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        api.get.mockImplementation((url) => Promise.resolve({ data: RESPUESTAS[url.split('?')[0]] }));
    });
    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it('la tanda que reemplaza al esqueleto entra escalonada', async () => {
        render(<MemoryRouter><SeguimientosPane selectedDate="2026-09-29" onOpenLead={() => {}} /></MemoryRouter>);
        const filas = await Promise.all(COBROS.map(i => screen.findByText(i.lead_name)));
        expect(retrasos(filas)).toEqual([0, 1, 2].map(i => `${escalonDe(i)}ms`));
    });
});
